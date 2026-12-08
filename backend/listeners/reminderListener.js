const appointmentEvents = require('../events/appointmentEvents');

/**
 * Registers background listener for 'appointment-booked'.
 * Simulates a 2-second SMS reminder without blocking the HTTP response.
 */
appointmentEvents.on('appointment-booked', async (payload) => {
  try {
    const { appointmentNo, doctorName, date, timeSlot } = payload;
    console.log(
      `[REMINDER] start | ${new Date().toISOString()} | ${appointmentNo} | ${doctorName} | ${date} ${timeSlot}`
    );

    await new Promise((resolve) => setTimeout(resolve, 2000));

    console.log(
      `[REMINDER] done  | ${new Date().toISOString()} | ${appointmentNo} | SMS reminder sent for ${doctorName} (${date} at ${timeSlot})`
    );
  } catch (err) {
    console.error(`[REMINDER] error | ${new Date().toISOString()} | ${err.message}`);
  }
});
