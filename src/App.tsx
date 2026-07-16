import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { AuthScreen } from './screens/AuthScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ChallengeScreen } from './screens/ChallengeScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { NewsScreen } from './screens/NewsScreen';
import type { FocusSession } from './lib/types';
import { Home, BarChart3, User, Newspaper, Sprout } from 'lucide-react';

type Tab = 'home' | 'progress' | 'profile' | 'news';

function Shell() {
  const { session, loading, needsOnboarding } = useAuth();
  const [tab, setTab] = useState<Tab>('home');
  const [challenge, setChallenge] = useState<FocusSession | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-forest flex items-center justify-center animate-pulse-soft">
            <Sprout className="w-6 h-6 text-amber" />
          </div>
          <p className="text-sage text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  if (!session) return <AuthScreen />;
  if (needsOnboarding) return <OnboardingScreen />;

  if (challenge) {
    return <ChallengeScreen onExit={() => setChallenge(null)} />;
  }

  return (
    <div className="min-h-screen bg-paper max-w-md mx-auto">
      <div className="min-h-screen pb-20">
        {tab === 'home' && <HomeScreen onTimerEnd={(s) => setChallenge(s)} />}
        {tab === 'progress' && <ProgressScreen />}
        {tab === 'profile' && <ProfileScreen />}
        {tab === 'news' && <NewsScreen />}
      </div>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-paper/90 backdrop-blur-md border-t border-sage/15 px-2 py-2 flex items-center justify-around z-50">
        <NavBtn icon={<Home className="w-5 h-5" />} label="Home" active={tab === 'home'} onClick={() => setTab('home')} />
        <NavBtn icon={<BarChart3 className="w-5 h-5" />} label="Progress" active={tab === 'progress'} onClick={() => setTab('progress')} />
        <NavBtn icon={<Newspaper className="w-5 h-5" />} label="News" active={tab === 'news'} onClick={() => setTab('news')} />
        <NavBtn icon={<User className="w-5 h-5" />} label="Profile" active={tab === 'profile'} onClick={() => setTab('profile')} />
      </nav>
    </div>
  );
}

function NavBtn({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl transition-all ${
        active ? 'text-forest' : 'text-sage hover:text-forest'
      }`}
    >
      <span className={`transition-transform ${active ? 'scale-110' : ''}`}>{icon}</span>
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
