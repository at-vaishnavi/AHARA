const express = require('express');
const {
  createDonation,
  getAvailableDonations,
  getMyDonations,
  getDonationById,
  updateDonation,
  cancelDonation,
} = require('../controllers/donationController');
const {
  authenticateToken,
  authorizeRoles,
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

module.exports = router;
