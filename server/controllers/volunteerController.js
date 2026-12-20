const mongoose = require('mongoose');
const Donation = require('../models/Donation');
const User = require('../models/User');
const {
  MAX_PHOTO_COUNT,
  removeLocalDeliveryPhotos,
} = require('../middleware/uploadMiddleware');

function formatTaskForPublicFeed(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  return {
    _id: obj._id,
    foodName: obj.foodName,
    description: obj.description,
    category: obj.category,
    quantity: obj.quantity,
    portions: obj.portions,
    dietaryType: obj.dietaryType,
    areaName: obj.areaName,
    pickupStart: obj.pickupStart,
    pickupDeadline: obj.pickupDeadline,
    acceptedAt: obj.acceptedAt,
    status: obj.status,
    delivery: {
      status: obj.delivery?.status || 'Unassigned',
      windowExpiresAt: obj.delivery?.windowExpiresAt || null,
    },
    organisation: {
      name:
        obj.claimedBy?.organisationDetails?.organisationName ||
        obj.claimedBy?.name ||
        'Verified Organisation',
      organisationType:
        obj.claimedBy?.organisationDetails?.organisationType || 'Organisation',
      area: obj.claimedBy?.address ? obj.claimedBy.address.split(',').slice(-1)[0].trim() : '',
    },
  };
}

const UNASSIGNED_DELIVERY_FILTER = [
  { 'delivery.status': 'Unassigned' },
  { 'delivery.status': { $exists: false } },
  { delivery: { $exists: false } },
];

/**
 * GET /api/volunteers/tasks
 * Lists Accepted, non-expired donations awaiting volunteer assignment.
 * Private donor pickup addresses and exact organisation addresses are omitted.
 */
async function getAvailableTasks(req, res, next) {
  try {
    const now = new Date();
    const docs = await Donation.find({
      status: 'Accepted',
      pickupDeadline: { $gt: now },
      $or: UNASSIGNED_DELIVERY_FILTER,
    })
      .select('-fullAddress -__v')
      .populate('claimedBy', 'name address organisationDetails.organisationName organisationDetails.organisationType')
      .sort({ pickupDeadline: 1, acceptedAt: 1 });

    const tasks = docs.map(formatTaskForPublicFeed);

    return res.status(200).json({
      status: 'success',
      tasks,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/volunteers/tasks/:id/accept
 * Atomically assigns an Accepted, Unassigned, non-expired task to one volunteer.
 */
async function acceptTask(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid task ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Accepted',
        pickupDeadline: { $gt: now },
        $or: UNASSIGNED_DELIVERY_FILTER,
      },
      {
        $set: {
          'delivery.volunteer': req.user._id,
          'delivery.status': 'Assigned',
          'delivery.assignedAt': now,
          'delivery.cancelledAt': null,
          'delivery.cancellationNote': '',
          'delivery.reopenBlockedReason': '',
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone')
      .populate('claimedBy', 'name phone address organisationDetails.organisationName organisationDetails.organisationType');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Delivery task not found.' });
      }
      if (existing.status !== 'Accepted') {
        return res.status(400).json({
          status: 'error',
          message: 'Only organisation-accepted donations are eligible for volunteer delivery.',
        });
      }
      if (new Date(existing.pickupDeadline) <= now) {
        return res.status(400).json({
          status: 'error',
          message: 'This donation has passed its safe collection deadline.',
        });
      }
      return res.status(409).json({
        status: 'error',
        message: 'This delivery task has already been assigned to another volunteer.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Delivery task assigned to you. Pickup and destination addresses are now unlocked.',
      delivery: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/volunteers/deliveries
 * Lists all deliveries assigned to the authenticated volunteer.
 */
async function getMyDeliveries(req, res, next) {
  try {
    const deliveries = await Donation.find({
      'delivery.volunteer': req.user._id,
    })
      .select('-__v')
      .populate('donor', 'name phone')
      .populate('claimedBy', 'name phone address organisationDetails.organisationName organisationDetails.organisationType')
      .sort({ 'delivery.assignedAt': -1, updatedAt: -1 });

    return res.status(200).json({
      status: 'success',
      deliveries,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/volunteers/deliveries/:id/pickup
 * Assigned volunteer marks the delivery as PickedUp.
 */
async function markPickedUp(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid delivery ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Accepted',
        'delivery.volunteer': req.user._id,
        'delivery.status': 'Assigned',
      },
      {
        $set: {
          'delivery.status': 'PickedUp',
          'delivery.pickedUpAt': now,
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone')
      .populate('claimedBy', 'name phone address organisationDetails.organisationName organisationDetails.organisationType');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Delivery task not found.' });
      }
      if (
        !existing.delivery?.volunteer ||
        existing.delivery.volunteer.toString() !== req.user._id.toString()
      ) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the assigned volunteer can update this delivery.',
        });
      }
      if (['PickedUp', 'Delivered'].includes(existing.delivery?.status)) {
        return res.status(409).json({
          status: 'error',
          message: `This delivery has already been marked as ${existing.delivery.status}.`,
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Delivery must be Assigned before it can be marked as Picked Up.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Food marked as Picked Up. Please transport it safely to the organisation.',
      delivery: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/volunteers/deliveries/:id/deliver
 * Assigned volunteer marks the delivery as Delivered.
 * Does NOT mark Donation.status as Collected (organisation must confirm receipt).
 */
async function markDelivered(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid delivery ID.' });
    }

    const now = new Date();
    const updated = await Donation.findOneAndUpdate(
      {
        _id: req.params.id,
        status: 'Accepted',
        'delivery.volunteer': req.user._id,
        'delivery.status': 'PickedUp',
      },
      {
        $set: {
          'delivery.status': 'Delivered',
          'delivery.deliveredAt': now,
        },
      },
      { new: true }
    )
      .populate('donor', 'name phone')
      .populate('claimedBy', 'name phone address organisationDetails.organisationName organisationDetails.organisationType');

    if (!updated) {
      const existing = await Donation.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ status: 'error', message: 'Delivery task not found.' });
      }
      if (
        !existing.delivery?.volunteer ||
        existing.delivery.volunteer.toString() !== req.user._id.toString()
      ) {
        return res.status(403).json({
          status: 'error',
          message: 'Only the assigned volunteer can update this delivery.',
        });
      }
      if (existing.delivery?.status === 'Delivered') {
        return res.status(409).json({
          status: 'error',
          message: 'This delivery has already been marked as Delivered.',
        });
      }
      return res.status(400).json({
        status: 'error',
        message: 'Delivery must be Picked Up before it can be marked as Delivered.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Delivery marked as Delivered. Awaiting organisation receipt confirmation.',
      delivery: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/volunteers/deliveries/:id/proof
 * Allows the assigned volunteer to upload up to 5 delivery proof photographs
 * after marking the delivery as Delivered, without changing donation/delivery status.
 */
async function uploadDeliveryProof(req, res, next) {
  const uploadedFiles = req.uploadedProofFiles || [];
  const uploadedPaths = uploadedFiles.map((file) => `/uploads/deliveries/${file.filename}`);
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      if (uploadedPaths.length > 0) removeLocalDeliveryPhotos(uploadedPaths);
      return res.status(400).json({ status: 'error', message: 'Invalid delivery ID.' });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      if (uploadedPaths.length > 0) removeLocalDeliveryPhotos(uploadedPaths);
      return res.status(404).json({ status: 'error', message: 'Delivery task not found.' });
    }

    if (
      !donation.delivery?.volunteer ||
      donation.delivery.volunteer.toString() !== req.user._id.toString()
    ) {
      if (uploadedPaths.length > 0) removeLocalDeliveryPhotos(uploadedPaths);
      return res.status(403).json({
        status: 'error',
        message: 'Only the assigned volunteer can upload delivery proof.',
      });
    }

    if (donation.status !== 'Accepted' || donation.delivery?.status !== 'Delivered') {
      if (uploadedPaths.length > 0) removeLocalDeliveryPhotos(uploadedPaths);
      return res.status(400).json({
        status: 'error',
        message:
          'Delivery proof can only be uploaded after the delivery is marked as Delivered and before receipt confirmation.',
      });
    }

    if (uploadedPaths.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please select at least one JPG, JPEG, PNG, or WEBP delivery proof photo.',
      });
    }

    const existingProofs = Array.isArray(donation.delivery.proofImages)
      ? donation.delivery.proofImages.filter(Boolean)
      : [];

    const mergedProofs = [...existingProofs, ...uploadedPaths];
    if (mergedProofs.length > MAX_PHOTO_COUNT) {
      removeLocalDeliveryPhotos(uploadedPaths);
      return res.status(400).json({
        status: 'error',
        message: `You can upload a maximum of ${MAX_PHOTO_COUNT} delivery proof photos per delivery (${existingProofs.length} already uploaded).`,
      });
    }

    donation.delivery.proofImages = mergedProofs;
    donation.delivery.proofUploadedAt = new Date();
    await donation.save();

    const populated = await Donation.findById(donation._id)
      .populate('donor', 'name phone')
      .populate(
        'claimedBy',
        'name phone address organisationDetails.organisationName organisationDetails.organisationType'
      );

    return res.status(200).json({
      status: 'success',
      message: 'Delivery proof photograph(s) uploaded successfully.',
      delivery: populated,
    });
  } catch (err) {
    if (uploadedPaths.length > 0) removeLocalDeliveryPhotos(uploadedPaths);
    return next(err);
  }
}

/**
 * POST /api/volunteers/deliveries/:id/cancel
 * Assigned volunteer cancels an Assigned (not yet PickedUp) delivery.
 * Reopens task if safe collection deadline is still in the future.
 */
async function cancelAssignment(req, res, next) {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ status: 'error', message: 'Invalid delivery ID.' });
    }

    const existing = await Donation.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ status: 'error', message: 'Delivery task not found.' });
    }

    if (
      !existing.delivery?.volunteer ||
      existing.delivery.volunteer.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        status: 'error',
        message: 'Only the assigned volunteer can cancel this assignment.',
      });
    }

    if (existing.delivery?.status !== 'Assigned') {
      return res.status(400).json({
        status: 'error',
        message: 'Only Assigned deliveries (before pickup) can be cancelled.',
      });
    }

    const now = new Date();
    const canReopen = new Date(existing.pickupDeadline) > now;
    const note = String(req.body?.reason || '').trim();

    const updated = await Donation.findOneAndUpdate(
      {
        _id: existing._id,
        'delivery.volunteer': req.user._id,
        'delivery.status': 'Assigned',
      },
      {
        $set: {
          'delivery.volunteer': null,
          'delivery.status': canReopen ? 'Unassigned' : 'Cancelled',
          'delivery.assignedAt': null,
          'delivery.cancelledAt': now,
          'delivery.cancellationNote': note,
          'delivery.reopenBlockedReason': canReopen
            ? ''
            : 'Safe collection deadline has passed; task was not reopened.',
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        status: 'error',
        message: 'Unable to cancel assignment due to a concurrent update.',
      });
    }

    return res.status(200).json({
      status: 'success',
      reopened: canReopen,
      message: canReopen
        ? 'Assignment cancelled and task reopened for other volunteers.'
        : 'Assignment cancelled. Task was not reopened because the safe collection deadline has passed.',
      delivery: updated,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/volunteers/profile
 * Returns the authenticated volunteer's own profile and private base location.
 */
async function getVolunteerProfile(req, res, next) {
  try {
    const volunteer = await User.findById(req.user._id);
    if (!volunteer) {
      return res.status(404).json({ status: 'error', message: 'Volunteer not found.' });
    }
    return res.status(200).json({
      status: 'success',
      volunteer,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/volunteers/profile
 * Updates the authenticated volunteer's service area, transport mode, and optional coordinates.
 */
async function updateVolunteerProfile(req, res, next) {
  try {
    const volunteer = await User.findById(req.user._id);
    if (!volunteer) {
      return res.status(404).json({ status: 'error', message: 'Volunteer not found.' });
    }

    const details = volunteer.volunteerDetails || {};
    if (req.body.serviceArea !== undefined) {
      details.serviceArea = String(req.body.serviceArea || '').trim();
    }
    if (req.body.transportMode !== undefined) {
      details.transportMode = String(req.body.transportMode || '').trim();
    }

    if (req.body.location !== undefined) {
      const loc = req.body.location;
      if (loc === null || (loc.lat === null && loc.lng === null)) {
        details.location = { lat: null, lng: null };
      } else {
        const lat = Number(loc.lat);
        const lng = Number(loc.lng);
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          return res.status(400).json({
            status: 'error',
            message:
              'Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
          });
        }
        details.location = { lat, lng };
      }
    }

    volunteer.volunteerDetails = details;
    await volunteer.save();

    return res.status(200).json({
      status: 'success',
      message: 'Volunteer location & profile updated successfully.',
      volunteer,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAvailableTasks,
  acceptTask,
  getMyDeliveries,
  markPickedUp,
  markDelivered,
  uploadDeliveryProof,
  cancelAssignment,
  getVolunteerProfile,
  updateVolunteerProfile,
};
