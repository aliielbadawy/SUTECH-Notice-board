import { useEffect, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { FilePlus2, GraduationCap, LayoutDashboard, LogOut, Megaphone, Presentation, X } from 'lucide-react';
import Logo from '../components/brand/Logo';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../utils/constants';
import { initials } from '../utils/format';

const NAV_ITEMS = {
  student: [{ to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  instructor: [
    { to: '/instructor', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/instructor/announcements/new', label: 'New announcement', icon: FilePlus2, end: true },
    { to: '/instructor/board', label: 'Notice board', icon: Megaphone, end: true },
  ],
};

export default function Sidebar({ id, open, isMobile, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const closeRef = useRef(null);
  const items = NAV_ITEMS[user.role] ?? [];
  const RoleIcon = user.role === 'instructor' ? Presentation : GraduationCap;

  useEffect(() => {
    if (isMobile && open) closeRef.current?.focus();
  }, [isMobile, open]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true, state: null });
  };

  return (
    <aside
      id={id}
      className={`sidebar${open ? ' is-open' : ''}`}
      aria-label="Main navigation"
      inert={isMobile && !open ? true : undefined}
    >
      <div className="sidebar__brand">
        <div className="sidebar__brand-mark">
          <Logo tone="light" size="md" />
          <p className="sidebar__app-name">Course Notice Board</p>
        </div>
        {isMobile && (
          <button ref={closeRef} type="button" className="icon-btn icon-btn--light" onClick={onClose} aria-label="Close navigation">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav className="sidebar__nav">
        <p className="sidebar__section-label">Menu</p>
        <ul className="nav-list">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className="nav-link">
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar__footer">
        <div className="user-card">
          <span className="avatar" aria-hidden="true">
            {initials(user.fullName)}
          </span>
          <div className="user-card__info">
            <p className="user-card__name">{user.fullName}</p>
            <p className="user-card__email">{user.email}</p>
            <span className="role-pill">
              <RoleIcon size={12} aria-hidden="true" />
              {ROLE_LABELS[user.role] ?? user.role}
            </span>
          </div>
        </div>
        <button type="button" className="logout-btn" onClick={handleLogout}>
          <LogOut size={17} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
