import React, { useState, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LayoutDashboard, LogOut } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { useAuth } from '../../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Find Hospitals', to: '/hospitals' },
  { label: 'Find Doctors', to: '/doctors' },
  { label: 'Specialties', to: '/specialties' },
  { label: 'Appointments', to: '/appointments' },
  { label: 'Online Consultation', to: '/online-consultation' },
];

export const Header: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  const dashboardPath =
    user?.role === 'hospital_admin'
      ? '/hospital-dashboard'
      : user?.role === 'doctor'
      ? '/doctor-dashboard'
      : '/dashboard';

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo />

        <nav className="site-nav" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `site-nav__link ${isActive ? 'site-nav__link--active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="site-header__actions">
          {user ? (
            <>
              <Link to={dashboardPath} className="btn btn--primary btn--desktop-only">
                <LayoutDashboard size={15} />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn btn--secondary btn--desktop-only"
                aria-label="Logout"
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn btn--primary btn--desktop-only">
              Login / Register
            </Link>
          )}

          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div
        id="mobile-nav-drawer"
        className={`mobile-drawer ${mobileOpen ? 'mobile-drawer--open' : ''}`}
      >
        <nav className="mobile-drawer__links" aria-label="Mobile Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `mobile-drawer__link ${isActive ? 'mobile-drawer__link--active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        {user ? (
          <div className="stack-sm">
            <Link to={dashboardPath} className="btn btn--primary btn--full">
              <LayoutDashboard size={15} />
              Dashboard
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn btn--secondary btn--full"
            >
              <LogOut size={15} />
              Logout
            </button>
          </div>
        ) : (
          <Link to="/auth" className="btn btn--primary btn--full">
            Login / Register
          </Link>
        )}
      </div>
    </header>
  );
};
