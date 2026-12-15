import type { Timestamp } from 'firebase/firestore';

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
  liveStartedAtMs?: number | null;
  resultsPublished: boolean;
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
}

export const DEFAULT_MOCK_SUBJECT: MockSubject = {
  id: 'ona_tili',
  name: 'Ona tili va adabiyot',
};
