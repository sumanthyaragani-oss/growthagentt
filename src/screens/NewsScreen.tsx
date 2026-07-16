import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { generateNews } from '../lib/ai';
import { supabase } from '../lib/supabase';
import type { NewsContent } from '../lib/types';
import { AILabel, EmptyState, ErrorBanner } from '../components/ui';
import { Newspaper, RefreshCw } from 'lucide-react';

type Item = { topic: string; content: NewsContent | null; live: boolean; loading: boolean; error: string | null };

export function NewsScreen() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);

  const topics = profile?.interested_topics ?? [];

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const rows: Item[] = topics.map((t) => ({ topic: t, content: null, live: false, loading: true, error: null }));
      setItems(rows);
      setInitialLoading(false);

      for (let i = 0; i < rows.length; i++) {
        loadOne(i);
      }
    })();
  }, [profile?.user_id]);

  const loadOne = async (i: number) => {
    const topic = topics[i];
    if (!topic) return;
    try {
      const res = await generateNews(topic);
      setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, content: res.data, live: res.live, loading: false } : x));
      await supabase.from('news_cache').upsert({
        user_id: profile!.user_id, topic, snippet: res.data, updated_at: new Date().toISOString(),
      });
    } catch (e) {
      setItems((prev) => prev.map((x, idx) => idx === i ? { ...x, error: (e as Error).message, loading: false } : x));
    }
  };

  if (initialLoading) {
    return (
      <div className="px-5 py-8">
        <div className="skeleton h-8 w-40 mb-6" />
        <div className="space-y-4">
          <div className="skeleton h-28 w-full rounded-2xl" />
          <div className="skeleton h-28 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (topics.length === 0) {
    return (
      <div className="px-5 py-8">
        <h1 className="font-display text-3xl font-semibold text-forest-deep mb-1">Latest News</h1>
        <EmptyState
          icon={<Newspaper className="w-7 h-7" />}
          title="No topics yet"
          body="Add interests in Onboarding or Profile to see short, relevant explainers here."
        />
      </div>
    );
  }

  return (
    <div className="px-5 py-8 screen-enter pb-28">
      <div className="flex items-center justify-between mb-1">
        <h1 className="font-display text-3xl font-semibold text-forest-deep">Latest News</h1>
      </div>
      <p className="text-sage mb-6 text-sm">Short, topic-relevant explainers — generated live for you.</p>
      <div className="space-y-4">
        {items.map((it, i) => (
          <NewsCard key={it.topic} item={it} onRefresh={() => loadOne(i)} />
        ))}
      </div>
    </div>
  );
}

function NewsCard({ item, onRefresh }: { item: Item; onRefresh: () => void }) {
  if (item.loading) {
    return (
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-sage" />
          <div className="skeleton h-4 w-24" />
        </div>
        <div className="skeleton h-5 w-3/4" />
        <div className="skeleton h-3 w-full" />
        <div className="skeleton h-3 w-5/6" />
      </div>
    );
  }
  if (item.error || !item.content) {
    return (
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-2">
          <Newspaper className="w-4 h-4 text-sage" />
          <span className="font-medium text-sm text-forest-deep">{item.topic}</span>
        </div>
        <ErrorBanner message={item.error ?? 'Could not load this snippet.'} onRetry={onRefresh} />
      </div>
    );
  }
  const n = item.content;
  return (
    <div className="card p-5 animate-fade-in-up">
      <div className="flex items-center justify-between mb-2">
        <span className="chip border-sage/25 bg-white text-forest"><Newspaper className="w-3.5 h-3.5" /> {item.topic}</span>
        <button onClick={onRefresh} className="text-sage hover:text-forest transition">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
      <h3 className="font-display text-lg font-semibold text-forest-deep mb-1">{n.headline}</h3>
      <p className="text-sm text-ink mb-3">{n.summary}</p>
      <div className="rounded-xl bg-amber/10 border border-amber/30 p-3 mb-2">
        <p className="text-sm text-forest-deep"><span className="font-medium">Takeaway:</span> {n.takeaway}</p>
      </div>
      <AILabel live={item.live} />
    </div>
  );
}
