export interface VocabExpression {
  id: string;
  term: string;
  category: 'Daily Expression' | 'Professional Phrase' | 'Transition & Framing';
  meaning: string;
  naturalExample: string;
  insteadOf: string;
  usageTip: string;
}

export interface SentenceUpgradeExercise {
  id: string;
  weakSentence: string;
  context: string;
  options: string[];
  bestIndex: number;
  explanation: string;
}

export interface VocabQuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface DailyChallengeItem {
  id: string;
  title: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  durationLabel: string;
  xp: number;
  category: string;
  prompt: string;
  checklist: string[];
}

export interface SimulatorScenario {
  id: string;
  title: string;
  category: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  partnerRole: string;
  setting: string;
  objective: string;
  openingLine: string;
}

export interface DebateTopicItem {
  id: string;
  title: string;
  category: string;
  userSidePrompt: string;
  aiStanceSummary: string;
  keyDimensions: string[];
}

export const PUBLIC_SPEAKING_TOPICS: string[] = [
  'Why listening carefully is the most underrated leadership skill',
  'One habit that transformed how I manage stressful mornings',
  'Should remote teams keep core overlapping hours or go fully async?',
  'The best piece of constructive feedback I ever received',
  'Why clarity beats complexity in every persuasive presentation',
  'How failure taught me something success never could',
  'What makes a neighborhood or community genuinely welcoming',
  'The case for slowing down before making major decisions',
  'How technology can strengthen rather than replace human connection',
  'A skill everyone should learn before age thirty',
];

export const DAILY_EXPRESSIONS: VocabExpression[] = [
  {
    id: 'exp-1',
    term: 'To put it plainly',
    category: 'Daily Expression',
    meaning: 'Used to summarize a complex or sensitive point clearly and directly without sounding harsh.',
    naturalExample: 'To put it plainly, our timeline is too tight unless we trim two secondary features.',
    insteadOf: 'Basically what I am trying to say is like...',
    usageTip: 'Pause briefly right after the comma to let your main point land.',
  },
  {
    id: 'exp-2',
    term: 'From my perspective',
    category: 'Daily Expression',
    meaning: 'Frames an opinion calmly as your viewpoint, inviting dialogue rather than defensiveness.',
    naturalExample: 'From my perspective, starting with customer interviews will save us weeks of guesswork.',
    insteadOf: 'Obviously, we have to do it this way.',
    usageTip: 'Ideal when disagreeing respectfully in meetings or debates.',
  },
  {
    id: 'exp-3',
    term: 'The core takeaway is',
    category: 'Transition & Framing',
    meaning: 'Signals the single most important insight your listener should remember.',
    naturalExample: 'We reviewed twelve metrics, and the core takeaway is that onboarding speed drives retention.',
    insteadOf: 'So yeah, that is all the data I had.',
    usageTip: 'Use in the final 15 seconds of a speech or update to close strongly.',
  },
  {
    id: 'exp-4',
    term: 'Build on that point',
    category: 'Professional Phrase',
    meaning: 'Connects your idea to someone else’s contribution, showing attentive listening.',
    naturalExample: 'I would like to build on Maya’s point about pilot testing before our full launch.',
    insteadOf: 'Yeah, and also what I wanted to say...',
    usageTip: 'Mention the speaker’s name to create immediate rapport in group discussions.',
  },
  {
    id: 'exp-5',
    term: 'Help me understand',
    category: 'Professional Phrase',
    meaning: 'A disarming way to ask a probing question or challenge an assumption politely.',
    naturalExample: 'Help me understand how this new workflow handles urgent client requests.',
    insteadOf: 'That doesn’t make sense, why would we do that?',
    usageTip: 'Keep your tone curious and steady so it reads as genuine inquiry.',
  },
  {
    id: 'exp-6',
    term: 'For the sake of clarity',
    category: 'Transition & Framing',
    meaning: 'Introduces a brief definition, recap, or boundary so everyone stays aligned.',
    naturalExample: 'For the sake of clarity, let’s confirm who owns the final sign-off today.',
    insteadOf: 'Just so nobody gets confused again...',
    usageTip: 'Great for resetting meetings when discussions start drifting.',
  },
  {
    id: 'exp-7',
    term: 'Trade-off',
    category: 'Professional Phrase',
    meaning: 'Describes balancing two desirable qualities where gaining one means compromising the other.',
    naturalExample: 'The main trade-off here is speed versus customization.',
    insteadOf: 'There is a good part and a bad part.',
    usageTip: 'Shows strategic, balanced thinking during interviews and debates.',
  },
  {
    id: 'exp-8',
    term: 'In practice, that means',
    category: 'Transition & Framing',
    meaning: 'Bridges an abstract principle into a concrete everyday action.',
    naturalExample: 'We prioritize transparency—in practice, that means sharing risks early.',
    insteadOf: 'Like, what that actually does is...',
    usageTip: 'Follow immediately with one tangible example.',
  },
  {
    id: 'exp-9',
    term: 'I see merit in',
    category: 'Daily Expression',
    meaning: 'Acknowledges the valid part of an opposing argument before introducing your counterview.',
    naturalExample: 'I see merit in keeping the meeting short, though complex risks still need a live check-in.',
    insteadOf: 'You’re wrong about that, because...',
    usageTip: 'Essential for persuasive debates and polite disagreement.',
  },
  {
    id: 'exp-10',
    term: 'Let’s circle back to',
    category: 'Professional Phrase',
    meaning: 'Politely defers a tangent or returns the group to an unresolved priority.',
    naturalExample: 'Let’s circle back to budget allocation once we agree on scope.',
    insteadOf: 'Stop talking about that for now.',
    usageTip: 'Signals leadership and respect for everyone’s time.',
  },
];

export const SENTENCE_UPGRADE_EXERCISES: SentenceUpgradeExercise[] = [
  {
    id: 'su-1',
    weakSentence: 'Um, I basically think your idea is kind of risky and might not really work.',
    context: 'Sharing concern in a product planning meeting',
    options: [
      'Your idea is too risky and probably won’t work.',
      'I see the upside of this approach; my main concern is the execution risk on our timeline.',
      'Basically, I am sort of worried that things could fail.',
    ],
    bestIndex: 1,
    explanation: 'Acknowledging the upside first lowers defensiveness while stating the exact risk crisply.',
  },
  {
    id: 'su-2',
    weakSentence: 'I am good at talking to people and helping my team do stuff on time.',
    context: 'Answering an interview question about strengths',
    options: [
      'I communicate proactively across teams to unblock issues and keep deliverables on schedule.',
      'I really like talking with coworkers and getting things done.',
      'My strength is being friendly and doing work fast.',
    ],
    bestIndex: 0,
    explanation: 'Specific action verbs ("proactively", "unblock", "deliverables") sound credible without being pretentious.',
  },
  {
    id: 'su-3',
    weakSentence: 'Sorry to bother you, can I ask a quick dumb question about the assignment?',
    context: 'Asking an instructor for clarification',
    options: [
      'Sorry if this is obvious, what are we supposed to do?',
      'I have a quick question to make sure I’m approaching the second section correctly.',
      'Excuse me, I’m really confused about everything on this page.',
    ],
    bestIndex: 1,
    explanation: 'Removing self-deprecating disclaimers ("sorry to bother", "dumb question") projects quiet confidence.',
  },
];

export const VOCAB_QUIZ_QUESTIONS: VocabQuizQuestion[] = [
  {
    id: 'vq-1',
    prompt: 'Which phrase best acknowledges a colleague’s idea before extending it in a group discussion?',
    options: [
      'To put it plainly',
      'I’d like to build on that point',
      'The trade-off here is',
      'Help me understand',
    ],
    correctIndex: 1,
    explanation: '"Build on that point" signals active listening and collaborative momentum.',
  },
  {
    id: 'vq-2',
    prompt: 'You want to challenge a teammate’s assumption without sounding confrontational. Which opener works best?',
    options: [
      'Obviously that won’t scale',
      'Help me understand how this works when volume doubles',
      'Let’s circle back to my idea',
      'In practice, that means nothing changes',
    ],
    correctIndex: 1,
    explanation: '"Help me understand..." turns friction into constructive curiosity.',
  },
  {
    id: 'vq-3',
    prompt: 'Which transition cleanly moves an abstract vision statement into a concrete example?',
    options: [
      'For the sake of clarity',
      'From my perspective',
      'In practice, that means',
      'I see merit in',
    ],
    correctIndex: 2,
    explanation: '"In practice, that means..." immediately anchors high-level ideas in observable behavior.',
  },
  {
    id: 'vq-4',
    prompt: 'At the end of a two-minute update, which phrase frames your closing message most effectively?',
    options: [
      'The core takeaway is',
      'I see merit in',
      'Sort of to wrap up',
      'Basically that is all',
    ],
    correctIndex: 0,
    explanation: '"The core takeaway is..." gives your audience one clear anchor to remember.',
  },
];

export const DAILY_CHALLENGES: DailyChallengeItem[] = [
  {
    id: 'ch-intro-30',
    title: 'Introduce Yourself in 30 Seconds',
    difficulty: 'Foundation',
    durationLabel: '30 sec',
    xp: 45,
    category: 'Confidence',
    prompt: 'Deliver a crisp 3-part introduction: who you are, what problem or craft excites you, and one memorable human detail.',
    checklist: [
      'Avoid apologetic openers ("just", "basically")',
      'Pause for one full breath after your name',
      'End with a warm, open statement',
    ],
  },
  {
    id: 'ch-fav-topic',
    title: 'Speak Passionately About a Favourite Topic',
    difficulty: 'Foundation',
    durationLabel: '60 sec',
    xp: 55,
    category: 'Expression',
    prompt: 'Explain a hobby, book, or skill you love to someone who has never heard of it before—using zero jargon.',
    checklist: [
      'Start with why it matters to you personally',
      'Use one vivid everyday analogy',
      'Keep energy warm and conversational',
    ],
  },
  {
    id: 'ch-opinion-prep',
    title: 'Explain an Opinion Using Point-Reason-Example',
    difficulty: 'Intermediate',
    durationLabel: '90 sec',
    xp: 75,
    category: 'Clarity',
    prompt: 'Choose one belief you hold about work, learning, or habits and structure it cleanly: Claim → Why → Concrete Example → Takeaway.',
    checklist: [
      'State your point in the very first sentence',
      'Support with one real or concrete example',
      'Eliminate trailing "and yeah, that’s it" endings',
    ],
  },
  {
    id: 'ch-debate-rebuttal',
    title: 'Steel-Man & Refute an Opposing View',
    difficulty: 'Intermediate',
    durationLabel: '2 min',
    xp: 90,
    category: 'Persuasion',
    prompt: 'Pick a debated topic, fairly summarize the strongest opposing argument in 20 seconds, then explain why your stance still holds.',
    checklist: [
      'Use "I see merit in..." before pivoting',
      'Address the core logic, not a strawman',
      'Maintain calm, measured pacing',
    ],
  },
  {
    id: 'ch-mini-keynote',
    title: 'Deliver a 2-Minute Executive Mini-Presentation',
    difficulty: 'Advanced',
    durationLabel: '2 min',
    xp: 120,
    category: 'Public Speaking',
    prompt: 'Pitch a meaningful improvement to your team, school, or community: Problem → Proposed Shift → Expected Impact.',
    checklist: [
      'Open with a compelling question or contrast',
      'Signal transitions clearly ("First...", "The trade-off...")',
      'Close with a concrete next step',
    ],
  },
];

export const SIMULATOR_SCENARIOS: SimulatorScenario[] = [
  {
    id: 'sim-intro',
    title: 'Introducing Yourself at a Mixer',
    category: 'Social Fluency',
    difficulty: 'Foundation',
    partnerRole: 'Maya Lin, Product Researcher attending the same event',
    setting: 'Evening community meetup during the networking break.',
    objective: 'Introduce yourself warmly, share what you do naturally, and spark a two-way conversation.',
    openingLine: 'Hi there! I don’t think we’ve met yet—I’m Maya. What brought you out to tonight’s session?',
  },
  {
    id: 'sim-strangers',
    title: 'Starting Conversation With a Stranger',
    category: 'Social Fluency',
    difficulty: 'Foundation',
    partnerRole: 'Daniel Cho, Fellow attendee waiting at a coffee bar',
    setting: 'Quiet conference lobby between morning panels.',
    objective: 'Break the ice smoothly, avoid awkward small-talk dead ends, and ask an engaging follow-up question.',
    openingLine: 'Long line for espresso this morning, isn’t it? Did you catch the opening talk?',
  },
  {
    id: 'sim-teacher',
    title: 'Speaking With a Teacher or Mentor',
    category: 'Academic & Mentorship',
    difficulty: 'Foundation',
    partnerRole: 'Professor Elena Vance, Course Instructor',
    setting: 'After-class office hours.',
    objective: 'Ask thoughtful questions about feedback, clarify expectations confidently, and advocate for your ideas.',
    openingLine: 'Come on in! I saw your note on the portal—what would you like to walk through together?',
  },
  {
    id: 'sim-group',
    title: 'Contributing in a Group Discussion',
    category: 'Collaboration',
    difficulty: 'Intermediate',
    partnerRole: 'Liam & Priya, Cross-functional project teammates',
    setting: 'Fast-moving 4-person brainstorming session where two voices dominate.',
    objective: 'Step in gracefully, build on an existing point, and steer the group toward a clear decision.',
    openingLine: 'Liam: "I think we should launch the beta next Friday as-is." Priya: "Wait, what about onboarding?" — Jump in now.',
  },
  {
    id: 'sim-interview',
    title: 'Job Interview Behavioral Simulation',
    category: 'Career Growth',
    difficulty: 'Intermediate',
    partnerRole: 'Jordan Mercer, Hiring Manager',
    setting: '30-minute structured behavioral interview.',
    objective: 'Answer clearly using the STAR method (Situation, Task, Action, Result) with concise metrics and ownership.',
    openingLine: 'Thanks for joining today. Tell me about a time you navigated an ambiguous project or tight deadline—how did you handle it?',
  },
  {
    id: 'sim-disagreement',
    title: 'Expressing Disagreement Politely',
    category: 'Leadership & Tact',
    difficulty: 'Intermediate',
    partnerRole: 'Alex Rivera, Senior Project Lead',
    setting: 'Strategy review where Alex proposes cutting user testing to save a week.',
    objective: 'Validate the deadline pressure while firmly advocating for why skipping testing risks bigger delays.',
    openingLine: 'Honestly, if we skip user interviews this sprint, we can ship five days earlier. Any objections before I lock the schedule?',
  },
  {
    id: 'sim-questions',
    title: 'Asking High-Impact Questions',
    category: 'Executive Presence',
    difficulty: 'Intermediate',
    partnerRole: 'Nadia Patel, Guest Speaker & Startup Founder',
    setting: 'Live Q&A after a leadership panel.',
    objective: 'Frame a concise, non-rambling question that shows insight without giving a speech before the question.',
    openingLine: 'We have time for two more questions from the audience—yes, go ahead with yours.',
  },
  {
    id: 'sim-difficult',
    title: 'Handling a Difficult Conversation',
    category: 'Conflict Resolution',
    difficulty: 'Advanced',
    partnerRole: 'Samira Kapoor, Teammate who missed two consecutive handoffs',
    setting: 'Private 1-on-1 check-in.',
    objective: 'Address missed commitments directly without blame, uncover blockers, and agree on concrete next steps.',
    openingLine: 'Hey, thanks for grabbing five minutes. I know the last two handoffs slipped—it’s just been chaotic on my end.',
  },
];

export const DEBATE_TOPICS: DebateTopicItem[] = [
  {
    id: 'deb-remote',
    title: 'Remote-first work strengthens productivity more than in-office mandates',
    category: 'Workplace',
    userSidePrompt: 'Defend why flexible remote work produces better focus and outcomes—or challenge the opposite.',
    aiStanceSummary: 'AI argues that in-person collaboration builds trust, mentorship, and spontaneous innovation faster.',
    keyDimensions: ['Evidence', 'Trade-offs', 'Rebuttal clarity'],
  },
  {
    id: 'deb-ai-edu',
    title: 'AI tutors should become a standard pillar of university classrooms',
    category: 'Education',
    userSidePrompt: 'Argue how personalized coaching transforms learning at scale.',
    aiStanceSummary: 'AI challenges over-reliance on automated answers and defends human seminar struggle.',
    keyDimensions: ['Nuance', 'Counterexamples', 'Structure'],
  },
  {
    id: 'deb-public-speaking',
    title: 'Communication skills matter more for career growth than technical depth',
    category: 'Leadership',
    userSidePrompt: 'Make the case for persuasion, clarity, and alignment as the primary career multiplier.',
    aiStanceSummary: 'AI argues that deep domain mastery creates the substance worth communicating in the first place.',
    keyDimensions: ['Logical framing', 'Concrete examples', 'Conciseness'],
  },
  {
    id: 'deb-4day',
    title: 'A four-day workweek should replace the traditional five-day schedule',
    category: 'Society & Policy',
    userSidePrompt: 'Defend shorter focused weeks for sustainable output and wellbeing.',
    aiStanceSummary: 'AI raises operational hurdles for client-facing industries, healthcare, and compressed burnout.',
    keyDimensions: ['Scope qualification', 'Economic realism', 'Persuasion'],
  },
];

export const ASSESSMENT_QUESTIONS = [
  {
    key: 'speakingConfidence' as const,
    label: 'Speaking Confidence',
    prompt: 'How comfortable do you feel speaking up spontaneously in meetings, classes, or social circles?',
  },
  {
    key: 'vocabulary' as const,
    label: 'Vocabulary & Word Choice',
    prompt: 'How easily do the right words and natural expressions come to mind while speaking?',
  },
  {
    key: 'sentenceFormation' as const,
    label: 'Sentence Formation',
    prompt: 'How well do you structure clear, concise sentences without rambling or losing your train of thought?',
  },
  {
    key: 'conversationSkills' as const,
    label: 'Conversation Skills',
    prompt: 'How naturally do you sustain engaging two-way conversations, listen, and ask follow-up questions?',
  },
  {
    key: 'publicSpeaking' as const,
    label: 'Public Speaking',
    prompt: 'How prepared do you feel delivering a 1–2 minute talk or presentation to a group?',
  },
  {
    key: 'opinionExpression' as const,
    label: 'Expressing Opinions',
    prompt: 'How clearly and respectfully can you defend a viewpoint or disagree in a discussion?',
  },
];
