const mongoose = require('mongoose');
const Donation = require('../models/Donation');
const { FOOD_CATEGORIES, DIETARY_TYPES } = require('../models/Donation');

const UNSAFE_FOOD_KEYWORDS = [
  'leftover',
  'leftovers',
  'half-eaten',
  'half eaten',
  'partially eaten',
  'scraped',
  'spoiled',
  'rotten',
  'stale',
  'expired',
];

function containsUnsafeFoodTerms(text) {
  const normalized = String(text || '').toLowerCase();
  return UNSAFE_FOOD_KEYWORDS.some((term) => normalized.includes(term));
}

function escapeRegex(value) {
  return String(value || '')
    .trim()
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Atomically transitions past-deadline Available donations to Expired
 * without affecting Requested, Accepted, Completed, or Cancelled statuses.
 */
async function syncExpiredDonations(extraFilter = {}) {
  const now = new Date();
  await Donation.updateMany(
    {
      ...extraFilter,
      status: 'Available',
      pickupDeadline: { $lte: now },
    },
    { $set: { status: 'Expired' } }
  );
}

function validateDonationInput(body) {
  const foodName = String(body.foodName || '').trim();
  const description = String(body.description || '').trim();
  const category = String(body.category || '').trim();
  const quantity = String(body.quantity || '').trim();
  const portions = Number(body.portions);
  const dietaryType = String(body.dietaryType || '').trim();
  const storageNeeds = String(body.storageNeeds || '').trim();
  const areaName = String(body.areaName || '').trim();
  const fullAddress = String(body.fullAddress || '').trim();
  const imageUrl = String(body.imageUrl || '').trim();

  let location = { lat: null, lng: null };
  if (
    body.location &&
    body.location.lat !== undefined &&
    body.location.lat !== null &&
    body.location.lat !== '' &&
    body.location.lng !== undefined &&
    body.location.lng !== null &&
    body.location.lng !== ''
  ) {
    const lat = Number(body.location.lat);
    const lng = Number(body.location.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return {
        error: 'Donation coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
      };
    }
    location = { lat, lng };
  }
  const allergens = Array.isArray(body.allergens)
    ? body.allergens.map((a) => String(a).trim()).filter(Boolean)
    : [];
  const isUntouchedConfirmed = Boolean(body.isUntouchedConfirmed);

  if (!foodName) {
    return { error: 'Food name is required.' };
  }

  if (containsUnsafeFoodTerms(foodName) || containsUnsafeFoodTerms(description)) {
    return {
      error:
        'Only untouched, unserved surplus food may be listed. Plate leftovers, partially eaten, or spoiled food cannot be donated.',
    };
  }

  if (!isUntouchedConfirmed) {
    return {
      error:
        'Please confirm that the food is untouched, unserved, and properly stored.',
    };
  }

  if (!FOOD_CATEGORIES.includes(category)) {
    return { error: 'Please select a valid food category.' };
  }

  if (!DIETARY_TYPES.includes(dietaryType)) {
    return { error: 'Please select a valid dietary classification.' };
  }

  if (!quantity) {
    return { error: 'Quantity description is required.' };
  }

  if (!Number.isFinite(portions) || portions < 1) {
    return { error: 'Portions must be a number of at least 1.' };
  }

  if (!storageNeeds) {
    return { error: 'Storage and handling details are required.' };
  }

  if (allergens.length === 0) {
    return {
      error:
        'Please specify known allergens or select "Not sure / May contain traces".',
    };
  }

  if (!areaName || !fullAddress) {
    return {
      error: 'Both approximate public area and private pickup address are required.',
    };
  }

  if (imageUrl && !/^https?:\/\/.+/i.test(imageUrl)) {
    return {
      error: 'Food image URL must start with http:// or https://.',
    };
  }

  const now = new Date();
  const preparedAt = new Date(body.preparedAt);
  const pickupStart = new Date(body.pickupStart);
  const pickupDeadline = new Date(body.pickupDeadline);

  if (
    Number.isNaN(preparedAt.getTime()) ||
    Number.isNaN(pickupStart.getTime()) ||
    Number.isNaN(pickupDeadline.getTime())
  ) {
    return {
      error: 'Valid preparation time, pickup start time, and collection deadline are required.',
    };
  }

  if (preparedAt > now) {
    return {
      error: 'Preparation date and time cannot be in the future.',
    };
  }

  if (preparedAt > pickupDeadline) {
    return {
      error: 'Preparation time must be earlier than or equal to the safe collection deadline.',
    };
  }

  if (pickupDeadline <= pickupStart) {
    return {
      error: 'Safe collection deadline must be after the pickup start time.',
    };
  }

  if (pickupDeadline <= now) {
    return {
      error: 'Safe collection deadline must be in the future.',
    };
  }

  return {
    data: {
      foodName,
      description,
      category,
      quantity,
      portions,
      dietaryType,
      preparedAt,
      storageNeeds,
      allergens,
      imageUrl,
      areaName,
      location,
      fullAddress,
      pickupStart,
      pickupDeadline,
      isUntouchedConfirmed: true,
      isFree: true,
    },
  };
}

function sanitizePublicDonation(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.fullAddress;
  delete obj.__v;
  return obj;
}

/**
 * POST /api/donations
 * Creates a new surplus food donation (authenticated donors only).
 */
async function createDonation(req, res, next) {
  try {
    const { error, data } = validateDonationInput(req.body);
    if (error) {
      return res.status(400).json({ status: 'error', message: error });
    }

    const donation = await Donation.create({
      ...data,
      donor: req.user._id,
      status: 'Available',
    });

    return res.status(201).json({
      status: 'success',
      message: 'Surplus food donation listed successfully (FREE).',
      donation,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/donations
 * Lists available, non-expired donations with filtering and pagination.
 * Private street addresses (fullAddress) are omitted on unclaimed public listings.
 */
async function getAvailableDonations(req, res, next) {
  try {
    await syncExpiredDonations();

    const now = new Date();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter = {
      status: 'Available',
      pickupDeadline: { $gt: now },
    };

    if (req.user && req.user.role === 'organisation') {
      filter.rejectedBy = { $ne: req.user._id };
    }

    if (req.query.category && req.query.category !== 'All') {
      filter.category = String(req.query.category);
    }

    if (req.query.dietaryType && req.query.dietaryType !== 'All') {
      filter.dietaryType = String(req.query.dietaryType);
    }

    if (req.query.area && req.query.area !== 'All') {
      const safeArea = escapeRegex(req.query.area);
      if (safeArea) {
        filter.areaName = new RegExp(safeArea, 'i');
      }
    }

    if (req.query.search && String(req.query.search).trim()) {
      const safeSearch = escapeRegex(req.query.search);
      if (safeSearch) {
        const rx = new RegExp(safeSearch, 'i');
        filter.$or = [{ foodName: rx }, { areaName: rx }, { description: rx }];
      }
    }

    const [donations, total] = await Promise.all([
      Donation.find(filter)
        .select('-fullAddress -__v')
        .populate('donor', 'name donorDetails')
        .sort({ pickupDeadline: 1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Donation.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      donations,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/donations/mine
 * Lists all donations created by the authenticated donor.
 */
async function getMyDonations(req, res, next) {
  try {
    await syncExpiredDonations({ donor: req.user._id });

    const filter = { donor: req.user._id };

    if (req.query.status && req.query.status !== 'All') {
      filter.status = String(req.query.status);
    }

    const donations = await Donation.find(filter)
      .select('-__v')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      status: 'success',
      donations,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/donations/:id
 * Returns a single donation. Private address is only visible to the donor,
 * the claiming organisation, or an admin.
 */
async function getDonationById(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const donation = await Donation.findById(req.params.id).populate(
      'donor',
      'name donorDetails'
    );

    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    const userId = req.user._id.toString();
    const isOwner = donation.donor._id.toString() === userId;
    const isClaimer =
      donation.claimedBy && donation.claimedBy.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    const payload =
      isOwner || isClaimer || isAdmin
        ? donation.toObject()
        : sanitizePublicDonation(donation);

    return res.status(200).json({
      status: 'success',
      donation: payload,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/donations/:id
 * Allows the owning donor to update a non-expired Available donation.
 */
async function updateDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    if (donation.donor.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only edit your own donations.',
      });
    }

    if (donation.status !== 'Available') {
      return res.status(400).json({
        status: 'error',
        message: `Donations with status "${donation.status}" cannot be edited.`,
      });
    }

    const { error, data } = validateDonationInput(req.body);
    if (error) {
      return res.status(400).json({ status: 'error', message: error });
    }

    Object.assign(donation, data);
    await donation.save();

    return res.status(200).json({
      status: 'success',
      message: 'Donation updated successfully.',
      donation,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/donations/:id/cancel
 * Allows the owning donor to cancel an eligible, non-expired donation.
 */
async function cancelDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    if (donation.donor.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only cancel your own donations.',
      });
    }

    if (!['Available', 'Requested'].includes(donation.status)) {
      return res.status(400).json({
        status: 'error',
        message: `Donations with status "${donation.status}" cannot be cancelled.`,
      });
    }

    donation.status = 'Cancelled';
    await donation.save();

    return res.status(200).json({
      status: 'success',
      message: 'Donation cancelled.',
      donation,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/request
 * Verified organisation atomically requests an Available, non-expired donation.
 */
async function requestDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Available',
        pickupDeadline: { $gt: now },
      },
      {
        $set: {
          status: 'Requested',
          claimedBy: req.user._id,
        },
      },
      { new: true }
    );

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (existing.status === 'Expired' || new Date(existing.pickupDeadline) <= now) {
        return res.status(400).json({
          status: 'error',
          message: 'This donation has expired and can no longer be requested.',
        });
      }
      return res.status(409).json({
        status: 'error',
        message: 'This donation has already been requested or accepted.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Donation requested. Accept it to confirm collection and unlock pickup details.',
      donation: sanitizePublicDonation(updated),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/accept
 * Verified organisation atomically accepts an Available (or self-Requested)
 * non-expired donation, preventing duplicate claims and revealing fullAddress.
 */
async function acceptDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        pickupDeadline: { $gt: now },
        $or: [
          { status: 'Available' },
          { status: 'Requested', claimedBy: req.user._id },
        ],
      },
      {
        $set: {
          status: 'Accepted',
          claimedBy: req.user._id,
          acceptedAt: now,
        },
      },
      { new: true }
    ).populate('donor', 'name phone donorDetails');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (existing.status === 'Expired' || new Date(existing.pickupDeadline) <= now) {
        return res.status(400).json({
          status: 'error',
          message: 'This donation has passed its safe collection deadline and cannot be accepted.',
        });
      }
      return res.status(409).json({
        status: 'error',
        message: 'Another organisation has already claimed this donation.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Donation accepted. Exact pickup address is now unlocked.',
      donation: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/reject
 * Verified organisation declines an Available donation (hiding it from its feed)
 * or releases its own Requested donation back to Available.
 */
async function rejectDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    await syncExpiredDonations({ _id: req.params.id });

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    if (
      donation.status === 'Requested' &&
      donation.claimedBy &&
      donation.claimedBy.toString() === req.user._id.toString()
    ) {
      donation.status = 'Available';
      donation.claimedBy = null;
      if (!donation.rejectedBy.some((id) => id.toString() === req.user._id.toString())) {
        donation.rejectedBy.push(req.user._id);
      }
      await donation.save();

      return res.status(200).json({
        status: 'success',
        message: 'Request declined and donation returned to Available.',
        donation: sanitizePublicDonation(donation),
      });
    }

    if (donation.status === 'Available') {
      await Donation.updateOne(
        { _id: donation._id },
        { $addToSet: { rejectedBy: req.user._id } }
      );
      return res.status(200).json({
        status: 'success',
        message: 'Donation declined and hidden from your organisation feed.',
      });
    }

    return res.status(409).json({
      status: 'error',
      message: `Donations with status "${donation.status}" cannot be rejected.`,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createDonation,
  getAvailableDonations,
  getMyDonations,
  getDonationById,
  updateDonation,
  cancelDonation,
  requestDonation,
  acceptDonation,
  rejectDonation,
};
