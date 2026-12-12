import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Wrap routes that need a login (or an admin) inside this layout route
export default function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();

  if (loading) return <div className="py-24 text-center text-slate-500">Loading…</div>;

  // Remember where the visitor was heading so login can send them back
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;

  return <Outlet />;
}