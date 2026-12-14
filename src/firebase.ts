import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { TestStatus } from './data/questions';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  name: string;
  age: number;
  telegram: string;
  region: string;
  district: string;
  answers: string;
  status: TestStatus;
  startedAt: Timestamp | null;
  finishedAt: Timestamp | null;
  warnings: string[];
}

export function getResultDocId(telegram: string): string {
  return telegram.trim().replace(/^@/, '').toLowerCase();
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

    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    });
  } catch {
    // Best-effort keepalive transport on unload
  }
}
