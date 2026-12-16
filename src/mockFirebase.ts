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
import {
  DEFAULT_RASCH_CONFIG,
  normalizeRaschConfig,
  type RaschConfig,
  type RaschGradeLabel,
  type RaschItemStat,
  type RaschPersonEstimate,
} from '../shared/rasch.ts';
import { auth, db, getCachedIdToken } from './firebase';
import {
  ONA_TILI_10_VARIANT_MOCK,
  ONA_TILI_10_VARIANT_MOCK_ID,
} from './data/onaTili10VariantMock';
import {
  ONA_TILI_6_VARIANT_MOCK,
  ONA_TILI_6_VARIANT_MOCK_ID,
} from './data/onaTili6VariantMock';
import {
  DEFAULT_MOCK_SUBJECT,
  type MockAnswerValue,
  type MockCalibrationDoc,
  type MockItemAnalysisEntry,
  type MockKeyDoc,
  type MockKeyEntry,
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

export function sanitizeAnswersMap(
  answers: Record<string, MockAnswerValue>
): Record<string, MockAnswerValue> {
  const out: Record<string, MockAnswerValue> = {};
  for (const [qId, val] of Object.entries(answers ?? {})) {
    if (!val || typeof val !== 'object') continue;
    const clean: MockAnswerValue = {};
    if (typeof val.option === 'string' && val.option.trim().length > 0) {
      clean.option = val.option;
    }
    if (typeof val.text === 'string') {
      clean.text = val.text;
    }
    if (typeof val.partA === 'string') {
      clean.partA = val.partA;
    }
    if (typeof val.partB === 'string') {
      clean.partB = val.partB;
    }
    if (typeof val.flagged === 'boolean') {
      clean.flagged = val.flagged;
    }
    if (Object.keys(clean).length > 0) {
      out[qId] = clean;
    }
  }
  return out;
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
    entryEndsAtMs: data.entryEndsAt instanceof Timestamp ? data.entryEndsAt.toMillis() : null,
    closesAtMs: data.closesAt instanceof Timestamp ? data.closesAt.toMillis() : null,
    resultsReleaseAtMs:
      data.resultsReleaseAt instanceof Timestamp ? data.resultsReleaseAt.toMillis() : null,
    liveStartedAtMs:
      data.liveStartedAt instanceof Timestamp ? data.liveStartedAt.toMillis() : null,
    resultsPublished: Boolean(data.resultsPublished ?? false),
    raschConfig: data.raschConfig
      ? normalizeRaschConfig(data.raschConfig as Partial<RaschConfig>)
      : { ...DEFAULT_RASCH_CONFIG },
    passages: passagesRaw as MockPassage[],
    questions: (questionsRaw as MockQuestion[]).slice().sort((a, b) => a.order - b.order),
    createdAtMs: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : undefined,
    updatedAtMs: data.updatedAt instanceof Timestamp ? data.updatedAt.toMillis() : undefined,
  };
}

const BUILTIN_PUBLIC_MOCKS: MockTest[] = [
  ONA_TILI_6_VARIANT_MOCK,
  ONA_TILI_10_VARIANT_MOCK,
];

export async function fetchPublicMocks(): Promise<MockTest[]> {
  try {
    const q = query(
      collection(db, 'mockTests'),
      where('status', 'in', ['upcoming', 'live', 'closed']),
      limit(100)
    );
    const snap = await getDocs(q);
    const list = snap.docs
      .map((d) => mapMockTestDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));

    for (const builtinMock of BUILTIN_PUBLIC_MOCKS) {
      if (list.some((m) => m.id === builtinMock.id)) continue;
      try {
        const directSnap = await getDoc(doc(db, 'mockTests', builtinMock.id));
        if (!directSnap.exists()) {
          list.push(builtinMock);
        } else {
          const mapped = mapMockTestDoc(
            directSnap.id,
            directSnap.data() as Record<string, unknown>
          );
          if (mapped.status !== 'draft') {
            list.push(mapped);
          }
        }
      } catch (directErr: unknown) {
        const code = (directErr as { code?: string } | null)?.code;
        if (code !== 'permission-denied') {
          list.push(builtinMock);
        }
        // permission-denied means document exists in Firestore with status == 'draft'
      }
    }
    return list;
  } catch {
    return [...BUILTIN_PUBLIC_MOCKS];
  }
}

export async function fetchAllMocksAdmin(): Promise<MockTest[]> {
  console.log("[Admin Mock Read] mockTests kolleksiyasi o'qilmoqda...");
  const q = query(collection(db, 'mockTests'), orderBy('createdAt', 'desc'), limit(100));
  const snap = await getDocs(q);
  const list = snap.docs.map((d) => mapMockTestDoc(d.id, d.data() as Record<string, unknown>));
  if (!list.some((m) => m.id === ONA_TILI_6_VARIANT_MOCK_ID)) {
    list.push(ONA_TILI_6_VARIANT_MOCK);
  }
  if (!list.some((m) => m.id === ONA_TILI_10_VARIANT_MOCK_ID)) {
    list.push(ONA_TILI_10_VARIANT_MOCK);
  }
  console.log(`[Admin Mock Read] ${list.length} ta mock yuklandi.`);
  return list;
}

export async function fetchMockKeyAdmin(mockId: string): Promise<MockKeyDoc> {
  console.log(`[Admin Kalit O'qish] mockKeys/${mockId} o'qilmoqda...`);
  const snap = await getDoc(doc(db, 'mockKeys', mockId));
  if (!snap.exists()) {
    console.warn(`[Admin Kalit O'qish] mockKeys/${mockId} hujjati topilmadi.`);
    return { mockId, keys: {} };
  }
  const data = snap.data();
  const keys = (data.keys as MockKeyDoc['keys']) ?? {};
  console.log(`[Admin Kalit O'qish] mockKeys/${mockId} yuklandi (${Object.keys(keys).length} ta kalit).`);
  return {
    mockId: String(data.mockId ?? mockId),
    keys,
  };
}

export async function fetchMockCalibration(mockId: string): Promise<MockCalibrationDoc | null> {
  try {
    const snap = await getDoc(doc(db, 'mockCalibration', mockId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      mockId: String(data.mockId ?? mockId),
      enabled: Boolean(data.enabled ?? true),
      isCalibrated: Boolean(data.isCalibrated ?? false),
      isProvisional: Boolean(data.isProvisional ?? true),
      participantCount: Number(data.participantCount ?? 0),
      minSampleSize: Number(data.minSampleSize ?? 10),
      scaleMean: Number(data.scaleMean ?? 50),
      scaleSlope: Number(data.scaleSlope ?? 10),
      thresholds: (data.thresholds as MockCalibrationDoc['thresholds']) ?? {
        c: 46,
        cPlus: 50,
        b: 55,
        bPlus: 60,
        a: 65,
        aPlus: 70,
      },
      personReliability: Number(data.personReliability ?? 0),
      cronbachAlpha: Number(data.cronbachAlpha ?? 0),
      meanTheta: Number(data.meanTheta ?? 0),
      sdTheta: Number(data.sdTheta ?? 0),
      itemStats: Array.isArray(data.itemStats) ? (data.itemStats as RaschItemStat[]) : [],
      calibratedAtMs:
        data.calibratedAt instanceof Timestamp ? data.calibratedAt.toMillis() : undefined,
    };
  } catch {
    return null;
  }
}

export function mapMockResultDoc(id: string, data: Record<string, unknown>): MockResultDoc {
  return {
    id,
    uid: typeof data.uid === 'string' ? data.uid : undefined,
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
    rawScore: typeof data.rawScore === 'number' ? data.rawScore : undefined,
    maxRawScore: typeof data.maxRawScore === 'number' ? data.maxRawScore : undefined,
    correctCount: typeof data.correctCount === 'number' ? data.correctCount : undefined,
    incorrectCount: typeof data.incorrectCount === 'number' ? data.incorrectCount : undefined,
    totalGradedQuestions:
      typeof data.totalGradedQuestions === 'number' ? data.totalGradedQuestions : undefined,
    theta: typeof data.theta === 'number' ? data.theta : undefined,
    thetaSe: typeof data.thetaSe === 'number' ? data.thetaSe : undefined,
    raschScore: typeof data.raschScore === 'number' ? data.raschScore : undefined,
    grade: typeof data.grade === 'string' ? (data.grade as RaschGradeLabel) : undefined,
    isProvisional: typeof data.isProvisional === 'boolean' ? data.isProvisional : undefined,
    personFitInfit: typeof data.personFitInfit === 'number' ? data.personFitInfit : undefined,
    personFitOutfit: typeof data.personFitOutfit === 'number' ? data.personFitOutfit : undefined,
  };
}

export async function fetchMockPublicResult(
  mockId: string,
  telegram: string
): Promise<MockPublicResult | null> {
  const docId = getMockResultDocId(mockId, telegram);
  if (!docId) return null;
  console.log(`[MockPublic O'qish] Hujjat tekshirilmoqda: mockPublic/${docId}`);
  try {
    const snap = await getDoc(doc(db, 'mockPublic', docId));
    if (!snap.exists()) {
      console.warn(`[MockPublic O'qish] Hujjat topilmadi: mockPublic/${docId}`);
      return null;
    }
    const data = snap.data();
    console.log(`[MockPublic O'qish] Natija topildi: mockPublic/${docId}`, {
      rank: data.rank,
      raschScore: data.raschScore,
      totalScore: data.totalScore,
    });
    return {
      id: snap.id,
      mockId: String(data.mockId ?? mockId),
      mockTitle: String(data.mockTitle ?? ''),
      telegram: String(data.telegram ?? telegram),
      totalScore: Number(data.totalScore ?? 0),
      rank: Number(data.rank ?? 0),
      totalParticipants: Number(data.totalParticipants ?? 0),
      publishedAtMs: data.publishedAt instanceof Timestamp ? data.publishedAt.toMillis() : Date.now(),
      raschEnabled: typeof data.raschEnabled === 'boolean' ? data.raschEnabled : undefined,
      raschScore: typeof data.raschScore === 'number' ? data.raschScore : undefined,
      grade: typeof data.grade === 'string' ? (data.grade as RaschGradeLabel) : undefined,
      correctCount: typeof data.correctCount === 'number' ? data.correctCount : undefined,
      incorrectCount: typeof data.incorrectCount === 'number' ? data.incorrectCount : undefined,
      totalQuestions: typeof data.totalQuestions === 'number' ? data.totalQuestions : undefined,
      theta: typeof data.theta === 'number' ? data.theta : undefined,
      thetaSe: typeof data.thetaSe === 'number' ? data.thetaSe : undefined,
      isProvisional: typeof data.isProvisional === 'boolean' ? data.isProvisional : undefined,
      rawScore: typeof data.rawScore === 'number' ? data.rawScore : undefined,
      maxRawScore: typeof data.maxRawScore === 'number' ? data.maxRawScore : undefined,
      itemAnalysis: Array.isArray(data.itemAnalysis)
        ? (data.itemAnalysis as MockItemAnalysisEntry[])
        : undefined,
    };
  } catch (error) {
    console.error(`[MockPublic O'qish] Xatolik (mockPublic/${docId}):`, error);
    throw error;
  }
}

export interface ServerMockScoreResponse {
  available: boolean;
  releaseAtMs?: number;
  message?: string;
  raschEnabled?: boolean;
  raschScore?: number;
  grade?: RaschGradeLabel;
  theta?: number;
  thetaSe?: number;
  isProvisional?: boolean;
  rawScore?: number;
  maxRawScore?: number;
  correctCount?: number;
  incorrectCount?: number;
  ungradedCount?: number;
  totalQuestions?: number;
  needsManualReview?: boolean;
  itemAnalysis?: MockItemAnalysisEntry[];
}

export async function requestServerMockScore(
  mockId: string,
  answers: Record<string, MockAnswerValue>
): Promise<ServerMockScoreResponse | null> {
  try {
    const res = await fetch('/api/mock/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mockId, answers }),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerMockScoreResponse;
  } catch {
    return null;
  }
}

export async function fetchAdminBuiltinKeys(
  mockId: string
): Promise<Record<string, MockKeyEntry> | null> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) return null;
  const res = await fetch(`/api/admin/builtin-keys/${encodeURIComponent(mockId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { keys?: Record<string, MockKeyEntry> };
  return data.keys ?? null;
}

export interface ServerCalibrationResponse {
  ok: boolean;
  mockId: string;
  published: boolean;
  publishedCount?: number;
  publishedDocIds?: string[];
  calibration: MockCalibrationDoc;
  participantEstimates: Record<string, RaschPersonEstimate>;
}

export async function requestServerRaschCalibrate(params: {
  mockId: string;
  raschConfig?: Partial<RaschConfig>;
  publishResults?: boolean;
}): Promise<ServerCalibrationResponse> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Admin sessiyasi topilmadi. Google bilan qayta kiring.');
  }
  console.log('[Admin Rasch API] So‘rov yuborilmoqda:', params);
  const res = await fetch('/api/rasch/calibrate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as ServerCalibrationResponse & { error?: string };
  if (!res.ok) {
    console.error('[Admin Rasch API] Xatolik javobi:', res.status, data);
    throw new Error(data.error || 'Serverda Rasch kalibratsiyasi bajarilmadi.');
  }
  console.log('[Admin Rasch API] Muvaffaqiyatli javob:', {
    mockId: data.mockId,
    published: data.published,
    publishedCount: data.publishedCount,
    participantCount: data.calibration.participantCount,
  });
  return data;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { doubleValue: 0 };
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

function buildMockCommitPayload(
  docId: string,
  answers: Record<string, MockAnswerValue>,
  warnings: string[],
  status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi'
): { url: string; body: string } {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const apiKey = firebaseConfig.apiKey;
  const docPath = `projects/${projectId}/databases/${databaseId}/documents/mockResults/${docId}`;
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:commit?key=${encodeURIComponent(apiKey)}`;

  const cleanAnswers = sanitizeAnswersMap(answers);
  const updateFields: Record<string, unknown> = {
    answers: toFirestoreValue(cleanAnswers),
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

  return { url, body };
}

export async function commitMockResultFinalRest(
  docId: string,
  answers: Record<string, MockAnswerValue>,
  warnings: string[],
  status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi'
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { url, body } = buildMockCommitPayload(docId, answers, warnings, status);
    const token = (await auth.currentUser?.getIdToken().catch(() => null)) ?? getCachedIdToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    console.log(`[Mock Save REST] Yuborilmoqda: mockResults/${docId}, status=${status}`);
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body,
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error(`[Mock Save REST] HTTP ${res.status} xatosi:`, txt);
      return { ok: false, error: `HTTP ${res.status}: ${txt}` };
    }
    console.log(`[Mock Save REST] Muvaffaqiyatli saqlandi: mockResults/${docId}`);
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('[Mock Save REST] Tarmoq xatosi:', msg);
    return { ok: false, error: msg };
  }
}

export function sendKeepaliveMockCommit(
  docId: string,
  answers: Record<string, MockAnswerValue>,
  warnings: string[],
  status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi'
): void {
  try {
    const { url, body } = buildMockCommitPayload(docId, answers, warnings, status);
    const token = getCachedIdToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    console.log(`[Mock Save Keepalive] Yuborilmoqda: mockResults/${docId}, status=${status}`);
    void fetch(url, {
      method: 'POST',
      headers,
      body,
      keepalive: true,
    })
      .then(async (res) => {
        if (!res.ok) {
          const txt = await res.text().catch(() => '');
          console.error(`[Mock Save Keepalive] HTTP ${res.status}:`, txt);
        }
      })
      .catch((err) => {
        console.warn('[Mock Save Keepalive] Fetch xatosi:', err);
      });
  } catch {
    // Best-effort keepalive
  }
}
