import { Sparkles } from 'lucide-react';

export function AILabel({ live }: { live: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sage/80">
      <Sparkles className={`w-3 h-3 ${live ? 'text-amber animate-pulse-soft' : 'text-sage/50'}`} />
      Generated live by AI {live ? '' : '(offline sample)'}
    </span>
  );
}

export function SkeletonCard() {
  return (
    <div className="card p-5 space-y-3">
      <div className="skeleton h-4 w-2/3" />
      <div className="skeleton h-3 w-full" />
      <div className="skeleton h-3 w-5/6" />
      <div className="skeleton h-9 w-32 mt-2" />
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl bg-bad/8 border border-bad/25 p-4 flex flex-col gap-2 animate-fade-in">
      <p className="text-sm text-bad">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-sm font-medium text-bad underline self-start">
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 animate-fade-in">
      <div className="w-16 h-16 rounded-2xl bg-sage-light/60 flex items-center justify-center text-forest mb-4">
        {icon}
      </div>
      <h3 className="font-display text-xl font-semibold text-forest-deep mb-1.5">{title}</h3>
      <p className="text-sage text-sm max-w-xs">{body}</p>
    </div>
  );
}
