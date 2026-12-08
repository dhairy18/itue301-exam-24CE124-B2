export const PASSWORD_RULES = [
  { key: 'length', label: '8+ characters', test: (pw) => pw.length >= 8 },
  { key: 'upper', label: '1 uppercase (A-Z)', test: (pw) => /[A-Z]/.test(pw) },
  { key: 'lower', label: '1 lowercase (a-z)', test: (pw) => /[a-z]/.test(pw) },
  { key: 'digit', label: '1 number (0-9)', test: (pw) => /\d/.test(pw) },
  {
    key: 'special',
    label: '1 special (@$!%*?&#^._-)',
    test: (pw) => /[@$!%*?&#^._-]/.test(pw),
  },
];

export const getPasswordChecklist = (password = '') =>
  PASSWORD_RULES.map((rule) => ({
    ...rule,
    passed: rule.test(password),
  }));

export const isPasswordStrong = (password = '') =>
  PASSWORD_RULES.every((rule) => rule.test(password));
