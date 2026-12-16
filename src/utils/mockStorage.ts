import type { ServerMockScoreResponse } from '../mockFirebase';
import type { MockAnswerValue } from '../types/mock';

const MOCK_DRAFT_PREFIX = 'agentcraft_mock_draft_v1_';
const MOCK_LOCK_PREFIX = 'agentcraft_mock_lock_v1_';

export interface MockDraftSnapshot {
  mockId: string;
  telegram: string;
  answers: Record<string, MockAnswerValue>;
  warnings: string[];
  exitCount: number;
  updatedAtMs: number;
}

export interface MockSubmissionLock {
  mockId: string;
  mockTitle: string;
  telegram: string;
  name: string;
  status: 'topshirildi' | 'vaqt tugadi';
  finishedAtMs: number;
  submittedAnswers?: Record<string, MockAnswerValue>;
  serverSummary?: ServerMockScoreResponse | null;
}

export function saveMockDraft(snapshot: MockDraftSnapshot): void {
  try {
    const key = `${MOCK_DRAFT_PREFIX}${snapshot.mockId}_${snapshot.telegram.toLowerCase()}`;
    window.localStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function getMockDraft(mockId: string, telegram: string): MockDraftSnapshot | null {
  try {
    const key = `${MOCK_DRAFT_PREFIX}${mockId}_${telegram.toLowerCase()}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as MockDraftSnapshot;
  } catch {
    return null;
  }
}

export function clearMockDraft(mockId: string, telegram: string): void {
  try {
    const key = `${MOCK_DRAFT_PREFIX}${mockId}_${telegram.toLowerCase()}`;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function setMockSubmissionLock(lock: MockSubmissionLock): void {
  try {
    const key = `${MOCK_LOCK_PREFIX}${lock.mockId}`;
    window.localStorage.setItem(key, JSON.stringify(lock));
  } catch {
    // Ignore
  }
}

export function getMockSubmissionLock(mockId: string): MockSubmissionLock | null {
  try {
    const key = `${MOCK_LOCK_PREFIX}${mockId}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as MockSubmissionLock;
  } catch {
    return null;
  }
}

export function clearAllMockLocks(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && (key.startsWith(MOCK_LOCK_PREFIX) || key.startsWith(MOCK_DRAFT_PREFIX))) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
}
