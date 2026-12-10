import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeOpenerDraft,
  analyzeSpeechMetrics,
  calculateStreakUpdate,
  computeAdaptiveRoadmap,
  computeBadges,
  computeOverallScore,
  computeWeeklyReport,
  parseDurationLabelSeconds,
} from './communicationLogic';

test('analyzeSpeechMetrics calculates word count, filler words, and WPM accurately', () => {
  const sample =
    'Um, I basically think clear communication is, like, essential for leadership. You know, when we speak clearly, people listen.';
  const result = analyzeSpeechMetrics(sample, 60);

  assert.equal(result.wordCount, 19);
  assert.equal(result.wordsPerMinute, 19);
  assert.equal(result.totalFillerCount, 4); // um, basically, like, you know
  assert.equal(result.paceLabel, 'Measured');
});

test('analyzeSpeechMetrics handles empty transcripts safely', () => {
  const result = analyzeSpeechMetrics('   ', 120);
  assert.equal(result.wordCount, 0);
  assert.equal(result.totalFillerCount, 0);
  assert.equal(result.wordsPerMinute, 0);
});

test('calculateStreakUpdate handles consecutive, same-day, and broken streaks', () => {
  assert.equal(calculateStreakUpdate(null, '2026-12-09', 0), 1);
  assert.equal(calculateStreakUpdate('2026-12-09', '2026-12-09', 4), 4);
  assert.equal(calculateStreakUpdate('2026-12-08', '2026-12-09', 4), 5);
  assert.equal(calculateStreakUpdate('2026-12-06', '2026-12-09', 4), 1);
});

test('computeOverallScore and computeAdaptiveRoadmap prioritize weakest skills', () => {
  const scores = {
    speakingConfidence: 48,
    vocabulary: 80,
    sentenceFormation: 62,
    conversationSkills: 72,
    publicSpeaking: 40,
    opinionExpression: 85,
  };

  assert.equal(computeOverallScore(scores), 65);

  const roadmap = computeAdaptiveRoadmap(scores, ['roadmap-confidence']);
  assert.equal(roadmap.length, 6);
  assert.equal(roadmap[0].focusArea, 'Public Speaking');
  assert.equal(roadmap[0].difficulty, 'Foundation');
  assert.equal(roadmap[1].focusArea, 'Speaking Confidence');
  assert.equal(roadmap[1].completed, true);
  assert.equal(roadmap[5].focusArea, 'Opinion Expression');
  assert.equal(roadmap[5].difficulty, 'Advanced');
});

test('computeBadges unlocks milestones accurately', () => {
  const badges = computeBadges({
    xp: 240,
    streakDays: 3,
    completedChallenges: 2,
    speechSessions: 1,
    debateSessions: 0,
    simulatorSessions: 3,
    vocabMastered: 12,
  });

  const byId = Object.fromEntries(badges.map((b) => [b.id, b]));
  assert.equal(byId['first-voice'].unlocked, true);
  assert.equal(byId['streak-3'].unlocked, true);
  assert.equal(byId['challenger-5'].unlocked, false);
  assert.equal(byId['challenger-5'].progressPercent, 40);
  assert.equal(byId['vocab-10'].unlocked, true);
  assert.equal(byId['simulator-3'].unlocked, true);
});

test('computeWeeklyReport aggregates daily minutes and 30-day totals', () => {
  const ref = new Date('2026-12-09T12:00:00Z');
  const report = computeWeeklyReport(
    [
      {
        createdAt: '2026-12-09T09:00:00Z',
        durationSeconds: 180,
        score: 82,
        moduleType: 'public_speaking',
      },
      {
        createdAt: '2026-11-20T09:00:00Z',
        durationSeconds: 300,
        score: 74,
        moduleType: 'coach',
      },
    ],
    [{ completedDate: '2026-12-09', xpEarned: 50 }],
    ref,
  );

  assert.equal(report.dailyPoints.length, 7);
  assert.equal(report.weeklyMinutes, 3);
  assert.equal(report.monthlyMinutes, 8);
  assert.equal(report.averageScore, 78);
  assert.equal(report.dailyPoints[6].sessions, 1);
  assert.equal(report.dailyPoints[6].xp, 85);
});

test('parseDurationLabelSeconds parses seconds and minutes reliably', () => {
  assert.equal(parseDurationLabelSeconds('30 sec'), 30);
  assert.equal(parseDurationLabelSeconds('90 sec'), 90);
  assert.equal(parseDurationLabelSeconds('2 min'), 120);
  assert.equal(parseDurationLabelSeconds('invalid'), 60);
});

test('analyzeOpenerDraft spots fillers and estimates speaking duration', () => {
  const empty = analyzeOpenerDraft('   ');
  assert.equal(empty.wordCount, 0);
  assert.equal(empty.estimatedSeconds, 0);

  const withFillers = analyzeOpenerDraft('So basically I think um clear speaking actually builds trust quickly.');
  assert.equal(withFillers.totalFillerCount, 3);
  assert.ok(withFillers.estimatedSeconds > 0);
  assert.match(withFillers.guidance, /Spotted 3 fillers/);

  const clean = analyzeOpenerDraft('Clear openings anchor your listener before you share a single data point.');
  assert.equal(clean.totalFillerCount, 0);
  assert.match(clean.guidance, /Clean, filler-free delivery/);
});
