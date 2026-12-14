import type { TestStatus } from '../data/questions';

const LOCK_STORAGE_KEY = 'agentcraft_test_lock_v1';

export interface StoredTestLock {
  status: Exclude<TestStatus, 'jarayonda'>;
  telegram: string;
  name: string;
  finishedAtMs: number;
}

export function getTestLock(): StoredTestLock | null {
  try {
    const raw = window.localStorage.getItem(LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTestLock>;
    if (
      parsed &&
      (parsed.status === 'topshirildi' ||
        parsed.status === 'vaqt tugadi' ||
        parsed.status === 'chiqib ketgan') &&
      typeof parsed.telegram === 'string' &&
      typeof parsed.name === 'string'
    ) {
      return {
        status: parsed.status,
        telegram: parsed.telegram,
        name: parsed.name,
        finishedAtMs: typeof parsed.finishedAtMs === 'number' ? parsed.finishedAtMs : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function setTestLock(lock: StoredTestLock): void {
  try {
    window.localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(lock));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
