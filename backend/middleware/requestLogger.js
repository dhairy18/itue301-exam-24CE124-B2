/**
 * Global request logger middleware.
 * Logs [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms] on response finish.
 * Sanitizes control characters to prevent log injection.
 */
const requestLogger = (req, res, next) => {
  const start = process.hrtime.bigint();
  const safePath = String(req.originalUrl || req.url).replace(/[\r\n]/g, '');

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(
      `[${req.method}] ${safePath} ${res.statusCode} ${durationMs.toFixed(2)} ms`
    );
  });

  next();
};

module.exports = requestLogger;
