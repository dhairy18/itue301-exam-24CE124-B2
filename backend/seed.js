require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const doctorsSeed = [
  {
    name: 'Dr. Aarav Sharma',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Patel',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Mehta',
    specialization: 'Orthopedics',
    consultationFee: 1000,
    isAvailable: true,
  },
  {
    name: 'Dr. Kavita Nair',
    specialization: 'Neurology',
    consultationFee: 1200,
    isAvailable: false,
  },
];

const seedDatabase = async () => {
  await connectDB();

  try {
    let primaryDoctor = null;
    for (const doc of doctorsSeed) {
      const saved = await Doctor.findOneAndUpdate(
        { name: doc.name, specialization: doc.specialization },
        doc,
        { upsert: true, new: true, runValidators: true }
      );
      if (!primaryDoctor) primaryDoctor = saved;
    }
    console.log(`[SEED] Seeded ${doctorsSeed.length} doctors (1 unavailable).`);

    const doctorPassword = await bcrypt.hash('Doctor@123', 10);
    await User.findOneAndUpdate(
      { email: 'doctor@medislot.com' },
      {
        name: 'Dr. Aarav Sharma',
        email: 'doctor@medislot.com',
        password: doctorPassword,
        phone: '9876543210',
        role: 'doctor',
        doctorId: primaryDoctor?._id || null,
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

    console.log('[SEED] Seeded demo accounts: doctor@medislot.com & patient@medislot.com');
  } catch (err) {
    console.error('[SEED] Error seeding database:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    console.log('[SEED] Disconnected from MongoDB.');
  }
};

seedDatabase();
