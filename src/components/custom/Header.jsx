import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Compass, Menu, X, LogOut, Moon, Sun, ArrowUpRight } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

function readStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    try {
      localStorage.removeItem('user');
    } catch {
      // ignore storage errors
    }
    return null;
  }
}

function Header() {
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const sync = () => setUser(readStoredUser());
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);
    setOpen(false);
    navigate('/');
  };

  return (
    <header className="app-header ts-header">
      <Link className="brand" to="/" data-cursor="Home">
        <span className="brand-mark" aria-hidden="true">
          <Compass size={19} strokeWidth={1.8} />
        </span>
        <span>
          Trip<span>Sphere</span>
        </span>
      </Link>

      <button
        type="button"
        className="mobile-menu"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        aria-controls="primary-navigation"
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>

      <nav id="primary-navigation" className={open ? 'nav open' : 'nav'}>
        <NavLink to="/" end onClick={() => setOpen(false)}>
          Atlas
        </NavLink>
        <NavLink to="/create-trip" onClick={() => setOpen(false)}>
          Create Trip
        </NavLink>
        <NavLink to="/my-trips" onClick={() => setOpen(false)}>
          My Trips
        </NavLink>

        <button
          type="button"
          className="theme-toggle-btn ts-theme-toggle"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
          <span className="theme-toggle-label">{theme === 'dark' ? 'Paper' : 'Night'}</span>
        </button>

        {user ? (
          <button type="button" className="nav-user" onClick={logout}>
            <span>{user.name?.[0] || 'U'}</span> Sign out <LogOut size={14} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="nav-cta ts-nav-cta"
            onClick={() => {
              setOpen(false);
              navigate('/create-trip');
            }}
            data-cursor="Start"
          >
            Start planning <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        )}
      </nav>
    </header>
  );
}

export default Header;
