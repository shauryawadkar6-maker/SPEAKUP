import React from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { computeBadges, computeWeeklyReport } from '../utils/communicationLogic';
import { SkillRadarChart } from './SkillRadarChart';
import type { NavSection, WorkspaceSnapshot } from '../types/app';

interface DashboardViewProps {
  workspace: WorkspaceSnapshot;
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  workspace,
  loading,
  onNavigate,
}) => {
  const { user, assessment, sessions, challenges, vocabulary } = workspace;
  const [selectedDayIndex, setSelectedDayIndex] = React.useState<number>(6);
  const [selectedSkillIndex, setSelectedSkillIndex] = React.useState<number>(0);

  const weekly = computeWeeklyReport(
    sessions.map((s) => ({
      createdAt: s.createdAt,
      durationSeconds: s.durationSeconds,
      score: s.score,
      moduleType: s.moduleType,
    })),
    challenges.map((c) => ({
      completedDate: c.completedDate,
      xpEarned: c.xpEarned,
    })),
  );

  const totalPracticeMinutes = Math.round(
    sessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 60,
  );

  const badges = computeBadges({
    xp: user.xp,
    streakDays: user.streakDays,
    completedChallenges: challenges.length,
    speechSessions: sessions.filter(
      (s) => s.moduleType === 'public_speaking' || s.moduleType === 'coach',
    ).length,
    debateSessions: sessions.filter((s) => s.moduleType === 'debate').length,
    simulatorSessions: sessions.filter((s) => s.moduleType === 'simulator').length,
    vocabMastered: vocabulary.length,
  });

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const maxBarMinutes = Math.max(15, ...weekly.dailyPoints.map((d) => d.minutes));

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-8 w-64 bg-[var(--bg-subtle)] rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-[var(--bg-surface)] border border-[var(--border-surface)] rounded-xl p-5"
            />
          ))}
        </div>
      </div>
    );
  }

  const nextStep = assessment?.roadmap?.find((r) => !r.completed) || assessment?.roadmap?.[0];

  const radarData: Array<{ label: string; value: number; targetModule: NavSection; drillHint: string }> = assessment
    ? [
        { label: 'Confidence', value: assessment.speakingConfidence, targetModule: 'challenges', drillHint: 'Daily 30s sprint' },
        { label: 'Vocabulary', value: assessment.vocabulary, targetModule: 'vocabulary', drillHint: 'Daily expressions' },
        { label: 'Sentences', value: assessment.sentenceFormation, targetModule: 'coach', drillHint: 'Sentence framing' },
        { label: 'Conversation', value: assessment.conversationSkills, targetModule: 'simulator', drillHint: 'Life scenarios' },
        { label: 'Speaking', value: assessment.publicSpeaking, targetModule: 'public_speaking', drillHint: 'Timed podium talk' },
        { label: 'Opinions', value: assessment.opinionExpression, targetModule: 'debate', drillHint: 'AI debate round' },
      ]
    : [
        { label: 'Confidence', value: 50, targetModule: 'challenges', drillHint: 'Daily 30s sprint' },
        { label: 'Vocabulary', value: 50, targetModule: 'vocabulary', drillHint: 'Daily expressions' },
        { label: 'Sentences', value: 50, targetModule: 'coach', drillHint: 'Sentence framing' },
        { label: 'Conversation', value: 50, targetModule: 'simulator', drillHint: 'Life scenarios' },
        { label: 'Speaking', value: 50, targetModule: 'public_speaking', drillHint: 'Timed podium talk' },
        { label: 'Opinions', value: 50, targetModule: 'debate', drillHint: 'AI debate round' },
      ];

  const activeDay = weekly.dailyPoints[selectedDayIndex] || weekly.dailyPoints[weekly.dailyPoints.length - 1];
  const activeSkill = radarData[selectedSkillIndex] || radarData[0];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            Welcome back, {user.displayName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Focus: {user.focusGoal} · Daily Goal: {user.dailyGoalMinutes} min · {user.xp} XP
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(assessment ? 'coach' : 'assessment')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{assessment ? 'Start Coaching Session' : 'Take Initial Assessment'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('assessment')}
          className="text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] neon-card-accent rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Assessment Score</span>
            <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 dark:text-white font-mono tabular-nums">
            {assessment ? `${assessment.overallScore}/100` : 'Pending'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {assessment ? 'Across 6 skill dimensions' : 'Complete baseline diagnostic'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('public_speaking')}
          className="text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] neon-card-accent rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Speaking Practice</span>
            <Clock className="w-4 h-4 text-[var(--accent-text)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 dark:text-white font-mono tabular-nums">
            {totalPracticeMinutes} min
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {weekly.weeklyMinutes} min this week · {weekly.monthlyMinutes} min this month
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('challenges')}
          className="text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] neon-card-accent rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Challenges &amp; Streak</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 dark:text-white font-mono tabular-nums">
            {challenges.length} done
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user.streakDays}-day streak · {unlockedCount}/{badges.length} badges
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('vocabulary')}
          className="text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] neon-card-accent rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Vocabulary Progress</span>
            <BookOpen className="w-4 h-4 text-[var(--accent-text)]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950 dark:text-white font-mono tabular-nums">
            {vocabulary.length} terms
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {vocabulary.filter((v) => v.masteryLevel >= 3).length} high-mastery expressions
          </p>
        </button>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive Weekly Report Bar Chart */}
        <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                7-Day Practice &amp; Consistency Report
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Click any day bar to inspect daily minutes, sessions, and XP
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              Avg Score: {weekly.averageScore !== null ? `${weekly.averageScore}/100` : '—'}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 border-b border-[var(--border-surface)] pb-3">
            {weekly.dailyPoints.map((pt, idx) => {
              const isSelected = selectedDayIndex === idx;
              const heightPct =
                pt.minutes > 0
                  ? Math.max(12, Math.round((pt.minutes / maxBarMinutes) * 100))
                  : 6;
              return (
                <button
                  key={pt.date}
                  type="button"
                  onClick={() => setSelectedDayIndex(idx)}
                  aria-label={`${pt.label}: ${pt.minutes} minutes practiced`}
                  className="flex flex-col items-center gap-2 h-full justify-end group focus:outline-none"
                >
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {pt.minutes > 0 ? `${pt.minutes}m` : ''}
                  </span>
                  <div
                    className={`w-full max-w-[38px] bg-[var(--bg-subtle)] rounded-t-md h-28 flex items-end overflow-hidden border transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-text)]'
                        : 'border-transparent group-hover:border-[var(--border-surface)]'
                    }`}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        pt.minutes > 0 || isSelected
                          ? 'bg-[var(--accent-bg)] shadow-[var(--accent-glow)]'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                      style={{ height: `${heightPct}%`, opacity: pt.minutes > 0 ? 1 : isSelected ? 0.55 : 0.9 }}
                    />
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      isSelected
                        ? 'text-[var(--accent-text)] font-bold'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {pt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {activeDay && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>
                <strong className="text-slate-900 dark:text-white">{activeDay.label} ({activeDay.date})</strong>
                {' · '}
                {activeDay.minutes} min · {activeDay.sessions} sessions · {activeDay.xp} XP
              </span>
              <button
                type="button"
                onClick={() => onNavigate('challenges')}
                className="text-[var(--accent-text)] font-semibold hover:underline"
              >
                Log a quick drill
              </button>
            </div>
          )}

          {/* Recommended Next Action */}
          <div className="mt-4 pt-4 border-t border-[var(--border-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[var(--accent-text)]">
                Recommended Next Activity
              </p>
              <p className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                {nextStep
                  ? `${nextStep.title} (${nextStep.difficulty} · ${nextStep.estimatedMinutes} min)`
                  : 'Take your Initial Communication Assessment to unlock your adaptive path'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(nextStep ? nextStep.module : 'assessment')}
              className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {nextStep ? 'Launch Module' : 'Start Assessment'}
            </button>
          </div>
        </div>

        {/* Interactive 6-Dimension Radar */}
        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                Skill Radar
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assessment')}
                className="text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                {assessment ? 'View Report' : 'Assess Now'}
              </button>
            </div>
            <SkillRadarChart
              values={radarData}
              size={250}
              selectedIndex={selectedSkillIndex}
              onSelectIndex={setSelectedSkillIndex}
            />
          </div>

          <div className="mt-3 pt-3 border-t border-[var(--border-surface)] space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {radarData.map((skill, idx) => (
                <button
                  key={skill.label}
                  type="button"
                  onClick={() => setSelectedSkillIndex(idx)}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedSkillIndex === idx
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                      : 'bg-[var(--bg-subtle)] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {skill.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                <strong className="text-slate-950 dark:text-white font-mono tabular-nums">
                  {activeSkill.label}: {activeSkill.value}/100
                </strong>
                {' · '}
                {activeSkill.drillHint}
              </span>
              <button
                type="button"
                onClick={() => onNavigate(activeSkill.targetModule)}
                className="font-semibold text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0"
              >
                Practice →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Speaking & Coaching History */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
              Recent Practice & Speaking History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Saved evaluations from public speaking, AI coach, simulations, and debates
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('public_speaking')}
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline whitespace-nowrap shrink-0"
          >
            New Speech Practice
          </button>
        </div>

        {sessions.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-[var(--border-surface)] rounded-lg">
            <Award className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              No saved practice sessions yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Record a 1-minute talk, run a job interview simulation, or spar with the AI Debate
              Partner to start building your measurable improvement log.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('public_speaking')}
              className="mt-4 px-4 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors"
            >
              Record Your First Speech
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-surface)] text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4">Activity</th>
                  <th className="py-2.5 pr-4">Module</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-surface)] text-sm">
                {sessions.slice(0, 8).map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/50">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white max-w-xs truncate">
                      {s.title}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 capitalize">
                      {s.moduleType.replace('_', ' ')}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                      {Math.max(1, Math.round(s.durationSeconds / 60))} min
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-[var(--accent-text)] tabular-nums">
                      {s.score !== null ? `${s.score}/100` : '—'}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
