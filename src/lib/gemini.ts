import { GoogleGenAI, Type } from '@google/genai';
import {
  analyzeSpeechMetrics,
  computeAdaptiveRoadmap,
  computeOverallScore,
  type SkillScores,
} from '../utils/communicationLogic.ts';

export class AiServiceError extends Error {
  statusCode: number;
  requiresApiKey: boolean;

  constructor(message: string, statusCode = 500, requiresApiKey = false) {
    super(message);
    this.statusCode = statusCode;
    this.requiresApiKey = requiresApiKey;
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'AI coaching requires GEMINI_API_KEY to be configured in Settings > Secrets.',
      503,
      true,
    );
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAi;
}

function getV1BetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'Voice features require GEMINI_API_KEY to be configured in Settings > Secrets.',
      503,
      true,
    );
  }
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

function handleGeminiError(error: unknown, context: string): never {
  if (error instanceof AiServiceError) {
    throw error;
  }
  const msg = error instanceof Error ? error.message : String(error);
  console.error(`Gemini API error (${context}):`, error);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    throw new AiServiceError(
      'Gemini API key could not be validated. Check GEMINI_API_KEY in Settings > Secrets.',
      403,
      true,
    );
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    throw new AiServiceError(
      'AI rate limit temporarily reached. Please wait a moment and try again.',
      429,
      false,
    );
  }
  throw new AiServiceError(`AI ${context} failed: ${msg}`, 502, false);
}

export async function generateDailyConversationTopic(focusGoal: string) {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate one engaging, natural daily conversation practice topic tailored to a learner focusing on "${focusGoal}". Include a realistic prompt question, why it builds communication confidence, and two useful everyday expressions they can try using.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            promptQuestion: { type: Type.STRING },
            coachingTip: { type: Type.STRING },
            suggestedExpressions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['topic', 'promptQuestion', 'coachingTip', 'suggestedExpressions'],
        },
      },
    });
    return JSON.parse((response.text ?? '{}').trim());
  } catch (error) {
    handleGeminiError(error, 'daily topic generation');
  }
}

export async function evaluateAssessmentWithAI(input: {
  ratings: SkillScores;
  sampleResponse: string;
  focusGoal: string;
}) {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Evaluate a new user's communication baseline.
Self-rated scores (0-100): ${JSON.stringify(input.ratings)}
Primary goal: ${input.focusGoal}
Sample communication response: "${input.sampleResponse}"

Assess their actual written clarity, vocabulary naturalness, sentence structure, and opinion expression from the sample alongside their self-ratings. Adjust scores slightly if the sample shows stronger or weaker clarity than self-reported (keep each score 25-98). Provide a warm, direct 2-3 sentence report summary, 3 concrete strengths, and 3 actionable focus areas.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            adjustedScores: {
              type: Type.OBJECT,
              properties: {
                speakingConfidence: { type: Type.INTEGER },
                vocabulary: { type: Type.INTEGER },
                sentenceFormation: { type: Type.INTEGER },
                conversationSkills: { type: Type.INTEGER },
                publicSpeaking: { type: Type.INTEGER },
                opinionExpression: { type: Type.INTEGER },
              },
              required: [
                'speakingConfidence',
                'vocabulary',
                'sentenceFormation',
                'conversationSkills',
                'publicSpeaking',
                'opinionExpression',
              ],
            },
            reportSummary: { type: Type.STRING },
            strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            focusAreas: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['adjustedScores', 'reportSummary', 'strengths', 'focusAreas'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const scores: SkillScores = parsed.adjustedScores;
    return {
      scores,
      overallScore: computeOverallScore(scores),
      reportSummary: parsed.reportSummary as string,
      strengths: parsed.strengths as string[],
      focusAreas: parsed.focusAreas as string[],
      roadmap: computeAdaptiveRoadmap(scores),
    };
  } catch (error) {
    handleGeminiError(error, 'assessment evaluation');
  }
}

export async function coachConversationTurn(input: {
  topic: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
  focusGoal: string;
}) {
  try {
    const ai = getAiClient();
    const localMetrics = analyzeSpeechMetrics(input.userMessage, 30);

    const conversationLog = input.history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Learner' : 'Coach'}: ${m.content}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Topic: ${input.topic}
Learner goal: ${input.focusGoal}
Recent dialogue:
${conversationLog}

Learner's latest message: "${input.userMessage}"

Respond as an insightful personal AI communication coach:
1. reply: Continue the conversation naturally, encouraging elaboration with one thoughtful follow-up question (2-4 sentences).
2. evaluation: Brief constructive assessment of clarity, confidence, and structure (1-2 sentences).
3. fillerWordsDetected: List any filler/hedging words spotted in the latest message.
4. improvedSentences: Up to 2 rewrites showing a crisper, more confident way to phrase part of what the learner said.
5. recommendedExercise: One targeted 2-minute drill based on any weakness noticed.
6. score: Clarity & expression score (40-100).`,
      config: {
        systemInstruction:
          'You are SpeakUp, an attentive, practical executive communication coach. Never flatter empty phrases; give specific, encouraging, human-sounding guidance.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            evaluation: { type: Type.STRING },
            fillerWordsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvedSentences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['original', 'improved', 'reason'],
              },
            },
            recommendedExercise: { type: Type.STRING },
            score: { type: Type.INTEGER },
          },
          required: [
            'reply',
            'evaluation',
            'fillerWordsDetected',
            'improvedSentences',
            'recommendedExercise',
            'score',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      ...parsed,
      localMetrics,
    };
  } catch (error) {
    handleGeminiError(error, 'coach response');
  }
}

export async function evaluatePublicSpeechWithAI(input: {
  topic: string;
  transcript: string;
  durationSeconds: number;
  challengeType: string;
}) {
  try {
    const ai = getAiClient();
    const localMetrics = analyzeSpeechMetrics(input.transcript, input.durationSeconds);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Analyze this public speaking practice delivery.
Topic: "${input.topic}"
Format: ${input.challengeType}
Duration: ${input.durationSeconds} seconds
Measured speaking pace: ${localMetrics.wordsPerMinute} words per minute (${localMetrics.wordCount} words total)
Detected filler patterns: ${JSON.stringify(localMetrics.fillerWords)}

Transcript:
"${input.transcript}"

Provide a thorough, actionable coaching evaluation with integer scores (0-100) for overallScore, clarity, structure, vocabulary, and pace.`,
      config: {
        systemInstruction:
          'You are an executive speech coach evaluating structure (hook, core points, landing), vocal clarity, natural vocabulary, pace, and filler elimination.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallScore: { type: Type.INTEGER },
            clarity: { type: Type.INTEGER },
            structure: { type: Type.INTEGER },
            vocabulary: { type: Type.INTEGER },
            pace: { type: Type.INTEGER },
            summary: { type: Type.STRING },
            fillerWords: { type: Type.ARRAY, items: { type: Type.STRING } },
            betterSentences: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  improved: { type: Type.STRING },
                  reason: { type: Type.STRING },
                },
                required: ['original', 'improved', 'reason'],
              },
            },
            suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedExercise: { type: Type.STRING },
          },
          required: [
            'overallScore',
            'clarity',
            'structure',
            'vocabulary',
            'pace',
            'summary',
            'fillerWords',
            'betterSentences',
            'suggestions',
            'recommendedExercise',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      ...parsed,
      localMetrics,
    };
  } catch (error) {
    handleGeminiError(error, 'speech analysis');
  }
}

export async function simulatorConversationTurn(input: {
  scenarioTitle: string;
  partnerRole: string;
  setting: string;
  objective: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userMessage: string;
  finishAndEvaluate?: boolean;
}) {
  try {
    const ai = getAiClient();
    const transcript = input.history
      .map((m) => `${m.role === 'user' ? 'User' : input.partnerRole}: ${m.content}`)
      .join('\n');

    if (input.finishAndEvaluate) {
      const evalRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate the user's performance in this real-life communication simulation.
Scenario: ${input.scenarioTitle}
Setting: ${input.setting}
Objective: ${input.objective}
Conversation Transcript:
${transcript}
User's final turn: ${input.userMessage}

Give an honest overallScore (0-100), summary of how well they handled the social/professional dynamics, 3 specific suggestions, and up to 2 sentence upgrades.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.INTEGER },
              confidence: { type: Type.INTEGER },
              clarity: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              betterSentences: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    improved: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['original', 'improved', 'reason'],
                },
              },
            },
            required: [
              'overallScore',
              'confidence',
              'clarity',
              'summary',
              'suggestions',
              'betterSentences',
            ],
          },
        },
      });
      return {
        evaluation: JSON.parse((evalRes.text ?? '{}').trim()),
      };
    }

    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `You are roleplaying as "${input.partnerRole}" in this setting: ${input.setting}.
Scenario objective for the user: ${input.objective}
Conversation so far:
${transcript}
User just said: "${input.userMessage}"

Stay strictly in character as ${input.partnerRole} with a natural, realistic human reply (2-3 sentences) that moves the scenario forward. Also provide a brief 1-sentence off-stage coaching whisper (coachingNote) on how their latest reply landed.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            coachingNote: { type: Type.STRING },
          },
          required: ['reply', 'coachingNote'],
        },
      },
    });
    return JSON.parse((res.text ?? '{}').trim());
  } catch (error) {
    handleGeminiError(error, 'simulation turn');
  }
}

export async function debatePartnerTurn(input: {
  topic: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  userArgument: string;
  finishAndEvaluate?: boolean;
}) {
  try {
    const ai = getAiClient();
    const transcript = input.history
      .map((m) => `${m.role === 'user' ? 'Debater' : 'AI Opponent'}: ${m.content}`)
      .join('\n');

    if (input.finishAndEvaluate) {
      const evalRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate the debater's performance across this debate on "${input.topic}".
Full transcript:
${transcript}
Final argument: "${input.userArgument}"

Score overallScore (0-100), reasoning (0-100), clarity (0-100), and supportingExamples (0-100). Provide a crisp summary and 3 constructive suggestions to strengthen their persuasive impact.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.INTEGER },
              reasoning: { type: Type.INTEGER },
              clarity: { type: Type.INTEGER },
              supportingExamples: { type: Type.INTEGER },
              summary: { type: Type.STRING },
              suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'overallScore',
              'reasoning',
              'clarity',
              'supportingExamples',
              'summary',
              'suggestions',
            ],
          },
        },
      });
      return { evaluation: JSON.parse((evalRes.text ?? '{}').trim()) };
    }

    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Debate topic: "${input.topic}"
You must take a clear, well-reasoned OPPOSING position to the user's stance.
Previous turns:
${transcript}

User's latest argument: "${input.userArgument}"

1. rebuttal: Deliver a sharp, respectful opposing rebuttal (2-4 sentences) addressing their exact logic and offering a counter-example or trade-off.
2. reasoningFeedback: Brief 1-2 sentence evaluation of their argument's logic, clarity, and evidence so far.
3. tip: One quick suggestion for how they can strengthen their next defense.`,
      config: {
        systemInstruction:
          'You are a thoughtful Oxford-style debate sparring partner. Challenge arguments fairly, avoid strawmen, and keep discourse sharp and constructive.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            rebuttal: { type: Type.STRING },
            reasoningFeedback: { type: Type.STRING },
            tip: { type: Type.STRING },
          },
          required: ['rebuttal', 'reasoningFeedback', 'tip'],
        },
      },
    });
    return JSON.parse((res.text ?? '{}').trim());
  } catch (error) {
    handleGeminiError(error, 'debate turn');
  }
}

export async function transcribeAudioWithAI(base64Audio: string, mimeType: string) {
  try {
    const v1BetaAi = getV1BetaClient();
    const cleanMimeType = mimeType.split(';')[0].trim() || 'audio/webm';
    const response = await v1BetaAi.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMimeType,
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe this spoken audio verbatim, preserving filler words such as um, uh, or like accurately for speech coaching analysis.',
          },
        ],
      },
    });
    return (response.text ?? '').trim();
  } catch (error) {
    handleGeminiError(error, 'audio transcription');
  }
}

export async function synthesizeSpeechWithAI(text: string, voiceName = 'Kore') {
  try {
    const ttsAi = getV1BetaClient();
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              speechMetadata: {
                style: 'Warm, articulate executive communication coach',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new AiServiceError('No audio payload returned from speech synthesizer.', 502);
    }
    return base64Audio;
  } catch (error) {
    handleGeminiError(error, 'speech synthesis');
  }
}
