import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `border-b-2 px-1 py-2 text-sm font-medium transition-colors ${
    isActive ? 'border-brand-600 text-brand-600' : 'border-transparent text-slate-600 hover:text-ink'
  }`;

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
        <Link to="/" className="flex items-center gap-2 text-lg font-extrabold tracking-wide">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-brand-600" fill="currentColor" aria-hidden>
            <path d="M12 3 2 10.5V21h7v-6h6v6h7V10.5L12 3Z" />
          </svg>
          ARTHAUS
        </Link>

        {/* On phones the links drop onto their own row */}
        <nav className="order-3 flex w-full gap-5 sm:order-none sm:w-auto sm:flex-1">
          <NavLink to="/" end className={navLinkClass}>
            Browse Events
          </NavLink>
          {/* Visible to everyone: logged-out visitors are sent to the login page */}
          <NavLink to="/my-bookings" className={navLinkClass}>
            My Bookings
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <span className="hidden text-sm text-slate-600 sm:inline">
                Hi, {user.name.split(' ')[0]}
              </span>
              <button onClick={handleLogout} className="btn btn-outline">
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}