import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, Loader2, LogOut } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { computeAdaptiveRoadmap } from '../utils/communicationLogic';
import { ThemeSwitcher } from './ThemeSwitcher';
import type { AssessmentRecord, NavSection, ThemeMode, UserProfile } from '../types/app';

interface RoadmapViewProps {
  assessment: AssessmentRecord | null;
  isAuthenticated: boolean;
  onRoadmapUpdated: (updated: AssessmentRecord) => void;
  onNavigate: (section: NavSection) => void;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  assessment,
  isAuthenticated,
  onRoadmapUpdated,
  onNavigate,
}) => {
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const steps =
    assessment?.roadmap ??
    computeAdaptiveRoadmap({
      speakingConfidence: 55,
      vocabulary: 60,
      sentenceFormation: 58,
      conversationSkills: 62,
      publicSpeaking: 48,
      opinionExpression: 64,
    });

  const completedCount = steps.filter((s) => s.completed).length;

  const handleToggle = async (stepId: string, nextCompleted: boolean) => {
    if (!assessment) {
      onNavigate('assessment');
      return;
    }
    setTogglingId(stepId);
    try {
      if (isAuthenticated) {
        const res = await authFetch('/api/roadmap/toggle', {
          method: 'POST',
          body: JSON.stringify({ stepId, completed: nextCompleted }),
        });
        const data = await res.json();
        if (res.ok && data.assessment) {
          onRoadmapUpdated(data.assessment);
          return;
        }
      }
      onRoadmapUpdated({
        ...assessment,
        roadmap: assessment.roadmap.map((s) =>
          s.id === stepId ? { ...s, completed: nextCompleted } : s,
        ),
      });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            Personalised Learning Roadmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Ordered dynamically from your highest-leverage growth areas to your strongest skills.
          </p>
        </div>
        <div className="font-mono text-sm font-semibold text-[var(--accent-text)] tabular-nums">
          {completedCount}/{steps.length} milestones completed
        </div>
      </div>

      {!assessment && (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Showing a starter path. Complete your Initial Communication Assessment to calibrate
            difficulty levels to your actual scores.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('assessment')}
            className="px-4 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] rounded-lg whitespace-nowrap shrink-0"
          >
            Take Assessment
          </button>
        </div>
      )}

      <div className="space-y-4">
        {steps.map((step, idx) => (
          <div
            key={step.id}
            className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4">
              <button
                type="button"
                disabled={togglingId === step.id}
                onClick={() => handleToggle(step.id, !step.completed)}
                aria-label={
                  step.completed
                    ? `Mark ${step.title} incomplete`
                    : `Mark ${step.title} complete`
                }
                className="mt-0.5 text-[var(--accent-text)] shrink-0"
              >
                {step.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400" />
                )}
              </button>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Step 0{idx + 1} · {step.focusArea} · {step.difficulty} · {step.estimatedMinutes}{' '}
                  min
                </p>
                <h2
                  className={`text-base font-semibold font-display ${
                    step.completed
                      ? 'text-slate-400 line-through'
                      : 'text-slate-950 dark:text-white'
                  }`}
                >
                  {step.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {step.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(step.module)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
            >
              <span>Practise Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ProfileViewProps {
  user: UserProfile;
  isAuthenticated: boolean;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onProfileSaved: (updated: UserProfile) => void;
  onSignOut: () => Promise<void>;
  onSignIn: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  isAuthenticated,
  theme,
  onThemeChange,
  onProfileSaved,
  onSignOut,
  onSignIn,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [focusGoal, setFocusGoal] = useState(user.focusGoal);
  const [experienceLevel, setExperienceLevel] = useState(user.experienceLevel);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(user.dailyGoalMinutes);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (displayName.trim().length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      if (isAuthenticated) {
        const res = await authFetch('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            displayName: displayName.trim(),
            focusGoal,
            experienceLevel,
            dailyGoalMinutes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to save profile.');
        onProfileSaved(data.user);
      } else {
        onProfileSaved({
          ...user,
          displayName: displayName.trim(),
          focusGoal,
          experienceLevel,
          dailyGoalMinutes,
        });
      }
      setMessage('Profile settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
          Profile & Account Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Personalize your theme appearance, coaching focus, and daily practice goal.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-5"
      >
        <div className="pb-4 border-b border-[var(--border-surface)] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-white">{user.email}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAuthenticated ? 'Google Account Connected' : 'Local Preview Session'}
            </p>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-[var(--border-surface)] hover:bg-[var(--bg-subtle)] rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] rounded-lg"
            >
              Sign in with Google
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b border-[var(--border-surface)]">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Theme Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch anytime between Neon Dark, Midnight Dark, or Crisp Light
            </p>
          </div>
          <ThemeSwitcher theme={theme} onChange={onThemeChange} />
        </div>

        <div>
          <label
            htmlFor="profile-name"
            className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5"
          >
            Display Name
          </label>
          <input
            id="profile-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="profile-goal"
              className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5"
            >
              Primary Focus
            </label>
            <select
              id="profile-goal"
              value={focusGoal}
              onChange={(e) => setFocusGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="All-Round Mastery">All-Round Mastery</option>
              <option value="Public Speaking & Presentations">Public Speaking & Presentations</option>
              <option value="Workplace & Interview Fluency">Workplace & Interview Fluency</option>
              <option value="Social Confidence & Small Talk">Social Confidence & Small Talk</option>
              <option value="Persuasive Debate & Opinions">Persuasive Debate & Opinions</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="profile-level"
              className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5"
            >
              Experience Level
            </label>
            <select
              id="profile-level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="Foundation">Foundation</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-minutes"
            className="block text-sm font-medium text-slate-900 dark:text-white mb-1.5"
          >
            Daily Practice Goal (minutes)
          </label>
          <input
            id="profile-minutes"
            type="number"
            min={5}
            max={120}
            value={dailyGoalMinutes}
            onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
            className="w-32 px-3.5 py-2.5 text-sm font-mono tabular-nums bg-[var(--bg-subtle)] text-slate-900 dark:text-white border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 rounded-lg"
          >
            {error}
          </p>
        )}
        {message && (
          <p className="text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 rounded-lg">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors disabled:opacity-60"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>
    </div>
  );
};
