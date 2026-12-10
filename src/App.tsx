import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  ClipboardCheck,
  MessageSquareText,
  Mic,
  Users,
  Trophy,
  BookOpen,
  Scale,
  Compass,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import { LandingScreen } from './components/LandingScreen';
import { DashboardView } from './components/DashboardView';
import { AssessmentView } from './components/AssessmentView';
import { CoachView } from './components/CoachView';
import { PublicSpeakingView } from './components/PublicSpeakingView';
import { SimulatorView } from './components/SimulatorView';
import { ChallengesView } from './components/ChallengesView';
import { VocabularyView } from './components/VocabularyView';
import { DebateView } from './components/DebateView';
import { ProfileView, RoadmapView } from './components/RoadmapAndProfileViews';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import type { NavSection, ThemeMode, WorkspaceSnapshot } from './types/app';

const THEME_STORAGE_KEY = 'speakup-theme';

const PREVIEW_WORKSPACE: WorkspaceSnapshot = {
  user: {
    id: 0,
    uid: 'preview-user',
    email: 'preview@speakup.local',
    displayName: 'Alex Morgan',
    avatarUrl: null,
    focusGoal: 'All-Round Mastery',
    experienceLevel: 'Intermediate',
    dailyGoalMinutes: 15,
    xp: 120,
    streakDays: 2,
    lastPracticeDate: null,
    assessmentCompleted: false,
  },
  assessment: null,
  sessions: [],
  challenges: [],
  vocabulary: [],
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Progress Dashboard', icon: LayoutDashboard },
  { id: 'assessment', label: 'Skill Assessment', icon: ClipboardCheck },
  { id: 'coach', label: 'AI Coach', icon: MessageSquareText },
  { id: 'public_speaking', label: 'Public Speaking', icon: Mic },
  { id: 'simulator', label: 'Conversation Sim', icon: Users },
  { id: 'challenges', label: 'Daily Challenges', icon: Trophy },
  { id: 'vocabulary', label: 'Vocabulary Lab', icon: BookOpen },
  { id: 'debate', label: 'Debate Partner', icon: Scale },
  { id: 'roadmap', label: 'Learning Roadmap', icon: Compass },
  { id: 'profile', label: 'Profile & Settings', icon: Settings },
];

function applyThemeToDocument(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'neon') {
    root.classList.add('dark', 'theme-neon');
  } else if (theme === 'dark') {
    root.classList.add('dark');
    root.classList.remove('theme-neon');
  } else {
    root.classList.remove('dark', 'theme-neon');
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'neon' || saved === 'dark' || saved === 'light') {
        return saved;
      }
    }
    return 'neon';
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('autostart') === '1';
    }
    return false;
  });

  const [aiConfigured, setAiConfigured] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot>(PREVIEW_WORKSPACE);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures in restricted browsers
    }
  }, [theme]);

  const loadWorkspace = useCallback(async () => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const res = await authFetch('/api/workspace');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load workspace.');
      }
      setWorkspace(data);
      if (data.user && !data.user.assessmentCompleted) {
        setActiveSection('assessment');
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setAiConfigured(Boolean(d.aiConfigured)))
      .catch(() => setAiConfigured(false));

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setPreviewMode(false);
        loadWorkspace();
      }
    });

    return () => unsubscribe();
  }, [loadWorkspace]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in could not be completed.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setPreviewMode(false);
    setWorkspace(PREVIEW_WORKSPACE);
    setActiveSection('dashboard');
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">Loading SpeakUp...</p>
      </div>
    );
  }

  const isAuthenticated = Boolean(firebaseUser);
  if (!isAuthenticated && !previewMode) {
    return (
      <LandingScreen
        onGoogleSignIn={handleGoogleSignIn}
        onEnterPreview={(targetSection) => {
          setPreviewMode(true);
          setActiveSection(targetSection || 'dashboard');
        }}
        authLoading={authLoading}
        authError={authError}
        theme={theme}
        onThemeChange={setTheme}
      />
    );
  }

  const currentNavLabel =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[var(--bg-sidebar)] text-slate-100 border-r border-[var(--border-surface)]">
        <div className="px-6 py-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="text-xl font-bold tracking-tight text-white font-display whitespace-nowrap"
          >
            SpeakUp
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
          <p className="font-semibold text-slate-200 truncate">{workspace.user.displayName}</p>
          <p className="font-mono tabular-nums">
            {workspace.user.xp} XP · {workspace.user.streakDays}d streak
          </p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[var(--bg-sidebar)] text-white h-full flex flex-col z-10 border-r border-[var(--border-surface)]">
            <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
              <span className="text-lg font-bold font-display">SpeakUp</span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-[var(--bg-surface)] border-b border-[var(--border-surface)] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">SpeakUp</span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-950 dark:text-white truncate">
                {currentNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:block">
              <ThemeSwitcher theme={theme} onChange={setTheme} />
            </div>
            <div className="sm:hidden">
              <ThemeSwitcher theme={theme} onChange={setTheme} compact />
            </div>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => handleNavigate('profile')}
                className="text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white px-3 py-1.5 bg-[var(--bg-subtle)] border border-[var(--border-surface)] rounded-lg whitespace-nowrap shrink-0"
              >
                {workspace.user.displayName} · {workspace.user.xp} XP
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {authLoading ? 'Connecting...' : 'Sign in with Google'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-8 max-w-7xl w-full mx-auto">
          {workspaceError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-4"
            >
              <span>{workspaceError}</span>
              <button
                type="button"
                onClick={loadWorkspace}
                className="px-3 py-1.5 text-xs font-semibold bg-rose-700 text-white rounded-lg shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'dashboard' && (
                <DashboardView
                  workspace={workspace}
                  loading={workspaceLoading}
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'assessment' && (
                <AssessmentView
                  existingAssessment={workspace.assessment}
                  user={workspace.user}
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onAssessmentSaved={(assessment, user) =>
                    setWorkspace((prev) => ({ ...prev, assessment, user }))
                  }
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'coach' && (
                <CoachView
                  user={workspace.user}
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onSignIn={handleGoogleSignIn}
                  onSessionSaved={(session, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      sessions: [session, ...prev.sessions],
                    }))
                  }
                />
              )}

              {activeSection === 'public_speaking' && (
                <PublicSpeakingView
                  sessions={workspace.sessions}
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onSignIn={handleGoogleSignIn}
                  onSessionSaved={(session, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      sessions: [session, ...prev.sessions],
                    }))
                  }
                />
              )}

              {activeSection === 'simulator' && (
                <SimulatorView
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onSignIn={handleGoogleSignIn}
                  onSessionSaved={(session, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      sessions: [session, ...prev.sessions],
                    }))
                  }
                />
              )}

              {activeSection === 'challenges' && (
                <ChallengesView
                  user={workspace.user}
                  challenges={workspace.challenges}
                  sessions={workspace.sessions}
                  vocabCount={workspace.vocabulary.length}
                  isAuthenticated={isAuthenticated}
                  onChallengeCompleted={(completion, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      challenges: [completion, ...prev.challenges],
                    }))
                  }
                />
              )}

              {activeSection === 'vocabulary' && (
                <VocabularyView
                  user={workspace.user}
                  vocabularyProgress={workspace.vocabulary}
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onVocabUpdated={(record, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      vocabulary: [
                        record,
                        ...prev.vocabulary.filter((v) => v.wordId !== record.wordId),
                      ],
                    }))
                  }
                />
              )}

              {activeSection === 'debate' && (
                <DebateView
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onSignIn={handleGoogleSignIn}
                  onSessionSaved={(session, user) =>
                    setWorkspace((prev) => ({
                      ...prev,
                      user,
                      sessions: [session, ...prev.sessions],
                    }))
                  }
                />
              )}

              {activeSection === 'roadmap' && (
                <RoadmapView
                  assessment={workspace.assessment}
                  isAuthenticated={isAuthenticated}
                  onRoadmapUpdated={(assessment) =>
                    setWorkspace((prev) => ({ ...prev, assessment }))
                  }
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'profile' && (
                <ProfileView
                  user={workspace.user}
                  isAuthenticated={isAuthenticated}
                  theme={theme}
                  onThemeChange={setTheme}
                  onProfileSaved={(user) =>
                    setWorkspace((prev) => ({ ...prev, user }))
                  }
                  onSignOut={handleSignOut}
                  onSignIn={handleGoogleSignIn}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
