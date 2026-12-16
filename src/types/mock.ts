import type { Timestamp } from 'firebase/firestore';
import type {
  RaschConfig,
  RaschGradeLabel,
  RaschItemStat,
} from '../../shared/rasch.ts';

export type MockMode = 'jonli' | 'mashq';
export type MockStatus = 'draft' | 'upcoming' | 'live' | 'closed';
export type MockQuestionType = 'test' | 'matching' | 'short_written' | 'two_part_written';
export type MockPassageKind = 'ilmiy' | 'badiiy' | 'gazal' | 'boshqa';

export interface MockSubject {
  id: string;
  name: string;
  createdAtMs?: number;
}

export interface MockGlossaryItem {
  word: string;
  meaning: string;
}

export interface MockPassage {
  id: string;
  title: string;
  kind: MockPassageKind;
  content: string;
  glossary?: MockGlossaryItem[];
}

export interface MockExtraBlock {
  kind: 'text' | 'table' | 'arrow';
  content: string;
  rows?: string[][];
}

export interface MockQuestion {
  id: string;
  order: number;
  type: MockQuestionType;
  prompt: string;
  passageId?: string;
  extraBlock?: MockExtraBlock;
  // For 'test'
  options?: Record<'A' | 'B' | 'C' | 'D', string>;
  // For 'matching' (shared A-F choices)
  matchingGroupId?: string;
  matchingOptions?: Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F', string>;
  // For 'two_part_written'
  partALabel?: string;
  partBLabel?: string;
  // Points
  points: number;
  partAPoints?: number;
  partBPoints?: number;
}

export interface MockTest {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  mode: MockMode;
  status: MockStatus;
  durationMinutes: number;
  minAge?: number | null;
  maxAge?: number | null;
  startsAtMs?: number | null;
  entryEndsAtMs?: number | null;
  closesAtMs?: number | null;
  resultsReleaseAtMs?: number | null;
  liveStartedAtMs?: number | null;
  resultsPublished: boolean;
  raschConfig?: RaschConfig;
  passages: MockPassage[];
  questions: MockQuestion[];
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface MockKeyEntry {
  correctOption?: string;
  acceptableAnswers?: string[];
  acceptableAnswersA?: string[];
  acceptableAnswersB?: string[];
}

export interface MockKeyDoc {
  mockId: string;
  keys: Record<string, MockKeyEntry>;
}

export interface MockAnswerValue {
  option?: string;
  text?: string;
  partA?: string;
  partB?: string;
  flagged?: boolean;
}

export interface MockQuestionGrade {
  earned: number;
  earnedA?: number;
  earnedB?: number;
  maxPoints: number;
  autoMatched: boolean;
  autoMatchedA?: boolean;
  autoMatchedB?: boolean;
  needsManualReview: boolean;
  overridden?: boolean;
}

export interface MockResultDoc {
  id: string;
  uid?: string;
  mockId: string;
  mockTitle: string;
  name: string;
  age: number;
  telegram: string;
  region: string;
  district: string;
  answers: Record<string, MockAnswerValue>;
  status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi';
  startedAt: Timestamp | null;
  finishedAt: Timestamp | null;
  warnings: string[];
  testScore?: number;
  writtenScore?: number;
  totalScore?: number;
  questionGrades?: Record<string, MockQuestionGrade>;
  needsManualReview?: boolean;
  // Rasch 1PL Analytics Fields
  rawScore?: number;
  maxRawScore?: number;
  correctCount?: number;
  incorrectCount?: number;
  totalGradedQuestions?: number;
  theta?: number;
  thetaSe?: number;
  raschScore?: number;
  grade?: RaschGradeLabel;
  isProvisional?: boolean;
  personFitInfit?: number;
  personFitOutfit?: number;
}

export interface MockItemAnalysisEntry {
  order: number;
  isCorrect: boolean;
  isPartial?: boolean;
  isUngraded?: boolean;
  earned: number;
  maxPoints: number;
  difficultyB: number;
  difficultyLabel: string;
  isReliable: boolean;
}

export interface MockPublicResult {
  id: string;
  mockId: string;
  mockTitle: string;
  telegram: string;
  totalScore: number;
  rank: number;
  totalParticipants: number;
  publishedAtMs: number;
  // Rasch Public Breakdown (no answer keys)
  raschEnabled?: boolean;
  raschScore?: number;
  grade?: RaschGradeLabel;
  correctCount?: number;
  incorrectCount?: number;
  totalQuestions?: number;
  theta?: number;
  thetaSe?: number;
  isProvisional?: boolean;
  rawScore?: number;
  maxRawScore?: number;
  itemAnalysis?: MockItemAnalysisEntry[];
}

export interface MockCalibrationDoc {
  mockId: string;
  enabled: boolean;
  isCalibrated: boolean;
  isProvisional: boolean;
  participantCount: number;
  minSampleSize: number;
  scaleMean: number;
  scaleSlope: number;
  thresholds: {
    c: number;
    cPlus: number;
    b: number;
    bPlus: number;
    a: number;
    aPlus: number;
  };
  personReliability: number;
  cronbachAlpha: number;
  meanTheta: number;
  sdTheta: number;
  itemStats: RaschItemStat[];
  calibratedAtMs?: number;
}

export const DEFAULT_MOCK_SUBJECT: MockSubject = {
  id: 'ona_tili',
  name: 'Ona tili va adabiyot',
};
