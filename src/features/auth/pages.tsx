import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAction } from '../../components/feedback';
import { Empty, Loading, Page } from '../../components/ui';
import { takeNextPath, useAuth } from './AuthProvider';

export function LoginPage() {
  const { userId, signIn } = useAuth();
  const { run, busy } = useAction();
  const next = (useLocation().state as { next?: string } | null)?.next ?? '/';
  if (userId) return <Navigate to={next} replace />;
  return (
    <Page title="Sign in or register">
      <div className="panel grid max-w-lg gap-4">
        <p>Use your Google account with an @gmail.com address. Your first sign-in creates your account and your store, ready to buy and sell.</p>
        <button className="btn btn-primary" disabled={busy} onClick={() => run(() => signIn(next))}>Continue with Google</button>
        <p className="hint">Dragon Market never sees your Google password. If you can’t get in, recover your Google account at accounts.google.com, then come back.</p>
        <p className="hint">By continuing you agree to the <Link className="underline" to="/help/rules">marketplace rules</Link> and <Link className="underline" to="/help/privacy">privacy notes</Link>.</p>
      </div>
    </Page>
  );
}

export function AuthCallback() {
  const { ready, userId } = useAuth();
  const navigate = useNavigate();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    const params = new URLSearchParams(location.search + '&' + location.hash.slice(1));
    const error = params.get('error_description') ?? params.get('error');
    if (error) setProblem(/database error|saving new user/i.test(error)
      ? 'New accounts need an @gmail.com address that isn’t already registered here. Choose another Google account.'
      : 'Google didn’t finish signing you in. Try again.');
  }, []);
  useEffect(() => { if (!problem && ready && userId) navigate(takeNextPath(), { replace: true }); }, [problem, ready, userId, navigate]);
  useEffect(() => {
    const timer = window.setTimeout(() => setProblem((p) => p || 'Signing in took too long. Try again.'), 15_000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <Page title={problem ? 'Sign-in didn’t work' : 'Signing you in'}>
      {problem ? <Empty title="You’re not signed in" action={<Link className="btn btn-primary" to="/login">Try again</Link>}>{problem}</Empty> : <Loading label="Signing you in" />}
    </Page>
  );
}
