const User = require('../models/User');
const Donation = require('../models/Donation');

function parseOptionalCoordinates(location) {
  if (!location || (location.lat === undefined && location.lng === undefined)) {
    return { value: null };
  }
  if (location.lat === null && location.lng === null) {
    return { value: { lat: null, lng: null } };
  }

  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      error: 'Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).',
    };
  }

  return { value: { lat, lng } };
}

/**
 * GET /api/organisations/profile
 * Returns the authenticated organisation's own profile.
 */
async function getOrganisationProfile(req, res) {
  return res.status(200).json({
    status: 'success',
    organisation: req.user.toJSON(),
  });
}

/**
 * PATCH /api/organisations/profile
 * Allows an authenticated organisation to update only its own profile.
 */
async function updateOrganisationProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.role !== 'organisation') {
      return res.status(403).json({
        status: 'error',
        message: 'Only organisations can update an organisation profile.',
      });
    }

    const {
      name,
      phone,
      address,
      organisationName,
      organisationType,
      description,
      registrationNumber,
      capacityPortions,
      dietaryPreference,
      foodRequirements,
      location,
    } = req.body;

    if (capacityPortions !== undefined && capacityPortions !== '') {
      const cap = Number(capacityPortions);
      if (!Number.isFinite(cap) || cap < 1) {
        return res.status(400).json({
          status: 'error',
          message: 'Capacity portions must be at least 1.',
        });
      }
      user.organisationDetails.capacityPortions = cap;
    }

    const coordCheck = parseOptionalCoordinates(location);
    if (coordCheck.error) {
      return res.status(400).json({ status: 'error', message: coordCheck.error });
    }
    if (coordCheck.value) {
      user.organisationDetails.location = coordCheck.value;
    }

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }
    if (address !== undefined) {
      user.address = String(address).trim();
    }
    if (organisationName !== undefined) {
      user.organisationDetails.organisationName = String(organisationName).trim();
    }
    if (organisationType !== undefined) {
      user.organisationDetails.organisationType = String(organisationType).trim();
    }
    if (description !== undefined) {
      user.organisationDetails.description = String(description).trim();
    }
    if (registrationNumber !== undefined) {
      user.organisationDetails.registrationNumber = String(registrationNumber).trim();
    }
    if (dietaryPreference !== undefined) {
      user.organisationDetails.dietaryPreference = String(dietaryPreference).trim();
    }
    if (foodRequirements !== undefined) {
      user.organisationDetails.foodRequirements = String(foodRequirements).trim();
    }

    await user.save();

    return res.status(200).json({
      status: 'success',
      message: 'Organisation profile updated successfully.',
      organisation: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/organisations/locations
 * Returns active verified organisations that have coordinates stored in MongoDB
 * (no private personal contact info exposed).
 */
async function getOrganisationLocations(req, res, next) {
  try {
    const orgs = await User.find({
      role: 'organisation',
      status: 'active',
      'organisationDetails.location.lat': { $ne: null },
      'organisationDetails.location.lng': { $ne: null },
    })
      .select('name address organisationDetails')
      .limit(100);

    return res.status(200).json({
      status: 'success',
      organisations: orgs,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/organisations/donations
 * Lists donations requested or accepted by the authenticated verified organisation.
 * Reveals donor fullAddress only for Accepted donations claimed by this organisation.
 */
async function getOrganisationDonations(req, res, next) {
  try {
    const docs = await Donation.find({
      claimedBy: req.user._id,
      status: {
        $in: [
          'Requested',
          'Accepted',
          'Collected',
          'Distributed',
          'Reviewed',
          'Completed',
        ],
      },
    })
      .populate('donor', 'name phone donorDetails')
      .populate('delivery.volunteer', 'name phone volunteerDetails.serviceArea volunteerDetails.transportMode')
      .populate('review', 'rating feedback createdAt')
      .sort({ updatedAt: -1 });

    const donations = docs.map((doc) => {
      const obj = doc.toObject();
      delete obj.__v;
      if (
        !['Accepted', 'Collected', 'Distributed', 'Reviewed', 'Completed'].includes(
          obj.status
        )
      ) {
        delete obj.fullAddress;
      }
      return obj;
    });

    return res.status(200).json({
      status: 'success',
      donations,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getOrganisationProfile,
  updateOrganisationProfile,
  getOrganisationLocations,
  getOrganisationDonations,
};
