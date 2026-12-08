import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const NEXT_STATUS_MAP = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed',
};

const DoctorPanel = () => {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (role !== 'doctor') return;
    let ignore = false;

    const loadDoctorWorkspace = async () => {
      setLoading(true);
      setError('');

      try {
        const [docRes, apptRes] = await Promise.all([
          apiRequest('/api/v1/doctors', { method: 'GET' }),
          apiRequest('/api/v1/appointments', { method: 'GET' }, token),
        ]);

        if (apptRes.status === 401) {
          logout();
          navigate('/');
          return;
        }

        if (!ignore) {
          if (docRes.ok) setDoctors(docRes.data?.data || []);
          if (apptRes.ok) setAppointments(apptRes.data?.data || []);
        }
      } catch {
        if (!ignore) setError('Failed to load doctor dashboard data.');
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadDoctorWorkspace();
    return () => {
      ignore = true;
    };
  }, [role, token, logout, navigate]);

  if (role !== 'doctor') {
    return <Navigate to="/my-appointments" replace />;
  }

  const handleToggleAvailability = async (doctorId) => {
    setMessage('');
    setError('');
    try {
      const { ok, status, data } = await apiRequest(
        `/api/v1/doctors/${doctorId}`,
        { method: 'PATCH' },
        token
      );
      if (status === 401) {
        logout();
        navigate('/');
        return;
      }
      if (!ok) {
        setError(data.message || 'Unable to update doctor availability.');
        return;
      }
      setDoctors((prev) =>
        prev.map((d) => (d._id === doctorId ? data.data : d))
      );
      setMessage(`Updated availability for ${data.data.name} (cache invalidated).`);
    } catch {
      setError('Network error updating availability.');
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
        navigate('/');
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

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="subtitle">
            Lazy-loaded clinical console for patient visit progression and availability management.
          </p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="loading-box">Loading doctor schedule...</div>
      ) : (
        <div className="doctor-panel-grid">
          <div className="card">
            <h2>Doctor Availability (Cache Invalidating)</h2>
            <div className="list-stack">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row">
                  <div>
                    <strong>{doc.name}</strong>
                    <div className="muted">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm ${
                      doc.isAvailable ? 'btn-secondary' : 'btn-primary'
                    }`}
                    onClick={() => handleToggleAvailability(doc._id)}
                  >
                    {doc.isAvailable ? 'Available (Set Unavailable)' : 'Unavailable (Set Available)'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>Patient Status Queue</h2>
            {appointments.length === 0 ? (
              <p className="muted">No patient appointments scheduled yet.</p>
            ) : (
              <div className="list-stack">
                {appointments.map((appt) => {
                  const nextStatus = NEXT_STATUS_MAP[appt.status];
                  return (
                    <div key={appt._id} className="doctor-row">
                      <div>
                        <strong>
                          {appt.appointmentNo} — {appt.patientId?.name || 'Patient'}
                        </strong>
                        <div className="muted">
                          {appt.doctorId?.name} · {appt.date?.slice(0, 10)} at {appt.timeSlot} ·{' '}
                          <span className="inline-status">{appt.status}</span>
                        </div>
                      </div>
                      {nextStatus ? (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAdvanceStatus(appt._id)}
                        >
                          Move to {nextStatus}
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
        </div>
      )}
    </section>
  );
};

export default DoctorPanel;
