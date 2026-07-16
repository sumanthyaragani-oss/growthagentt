import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { getTopicStates, overallScore, upsertProfile } from '../lib/data';
import { generateRoadmap, generateSuggestions } from '../lib/ai';
import { supabase } from '../lib/supabase';
import { DEFAULT_TOPICS } from '../lib/types';
import type { TopicState, RoadmapContent, SuggestContent } from '../lib/types';
import { AILabel, ErrorBanner } from '../components/ui';
import { LogOut, Map, Pencil, Check, X, Sparkles, Plus } from 'lucide-react';

type RoadmapRow = { topic: string; score: number; roadmap: RoadmapContent | null; live: boolean; loading: boolean };

export function ProfileScreen() {
  const { profile, signOut, refreshProfile } = useAuth();
  const [states, setStates] = useState<TopicState[]>([]);
  const [roadmaps, setRoadmaps] = useState<RoadmapRow[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestContent | null>(null);
  const [suggLive, setSuggLive] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTopics, setEditTopics] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const ss = await getTopicStates(profile.user_id);
      setStates(ss);
      const interested = ss.filter((s) => profile.interested_topics.includes(s.topic));
      const rows: RoadmapRow[] = interested.map((s) => ({
        topic: s.topic, score: overallScore(s), roadmap: null, live: false, loading: true,
      }));
      setRoadmaps(rows);

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const acc = (states.find((s) => s.topic === r.topic)?.attempts ?? 0) > 0
          ? (states.find((s) => s.topic === r.topic)!.correct / states.find((s) => s.topic === r.topic)!.attempts)
          : 0;
        try {
          const res = await generateRoadmap(r.topic, acc, r.score);
          setRoadmaps((prev) => prev.map((x, idx) => idx === i ? { ...x, roadmap: res.data, live: res.live, loading: false } : x));
          await supabase.from('roadmaps').upsert({
            user_id: profile.user_id, topic: r.topic, roadmap: res.data, updated_at: new Date().toISOString(),
          });
        } catch {
          setRoadmaps((prev) => prev.map((x, idx) => idx === i ? { ...x, loading: false } : x));
        }
      }

      if (profile.interested_topics.length > 0) {
        try {
          const sres = await generateSuggestions(profile.interested_topics);
          setSuggestions(sres.data); setSuggLive(sres.live);
        } catch { /* optional */ }
      }
    })();
  }, [profile?.user_id]);

  const startEdit = () => { setEditTopics([...(profile?.interested_topics ?? [])]); setEditing(true); };

  const saveEdit = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      await upsertProfile({
        ...profile,
        interested_topics: editTopics,
        uninterested_topics: (profile.uninterested_topics ?? []).filter((t) => !editTopics.includes(t)),
      });
      await refreshProfile();
      setEditing(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="px-5 py-8 screen-enter pb-28">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-forest-deep">{profile.full_name || 'Your profile'}</h1>
          <p className="text-sage text-sm">{profile.email}</p>
        </div>
        <button onClick={signOut} className="btn-ghost text-sm">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </div>

      <div className="card p-5 mb-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-display text-lg font-semibold text-forest-deep">Interested topics</h2>
          {!editing && (
            <button onClick={startEdit} className="text-sm text-sage hover:text-forest flex items-center gap-1">
              <Pencil className="w-3.5 h-3.5" /> Edit
            </button>
          )}
        </div>
        {!editing ? (
          <div className="flex flex-wrap gap-2">
            {profile.interested_topics.length === 0 && <p className="text-sm text-sage">No topics yet — add some to get started.</p>}
            {profile.interested_topics.map((t) => (
              <span key={t} className="chip border-forest/30 bg-forest text-paper">{t}</span>
            ))}
          </div>
        ) : (
          <div>
            <div className="space-y-2 mb-4">
              {DEFAULT_TOPICS.map((t) => {
                const on = editTopics.includes(t);
                return (
                  <button
                    key={t}
                    onClick={() => setEditTopics(on ? editTopics.filter((x) => x !== t) : [...editTopics, t])}
                    className={`w-full flex items-center justify-between rounded-xl border p-3 text-left transition ${
                      on ? 'border-forest bg-forest text-paper' : 'border-sage/25 bg-white'
                    }`}
                  >
                    <span className="font-medium text-sm">{t}</span>
                    {on ? <Check className="w-4 h-4 text-amber" /> : <Plus className="w-4 h-4 text-sage" />}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <button onClick={saveEdit} disabled={busy} className="btn-primary flex-1 text-sm">
                {busy ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => setEditing(false)} className="btn-ghost text-sm">
                <X className="w-4 h-4" /> Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <h2 className="font-display text-xl font-semibold text-forest-deep mb-3 flex items-center gap-2">
        <Map className="w-5 h-5 text-amber" /> Your roadmaps
      </h2>
      {roadmaps.length === 0 && <p className="text-sm text-sage">Add topics above to get a personalized growth roadmap for each.</p>}
      <div className="space-y-4">
        {roadmaps.map((r) => (
          <RoadmapCard key={r.topic} row={r} />
        ))}
      </div>

      {suggestions && suggestions.suggestions.length > 0 && (
        <div className="mt-6 rounded-2xl bg-forest-deep text-paper p-5">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-amber animate-pulse-soft" />
            <h3 className="font-display text-lg font-semibold">You might also enjoy</h3>
          </div>
          <div className="space-y-2">
            {suggestions.suggestions.map((s) => (
              <div key={s.topic} className="rounded-xl bg-paper/10 border border-paper/15 p-3">
                <p className="font-medium text-amber text-sm">{s.topic}</p>
                <p className="text-sage-light text-xs mt-0.5">{s.reason}</p>
              </div>
            ))}
          </div>
          <div className="mt-2"><AILabel live={suggLive} /></div>
        </div>
      )}

      {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
    </div>
  );
}

function RoadmapCard({ row }: { row: RoadmapRow }) {
  if (row.loading) {
    return (
      <div className="card p-5 space-y-3">
        <div className="skeleton h-5 w-1/2" />
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-5/6" />
        <div className="skeleton h-3 w-4/6" />
      </div>
    );
  }
  if (!row.roadmap) {
    return <div className="card p-5"><p className="text-sm text-sage">Couldn't load roadmap for {row.topic}.</p></div>;
  }
  return (
    <div className="card p-5 animate-fade-in-up">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-lg font-semibold text-forest-deep">{row.topic}</h3>
        <span className="text-sm text-sage">Score {row.score}</span>
      </div>
      <ol className="space-y-2.5">
        {row.roadmap.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-6 h-6 rounded-full bg-amber/20 text-amber text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
              {i + 1}
            </span>
            <div>
              <p className="font-medium text-sm text-forest-deep">{s.title}</p>
              <p className="text-xs text-sage">{s.detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3"><AILabel live={row.live} /></div>
    </div>
  );
}
