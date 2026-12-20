const mongoose = require('mongoose');
const Donation = require('../models/Donation');
const Review = require('../models/Review');
const { FOOD_CATEGORIES, DIETARY_TYPES } = require('../models/Donation');
const {
  MAX_PHOTO_COUNT,
  removeLocalDonationPhotos,
} = require('../middleware/uploadMiddleware');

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

function parseStringList(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed)
          ? parsed.map((item) => String(item || '').trim()).filter(Boolean)
          : [];
      } catch {
        return [];
      }
    }
    return [trimmed];
  }
  return [];
}

function getExistingDonationImages(donation) {
  if (Array.isArray(donation?.imageUrls) && donation.imageUrls.length > 0) {
    return donation.imageUrls.filter(Boolean);
  }
  if (donation?.imageUrl) {
    return [donation.imageUrl];
  }
  return [];
}

async function cleanupUnusedLocalPhotos(urls = [], excludeDonationId = null) {
  const localUrls = urls.filter((url) => url && url.startsWith('/uploads/donations/'));
  if (localUrls.length === 0) return;

  const query = {
    $or: [{ imageUrls: { $in: localUrls } }, { imageUrl: { $in: localUrls } }],
  };
  if (excludeDonationId) {
    query._id = { $ne: excludeDonationId };
  }

  const referencingDocs = await Donation.find(query)
    .select('imageUrl imageUrls')
    .lean();

  const stillReferenced = new Set();
  referencingDocs.forEach((doc) => {
    if (doc.imageUrl) stillReferenced.add(doc.imageUrl);
    if (Array.isArray(doc.imageUrls)) {
      doc.imageUrls.forEach((u) => stillReferenced.add(u));
    }
  });

  const toDelete = localUrls.filter((url) => !stillReferenced.has(url));
  if (toDelete.length > 0) {
    removeLocalDonationPhotos(toDelete);
  }
}

function validateDonationInput(body, uploadedFiles = [], existingImages = null) {
  const foodName = String(body.foodName || '').trim();
  const description = String(body.description || '').trim();
  const category = String(body.category || '').trim();
  const quantity = String(body.quantity || '').trim();
  const portions = Number(body.portions);
  const dietaryType = String(body.dietaryType || '').trim();
  const storageNeeds = String(body.storageNeeds || '').trim();
  const areaName = String(body.areaName || '').trim();
  const fullAddress = String(body.fullAddress || '').trim();

  const removeImage = body.removeImage === true || body.removeImage === 'true';
  const newUploadedPaths = (Array.isArray(uploadedFiles) ? uploadedFiles : []).map(
    (file) => `/uploads/donations/${file.filename}`
  );

  let baseImages = [];
  if (body.keptImageUrls !== undefined) {
    baseImages = parseStringList(body.keptImageUrls);
  } else if (removeImage) {
    baseImages = [];
  } else if (body.imageUrls !== undefined) {
    baseImages = parseStringList(body.imageUrls);
  } else if (body.imageUrl !== undefined) {
    const single = String(body.imageUrl || '').trim();
    baseImages = single ? [single] : [];
  } else if (Array.isArray(existingImages)) {
    baseImages = existingImages.filter(Boolean);
  }

  const imageUrls = [...new Set([...baseImages, ...newUploadedPaths])];
  const imageUrl = imageUrls[0] || '';

  let parsedLocation = body.location;
  if (typeof parsedLocation === 'string') {
    try {
      parsedLocation = JSON.parse(parsedLocation);
    } catch {
      parsedLocation = null;
    }
  }

  let location = { lat: null, lng: null };
  if (
    parsedLocation &&
    parsedLocation.lat !== undefined &&
    parsedLocation.lat !== null &&
    parsedLocation.lat !== '' &&
    parsedLocation.lng !== undefined &&
    parsedLocation.lng !== null &&
    parsedLocation.lng !== ''
  ) {
    const lat = Number(parsedLocation.lat);
    const lng = Number(parsedLocation.lng);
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

  let rawAllergens = body.allergens;
  if (typeof rawAllergens === 'string') {
    const trimmedAllergens = rawAllergens.trim();
    if (trimmedAllergens.startsWith('[')) {
      try {
        rawAllergens = JSON.parse(trimmedAllergens);
      } catch {
        rawAllergens = [];
      }
    } else if (trimmedAllergens) {
      rawAllergens = [trimmedAllergens];
    } else {
      rawAllergens = [];
    }
  }

  const allergens = Array.isArray(rawAllergens)
    ? rawAllergens.map((a) => String(a).trim()).filter(Boolean)
    : [];
  const isUntouchedConfirmed =
    body.isUntouchedConfirmed === true || body.isUntouchedConfirmed === 'true';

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

  if (imageUrls.length > MAX_PHOTO_COUNT) {
    return {
      error: `You can attach a maximum of ${MAX_PHOTO_COUNT} food photos per donation.`,
    };
  }

  const invalidImage = imageUrls.find(
    (url) => !/^https?:\/\/.+/i.test(url) && !url.startsWith('/uploads/donations/')
  );
  if (invalidImage) {
    return {
      error: 'Each food image must be a valid uploaded photo or http(s) URL.',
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
      imageUrls,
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
  const uploadedFiles = req.uploadedFoodFiles || (req.file ? [req.file] : []);
  const uploadedPaths = uploadedFiles.map((file) => `/uploads/donations/${file.filename}`);
  try {
    const { error, data } = validateDonationInput(req.body, uploadedFiles);
    if (error) {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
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
    if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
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
      .populate('claimedBy', 'name organisationDetails.organisationName organisationDetails.organisationType')
      .populate('delivery.volunteer', 'name volunteerDetails.serviceArea volunteerDetails.transportMode')
      .populate('review', 'rating feedback createdAt organisation')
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

    const donation = await Donation.findById(req.params.id)
      .populate('donor', 'name donorDetails')
      .populate('claimedBy', 'name organisationDetails.organisationName organisationDetails.organisationType')
      .populate('delivery.volunteer', 'name volunteerDetails.serviceArea volunteerDetails.transportMode')
      .populate('review', 'rating feedback createdAt organisation');

    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    const userId = req.user._id.toString();
    const isOwner = donation.donor._id.toString() === userId;
    const isClaimer =
      donation.claimedBy && donation.claimedBy._id.toString() === userId;
    const isAssignedVolunteer =
      donation.delivery &&
      donation.delivery.volunteer &&
      donation.delivery.volunteer._id.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    const isClaimedLifecycle = [
      'Accepted',
      'Collected',
      'Distributed',
      'Reviewed',
      'Completed',
    ].includes(donation.status);

    if (isClaimedLifecycle && !isOwner && !isClaimer && !isAssignedVolunteer && !isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'This donation has already been accepted by another organisation.',
      });
    }

    const payload =
      isOwner || isClaimer || isAssignedVolunteer || isAdmin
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
  const uploadedFiles = req.uploadedFoodFiles || (req.file ? [req.file] : []);
  const uploadedPaths = uploadedFiles.map((file) => `/uploads/donations/${file.filename}`);
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    if (donation.status === 'Available' && donation.pickupDeadline <= new Date()) {
      donation.status = 'Expired';
      await donation.save();
    }

    if (donation.donor.toString() !== req.user._id.toString()) {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
      return res.status(403).json({
        status: 'error',
        message: 'You can only edit your own donations.',
      });
    }

    if (donation.status !== 'Available') {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
      return res.status(400).json({
        status: 'error',
        message: `Donations with status "${donation.status}" cannot be edited.`,
      });
    }

    const previousImages = getExistingDonationImages(donation);
    const { error, data } = validateDonationInput(req.body, uploadedFiles, previousImages);
    if (error) {
      if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
      return res.status(400).json({ status: 'error', message: error });
    }

    Object.assign(donation, data);
    await donation.save();

    const removedImages = previousImages.filter((url) => !data.imageUrls.includes(url));
    if (removedImages.length > 0) {
      await cleanupUnusedLocalPhotos(removedImages, donation._id);
    }

    return res.status(200).json({
      status: 'success',
      message: 'Donation updated successfully.',
      donation,
    });
  } catch (err) {
    if (uploadedPaths.length > 0) removeLocalDonationPhotos(uploadedPaths);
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
          'delivery.status': 'Unassigned',
          'delivery.windowExpiresAt': new Date(now.getTime() + 30 * 60 * 1000),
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

/**
 * POST /api/donations/:id/collect
 * Accepting organisation confirms physical collection of an Accepted donation.
 */
async function collectDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Accepted',
        claimedBy: req.user._id,
        'delivery.status': { $nin: ['Assigned', 'PickedUp'] },
      },
      {
        $set: {
          status: 'Collected',
          collectedAt: now,
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone donorDetails')
      .populate('delivery.volunteer', 'name phone volunteerDetails.serviceArea volunteerDetails.transportMode')
      .populate('review', 'rating feedback createdAt');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (!existing.claimedBy || existing.claimedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the organisation that accepted this donation can mark it as collected.',
        });
      }
      if (['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(existing.status)) {
        return res.status(409).json({
          status: 'error',
          message: `This donation has already been marked as ${existing.status}.`,
        });
      }
      if (['Assigned', 'PickedUp'].includes(existing.delivery?.status)) {
        return res.status(400).json({
          status: 'error',
          message: 'A volunteer is delivering this donation. Confirm receipt after the volunteer marks it Delivered.',
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Donation must be Accepted before it can be marked as Collected.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Donation marked as Collected.',
      donation: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/distribute
 * Accepting organisation confirms physical distribution of a Collected donation.
 */
async function distributeDonation(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Collected',
        claimedBy: req.user._id,
      },
      {
        $set: {
          status: 'Distributed',
          distributedAt: now,
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone donorDetails')
      .populate('review', 'rating feedback createdAt');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (!existing.claimedBy || existing.claimedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the organisation that accepted this donation can mark it as distributed.',
        });
      }
      if (['Distributed', 'Reviewed', 'Completed'].includes(existing.status)) {
        return res.status(409).json({
          status: 'error',
          message: `This donation has already been marked as ${existing.status}.`,
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Donation must be marked as Collected before it can be marked as Distributed.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Donation marked as Distributed. You may now submit a review.',
      donation: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/review
 * Accepting organisation submits a 1-5 star review after Distributed status.
 */
async function submitReview(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const rating = Number(req.body.rating);
    const feedback = String(req.body.feedback || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        status: 'error',
        message: 'Rating must be a whole number between 1 and 5 stars.',
      });
    }

    if (!feedback || feedback.length < 3) {
      return res.status(400).json({
        status: 'error',
        message: 'Written feedback (at least 3 characters) is required.',
      });
    }

    const existing = await Donation.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    if (!existing.claimedBy || existing.claimedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        status: 'error',
        message: 'Only the organisation that accepted this donation can submit a review.',
      });
    }

    if (existing.status === 'Reviewed' || existing.review) {
      return res.status(409).json({
        status: 'error',
        message: 'A review has already been submitted for this donation.',
      });
    }

    if (existing.status !== 'Distributed') {
      return res.status(400).json({
        status: 'error',
        message: 'Reviews can only be submitted after the donation is marked as Distributed.',
      });
    }

    const now = new Date();
    // Atomically lock Distributed -> Reviewed before creating Review to prevent races
    const lockedDonation = await Donation.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Distributed',
        claimedBy: req.user._id,
        review: null,
      },
      {
        $set: {
          status: 'Reviewed',
          reviewedAt: now,
        },
      },
      { new: true }
    );

    if (!lockedDonation) {
      return res.status(409).json({
        status: 'error',
        message: 'A review has already been submitted for this donation.',
      });
    }

    let review;
    try {
      review = await Review.create({
        donation: lockedDonation._id,
        donor: lockedDonation.donor,
        organisation: req.user._id,
        rating,
        feedback,
      });
    } catch (createErr) {
      // Roll back status if Review creation fails
      await Donation.updateOne(
        { _id: lockedDonation._id, status: 'Reviewed', review: null },
        { $set: { status: 'Distributed', reviewedAt: null } }
      );
      if (createErr.code === 11000) {
        return res.status(409).json({
          status: 'error',
          message: 'A review has already been submitted for this donation.',
        });
      }
      throw createErr;
    }

    const updatedDonation = await Donation.findByIdAndUpdate(
      lockedDonation._id,
      { $set: { review: review._id } },
      { new: true }
    )
      .populate('donor', 'name phone donorDetails')
      .populate('review', 'rating feedback createdAt');

    return res.status(201).json({
      status: 'success',
      message: 'Review submitted successfully. Thank you!',
      review,
      donation: updatedDonation,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/donations/:id/review
 * Returns the submitted review only to the owning donor, accepting organisation, or admin.
 */
async function getDonationReview(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ status: 'error', message: 'Donation not found.' });
    }

    const userId = req.user._id.toString();
    const isOwner = donation.donor.toString() === userId;
    const isClaimer = donation.claimedBy && donation.claimedBy.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isClaimer && !isAdmin) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to view this review.',
      });
    }

    const review = await Review.findOne({ donation: donation._id }).populate(
      'organisation',
      'name organisationDetails.organisationName organisationDetails.organisationType'
    );

    if (!review) {
      return res.status(404).json({
        status: 'error',
        message: 'No review has been submitted for this donation yet.',
      });
    }

    return res.status(200).json({
      status: 'success',
      review,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/confirm-received
 * Accepting organisation confirms physical receipt after volunteer delivery
 * (or donor self-delivery), transitioning Donation.status to Collected.
 */
async function confirmReceived(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Accepted',
        claimedBy: req.user._id,
        'delivery.status': { $in: ['Delivered', 'SelfDelivery'] },
      },
      {
        $set: {
          status: 'Collected',
          collectedAt: now,
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone donorDetails')
      .populate('delivery.volunteer', 'name phone volunteerDetails.serviceArea volunteerDetails.transportMode')
      .populate('review', 'rating feedback createdAt');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (!existing.claimedBy || existing.claimedBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the accepting organisation can confirm food receipt.',
        });
      }
      if (['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(existing.status)) {
        return res.status(409).json({
          status: 'error',
          message: 'Food receipt has already been confirmed for this donation.',
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Food receipt can only be confirmed after volunteer delivery (or donor self-delivery).',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Food receipt confirmed. Donation marked as Collected.',
      donation: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/donations/:id/self-delivery
 * Owning donor chooses self-delivery if no volunteer accepts within 30 minutes
 * (or while delivery is Unassigned).
 */
async function chooseSelfDelivery(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid donation ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        donor: req.user._id,
        status: 'Accepted',
        $or: [
          { 'delivery.status': 'Unassigned' },
          { 'delivery.status': { $exists: false } },
          { delivery: { $exists: false } },
        ],
      },
      {
        $set: {
          'delivery.status': 'SelfDelivery',
          'delivery.selfDeliveryAt': now,
        },
      },
      { new: true }
    )
      .populate('claimedBy', 'name organisationDetails.organisationName organisationDetails.organisationType')
      .populate('review', 'rating feedback createdAt organisation');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Donation not found.' });
      }
      if (existing.donor.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the owning donor can choose self-delivery.',
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Self-delivery is only available for Accepted donations awaiting a volunteer.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Self-delivery selected. The accepting organisation can confirm receipt upon arrival.',
      donation: updated,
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
  collectDonation,
  confirmReceived,
  chooseSelfDelivery,
  distributeDonation,
  submitReview,
  getDonationReview,
};
