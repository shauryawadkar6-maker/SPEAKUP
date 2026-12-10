import React, { useState } from 'react';
import { Loader2, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { DEBATE_TOPICS, type DebateTopicItem } from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import { VoiceInputButton, SpeakTextButton } from './VoiceControls';
import type { PracticeSessionRecord, UserProfile } from '../types/app';

interface DebateViewProps {
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onSignIn: () => Promise<void>;
  onSessionSaved: (session: PracticeSessionRecord, updatedUser: UserProfile) => void;
}

interface DebateTurn {
  role: 'user' | 'assistant';
  content: string;
  reasoningFeedback?: string;
  tip?: string;
}

export const DebateView: React.FC<DebateViewProps> = ({
  isAuthenticated,
  aiConfigured,
  onSignIn,
  onSessionSaved,
}) => {
  const [selectedTopic, setSelectedTopic] = useState<DebateTopicItem>(DEBATE_TOPICS[0]);
  const [customMotion, setCustomMotion] = useState('');
  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [argumentInput, setArgumentInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<{
    overallScore: number;
    reasoning: number;
    clarity: number;
    supportingExamples: number;
    summary: string;
    suggestions: string[];
  } | null>(null);

  const activeTopicTitle = customMotion.trim() || selectedTopic.title;

  const selectPreset = (t: DebateTopicItem) => {
    setSelectedTopic(t);
    setCustomMotion('');
    setTurns([]);
    setEvaluation(null);
    setError(null);
  };

  const submitArgument = async (finishAndEvaluate = false) => {
    setError(null);
    if (!finishAndEvaluate && argumentInput.trim().length < 10) {
      setError('Enter at least 10 characters to present a clear argument.');
      return;
    }
    if (!isAuthenticated) {
      setError('Sign in with Google to debate the AI partner and receive reasoning scores.');
      return;
    }

    const argText = argumentInput.trim() || 'I conclude my defense by restating my core trade-off.';
    const historyPayload = turns.map((t) => ({ role: t.role, content: t.content }));

    if (finishAndEvaluate) setEvaluating(true);
    else setLoading(true);

    try {
      const res = await authFetch('/api/ai/debate', {
        method: 'POST',
        body: JSON.stringify({
          topic: activeTopicTitle,
          history: historyPayload,
          userArgument: argText,
          finishAndEvaluate,
          durationSeconds: Math.max(150, turns.length * 60),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Debate request failed.');

      if (finishAndEvaluate && data.evaluation) {
        setEvaluation(data.evaluation);
        if (data.session && data.user) {
          onSessionSaved(data.session, data.user);
        }
      } else {
        setTurns((prev) => [
          ...prev,
          { role: 'user', content: argText },
          {
            role: 'assistant',
            content: data.rebuttal,
            reasoningFeedback: data.reasoningFeedback,
            tip: data.tip,
          },
        ]);
        setArgumentInput('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue debate.');
    } finally {
      setLoading(false);
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            AI Debate Partner
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Defend your reasoning under respectful opposition and improve evidence, clarity, and
            counterargument structure.
          </p>
        </div>

        {isAuthenticated && turns.length >= 2 && !evaluation && (
          <button
            type="button"
            onClick={() => submitArgument(true)}
            disabled={evaluating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {evaluating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{evaluating ? 'Scoring Debate...' : 'Conclude & Score Debate'}</span>
          </button>
        )}
      </div>

      {!isAuthenticated && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <span>
              Sign in with Google to debate live against the AI opposing partner and track reasoning
              scores.
            </span>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] rounded-lg whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {/* Topic Selector */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {DEBATE_TOPICS.map((t) => {
          const active = !customMotion.trim() && selectedTopic.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectPreset(t)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] border-transparent shadow-[var(--accent-glow)]'
                  : 'bg-[var(--bg-surface)] text-slate-900 dark:text-white border-[var(--border-surface)] hover:border-[var(--accent-text)]'
              }`}
            >
              <p className={`text-xs ${active ? 'opacity-80' : 'text-slate-500 dark:text-slate-400'}`}>
                {t.category}
              </p>
              <p className="text-sm font-semibold mt-1 leading-snug">{t.title}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Debate Arena */}
        <div className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl flex flex-col min-h-[480px]">
          <div className="p-5 border-b border-[var(--border-surface)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-950 dark:text-white font-display">
                Motion: {activeTopicTitle}
              </h2>
            </div>
            <div>
              <label htmlFor="custom-debate-motion" className="sr-only">
                Optional custom debate motion
              </label>
              <input
                id="custom-debate-motion"
                type="text"
                value={customMotion}
                onChange={(e) => {
                  setCustomMotion(e.target.value);
                  setTurns([]);
                  setEvaluation(null);
                }}
                placeholder="Or enter your own debate motion..."
                className="w-full px-3 py-2 text-xs bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
            {turns.length === 0 ? (
              <div className="p-5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-surface)] space-y-2">
                <p className="text-xs font-semibold text-[var(--accent-text)]">Opening Brief</p>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {selectedTopic.userSidePrompt} State your opening claim, reasoning, and one
                  concrete example—your AI partner will challenge it from the opposing position.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedTopic.aiStanceSummary}
                </p>
              </div>
            ) : (
              turns.map((turn, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div
                    className={`p-4 rounded-xl border text-sm leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-slate-900 dark:bg-cyan-950/60 text-white border-slate-800 dark:border-cyan-500/40 ml-8'
                        : 'bg-[var(--bg-subtle)] text-slate-900 dark:text-slate-100 border-[var(--border-surface)] mr-8'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-semibold ${
                          turn.role === 'user' ? 'text-cyan-300' : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {turn.role === 'user' ? 'Your Argument' : 'Opposing Rebuttal'}
                      </span>
                      {turn.role === 'assistant' && (
                        <SpeakTextButton
                          text={turn.content}
                          isAuthenticated={isAuthenticated}
                          aiConfigured={aiConfigured}
                        />
                      )}
                    </div>
                    <p>{turn.content}</p>
                  </div>
                  {turn.reasoningFeedback && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 px-2">
                      Judge note: {turn.reasoningFeedback}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          {!evaluation && (
            <div className="p-4 border-t border-[var(--border-surface)] space-y-3">
              {error && (
                <p
                  role="alert"
                  className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 rounded-lg"
                >
                  {error}
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="debate-input" className="sr-only">
                  Your debate argument
                </label>
                <textarea
                  id="debate-input"
                  rows={2}
                  value={argumentInput}
                  onChange={(e) => setArgumentInput(e.target.value)}
                  placeholder="Present your claim, evidence, or rebuttal..."
                  className="flex-1 px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-none"
                />
                <div className="flex sm:flex-col gap-2 justify-end shrink-0">
                  <VoiceInputButton
                    label="Speak"
                    isAuthenticated={isAuthenticated}
                    aiConfigured={aiConfigured}
                    onTranscript={(txt) => setArgumentInput((p) => (p ? `${p} ${txt}` : txt))}
                    onError={(msg) => setError(msg)}
                  />
                  <button
                    type="button"
                    onClick={() => submitArgument(false)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{loading ? 'Rebutting...' : 'Argue'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Evaluation Panel */}
        <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-5">
          {!evaluation ? (
            <>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                Judging Criteria
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {selectedTopic.keyDimensions.map((d) => (
                  <li key={d} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
              {turns.length > 0 && turns[turns.length - 1].tip && (
                <div className="p-3.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)] text-xs text-slate-700 dark:text-slate-300">
                  Next-round tip: {turns[turns.length - 1].tip}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-surface)] pb-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                  Debate Scorecard
                </h2>
                <span className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
                  {evaluation.overallScore}/100
                </span>
              </div>
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Reasoning', val: evaluation.reasoning },
                  { label: 'Clarity', val: evaluation.clarity },
                  { label: 'Supporting Examples', val: evaluation.supportingExamples },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="flex items-center justify-between p-2.5 bg-[var(--bg-subtle)] rounded-lg border border-[var(--border-surface)]"
                  >
                    <span className="text-slate-600 dark:text-slate-300">{m.label}</span>
                    <span className="font-mono font-bold text-slate-950 dark:text-white tabular-nums">
                      {m.val}/100
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {evaluation.summary}
              </p>
              <ul className="space-y-1.5">
                {evaluation.suggestions.map((s, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
