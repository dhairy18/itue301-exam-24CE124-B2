const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const User = require('../models/User');
const appointmentEvents = require('../events/appointmentEvents');
const { STATUS_PROGRESSION } = require('../utils/constants');

/**
 * Generates a unique appointment number such as MS1733640000123456.
 */
const generateAppointmentNo = () => {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
};

/**
 * POST /api/v1/appointments
 * Books an appointment for the logged-in patient, computes fee server-side,
 * prevents slot clashes, and emits 'appointment-booked' asynchronously.
 */
const bookAppointment = async (req, res, next) => {
  try {
    const { doctorId, timeSlot, visitType = 'in-person' } = req.body;
    const date = req.normalizedDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: !doctor
          ? 'Selected doctor does not exist.'
          : 'Selected doctor is currently not available for bookings.',
      });
    }

    const existingBooking = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: 'This doctor is already booked for the selected date and time slot.',
      });
    }

    // Server-side fee calculation (80% rounded to nearest rupee for video visits)
    const fee =
      visitType === 'video'
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const appointment = await Appointment.create({
      appointmentNo: generateAppointmentNo(),
      patientId: req.user.id,
      doctorId: doctor._id,
      date,
      timeSlot,
      visitType,
      fee,
      status: 'booked',
    });

    await appointment.populate('doctorId', 'name specialization');

    // Emit event without awaiting so HTTP 201 returns immediately
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date.toISOString().split('T')[0],
      timeSlot: appointment.timeSlot,
    });

    return res.status(201).json({
      success: true,
      data: appointment,
    });
  } catch (err) {
    // Handle atomic partial unique index race condition cleanly as 409 Conflict
    if (err.code === 11000 && err.keyPattern && err.keyPattern.doctorId) {
      return res.status(409).json({
        success: false,
        message: 'This slot was just booked by another patient. Please pick another slot.',
      });
    }
    next(err);
  }
};

/**
 * GET /api/v1/appointments/my
 * Returns the logged-in patient's appointments sorted newest first.
 */
const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/appointments
 * Doctor-only listing of clinic appointments for DoctorPanel status management.
 */
const getAllAppointments = async (req, res, next) => {
  try {
    const doctorUser = await User.findById(req.user.id).select('doctorId');
    const filter = doctorUser?.doctorId ? { doctorId: doctorUser.doctorId } : {};

    const appointments = await Appointment.find(filter)
      .sort({ date: -1, timeSlot: 1 })
      .populate('doctorId', 'name specialization')
      .populate('patientId', 'name phone email');

    return res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/appointments/:id/cancel
 * Owner-only cancellation. Allowed only when status is 'booked'.
 */
const cancelAppointment = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.',
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel appointment in '${appointment.status}' status. Only 'booked' appointments can be cancelled.`,
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/appointments/:id/status
 * Doctor-only forward-only status transition:
 * booked -> checked-in -> in-consultation -> completed.
 */
const updateAppointmentStatus = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID format.',
      });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.',
      });
    }

    // Prevent IDOR: ensure doctor can only progress their own assigned appointments
    const doctorUser = await User.findById(req.user.id).select('doctorId');
    if (
      doctorUser?.doctorId &&
      appointment.doctorId.toString() !== doctorUser.doctorId.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only update appointments assigned to you.',
      });
    }

    const currentIndex = STATUS_PROGRESSION.indexOf(appointment.status);
    if (currentIndex === -1 || currentIndex === STATUS_PROGRESSION.length - 1) {
      return res.status(400).json({
        success: false,
        message: `Cannot update status from '${appointment.status}'.`,
      });
    }

    const nextStatus = STATUS_PROGRESSION[currentIndex + 1];
    if (req.body && req.body.status !== undefined && req.body.status !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${req.body.status}'. Next allowed status is '${nextStatus}'.`,
      });
    }

    appointment.status = nextStatus;
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');
    await appointment.populate('patientId', 'name phone email');

    return res.status(200).json({
      success: true,
      data: appointment,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getAllAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
