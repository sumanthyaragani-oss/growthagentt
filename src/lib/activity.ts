import { supabase } from './supabase';
import { todayStr, daysBetween } from './data';
import type { TopicState } from './types';

export async function recordActivity(args: {
  userId: string;
  topic: string;
  kind: 'quiz' | 'fun' | 'test' | 'news';
  correct: boolean | null;
  interested: boolean | null;
}): Promise<void> {
  await supabase.from('activity').insert({
    user_id: args.userId,
    topic: args.topic,
    kind: args.kind,
    correct: args.correct,
    interested: args.interested,
  });
  await bumpTopicState(args.userId, args.topic, args.kind, args.correct);
}

async function bumpTopicState(
  userId: string, topic: string, kind: string, correct: boolean | null
): Promise<void> {
  const { data: existing } = await supabase
    .from('topic_states')
    .select('*')
    .eq('user_id', userId)
    .eq('topic', topic)
    .maybeSingle();

  const today = todayStr();
  const prev = existing as TopicState | null;
  let streak = prev?.streak ?? 0;
  let bestStreak = prev?.best_streak ?? 0;
  if (prev?.last_engaged_date) {
    const gap = daysBetween(prev.last_engaged_date, today);
    if (gap === 1) streak += 1;
    else if (gap > 1) streak = 1;
  } else {
    streak = 1;
  }
  bestStreak = Math.max(bestStreak, streak);

  const patch: Partial<TopicState> = {
    user_id: userId,
    topic,
    attempts: (prev?.attempts ?? 0) + (correct !== null ? 1 : 0),
    correct: (prev?.correct ?? 0) + (correct === true ? 1 : 0),
    challenges_done: (prev?.challenges_done ?? 0) + (kind === 'fun' ? 1 : 0),
    tests_done: (prev?.tests_done ?? 0) + (kind === 'test' ? 1 : 0),
    news_read: (prev?.news_read ?? 0) + (kind === 'news' ? 1 : 0),
    last_engaged_date: today,
    streak,
    best_streak: bestStreak,
    updated_at: new Date().toISOString(),
  };

  if (prev) {
    await supabase.from('topic_states').update(patch).eq('user_id', userId).eq('topic', topic);
  } else {
    await supabase.from('topic_states').insert(patch);
  }
}

export async function setTopicUninterested(userId: string, topic: string): Promise<void> {
  const { data: profile } = await supabase
    .from('profiles')
    .select('interested_topics, uninterested_topics')
    .eq('user_id', userId)
    .maybeSingle();
  const p = profile as { interested_topics: string[]; uninterested_topics: string[] } | null;
  const interested = (p?.interested_topics ?? []).filter((t) => t !== topic);
  const uninterested = Array.from(new Set([...(p?.uninterested_topics ?? []), topic]));
  await supabase
    .from('profiles')
    .update({ interested_topics: interested, uninterested_topics: uninterested })
    .eq('user_id', userId);
}
