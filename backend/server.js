require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const securityHeaders = require('./middleware/securityHeaders');
const sanitizeInput = require('./middleware/sanitizeInput');
const { apiLimiter, authLimiter } = require('./middleware/rateLimiter');
const requestLogger = require('./middleware/requestLogger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
  console.error('[SECURITY] Fatal: JWT_SECRET must be set and at least 16 characters long.');
  process.exit(1);
}

// Register event listeners once at server startup
require('./listeners/reminderListener');

const app = express();
app.disable('x-powered-by');

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:4173'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(securityHeaders);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (Postman, curl, server-to-server) with no Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Cache'],
  })
);
app.use(express.json({ limit: '16kb' }));
app.use(sanitizeInput);
app.use(requestLogger);
app.use('/api/v1', apiLimiter);

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({ success: true, message: 'MediSlot API is healthy' });
});

app.use('/api/v1/auth', authLimiter, authRoutes);
app.use('/api/v1/doctors', doctorRoutes);
app.use('/api/v1/appointments', appointmentRoutes);

// 404 & global error handlers registered last
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`[SERVER] MediSlot backend running on http://localhost:${PORT}`);
  });
});
