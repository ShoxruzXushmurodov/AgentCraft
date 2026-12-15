import type {
  RaschItemDefinition,
  RaschItemObservation,
  RaschItemStat,
  RaschPersonInput,
} from '../../shared/rasch.ts';
import type {
  MockAnswerValue,
  MockItemAnalysisEntry,
  MockKeyEntry,
  MockQuestion,
  MockQuestionGrade,
} from '../types/mock.ts';

/**
 * Yozma javobni taqqoslash uchun normallashtiradi:
 * - Bosh/kichik harfni bir xil qiladi
 * - Ortiqcha bo'shliqlarni bitta bo'shliqqa keltiradi
 * - Barcha apostrof turlarini (' ʻ ’ ‘ ` ʼ ´) bir xil ASCII apostrofga (') o'giradi
 */
export function normalizeWrittenAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/[\u02BB\u02BC\u2018\u2019\u0060\u00B4']/g, "'")
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function matchesAcceptableAnswer(
  candidateText: string | undefined,
  acceptableList: string[] | undefined
): boolean {
  if (!candidateText || !acceptableList || acceptableList.length === 0) return false;
  const normalizedCandidate = normalizeWrittenAnswer(candidateText);
  if (!normalizedCandidate) return false;
  return acceptableList.some(
    (accepted) => normalizeWrittenAnswer(accepted) === normalizedCandidate
  );
}

export interface MockGradingSummary {
  testScore: number;
  writtenScore: number;
  totalScore: number;
  maxRawScore: number;
  questionGrades: Record<string, MockQuestionGrade>;
  needsManualReview: boolean;
}

export function isQuestionKeyedOrGraded(
  q: MockQuestion,
  key: MockKeyEntry | undefined,
  grade: MockQuestionGrade | undefined
): boolean {
  if (grade?.overridden) return true;
  if (q.type === 'test' || q.type === 'matching') {
    return Boolean(key?.correctOption && key.correctOption.trim().length > 0);
  }
  if (q.type === 'short_written') {
    return Boolean(key?.acceptableAnswers && key.acceptableAnswers.length > 0);
  }
  if (q.type === 'two_part_written') {
    return Boolean(
      key?.acceptableAnswersA &&
        key.acceptableAnswersA.length > 0 &&
        key?.acceptableAnswersB &&
        key.acceptableAnswersB.length > 0
    );
  }
  return false;
}

export function gradeMockSubmission(
  questions: MockQuestion[],
  answers: Record<string, MockAnswerValue>,
  keyMap: Record<string, MockKeyEntry>,
  existingGrades?: Record<string, MockQuestionGrade>
): MockGradingSummary {
  let testScore = 0;
  let writtenScore = 0;
  let maxRawScore = 0;
  let anyManualReview = false;
  const questionGrades: Record<string, MockQuestionGrade> = {};

  for (const q of questions) {
    const ans = answers[q.id] ?? {};
    const key = keyMap[q.id] ?? {};
    const prevGrade = existingGrades?.[q.id];

    if (q.type === 'test' || q.type === 'matching') {
      const maxPoints = Number(q.points ?? 1);
      maxRawScore += maxPoints;
      if (prevGrade?.overridden) {
        const earned = Math.max(0, Math.min(maxPoints, Number(prevGrade.earned ?? 0)));
        testScore += earned;
        questionGrades[q.id] = {
          ...prevGrade,
          earned,
          maxPoints,
          needsManualReview: false,
          overridden: true,
        };
      } else {
        const chosen = (ans.option ?? '').trim().toUpperCase();
        const expected = (key.correctOption ?? '').trim().toUpperCase();
        const matched = Boolean(expected && chosen === expected);
        const earned = matched ? maxPoints : 0;

        testScore += earned;
        questionGrades[q.id] = {
          earned,
          maxPoints,
          autoMatched: matched,
          needsManualReview: !expected,
        };
      }
    } else if (q.type === 'short_written') {
      const maxPoints = Number(q.points ?? 1);
      maxRawScore += maxPoints;
      if (prevGrade?.overridden) {
        const earned = Math.max(0, Math.min(maxPoints, Number(prevGrade.earned ?? 0)));
        writtenScore += earned;
        questionGrades[q.id] = {
          ...prevGrade,
          earned,
          maxPoints,
          needsManualReview: false,
          overridden: true,
        };
      } else {
        const hasKey = Boolean(key.acceptableAnswers && key.acceptableAnswers.length > 0);
        const matched = matchesAcceptableAnswer(ans.text, key.acceptableAnswers);
        const earned = matched ? maxPoints : 0;
        const needsReview = !hasKey || (!matched && Boolean(ans.text && ans.text.trim()));
        if (needsReview || !hasKey) anyManualReview = true;

        writtenScore += earned;
        questionGrades[q.id] = {
          earned,
          maxPoints,
          autoMatched: matched,
          needsManualReview: !hasKey || !matched,
        };
      }
    } else if (q.type === 'two_part_written') {
      const maxA = Number(q.partAPoints ?? 1);
      const maxB = Number(q.partBPoints ?? 1);
      const maxPoints = maxA + maxB;
      maxRawScore += maxPoints;

      if (prevGrade?.overridden) {
        const earnedA = Math.max(0, Math.min(maxA, Number(prevGrade.earnedA ?? 0)));
        const earnedB = Math.max(0, Math.min(maxB, Number(prevGrade.earnedB ?? 0)));
        const earned = earnedA + earnedB;
        writtenScore += earned;
        questionGrades[q.id] = {
          ...prevGrade,
          earned,
          earnedA,
          earnedB,
          maxPoints,
          needsManualReview: false,
          overridden: true,
        };
      } else {
        const matchedA = matchesAcceptableAnswer(ans.partA, key.acceptableAnswersA);
        const matchedB = matchesAcceptableAnswer(ans.partB, key.acceptableAnswersB);
        const earnedA = matchedA ? maxA : 0;
        const earnedB = matchedB ? maxB : 0;
        const earned = earnedA + earnedB;
        const needsReview = !matchedA || !matchedB;
        if (needsReview) anyManualReview = true;

        writtenScore += earned;
        questionGrades[q.id] = {
          earned,
          earnedA,
          earnedB,
          maxPoints,
          autoMatched: matchedA && matchedB,
          autoMatchedA: matchedA,
          autoMatchedB: matchedB,
          needsManualReview: needsReview,
        };
      }
    }
  }

  const roundedTest = Math.round(testScore * 100) / 100;
  const roundedWritten = Math.round(writtenScore * 100) / 100;

  return {
    testScore: roundedTest,
    writtenScore: roundedWritten,
    totalScore: Math.round((roundedTest + roundedWritten) * 100) / 100,
    maxRawScore: Math.round(maxRawScore * 100) / 100,
    questionGrades,
    needsManualReview: anyManualReview,
  };
}

export function buildRaschItems(questions: MockQuestion[]): RaschItemDefinition[] {
  return questions.map((q) => {
    const maxPoints =
      q.type === 'two_part_written'
        ? Number(q.partAPoints ?? 1) + Number(q.partBPoints ?? 1)
        : Number(q.points ?? 1);
    return {
      questionId: q.id,
      order: q.order,
      maxPoints: Math.max(0.5, maxPoints),
    };
  });
}

export function buildRaschPersonInput(
  participantId: string,
  questions: MockQuestion[],
  grading: MockGradingSummary,
  keyMap: Record<string, MockKeyEntry>
): RaschPersonInput {
  const observations: Record<string, RaschItemObservation> = {};
  let correctCount = 0;
  let incorrectCount = 0;
  let ungradedCount = 0;

  for (const q of questions) {
    const grade = grading.questionGrades[q.id];
    const key = keyMap[q.id];
    const isGradable = isQuestionKeyedOrGraded(q, key, grade);
    if (!isGradable || !grade) {
      ungradedCount += 1;
      continue;
    }

    const maxPoints = Math.max(0.5, grade.maxPoints || Number(q.points ?? 1));
    const earned = Math.max(0, Math.min(maxPoints, grade.earned));
    const scoreRatio = Math.max(0, Math.min(1, earned / maxPoints));

    observations[q.id] = {
      questionId: q.id,
      scoreRatio,
      earned,
      maxPoints,
    };

    if (scoreRatio >= 0.999) {
      correctCount += 1;
    } else {
      incorrectCount += 1;
    }
  }

  return {
    participantId,
    observations,
    rawScore: grading.totalScore,
    maxRawScore: grading.maxRawScore,
    correctCount,
    incorrectCount,
    ungradedCount,
    totalQuestions: questions.length,
  };
}

export function buildCandidateItemAnalysis(
  questions: MockQuestion[],
  grading: MockGradingSummary,
  keyMap: Record<string, MockKeyEntry>,
  itemStats: RaschItemStat[]
): MockItemAnalysisEntry[] {
  const statMap = new Map<string, RaschItemStat>();
  for (const st of itemStats) statMap.set(st.questionId, st);

  return questions.map((q) => {
    const grade = grading.questionGrades[q.id];
    const key = keyMap[q.id];
    const isGradable = isQuestionKeyedOrGraded(q, key, grade);
    const stat = statMap.get(q.id);
    const maxPoints = grade?.maxPoints ?? Number(q.points ?? 1);
    const earned = grade?.earned ?? 0;
    const isCorrect = isGradable && earned >= maxPoints - 1e-6;
    const isPartial = isGradable && earned > 0 && earned < maxPoints - 1e-6;

    return {
      order: q.order,
      isCorrect,
      isPartial,
      isUngraded: !isGradable,
      earned: Math.round(earned * 100) / 100,
      maxPoints: Math.round(maxPoints * 100) / 100,
      difficultyB: stat?.difficultyB ?? 0,
      difficultyLabel: stat?.difficultyLabel ?? 'Ishonchsiz (kam javob)',
      isReliable: stat?.isReliable ?? false,
    };
  });
}

export const SAMPLE_MOCK_IMPORT_JSON = {
  passages: [
    {
      id: 'p_ilmiy_1',
      title: 'Ilmiy matn (18–22-savollar uchun)',
      kind: 'ilmiy',
      content:
        "Til — jamiyat taraqqiyotining asosiy ko'zgusidir. Sun'iy intellekt davrida o'zbek tilining raqamli korpusini boyitish dolzarb vazifa hisoblanadi.",
      glossary: [],
    },
    {
      id: 'p_gazal_1',
      title: "Alisher Navoiy g'azalidan bayt",
      kind: 'gazal',
      content:
        "Ko'nglum o'rtansun agar g'ayringg'a parvo aylasa,\nHar ko'ngil hamkim sening shavqingni paydo aylasa.",
      glossary: [
        { word: "G'ayr", meaning: "o'zga, begona" },
        { word: 'Shavq', meaning: 'kuchli istak, muhabbat' },
      ],
    },
  ],
  questions: [
    {
      id: 'q1',
      order: 1,
      type: 'test',
      prompt: "Qaysi qatorda imlo qoidasiga mos yozilgan so'zlar berilgan?",
      extraBlock: {
        kind: 'arrow',
        content: "ma'rifat → ma'naviyat",
      },
      options: {
        A: "mu'jiza, ta'lim",
        B: "mojiza, talim",
        C: "mu'jiza, talim",
        D: "mojiza, ta'lim",
      },
      points: 1,
    },
    {
      id: 'q2',
      order: 2,
      type: 'test',
      prompt: 'Matn asosida asosiy fikrni aniqlang.',
      passageId: 'p_ilmiy_1',
      options: {
        A: 'Raqamli korpus keraksiz',
        B: "O'zbek tilining raqamli korpusini boyitish muhim",
        C: 'Til faqat og‘zaki shaklda rivojlanadi',
        D: "Barcha javoblar noto'g'ri",
      },
      points: 1,
    },
    {
      id: 'q33',
      order: 33,
      type: 'matching',
      prompt: "Ushbu gapda qaysi badiiy san'at qo'llangan: 'Yuzing — gul, so'zing — dur'?",
      matchingGroupId: 'mg_1',
      matchingOptions: {
        A: 'Tashbeh',
        B: 'Tazod',
        C: 'Mubolag‘a',
        D: 'Talmeh',
        E: 'Irsoli masal',
        F: 'Kinoya',
      },
      points: 1,
    },
    {
      id: 'q36',
      order: 36,
      type: 'short_written',
      prompt: '"Ma\'rifat" so\'zining lug\'aviy ma\'nosini qisqacha yozing.',
      points: 2,
    },
    {
      id: 'q40',
      order: 40,
      type: 'two_part_written',
      prompt: "Baytdagi asosiy g'oya va badiiy vositani tahlil qiling.",
      passageId: 'p_gazal_1',
      partALabel: "a) Baytdagi asosiy g'oyani yozing:",
      partBLabel: "b) Qo'llangan badiiy san'at nomini yozing:",
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },
  ],
  answerKey: {
    q1: { correctOption: 'A' },
    q2: { correctOption: 'B' },
    q33: { correctOption: 'A' },
    q36: { acceptableAnswers: ['bilim', "ilm-ma'rifat", 'bilish'] },
    q40: {
      acceptableAnswersA: ['sadoqat', 'vafo'],
      acceptableAnswersB: ['tashbeh', 'tazod'],
    },
  },
};
