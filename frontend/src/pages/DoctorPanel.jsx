import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const NEXT_ACTION_LABEL = {
  booked: 'Check In Patient',
  'checked-in': 'Start Consultation',
  'in-consultation': 'Complete Visit',
};

const STATUS_BADGE_MAP = {
  booked: { bg: '#dbeafe', text: '#1d4ed8', border: '#93c5fd' },
  'checked-in': { bg: '#ccfbf1', text: '#0f766e', border: '#5eead4' },
  'in-consultation': { bg: '#ffedd5', text: '#c2410c', border: '#fdba74' },
  completed: { bg: '#dcfce7', text: '#15803d', border: '#86efac' },
  cancelled: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
};

const formatDateDDMMYYYY = (value) => {
  if (!value) return 'N/A';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

const DoctorPanel = () => {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [doctorProfile, setDoctorProfile] = useState(null);
  const [togglingAvailability, setTogglingAvailability] = useState(false);
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;
    let ignore = false;

    const loadDoctorSchedule = async () => {
      setLoading(true);
      setError('');

      try {
        const [profileRes, apptRes] = await Promise.all([
          apiRequest('/api/v1/doctors/me', { method: 'GET' }, token),
          apiRequest('/api/v1/appointments', { method: 'GET' }, token),
        ]);

        if (apptRes.status === 401 || profileRes.status === 401) {
          logout();
          navigate('/doctor-login');
          return;
        }

        if (!ignore) {
          if (profileRes.ok) {
            setDoctorProfile(profileRes.data?.data || null);
          }
          if (apptRes.ok) {
            setAppointments(apptRes.data?.data || []);
          } else {
            setError(apptRes.data?.message || 'Unable to load patient queue.');
          }
        }
      } catch {
        if (!ignore) setError('Failed to load doctor schedule.');
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadDoctorSchedule();
    return () => {
      ignore = true;
    };
  }, [role, token, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to={role === 'admin' ? '/admin' : '/my-appointments'} replace />;
  }

  const handleToggleMyAvailability = async () => {
    setMessage('');
    setError('');
    setTogglingAvailability(true);
    try {
      const { ok, status, data } = await apiRequest(
        '/api/v1/doctors/me/availability',
        { method: 'PATCH' },
        token
      );
      if (status === 401) {
        logout();
        navigate('/doctor-login');
        return;
      }
      if (!ok) {
        setError(data.message || 'Could not update your availability.');
        return;
      }
      setDoctorProfile(data.data);
      setMessage(
        data.data.isAvailable
          ? 'You are now marked as Available for new patient bookings.'
          : 'You are now marked as Not Available. New bookings are paused.'
      );
    } catch {
      setError('Network error while updating availability.');
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleAdvanceStatus = async (appointmentId) => {
    setMessage('');
    setError('');
    try {
      const { ok, status, data } = await apiRequest(
        `/api/v1/appointments/${appointmentId}/status`,
        { method: 'PATCH' },
        token
      );
      if (status === 401) {
        logout();
        navigate('/doctor-login');
        return;
      }
      if (!ok) {
        setError(data.message || 'Unable to advance appointment status.');
        return;
      }
      setAppointments((prev) =>
        prev.map((a) => (a._id === appointmentId ? data.data : a))
      );
      setMessage(
        `Appointment ${data.data.appointmentNo} moved to '${data.data.status}'.`
      );
    } catch {
      setError('Network error advancing appointment status.');
    }
  };

  const counts = {
    total: appointments.length,
    booked: appointments.filter((a) => a.status === 'booked').length,
    checkedIn: appointments.filter((a) => a.status === 'checked-in').length,
    inConsult: appointments.filter((a) => a.status === 'in-consultation').length,
    completed: appointments.filter((a) => a.status === 'completed').length,
  };

  const visibleAppointments = appointments.filter(
    (a) => statusFilter === 'All' || a.status === statusFilter
  );

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="subtitle">
            Welcome, {doctorProfile?.name || user?.name || 'Doctor'}
            {doctorProfile?.specialization ? ` · ${doctorProfile.specialization}` : ''}
            {doctorProfile?.clinicRoom ? ` · ${doctorProfile.clinicRoom}` : ''}
          </p>
        </div>

        <div className="doctor-header-controls">
          {doctorProfile && (
            <div className="availability-switch-card">
              <span
                className={`status-pill ${
                  doctorProfile.isAvailable ? 'avail-on' : 'avail-off'
                }`}
              >
                {doctorProfile.isAvailable ? 'Available' : 'Not Available'}
              </span>
              <button
                type="button"
                disabled={togglingAvailability}
                onClick={handleToggleMyAvailability}
                className={`btn btn-sm ${
                  doctorProfile.isAvailable ? 'btn-danger-outline' : 'btn-primary'
                }`}
              >
                {togglingAvailability
                  ? 'Updating...'
                  : doctorProfile.isAvailable
                  ? 'Mark Not Available'
                  : 'Mark Available'}
              </button>
            </div>
          )}

          <div className="filter-control">
            <label htmlFor="doc-status-filter">Filter Queue</label>
            <select
              id="doc-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Appointments</option>
              <option value="booked">Booked</option>
              <option value="checked-in">Checked-In</option>
              <option value="in-consultation">In Consultation</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Appointments</span>
          <strong className="kpi-value">{counts.total}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Booked / Waiting</span>
          <strong className="kpi-value">{counts.booked}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Checked-In</span>
          <strong className="kpi-value">{counts.checkedIn}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">In Consultation</span>
          <strong className="kpi-value">{counts.inConsult}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Completed</span>
          <strong className="kpi-value">{counts.completed}</strong>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-box">Loading patient queue...</div>
      ) : (
        <div className="card">
          <h2 className="section-title">Patient Status Queue</h2>
          {visibleAppointments.length === 0 ? (
            <p className="muted">No patient appointments match this filter.</p>
          ) : (
            <div className="list-stack">
              {visibleAppointments.map((appt) => {
                const nextStatus = NEXT_STATUS_MAP[appt.status];
                const badge = STATUS_BADGE_MAP[appt.status] || STATUS_BADGE_MAP.booked;
                return (
                  <div key={appt._id} className="doctor-row">
                    <div className="doctor-row-info">
                      <div className="doctor-row-top">
                        <strong>{appt.patientId?.name || 'Patient'}</strong>
                        <span className="appointment-no">{appt.appointmentNo}</span>
                        {appt.visitType === 'video' && <span className="video-tag">VIDEO</span>}
                        <span
                          className="status-pill"
                          style={{
                            backgroundColor: badge.bg,
                            color: badge.text,
                            borderColor: badge.border,
                          }}
                        >
                          {appt.status}
                        </span>
                      </div>
                      <div className="muted">
                        {formatDateDDMMYYYY(appt.date)} at {appt.timeSlot} · {appt.visitType} · ₹{appt.fee}
                        {appt.patientId?.phone ? ` · Ph: +91 ${appt.patientId.phone}` : ''}
                      </div>
                    </div>
                    {nextStatus ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleAdvanceStatus(appt._id)}
                      >
                        {NEXT_ACTION_LABEL[appt.status]}
                      </button>
                    ) : (
                      <span className="muted-tag">{appt.status}</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default DoctorPanel;
