// Frame shared by the role layouts: header, sidebar, mobile menu and bottom bar.
import { Suspense, useEffect, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Shell({ links, bottomLinks }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  const item = ({ isActive }) =>
    `flex min-h-11 items-center gap-3 border-l-4 px-4 text-sm font-bold no-underline ${isActive ? 'border-amber-400 bg-navy-dark text-white' : 'border-transparent text-slate-200 hover:bg-navy-dark'}`;

  const nav = (
    <nav aria-label="Main">
      {links.map(([to, label, Icon]) => (
        <NavLink key={to} to={to} end className={item}>
          <Icon size={18} aria-hidden="true" /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white px-3">
        <div className="flex items-center gap-2">
          <button type="button" className="btn-outline px-3 md:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link to="/" className="inline-flex min-h-11 items-center no-underline"><Logo /></Link>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm sm:block">{user.name}</span>
              <button type="button" className="btn-outline px-3" onClick={logout}>
                <LogOut size={16} aria-hidden="true" /> Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn">Sign in</Link>
          )}
        </div>
      </header>

      {open && <div className="fixed inset-x-0 top-16 bottom-0 z-30 overflow-y-auto bg-navy py-2 md:hidden">{nav}</div>}
      <aside className="fixed top-16 bottom-0 hidden w-60 overflow-y-auto bg-navy py-2 md:block">{nav}</aside>

      <main id="main" className={`p-4 md:ml-60 md:p-6 ${bottomLinks ? 'pb-24 md:pb-6' : ''}`}>
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<p role="status">Loading page…</p>}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {bottomLinks && (
        <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
          {bottomLinks.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-14 flex-col items-center justify-center gap-1 border-t-4 text-xs no-underline ${isActive ? 'border-navy font-bold text-navy' : 'border-transparent text-muted'}`}>
              <Icon size={20} aria-hidden="true" /> {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
