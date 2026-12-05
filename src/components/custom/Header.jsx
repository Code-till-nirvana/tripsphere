import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Compass, Menu, X, LogOut, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

function Header() {
  const [user, setUser] = useState(null);
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const sync = () => setUser(JSON.parse(localStorage.getItem('user') || 'null'));
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const logout = () => { localStorage.removeItem('user'); setUser(null); navigate('/'); };

  return <header className="app-header">
    <Link className="brand" to="/"><span className="brand-mark"><Compass size={20}/></span><span>Trip<span>Sphere</span></span></Link>
    <button className="mobile-menu" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
    <nav className={open ? 'nav open' : 'nav'}>
      <NavLink to="/" end onClick={() => setOpen(false)}>Home</NavLink>
      <NavLink to="/my-trips" onClick={() => setOpen(false)}>My Trips</NavLink>
      <button
        type="button"
        className="theme-toggle-btn"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {theme === 'dark' ? <Sun size={16}/> : <Moon size={16}/>}
        <span className="theme-toggle-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
      </button>
      {user ? <button className="nav-user" onClick={logout}><span>{user.name?.[0] || 'U'}</span> Sign out <LogOut size={14}/></button> :
        <button className="nav-cta" onClick={() => navigate('/create-trip')}>Start planning</button>}
    </nav>
  </header>;
}
export default Header;
