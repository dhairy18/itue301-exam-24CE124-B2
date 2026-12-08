import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import PasswordChecklist from '../components/PasswordChecklist';
import { useAuth } from '../context/AuthContext';
import { isPasswordStrong } from '../utils/passwordValidation';

const DOCTOR_TYPES = [
  'General Physician',
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Pediatrics',
  'Gynecology',
  'Neurology',
  'ENT',
  'Ophthalmology',
  'Psychiatry',
  'Dentistry',
];

const AdminPanel = () => {
  const { token, role, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState('');
  const [specialization, setSpecialization] = useState('General Physician');
  const [customSpecialization, setCustomSpecialization] = useState('');
  const [consultationFee, setConsultationFee] = useState('500');
  const [qualification, setQualification] = useState('');
  const [experienceYears, setExperienceYears] = useState('5');
  const [clinicRoom, setClinicRoom] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const { ok, data } = await apiRequest('/api/v1/doctors', { method: 'GET' });
      if (ok && Array.isArray(data.data)) {
        setDoctors(data.data);
      }
    } catch {
      setError('Unable to fetch clinic doctors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role !== 'admin') return;
    loadDoctors();
  }, [role, loadDoctors]);

  if (role !== 'admin') {
    return <Navigate to={role === 'doctor' ? '/doctor' : '/my-appointments'} replace />;
  }

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    const finalSpecialization =
      specialization === 'Other' ? customSpecialization.trim() : specialization;

    if (!finalSpecialization) {
      setError('Please enter a doctor specialization.');
      setSubmitting(false);
      return;
    }

    if (!isPasswordStrong(password)) {
      setError('Please satisfy all password strength requirements.');
      setSubmitting(false);
      return;
    }

    try {
      const { ok, status, data } = await apiRequest(
        '/api/v1/doctors',
        {
          method: 'POST',
          body: JSON.stringify({
            name,
            specialization: finalSpecialization,
            consultationFee: Number(consultationFee),
            qualification,
            experienceYears: Number(experienceYears) || 0,
            clinicRoom,
            email,
            phone,
            password,
            isAvailable,
          }),
        },
        token
      );

      if (status === 401) {
        logout();
        navigate('/admin-login');
        return;
      }

      if (!ok) {
        setError(data.message || 'Could not add doctor.');
        return;
      }

      setDoctors((prev) =>
        [...prev, data.data].sort((a, b) => a.name.localeCompare(b.name))
      );
      setMessage(`Added ${data.data.name} (${data.data.specialization}) — login account ready.`);

      setName('');
      setCustomSpecialization('');
      setConsultationFee('500');
      setQualification('');
      setExperienceYears('5');
      setClinicRoom('');
      setEmail('');
      setPhone('');
      setPassword('');
      setIsAvailable(true);
    } catch {
      setError('Network error while adding doctor.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAvailability = async (doctor) => {
    setError('');
    setMessage('');
    try {
      const { ok, status, data } = await apiRequest(
        `/api/v1/doctors/${doctor._id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isAvailable: !doctor.isAvailable }),
        },
        token
      );

      if (status === 401) {
        logout();
        navigate('/admin-login');
        return;
      }

      if (!ok) {
        setError(data.message || 'Could not update doctor availability.');
        return;
      }

      setDoctors((prev) => prev.map((d) => (d._id === doctor._id ? data.data : d)));
      setMessage(
        `${data.data.name} is now ${data.data.isAvailable ? 'Available' : 'Not Available'}.`
      );
    } catch {
      setError('Network error updating availability.');
    }
  };

  const handleDeleteDoctor = async (doctor) => {
    setError('');
    setMessage('');
    try {
      const { ok, status, data } = await apiRequest(
        `/api/v1/doctors/${doctor._id}`,
        { method: 'DELETE' },
        token
      );

      if (status === 401) {
        logout();
        navigate('/admin-login');
        return;
      }

      if (!ok) {
        setError(data.message || 'Could not remove doctor.');
        return;
      }

      setDoctors((prev) => prev.filter((d) => d._id !== doctor._id));
      setMessage(data.message || `Removed ${doctor.name}.`);
    } catch {
      setError('Network error removing doctor.');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Admin Panel — Doctor Management</h1>
          <p className="subtitle">
            Add doctors, configure specialization, qualifications, OPD room, and appointment charges.
          </p>
        </div>
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="admin-grid">
        <div className="card">
          <h2 className="section-title">Add New Doctor</h2>
          <form onSubmit={handleAddDoctor} className="form-stack">
            <div className="form-group">
              <label htmlFor="admin-doc-name">Doctor Full Name</label>
              <input
                id="admin-doc-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Siddharth Joshi"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="admin-doc-spec">Type of Doctor (Specialization)</label>
                <select
                  id="admin-doc-spec"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  required
                >
                  {DOCTOR_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                  <option value="Other">Other (Custom)</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="admin-doc-fee">Appointment Charges (₹100–₹5000)</label>
                <input
                  id="admin-doc-fee"
                  type="number"
                  min={100}
                  max={5000}
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  required
                />
              </div>
            </div>

            {specialization === 'Other' && (
              <div className="form-group">
                <label htmlFor="admin-doc-custom-spec">Custom Specialization</label>
                <input
                  id="admin-doc-custom-spec"
                  type="text"
                  value={customSpecialization}
                  onChange={(e) => setCustomSpecialization(e.target.value)}
                  placeholder="e.g., Endocrinology"
                  required
                />
              </div>
            )}

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="admin-doc-qual">Qualification</label>
                <input
                  id="admin-doc-qual"
                  type="text"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="MBBS, MD"
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-doc-exp">Experience (Years)</label>
                <input
                  id="admin-doc-exp"
                  type="number"
                  min={0}
                  max={70}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="admin-doc-room">OPD Room / Cabin</label>
                <input
                  id="admin-doc-room"
                  type="text"
                  value={clinicRoom}
                  onChange={(e) => setClinicRoom(e.target.value)}
                  placeholder="OPD-102"
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-doc-avail">Initial Availability</label>
                <select
                  id="admin-doc-avail"
                  value={isAvailable ? 'true' : 'false'}
                  onChange={(e) => setIsAvailable(e.target.value === 'true')}
                >
                  <option value="true">Available</option>
                  <option value="false">Not Available</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="admin-doc-email">Doctor Login Email</label>
                <input
                  id="admin-doc-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="siddharth@clinic.in"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="admin-doc-phone">Mobile Number (10 digits)</label>
                <input
                  id="admin-doc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  pattern="[0-9]{10}"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="admin-doc-password">Doctor Login Password</label>
              <div className="password-input-wrap">
                <input
                  id="admin-doc-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Strong password (8+ chars)"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <PasswordChecklist password={password} />
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Adding Doctor...' : 'Add Doctor to Clinic'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="section-title">Clinic Doctors ({doctors.length})</h2>
          {loading ? (
            <div className="loading-box">Loading doctors...</div>
          ) : doctors.length === 0 ? (
            <div className="empty-state">
              No doctors in the clinic yet. Add your first doctor using the form.
            </div>
          ) : (
            <div className="list-stack">
              {doctors.map((doc) => (
                <div key={doc._id} className="doctor-row">
                  <div className="doctor-row-info">
                    <div className="doctor-row-top">
                      <strong>{doc.name}</strong>
                      <span
                        className={`status-pill ${
                          doc.isAvailable ? 'avail-on' : 'avail-off'
                        }`}
                      >
                        {doc.isAvailable ? 'Available' : 'Not Available'}
                      </span>
                    </div>
                    <div className="muted">
                      {doc.specialization}
                      {doc.qualification ? ` · ${doc.qualification}` : ''}
                      {doc.experienceYears ? ` · ${doc.experienceYears} yrs exp` : ''}
                      {doc.clinicRoom ? ` · ${doc.clinicRoom}` : ''}
                    </div>
                    <div className="muted">
                      OPD Charge: <strong>₹{doc.consultationFee}</strong> · Video: ₹
                      {Math.round(doc.consultationFee * 0.8)}
                    </div>
                  </div>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleToggleAvailability(doc)}
                    >
                      {doc.isAvailable ? 'Set Unavailable' : 'Set Available'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => handleDeleteDoctor(doc)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default AdminPanel;
