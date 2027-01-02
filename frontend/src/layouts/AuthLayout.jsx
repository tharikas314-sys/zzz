import { Suspense } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { HOME } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthLayout() {
  const { user } = useAuth();
  const location = useLocation();
  if (user) {
    // Return to the page that asked for sign-in, if this role may open it.
    const from = location.state?.from;
    return <Navigate to={from?.startsWith(HOME[user.role]) ? from : HOME[user.role]} replace />;
  }
  return (
    <div className="min-h-screen">
      <header className="border-b-4 border-navy bg-white p-4"><Logo /></header>
      <main className="mx-auto max-w-md p-4">
        <Suspense fallback={<p role="status">Loading page…</p>}>
          <Outlet />
        </Suspense>
        <p className="mt-4 text-center text-sm">
          <Link className="inline-block py-3" to="/public">View the public dashboard</Link>
        </p>
      </main>
    </div>
  );
}
