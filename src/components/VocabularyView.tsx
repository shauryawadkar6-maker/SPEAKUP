import React, { useState } from 'react';
import { CheckCircle2, RotateCw, ArrowRight } from 'lucide-react';
import {
  DAILY_EXPRESSIONS,
  SENTENCE_UPGRADE_EXERCISES,
  VOCAB_QUIZ_QUESTIONS,
} from '../data/curriculum';
import { authFetch } from '../lib/firebase';
import { SpeakTextButton } from './VoiceControls';
import type { UserProfile, VocabularyProgressRecord } from '../types/app';

interface VocabularyViewProps {
  user: UserProfile;
  vocabularyProgress: VocabularyProgressRecord[];
  isAuthenticated: boolean;
  aiConfigured: boolean;
  onVocabUpdated: (record: VocabularyProgressRecord, updatedUser: UserProfile) => void;
}

type VocabTab = 'daily' | 'flashcards' | 'upgrades' | 'quiz';

export const VocabularyView: React.FC<VocabularyViewProps> = ({
  user,
  vocabularyProgress,
  isAuthenticated,
  aiConfigured,
  onVocabUpdated,
}) => {
  const [tab, setTab] = useState<VocabTab>('daily');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [upgradeSelections, setUpgradeSelections] = useState<Record<string, number>>({});
  const [quizSelections, setQuizSelections] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const progressMap = new Map(vocabularyProgress.map((v) => [v.wordId, v]));
  const dailyFive = DAILY_EXPRESSIONS.slice(0, 5);
  const professionalPhrases = DAILY_EXPRESSIONS.filter(
    (e) => e.category !== 'Daily Expression',
  );
  const activeCard = DAILY_EXPRESSIONS[cardIndex];

  const markReviewed = async (wordId: string, term: string, correct: boolean) => {
    setSavingId(wordId);
    try {
      if (isAuthenticated) {
        const res = await authFetch('/api/vocabulary/review', {
          method: 'POST',
          body: JSON.stringify({ wordId, term, correct }),
        });
        const data = await res.json();
        if (res.ok && data.vocabulary && data.user) {
          onVocabUpdated(data.vocabulary, data.user);
        }
      } else {
        const existing = progressMap.get(wordId);
        onVocabUpdated(
          {
            id: existing?.id ?? Date.now(),
            wordId,
            term,
            masteryLevel: Math.min(5, (existing?.masteryLevel ?? 0) + (correct ? 1 : 0) || 1),
            timesReviewed: (existing?.timesReviewed ?? 0) + 1,
            correctCount: (existing?.correctCount ?? 0) + (correct ? 1 : 0),
            lastReviewedAt: new Date().toISOString(),
          },
          { ...user, xp: user.xp + (correct ? 15 : 5) },
        );
      }
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white font-display">
            Vocabulary Development
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Natural, practical expressions that sharpen clarity without sounding rehearsed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--bg-subtle)] border border-[var(--border-surface)] rounded-lg w-fit">
          {[
            { id: 'daily', label: 'Daily 5 & Phrases' },
            { id: 'flashcards', label: 'Flashcards' },
            { id: 'upgrades', label: 'Sentence Upgrades' },
            { id: 'quiz', label: 'Quick Quiz' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as VocabTab)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'daily' && (
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
              Five Useful Expressions Today
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dailyFive.map((expr) => {
                const record = progressMap.get(expr.id);
                return (
                  <article
                    key={expr.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-5 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {expr.category}
                        </span>
                        <SpeakTextButton
                          text={`${expr.term}. Example: ${expr.naturalExample}`}
                          isAuthenticated={isAuthenticated}
                          aiConfigured={aiConfigured}
                        />
                      </div>
                      <h3 className="text-lg font-bold text-slate-950 dark:text-white font-display">
                        “{expr.term}”
                      </h3>
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                        {expr.meaning}
                      </p>
                      <div className="p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-surface)] text-xs space-y-1">
                        <p className="text-slate-900 dark:text-white font-medium">
                          {expr.naturalExample}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Replaces: “{expr.insteadOf}”
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-surface)]">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Mastery {record ? `${record.masteryLevel}/5` : '0/5'}
                      </span>
                      <button
                        type="button"
                        disabled={savingId === expr.id}
                        onClick={() => markReviewed(expr.id, expr.term, true)}
                        className="px-3 py-1.5 text-xs font-semibold text-[var(--accent-text)] bg-[var(--bg-subtle)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        {savingId === expr.id ? 'Saving...' : 'Mark Practiced (+15 XP)'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-950 dark:text-white font-display">
              Professional & Transition Phrases
            </h2>
            <div className="divide-y divide-[var(--border-surface)]">
              {professionalPhrases.map((p) => (
                <div
                  key={p.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-950 dark:text-white">
                      “{p.term}”
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {p.naturalExample}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                    {p.usageTip}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'flashcards' && (
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              Card {cardIndex + 1} of {DAILY_EXPRESSIONS.length}
            </span>
            <span>{activeCard.category}</span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-2xl p-8 min-h-[260px] flex flex-col justify-between hover:border-[var(--accent-text)] transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--accent-text)]">
                {flipped ? 'Meaning & Natural Usage' : 'Expression'}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Click card to flip</span>
              </span>
            </div>

            {!flipped ? (
              <div className="py-6">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white font-display">
                  “{activeCard.term}”
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Instead of saying: “{activeCard.insteadOf}”
                </p>
              </div>
            ) : (
              <div className="py-4 space-y-3">
                <p className="text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                  {activeCard.meaning}
                </p>
                <p className="text-sm text-slate-900 dark:text-cyan-200 bg-[var(--bg-subtle)] p-3 rounded-lg border border-[var(--border-surface)]">
                  Example: “{activeCard.naturalExample}”
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Delivery note: {activeCard.usageTip}
                </p>
              </div>
            )}

            <span className="text-xs text-slate-400">
              {flipped ? 'Rate your recall below' : 'Try recalling an example sentence first'}
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={async () => {
                await markReviewed(activeCard.id, activeCard.term, false);
                setFlipped(false);
                setCardIndex((i) => (i + 1) % DAILY_EXPRESSIONS.length);
              }}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:bg-[var(--bg-subtle)] rounded-lg"
            >
              Review Again Later
            </button>
            <button
              type="button"
              onClick={async () => {
                await markReviewed(activeCard.id, activeCard.term, true);
                setFlipped(false);
                setCardIndex((i) => (i + 1) % DAILY_EXPRESSIONS.length);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors"
            >
              <span>Got It · Next Card</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {tab === 'upgrades' && (
        <div className="space-y-5 max-w-3xl">
          {SENTENCE_UPGRADE_EXERCISES.map((ex) => {
            const chosen = upgradeSelections[ex.id];
            return (
              <div
                key={ex.id}
                className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-4"
              >
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{ex.context}</p>
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-300 mt-1">
                    Original: “{ex.weakSentence}”
                  </p>
                </div>

                <div className="space-y-2">
                  {ex.options.map((opt, idx) => {
                    const isPicked = chosen === idx;
                    const isCorrect = idx === ex.bestIndex;
                    let style =
                      'bg-[var(--bg-subtle)] border-[var(--border-surface)] text-slate-800 dark:text-slate-100 hover:border-[var(--accent-text)]';
                    if (chosen !== undefined) {
                      if (isCorrect)
                        style =
                          'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-950 dark:text-emerald-200';
                      else if (isPicked)
                        style =
                          'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setUpgradeSelections((prev) => ({ ...prev, [ex.id]: idx }))}
                        className={`w-full text-left p-3.5 rounded-lg border text-sm transition-colors ${style}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {chosen !== undefined && (
                  <p className="text-xs text-slate-700 dark:text-slate-300 bg-[var(--bg-subtle)] p-3 rounded-lg border border-[var(--border-surface)]">
                    {ex.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-5 max-w-3xl">
          {VOCAB_QUIZ_QUESTIONS.map((q, qIdx) => {
            const picked = quizSelections[q.id];
            return (
              <div
                key={q.id}
                className="bg-[var(--bg-surface)] border border-[var(--border-surface)] neon-card-accent rounded-xl p-6 space-y-4"
              >
                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                  {qIdx + 1}. {q.prompt}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, idx) => {
                    const isPicked = picked === idx;
                    const isCorrect = idx === q.correctIndex;
                    let style =
                      'bg-[var(--bg-subtle)] border-[var(--border-surface)] text-slate-800 dark:text-slate-100 hover:border-[var(--accent-text)]';
                    if (picked !== undefined) {
                      if (isCorrect)
                        style =
                          'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-950 dark:text-emerald-200';
                      else if (isPicked)
                        style =
                          'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setQuizSelections((prev) => ({ ...prev, [q.id]: idx }));
                          if (picked === undefined) {
                            markReviewed(q.id, opt, idx === q.correctIndex);
                          }
                        }}
                        className={`text-left p-3 rounded-lg border text-sm transition-colors ${style}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked !== undefined && (
                  <div className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{q.explanation}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
