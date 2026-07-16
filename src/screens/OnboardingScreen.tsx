import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { upsertProfile } from '../lib/data';
import { DEFAULT_TOPICS, DISTRACTION_APPS } from '../lib/types';
import { Check, ArrowRight, ArrowLeft, Brain, MessageCircle, Lightbulb, Globe, Puzzle, Smartphone, Clock } from 'lucide-react';

const TOPIC_ICONS: Record<string, React.ReactNode> = {
  'Logical Reasoning': <Brain className="w-5 h-5" />,
  'Communication': <MessageCircle className="w-5 h-5" />,
  'Creativity': <Lightbulb className="w-5 h-5" />,
  'General Knowledge': <Globe className="w-5 h-5" />,
  'Problem Solving': <Puzzle className="w-5 h-5" />,
};

const APP_ICONS: Record<string, string> = {
  YouTube: '▶',
  WhatsApp: '✆',
  Twitter: '𝕏',
  Instagram: '◎',
};

export function OnboardingScreen() {
  const { profile, refreshProfile } = useAuth();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [topics, setTopics] = useState<string[]>(profile?.interested_topics ?? []);
  const [apps, setApps] = useState<string[]>(profile?.distraction_apps ?? []);
  const [minutes, setMinutes] = useState<number>(profile?.shared_timer_minutes ?? 20);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (arr: string[], v: string, set: (a: string[]) => void) => {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };

  const finish = async () => {
    if (!profile) return;
    setBusy(true);
    setError(null);
    try {
      await upsertProfile({
        user_id: profile.user_id,
        email: profile.email,
        full_name: profile.full_name,
        interested_topics: topics,
        distraction_apps: apps,
        shared_timer_minutes: minutes,
        onboarded: true,
      });
      await refreshProfile();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <div className="max-w-md mx-auto w-full px-6 py-8 flex-1 flex flex-col">
        <div className="flex items-center gap-2 mb-8">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full transition-all ${i <= step ? 'bg-forest' : 'bg-sage-light'}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="flex-1 flex flex-col animate-fade-in-up">
            <h1 className="font-display text-3xl font-semibold text-forest-deep mb-2">What do you want to grow in?</h1>
            <p className="text-sage mb-6">Pick the skills you'd like to build. You can choose more than one, and change these later.</p>
            <div className="space-y-2.5 mb-6">
              {DEFAULT_TOPICS.map((t) => {
                const on = topics.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => toggle(topics, t, setTopics)}
                    className={`w-full flex items-center gap-3 rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                      on ? 'border-forest bg-forest text-paper' : 'border-sage/25 bg-white hover:bg-sage-light/40'
                    }`}
                  >
                    <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${on ? 'bg-amber/20 text-amber' : 'bg-sage-light text-forest'}`}>
                      {TOPIC_ICONS[t] ?? <Brain className="w-5 h-5" />}
                    </span>
                    <span className="flex-1 font-medium">{t}</span>
                    {on && <Check className="w-5 h-5 text-amber" />}
                  </button>
                );
              })}
            </div>
            <button
              disabled={topics.length === 0}
              onClick={() => setStep(1)}
              className="btn-primary mt-auto"
            >
              Continue <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="flex-1 flex flex-col animate-fade-in-up">
            <h1 className="font-display text-3xl font-semibold text-forest-deep mb-2">Which apps distract you?</h1>
            <p className="text-sage mb-6">We'll set one shared limit across all the apps you pick — so you can't dodge it by switching between them.</p>
            <div className="grid grid-cols-2 gap-3 mb-6">
              {DISTRACTION_APPS.map((a) => {
                const on = apps.includes(a);
                return (
                  <button
                    key={a}
                    onClick={() => toggle(apps, a, setApps)}
                    className={`flex flex-col items-center gap-2 rounded-2xl border p-5 transition-all active:scale-[0.98] ${
                      on ? 'border-forest bg-forest text-paper' : 'border-sage/25 bg-white hover:bg-sage-light/40'
                    }`}
                  >
                    <span className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${on ? 'bg-amber/20 text-amber' : 'bg-sage-light text-forest'}`}>
                      {APP_ICONS[a] ?? <Smartphone className="w-6 h-6" />}
                    </span>
                    <span className="font-medium">{a}</span>
                    {on && <Check className="w-4 h-4 text-amber" />}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-3 mt-auto">
              <button onClick={() => setStep(0)} className="btn-ghost flex-1">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                disabled={apps.length === 0}
                onClick={() => setStep(2)}
                className="btn-primary flex-1"
              >
                Continue <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex-1 flex flex-col animate-fade-in-up">
            <h1 className="font-display text-3xl font-semibold text-forest-deep mb-2">Set your shared limit</h1>
            <p className="text-sage mb-8">One countdown covers all the apps you selected. The max is 40 minutes — this is about gentle limits, not punishment.</p>

            <div className="flex flex-col items-center mb-8">
              <div className="relative w-44 h-44 mb-6">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#CAD9D2" strokeWidth="6" />
                  <circle
                    cx="50" cy="50" r="44" fill="none" stroke="#FFB703" strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 44}
                    strokeDashoffset={2 * Math.PI * 44 * (1 - minutes / 40)}
                    className="transition-all duration-300"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-5xl font-semibold text-forest-deep">{minutes}</span>
                  <span className="text-sage text-sm">minutes</span>
                </div>
              </div>
              <input
                type="range"
                min={1}
                max={40}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="w-full accent-amber"
              />
              <div className="flex justify-between w-full text-xs text-sage mt-1">
                <span>1 min</span>
                <span>40 min max</span>
              </div>
            </div>

            <div className="rounded-2xl bg-sage-light/50 border border-sage/20 p-4 mb-6 flex items-start gap-3">
              <Clock className="w-5 h-5 text-forest mt-0.5 shrink-0" />
              <p className="text-sm text-forest-deep">
                When this timer ends, you'll be gently redirected into a quick challenge in one of your chosen skills — not blocked, just nudged toward growth.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-bad/10 border border-bad/30 text-bad px-4 py-2.5 text-sm mb-4">
                {error}
              </div>
            )}

            <div className="flex gap-3 mt-auto">
              <button onClick={() => setStep(1)} className="btn-ghost flex-1">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button disabled={busy} onClick={finish} className="btn-primary flex-1">
                {busy ? 'Saving…' : 'Start growing'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
