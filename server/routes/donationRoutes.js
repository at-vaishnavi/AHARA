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
} = require('../controllers/donationController');
const {
  authenticateToken,
  authorizeRoles,
  requireVerifiedOrganisation,
} = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', authenticateToken, getAvailableDonations);
router.get('/mine', authenticateToken, authorizeRoles('donor'), getMyDonations);
router.get('/:id', authenticateToken, getDonationById);
router.post('/', authenticateToken, authorizeRoles('donor'), createDonation);
router.patch('/:id', authenticateToken, authorizeRoles('donor'), updateDonation);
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

module.exports = router;
