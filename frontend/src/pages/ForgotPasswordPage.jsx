import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import PasswordChecklist from '../components/PasswordChecklist';
import { isPasswordStrong } from '../utils/passwordValidation';

const ForgotPasswordPage = () => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [issuedCode, setIssuedCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { ok, data } = await apiRequest('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, phone }),
      });

      if (!ok) {
        setError(data.message || 'Verification failed.');
        return;
      }

      if (data.resetCode) {
        setIssuedCode(data.resetCode);
        setResetCode(data.resetCode);
      }
      setStep(2);
    } catch {
      setError('Unable to reach the server. Please check if the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (!isPasswordStrong(newPassword)) {
      setError('Please satisfy all password strength requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { ok, data } = await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, resetCode, newPassword }),
      });

      if (!ok) {
        setError(data.message || 'Unable to reset password.');
        return;
      }

      setStep(3);
    } catch {
      setError('Network error while resetting password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="page-container narrow">
      <div className="page-header">
        <div>
          <h1>Reset Your Password</h1>
          <p className="subtitle">
            Verify your registered email and 10-digit mobile number to set a new password.
          </p>
        </div>
      </div>

      <div className="card">
        {step === 1 && (
          <form onSubmit={handleRequestCode} className="form-stack">
            <div className="form-group">
              <label htmlFor="fp-email">Registered Email Address</label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="fp-phone">Registered Mobile Number (10 digits)</label>
              <input
                id="fp-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                pattern="[0-9]{10}"
                required
              />
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify & Generate Reset Code'}
            </button>

            <div className="forgot-row">
              <Link to="/" className="forgot-link">
                ← Back to Patient Login
              </Link>
              <Link to="/doctor-login" className="forgot-link">
                Doctor Login →
              </Link>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleResetPassword} className="form-stack">
            {issuedCode && (
              <div className="reset-code-banner">
                <span>Your 15-minute reset code:</span>
                <code>{issuedCode}</code>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="fp-code">Reset Code</label>
              <input
                id="fp-code"
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                placeholder="Enter 8-character code"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="fp-new-pw">New Password</label>
              <div className="password-input-wrap">
                <input
                  id="fp-new-pw"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
              <PasswordChecklist password={newPassword} />
            </div>

            <div className="form-group">
              <label htmlFor="fp-confirm-pw">Confirm New Password</label>
              <input
                id="fp-confirm-pw"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                minLength={8}
                required
              />
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="form-stack">
            <div className="alert alert-success">
              <strong>Password updated!</strong> You can now sign in with your new password.
            </div>
            <div className="forgot-row">
              <Link to="/" className="btn btn-primary btn-sm">
                Patient Login
              </Link>
              <Link to="/doctor-login" className="btn btn-secondary btn-sm">
                Doctor Login
              </Link>
              <Link to="/admin-login" className="btn btn-secondary btn-sm">
                Admin Login
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ForgotPasswordPage;
