import { supabase } from './supabase';
import type { Activity, Profile, TopicState } from './types';

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function upsertProfile(p: Partial<Profile> & { user_id: string; email: string }): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .upsert(p, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw error;
  return data as Profile;
}

export async function getTopicStates(userId: string): Promise<TopicState[]> {
  const { data, error } = await supabase
    .from('topic_states')
    .select('*')
    .eq('user_id', userId);
  if (error) throw error;
  return (data as TopicState[]) ?? [];
}

export async function getRecentActivity(userId: string, topic: string, days = 3): Promise<Activity[]> {
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from('activity')
    .select('*')
    .eq('user_id', userId)
    .eq('topic', topic)
    .gte('activity_date', since.toISOString().slice(0, 10))
    .order('activity_date', { ascending: true });
  if (error) throw error;
  return (data as Activity[]) ?? [];
}

export type TrendResult = { trend: 'up' | 'down' | 'flat'; streak: number; daysActive: number };

export function computeTrend(activities: Activity[]): TrendResult {
  const days = new Map<string, { correct: number; total: number }>();
  for (const a of activities) {
    if (a.correct === null) continue;
    const d = a.activity_date;
    const e = days.get(d) ?? { correct: 0, total: 0 };
    e.total += 1;
    if (a.correct) e.correct += 1;
    days.set(d, e);
  }
  const dayList = [...days.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const accs = dayList.map(([, v]) => v.correct / v.total);
  let trend: 'up' | 'down' | 'flat' = 'flat';
  if (accs.length >= 2) {
    const last = accs[accs.length - 1];
    const prev = accs[accs.length - 2];
    if (last > prev + 0.05) trend = 'up';
    else if (last < prev - 0.05) trend = 'down';
  }
  return { trend, streak: dayList.length, daysActive: dayList.length };
}

export function overallScore(s: TopicState): number {
  const acc = s.attempts > 0 ? s.correct / s.attempts : 0;
  const streakPart = Math.min(s.streak, 3) / 3;
  const vol = Math.min(s.attempts + s.challenges_done + s.tests_done + s.news_read, 20) / 20;
  return Math.round(acc * 50 + streakPart * 30 + vol * 20);
}

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00Z').getTime();
  const db = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((db - da) / 86400000);
}
