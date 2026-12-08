const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');
const { ALLOWED_TIME_SLOTS } = require('../utils/constants');
const { isSlotPastIst, parseUtcMidnight } = require('../utils/dateUtils');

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
 * GET /api/v1/doctors/:id/slots?date=YYYY-MM-DD
 * Returns real-time per-slot availability (available | booked | past | unavailable) for a doctor and date.
 */
const getDoctorSlots = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date } = req.query;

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
 * Doctor-only endpoint to toggle availability and invalidate the doctors cache.
 */
const toggleDoctorAvailability = async (req, res, next) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.',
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

module.exports = {
  getDoctors,
  getDoctorSlots,
  toggleDoctorAvailability,
};
