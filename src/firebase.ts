import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onIdTokenChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TEST_ID,
  DEFAULT_TEST_TITLE,
  type CourseItem,
  type CourseLesson,
  type EventType,
  type QuestionItem,
  type SiteEventItem,
  type SiteSettingsData,
  type TestDefinition,
  type TestStatus,
} from './data/questions';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let cachedIdToken: string | null = null;
onIdTokenChanged(auth, (user) => {
  if (!user) {
    cachedIdToken = null;
    return;
  }
  void user
    .getIdToken()
    .then((token) => {
      cachedIdToken = token;
    })
    .catch(() => {
      cachedIdToken = null;
    });
});

export function getCachedIdToken(): string | null {
  return cachedIdToken;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export interface CandidateRegistration {
  name: string;
  age: number;
  telegram: string;
  region: string;
  district: string;
}

export interface ResultDocument {
  id: string;
  uid?: string;
  name: string;
  age: number;
  telegram: string;
  region: string;
  district: string;
  testId: string;
  testTitle: string;
  answers: string;
  status: TestStatus;
  startedAt: Timestamp | null;
  finishedAt: Timestamp | null;
  warnings: string[];
}

export function getResultDocId(telegram: string, testId: string = DEFAULT_TEST_ID): string {
  const handle = telegram.trim().replace(/^@/, '').toLowerCase();
  return testId === DEFAULT_TEST_ID ? handle : `${handle}__${testId}`;
}

export async function fetchServerClockMs(): Promise<number> {
  const clockId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `clk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const clockRef = doc(db, 'server_clocks', clockId);
  try {
    await setDoc(clockRef, { ts: serverTimestamp() });
    const snap = await getDoc(clockRef);
    const data = snap.data();
    if (data?.ts instanceof Timestamp) {
      return data.ts.toMillis();
    }
  } catch (error) {
    console.warn('Server clock sync fallback:', error);
  }
  return Date.now();
}

export function sendKeepaliveStatusCommit(
  docId: string,
  answers: string,
  warnings: string[],
  status: Exclude<TestStatus, 'jarayonda'>
): void {
  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    const docPath = `projects/${projectId}/databases/${databaseId}/documents/results/${docId}`;
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:commit?key=${encodeURIComponent(apiKey)}`;

    const body = JSON.stringify({
      writes: [
        {
          update: {
            name: docPath,
            fields: {
              answers: { stringValue: answers },
              status: { stringValue: status },
              warnings: {
                arrayValue: {
                  values: warnings.slice(0, 50).map((w) => ({ stringValue: w.slice(0, 200) })),
                },
              },
            },
          },
          updateMask: {
            fieldPaths: ['answers', 'status', 'warnings'],
          },
          updateTransforms: [
            {
              fieldPath: 'finishedAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    });

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cachedIdToken) {
      headers.Authorization = `Bearer ${cachedIdToken}`;
    }

    void fetch(url, {
      method: 'POST',
      headers,
      body,
      keepalive: true,
    });
  } catch {
    // Best-effort keepalive transport on unload
  }
}

export async function fetchSiteSettings(): Promise<SiteSettingsData> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    if (!snap.exists()) return DEFAULT_SITE_SETTINGS;
    const data = snap.data();
    return {
      siteName: String(data.siteName || DEFAULT_SITE_SETTINGS.siteName),
      heroBadge: String(data.heroBadge || DEFAULT_SITE_SETTINGS.heroBadge),
      heroTitle: String(data.heroTitle || DEFAULT_SITE_SETTINGS.heroTitle),
      heroDescription: String(data.heroDescription || DEFAULT_SITE_SETTINGS.heroDescription),
      adminTelegramUrl: String(data.adminTelegramUrl || DEFAULT_SITE_SETTINGS.adminTelegramUrl),
      supportTelegramUrl: String(
        data.supportTelegramUrl || DEFAULT_SITE_SETTINGS.supportTelegramUrl
      ),
      supportYoutubeUrl: String(data.supportYoutubeUrl || DEFAULT_SITE_SETTINGS.supportYoutubeUrl),
      supportGithubUrl: String(data.supportGithubUrl || DEFAULT_SITE_SETTINGS.supportGithubUrl),
      footerText: String(data.footerText || DEFAULT_SITE_SETTINGS.footerText),
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export async function fetchPublicEvents(): Promise<SiteEventItem[]> {
  try {
    const q = query(collection(db, 'events'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        message: String(data.message ?? ''),
        type: (data.type as EventType) ?? 'yangilik',
        createdAtMs: ts,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchPublicCourses(): Promise<CourseItem[]> {
  try {
    const q = query(collection(db, 'courses'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
      const lessonsRaw = Array.isArray(data.lessons) ? data.lessons : [];
      const lessons: CourseLesson[] = lessonsRaw.map((l: Record<string, unknown>, idx: number) => ({
        id: String(l.id ?? `lesson-${idx + 1}`),
        title: String(l.title ?? ''),
        videoUrl: String(l.videoUrl ?? ''),
        duration: String(l.duration ?? ''),
        description: String(l.description ?? ''),
      }));
      return {
        id: d.id,
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        category: String(data.category ?? 'Umumiy'),
        lessons,
        createdAtMs: ts,
      };
    });
  } catch {
    return [];
  }
}

export async function fetchPublicTests(): Promise<TestDefinition[]> {
  try {
    const q = query(collection(db, 'tests'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      const questions: QuestionItem[] = rawQuestions.map(
        (item: Record<string, unknown>, idx: number) => {
          const opts = (item.options ?? {}) as Record<string, unknown>;
          return {
            id: typeof item.id === 'number' ? item.id : idx + 1,
            group: String(item.group ?? 'Savol'),
            text: String(item.text ?? ''),
            options: {
              A: String(opts.A ?? ''),
              B: String(opts.B ?? ''),
              C: String(opts.C ?? ''),
              D: String(opts.D ?? ''),
            },
          };
        }
      );
      return {
        id: d.id,
        title: String(data.title ?? DEFAULT_TEST_TITLE),
        description: String(data.description ?? ''),
        durationMinutes: Number(data.durationMinutes ?? 15),
        isActive: Boolean(data.isActive ?? true),
        isDefault: false,
        questions,
      };
    });
  } catch {
    return [];
  }
}
