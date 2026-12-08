require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

/**
 * Seeds default Admin and Patient accounts and removes any legacy hardcoded doctors.
 * Doctors are added dynamically by Admin via the Admin Panel or Doctor Register.
 */
const seedDatabase = async () => {
  await connectDB();

  try {
    // Remove previously hardcoded demo doctors if present
    const legacyNames = [
      'Dr. Aarav Sharma',
      'Dr. Priya Patel',
      'Dr. Rohan Mehta',
      'Dr. Kavita Nair',
    ];
    await Doctor.deleteMany({ name: { $in: legacyNames } });
    await User.deleteMany({ email: 'doctor@medislot.com' });

    const adminPassword = await bcrypt.hash('Admin@123', 10);
    await User.findOneAndUpdate(
      { email: 'admin@medislot.com' },
      {
        name: 'Clinic Admin',
        email: 'admin@medislot.com',
        password: adminPassword,
        phone: '9999999999',
        role: 'admin',
      },
      { upsert: true, new: true, runValidators: true }
    );

    const patientPassword = await bcrypt.hash('Patient@123', 10);
    await User.findOneAndUpdate(
      { email: 'patient@medislot.com' },
      {
        name: 'Ananya Verma',
        email: 'patient@medislot.com',
        password: patientPassword,
        phone: '9123456789',
        role: 'patient',
      },
      { upsert: true, new: true, runValidators: true }
    );

    console.log('[SEED] Cleared hardcoded doctors. Seeded Admin (admin@medislot.com / Admin@123) and Patient (patient@medislot.com / Patient@123).');
  } catch (err) {
    console.error('[SEED] Error seeding database:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('[SEED] Disconnected from MongoDB.');
  }
};

seedDatabase();
