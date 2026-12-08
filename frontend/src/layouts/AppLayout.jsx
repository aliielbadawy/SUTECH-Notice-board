/**
 * Authenticated application shell: fixed sidebar on desktop, top bar with an
 * off-canvas drawer on tablet/mobile.
 */

import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import Logo from '../components/brand/Logo';
import { useMediaQuery } from '../hooks/useMediaQuery';

const SIDEBAR_ID = 'app-sidebar';

export default function AppLayout() {
  const isMobile = useMediaQuery('(max-width: 1023px)');
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the drawer on navigation or when switching to desktop layout.
  useEffect(() => setNavOpen(false), [pathname, isMobile]);

  // Escape closes the drawer; lock page scroll while it is open.
  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && setNavOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [navOpen]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="topbar">
        <Logo tone="light" size="sm" showTitle />
        <button
          type="button"
          className="icon-btn icon-btn--light"
          onClick={() => setNavOpen(true)}
          aria-label="Open navigation"
          aria-expanded={navOpen}
          aria-controls={SIDEBAR_ID}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </header>

      <Sidebar id={SIDEBAR_ID} open={navOpen} isMobile={isMobile} onClose={() => setNavOpen(false)} />
      {isMobile && navOpen && <div className="sidebar-backdrop" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <main id="main-content" className="app-main" tabIndex={-1}>
        <div className="page-container">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
