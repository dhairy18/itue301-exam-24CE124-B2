import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

const getTodayISO = () => new Date().toISOString().split('T')[0];

const BookAppointmentPage = () => {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookedAppointmentNo, setBookedAppointmentNo] = useState('');

  useEffect(() => {
    if (role !== 'patient') return;
    let ignore = false;

    const loadDoctors = async () => {
      setLoadingDoctors(true);
      try {
        const { ok, data } = await apiRequest('/api/v1/doctors');
        if (!ignore && ok && Array.isArray(data.data)) {
          setDoctors(data.data);
          const firstAvailable = data.data.find((d) => d.isAvailable);
          if (firstAvailable) {
            setDoctorId(firstAvailable._id);
          } else if (data.data[0]) {
            setDoctorId(data.data[0]._id);
          }
        }
      } catch {
        if (!ignore) {
          setError('Unable to load doctors list. Please refresh.');
        }
      } finally {
        if (!ignore) {
          setLoadingDoctors(false);
        }
      }
    };

    loadDoctors();
    return () => {
      ignore = true;
    };
  }, [role]);

  if (role === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }

  // Derive payable fee during render instead of storing in separate state
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedAppointmentNo('');
    setSubmitting(true);

    try {
      const { ok, status, data } = await apiRequest(
        '/api/v1/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            doctorId,
            date,
            timeSlot,
            visitType,
          }),
        },
        token
      );

      if (status === 401) {
        logout();
        navigate('/');
        return;
      }

      if (!ok) {
        setError(data.message || 'Could not book appointment.');
        return;
      }

      setBookedAppointmentNo(data.data?.appointmentNo || '');
    } catch {
      setError('Network error while booking appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container narrow">
      <div className="page-header">
        <div>
          <h1>Book an Appointment</h1>
          <p className="subtitle">
            Select a doctor, preferred date, time slot, and visit mode. Video visits receive a 20% discount.
          </p>
        </div>
      </div>

      <div className="card">
        {loadingDoctors ? (
          <div className="loading-box">Loading available doctors...</div>
        ) : (
          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="doctor">Select Doctor</label>
              <select
                id="doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
              >
                <option value="" disabled>
                  Choose a specialist
                </option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.name} — {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="date">Date</label>
                <input
                  id="date"
                  type="date"
                  min={getTodayISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="timeSlot">Time Slot</label>
                <select
                  id="timeSlot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  required
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="visitType">Visit Type</label>
              <select
                id="visitType"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
                required
              >
                <option value="in-person">In-Person Consultation (100% Fee)</option>
                <option value="video">Video Consultation (80% Fee)</option>
              </select>
            </div>

            <div className="fee-banner">
              <span>Payable fee: ₹{payableFee !== null ? payableFee : '—'}</span>
              {visitType === 'video' && selectedDoctor && (
                <small>20% video discount applied</small>
              )}
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            {bookedAppointmentNo && (
              <div className="alert alert-success">
                <strong>Appointment confirmed!</strong> Reference No:{' '}
                <code>{bookedAppointmentNo}</code>.{' '}
                <Link to="/my-appointments" className="inline-link">
                  View My Appointments →
                </Link>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !doctorId}
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

export default BookAppointmentPage;
