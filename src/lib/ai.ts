import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase';
import type {
  AIContent, QuizContent, FunContent, TestContent, NewsContent,
  RoadmapContent, InsightContent, SuggestContent,
} from './types';

type ActionResult<T extends AIContent> = { data: T; live: boolean; reason?: string };

async function callAI<T extends AIContent>(action: unknown): Promise<ActionResult<T>> {
  const url = `${SUPABASE_URL}/functions/v1/growth-agent-ai`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify(action),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`AI service ${res.status}: ${txt.slice(0, 120)}`);
  }
  const json = await res.json() as { data: T; live: boolean; reason?: string; error?: string };
  if (json.error) throw new Error(json.error);
  if (!json.data) throw new Error('Empty AI response');
  return { data: json.data, live: json.live, reason: json.reason };
}

export function generateQuiz(topic: string) {
  return callAI<QuizContent>({ kind: 'quiz', topic });
}
export function generateFun(topic: string) {
  return callAI<FunContent>({ kind: 'fun', topic });
}
export function generateTest(topic: string) {
  return callAI<TestContent>({ kind: 'test', topic });
}
export function generateNews(topic: string) {
  return callAI<NewsContent>({ kind: 'news', topic });
}
export function generateRoadmap(topic: string, accuracy: number, score: number) {
  return callAI<RoadmapContent>({ kind: 'roadmap', topic, accuracy, score });
}
export function generateInsight(topic: string, accuracy: number, streak: number, trend: 'up' | 'down' | 'flat') {
  return callAI<InsightContent>({ kind: 'insight', topic, accuracy, streak, trend });
}
export function generateSuggestions(interests: string[]) {
  return callAI<SuggestContent>({ kind: 'suggest', interests });
}
