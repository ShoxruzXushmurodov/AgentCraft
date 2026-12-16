import { signInAnonymously, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ADMIN_EMAIL, DEFAULT_TEST_ID, DEFAULT_TEST_TITLE, type TestStatus } from './data/questions';
import { auth, db, type CandidateRegistration, type ResultDocument } from './firebase';
import { mapMockResultDoc } from './mockFirebase';
import type { MockResultDoc } from './types/mock';
import { clearAllMockLocks } from './utils/mockStorage';
import { clearAllTestLocks } from './utils/storage';

export interface UserAccount {
  username: string;
  name: string;
  age: number;
  telegram: string;
  region: string;
  district: string;
  uid: string | null;
  createdAtMs: number;
}

export const TAKEN_USERNAME_ERROR =
  "Bu username allaqachon band. Agar bu sizning akkauntingiz bo'lsa, avval ishlatgan qurilmangizdan kiring yoki administratorga murojaat qiling.";

export const ANONYMOUS_AUTH_DISABLED_ERROR =
  "Firebase Authentication'da Anonymous (anonim) kirish yoqilmagan. Administrator Firebase Console -> Authentication -> Sign-in method bo'limidan Anonymous usulini yoqishi kerak.";

export function normalizeUsernameHandle(telegram: string): string {
  return telegram.trim().replace(/^@/, '').toLowerCase();
}

export function isAdminFirebaseUser(user: { email?: string | null; emailVerified?: boolean } | null): boolean {
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified === true);
}

function isPermissionDeniedError(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code ?? '';
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    code === 'permission-denied' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('insufficient permissions')
  );
}

function mapUserAccountDoc(id: string, data: Record<string, unknown>): UserAccount {
  return {
    username: id,
    name: String(data.name ?? ''),
    age: Number(data.age ?? 0),
    telegram: String(data.telegram ?? `@${id}`),
    region: String(data.region ?? ''),
    district: String(data.district ?? ''),
    uid: typeof data.uid === 'string' ? data.uid : null,
    createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now(),
  };
}

export async function ensureAnonymousAuth(): Promise<string> {
  if (auth.currentUser && !isAdminFirebaseUser(auth.currentUser)) {
    return auth.currentUser.uid;
  }
  if (auth.currentUser && isAdminFirebaseUser(auth.currentUser)) {
    return auth.currentUser.uid;
  }

  try {
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/admin-restricted-operation'
    ) {
      throw new Error(ANONYMOUS_AUTH_DISABLED_ERROR);
    }
    throw error;
  }
}

export async function fetchUserAccountByUid(uid: string): Promise<UserAccount | null> {
  if (!uid) return null;
  try {
    const q = query(collection(db, 'users'), where('uid', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapUserAccountDoc(d.id, d.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function registerOrBindUserAccount(data: CandidateRegistration): Promise<UserAccount> {
  const uid = await ensureAnonymousAuth();
  const username = normalizeUsernameHandle(data.telegram);
  const cleanTelegram = `@${data.telegram.trim().replace(/^@/, '')}`;
  const userRef = doc(db, 'users', username);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        name: data.name,
        age: data.age,
        telegram: cleanTelegram,
        region: data.region,
        district: data.district,
        uid,
        createdAt: serverTimestamp(),
      });
      const createdSnap = await getDoc(userRef);
      if (createdSnap.exists()) {
        return mapUserAccountDoc(createdSnap.id, createdSnap.data() as Record<string, unknown>);
      }
      return {
        username,
        name: data.name,
        age: data.age,
        telegram: cleanTelegram,
        region: data.region,
        district: data.district,
        uid,
        createdAtMs: Date.now(),
      };
    }

    const existing = mapUserAccountDoc(snap.id, snap.data() as Record<string, unknown>);
    if (existing.uid && existing.uid !== uid) {
      throw new Error(TAKEN_USERNAME_ERROR);
    }

    await updateDoc(userRef, {
      uid,
      name: data.name,
      age: data.age,
      region: data.region,
      district: data.district,
    });

    return {
      ...existing,
      uid,
      name: data.name,
      age: data.age,
      region: data.region,
      district: data.district,
    };
  } catch (error) {
    if (error instanceof Error && error.message === TAKEN_USERNAME_ERROR) {
      throw error;
    }

    if (isPermissionDeniedError(error)) {
      // Document exists and is unreadable by current uid.
      // Try reclaiming if Admin previously cleared uid to null for device rebinding.
      try {
        await updateDoc(userRef, {
          uid,
          name: data.name,
          age: data.age,
          region: data.region,
          district: data.district,
        });
        const reclaimedSnap = await getDoc(userRef);
        if (reclaimedSnap.exists()) {
          return mapUserAccountDoc(
            reclaimedSnap.id,
            reclaimedSnap.data() as Record<string, unknown>
          );
        }
        return {
          username,
          name: data.name,
          age: data.age,
          telegram: cleanTelegram,
          region: data.region,
          district: data.district,
          uid,
          createdAtMs: Date.now(),
        };
      } catch (reclaimError) {
        if (isPermissionDeniedError(reclaimError)) {
          throw new Error(TAKEN_USERNAME_ERROR);
        }
        throw reclaimError;
      }
    }

    throw error;
  }
}

export async function updateUserProfile(
  username: string,
  patch: {
    name: string;
    age: number;
    region: string;
    district: string;
  }
): Promise<void> {
  await updateDoc(doc(db, 'users', username), {
    name: patch.name,
    age: patch.age,
    region: patch.region,
    district: patch.district,
  });
}

export async function signOutUserAccount(): Promise<void> {
  clearAllTestLocks();
  clearAllMockLocks();
  if (auth.currentUser && !isAdminFirebaseUser(auth.currentUser)) {
    await signOut(auth);
  }
}

export async function fetchMyTestResults(uid: string): Promise<ResultDocument[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'results'), where('uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    const list: ResultDocument[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        uid: typeof data.uid === 'string' ? data.uid : undefined,
        name: String(data.name ?? ''),
        age: Number(data.age ?? 0),
        telegram: String(data.telegram ?? ''),
        region: String(data.region ?? ''),
        district: String(data.district ?? ''),
        testId: String(data.testId ?? DEFAULT_TEST_ID),
        testTitle: String(data.testTitle ?? DEFAULT_TEST_TITLE),
        answers: String(data.answers ?? ''),
        status: (data.status as TestStatus) ?? 'jarayonda',
        startedAt: (data.startedAt as Timestamp | null) ?? null,
        finishedAt: (data.finishedAt as Timestamp | null) ?? null,
        warnings: Array.isArray(data.warnings) ? data.warnings.map(String) : [],
      };
    });
    return list.sort((a, b) => (b.startedAt?.toMillis() ?? 0) - (a.startedAt?.toMillis() ?? 0));
  } catch {
    return [];
  }
}

export async function fetchMyMockResults(uid: string): Promise<MockResultDoc[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'mockResults'), where('uid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMockResultDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.startedAt?.toMillis() ?? 0) - (a.startedAt?.toMillis() ?? 0));
  } catch {
    return [];
  }
}

export async function fetchAllUserAccountsAdmin(): Promise<UserAccount[]> {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(500));
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapUserAccountDoc(d.id, d.data() as Record<string, unknown>));
}

export async function rebindUserDeviceAdmin(username: string): Promise<void> {
  await updateDoc(doc(db, 'users', username), {
    uid: null,
  });
}
