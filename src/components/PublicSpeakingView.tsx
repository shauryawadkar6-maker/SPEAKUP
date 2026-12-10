import React, { useEffect, useRef, useState } from 'react';
import {
  Shuffle,
  Play,
  Pause,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { PUBLIC_SPEAKING_TOPICS } from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import { analyzeSpeechMetrics } from '../utils/communicationLogic';
import { VoiceInputButton } from './VoiceControls';
import type { PracticeSessionRecord, UserProfile } from '../types/app';

interface PublicSpeakingViewProps {
  sessions: PracticeSessionRecord[];
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onSignIn: () => Promise<void>;
  onSessionSaved: (session: PracticeSessionRecord, updatedUser: UserProfile) => void;
}

type ChallengeFormat = '1-Minute Challenge' | '2-Minute Challenge' | 'Impromptu Exercise';

export const PublicSpeakingView: React.FC<PublicSpeakingViewProps> = ({
  sessions,
  isAuthenticated,
  aiConfigured,
  onSignIn,
  onSessionSaved,
}) => {
  const [format, setFormat] = useState<ChallengeFormat>('1-Minute Challenge');
  const [topic, setTopic] = useState(PUBLIC_SPEAKING_TOPICS[0]);
  const [targetSeconds, setTargetSeconds] = useState(60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stageImgFailed, setStageImgFailed] = useState(false);
  const [latestFeedback, setLatestFeedback] = useState<{
    overallScore: number;
    clarity: number;
    structure: number;
    vocabulary: number;
    pace: number;
    summary: string;
    fillerWords: string[];
    betterSentences: Array<{ original: string; improved: string; reason: string }>;
    suggestions: string[];
  } | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRunning) {
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  const selectFormat = (next: ChallengeFormat) => {
    setFormat(next);
    setTimerRunning(false);
    setElapsedSeconds(0);
    if (next === '1-Minute Challenge') setTargetSeconds(60);
    else if (next === '2-Minute Challenge') setTargetSeconds(120);
    else setTargetSeconds(90);
  };

  const randomizeTopic = () => {
    const remaining = PUBLIC_SPEAKING_TOPICS.filter((t) => t !== topic);
    const next = remaining[Math.floor(Math.random() * remaining.length)];
    setTopic(next);
    setElapsedSeconds(0);
    setTimerRunning(false);
  };

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const remaining = Math.max(0, targetSeconds - elapsedSeconds);
  const liveStats = analyzeSpeechMetrics(transcript, Math.max(elapsedSeconds, 15));
  const speechHistory = sessions.filter((s) => s.moduleType === 'public_speaking');

  const handleAnalyze = async () => {
    setError(null);
    if (transcript.trim().length < 15) {
      setError('Please record or enter at least 15 characters of your speech before analyzing.');
      return;
    }
    if (!isAuthenticated) {
      setError('Sign in with Google to receive AI speech evaluation and save to your speech history.');
      return;
    }

    setAnalyzing(true);
    setTimerRunning(false);
    try {
      const res = await authFetch('/api/ai/public-speaking', {
        method: 'POST',
        body: JSON.stringify({
          topic,
          transcript: transcript.trim(),
          durationSeconds: Math.max(elapsedSeconds, 30),
          challengeType: format,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not evaluate speech.');
      }
      setLatestFeedback(data.analysis);
      onSessionSaved(data.session, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate speech.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Stage Banner */}
      <div className="bg-slate-950 dark:bg-[var(--bg-surface)] text-white rounded-xl overflow-hidden border border-[var(--border-surface)] neon-card-accent grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-xs font-medium text-cyan-300">
              Public Speaking Studio · {format}
            </p>
            <h1 className="text-2xl lg:text-3xl font-bold font-display mt-1.5">
              Deliver under time pressure with calm precision
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Pick a timed challenge, record your voice or transcribe live, and get objective AI
              feedback on clarity, structure, vocabulary, pace, and filler habits.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['1-Minute Challenge', '2-Minute Challenge', 'Impromptu Exercise'] as const).map(
              (item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => selectFormat(item)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    format === item
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-700'
                  }`}
                >
                  {item}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[200px] bg-slate-900 relative">
          {!stageImgFailed ? (
            <img
              src="/src/assets/images/stage_public_speaking_1796844176646.jpg"
              alt="Speaker lectern on a modern conference stage"
              referrerPolicy="no-referrer"
              onError={() => setStageImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-sm text-slate-400">
              Auditorium Podium
            </div>
          )}
        </div>
      </div>

      {!isAuthenticated && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <span>
              Timer, topic generator, and live WPM/filler tracking work immediately. Sign in with
              Google to run AI speech grading and save your speech history.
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

      {/* Main Practice Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[var(--border-surface)]">
            <div className="space-y-1.5 flex-1">
              <label
                htmlFor="speech-topic-input"
                className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider"
              >
                Speaking Topic
              </label>
              <input
                id="speech-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full text-base font-semibold text-slate-950 dark:text-white bg-[var(--bg-subtle)] border border-[var(--border-surface)] rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </div>
            <button
              type="button"
              onClick={randomizeTopic}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-[var(--bg-subtle)] border border-[var(--border-surface)] hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 sm:mt-6"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Random Topic</span>
            </button>
          </div>

          {/* Timer Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-[var(--bg-subtle)] border border-[var(--border-surface)] rounded-xl p-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Remaining · Elapsed</p>
              <p className="font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                {formatTime(remaining)}{' '}
                <span className="text-sm font-normal text-slate-400">
                  / {formatTime(elapsedSeconds)}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0"
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{timerRunning ? 'Pause Timer' : 'Start Timer'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setElapsedSeconds(0);
                }}
                aria-label="Reset speech timer"
                className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-[var(--bg-surface)] border border-[var(--border-surface)] rounded-lg"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Speech Transcript & Voice Input */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="speech-transcript"
                className="text-sm font-semibold text-slate-900 dark:text-white"
              >
                Speech Recording & Transcript
              </label>
              <VoiceInputButton
                label="Record Speech"
                isAuthenticated={isAuthenticated}
                aiConfigured={aiConfigured}
                onTranscript={(txt) =>
                  setTranscript((prev) => (prev ? `${prev} ${txt}` : txt))
                }
                onError={(msg) => setError(msg)}
              />
            </div>

            <textarea
              id="speech-transcript"
              rows={6}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Click Record Speech to speak aloud (transcribed automatically), or type your practice delivery here..."
              className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 leading-relaxed"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300 pt-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                <span>{liveStats.wordCount} words</span>
                <span>{liveStats.wordsPerMinute} WPM ({liveStats.paceLabel})</span>
                <span>
                  {liveStats.totalFillerCount}{' '}
                  {liveStats.totalFillerCount === 1 ? 'filler' : 'fillers'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {analyzing && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{analyzing ? 'Evaluating Speech...' : 'Get AI Speech Feedback'}</span>
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 rounded-lg"
              >
                {error}
              </p>
            )}
          </div>
        </div>

        {/* AI Feedback Output */}
        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border-surface)] pb-3">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
              Delivery Evaluation
            </h2>
            {latestFeedback && (
              <span className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
                {latestFeedback.overallScore}/100
              </span>
            )}
          </div>

          {!latestFeedback ? (
            <div className="py-14 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Ready for your delivery
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                Complete your speech and click Get AI Speech Feedback to receive scores on clarity,
                structure, vocabulary, pace, and filler words.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Clarity', val: latestFeedback.clarity },
                  { label: 'Structure', val: latestFeedback.structure },
                  { label: 'Vocabulary', val: latestFeedback.vocabulary },
                  { label: 'Pace', val: latestFeedback.pace },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)]"
                  >
                    <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
                    <p className="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                      {m.val}/100
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                  Summary
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {latestFeedback.summary}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Actionable Suggestions
                </h3>
                <ul className="space-y-1.5">
                  {latestFeedback.suggestions.map((s, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-text)] mt-0.5 shrink-0" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {latestFeedback.betterSentences.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-surface)]">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Stronger Opening / Phrasing
                  </h3>
                  {latestFeedback.betterSentences.map((b, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)] text-xs space-y-1"
                    >
                      <p className="text-slate-500 dark:text-slate-400 line-through">
                        {b.original}
                      </p>
                      <p className="text-slate-950 dark:text-white font-medium">{b.improved}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Personal Speech History */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display mb-4">
          Personal Speech History
        </h2>
        {speechHistory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            No speeches recorded yet. Completed public speaking evaluations will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-surface)]">
            {speechHistory.map((item) => (
              <div
                key={item.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    {item.topic}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.title} · {item.durationSeconds}s ·{' '}
                    {new Date(item.createdAt).toLocaleDateString()}
                  </p>
                  {item.feedback?.summary && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
                      {item.feedback.summary}
                    </p>
                  )}
                </div>
                <div className="font-mono text-sm font-semibold text-[var(--accent-text)] tabular-nums shrink-0">
                  {item.score !== null ? `${item.score}/100` : '—'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
