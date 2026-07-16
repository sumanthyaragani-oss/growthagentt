import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { getTopicStates, getRecentActivity, computeTrend, overallScore } from '../lib/data';
import { generateInsight } from '../lib/ai';
import type { TopicState } from '../lib/types';
import { AILabel, EmptyState, ErrorBanner } from '../components/ui';
import { TrendingUp, TrendingDown, Minus, Flame, Target, Brain } from 'lucide-react';

type Row = { state: TopicState; score: number; trend: 'up' | 'down' | 'flat'; daysActive: number; insight: string | null; insightLive: boolean };

export function ProgressScreen() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      try {
        const states = await getTopicStates(profile.user_id);
        const interested = states.filter((s) => profile.interested_topics.includes(s.topic));
        const built: Row[] = [];
        for (const s of interested) {
          const recent = await getRecentActivity(profile.user_id, s.topic, 3);
          const { trend, daysActive } = computeTrend(recent);
          const score = overallScore(s);
          built.push({ state: s, score, trend, daysActive, insight: null, insightLive: false });
        }
        setRows(built);
        setLoading(false);

        for (let i = 0; i < built.length; i++) {
          const r = built[i];
          const acc = r.state.attempts > 0 ? r.state.correct / r.state.attempts : 0;
          try {
            const res = await generateInsight(r.state.topic, acc, r.state.streak, r.trend);
            setRows((prev) => prev.map((x, idx) => idx === i ? { ...x, insight: res.data.insight, insightLive: res.live } : x));
          } catch {
            // leave null
          }
        }
      } catch (e) {
        setError((e as Error).message);
        setLoading(false);
      }
    })();
  }, [profile?.user_id]);

  if (loading) {
    return (
      <div className="px-5 py-8">
        <div className="skeleton h-8 w-44 mb-6" />
        <div className="space-y-4">
          <div className="skeleton h-32 w-full rounded-2xl" />
          <div className="skeleton h-32 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) return <div className="px-5 py-8"><ErrorBanner message={error} /></div>;

  if (rows.length === 0) {
    return (
      <div className="px-5 py-8">
        <h1 className="font-display text-3xl font-semibold text-forest-deep mb-1">Skill Progress</h1>
        <EmptyState
          icon={<Brain className="w-7 h-7" />}
          title="No attempts yet"
          body="Start a focus session from Home, and when the timer ends you'll get a challenge. Your accuracy, streaks, and scores will show up here."
        />
      </div>
    );
  }

  return (
    <div className="px-5 py-8 screen-enter">
      <h1 className="font-display text-3xl font-semibold text-forest-deep mb-1">Skill Progress</h1>
      <p className="text-sage mb-6 text-sm">Your real performance across each topic you're growing in.</p>
      <div className="space-y-4">
        {rows.map((r) => (
          <TopicCard key={r.state.topic} row={r} />
        ))}
      </div>
    </div>
  );
}

function TopicCard({ row }: { row: Row }) {
  const { state, score, trend, daysActive, insight, insightLive } = row;
  const acc = state.attempts > 0 ? Math.round((state.correct / state.attempts) * 100) : 0;
  const streakMilestone = state.streak >= 3;

  return (
    <div className="card p-5 animate-fade-in-up">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-lg font-semibold text-forest-deep">{state.topic}</h3>
        <span className="text-2xl font-display font-semibold text-forest">{score}</span>
      </div>

      <div className="space-y-3">
        <div>
          <div className="flex justify-between text-xs text-sage mb-1">
            <span>Accuracy</span>
            <span>{acc}% · {state.correct}/{state.attempts}</span>
          </div>
          <div className="h-2 rounded-full bg-sage-light overflow-hidden">
            <div className="h-full bg-forest transition-all duration-700" style={{ width: `${acc}%` }} />
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 text-forest-deep">
            <Flame className={`w-4 h-4 ${streakMilestone ? 'text-amber' : 'text-sage'}`} />
            {state.streak}-day streak {streakMilestone && <span className="text-xs text-amber font-medium">· milestone!</span>}
          </span>
          <span className="flex items-center gap-1.5 text-forest-deep">
            {trend === 'up' && <TrendingUp className="w-4 h-4 text-good" />}
            {trend === 'down' && <TrendingDown className="w-4 h-4 text-bad" />}
            {trend === 'flat' && <Minus className="w-4 h-4 text-sage" />}
            <span className="text-xs text-sage">{daysActive}/3 days active</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-sage">
          <Target className="w-3.5 h-3.5" />
          {state.challenges_done + state.tests_done + state.news_read} engagement events
        </div>

        {insight ? (
          <div className="rounded-xl bg-sage-light/40 border border-sage/20 p-3 mt-2">
            <p className="text-sm text-forest-deep italic">"{insight}"</p>
            <div className="mt-1.5"><AILabel live={insightLive} /></div>
          </div>
        ) : (
          <div className="skeleton h-10 w-full rounded-xl mt-2" />
        )}
      </div>
    </div>
  );
}
