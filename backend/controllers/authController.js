const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { cache, DOCTORS_CACHE_KEY } = require('../utils/cache');
const { validatePasswordStrength } = require('../utils/passwordValidator');

const SALT_ROUNDS = 10;
// Pre-computed dummy hash for constant-time password checks when user is missing
const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8uT8hM8vG.mS9dO1v5z9h3iN9W6G5e';
const RESET_TTL_MS = 15 * 60 * 1000;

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

const hashResetToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

/**
 * POST /api/v1/auth/register
 * Registers a new patient account. Always forces role = 'patient'.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      return res.status(400).json({
        success: false,
        message: pwCheck.message,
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

/**
 * POST /api/v1/auth/forgot-password
 * Verifies registered email + 10-digit phone and issues a 15-minute SHA-256 hashed reset code.
 */
const forgotPassword = async (req, res, next) => {
  try {
    const { email, phone } = req.body;

    if (
      typeof email !== 'string' ||
      typeof phone !== 'string' ||
      !email.trim() ||
      !/^\d{10}$/.test(phone.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid email and 10-digit registered mobile number are required.',
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      phone: phone.trim(),
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid email or registered mobile number.',
      });
    }

    const rawResetCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    user.resetPasswordTokenHash = hashResetToken(rawResetCode);
    user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TTL_MS);
    await user.save({ validateBeforeSave: false });

    console.log(`[AUTH] Password reset code generated for ${user.email}: ${rawResetCode}`);

    const responseBody = {
      success: true,
      message: 'Verification succeeded. Use the reset code within 15 minutes to set a new password.',
    };
    if (process.env.NODE_ENV !== 'production') {
      responseBody.resetCode = rawResetCode;
    }

    return res.status(200).json(responseBody);
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/auth/reset-password
 * Validates reset code + password strength, updates password hash, and clears reset token.
 */
const resetPassword = async (req, res, next) => {
  try {
    const { email, resetCode, newPassword } = req.body;

    if (
      typeof email !== 'string' ||
      typeof resetCode !== 'string' ||
      !email.trim() ||
      !resetCode.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and reset code are required.',
      });
    }

    const pwCheck = validatePasswordStrength(newPassword);
    if (!pwCheck.valid) {
      return res.status(400).json({
        success: false,
        message: pwCheck.message,
      });
    }

    const tokenHash = hashResetToken(resetCode.trim().toUpperCase());
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset code.',
      });
    }

    user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. You can now sign in.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  registerDoctor,
  login,
  forgotPassword,
  resetPassword,
};
