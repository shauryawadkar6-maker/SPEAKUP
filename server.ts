import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createPracticeSession,
  getDashboardSnapshot,
  getOrCreateUser,
  recordChallengeCompletion,
  recordVocabularyReview,
  saveAssessmentAndUpdateUser,
  toggleRoadmapStep,
  updateUserProfile,
} from './src/db/queries.ts';
import {
  AiServiceError,
  coachConversationTurn,
  debatePartnerTurn,
  evaluateAssessmentWithAI,
  evaluatePublicSpeechWithAI,
  generateDailyConversationTopic,
  isAiConfigured,
  simulatorConversationTurn,
  synthesizeSpeechWithAI,
  transcribeAudioWithAI,
} from './src/lib/gemini.ts';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

function sendApiError(res: express.Response, error: unknown, fallbackMessage: string) {
  if (error instanceof AiServiceError) {
    res.status(error.statusCode).json({
      error: error.message,
      requiresApiKey: error.requiresApiKey,
    });
    return;
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  res.status(500).json({ error: message });
}

// Non-sensitive service readiness endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: isAiConfigured(),
  });
});

// Authenticated User & Progress Endpoints (PostgreSQL via Drizzle)
app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = req.user!.name as string | undefined;
    const picture = req.user!.picture as string | undefined;

    await getOrCreateUser(uid, email, name, picture);
    const snapshot = await getDashboardSnapshot(uid);
    res.json(snapshot);
  } catch (error) {
    sendApiError(res, error, 'Failed to load user workspace.');
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { displayName, focusGoal, experienceLevel, dailyGoalMinutes } = req.body ?? {};
    if (displayName !== undefined && String(displayName).trim().length < 2) {
      res.status(400).json({ error: 'Display name must be at least 2 characters.' });
      return;
    }
    const updated = await updateUserProfile(req.user!.uid, {
      ...(displayName !== undefined ? { displayName: String(displayName).trim() } : {}),
      ...(focusGoal !== undefined ? { focusGoal: String(focusGoal) } : {}),
      ...(experienceLevel !== undefined ? { experienceLevel: String(experienceLevel) } : {}),
      ...(dailyGoalMinutes !== undefined ? { dailyGoalMinutes: Number(dailyGoalMinutes) } : {}),
    });
    res.json({ user: updated });
  } catch (error) {
    sendApiError(res, error, 'Failed to update profile settings.');
  }
});

app.post('/api/assessment/submit', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { ratings, sampleResponse, focusGoal } = req.body ?? {};
    if (!ratings || !sampleResponse || String(sampleResponse).trim().length < 20) {
      res.status(400).json({
        error: 'Please complete all ratings and write at least 20 characters in your baseline response.',
      });
      return;
    }

    const evaluation = await evaluateAssessmentWithAI({
      ratings,
      sampleResponse: String(sampleResponse).trim(),
      focusGoal: String(focusGoal || 'All-Round Mastery'),
    });

    const saved = await saveAssessmentAndUpdateUser(req.user!.uid, {
      ...evaluation.scores,
      overallScore: evaluation.overallScore,
      sampleResponse: String(sampleResponse).trim(),
      reportSummary: evaluation.reportSummary,
      strengths: evaluation.strengths,
      focusAreas: evaluation.focusAreas,
      roadmap: evaluation.roadmap,
    });

    res.json(saved);
  } catch (error) {
    sendApiError(res, error, 'Failed to evaluate and save assessment.');
  }
});

app.post('/api/roadmap/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { stepId, completed } = req.body ?? {};
    if (!stepId) {
      res.status(400).json({ error: 'stepId is required.' });
      return;
    }
    const updated = await toggleRoadmapStep(req.user!.uid, String(stepId), Boolean(completed));
    res.json({ assessment: updated });
  } catch (error) {
    sendApiError(res, error, 'Failed to update roadmap progress.');
  }
});

// Daily Topic & AI Coach
app.post('/api/ai/daily-topic', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { focusGoal } = req.body ?? {};
    const topic = await generateDailyConversationTopic(String(focusGoal || 'Confidence & Clarity'));
    res.json(topic);
  } catch (error) {
    sendApiError(res, error, 'Failed to generate daily topic.');
  }
});

app.post('/api/ai/coach', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { topic, history, userMessage, focusGoal, saveSession, durationSeconds } = req.body ?? {};
    if (!userMessage || String(userMessage).trim().length === 0) {
      res.status(400).json({ error: 'Please enter or record a message first.' });
      return;
    }

    const result = await coachConversationTurn({
      topic: String(topic || 'Everyday Professional Clarity'),
      history: Array.isArray(history) ? history : [],
      userMessage: String(userMessage).trim(),
      focusGoal: String(focusGoal || 'All-Round Mastery'),
    });

    let savedRecord = null;
    if (saveSession) {
      const updatedMessages = [
        ...(Array.isArray(history) ? history : []),
        {
          role: 'user' as const,
          content: String(userMessage).trim(),
          timestamp: new Date().toISOString(),
        },
        {
          role: 'assistant' as const,
          content: result.reply,
          timestamp: new Date().toISOString(),
          feedbackNote: result.evaluation,
        },
      ];
      savedRecord = await createPracticeSession(req.user!.uid, {
        moduleType: 'coach',
        title: `AI Coach: ${String(topic || 'Conversation Practice')}`,
        topic: String(topic || 'Conversation Practice'),
        durationSeconds: Number(durationSeconds || 120),
        score: result.score,
        metrics: {
          clarity: result.score,
          fillerWordsCount: result.localMetrics.totalFillerCount,
          wordsPerMinute: result.localMetrics.wordsPerMinute,
        },
        feedback: {
          summary: result.evaluation,
          fillerWords: result.fillerWordsDetected,
          betterSentences: result.improvedSentences,
          recommendedExercise: result.recommendedExercise,
        },
        messages: updatedMessages,
        xpEarned: 35,
      });
    }

    res.json({
      ...result,
      ...(savedRecord ? { savedSession: savedRecord.session, user: savedRecord.user } : {}),
    });
  } catch (error) {
    sendApiError(res, error, 'AI Coach could not process your turn.');
  }
});

// Public Speaking Evaluation & History
app.post('/api/ai/public-speaking', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { topic, transcript, durationSeconds, challengeType } = req.body ?? {};
    if (!transcript || String(transcript).trim().length < 15) {
      res.status(400).json({
        error: 'Please record or enter at least a few sentences (15+ characters) before requesting feedback.',
      });
      return;
    }

    const analysis = await evaluatePublicSpeechWithAI({
      topic: String(topic || 'Impromptu Talk'),
      transcript: String(transcript).trim(),
      durationSeconds: Number(durationSeconds || 60),
      challengeType: String(challengeType || '1-Minute Challenge'),
    });

    const saved = await createPracticeSession(req.user!.uid, {
      moduleType: 'public_speaking',
      title: String(challengeType || 'Public Speaking Practice'),
      topic: String(topic || 'Impromptu Talk'),
      durationSeconds: Number(durationSeconds || 60),
      transcript: String(transcript).trim(),
      score: analysis.overallScore,
      metrics: {
        clarity: analysis.clarity,
        structure: analysis.structure,
        vocabulary: analysis.vocabulary,
        pace: analysis.pace,
        fillerWordsCount: analysis.localMetrics.totalFillerCount,
        wordsPerMinute: analysis.localMetrics.wordsPerMinute,
      },
      feedback: {
        summary: analysis.summary,
        fillerWords: analysis.fillerWords,
        betterSentences: analysis.betterSentences,
        suggestions: analysis.suggestions,
        recommendedExercise: analysis.recommendedExercise,
      },
      xpEarned: 55,
    });

    res.json({
      analysis,
      session: saved.session,
      user: saved.user,
    });
  } catch (error) {
    sendApiError(res, error, 'Failed to evaluate public speaking session.');
  }
});

// Real-Life Conversation Simulator
app.post('/api/ai/simulator', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      scenarioTitle,
      partnerRole,
      setting,
      objective,
      history,
      userMessage,
      finishAndEvaluate,
      durationSeconds,
    } = req.body ?? {};

    if (!userMessage || String(userMessage).trim().length === 0) {
      res.status(400).json({ error: 'Please write or speak your response first.' });
      return;
    }

    const result = await simulatorConversationTurn({
      scenarioTitle: String(scenarioTitle),
      partnerRole: String(partnerRole),
      setting: String(setting),
      objective: String(objective),
      history: Array.isArray(history) ? history : [],
      userMessage: String(userMessage).trim(),
      finishAndEvaluate: Boolean(finishAndEvaluate),
    });

    if (finishAndEvaluate && result.evaluation) {
      const saved = await createPracticeSession(req.user!.uid, {
        moduleType: 'simulator',
        title: String(scenarioTitle),
        topic: String(objective),
        durationSeconds: Number(durationSeconds || 180),
        score: result.evaluation.overallScore,
        metrics: {
          confidence: result.evaluation.confidence,
          clarity: result.evaluation.clarity,
        },
        feedback: {
          summary: result.evaluation.summary,
          suggestions: result.evaluation.suggestions,
          betterSentences: result.evaluation.betterSentences,
        },
        messages: history,
        xpEarned: 60,
      });

      res.json({
        ...result,
        session: saved.session,
        user: saved.user,
      });
      return;
    }

    res.json(result);
  } catch (error) {
    sendApiError(res, error, 'Conversation simulator failed.');
  }
});

// AI Debate Partner
app.post('/api/ai/debate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { topic, history, userArgument, finishAndEvaluate, durationSeconds } = req.body ?? {};
    if (!userArgument || String(userArgument).trim().length < 10) {
      res.status(400).json({
        error: 'Please enter a substantive argument (at least 10 characters).',
      });
      return;
    }

    const result = await debatePartnerTurn({
      topic: String(topic),
      history: Array.isArray(history) ? history : [],
      userArgument: String(userArgument).trim(),
      finishAndEvaluate: Boolean(finishAndEvaluate),
    });

    if (finishAndEvaluate && result.evaluation) {
      const saved = await createPracticeSession(req.user!.uid, {
        moduleType: 'debate',
        title: `Debate: ${String(topic)}`,
        topic: String(topic),
        durationSeconds: Number(durationSeconds || 240),
        score: result.evaluation.overallScore,
        metrics: {
          reasoning: result.evaluation.reasoning,
          clarity: result.evaluation.clarity,
        },
        feedback: {
          summary: result.evaluation.summary,
          suggestions: result.evaluation.suggestions,
        },
        messages: history,
        xpEarned: 70,
      });

      res.json({
        ...result,
        session: saved.session,
        user: saved.user,
      });
      return;
    }

    res.json(result);
  } catch (error) {
    sendApiError(res, error, 'Debate partner failed.');
  }
});

// Audio Transcription & TTS
app.post('/api/ai/transcribe', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { audioBase64, mimeType } = req.body ?? {};
    if (!audioBase64 || !mimeType) {
      res.status(400).json({ error: 'Audio data and mimeType are required.' });
      return;
    }
    const transcript = await transcribeAudioWithAI(String(audioBase64), String(mimeType));
    res.json({ transcript });
  } catch (error) {
    sendApiError(res, error, 'Failed to transcribe audio.');
  }
});

app.post('/api/ai/tts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { text, voiceName } = req.body ?? {};
    if (!text || String(text).trim().length === 0) {
      res.status(400).json({ error: 'Text is required for voice playback.' });
      return;
    }
    const audioBase64 = await synthesizeSpeechWithAI(
      String(text).slice(0, 1200),
      String(voiceName || 'Kore'),
    );
    res.json({ audioBase64, mimeType: 'audio/wav' });
  } catch (error) {
    sendApiError(res, error, 'Voice synthesis failed.');
  }
});

// Challenges & Vocabulary Persistence
app.post('/api/challenges/complete', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { challengeId, title, difficulty, xpEarned, reflection } = req.body ?? {};
    if (!challengeId || !title) {
      res.status(400).json({ error: 'challengeId and title are required.' });
      return;
    }
    const result = await recordChallengeCompletion(req.user!.uid, {
      challengeId: String(challengeId),
      title: String(title),
      difficulty: String(difficulty || 'Foundation'),
      xpEarned: Number(xpEarned || 50),
      reflection: reflection ? String(reflection) : undefined,
    });
    res.json(result);
  } catch (error) {
    sendApiError(res, error, 'Failed to record challenge completion.');
  }
});

app.post('/api/vocabulary/review', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { wordId, term, correct } = req.body ?? {};
    if (!wordId || !term) {
      res.status(400).json({ error: 'wordId and term are required.' });
      return;
    }
    const result = await recordVocabularyReview(req.user!.uid, {
      wordId: String(wordId),
      term: String(term),
      correct: Boolean(correct),
    });
    res.json(result);
  } catch (error) {
    sendApiError(res, error, 'Failed to record vocabulary review.');
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpeakUp server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
