import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NavBar = () => {
  const { user, token, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    const currentRole = role;
    logout();
    if (currentRole === 'doctor') {
      navigate('/doctor-login');
    } else if (currentRole === 'admin') {
      navigate('/admin-login');
    } else {
      navigate('/');
    }
  };

  const getHomeRoute = () => {
    if (!token) return '/';
    if (role === 'admin') return '/admin';
    if (role === 'doctor') return '/doctor';
    return '/book';
  };

  const isActive = (path) => (location.pathname === path ? 'nav-link active' : 'nav-link');

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={getHomeRoute()} className="brand">
          <span className="brand-mark">+</span>
          <span>MediSlot</span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {!token && (
            <>
              <Link to="/" className={isActive('/')}>
                Patient Login
              </Link>
              <Link to="/doctor-login" className={isActive('/doctor-login')}>
                Doctor Login
              </Link>
              <Link to="/admin-login" className={isActive('/admin-login')}>
                Admin Login
              </Link>
            </>
          )}

          {token && role === 'patient' && (
            <>
              <Link to="/book" className={isActive('/book')}>
                Book Appointment
              </Link>
              <Link to="/my-appointments" className={isActive('/my-appointments')}>
                My Appointments
              </Link>
            </>
          )}

          {token && role === 'doctor' && (
            <Link to="/doctor" className={isActive('/doctor')}>
              Doctor Panel
            </Link>
          )}

          {token && role === 'admin' && (
            <Link to="/admin" className={isActive('/admin')}>
              Admin Panel
            </Link>
          )}
        </nav>

        {token && (
          <div className="nav-user">
            <span className="user-chip">
              {user?.name || 'User'} <small>({role})</small>
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default NavBar;
