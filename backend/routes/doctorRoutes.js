const express = require('express');
const {
  getDoctors,
  getMyDoctorProfile,
  toggleMyAvailability,
  createDoctor,
  getDoctorSlots,
  toggleDoctorAvailability,
  deleteDoctor,
} = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.get('/', getDoctors);
router.post('/', authGuard, authorize('admin'), createDoctor);
router.get('/me', authGuard, authorize('doctor'), getMyDoctorProfile);
router.patch('/me/availability', authGuard, authorize('doctor'), toggleMyAvailability);
router.get('/:id/slots', getDoctorSlots);
router.patch('/:id', authGuard, authorize('doctor', 'admin'), toggleDoctorAvailability);
router.delete('/:id', authGuard, authorize('admin'), deleteDoctor);

module.exports = router;
