import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';
import { useAuth } from '../lib/auth';
import type { Role } from '../lib/auth';
import { isFirebaseConfigured } from '../lib/firebase';
import { Card, Spinner } from './ui';

interface ProtectedRouteProps {
  allowedRoles?: Role[];
  children: ReactNode;
}

/** Where a signed-in user lands when a route is not for their role. */
function dashboardForRole(role: Role | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'instructor') return '/teacher';
  return '/dashboard';
}

export default function ProtectedRoute({
  allowedRoles,
  children,
}: ProtectedRouteProps) {
  const { user, role, loading } = useAuth();

  if (!isFirebaseConfigured) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md text-center">
          <GraduationCap className="mx-auto h-10 w-10 text-brand-600" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Firebase setup pending
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Firebase setup pending — the academy admin needs to configure
            Firebase first.
          </p>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner className="h-8 w-8 text-brand-600" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // A signed-in user whose profile doc is missing has role === null.
  // Let the page render (dashboards handle a missing profile) instead of
  // bouncing them into a redirect loop.
  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return <Navigate to={dashboardForRole(role)} replace />;
  }

  return <>{children}</>;
}
