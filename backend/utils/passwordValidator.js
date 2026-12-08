const PASSWORD_CHECKS = [
  { key: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
  { key: 'upper', label: 'One uppercase letter (A-Z)', test: (pw) => /[A-Z]/.test(pw) },
  { key: 'lower', label: 'One lowercase letter (a-z)', test: (pw) => /[a-z]/.test(pw) },
  { key: 'digit', label: 'One number (0-9)', test: (pw) => /\d/.test(pw) },
  {
    key: 'special',
    label: 'One special character (@$!%*?&#^._-)',
    test: (pw) => /[@$!%*?&#^._-]/.test(pw),
  },
];

/**
 * Validates password against basic complexity rules.
 * Returns { valid: boolean, message: string | null }.
 */
const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || !password) {
    return { valid: false, message: 'Password is required.' };
  }

  if (password.length > 128) {
    return { valid: false, message: 'Password cannot exceed 128 characters.' };
  }

  const failed = PASSWORD_CHECKS.filter((rule) => !rule.test(password));
  if (failed.length > 0) {
    return {
      valid: false,
      message: `Password must contain: ${failed.map((f) => f.label).join(', ')}.`,
    };
  }

  return { valid: true, message: null };
};

module.exports = {
  validatePasswordStrength,
};
