import React, { useState } from 'react';
import { ArrowLeft, Loader2, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { SIMULATOR_SCENARIOS, type SimulatorScenario } from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import { VoiceInputButton, SpeakTextButton } from './VoiceControls';
import type { PracticeSessionRecord, UserProfile } from '../types/app';

interface SimulatorViewProps {
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onSignIn: () => Promise<void>;
  onSessionSaved: (session: PracticeSessionRecord, updatedUser: UserProfile) => void;
}

interface SimTurn {
  role: 'user' | 'assistant';
  content: string;
  coachingNote?: string;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  isAuthenticated,
  aiConfigured,
  onSignIn,
  onSessionSaved,
}) => {
  const [activeScenario, setActiveScenario] = useState<SimulatorScenario | null>(null);
  const [turns, setTurns] = useState<SimTurn[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<{
    overallScore: number;
    confidence: number;
    clarity: number;
    summary: string;
    suggestions: string[];
    betterSentences: Array<{ original: string; improved: string; reason: string }>;
  } | null>(null);

  const startScenario = (scenario: SimulatorScenario) => {
    setActiveScenario(scenario);
    setTurns([{ role: 'assistant', content: scenario.openingLine }]);
    setInput('');
    setError(null);
    setReport(null);
  };

  const sendTurn = async (finishAndEvaluate = false) => {
    if (!activeScenario) return;
    setError(null);

    if (!finishAndEvaluate && !input.trim()) {
      setError('Enter or speak your reply to continue the simulation.');
      return;
    }
    if (!isAuthenticated) {
      setError('Sign in with Google to run live AI roleplay and receive scenario evaluations.');
      return;
    }

    const userMsg = input.trim() || 'Thank you, I appreciate your time today.';
    const historyPayload = turns.map((t) => ({ role: t.role, content: t.content }));

    if (finishAndEvaluate) setEvaluating(true);
    else setLoading(true);

    try {
      const res = await authFetch('/api/ai/simulator', {
        method: 'POST',
        body: JSON.stringify({
          scenarioTitle: activeScenario.title,
          partnerRole: activeScenario.partnerRole,
          setting: activeScenario.setting,
          objective: activeScenario.objective,
          history: historyPayload,
          userMessage: userMsg,
          finishAndEvaluate,
          durationSeconds: Math.max(120, turns.length * 40),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Simulation turn failed.');
      }

      if (finishAndEvaluate && data.evaluation) {
        setReport(data.evaluation);
        if (data.session && data.user) {
          onSessionSaved(data.session, data.user);
        }
      } else {
        setTurns((prev) => [
          ...prev,
          { role: 'user', content: userMsg },
          {
            role: 'assistant',
            content: data.reply,
            coachingNote: data.coachingNote,
          },
        ]);
        setInput('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run simulation turn.');
    } finally {
      setLoading(false);
      setEvaluating(false);
    }
  };

  if (!activeScenario) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            Real-Life Conversation Simulator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Choose one of eight realistic social, academic, or career scenarios to rehearse with
            natural AI dialogue and end-of-session feedback.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {SIMULATOR_SCENARIOS.map((sc) => (
            <article
              key={sc.id}
              className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-5 flex flex-col justify-between hover:border-[var(--accent-text)] transition-colors"
            >
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {sc.category} · {sc.difficulty}
                </p>
                <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display mt-1.5">
                  {sc.title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                  {sc.objective}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startScenario(sc)}
                className="mt-5 w-full px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Start Simulation
              </button>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setActiveScenario(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All 8 Scenarios</span>
        </button>

        {isAuthenticated && turns.length >= 3 && !report && (
          <button
            type="button"
            onClick={() => sendTurn(true)}
            disabled={evaluating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {evaluating && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{evaluating ? 'Scoring...' : 'Finish & Get Feedback'}</span>
          </button>
        )}
      </div>

      {!isAuthenticated && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <span>
              Sign in with Google to interact with the AI roleplay partner and receive scenario
              scoring.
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl flex flex-col min-h-[480px]">
          <div className="p-5 border-b border-[var(--border-surface)]">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeScenario.category} · {activeScenario.partnerRole}
            </p>
            <h1 className="text-lg font-bold text-slate-950 dark:text-white font-display mt-1">
              {activeScenario.title}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {activeScenario.setting}
            </p>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
            {turns.map((turn, idx) => (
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
                      {turn.role === 'user' ? 'You' : activeScenario.partnerRole.split(',')[0]}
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
                {turn.coachingNote && (
                  <p className="text-xs text-[var(--accent-text)] px-2">
                    Coaching whisper: {turn.coachingNote}
                  </p>
                )}
              </div>
            ))}
          </div>

          {!report && (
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
                <label htmlFor="sim-input" className="sr-only">
                  Your dialogue reply
                </label>
                <textarea
                  id="sim-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Respond naturally in character..."
                  className="flex-1 px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-none"
                />
                <div className="flex sm:flex-col gap-2 justify-end shrink-0">
                  <VoiceInputButton
                    label="Speak"
                    isAuthenticated={isAuthenticated}
                    aiConfigured={aiConfigured}
                    onTranscript={(txt) => setInput((p) => (p ? `${p} ${txt}` : txt))}
                    onError={(msg) => setError(msg)}
                  />
                  <button
                    type="button"
                    onClick={() => sendTurn(false)}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{loading ? 'Sending...' : 'Reply'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Scenario Brief or Post-Simulation Feedback */}
        <div className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-5">
          {!report ? (
            <>
              <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                Scenario Objective
              </h2>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeScenario.objective}
              </p>
              <div className="pt-4 border-t border-[var(--border-surface)] text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <p>Recommended turns: 3–5 exchanges</p>
                <p>
                  Once you have completed 2+ replies, click Finish & Get Feedback to score your
                  confidence, clarity, and tact.
                </p>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border-surface)] pb-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
                  Simulation Report
                </h2>
                <span className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
                  {report.overallScore}/100
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-[var(--bg-subtle)] rounded-lg border border-[var(--border-surface)]">
                  <span className="text-slate-500 dark:text-slate-400">Confidence</span>
                  <p className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                    {report.confidence}/100
                  </p>
                </div>
                <div className="p-3 bg-[var(--bg-subtle)] rounded-lg border border-[var(--border-surface)]">
                  <span className="text-slate-500 dark:text-slate-400">Clarity</span>
                  <p className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                    {report.clarity}/100
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {report.summary}
              </p>
              <ul className="space-y-1.5">
                {report.suggestions.map((s, idx) => (
                  <li
                    key={idx}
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
