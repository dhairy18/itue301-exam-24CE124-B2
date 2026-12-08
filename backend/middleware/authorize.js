/**
 * Role-based authorization middleware factory.
 * Returns 403 if req.user.role is not included in allowed roles.
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have permission to access this resource.',
      });
    }
    next();
  };
};

module.exports = authorize;
