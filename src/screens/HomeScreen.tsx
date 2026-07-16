import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import type { FocusSession } from '../lib/types';
import { Play, Square, ArrowRight, Info } from 'lucide-react';

const APP_GLYPHS: Record<string, string> = {
  YouTube: '▶', WhatsApp: '✆', Twitter: '𝕏', Instagram: '◎',
};

export function HomeScreen({ onTimerEnd }: { onTimerEnd: (session: FocusSession) => void }) {
  const { profile } = useAuth();
  const [session, setSession] = useState<FocusSession | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', profile?.user_id ?? '')
        .eq('state', 'active')
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        const s = data as FocusSession;
        const elapsed = Math.floor((Date.now() - new Date(s.started_at).getTime()) / 1000);
        const total = s.minutes * 60;
        const rem = Math.max(0, total - elapsed);
        if (rem <= 0) {
          await completeSession(s);
        } else {
          setSession(s);
          setRemaining(rem);
        }
      }
      setLoading(false);
    })();
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [profile?.user_id]);

  useEffect(() => {
    if (!session) return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          window.clearInterval(timerRef.current!);
          completeSession(session).then(() => onTimerEnd(session));
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); };
  }, [session]);

  const completeSession = async (s: FocusSession) => {
    await supabase
      .from('focus_sessions')
      .update({ state: 'completed', ended_at: new Date().toISOString() })
      .eq('id', s.id);
  };

  const startSession = async () => {
    if (!profile) return;
    const { data, error } = await supabase
      .from('focus_sessions')
      .insert({
        user_id: profile.user_id,
        minutes: profile.shared_timer_minutes,
        apps: profile.distraction_apps,
        state: 'active',
      })
      .select()
      .single();
    if (error) return;
    const s = data as FocusSession;
    setSession(s);
    setRemaining(s.minutes * 60);
  };

  const stopSession = async () => {
    if (!session) return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    await completeSession(session);
    setSession(null);
    setRemaining(0);
  };

  if (loading) {
    return (
      <div className="px-5 py-8">
        <div className="skeleton h-8 w-40 mb-6" />
        <div className="skeleton h-64 w-full rounded-2xl" />
      </div>
    );
  }

  const total = session ? session.minutes * 60 : (profile?.shared_timer_minutes ?? 20) * 60;
  const pct = total > 0 ? remaining / total : 0;
  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;

  return (
    <div className="px-5 py-8 screen-enter">
      <h1 className="font-display text-3xl font-semibold text-forest-deep mb-1">Home</h1>
      <p className="text-sage mb-8 text-sm">
        {session ? 'Your shared focus session is running.' : 'Ready when you are.'}
      </p>

      <div className="card p-8 flex flex-col items-center">
        <div className="relative w-56 h-56 mb-6">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="44" fill="none" stroke="#CAD9D2" strokeWidth="5" />
            <circle
              cx="50" cy="50" r="44" fill="none"
              stroke={session ? '#1B4332' : '#FFB703'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 44}
              strokeDashoffset={2 * Math.PI * 44 * (1 - pct)}
              className="transition-all duration-1000 ease-linear"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {session ? (
              <>
                <span className="font-display text-5xl font-semibold text-forest-deep tabular-nums">
                  {mm}:{ss.toString().padStart(2, '0')}
                </span>
                <span className="text-sage text-xs mt-1 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-good animate-pulse-soft" />
                  running
                </span>
              </>
            ) : (
              <>
                <span className="font-display text-4xl font-semibold text-forest-deep">{profile?.shared_timer_minutes ?? 20}</span>
                <span className="text-sage text-sm">minutes</span>
              </>
            )}
          </div>
        </div>

        {session ? (
          <>
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {session.apps.map((a) => (
                <span key={a} className="chip border-sage/25 bg-white text-forest">
                  <span className="text-base">{APP_GLYPHS[a] ?? '◉'}</span> {a}
                </span>
              ))}
            </div>
            <p className="text-xs text-sage text-center mb-6 max-w-xs">
              One shared countdown covers all these apps. When it ends, you'll be nudged toward a quick challenge.
            </p>
            <button onClick={stopSession} className="btn-ghost text-bad border-bad/30 hover:bg-bad/10">
              <Square className="w-4 h-4" /> End session early
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-sage text-center mb-6 max-w-xs">
              Start a shared focus session across your selected apps. When time's up, we'll redirect you into a skill challenge.
            </p>
            <button onClick={startSession} className="btn-primary text-base">
              <Play className="w-5 h-5" /> Start Focus Session
            </button>
            <div className="mt-6 flex items-center gap-2 text-xs text-sage">
              <Info className="w-3.5 h-3.5" />
              Self-reported timer — simulates limiting these apps.
            </div>
          </>
        )}
      </div>

      <div className="mt-6 rounded-2xl bg-forest-deep text-paper p-5 flex items-start gap-3">
        <ArrowRight className="w-5 h-5 text-amber mt-0.5 shrink-0" />
        <div>
          <p className="font-medium text-sm">When the timer ends</p>
          <p className="text-sage-light text-xs mt-0.5">You'll pick a topic and get a live AI challenge — a calm redirect, not a block.</p>
        </div>
      </div>
    </div>
  );
}
