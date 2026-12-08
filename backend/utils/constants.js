const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];

const ALLOWED_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled',
];

const STATUS_PROGRESSION = ['booked', 'checked-in', 'in-consultation', 'completed'];

const USER_ROLES = ['patient', 'doctor', 'admin'];

module.exports = {
  ALLOWED_TIME_SLOTS,
  ALLOWED_VISIT_TYPES,
  ALLOWED_STATUSES,
  STATUS_PROGRESSION,
  USER_ROLES,
};
