const express = require('express');
const {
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
} = require('../controllers/donationController');
const {
  authenticateToken,
  authorizeRoles,
  requireVerifiedOrganisation,
} = require('../middleware/authMiddleware');
const { handleDonationPhotoUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/', authenticateToken, getAvailableDonations);
router.get('/mine', authenticateToken, authorizeRoles('donor'), getMyDonations);
router.get('/:id', authenticateToken, getDonationById);
router.post(
  '/',
  authenticateToken,
  authorizeRoles('donor'),
  handleDonationPhotoUpload,
  createDonation
);
router.patch(
  '/:id',
  authenticateToken,
  authorizeRoles('donor'),
  handleDonationPhotoUpload,
  updateDonation
);
router.patch(
  '/:id/cancel',
  authenticateToken,
  authorizeRoles('donor'),
  cancelDonation
);
router.post(
  '/:id/request',
  authenticateToken,
  requireVerifiedOrganisation,
  requestDonation
);
router.post(
  '/:id/accept',
  authenticateToken,
  requireVerifiedOrganisation,
  acceptDonation
);
router.post(
  '/:id/reject',
  authenticateToken,
  requireVerifiedOrganisation,
  rejectDonation
);
router.post(
  '/:id/collect',
  authenticateToken,
  requireVerifiedOrganisation,
  collectDonation
);
router.post(
  '/:id/confirm-received',
  authenticateToken,
  requireVerifiedOrganisation,
  confirmReceived
);
router.post(
  '/:id/self-delivery',
  authenticateToken,
  authorizeRoles('donor'),
  chooseSelfDelivery
);
router.post(
  '/:id/distribute',
  authenticateToken,
  requireVerifiedOrganisation,
  distributeDonation
);
router.post(
  '/:id/review',
  authenticateToken,
  requireVerifiedOrganisation,
  submitReview
);
router.get('/:id/review', authenticateToken, getDonationReview);

module.exports = router;
