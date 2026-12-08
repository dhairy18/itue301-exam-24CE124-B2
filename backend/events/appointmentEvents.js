const EventEmitter = require('events');

class AppointmentEvents extends EventEmitter {}

// Single shared instance across the application
module.exports = new AppointmentEvents();
