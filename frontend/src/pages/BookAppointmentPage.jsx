import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const getTodayIstISO = () => {
  const istMs = Date.now() + 330 * 60 * 1000;
  return new Date(istMs).toISOString().split('T')[0];
};

const SLOT_STATUS_LABEL = {
  available: 'Open',
  booked: 'Booked',
  past: 'Passed',
  unavailable: 'Off',
};

const BookAppointmentPage = () => {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayIstISO());
  const [timeSlot, setTimeSlot] = useState('');
  const [visitType, setVisitType] = useState('in-person');

  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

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

  const fetchSlots = useCallback(async (targetDoctorId, targetDate) => {
    if (!targetDoctorId || !targetDate) return;
    setLoadingSlots(true);
    try {
      const { ok, data } = await apiRequest(
        `/api/v1/doctors/${targetDoctorId}/slots?date=${encodeURIComponent(targetDate)}`
      );
      if (ok && Array.isArray(data.data)) {
        setSlots(data.data);
        setTimeSlot((current) => {
          const stillAvailable = data.data.find(
            (s) => s.timeSlot === current && s.available
          );
          if (stillAvailable) return current;
          const firstOpen = data.data.find((s) => s.available);
          return firstOpen ? firstOpen.timeSlot : '';
        });
      }
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (role !== 'patient' || !doctorId || !date) return;
    fetchSlots(doctorId, date);
  }, [role, doctorId, date, fetchSlots]);

  if (role === 'doctor' || role === 'admin') {
    return <Navigate to={role === 'admin' ? '/admin' : '/doctor'} replace />;
  }

  // Derive payable fee during render instead of storing in separate state
  const selectedDoctor = doctors.find((d) => d._id === doctorId);
  const payableFee = selectedDoctor
    ? visitType === 'video'
      ? Math.round(selectedDoctor.consultationFee * 0.8)
      : selectedDoctor.consultationFee
    : null;

  const hasAvailableSlot = slots.some((s) => s.available);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBookedAppointmentNo('');

    if (!timeSlot) {
      setError('Please select an available time slot.');
      return;
    }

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
        if (status === 409) {
          fetchSlots(doctorId, date);
        }
        return;
      }

      setBookedAppointmentNo(data.data?.appointmentNo || '');
      fetchSlots(doctorId, date);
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
            Real-time IST slot availability with instant atomic locking. Video visits receive a 20% discount.
          </p>
        </div>
      </div>

      <div className="card">
        {loadingDoctors ? (
          <div className="loading-box">Loading available doctors...</div>
        ) : doctors.length === 0 ? (
          <div className="empty-state">
            No doctors have been added to the clinic yet. Please ask the clinic Admin to add doctors from the Admin Panel.
          </div>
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
                    {doc.name} — {doc.specialization}
                    {doc.qualification ? ` (${doc.qualification})` : ''} · ₹{doc.consultationFee}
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
                  min={getTodayIstISO()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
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
            </div>

            <div className="form-group">
              <div className="slots-header">
                <label>Time Slot (IST)</label>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => fetchSlots(doctorId, date)}
                  disabled={loadingSlots}
                >
                  {loadingSlots ? 'Refreshing...' : '↻ Refresh live slots'}
                </button>
              </div>

              {loadingSlots ? (
                <div className="loading-box">Checking live slot availability...</div>
              ) : (
                <>
                  <div className="slot-grid" role="radiogroup" aria-label="Available time slots">
                    {slots.map((slot) => {
                      const isSelected = timeSlot === slot.timeSlot && slot.available;
                      return (
                        <button
                          key={slot.timeSlot}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setTimeSlot(slot.timeSlot)}
                          className={`slot-pill ${
                            isSelected ? 'selected' : ''
                          } ${!slot.available ? `disabled-${slot.status}` : ''}`}
                        >
                          <span className="slot-time">{slot.timeSlot}</span>
                          <span className="slot-tag">
                            {SLOT_STATUS_LABEL[slot.status] || slot.status}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {!hasAvailableSlot && slots.length > 0 && (
                    <p className="slot-hint">
                      {selectedDoctor && !selectedDoctor.isAvailable
                        ? 'This doctor is currently unavailable. Please choose another specialist.'
                        : 'No open slots remain for this date (already booked or passed in IST). Please pick another date.'}
                    </p>
                  )}
                </>
              )}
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
              disabled={submitting || !doctorId || !timeSlot}
            >
              {submitting ? 'Locking & Booking...' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

export default BookAppointmentPage;
