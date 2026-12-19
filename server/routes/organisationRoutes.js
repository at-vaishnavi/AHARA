const express = require('express');
const {
  getOrganisationProfile,
  updateOrganisationProfile,
  getOrganisationLocations,
  getOrganisationDonations,
} = require('../controllers/organisationController');
const {
  authenticateToken,
  authorizeRoles,
  requireVerifiedOrganisation,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.get(
  '/profile',
  authenticateToken,
  authorizeRoles('organisation'),
  getOrganisationProfile
);
router.patch(
  '/profile',
  authenticateToken,
  authorizeRoles('organisation'),
  updateOrganisationProfile
);
router.get('/locations', authenticateToken, getOrganisationLocations);
router.get(
  '/donations',
  authenticateToken,
  requireVerifiedOrganisation,
  getOrganisationDonations
);

module.exports = router;
