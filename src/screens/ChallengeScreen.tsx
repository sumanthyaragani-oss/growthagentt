import { useState } from 'react';
import { useAuth } from '../lib/auth';
import { generateQuiz, generateFun, generateTest, generateNews } from '../lib/ai';
import { recordActivity, setTopicUninterested } from '../lib/activity';
import type {
  QuizContent, FunContent, TestContent, NewsContent, AIContent,
} from '../lib/types';
import { AILabel, ErrorBanner } from '../components/ui';
import {
  Brain, Lightbulb, Newspaper, ListChecks, Check, X, ThumbsUp, ThumbsDown,
  ArrowRight, RefreshCw, Home, Sparkles,
} from 'lucide-react';

type Phase = 'redirect' | 'topic' | 'loading' | 'answer' | 'feedback' | 'interest' | 'fun' | 'news' | 'test';

export function ChallengeScreen({ onExit }: { onExit: () => void }) {
  const { profile, refreshProfile } = useAuth();
  const [phase, setPhase] = useState<Phase>('redirect');
  const [topic, setTopic] = useState<string | null>(null);
  const [content, setContent] = useState<AIContent | null>(null);
  const [live, setLive] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testQs, setTestQs] = useState<TestContent | null>(null);
  const [testIdx, setTestIdx] = useState(0);
  const [testPicks, setTestPicks] = useState<number[]>([]);
  const [testRevealed, setTestRevealed] = useState(false);

  const topics = profile?.interested_topics ?? [];

  const loadContent = async (t: string, kind: 'quiz' | 'fun' | 'test' | 'news') => {
    setPhase('loading');
    setError(null);
    setContent(null);
    setPicked(null);
    setRevealed(false);
    setTestQs(null);
    setTestIdx(0);
    setTestPicks([]);
    setTestRevealed(false);
    try {
      if (kind === 'quiz') {
        const r = await generateQuiz(t);
        setContent(r.data); setLive(r.live); setPhase('answer');
      } else if (kind === 'fun') {
        const r = await generateFun(t);
        setContent(r.data); setLive(r.live); setPhase('fun');
      } else if (kind === 'news') {
        const r = await generateNews(t);
        setContent(r.data); setLive(r.live); setPhase('news');
      } else if (kind === 'test') {
        const r = await generateTest(t);
        setTestQs(r.data); setLive(r.live); setPhase('test');
      }
    } catch (e) {
      setError((e as Error).message);
      setPhase('answer');
    }
  };

  const submitQuiz = (idx: number) => {
    setPicked(idx);
    setRevealed(true);
    const q = content as QuizContent;
    const correct = idx === q.correctIndex;
    recordActivity({
      userId: profile!.user_id, topic: topic!, kind: 'quiz', correct, interested: null,
    });
    setPhase('feedback');
  };

  const markInterest = async (interested: boolean) => {
    if (!profile || !topic) return;
    await recordActivity({
      userId: profile.user_id, topic, kind: 'quiz', correct: null, interested,
    });
    if (!interested) {
      await setTopicUninterested(profile.user_id, topic);
      await refreshProfile();
    }
    setPhase('interest');
  };

  const submitTestAnswer = (idx: number) => {
    if (!testQs) return;
    setTestPicks((p) => [...p, idx]);
    setTestRevealed(true);
  };

  const nextTestQuestion = () => {
    if (!testQs) return;
    const q = testQs.questions[testIdx];
    const correct = testPicks[testIdx] === q.correctIndex;
    recordActivity({
      userId: profile!.user_id, topic: topic!, kind: 'test', correct, interested: null,
    });
    if (testIdx + 1 < testQs.questions.length) {
      setTestIdx(testIdx + 1);
      setTestRevealed(false);
    } else {
      setPhase('interest');
    }
  };

  const readNews = () => {
    if (topic && profile) {
      recordActivity({ userId: profile.user_id, topic, kind: 'news', correct: null, interested: null });
    }
    setPhase('interest');
  };

  const doFun = () => {
    if (topic && profile) {
      recordActivity({ userId: profile.user_id, topic, kind: 'fun', correct: null, interested: null });
    }
    setPhase('interest');
  };

  if (phase === 'redirect') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-forest-deep to-forest text-paper flex flex-col items-center justify-center px-6 py-12 text-center animate-fade-in">
        <div className="w-20 h-20 rounded-2xl bg-amber/15 border border-amber/30 flex items-center justify-center mb-6">
          <Sparkles className="w-10 h-10 text-amber animate-pulse-soft" />
        </div>
        <h1 className="font-display text-3xl font-semibold mb-3">Time's up — let's grow instead</h1>
        <p className="text-sage-light max-w-sm mb-10">
          You hit your shared limit. Before you reopen those apps, take one small step toward a skill you care about.
        </p>
        <button onClick={() => setPhase('topic')} className="btn-primary text-base">
          Pick a topic <ArrowRight className="w-5 h-5" />
        </button>
        <button onClick={onExit} className="mt-4 text-sage-light/70 text-sm hover:text-paper transition">
          Not now — back to Home
        </button>
      </div>
    );
  }

  if (phase === 'topic') {
    if (topics.length === 0) {
      return (
        <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6 py-12 text-center animate-fade-in">
          <p className="text-sage mb-6">You don't have any interested topics yet. Add some from your Profile to start challenges.</p>
          <button onClick={onExit} className="btn-primary">Back to Home</button>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto animate-fade-in-up">
        <h1 className="font-display text-2xl font-semibold text-forest-deep mb-1">Choose a topic</h1>
        <p className="text-sage text-sm mb-6">We'll generate a fresh challenge just for you.</p>
        <div className="space-y-2.5">
          {topics.map((t) => (
            <button
              key={t}
              onClick={() => { setTopic(t); loadContent(t, 'quiz'); }}
              className="w-full flex items-center justify-between rounded-2xl border border-sage/25 bg-white p-4 hover:bg-sage-light/40 transition-all active:scale-[0.98] text-left"
            >
              <span className="font-medium text-forest-deep">{t}</span>
              <ArrowRight className="w-5 h-5 text-sage" />
            </button>
          ))}
        </div>
        <button onClick={onExit} className="mt-6 text-sage text-sm hover:text-forest transition flex items-center gap-1.5">
          <Home className="w-4 h-4" /> Back to Home
        </button>
      </div>
    );
  }

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto">
        <div className="flex items-center gap-2 text-sage mb-6">
          <Sparkles className="w-4 h-4 text-amber animate-pulse-soft" />
          <span className="text-sm">Generating your {topic} challenge…</span>
        </div>
        <div className="card p-6 space-y-3">
          <div className="skeleton h-5 w-3/4" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-12 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
          <div className="skeleton h-12 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto flex flex-col justify-center">
        <ErrorBanner message={`Couldn't generate content right now: ${error}`} onRetry={() => topic && loadContent(topic, 'quiz')} />
        <button onClick={onExit} className="btn-ghost mt-4 self-start">Back to Home</button>
      </div>
    );
  }

  if (phase === 'answer' && content && (content as QuizContent).type === 'quiz') {
    const q = content as QuizContent;
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto animate-fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <span className="chip border-sage/25 bg-white text-forest"><Brain className="w-4 h-4" /> {topic}</span>
          <AILabel live={live} />
        </div>
        <h2 className="font-display text-xl font-semibold text-forest-deep mb-5">{q.question}</h2>
        <div className="space-y-2.5">
          {q.options.map((opt, i) => {
            const isCorrect = i === q.correctIndex;
            const isPicked = i === picked;
            let cls = 'border-sage/25 bg-white hover:bg-sage-light/40';
            if (revealed) {
              if (isCorrect) cls = 'border-good bg-good/10 text-good';
              else if (isPicked) cls = 'border-bad bg-bad/10 text-bad';
              else cls = 'border-sage/15 bg-white opacity-60';
            }
            return (
              <button
                key={i}
                disabled={revealed}
                onClick={() => submitQuiz(i)}
                className={`w-full flex items-center justify-between rounded-xl border p-4 text-left transition-all active:scale-[0.98] ${cls}`}
              >
                <span className="font-medium">{opt}</span>
                {revealed && isCorrect && <Check className="w-5 h-5 text-good" />}
                {revealed && isPicked && !isCorrect && <X className="w-5 h-5 text-bad" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (phase === 'feedback') {
    const q = content as QuizContent;
    const correct = picked === q.correctIndex;
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto flex flex-col animate-fade-in">
        <div className={`rounded-2xl p-6 mb-6 ${correct ? 'bg-good/10 border border-good/30' : 'bg-bad/10 border border-bad/30'}`}>
          <div className="flex items-center gap-2 mb-2">
            {correct ? <Check className="w-6 h-6 text-good" /> : <X className="w-6 h-6 text-bad" />}
            <span className={`font-display text-xl font-semibold ${correct ? 'text-good' : 'text-bad'}`}>
              {correct ? 'Correct!' : 'Not quite'}
            </span>
          </div>
          {!correct && (
            <p className="text-sm text-ink">
              The right answer was: <span className="font-medium">{q.options[q.correctIndex]}</span>
            </p>
          )}
        </div>
        <p className="text-forest-deep font-medium mb-1">Was this topic interesting to you?</p>
        <p className="text-sage text-sm mb-5">This shapes what we offer you next — no judgment.</p>
        <div className="flex gap-3">
          <button onClick={() => markInterest(true)} className="btn-primary flex-1">
            <ThumbsUp className="w-5 h-5" /> Yes, keep it
          </button>
          <button onClick={() => markInterest(false)} className="btn-ghost flex-1 border-bad/30 text-bad hover:bg-bad/10">
            <ThumbsDown className="w-5 h-5" /> Not for me
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'test' && testQs) {
    const q = testQs.questions[testIdx];
    const pickedNow = testRevealed ? testPicks[testIdx] : null;
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto animate-fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <span className="chip border-sage/25 bg-white text-forest"><ListChecks className="w-4 h-4" /> {topic}</span>
          <span className="text-xs text-sage">Question {testIdx + 1} of {testQs.questions.length}</span>
        </div>
        <AILabel live={live} />
        <h2 className="font-display text-xl font-semibold text-forest-deep mb-5 mt-3">{q.question}</h2>
        <div className="space-y-2.5">
          {q.options.map((opt, i) => {
            const isCorrect = i === q.correctIndex;
            const isPicked = i === pickedNow;
            let cls = 'border-sage/25 bg-white hover:bg-sage-light/40';
            if (testRevealed) {
              if (isCorrect) cls = 'border-good bg-good/10 text-good';
              else if (isPicked) cls = 'border-bad bg-bad/10 text-bad';
              else cls = 'border-sage/15 bg-white opacity-60';
            }
            return (
              <button
                key={i}
                disabled={testRevealed}
                onClick={() => submitTestAnswer(i)}
                className={`w-full flex items-center justify-between rounded-xl border p-4 text-left transition-all ${cls}`}
              >
                <span className="font-medium">{opt}</span>
                {testRevealed && isCorrect && <Check className="w-5 h-5 text-good" />}
                {testRevealed && isPicked && !isCorrect && <X className="w-5 h-5 text-bad" />}
              </button>
            );
          })}
        </div>
        {testRevealed && (
          <button onClick={nextTestQuestion} className="btn-primary mt-6 w-full">
            {testIdx + 1 < testQs.questions.length ? 'Next question' : 'Finish'}
          </button>
        )}
      </div>
    );
  }

  if (phase === 'fun' && content && (content as FunContent).type === 'fun') {
    const f = content as FunContent;
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto animate-fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <span className="chip border-sage/25 bg-white text-forest"><Lightbulb className="w-4 h-4" /> {topic}</span>
          <AILabel live={live} />
        </div>
        <h2 className="font-display text-2xl font-semibold text-forest-deep mb-2">{f.title}</h2>
        <p className="text-ink mb-4">{f.prompt}</p>
        <div className="rounded-2xl bg-sage-light/40 border border-sage/20 p-4 mb-6">
          <p className="text-sm text-forest-deep"><span className="font-medium">Reflect:</span> {f.reflection}</p>
        </div>
        <button onClick={doFun} className="btn-primary w-full">Done — mark complete</button>
      </div>
    );
  }

  if (phase === 'news' && content && (content as NewsContent).type === 'news') {
    const n = content as NewsContent;
    return (
      <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto animate-fade-in-up">
        <div className="flex items-center justify-between mb-6">
          <span className="chip border-sage/25 bg-white text-forest"><Newspaper className="w-4 h-4" /> {topic}</span>
          <AILabel live={live} />
        </div>
        <h2 className="font-display text-2xl font-semibold text-forest-deep mb-2">{n.headline}</h2>
        <p className="text-ink mb-4">{n.summary}</p>
        <div className="rounded-2xl bg-amber/10 border border-amber/30 p-4 mb-6">
          <p className="text-sm text-forest-deep"><span className="font-medium">Takeaway:</span> {n.takeaway}</p>
        </div>
        <button onClick={readNews} className="btn-primary w-full">Got it</button>
      </div>
    );
  }

  // interest / next-actions phase
  return (
    <div className="min-h-screen bg-paper px-6 py-10 max-w-md mx-auto flex flex-col animate-fade-in-up">
      <div className="rounded-2xl bg-good/10 border border-good/30 p-5 mb-6 flex items-center gap-3">
        <Check className="w-6 h-6 text-good" />
        <p className="text-forest-deep font-medium">Logged. Your progress is tracking.</p>
      </div>
      <h2 className="font-display text-xl font-semibold text-forest-deep mb-4">What next?</h2>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <ActionCard icon={<Brain className="w-5 h-5" />} label="Another quiz" onClick={() => topic && loadContent(topic, 'quiz')} />
        <ActionCard icon={<ListChecks className="w-5 h-5" />} label="Mini test" onClick={() => topic && loadContent(topic, 'test')} />
        <ActionCard icon={<Lightbulb className="w-5 h-5" />} label="Fun challenge" onClick={() => topic && loadContent(topic, 'fun')} />
        <ActionCard icon={<Newspaper className="w-5 h-5" />} label="Read news" onClick={() => topic && loadContent(topic, 'news')} />
      </div>
      <div className="space-y-2">
        <button onClick={() => setPhase('topic')} className="btn-ghost w-full">
          <RefreshCw className="w-4 h-4" /> Switch topic
        </button>
        <button onClick={onExit} className="btn-ghost w-full">
          <Home className="w-4 h-4" /> Back to Home
        </button>
      </div>
    </div>
  );
}

function ActionCard({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2 rounded-2xl border border-sage/25 bg-white p-5 hover:bg-sage-light/40 transition-all active:scale-[0.97]">
      <span className="w-10 h-10 rounded-xl bg-sage-light text-forest flex items-center justify-center">{icon}</span>
      <span className="text-sm font-medium text-forest-deep">{label}</span>
    </button>
  );
}
