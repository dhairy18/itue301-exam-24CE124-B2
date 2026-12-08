const mongoose = require('mongoose');
const { ALLOWED_TIME_SLOTS, ALLOWED_VISIT_TYPES } = require('../utils/constants');
const { getIstClock, isSlotPastIst, parseUtcMidnight } = require('../utils/dateUtils');

/**
 * Pre-DB validation for POST /api/v1/appointments.
 * Validates doctorId, non-past date/slot in IST, allowed timeSlot, and allowed visitType.
 */
const validateAppointment = (req, res, next) => {
  const { doctorId, date, timeSlot, visitType } = req.body;

  if (!doctorId || !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid doctorId is required.',
    });
  }

  const appointmentDate = parseUtcMidnight(date);
  if (!appointmentDate) {
    return res.status(400).json({
      success: false,
      message: 'A valid appointment date is required.',
    });
  }

  const { todayIstUtc } = getIstClock();
  if (appointmentDate < todayIstUtc) {
    return res.status(400).json({
      success: false,
      message: 'Appointment date cannot be in the past.',
    });
  }

  if (!timeSlot || !ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}`,
    });
  }

  if (isSlotPastIst(appointmentDate, timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `The ${timeSlot} IST slot has already passed for today. Please choose an upcoming slot.`,
    });
  }

  if (visitType !== undefined && !ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed types: ${ALLOWED_VISIT_TYPES.join(', ')}`,
    });
  }

  req.normalizedDate = appointmentDate;
  next();
};

module.exports = validateAppointment;
