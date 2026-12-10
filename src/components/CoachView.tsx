import React, { useState } from 'react';
import { Loader2, RefreshCw, Send, BookmarkCheck, AlertCircle } from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { VoiceInputButton, SpeakTextButton } from './VoiceControls';
import type { PracticeSessionRecord, UserProfile } from '../types/app';

interface CoachViewProps {
  user: UserProfile;
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onSignIn: () => Promise<void>;
  onSessionSaved: (session: PracticeSessionRecord, updatedUser: UserProfile) => void;
}

interface CoachTurn {
  role: 'user' | 'assistant';
  content: string;
  evaluation?: string;
  fillerWords?: string[];
  improvedSentences?: Array<{ original: string; improved: string; reason: string }>;
  recommendedExercise?: string;
  score?: number;
}

export const CoachView: React.FC<CoachViewProps> = ({
  user,
  isAuthenticated,
  aiConfigured,
  onSignIn,
  onSessionSaved,
}) => {
  const [topic, setTopic] = useState('Explaining a complex decision clearly to stakeholders');
  const [promptQuestion, setPromptQuestion] = useState(
    'Tell me about a recent decision or idea you had to explain to someone else. How would you state your main point in two clear sentences?',
  );
  const [coachingTip, setCoachingTip] = useState(
    'Lead with your headline conclusion first, then support it with one concrete reason.',
  );
  const [turns, setTurns] = useState<CoachTurn[]>([]);
  const [input, setInput] = useState('');
  const [loadingTopic, setLoadingTopic] = useState(false);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coachAvatarFailed, setCoachAvatarFailed] = useState(false);

  const latestAssistantFeedback = [...turns]
    .reverse()
    .find((t) => t.role === 'assistant');

  const handleGenerateTopic = async () => {
    setError(null);
    if (!isAuthenticated) {
      setError('Sign in with Google to generate personalized daily topics with AI.');
      return;
    }
    setLoadingTopic(true);
    try {
      const res = await authFetch('/api/ai/daily-topic', {
        method: 'POST',
        body: JSON.stringify({ focusGoal: user.focusGoal }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate daily topic.');
      }
      setTopic(data.topic);
      setPromptQuestion(data.promptQuestion);
      setCoachingTip(data.coachingTip);
      setTurns([]);
      setSavedSuccess(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch daily topic.');
    } finally {
      setLoadingTopic(false);
    }
  };

  const handleSend = async (saveNow = false) => {
    setError(null);
    if (!input.trim() && !saveNow) {
      setError('Please enter or speak your response before sending.');
      return;
    }
    if (!isAuthenticated) {
      setError('Live AI coaching requires Google Sign-In so evaluations can be generated securely.');
      return;
    }

    const messageText = input.trim() || 'Please summarize our coaching practice so far.';
    const historyForApi = turns.map((t) => ({ role: t.role, content: t.content }));

    if (saveNow) {
      setSaving(true);
    } else {
      setSending(true);
    }

    try {
      const res = await authFetch('/api/ai/coach', {
        method: 'POST',
        body: JSON.stringify({
          topic,
          history: historyForApi,
          userMessage: messageText,
          focusGoal: user.focusGoal,
          saveSession: saveNow,
          durationSeconds: Math.max(90, turns.length * 45),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Coach request failed.');
      }

      setTurns((prev) => [
        ...prev,
        { role: 'user', content: messageText },
        {
          role: 'assistant',
          content: data.reply,
          evaluation: data.evaluation,
          fillerWords: data.fillerWordsDetected,
          improvedSentences: data.improvedSentences,
          recommendedExercise: data.recommendedExercise,
          score: data.score,
        },
      ]);
      setInput('');

      if (saveNow && data.savedSession && data.user) {
        setSavedSuccess(true);
        onSessionSaved(data.savedSession, data.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI coach.');
    } finally {
      setSending(false);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            AI Communication Coach
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Practise expressing ideas via text or voice with structural feedback and filler detection.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleGenerateTopic}
            disabled={loadingTopic}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:bg-[var(--bg-subtle)] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loadingTopic ? 'animate-spin' : ''}`} />
            <span>New Daily Topic</span>
          </button>
          {turns.length >= 2 && isAuthenticated && (
            <button
              type="button"
              onClick={() => handleSend(true)}
              disabled={saving || savedSuccess}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <BookmarkCheck className="w-4 h-4" />
              <span>{savedSuccess ? 'Session Saved' : saving ? 'Saving...' : 'Save Session'}</span>
            </button>
          )}
        </div>
      </div>

      {(!isAuthenticated || !aiConfigured) && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              {!isAuthenticated
                ? 'You are viewing the AI Coach in Preview Mode. Sign in with Google to run live AI dialogue, voice transcription, and save feedback.'
                : 'Live AI features require GEMINI_API_KEY in server environment secrets.'}
            </div>
          </div>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-2 text-xs font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign in with Google
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Conversation Stage */}
        <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl flex flex-col min-h-[520px]">
          <div className="p-5 border-b border-[var(--border-surface)] flex items-center gap-4">
            <div className="w-11 h-11 rounded-full overflow-hidden border border-[var(--border-surface)] bg-[var(--bg-subtle)] shrink-0">
              {!coachAvatarFailed ? (
                <img
                  src="/src/assets/images/avatar_coach_portrait_1796844178225.jpg"
                  alt="Communication coach mentor portrait"
                  referrerPolicy="no-referrer"
                  onError={() => setCoachAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300">
                  SU
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-950 dark:text-white truncate">
                {topic}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{coachingTip}</p>
            </div>
          </div>

          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
            <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-surface)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--accent-text)]">
                  Coach Prompt
                </span>
                <SpeakTextButton
                  text={promptQuestion}
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                />
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {promptQuestion}
              </p>
            </div>

            {turns.map((turn, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-xl border text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-slate-900 dark:bg-cyan-950/60 text-white border-slate-800 dark:border-cyan-500/40 ml-8'
                    : 'bg-[var(--bg-subtle)] text-slate-800 dark:text-slate-100 border-[var(--border-surface)] mr-8'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`text-xs font-semibold ${
                      turn.role === 'user' ? 'text-cyan-300' : 'text-[var(--accent-text)]'
                    }`}
                  >
                    {turn.role === 'user' ? 'You' : 'SpeakUp Coach'}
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
            ))}
          </div>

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
              <label htmlFor="coach-input" className="sr-only">
                Your coaching response
              </label>
              <textarea
                id="coach-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type your response or record with your microphone..."
                className="flex-1 px-3.5 py-2.5 text-sm bg-[var(--bg-subtle)] text-slate-900 dark:text-white placeholder:text-slate-400 border border-[var(--border-surface)] rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400 resize-none"
              />
              <div className="flex sm:flex-col gap-2 justify-end shrink-0">
                <VoiceInputButton
                  label="Voice"
                  isAuthenticated={isAuthenticated}
                  aiConfigured={aiConfigured}
                  onTranscript={(txt) => setInput((p) => (p ? `${p} ${txt}` : txt))}
                  onError={(msg) => setError(msg)}
                />
                <button
                  type="button"
                  onClick={() => handleSend(false)}
                  disabled={sending}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{sending ? 'Coaching...' : 'Send'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Live Feedback & Sentence Upgrades Panel */}
        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--border-surface)] pb-3">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
              Live Response Analysis
            </h2>
            {latestAssistantFeedback?.score !== undefined && (
              <span className="font-mono text-sm font-semibold text-[var(--accent-text)] tabular-nums">
                {latestAssistantFeedback.score}/100
              </span>
            )}
          </div>

          {!latestAssistantFeedback ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Waiting for your first turn
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                Send a message or speak aloud to receive sentence structure upgrades, filler-word
                alerts, and targeted drills.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Coach Evaluation
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {latestAssistantFeedback.evaluation}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  Filler Words Spotted
                </h3>
                {latestAssistantFeedback.fillerWords &&
                latestAssistantFeedback.fillerWords.length > 0 ? (
                  <p className="text-sm font-mono text-amber-700 dark:text-amber-300">
                    {latestAssistantFeedback.fillerWords.join(' · ')}
                  </p>
                ) : (
                  <p className="text-sm text-emerald-700 dark:text-emerald-400">
                    No repetitive filler words detected.
                  </p>
                )}
              </div>

              {latestAssistantFeedback.improvedSentences &&
                latestAssistantFeedback.improvedSentences.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Stronger Phrasing Suggestions
                    </h3>
                    {latestAssistantFeedback.improvedSentences.map((item, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)] space-y-1.5"
                      >
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-through">
                          {item.original}
                        </p>
                        <p className="text-sm font-medium text-slate-950 dark:text-white">
                          {item.improved}
                        </p>
                        <p className="text-xs text-[var(--accent-text)]">{item.reason}</p>
                      </div>
                    ))}
                  </div>
                )}

              {latestAssistantFeedback.recommendedExercise && (
                <div className="pt-3 border-t border-[var(--border-surface)]">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Recommended Drill
                  </h3>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {latestAssistantFeedback.recommendedExercise}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
