import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dashboardPathForRole } from '../lib/constants';

export default function GuestRoute() {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  // Keep showing loader while session is being established or profile is being retrieved
  if (loading || (user && !profile)) {
    return (
      <div className="min-h-[40vh] flex flex-col items-center justify-center gap-3 py-16">
        <Loader2 className="w-6 h-6 text-blue-600 animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-600 font-medium">Verifying your JanSetu session &amp; role…</p>
      </div>
    );
  }

  // Once both user and profile are known, redirect to preserved deep link or role-specific dashboard
  if (user && profile) {
    const from = location.state?.from;
    const defaultPath = dashboardPathForRole(profile.role);
    const target = from?.pathname?.startsWith(defaultPath.split('/')[1] ? `/${defaultPath.split('/')[1]}` : '/')
      ? `${from.pathname}${from.search || ''}`
      : defaultPath;
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
