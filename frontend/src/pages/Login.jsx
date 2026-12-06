import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, MessagesSquare } from 'lucide-react';
import { useAuth } from '../auth';

const Login = () => {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const from = location.state?.from || '/';

  if (auth.isAuthenticated) return <Navigate to={from} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await auth.login(form.username, form.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    }
  };

  return (
    <div className="login-shell flex min-h-screen items-center justify-center p-5 text-foreground sm:p-8">
      <main className="login-card w-full max-w-[420px] rounded-[26px] border border-border bg-surface p-7 sm:p-9">
        <div className="mb-8 flex items-center gap-3">
          <div className="login-mark rounded-2xl p-3">
            <MessagesSquare size={22} />
          </div>
          <span className="brand-font text-xl font-bold tracking-tight text-white">Quicky Chat</span>
        </div>

        <h1 className="brand-font mb-7 text-2xl font-semibold tracking-tight text-white">Sign in</h1>

        <form onSubmit={submit} className="space-y-5">
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Username</span>
            <input
              autoComplete="username"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3.5 text-sm text-foreground outline-none transition placeholder:text-slate-500 focus:border-primary/70 focus:ring-4 focus:ring-primary/10"
              placeholder="Username"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Password</span>
            <input
              autoComplete="current-password"
              required
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3.5 text-sm text-foreground outline-none transition placeholder:text-slate-500 focus:border-primary/70 focus:ring-4 focus:ring-primary/10"
              placeholder="Password"
            />
          </label>
          {error && <div role="alert" className="rounded-xl border border-danger/25 bg-danger-bg p-3.5 text-sm text-danger">{error}</div>}
          <button className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 font-semibold text-white shadow-lg shadow-primary/20 transition hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-primary/30">
            Sign in
            <ArrowRight size={16} className="ml-1 transition-transform group-hover:translate-x-1" />
          </button>
        </form>
      </main>
    </div>
  );
};

export default Login;
