import type { RoadmapStep } from '../db/schema.ts';

export interface SkillScores {
  speakingConfidence: number;
  vocabulary: number;
  sentenceFormation: number;
  conversationSkills: number;
  publicSpeaking: number;
  opinionExpression: number;
}

export interface SpeechMetricsAnalysis {
  wordCount: number;
  sentenceCount: number;
  wordsPerMinute: number;
  fillerWords: Array<{ word: string; count: number }>;
  totalFillerCount: number;
  fillerRatePercent: number;
  paceLabel: 'Measured' | 'Balanced' | 'Brisk';
}

const FILLER_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'um', regex: /\bum+\b/gi },
  { label: 'uh', regex: /\buh+\b/gi },
  { label: 'like', regex: /\blike\b/gi },
  { label: 'you know', regex: /\byou know\b/gi },
  { label: 'basically', regex: /\bbasically\b/gi },
  { label: 'actually', regex: /\bactually\b/gi },
  { label: 'literally', regex: /\bliterally\b/gi },
  { label: 'kind of', regex: /\bkind of\b/gi },
  { label: 'sort of', regex: /\bsort of\b/gi },
];

export function analyzeSpeechMetrics(
  transcript: string,
  durationSeconds: number,
): SpeechMetricsAnalysis {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      wordsPerMinute: 0,
      fillerWords: [],
      totalFillerCount: 0,
      fillerRatePercent: 0,
      paceLabel: 'Balanced',
    };
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const sentences = cleaned.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const sentenceCount = Math.max(1, sentences.length);

  const effectiveMinutes = Math.max(durationSeconds, 10) / 60;
  const wordsPerMinute = Math.round(wordCount / effectiveMinutes);

  const fillerWords: Array<{ word: string; count: number }> = [];
  let totalFillerCount = 0;

  for (const pattern of FILLER_PATTERNS) {
    const matches = cleaned.match(pattern.regex);
    if (matches && matches.length > 0) {
      fillerWords.push({ word: pattern.label, count: matches.length });
      totalFillerCount += matches.length;
    }
  }

  const fillerRatePercent =
    wordCount > 0 ? Number(((totalFillerCount / wordCount) * 100).toFixed(1)) : 0;

  let paceLabel: 'Measured' | 'Balanced' | 'Brisk' = 'Balanced';
  if (wordsPerMinute > 0 && wordsPerMinute < 115) {
    paceLabel = 'Measured';
  } else if (wordsPerMinute > 165) {
    paceLabel = 'Brisk';
  }

  return {
    wordCount,
    sentenceCount,
    wordsPerMinute,
    fillerWords,
    totalFillerCount,
    fillerRatePercent,
    paceLabel,
  };
}

export function getTodayIsoDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function calculateStreakUpdate(
  lastPracticeDate: string | null | undefined,
  todayDate: string,
  currentStreak: number,
): number {
  if (!lastPracticeDate) {
    return 1;
  }
  if (lastPracticeDate === todayDate) {
    return Math.max(1, currentStreak);
  }
  const last = new Date(`${lastPracticeDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayDate}T00:00:00Z`).getTime();
  const diffDays = Math.round((today - last) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return currentStreak + 1;
  }
  return 1;
}

export function computeOverallScore(scores: SkillScores): number {
  const values = [
    scores.speakingConfidence,
    scores.vocabulary,
    scores.sentenceFormation,
    scores.conversationSkills,
    scores.publicSpeaking,
    scores.opinionExpression,
  ];
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / values.length);
}

export function getDifficultyForScore(
  score: number,
): 'Foundation' | 'Intermediate' | 'Advanced' {
  if (score < 55) return 'Foundation';
  if (score < 76) return 'Intermediate';
  return 'Advanced';
}

export function computeAdaptiveRoadmap(
  scores: SkillScores,
  completedIds: string[] = [],
): RoadmapStep[] {
  const candidates: Array<{
    id: string;
    score: number;
    title: string;
    module: RoadmapStep['module'];
    focusArea: string;
    estimatedMinutes: number;
    description: string;
  }> = [
    {
      id: 'roadmap-confidence',
      score: scores.speakingConfidence,
      title: 'Daily 30-Second Confidence Sprint',
      module: 'challenges',
      focusArea: 'Speaking Confidence',
      estimatedMinutes: 5,
      description:
        'Build effortless vocal presence by completing structured daily confidence prompts with steady pacing.',
    },
    {
      id: 'roadmap-sentence',
      score: scores.sentenceFormation,
      title: 'Clarity & Concise Sentence Framing',
      module: 'coach',
      focusArea: 'Sentence Formation',
      estimatedMinutes: 10,
      description:
        'Practise converting sprawling thoughts into crisp, high-impact sentences with real-time structural feedback.',
    },
    {
      id: 'roadmap-vocabulary',
      score: scores.vocabulary,
      title: 'Precision Expression & Daily Idioms',
      module: 'vocabulary',
      focusArea: 'Vocabulary',
      estimatedMinutes: 8,
      description:
        'Master five practical, natural expressions daily and apply them directly in workplace and social contexts.',
    },
    {
      id: 'roadmap-conversation',
      score: scores.conversationSkills,
      title: 'Real-Life Dialogue & Active Listening',
      module: 'simulator',
      focusArea: 'Conversation Skills',
      estimatedMinutes: 12,
      description:
        'Rehearse realistic conversations—from networking introductions to navigating difficult discussions.',
    },
    {
      id: 'roadmap-public-speaking',
      score: scores.publicSpeaking,
      title: 'Impromptu 2-Minute Stage Delivery',
      module: 'public_speaking',
      focusArea: 'Public Speaking',
      estimatedMinutes: 10,
      description:
        'Deliver timed speeches without scripts while eliminating filler words and tightening your opening hook.',
    },
    {
      id: 'roadmap-opinion',
      score: scores.opinionExpression,
      title: 'Structured Persuasion & Counterarguments',
      module: 'debate',
      focusArea: 'Opinion Expression',
      estimatedMinutes: 12,
      description:
        'Defend nuanced positions with clear claims, evidence, and calm rebuttals against an opposing partner.',
    },
  ];

  // Prioritize the lowest-scoring dimensions first so the path targets immediate growth
  const sorted = [...candidates].sort((a, b) => a.score - b.score);

  return sorted.map((item) => ({
    id: item.id,
    title: item.title,
    module: item.module,
    focusArea: item.focusArea,
    difficulty: getDifficultyForScore(item.score),
    estimatedMinutes: item.estimatedMinutes,
    description: item.description,
    completed: completedIds.includes(item.id),
  }));
}

export interface AchievementBadge {
  id: string;
  name: string;
  criteria: string;
  unlocked: boolean;
  progressPercent: number;
}

export function computeBadges(stats: {
  xp: number;
  streakDays: number;
  completedChallenges: number;
  speechSessions: number;
  debateSessions: number;
  simulatorSessions: number;
  vocabMastered: number;
}): AchievementBadge[] {
  const clampPct = (val: number, target: number) =>
    Math.min(100, Math.round((val / target) * 100));

  return [
    {
      id: 'first-voice',
      name: 'First Resonance',
      criteria: 'Complete 1 speech or coaching session',
      unlocked: stats.speechSessions >= 1,
      progressPercent: clampPct(stats.speechSessions, 1),
    },
    {
      id: 'streak-3',
      name: 'Steady Cadence',
      criteria: 'Maintain a 3-day practice streak',
      unlocked: stats.streakDays >= 3,
      progressPercent: clampPct(stats.streakDays, 3),
    },
    {
      id: 'challenger-5',
      name: 'Bold Voice',
      criteria: 'Complete 5 confidence challenges',
      unlocked: stats.completedChallenges >= 5,
      progressPercent: clampPct(stats.completedChallenges, 5),
    },
    {
      id: 'vocab-10',
      name: 'Articulate Mind',
      criteria: 'Review 10 expressions in Vocabulary Lab',
      unlocked: stats.vocabMastered >= 10,
      progressPercent: clampPct(stats.vocabMastered, 10),
    },
    {
      id: 'simulator-3',
      name: 'Social Fluency',
      criteria: 'Complete 3 conversation simulations',
      unlocked: stats.simulatorSessions >= 3,
      progressPercent: clampPct(stats.simulatorSessions, 3),
    },
    {
      id: 'debate-3',
      name: 'Sharp Advocate',
      criteria: 'Complete 3 AI debate rounds',
      unlocked: stats.debateSessions >= 3,
      progressPercent: clampPct(stats.debateSessions, 3),
    },
  ];
}

export interface DailyReportPoint {
  date: string;
  label: string;
  minutes: number;
  sessions: number;
  xp: number;
}

export function computeWeeklyReport(
  sessions: Array<{
    createdAt: string | Date | null;
    durationSeconds: number;
    score?: number | null;
    moduleType: string;
  }>,
  challenges: Array<{ completedDate: string; xpEarned: number }>,
  referenceDate = new Date(),
): {
  dailyPoints: DailyReportPoint[];
  weeklyMinutes: number;
  monthlyMinutes: number;
  averageScore: number | null;
} {
  const dailyPoints: DailyReportPoint[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const refUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
  );

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(refUtc - offset * 86400000);
    const iso = d.toISOString().slice(0, 10);
    dailyPoints.push({
      date: iso,
      label: dayNames[d.getUTCDay()],
      minutes: 0,
      sessions: 0,
      xp: 0,
    });
  }

  let weeklySeconds = 0;
  let monthlySeconds = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  const thirtyDaysAgo = refUtc - 29 * 86400000;
  const sevenDaysAgo = refUtc - 6 * 86400000;

  for (const s of sessions) {
    if (!s.createdAt) continue;
    const dt = new Date(s.createdAt);
    const dayUtc = Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    const iso = dt.toISOString().slice(0, 10);

    if (dayUtc >= thirtyDaysAgo && dayUtc <= refUtc) {
      monthlySeconds += s.durationSeconds || 0;
    }
    if (dayUtc >= sevenDaysAgo && dayUtc <= refUtc) {
      weeklySeconds += s.durationSeconds || 0;
    }
    if (typeof s.score === 'number') {
      scoreSum += s.score;
      scoreCount += 1;
    }

    const pt = dailyPoints.find((p) => p.date === iso);
    if (pt) {
      pt.sessions += 1;
      pt.minutes += Math.max(1, Math.round((s.durationSeconds || 60) / 60));
      pt.xp += 35;
    }
  }

  for (const c of challenges) {
    const pt = dailyPoints.find((p) => p.date === c.completedDate);
    if (pt) {
      pt.xp += c.xpEarned;
      pt.minutes += 3;
    }
  }

  return {
    dailyPoints,
    weeklyMinutes: Math.round(weeklySeconds / 60),
    monthlyMinutes: Math.round(monthlySeconds / 60),
    averageScore: scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null,
  };
}

export function parseDurationLabelSeconds(label: string): number {
  const match = label.trim().toLowerCase().match(/^(\d+)\s*(sec|s|min|m)/);
  if (!match) return 60;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return 60;
  return match[2].startsWith('m') ? value * 60 : value;
}

export interface OpenerDraftFeedback {
  wordCount: number;
  estimatedSeconds: number;
  fillerWords: Array<{ word: string; count: number }>;
  totalFillerCount: number;
  guidance: string;
}

export function analyzeOpenerDraft(text: string, targetWpm = 140): OpenerDraftFeedback {
  const metrics = analyzeSpeechMetrics(text, 60);
  if (metrics.wordCount === 0) {
    return {
      wordCount: 0,
      estimatedSeconds: 0,
      fillerWords: [],
      totalFillerCount: 0,
      guidance: 'Type or load a sample sentence to check pacing and spot filler words live.',
    };
  }

  const safeWpm = Math.max(80, targetWpm);
  const estimatedSeconds = Math.max(1, Math.round((metrics.wordCount / safeWpm) * 60));

  let guidance: string;
  if (metrics.totalFillerCount > 0) {
    const spotted = metrics.fillerWords.map((f) => `"${f.word}"`).join(', ');
    guidance = `Spotted ${metrics.totalFillerCount} filler${metrics.totalFillerCount === 1 ? '' : 's'} (${spotted}). Replace with a silent breath.`;
  } else if (metrics.wordCount < 6) {
    guidance = 'Add a few more words (aim for 10–25 words) to test full-sentence cadence.';
  } else {
    guidance = `Clean, filler-free delivery — ${estimatedSeconds}s at ${safeWpm} wpm.`;
  }

  return {
    wordCount: metrics.wordCount,
    estimatedSeconds,
    fillerWords: metrics.fillerWords,
    totalFillerCount: metrics.totalFillerCount,
    guidance,
  };
}
