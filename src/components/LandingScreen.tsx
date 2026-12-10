import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Mic,
  MessageSquare,
  ShieldCheck,
  Compass,
  Play,
  Square,
  Sparkles,
} from 'lucide-react';
import { ThemeSwitcher } from './ThemeSwitcher';
import { analyzeOpenerDraft } from '../utils/communicationLogic';
import type { NavSection, ThemeMode } from '../types/app';

interface LandingScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onEnterPreview: (targetSection?: NavSection) => void;
  authLoading: boolean;
  authError: string | null;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
}

type ConfidenceFocusId = 'keynote' | 'interview' | 'impromptu';

const CONFIDENCE_FOCUSES: Record<
  ConfidenceFocusId,
  {
    label: string;
    headline: string;
    cue: string;
    cadence: string;
    targetWpm: number;
    pauseRule: string;
    fillerCap: string;
    sampleWithFillers: string;
    polishedSample: string;
    waveform: number[];
  }
> = {
  keynote: {
    label: 'Public Speaking',
    headline: 'Command the opening 15 seconds',
    cue: 'Begin with a calm downward inflection on your first sentence, hold eye contact across two breaths, and let silence frame your thesis.',
    cadence: '135–150 wpm',
    targetWpm: 142,
    pauseRule: '1.0s breath',
    fillerCap: '< 1.5%',
    sampleWithFillers:
      'So um, basically today I want to like talk about why clear communication actually speeds up team decisions.',
    polishedSample:
      'Clear communication cuts decision time in half because everyone leaves the room knowing what happens next.',
    waveform: [26, 48, 72, 58, 88, 64, 42, 76, 92, 68, 52, 82, 60, 44, 70, 84, 54, 38, 62, 46],
  },
  interview: {
    label: 'High-Stakes Answer',
    headline: 'Deliver structured, concise answers',
    cue: 'State the outcome first in one sentence, support it with one measurable decision, and finish cleanly without trailing qualifiers.',
    cadence: '140–155 wpm',
    targetWpm: 148,
    pauseRule: '0.8s pivot',
    fillerCap: '< 2.0%',
    sampleWithFillers:
      'Well um, I kind of led the rollout and basically it sort of reduced customer tickets by thirty percent.',
    polishedSample:
      'I led our onboarding redesign, which cut first-week support tickets by thirty percent within one quarter.',
    waveform: [34, 62, 50, 80, 74, 46, 66, 86, 60, 48, 78, 90, 62, 50, 72, 58, 82, 48, 56, 40],
  },
  impromptu: {
    label: 'Impromptu Thinking',
    headline: 'Think aloud without filler words',
    cue: 'Replace "um" or "like" with a deliberate silent beat while anchoring your response in three clear steps: point, reason, example.',
    cadence: '130–145 wpm',
    targetWpm: 138,
    pauseRule: '1.2s reset',
    fillerCap: 'Zero filler',
    sampleWithFillers:
      'Like, you know, remote collaboration actually works best when um expectations are written down early.',
    polishedSample:
      'Remote teams thrive on written clarity: set the goal early, agree on owners, and review progress Friday.',
    waveform: [22, 44, 68, 84, 56, 38, 74, 88, 66, 40, 60, 78, 94, 68, 46, 72, 60, 42, 64, 36],
  },
};

const PACER_PHASES = [
  'Inhale calmly (2s)',
  'Project opening point',
  'Hold steady cadence',
  'Pause & settle (1s)',
];

const PILLAR_MODULES: Array<{
  id: string;
  target: NavSection;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  meta: string;
  actionLabel: string;
}> = [
  {
    id: 'coaching',
    target: 'assessment',
    icon: Compass,
    title: '01. Diagnostic & Roadmap',
    description:
      'Begin with a 6-dimension evaluation covering confidence, vocabulary, structure, and persuasion to unlock your adaptive plan.',
    meta: 'Adaptive difficulty · Personal path',
    actionLabel: 'Try Assessment',
  },
  {
    id: 'speaking',
    target: 'public_speaking',
    icon: Mic,
    title: '02. Public Speaking Lab',
    description:
      'Deliver 1-minute, 2-minute, and impromptu talks with voice recording, transcription, pacing metrics, and filler-word detection.',
    meta: 'WPM tracking · Speech history',
    actionLabel: 'Open Speaking Lab',
  },
  {
    id: 'practice',
    target: 'simulator',
    icon: MessageSquare,
    title: '03. Conversation Simulator',
    description:
      'Practise job interviews, group discussions, polite disagreement, and difficult 1-on-1 conversations with off-stage coaching notes.',
    meta: '8 real-life scenarios · Voice & text',
    actionLabel: 'Launch Simulator',
  },
  {
    id: 'debate',
    target: 'debate',
    icon: ShieldCheck,
    title: '04. Debate & Daily Drills',
    description:
      'Sharpen critical reasoning against an opposing AI partner, master five daily expressions, and sustain your confidence streak.',
    meta: 'Debate partner · Vocabulary quizzes',
    actionLabel: 'Enter Debate Room',
  },
];

export const LandingScreen: React.FC<LandingScreenProps> = ({
  onGoogleSignIn,
  onEnterPreview,
  authLoading,
  authError,
  theme,
  onThemeChange,
}) => {
  const [confidenceFocus, setConfidenceFocus] = useState<ConfidenceFocusId>('keynote');
  const [pacerRunning, setPacerRunning] = useState(false);
  const [pacerTick, setPacerTick] = useState(0);
  const [openerDraft, setOpenerDraft] = useState(CONFIDENCE_FOCUSES.keynote.sampleWithFillers);

  const activeFocus = CONFIDENCE_FOCUSES[confidenceFocus];
  const openerFeedback = analyzeOpenerDraft(openerDraft, activeFocus.targetWpm);

  useEffect(() => {
    if (!pacerRunning) return;
    const id = window.setInterval(() => {
      setPacerTick((prev) => prev + 1);
    }, 320);
    return () => window.clearInterval(id);
  }, [pacerRunning]);

  const handleSelectFocus = (focusId: ConfidenceFocusId) => {
    setConfidenceFocus(focusId);
    setOpenerDraft(CONFIDENCE_FOCUSES[focusId].sampleWithFillers);
  };

  const currentPhaseLabel = pacerRunning
    ? PACER_PHASES[Math.floor(pacerTick / 5) % PACER_PHASES.length]
    : 'Steady Projection';

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="w-full bg-[var(--bg-surface)] border-b border-[var(--border-surface)]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-xl font-bold tracking-tight text-slate-950 dark:text-white font-display whitespace-nowrap shrink-0"
          >
            SpeakUp
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#assessment" className="hover:text-slate-950 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Assessment
            </a>
            <a href="#coaching" className="hover:text-slate-950 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              AI Coach
            </a>
            <a href="#speaking" className="hover:text-slate-950 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Public Speaking
            </a>
            <a href="#practice" className="hover:text-slate-950 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0">
              Simulations
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="px-4 py-2 text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {authLoading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split Section */}
        <section className="bg-slate-950 dark:bg-[#050811] text-white border-b border-[var(--border-surface)]">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium tracking-wide text-cyan-300">
                  Personal Communication Development · Voice, Clarity & Confidence
                </p>
                <ThemeSwitcher theme={theme} onChange={onThemeChange} />
              </div>

              <h1
                className="text-4xl lg:text-5xl font-bold tracking-tight leading-[1.1] font-display text-white"
                style={{ textWrap: 'balance' }}
              >
                Speak with calm authority in every room you enter.
              </h1>
              <p className="text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl">
                Measure your communication baseline, rehearse real-life conversations, eliminate
                filler words, and follow an adaptive roadmap tailored to your voice.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-rose-950/70 border border-rose-700/60 text-sm text-rose-100"
                >
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={authLoading}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-[var(--accent-fg)] shadow-[var(--accent-glow)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <span>{authLoading ? 'Connecting...' : 'Start With Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onEnterPreview('dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 dark:border-cyan-500/30 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Interactive Preview</span>
                </button>
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs text-slate-400">
                <span>6-Dimension Assessment</span>
                <span aria-hidden="true">·</span>
                <span>Speech Analysis</span>
                <span aria-hidden="true">·</span>
                <span>8 Life Simulators</span>
                <span aria-hidden="true">·</span>
                <span>AI Debate Sparring</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full rounded-xl border border-[var(--border-surface)] bg-slate-900/95 neon-card-accent p-6 lg:p-7 flex flex-col justify-between gap-5">
                {/* Top row: Title + Scenario selector */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/90">
                  <div>
                    <p className="text-xs font-medium text-cyan-300">Speaking Confidence Studio</p>
                    <h2 className="text-lg font-semibold text-white font-display mt-0.5">
                      {activeFocus.headline}
                    </h2>
                  </div>

                  <div
                    role="group"
                    aria-label="Speaking confidence focus"
                    className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-950/90 border border-slate-800"
                  >
                    {(Object.keys(CONFIDENCE_FOCUSES) as ConfidenceFocusId[]).map((focusId) => {
                      const isActive = confidenceFocus === focusId;
                      return (
                        <button
                          key={focusId}
                          type="button"
                          onClick={() => handleSelectFocus(focusId)}
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] shadow-[var(--accent-glow)]'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {CONFIDENCE_FOCUSES[focusId].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Center: Interactive Vocal Presence & Breath Pacer */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mb-2">
                    <span>Vocal Clarity &amp; Breath Rhythm</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono tabular-nums text-cyan-300">
                        {currentPhaseLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPacerRunning((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-950 hover:bg-slate-800 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        {pacerRunning ? (
                          <>
                            <Square className="w-3 h-3 text-cyan-300" />
                            <span>Stop Pacer</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 text-cyan-300" />
                            <span>Start Pacer</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <svg
                    viewBox="0 0 440 96"
                    className="w-full h-24 overflow-visible"
                    role="img"
                    aria-label={`Speaking cadence waveform for ${activeFocus.label}`}
                  >
                    <defs>
                      <linearGradient id="speakupWaveGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="var(--radar-stroke)" stopOpacity="0.45" />
                        <stop offset="50%" stopColor="var(--radar-stroke)" stopOpacity="1" />
                        <stop offset="100%" stopColor="var(--radar-dot)" stopOpacity="0.9" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1="48"
                      x2="440"
                      y2="48"
                      stroke="var(--radar-grid)"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    {activeFocus.waveform.map((heightPct, idx) => {
                      const waveDelta = pacerRunning
                        ? Math.sin((pacerTick + idx) * 0.65) * 18
                        : 0;
                      const adjustedPct = Math.max(18, Math.min(98, heightPct + waveDelta));
                      const barHeight = Math.max(12, (adjustedPct / 100) * 76);
                      const x = idx * 22 + 4;
                      const y = (96 - barHeight) / 2;
                      const isHighlighted =
                        pacerRunning && idx === pacerTick % activeFocus.waveform.length;
                      return (
                        <rect
                          key={idx}
                          x={x}
                          y={y}
                          width="12"
                          height={barHeight}
                          rx="6"
                          fill="url(#speakupWaveGrad)"
                          opacity={isHighlighted ? 1 : idx % 3 === 0 ? 0.92 : 0.68}
                          style={{ transition: 'height 220ms ease, y 220ms ease' }}
                        />
                      );
                    })}
                  </svg>

                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                    <span>Opening Breath</span>
                    <span>Thesis Anchor</span>
                    <span>Measured Close</span>
                  </div>
                </div>

                {/* Live Opener Tryout: Real deterministic filler & pace check */}
                <div className="space-y-3 pt-4 border-t border-slate-800/90">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="hero-opener-input"
                      className="text-xs font-semibold text-slate-200"
                    >
                      Live Opener Check (type or edit to spot filler words)
                    </label>
                    <button
                      type="button"
                      onClick={() => setOpenerDraft(activeFocus.polishedSample)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Compare Crisp Version</span>
                    </button>
                  </div>

                  <input
                    id="hero-opener-input"
                    type="text"
                    value={openerDraft}
                    onChange={(e) => setOpenerDraft(e.target.value)}
                    placeholder="Type an opening sentence to inspect pace and fillers..."
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-950 text-white placeholder:text-slate-500 border border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={
                        openerFeedback.totalFillerCount > 0
                          ? 'text-amber-300 font-medium'
                          : 'text-emerald-300 font-medium'
                      }
                    >
                      {openerFeedback.guidance}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {openerFeedback.wordCount} words · {openerFeedback.estimatedSeconds}s est.
                    </span>
                  </div>
                </div>

                {/* Bottom Metrics Row */}
                <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-800/70 sm:divide-x sm:divide-slate-800">
                  <div>
                    <p className="text-xs text-slate-400">Target Pace</p>
                    <p className="text-sm font-semibold text-white font-mono tabular-nums mt-0.5">
                      {activeFocus.cadence}
                    </p>
                  </div>
                  <div className="sm:pl-4">
                    <p className="text-xs text-slate-400">Pause Rhythm</p>
                    <p className="text-sm font-semibold text-white font-mono tabular-nums mt-0.5">
                      {activeFocus.pauseRule}
                    </p>
                  </div>
                  <div className="sm:pl-4">
                    <p className="text-xs text-slate-400">Filler Target</p>
                    <p className="text-sm font-semibold text-cyan-300 font-mono tabular-nums mt-0.5">
                      {activeFocus.fillerCap}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Pillars (Interactive Module Launchers) */}
        <section id="assessment" className="max-w-7xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl lg:text-3xl font-bold text-slate-950 dark:text-white font-display tracking-tight">
              A structured system for measurable growth
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-300 text-base leading-relaxed">
              Every practice session updates your personalized roadmap, builds daily consistency, and
              tracks tangible improvements in clarity and confidence. Click any pillar to launch it.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PILLAR_MODULES.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <button
                  key={pillar.id}
                  id={pillar.id}
                  type="button"
                  onClick={() => onEnterPreview(pillar.target)}
                  className="group text-left bg-[var(--bg-surface)] border border-[var(--border-surface)] hover:border-[var(--accent-text)] neon-card-accent rounded-xl p-6 flex flex-col justify-between transition-colors"
                >
                  <div>
                    <Icon className="w-5 h-5 text-[var(--accent-text)] mb-4" />
                    <h3 className="text-lg font-semibold text-slate-950 dark:text-white font-display">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {pillar.description}
                    </p>
                  </div>
                  <div className="mt-5 pt-3 border-t border-[var(--border-surface)] flex items-center justify-between gap-2 w-full">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {pillar.meta}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] whitespace-nowrap shrink-0">
                      <span>{pillar.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-surface)] bg-[var(--bg-surface)]">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>SpeakUp — Personal Communication &amp; Confidence Coaching</span>
          <button
            type="button"
            onClick={() => onEnterPreview('dashboard')}
            className="text-slate-700 dark:text-cyan-300 hover:underline font-medium underline-offset-4"
          >
            Try Interactive Preview Workspace
          </button>
        </div>
      </footer>
    </div>
  );
};
