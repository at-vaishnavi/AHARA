const express = require('express');
const {
  getAvailableTasks,
  acceptTask,
  getMyDeliveries,
  markPickedUp,
  markDelivered,
  uploadDeliveryProof,
  cancelAssignment,
  getVolunteerProfile,
  updateVolunteerProfile,
} = require('../controllers/volunteerController');
const {
  authenticateToken,
  requireActiveVolunteer,
} = require('../middleware/authMiddleware');
const { handleDeliveryProofUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(authenticateToken, requireActiveVolunteer);

router.get('/profile', getVolunteerProfile);
router.patch('/profile', updateVolunteerProfile);
router.get('/tasks', getAvailableTasks);
router.post('/tasks/:id/accept', acceptTask);
router.get('/deliveries', getMyDeliveries);
router.post('/deliveries/:id/pickup', markPickedUp);
router.post('/deliveries/:id/deliver', markDelivered);
router.post('/deliveries/:id/proof', handleDeliveryProofUpload, uploadDeliveryProof);
router.post('/deliveries/:id/cancel', cancelAssignment);

module.exports = router;
