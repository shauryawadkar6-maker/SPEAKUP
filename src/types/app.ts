import type {
  PracticeFeedback,
  PracticeMessage,
  PracticeMetrics,
  RoadmapStep,
} from '../db/schema.ts';

export type ThemeMode = 'neon' | 'dark' | 'light';

export type NavSection =
  | 'dashboard'
  | 'assessment'
  | 'coach'
  | 'public_speaking'
  | 'simulator'
  | 'challenges'
  | 'vocabulary'
  | 'debate'
  | 'roadmap'
  | 'profile';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  focusGoal: string;
  experienceLevel: string;
  dailyGoalMinutes: number;
  xp: number;
  streakDays: number;
  lastPracticeDate: string | null;
  assessmentCompleted: boolean;
}

export interface AssessmentRecord {
  id: number;
  speakingConfidence: number;
  vocabulary: number;
  sentenceFormation: number;
  conversationSkills: number;
  publicSpeaking: number;
  opinionExpression: number;
  overallScore: number;
  sampleResponse: string | null;
  reportSummary: string;
  strengths: string[];
  focusAreas: string[];
  roadmap: RoadmapStep[];
  createdAt: string;
}

export interface PracticeSessionRecord {
  id: number;
  moduleType: 'coach' | 'public_speaking' | 'simulator' | 'debate';
  title: string;
  topic: string;
  durationSeconds: number;
  transcript: string | null;
  score: number | null;
  metrics: PracticeMetrics | null;
  feedback: PracticeFeedback | null;
  messages: PracticeMessage[] | null;
  createdAt: string;
}

export interface ChallengeCompletionRecord {
  id: number;
  challengeId: string;
  title: string;
  difficulty: string;
  xpEarned: number;
  reflection: string | null;
  completedDate: string;
  createdAt: string;
}

export interface VocabularyProgressRecord {
  id: number;
  wordId: string;
  term: string;
  masteryLevel: number;
  timesReviewed: number;
  correctCount: number;
  lastReviewedAt: string;
}

export interface WorkspaceSnapshot {
  user: UserProfile;
  assessment: AssessmentRecord | null;
  sessions: PracticeSessionRecord[];
  challenges: ChallengeCompletionRecord[];
  vocabulary: VocabularyProgressRecord[];
}
