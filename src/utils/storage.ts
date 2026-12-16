import { DEFAULT_TEST_ID, type QuestionItem, type TestStatus } from '../data/questions';

const LOCK_STORAGE_PREFIX = 'agentcraft_test_lock_v1';
const THEME_STORAGE_KEY = 'agentcraft_theme_v1';

export interface StoredTestLock {
  status: Exclude<TestStatus, 'jarayonda'>;
  telegram: string;
  name: string;
  age?: number;
  region?: string;
  district?: string;
  testId: string;
  testTitle: string;
  answers: string;
  questions: QuestionItem[];
  warnings?: string[];
  startedAtMs?: number;
  finishedAtMs: number;
}

function getStorageKey(testId: string): string {
  return testId === DEFAULT_TEST_ID
    ? LOCK_STORAGE_PREFIX
    : `${LOCK_STORAGE_PREFIX}__${testId}`;
}

export function getTestLock(testId: string = DEFAULT_TEST_ID): StoredTestLock | null {
  try {
    const raw = window.localStorage.getItem(getStorageKey(testId));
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
        age: typeof parsed.age === 'number' ? parsed.age : undefined,
        region: typeof parsed.region === 'string' ? parsed.region : undefined,
        district: typeof parsed.district === 'string' ? parsed.district : undefined,
        testId: typeof parsed.testId === 'string' ? parsed.testId : testId,
        testTitle: typeof parsed.testTitle === 'string' ? parsed.testTitle : 'AgentCraft testi',
        answers: typeof parsed.answers === 'string' ? parsed.answers : '',
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
        warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
        startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : undefined,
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
    window.localStorage.setItem(getStorageKey(lock.testId), JSON.stringify(lock));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getAllTestLocks(): StoredTestLock[] {
  const results: StoredTestLock[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(LOCK_STORAGE_PREFIX)) {
        const raw = window.localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as Partial<StoredTestLock>;
        if (
          parsed &&
          (parsed.status === 'topshirildi' ||
            parsed.status === 'vaqt tugadi' ||
            parsed.status === 'chiqib ketgan') &&
          typeof parsed.telegram === 'string' &&
          typeof parsed.name === 'string'
        ) {
          results.push({
            status: parsed.status,
            telegram: parsed.telegram,
            name: parsed.name,
            age: typeof parsed.age === 'number' ? parsed.age : undefined,
            region: typeof parsed.region === 'string' ? parsed.region : undefined,
            district: typeof parsed.district === 'string' ? parsed.district : undefined,
            testId: typeof parsed.testId === 'string' ? parsed.testId : DEFAULT_TEST_ID,
            testTitle: typeof parsed.testTitle === 'string' ? parsed.testTitle : 'AgentCraft testi',
            answers: typeof parsed.answers === 'string' ? parsed.answers : '',
            questions: Array.isArray(parsed.questions) ? parsed.questions : [],
            warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
            startedAtMs: typeof parsed.startedAtMs === 'number' ? parsed.startedAtMs : undefined,
            finishedAtMs: typeof parsed.finishedAtMs === 'number' ? parsed.finishedAtMs : Date.now(),
          });
        }
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return results.sort((a, b) => b.finishedAtMs - a.finishedAtMs);
}

export function clearAllTestLocks(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(LOCK_STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
}

export type ThemeMode = 'light' | 'dark';

export function getStoredTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Default to light
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
