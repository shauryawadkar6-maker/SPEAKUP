import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface RoadmapStep {
  id: string;
  title: string;
  module: 'coach' | 'public_speaking' | 'simulator' | 'debate' | 'vocabulary' | 'challenges';
  focusArea: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  description: string;
  completed: boolean;
}

export interface PracticeMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  feedbackNote?: string;
}

export interface PracticeMetrics {
  clarity?: number;
  structure?: number;
  vocabulary?: number;
  pace?: number;
  reasoning?: number;
  confidence?: number;
  fillerWordsCount?: number;
  wordsPerMinute?: number;
}

export interface PracticeFeedback {
  summary?: string;
  fillerWords?: string[];
  betterSentences?: Array<{ original: string; improved: string; reason: string }>;
  suggestions?: string[];
  recommendedExercise?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Communicator'),
  avatarUrl: text('avatar_url'),
  focusGoal: text('focus_goal').notNull().default('All-Round Mastery'),
  experienceLevel: text('experience_level').notNull().default('Intermediate'),
  dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(15),
  xp: integer('xp').notNull().default(0),
  streakDays: integer('streak_days').notNull().default(0),
  lastPracticeDate: text('last_practice_date'),
  assessmentCompleted: boolean('assessment_completed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const assessments = pgTable('assessments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  speakingConfidence: integer('speaking_confidence').notNull(),
  vocabulary: integer('vocabulary').notNull(),
  sentenceFormation: integer('sentence_formation').notNull(),
  conversationSkills: integer('conversation_skills').notNull(),
  publicSpeaking: integer('public_speaking').notNull(),
  opinionExpression: integer('opinion_expression').notNull(),
  overallScore: integer('overall_score').notNull(),
  sampleResponse: text('sample_response'),
  reportSummary: text('report_summary').notNull(),
  strengths: jsonb('strengths').$type<string[]>().notNull(),
  focusAreas: jsonb('focus_areas').$type<string[]>().notNull(),
  roadmap: jsonb('roadmap').$type<RoadmapStep[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const practiceSessions = pgTable('practice_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  moduleType: text('module_type').notNull(), // 'coach' | 'public_speaking' | 'simulator' | 'debate'
  title: text('title').notNull(),
  topic: text('topic').notNull(),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  transcript: text('transcript'),
  score: integer('score'),
  metrics: jsonb('metrics').$type<PracticeMetrics>(),
  feedback: jsonb('feedback').$type<PracticeFeedback>(),
  messages: jsonb('messages').$type<PracticeMessage[]>(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const challengeCompletions = pgTable('challenge_completions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  challengeId: text('challenge_id').notNull(),
  title: text('title').notNull(),
  difficulty: text('difficulty').notNull(),
  xpEarned: integer('xp_earned').notNull(),
  reflection: text('reflection'),
  completedDate: text('completed_date').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const vocabularyProgress = pgTable('vocabulary_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  wordId: text('word_id').notNull(),
  term: text('term').notNull(),
  masteryLevel: integer('mastery_level').notNull().default(1),
  timesReviewed: integer('times_reviewed').notNull().default(1),
  correctCount: integer('correct_count').notNull().default(0),
  lastReviewedAt: timestamp('last_reviewed_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  assessments: many(assessments),
  practiceSessions: many(practiceSessions),
  challengeCompletions: many(challengeCompletions),
  vocabularyProgress: many(vocabularyProgress),
}));

export const assessmentsRelations = relations(assessments, ({ one }) => ({
  user: one(users, {
    fields: [assessments.userId],
    references: [users.id],
  }),
}));

export const practiceSessionsRelations = relations(practiceSessions, ({ one }) => ({
  user: one(users, {
    fields: [practiceSessions.userId],
    references: [users.id],
  }),
}));

export const challengeCompletionsRelations = relations(challengeCompletions, ({ one }) => ({
  user: one(users, {
    fields: [challengeCompletions.userId],
    references: [users.id],
  }),
}));

export const vocabularyProgressRelations = relations(vocabularyProgress, ({ one }) => ({
  user: one(users, {
    fields: [vocabularyProgress.userId],
    references: [users.id],
  }),
}));
