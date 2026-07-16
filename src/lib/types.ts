export type TopicName = string;

export type Profile = {
  user_id: string;
  email: string;
  full_name: string | null;
  interested_topics: TopicName[];
  uninterested_topics: TopicName[];
  distraction_apps: string[];
  shared_timer_minutes: number;
  onboarded: boolean;
  created_at: string;
  updated_at: string;
};

export type TopicState = {
  user_id: string;
  topic: TopicName;
  attempts: number;
  correct: number;
  challenges_done: number;
  tests_done: number;
  news_read: number;
  last_engaged_date: string | null;
  streak: number;
  best_streak: number;
  updated_at: string;
};

export type TopicProgress = TopicState & { overall_score: number };

export type Activity = {
  id: string;
  user_id: string;
  topic: TopicName;
  kind: 'quiz' | 'fun' | 'test' | 'news';
  correct: boolean | null;
  interested: boolean | null;
  created_at: string;
  activity_date: string;
};

export type FocusSession = {
  id: string;
  user_id: string;
  minutes: number;
  apps: string[];
  started_at: string;
  ended_at: string | null;
  state: 'active' | 'completed';
};

export type QuizContent = {
  type: 'quiz';
  question: string;
  options: string[];
  correctIndex: number;
};

export type FunContent = {
  type: 'fun';
  title: string;
  prompt: string;
  reflection: string;
};

export type TestContent = {
  type: 'test';
  title: string;
  questions: { question: string; options: string[]; correctIndex: number }[];
};

export type NewsContent = {
  type: 'news';
  headline: string;
  summary: string;
  takeaway: string;
};

export type RoadmapContent = {
  topic: string;
  steps: { title: string; detail: string }[];
};

export type InsightContent = { insight: string };
export type SuggestContent = { suggestions: { topic: string; reason: string }[] };

export type AIContent =
  | QuizContent
  | FunContent
  | TestContent
  | NewsContent
  | RoadmapContent
  | InsightContent
  | SuggestContent;

export const DEFAULT_TOPICS = [
  'Logical Reasoning',
  'Communication',
  'Creativity',
  'General Knowledge',
  'Problem Solving',
];

export const DISTRACTION_APPS = ['YouTube', 'WhatsApp', 'Twitter', 'Instagram'];
