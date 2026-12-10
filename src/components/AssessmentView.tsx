import React, { useState } from 'react';
import { Loader2, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { ASSESSMENT_QUESTIONS } from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import {
  computeAdaptiveRoadmap,
  computeOverallScore,
  type SkillScores,
} from '../utils/communicationLogic';
import { SkillRadarChart } from './SkillRadarChart';
import { VoiceInputButton } from './VoiceControls';
import type { AssessmentRecord, NavSection, UserProfile } from '../types/app';

interface AssessmentViewProps {
  existingAssessment: AssessmentRecord | null;
  user: UserProfile;
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onAssessmentSaved: (assessment: AssessmentRecord, user: UserProfile) => void;
  onNavigate: (section: NavSection) => void;
}

export const AssessmentView: React.FC<AssessmentViewProps> = ({
  existingAssessment,
  user,
  isAuthenticated,
  aiConfigured,
  onAssessmentSaved,
  onNavigate,
}) => {
  const [ratings, setRatings] = useState<SkillScores>({
    speakingConfidence: existingAssessment?.speakingConfidence ?? 60,
    vocabulary: existingAssessment?.vocabulary ?? 65,
    sentenceFormation: existingAssessment?.sentenceFormation ?? 62,
    conversationSkills: existingAssessment?.conversationSkills ?? 64,
    publicSpeaking: existingAssessment?.publicSpeaking ?? 52,
    opinionExpression: existingAssessment?.opinionExpression ?? 66,
  });

  const [sampleResponse, setSampleResponse] = useState(
    existingAssessment?.sampleResponse ?? '',
  );
  const [focusGoal, setFocusGoal] = useState(user.focusGoal || 'All-Round Mastery');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showWizard, setShowWizard] = useState(!existingAssessment);

  const handleRatingChange = (key: keyof SkillScores, value: number) => {
    setRatings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (sampleResponse.trim().length < 20) {
      setError(
        'Please write or dictate at least 20 characters in your baseline sample so we can evaluate your expression.',
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isAuthenticated && aiConfigured) {
        const res = await authFetch('/api/assessment/submit', {
          method: 'POST',
          body: JSON.stringify({ ratings, sampleResponse: sampleResponse.trim(), focusGoal }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to evaluate assessment.');
        }
        onAssessmentSaved(data.assessment, data.user);
        setShowWizard(false);
      } else {
        const overall = computeOverallScore(ratings);
        const roadmap = computeAdaptiveRoadmap(ratings);
        const sortedEntries = Object.entries(ratings).sort((a, b) => b[1] - a[1]);
        const labelMap: Record<string, string> = {
          speakingConfidence: 'Speaking Confidence',
          vocabulary: 'Vocabulary Range',
          sentenceFormation: 'Sentence Formation',
          conversationSkills: 'Conversation Flow',
          publicSpeaking: 'Public Speaking',
          opinionExpression: 'Opinion Expression',
        };
        const previewRecord: AssessmentRecord = {
          id: Date.now(),
          ...ratings,
          overallScore: overall,
          sampleResponse: sampleResponse.trim(),
          reportSummary: isAuthenticated
            ? 'Baseline scores recorded locally (AI evaluation requires GEMINI_API_KEY configuration). Your roadmap prioritizes your lowest-scoring communication areas first.'
            : 'Preview Mode baseline calculated from your self-assessment ratings. Sign in with Google to unlock live AI text & voice evaluation and save your progress to the cloud database.',
          strengths: sortedEntries.slice(0, 2).map(([k]) => `${labelMap[k]} strength`),
          focusAreas: sortedEntries.slice(-2).map(([k]) => `Build ${labelMap[k]}`),
          roadmap,
          createdAt: new Date().toISOString(),
        };
        onAssessmentSaved(previewRecord, {
          ...user,
          focusGoal,
          assessmentCompleted: true,
          xp: user.xp + 60,
        });
        setShowWizard(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!showWizard && existingAssessment) {
    const radarData = [
      { label: 'Confidence', value: existingAssessment.speakingConfidence },
      { label: 'Vocabulary', value: existingAssessment.vocabulary },
      { label: 'Sentences', value: existingAssessment.sentenceFormation },
      { label: 'Conversation', value: existingAssessment.conversationSkills },
      { label: 'Speaking', value: existingAssessment.publicSpeaking },
      { label: 'Opinions', value: existingAssessment.opinionExpression },
    ];

    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
              Personal Communication Assessment Report
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Baseline score · {existingAssessment.overallScore}/100 · Updated{' '}
              {new Date(existingAssessment.createdAt).toLocaleDateString()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:bg-[var(--bg-subtle)] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Retake Assessment
            </button>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open Roadmap</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                6-Dimension Profile
              </h2>
              <span className="font-mono text-2xl font-semibold text-[var(--accent-text)] tabular-nums">
                {existingAssessment.overallScore}
                <span className="text-xs text-slate-400 font-normal">/100</span>
              </span>
            </div>
            <SkillRadarChart values={radarData} />
          </div>

          <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                Diagnostic Summary
              </h2>
              <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {existingAssessment.reportSummary}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4 border-t border-[var(--border-surface)]">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                  Core Strengths
                </h3>
                <ul className="space-y-2">
                  {existingAssessment.strengths.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-sm text-slate-800 dark:text-slate-200"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                  Priority Growth Areas
                </h3>
                <ul className="space-y-2">
                  {existingAssessment.focusAreas.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-sm text-slate-800 dark:text-slate-200"
                    >
                      <Sparkles className="w-4 h-4 text-[var(--accent-text)] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-surface)]">
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
                Dimension Breakdown
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {radarData.map((d) => (
                  <div key={d.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 dark:text-slate-300">{d.label}</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {d.value}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-bg)] rounded-full"
                        style={{ width: `${d.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
          Initial Communication Assessment
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Rate your comfort across six core abilities and share a brief baseline sample so we can
          generate your personalized roadmap.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-8"
      >
        <div>
          <label
            htmlFor="focus-goal-select"
            className="block text-sm font-semibold text-slate-900 dark:text-white mb-2"
          >
            Primary Communication Goal
          </label>
          <select
            id="focus-goal-select"
            value={focusGoal}
            onChange={(e) => setFocusGoal(e.target.value)}
            className="w-full sm:w-80 px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="All-Round Mastery">All-Round Mastery</option>
            <option value="Public Speaking & Presentations">Public Speaking & Presentations</option>
            <option value="Workplace & Interview Fluency">Workplace & Interview Fluency</option>
            <option value="Social Confidence & Small Talk">Social Confidence & Small Talk</option>
            <option value="Persuasive Debate & Opinions">Persuasive Debate & Opinions</option>
          </select>
        </div>

        <div className="space-y-5 pt-4 border-t border-[var(--border-surface)]">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
            Self-Evaluation Across 6 Dimensions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ASSESSMENT_QUESTIONS.map((q) => {
              const val = ratings[q.key];
              return (
                <div key={q.key} className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`slider-${q.key}`}
                      className="text-sm font-medium text-slate-900 dark:text-slate-100"
                    >
                      {q.label}
                    </label>
                    <span className="font-mono text-sm font-semibold text-[var(--accent-text)] tabular-nums">
                      {val}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {q.prompt}
                  </p>
                  <input
                    id={`slider-${q.key}`}
                    type="range"
                    min={20}
                    max={95}
                    value={val}
                    onChange={(e) => handleRatingChange(q.key, Number(e.target.value))}
                    className="w-full accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--border-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label
              htmlFor="baseline-sample"
              className="text-sm font-semibold text-slate-900 dark:text-white"
            >
              Baseline Expression Sample (3–5 sentences)
            </label>
            <VoiceInputButton
              label="Record Sample"
              isAuthenticated={isAuthenticated}
              aiConfigured={aiConfigured}
              onTranscript={(txt) =>
                setSampleResponse((prev) => (prev ? `${prev} ${txt}` : txt))
              }
              onError={(msg) => setError(msg)}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Prompt: Explain a project, hobby, or opinion you care about and why it matters to you.
          </p>
          <textarea
            id="baseline-sample"
            rows={4}
            value={sampleResponse}
            onChange={(e) => setSampleResponse(e.target.value)}
            placeholder="Share 3 to 5 natural sentences here, or click Record Sample to speak aloud..."
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Minimum 20 characters</span>
            <span className="font-mono tabular-nums">{sampleResponse.trim().length} chars</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-sm text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          {existingAssessment && (
            <button
              type="button"
              onClick={() => setShowWizard(false)}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? 'Generating Report...'
                : 'Generate Assessment Report & Roadmap'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
