const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { USER_ROLES } = require('../utils/constants');

/**
 * Verifies the Bearer JWT (pinned to HS256) from the Authorization header.
 * Attaches req.user = { id, role } on success; responds 401 otherwise.
 */
const authGuard = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please provide a valid Bearer token.',
    });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please provide a valid Bearer token.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });

    if (
      !decoded ||
      !mongoose.isValidObjectId(decoded.id) ||
      !USER_ROLES.includes(decoded.role)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Session expired. Please log in again.'
        : 'Invalid authentication token.';
    return res.status(401).json({ success: false, message });
  }
};

module.exports = authGuard;
