const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');
const { ALLOWED_TIME_SLOTS } = require('../utils/constants');
const { isSlotPastIst, parseUtcMidnight } = require('../utils/dateUtils');
const { validatePasswordStrength } = require('../utils/passwordValidator');

/**
 * GET /api/v1/doctors
 * Returns list of doctors with fees. Uses node-cache (60s TTL) and sets X-Cache: HIT|MISS.
 */
const getDoctors = async (_req, res, next) => {
  try {
    const cachedDoctors = cache.get(DOCTORS_CACHE_KEY);
    if (cachedDoctors) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        count: cachedDoctors.length,
        data: cachedDoctors,
      });
    }

    const doctors = await Doctor.find().sort({ name: 1 }).lean();
    cache.set(DOCTORS_CACHE_KEY, doctors);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      count: doctors.length,
      data: doctors,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/doctors/me
 * Returns the logged-in doctor's own Doctor profile.
 */
const getMyDoctorProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('doctorId');
    if (!user || !user.doctorId) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const doctor = await Doctor.findById(user.doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile record does not exist.',
      });
    }

    return res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/doctors/me/availability
 * Allows the logged-in doctor to toggle their own availability and invalidates cache.
 */
const toggleMyAvailability = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('doctorId');
    if (!user || !user.doctorId) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found for this account.',
      });
    }

    const doctor = await Doctor.findById(user.doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile record does not exist.',
      });
    }

    if (req.body && typeof req.body.isAvailable === 'boolean') {
      doctor.isAvailable = req.body.isAvailable;
    } else {
      doctor.isAvailable = !doctor.isAvailable;
    }

    await doctor.save();
    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/doctors
 * Admin-only endpoint to create a new doctor profile + login credentials.
 */
const createDoctor = async (req, res, next) => {
  let createdDoctor = null;
  try {
    const {
      name,
      email,
      phone,
      password,
      specialization,
      consultationFee,
      qualification = '',
      experienceYears = 0,
      clinicRoom = '',
      isAvailable = true,
    } = req.body;

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      return res.status(400).json({
        success: false,
        message: pwCheck.message,
      });
    }

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    createdDoctor = await Doctor.create({
      name,
      specialization,
      consultationFee: Number(consultationFee),
      qualification,
      experienceYears: Number(experienceYears) || 0,
      clinicRoom,
      isAvailable: Boolean(isAvailable),
    });

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      name: createdDoctor.name,
      email,
      phone,
      password: hashedPassword,
      role: 'doctor',
      doctorId: createdDoctor._id,
    });

    cache.del(DOCTORS_CACHE_KEY);

    return res.status(201).json({
      success: true,
      data: createdDoctor,
    });
  } catch (err) {
    if (createdDoctor) {
      await Doctor.findByIdAndDelete(createdDoctor._id).catch(() => {});
    }
    next(err);
  }
};

/**
 * GET /api/v1/doctors/:id/slots?date=YYYY-MM-DD
 * Returns real-time per-slot availability (available | booked | past | unavailable) for a doctor and date.
 */
const getDoctorSlots = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID format.',
      });
    }

    if (typeof date !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A valid date query parameter (YYYY-MM-DD) is required.',
      });
    }

    const normalizedDate = parseUtcMidnight(date);
    if (!normalizedDate) {
      return res.status(400).json({
        success: false,
        message: 'A valid date query parameter (YYYY-MM-DD) is required.',
      });
    }

    const doctor = await Doctor.findById(id).lean();
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    const bookedAppointments = await Appointment.find({
      doctorId: id,
      date: normalizedDate,
      status: { $ne: 'cancelled' },
    })
      .select('timeSlot')
      .lean();

    const bookedSet = new Set(bookedAppointments.map((a) => a.timeSlot));

    const slots = ALLOWED_TIME_SLOTS.map((timeSlot) => {
      if (!doctor.isAvailable) {
        return { timeSlot, status: 'unavailable', available: false };
      }
      if (bookedSet.has(timeSlot)) {
        return { timeSlot, status: 'booked', available: false };
      }
      if (isSlotPastIst(normalizedDate, timeSlot)) {
        return { timeSlot, status: 'past', available: false };
      }
      return { timeSlot, status: 'available', available: true };
    });

    return res.status(200).json({
      success: true,
      doctorId: doctor._id,
      doctorAvailable: doctor.isAvailable,
      date: normalizedDate.toISOString().split('T')[0],
      data: slots,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/doctors/:id
 * Doctor (own record) or Admin can update availability/details and invalidate the doctors cache.
 */
const toggleDoctorAvailability = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID format.',
      });
    }

    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    if (req.user.role === 'doctor') {
      const doctorUser = await User.findById(req.user.id).select('doctorId');
      if (
        doctorUser?.doctorId &&
        doctorUser.doctorId.toString() !== doctor._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden: you can only update your own availability.',
        });
      }
    }

    if (req.user.role === 'admin' && req.body) {
      const allowedFields = [
        'name',
        'specialization',
        'consultationFee',
        'qualification',
        'experienceYears',
        'clinicRoom',
      ];
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          doctor[field] = req.body[field];
        }
      }
    }

    if (req.body && typeof req.body.isAvailable === 'boolean') {
      doctor.isAvailable = req.body.isAvailable;
    } else if (
      req.body?.consultationFee === undefined &&
      req.body?.specialization === undefined &&
      req.body?.name === undefined
    ) {
      doctor.isAvailable = !doctor.isAvailable;
    }

    await doctor.save();
    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      data: doctor,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/v1/doctors/:id
 * Admin-only endpoint to remove a doctor and their login account, invalidating cache.
 */
const deleteDoctor = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid doctor ID format.',
      });
    }

    const doctor = await Doctor.findByIdAndDelete(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
      });
    }

    await User.deleteMany({ doctorId: doctor._id });
    cache.del(DOCTORS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Removed ${doctor.name} from the clinic.`,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDoctors,
  getMyDoctorProfile,
  toggleMyAvailability,
  createDoctor,
  getDoctorSlots,
  toggleDoctorAvailability,
  deleteDoctor,
};
