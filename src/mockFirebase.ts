import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { db } from './firebase';
import {
  DEFAULT_MOCK_SUBJECT,
  type MockAnswerValue,
  type MockKeyDoc,
  type MockPassage,
  type MockPublicResult,
  type MockQuestion,
  type MockQuestionGrade,
  type MockResultDoc,
  type MockSubject,
  type MockTest,
} from './types/mock';

export function getMockResultDocId(mockId: string, telegram: string): string {
  const handle = telegram.trim().replace(/^@/, '').toLowerCase();
  return `${mockId}_${handle}`;
}

export async function fetchMockSubjects(): Promise<MockSubject[]> {
  try {
    const q = query(collection(db, 'mockSubjects'), orderBy('createdAt', 'asc'), limit(50));
    const snap = await getDocs(q);
    const list: MockSubject[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? d.id),
        createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined,
      };
    });
    const hasDefault = list.some((s) => s.id === DEFAULT_MOCK_SUBJECT.id);
    return hasDefault ? list : [DEFAULT_MOCK_SUBJECT, ...list];
  } catch {
    return [DEFAULT_MOCK_SUBJECT];
  }
}

export function mapMockTestDoc(id: string, data: Record<string, unknown>): MockTest {
  const passagesRaw = Array.isArray(data.passages) ? data.passages : [];
  const questionsRaw = Array.isArray(data.questions) ? data.questions : [];
  return {
    id,
    title: String(data.title ?? ''),
    subjectId: String(data.subjectId ?? DEFAULT_MOCK_SUBJECT.id),
    subjectName: String(data.subjectName ?? DEFAULT_MOCK_SUBJECT.name),
    mode: (data.mode as MockTest['mode']) ?? 'mashq',
    status: (data.status as MockTest['status']) ?? 'draft',
    durationMinutes: Number(data.durationMinutes ?? 60),
    minAge: typeof data.minAge === 'number' ? data.minAge : null,
    maxAge: typeof data.maxAge === 'number' ? data.maxAge : null,
    startsAtMs: data.startsAt instanceof Timestamp ? data.startsAt.toMillis() : null,
    liveStartedAtMs:
      data.liveStartedAt instanceof Timestamp ? data.liveStartedAt.toMillis() : null,
    resultsPublished: Boolean(data.resultsPublished ?? false),
    passages: passagesRaw as MockPassage[],
    questions: (questionsRaw as MockQuestion[]).slice().sort((a, b) => a.order - b.order),
    createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined,
    updatedAtMs: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined,
  };
}

export async function fetchPublicMocks(): Promise<MockTest[]> {
  try {
    const q = query(
      collection(db, 'mockTests'),
      where('status', 'in', ['upcoming', 'live', 'closed']),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapMockTestDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch {
    return [];
  }
}

export async function fetchAllMocksAdmin(): Promise<MockTest[]> {
  const q = query(collection(db, 'mockTests'), orderBy('createdAt', 'desc'), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapMockTestDoc(d.id, d.data() as Record<string, unknown>));
}

export async function fetchMockKeyAdmin(mockId: string): Promise<MockKeyDoc> {
  const snap = await getDoc(doc(db, 'mockKeys', mockId));
  if (!snap.exists()) {
    return { mockId, keys: {} };
  }
  const data = snap.data();
  return {
    mockId: String(data.mockId ?? mockId),
    keys: (data.keys as MockKeyDoc['keys']) ?? {},
  };
}

export function mapMockResultDoc(id: string, data: Record<string, unknown>): MockResultDoc {
  return {
    id,
    mockId: String(data.mockId ?? ''),
    mockTitle: String(data.mockTitle ?? ''),
    name: String(data.name ?? ''),
    age: Number(data.age ?? 0),
    telegram: String(data.telegram ?? ''),
    region: String(data.region ?? ''),
    district: String(data.district ?? ''),
    answers: (data.answers as Record<string, MockAnswerValue>) ?? {},
    status: (data.status as MockResultDoc['status']) ?? 'jarayonda',
    startedAt: (data.startedAt as Timestamp | null) ?? null,
    finishedAt: (data.finishedAt as Timestamp | null) ?? null,
    warnings: Array.isArray(data.warnings) ? data.warnings.map(String) : [],
    testScore: typeof data.testScore === 'number' ? data.testScore : undefined,
    writtenScore: typeof data.writtenScore === 'number' ? data.writtenScore : undefined,
    totalScore: typeof data.totalScore === 'number' ? data.totalScore : undefined,
    questionGrades: (data.questionGrades as Record<string, MockQuestionGrade>) ?? undefined,
    needsManualReview:
      typeof data.needsManualReview === 'boolean' ? data.needsManualReview : undefined,
  };
}

export async function fetchMockPublicResult(
  mockId: string,
  telegram: string
): Promise<MockPublicResult | null> {
  const docId = getMockResultDocId(mockId, telegram);
  if (!docId) return null;
  const snap = await getDoc(doc(db, 'mockPublic', docId));
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    id: snap.id,
    mockId: String(data.mockId ?? mockId),
    mockTitle: String(data.mockTitle ?? ''),
    telegram: String(data.telegram ?? telegram),
    totalScore: Number(data.totalScore ?? 0),
    rank: Number(data.rank ?? 0),
    totalParticipants: Number(data.totalParticipants ?? 0),
    publishedAtMs: data.publishedAt instanceof Timestamp ? data.publishedAt.toMillis() : Date.now(),
  };
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function sendKeepaliveMockCommit(
  docId: string,
  answers: Record<string, MockAnswerValue>,
  warnings: string[],
  status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi'
): void {
  try {
    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const apiKey = firebaseConfig.apiKey;
    const docPath = `projects/${projectId}/databases/${databaseId}/documents/mockResults/${docId}`;
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:commit?key=${encodeURIComponent(apiKey)}`;

    const updateFields: Record<string, unknown> = {
      answers: toFirestoreValue(answers),
      status: { stringValue: status },
      warnings: {
        arrayValue: {
          values: warnings.slice(0, 50).map((w) => ({ stringValue: w.slice(0, 200) })),
        },
      },
    };

    const updateMaskPaths = ['answers', 'status', 'warnings'];
    const updateTransforms: Array<Record<string, unknown>> = [];

    if (status === 'jarayonda') {
      updateFields.finishedAt = { nullValue: null };
      updateMaskPaths.push('finishedAt');
    } else {
      updateTransforms.push({
        fieldPath: 'finishedAt',
        setToServerValue: 'REQUEST_TIME',
      });
    }

    const body = JSON.stringify({
      writes: [
        {
          update: {
            name: docPath,
            fields: updateFields,
          },
          updateMask: {
            fieldPaths: updateMaskPaths,
          },
          ...(updateTransforms.length > 0 ? { updateTransforms } : {}),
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
    // Best-effort keepalive
  }
}
