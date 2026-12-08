import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import PasswordChecklist from '../components/PasswordChecklist';
import { useAuth } from '../context/AuthContext';
import { isPasswordStrong } from '../utils/passwordValidation';

const SPECIALIZATIONS = [
  'General Physician',
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Pediatrics',
  'Gynecology',
  'Neurology',
  'ENT',
];

const DoctorLoginPage = () => {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [specialization, setSpecialization] = useState('General Physician');
  const [consultationFee, setConsultationFee] = useState('500');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { token, role, login } = useAuth();
  const navigate = useNavigate();

  if (token) {
    if (role === 'admin') return <Navigate to="/admin" replace />;
    return <Navigate to={role === 'doctor' ? '/doctor' : '/book'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && !isPasswordStrong(password)) {
      setError('Please satisfy all password strength requirements.');
      return;
    }

    setLoading(true);

    try {
      const endpoint =
        mode === 'login'
          ? '/api/v1/auth/login'
          : '/api/v1/auth/register-doctor';
      const payload =
        mode === 'login'
          ? { email, password, portal: 'doctor' }
          : {
              name,
              email,
              phone,
              specialization,
              consultationFee: Number(consultationFee),
              password,
            };

      const { ok, data } = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!ok) {
        setError(data.message || 'Authentication failed. Please try again.');
        return;
      }

      login(data.user, data.token);
      navigate('/doctor');
    } catch {
      setError('Unable to reach the server. Please check if the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-layout">
      <div className="auth-hero">
        <span className="eyebrow">Doctor Portal</span>
        <h1>Manage your daily OPD queue with zero double-bookings.</h1>
        <p>
          View scheduled in-clinic and video patients, check patients in smoothly,
          and move consultations from waiting to completed in one click.
        </p>
        <div className="portal-switch-box">
          <span>Looking to book an appointment as a patient?</span>
          <Link to="/" className="inline-link">
            Go to Patient Portal →
          </Link>
        </div>
      </div>

      <div className="card auth-card">
        <div className="tab-row">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Doctor Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Doctor Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label htmlFor="doc-name">Doctor Name</label>
                <input
                  id="doc-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dr. Neha Kulkarni"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="doc-spec">Specialization</label>
                  <select
                    id="doc-spec"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    required
                  >
                    {SPECIALIZATIONS.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="doc-fee">OPD Fee (₹100–₹5000)</label>
                  <input
                    id="doc-fee"
                    type="number"
                    min={100}
                    max={5000}
                    value={consultationFee}
                    onChange={(e) => setConsultationFee(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="doc-phone">Mobile Number (10 digits)</label>
                <input
                  id="doc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="9876543210"
                  pattern="[0-9]{10}"
                  required
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="doc-email">Doctor Email</label>
            <input
              id="doc-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@clinic.in"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="doc-password">Password</label>
            <div className="password-input-wrap">
              <input
                id="doc-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter your password' : 'Strong password (8+ chars)'}
                minLength={mode === 'login' ? 6 : 8}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {mode === 'register' && <PasswordChecklist password={password} />}
          </div>

          {mode === 'login' && (
            <div className="forgot-row">
              <Link to="/forgot-password" className="forgot-link">
                Forgot password?
              </Link>
            </div>
          )}

          {error && <div className="alert alert-error">{error}</div>}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In to Doctor Panel'
              : 'Register Doctor Account'}
          </button>
        </form>
      </div>
    </section>
  );
};

export default DoctorLoginPage;
