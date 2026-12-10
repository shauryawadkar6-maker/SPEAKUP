import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Flame, Loader2, Pause, Play, RotateCcw } from 'lucide-react';
import { DAILY_CHALLENGES, type DailyChallengeItem } from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import {
  computeBadges,
  getTodayIsoDate,
  parseDurationLabelSeconds,
} from '../utils/communicationLogic';
import type {
  ChallengeCompletionRecord,
  PracticeSessionRecord,
  UserProfile,
} from '../types/app';

interface ChallengesViewProps {
  user: UserProfile;
  challenges: ChallengeCompletionRecord[];
  sessions: PracticeSessionRecord[];
  vocabCount: number;
  isAuthenticated: boolean;
  onChallengeCompleted: (
    completion: ChallengeCompletionRecord,
    updatedUser: UserProfile,
  ) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  user,
  challenges,
  sessions,
  vocabCount,
  isAuthenticated,
  onChallengeCompleted,
}) => {
  const [filter, setFilter] = useState<'All' | 'Foundation' | 'Intermediate' | 'Advanced'>('All');
  const [selected, setSelected] = useState<DailyChallengeItem>(DAILY_CHALLENGES[0]);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [reflection, setReflection] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targetSeconds = parseDurationLabelSeconds(selected.durationLabel);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(targetSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setRemainingSeconds(parseDurationLabelSeconds(selected.durationLabel));
    setTimerRunning(false);
  }, [selected]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const today = getTodayIsoDate();
  const completedIds = new Set(challenges.map((c) => c.challengeId));
  const completedTodayCount = challenges.filter((c) => c.completedDate === today).length;
  const weeklyGoalTarget = 5;
  const weeklyProgressPct = Math.min(
    100,
    Math.round((challenges.length / weeklyGoalTarget) * 100),
  );

  const filtered =
    filter === 'All'
      ? DAILY_CHALLENGES
      : DAILY_CHALLENGES.filter((c) => c.difficulty === filter);

  const badges = computeBadges({
    xp: user.xp,
    streakDays: user.streakDays,
    completedChallenges: challenges.length,
    speechSessions: sessions.filter(
      (s) => s.moduleType === 'public_speaking' || s.moduleType === 'coach',
    ).length,
    debateSessions: sessions.filter((s) => s.moduleType === 'debate').length,
    simulatorSessions: sessions.filter((s) => s.moduleType === 'simulator').length,
    vocabMastered: vocabCount,
  });

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (reflection.trim().length < 8) {
      setError('Add a short reflection (8+ characters) about how the drill felt before logging XP.');
      return;
    }

    setSubmitting(true);
    try {
      if (isAuthenticated) {
        const res = await authFetch('/api/challenges/complete', {
          method: 'POST',
          body: JSON.stringify({
            challengeId: selected.id,
            title: selected.title,
            difficulty: selected.difficulty,
            xpEarned: selected.xp,
            reflection: reflection.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not save challenge.');
        onChallengeCompleted(data.completion, data.user);
      } else {
        onChallengeCompleted(
          {
            id: Date.now(),
            challengeId: selected.id,
            title: selected.title,
            difficulty: selected.difficulty,
            xpEarned: selected.xp,
            reflection: reflection.trim(),
            completedDate: today,
            createdAt: new Date().toISOString(),
          },
          {
            ...user,
            xp: user.xp + selected.xp,
            streakDays: Math.max(1, user.streakDays),
          },
        );
      }
      setReflection('');
      setCheckedSteps({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record challenge.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Summary Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            Daily Confidence Challenges
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Build daily momentum with focused speaking drills, XP milestones, and weekly goals.
          </p>
        </div>

        <div className="flex items-center gap-5 bg-[var(--bg-surface)] border border-[var(--border-surface)] rounded-xl px-4 py-2.5 text-sm">
          <div className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
            <Flame className="w-4 h-4 text-amber-500" />
            <span>{user.streakDays}d streak</span>
          </div>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <div className="font-mono font-semibold text-[var(--accent-text)] tabular-nums">
            {user.xp} XP
          </div>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <div className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {completedTodayCount} today
          </div>
        </div>
      </div>

      {/* Weekly Goal Progress */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-5 space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-slate-900 dark:text-white">
            Weekly Challenge Goal
          </span>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {Math.min(challenges.length, weeklyGoalTarget)}/{weeklyGoalTarget} completed
          </span>
        </div>
        <div className="h-2 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--accent-bg)] rounded-full transition-all"
            style={{ width: `${weeklyProgressPct}%` }}
          />
        </div>
      </div>

      {/* Challenge Selector + Active Runner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-1 p-1 bg-[var(--bg-subtle)] border border-[var(--border-surface)] rounded-lg w-fit">
            {(['All', 'Foundation', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === lvl
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filtered.map((item) => {
              const isDone = completedIds.has(item.id);
              const isActive = selected.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelected(item);
                    setCheckedSteps({});
                    setError(null);
                  }}
                  className={`w-full text-left p-4 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-transparent shadow-[var(--accent-glow)]'
                      : 'bg-[var(--bg-surface)] text-slate-900 dark:text-white border-[var(--border-surface)] hover:border-[var(--accent-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs ${
                        isActive ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.category} · {item.difficulty} · {item.durationLabel}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isActive ? 'opacity-95' : 'text-[var(--accent-text)]'
                      }`}
                    >
                      +{item.xp} XP
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{item.title}</span>
                    {isDone && (
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'opacity-95' : 'text-emerald-500'
                        }`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6">
          <form onSubmit={handleComplete} className="space-y-5">
            <div>
              <p className="text-xs text-[var(--accent-text)] font-medium">
                {selected.difficulty} · {selected.durationLabel} · +{selected.xp} XP
              </p>
              <h2 className="text-xl font-bold text-slate-950 dark:text-white font-display mt-1">
                {selected.title}
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-2 leading-relaxed">
                {selected.prompt}
              </p>
            </div>

            {/* Live Timed Challenge Runner */}
            <div className="pt-3 border-t border-[var(--border-surface)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Live Drill Timer
                  </p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                    {String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:
                    {String(remainingSeconds % 60).padStart(2, '0')}
                    {remainingSeconds === 0 && (
                      <span className="ml-2 text-xs font-sans font-semibold text-emerald-500">
                        Time complete
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (remainingSeconds === 0) {
                        setRemainingSeconds(targetSeconds);
                      }
                      setTimerRunning((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {timerRunning ? 'Pause' : remainingSeconds === 0 ? 'Restart' : 'Start Timer'}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Reset challenge timer"
                    onClick={() => {
                      setTimerRunning(false);
                      setRemainingSeconds(targetSeconds);
                    }}
                    className="p-1.5 rounded-lg bg-[var(--bg-subtle)] text-slate-700 dark:text-slate-200 border border-[var(--border-surface)] hover:border-[var(--accent-text)] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-bg)] transition-all"
                  style={{
                    width: `${Math.round(((targetSeconds - remainingSeconds) / Math.max(1, targetSeconds)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[var(--border-surface)]">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Delivery Checklist
              </p>
              {selected.checklist.map((step, idx) => (
                <label
                  key={idx}
                  className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checkedSteps[idx])}
                    onChange={(e) =>
                      setCheckedSteps((prev) => ({ ...prev, [idx]: e.target.checked }))
                    }
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-600 dark:text-cyan-400 focus:ring-cyan-400"
                  />
                  <span>{step}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-2">
              <label
                htmlFor="challenge-reflection"
                className="block text-sm font-semibold text-slate-900 dark:text-white"
              >
                Self-Reflection Note
              </label>
              <textarea
                id="challenge-reflection"
                rows={3}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="What worked well during this drill, and what would you tighten next time?"
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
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

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {submitting ? 'Logging Progress...' : `Complete Challenge (+${selected.xp} XP)`}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Achievement Badges */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
            Achievement Badges
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {badges.filter((b) => b.unlocked).length}/{badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-4 rounded-xl border ${
                b.unlocked
                  ? 'bg-slate-950 dark:bg-cyan-950/50 text-white border-slate-900 dark:border-cyan-400/50'
                  : 'bg-[var(--bg-subtle)] text-slate-800 dark:text-slate-200 border-[var(--border-surface)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award
                    className={`w-4 h-4 ${
                      b.unlocked ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-semibold">{b.name}</span>
                </div>
                <span className="font-mono text-xs tabular-nums">{b.progressPercent}%</span>
              </div>
              <p
                className={`text-xs mt-1.5 ${
                  b.unlocked ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {b.criteria}
              </p>
              <div className="mt-3 h-1.5 bg-slate-200/20 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    b.unlocked ? 'bg-cyan-400' : 'bg-[var(--accent-bg)]'
                  }`}
                  style={{ width: `${b.progressPercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
