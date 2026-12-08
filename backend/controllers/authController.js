const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');

const SALT_ROUNDS = 10;
// Pre-computed dummy hash for constant-time password checks when user is missing
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uT8hM8vG.mS9dO1v5z9h3iN9W6G5e';

const signToken = (user) => {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '1h' }
  );
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  doctorId: user.doctorId || null,
});

/**
 * POST /api/v1/auth/register
 * Registers a new patient account. Always forces role = 'patient'.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters long.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'patient', // Ignore any role sent by the client
    });

    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/auth/register-doctor
 * Registers a new doctor account along with their Doctor profile and invalidates doctor cache.
 */
const registerDoctor = async (req, res, next) => {
  let createdDoctor = null;
  try {
    const { name, email, password, phone, specialization, consultationFee } = req.body;

    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password is required and must be at least 6 characters long.',
      });
    }

    const existingUser = await User.findOne({
      email: String(email || '').toLowerCase().trim(),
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
      isAvailable: true,
    });

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      name: createdDoctor.name,
      email,
      password: hashedPassword,
      phone,
      role: 'doctor',
      doctorId: createdDoctor._id,
    });

    cache.del(DOCTORS_CACHE_KEY);
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: formatUserResponse(user),
      doctor: createdDoctor,
    });
  } catch (err) {
    if (createdDoctor) {
      await Doctor.findByIdAndDelete(createdDoctor._id).catch(() => {});
    }
    next(err);
  }
};

/**
 * POST /api/v1/auth/login
 * Authenticates a user and returns a 1h JWT containing id and role.
 */
const login = async (req, res, next) => {
  try {
    const { email, password, portal } = req.body;

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid email and password strings are required.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
      '+password'
    );

    if (!user) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (portal === 'patient' && user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'This is the Patient login portal. Please sign in through the Doctor Portal.',
      });
    }

    if (portal === 'doctor' && user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: 'This is the Doctor login portal. Please sign in through the appropriate portal.',
      });
    }

    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin privileges required. Please use the Patient or Doctor portal.',
      });
    }

    const token = signToken(user);

    return res.status(200).json({
      success: true,
      token,
      user: formatUserResponse(user),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  registerDoctor,
  login,
};
