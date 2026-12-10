import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  assessments,
  challengeCompletions,
  practiceSessions,
  users,
  vocabularyProgress,
  type PracticeFeedback,
  type PracticeMessage,
  type PracticeMetrics,
  type RoadmapStep,
} from './schema.ts';
import {
  calculateStreakUpdate,
  getTodayIsoDate,
} from '../utils/communicationLogic.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  avatarUrl?: string,
) {
  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName || email.split('@')[0] || 'Communicator',
        avatarUrl: avatarUrl || null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName?: string;
    focusGoal?: string;
    experienceLevel?: string;
    dailyGoalMinutes?: number;
  },
) {
  try {
    const result = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to update user profile:', error);
    throw new Error('Failed to update profile settings.', { cause: error });
  }
}

export async function getDashboardSnapshot(uid: string) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) {
      return null;
    }

    const user = userRows[0];

    const [latestAssessments, sessions, challenges, vocabRows] = await Promise.all([
      db
        .select()
        .from(assessments)
        .where(eq(assessments.userId, user.id))
        .orderBy(desc(assessments.createdAt))
        .limit(1),
      db
        .select()
        .from(practiceSessions)
        .where(eq(practiceSessions.userId, user.id))
        .orderBy(desc(practiceSessions.createdAt))
        .limit(40),
      db
        .select()
        .from(challengeCompletions)
        .where(eq(challengeCompletions.userId, user.id))
        .orderBy(desc(challengeCompletions.createdAt))
        .limit(50),
      db
        .select()
        .from(vocabularyProgress)
        .where(eq(vocabularyProgress.userId, user.id))
        .orderBy(desc(vocabularyProgress.lastReviewedAt)),
    ]);

    return {
      user,
      assessment: latestAssessments[0] || null,
      sessions,
      challenges,
      vocabulary: vocabRows,
    };
  } catch (error) {
    console.error('Failed to load dashboard snapshot:', error);
    throw new Error('Unable to load your coaching workspace data.', { cause: error });
  }
}

export async function saveAssessmentAndUpdateUser(
  uid: string,
  payload: {
    speakingConfidence: number;
    vocabulary: number;
    sentenceFormation: number;
    conversationSkills: number;
    publicSpeaking: number;
    opinionExpression: number;
    overallScore: number;
    sampleResponse: string;
    reportSummary: string;
    strengths: string[];
    focusAreas: string[];
    roadmap: RoadmapStep[];
  },
) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) {
      throw new Error('User record not found');
    }

    const user = userRows[0];
    const today = getTodayIsoDate();
    const nextStreak = calculateStreakUpdate(
      user.lastPracticeDate,
      today,
      user.streakDays,
    );

    const [saved] = await db
      .insert(assessments)
      .values({
        userId: user.id,
        ...payload,
      })
      .returning();

    const [updatedUser] = await db
      .update(users)
      .set({
        assessmentCompleted: true,
        xp: user.xp + 60,
        streakDays: nextStreak,
        lastPracticeDate: today,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return { assessment: saved, user: updatedUser };
  } catch (error) {
    console.error('Failed to save assessment:', error);
    throw new Error('Unable to save assessment results.', { cause: error });
  }
}

export async function toggleRoadmapStep(uid: string, stepId: string, completed: boolean) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) return null;
    const user = userRows[0];

    const latest = await db
      .select()
      .from(assessments)
      .where(eq(assessments.userId, user.id))
      .orderBy(desc(assessments.createdAt))
      .limit(1);

    if (latest.length === 0) return null;

    const updatedRoadmap = latest[0].roadmap.map((step) =>
      step.id === stepId ? { ...step, completed } : step,
    );

    const [updated] = await db
      .update(assessments)
      .set({ roadmap: updatedRoadmap })
      .where(eq(assessments.id, latest[0].id))
      .returning();

    return updated;
  } catch (error) {
    console.error('Failed to update roadmap step:', error);
    throw new Error('Unable to update roadmap progress.', { cause: error });
  }
}

export async function createPracticeSession(
  uid: string,
  payload: {
    moduleType: 'coach' | 'public_speaking' | 'simulator' | 'debate';
    title: string;
    topic: string;
    durationSeconds: number;
    transcript?: string;
    score?: number;
    metrics?: PracticeMetrics;
    feedback?: PracticeFeedback;
    messages?: PracticeMessage[];
    xpEarned?: number;
  },
) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) {
      throw new Error('User not found');
    }

    const user = userRows[0];
    const today = getTodayIsoDate();
    const nextStreak = calculateStreakUpdate(
      user.lastPracticeDate,
      today,
      user.streakDays,
    );
    const xpAward = payload.xpEarned ?? 40;

    const [session] = await db
      .insert(practiceSessions)
      .values({
        userId: user.id,
        moduleType: payload.moduleType,
        title: payload.title,
        topic: payload.topic,
        durationSeconds: payload.durationSeconds,
        transcript: payload.transcript ?? null,
        score: payload.score ?? null,
        metrics: payload.metrics ?? null,
        feedback: payload.feedback ?? null,
        messages: payload.messages ?? null,
      })
      .returning();

    const [updatedUser] = await db
      .update(users)
      .set({
        xp: user.xp + xpAward,
        streakDays: nextStreak,
        lastPracticeDate: today,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return { session, user: updatedUser };
  } catch (error) {
    console.error('Failed to save practice session:', error);
    throw new Error('Unable to save practice session.', { cause: error });
  }
}

export async function recordChallengeCompletion(
  uid: string,
  payload: {
    challengeId: string;
    title: string;
    difficulty: string;
    xpEarned: number;
    reflection?: string;
  },
) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) {
      throw new Error('User not found');
    }

    const user = userRows[0];
    const today = getTodayIsoDate();
    const nextStreak = calculateStreakUpdate(
      user.lastPracticeDate,
      today,
      user.streakDays,
    );

    const [completion] = await db
      .insert(challengeCompletions)
      .values({
        userId: user.id,
        challengeId: payload.challengeId,
        title: payload.title,
        difficulty: payload.difficulty,
        xpEarned: payload.xpEarned,
        reflection: payload.reflection ?? null,
        completedDate: today,
      })
      .returning();

    const [updatedUser] = await db
      .update(users)
      .set({
        xp: user.xp + payload.xpEarned,
        streakDays: nextStreak,
        lastPracticeDate: today,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return { completion, user: updatedUser };
  } catch (error) {
    console.error('Failed to record challenge completion:', error);
    throw new Error('Unable to record challenge completion.', { cause: error });
  }
}

export async function recordVocabularyReview(
  uid: string,
  payload: {
    wordId: string;
    term: string;
    correct: boolean;
  },
) {
  try {
    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (userRows.length === 0) {
      throw new Error('User not found');
    }

    const user = userRows[0];
    const today = getTodayIsoDate();
    const nextStreak = calculateStreakUpdate(
      user.lastPracticeDate,
      today,
      user.streakDays,
    );

    const existing = await db
      .select()
      .from(vocabularyProgress)
      .where(
        and(
          eq(vocabularyProgress.userId, user.id),
          eq(vocabularyProgress.wordId, payload.wordId),
        ),
      )
      .limit(1);

    let vocabRecord;
    if (existing.length > 0) {
      const current = existing[0];
      const nextMastery = payload.correct
        ? Math.min(5, current.masteryLevel + 1)
        : Math.max(1, current.masteryLevel);
      const [updated] = await db
        .update(vocabularyProgress)
        .set({
          masteryLevel: nextMastery,
          timesReviewed: current.timesReviewed + 1,
          correctCount: current.correctCount + (payload.correct ? 1 : 0),
          lastReviewedAt: new Date(),
        })
        .where(eq(vocabularyProgress.id, current.id))
        .returning();
      vocabRecord = updated;
    } else {
      const [inserted] = await db
        .insert(vocabularyProgress)
        .values({
          userId: user.id,
          wordId: payload.wordId,
          term: payload.term,
          masteryLevel: payload.correct ? 2 : 1,
          timesReviewed: 1,
          correctCount: payload.correct ? 1 : 0,
        })
        .returning();
      vocabRecord = inserted;
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        xp: user.xp + (payload.correct ? 15 : 5),
        streakDays: nextStreak,
        lastPracticeDate: today,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return { vocabulary: vocabRecord, user: updatedUser };
  } catch (error) {
    console.error('Failed to record vocabulary review:', error);
    throw new Error('Unable to save vocabulary progress.', { cause: error });
  }
}
