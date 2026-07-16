import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { Sprout, Mail, Lock, ArrowRight, Sparkles, ShieldCheck, Timer } from 'lucide-react';

export function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'landing' | 'signin' | 'signup'>('landing');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    const res = mode === 'signup'
      ? await signUp(email.trim(), password, name.trim() || undefined)
      : await signIn(email.trim(), password);
    setBusy(false);
    if (res.error) setError(res.error);
  };

  if (mode === 'landing') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-forest-deep via-forest to-forest text-paper flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-md mx-auto text-center">
          <div className="w-20 h-20 rounded-2xl bg-amber/15 border border-amber/30 flex items-center justify-center mb-6 animate-fade-in-up">
            <Sprout className="w-10 h-10 text-amber" strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-5xl font-semibold text-paper mb-4 animate-fade-in-up" style={{ animationDelay: '60ms' }}>
            Growth Agent
          </h1>
          <p className="text-sage-light text-lg leading-relaxed mb-10 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
            Turn the minutes you'd lose to scrolling into real skill. Set a shared limit on your distraction apps, and when the timer ends, redirect into a quick challenge that actually grows you.
          </p>
          <div className="w-full space-y-3 animate-fade-in-up" style={{ animationDelay: '180ms' }}>
            <button onClick={() => setMode('signup')} className="btn-primary w-full text-base">
              Get started <ArrowRight className="w-5 h-5" />
            </button>
            <button onClick={() => setMode('signin')} className="btn-ghost w-full text-base border-paper/20 text-paper bg-transparent hover:bg-paper/10">
              I already have an account
            </button>
          </div>
          <div className="mt-12 grid grid-cols-3 gap-3 text-xs text-sage-light animate-fade-in" style={{ animationDelay: '260ms' }}>
            <Feature icon={<Timer className="w-4 h-4" />} label="One shared timer" />
            <Feature icon={<Sparkles className="w-4 h-4" />} label="Live AI challenges" />
            <Feature icon={<ShieldCheck className="w-4 h-4" />} label="Private by design" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 max-w-md mx-auto w-full">
        <div className="w-14 h-14 rounded-2xl bg-forest flex items-center justify-center mb-6 animate-fade-in-up">
          <Sprout className="w-7 h-7 text-amber" strokeWidth={1.5} />
        </div>
        <h1 className="font-display text-3xl font-semibold text-forest-deep mb-1 animate-fade-in-up" style={{ animationDelay: '40ms' }}>
          {mode === 'signup' ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="text-sage text-sm mb-8 animate-fade-in-up" style={{ animationDelay: '80ms' }}>
          {mode === 'signup' ? 'Start turning distraction into growth.' : 'Sign in to continue your streak.'}
        </p>

        <form onSubmit={submit} className="w-full space-y-4 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
          {mode === 'signup' && (
            <div>
              <label className="block text-sm font-medium text-forest mb-1.5">Name <span className="text-sage/60">(optional)</span></label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex"
                className="input"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-forest mb-1.5">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sage" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input pl-10"
                autoComplete="email"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-forest mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-sage" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input pl-10"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-bad/10 border border-bad/30 text-bad px-4 py-2.5 text-sm animate-fade-in">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="btn-primary w-full text-base">
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <button
          onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setError(null); }}
          className="mt-6 text-sm text-sage hover:text-forest transition"
        >
          {mode === 'signup' ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
        </button>
      </div>
    </div>
  );
}

function Feature({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="w-9 h-9 rounded-xl bg-paper/10 border border-paper/15 flex items-center justify-center text-amber">
        {icon}
      </div>
      <span>{label}</span>
    </div>
  );
}
