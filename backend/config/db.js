const mongoose = require('mongoose');

/**
 * Connect to MongoDB using MONGO_URI from environment variables.
 * Logs connection success or failure clearly to stdout/stderr.
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/medislot';

  mongoose.connection.on('error', (err) => {
    console.error(`[DB] MongoDB runtime error: ${err.message}`);
  });

  try {
    const conn = await mongoose.connect(uri);
    console.log(
      `[DB] MongoDB connected successfully: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`
    );
  } catch (err) {
    console.error(`[DB] MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
