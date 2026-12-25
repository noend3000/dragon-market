import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Empty, Loading, Page } from '../../components/ui';
import type { AdminRole } from '../../types';
import { errorMessage } from '../../utils/errors';
import { useAuth } from './AuthProvider';

/** Hides pages from people who can't use them. The database enforces the same rules by itself. */
export function RequireAuth({ children, admin }: { children: ReactNode; admin?: AdminRole[] }) {
  const { ready, userId, account, accountError } = useAuth();
  const at = useLocation();
  if (ready && !userId) return <Navigate to="/login" state={{ next: at.pathname + at.search }} replace />;
  if (accountError) return <Page title="Account not loaded"><Empty title="We couldn’t load your account">{errorMessage(accountError)}</Empty></Page>;
  if (!ready || !account) return <div className="wrap py-10"><Loading /></div>;
  if (admin && !account.admin_roles.some((r) => r === 'super_admin' || admin.includes(r)))
    return <Page title="Not available"><Empty title="This page is for administrators">Your account doesn’t have access to it.</Empty></Page>;
  return <>{children}</>;
}
