import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileJson,
  Loader2,
  Play,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_RASCH_CONFIG,
  normalizeRaschConfig,
  type RaschConfig,
} from '../../shared/rasch';
import { ADMIN_EMAIL } from '../data/questions';
import { ONA_TILI_10_VARIANT_MOCK_ID } from '../data/onaTili10VariantMock';
import { ONA_TILI_6_VARIANT_MOCK_ID } from '../data/onaTili6VariantMock';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  fetchAdminBuiltinKeys,
  fetchAllMocksAdmin,
  fetchMockKeyAdmin,
  mapMockResultDoc,
  requestServerRaschCalibrate,
} from '../mockFirebase';
import {
  DEFAULT_MOCK_SUBJECT,
  type MockExtraBlock,
  type MockGlossaryItem,
  type MockKeyEntry,
  type MockMode,
  type MockPassage,
  type MockPassageKind,
  type MockQuestion,
  type MockQuestionGrade,
  type MockQuestionType,
  type MockResultDoc,
  type MockStatus,
  type MockSubject,
  type MockTest,
} from '../types/mock';
import { gradeMockSubmission, SAMPLE_MOCK_IMPORT_JSON } from '../utils/mockGrading';
import { RaschAnalyticsSection } from './RaschAnalyticsSection';

interface MockAdminTabProps {
  subjects: MockSubject[];
  onRefreshPublicData: () => Promise<void>;
  onNotify: (message: string) => void;
}

type MockAdminSubview = 'editor' | 'results';
type ResultFilter = 'all' | 'needs_review' | 'topshirildi' | 'vaqt tugadi' | 'jarayonda';
type SortField = 'name' | 'age' | 'testScore' | 'writtenScore' | 'totalScore' | 'raschScore' | 'warnings' | 'duration';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function toDatetimeLocalValue(ms?: number | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTimeUz(ms?: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDurationMs(startedAt: Timestamp | null, finishedAt: Timestamp | null): string {
  if (!startedAt || !finishedAt) return '—';
  const sec = Math.max(0, Math.round((finishedAt.toMillis() - startedAt.toMillis()) / 1000));
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function splitAcceptableList(text: string): string[] {
  return text
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinAcceptableList(list?: string[]): string {
  return (list ?? []).join('\n');
}

export const MockAdminTab: React.FC<MockAdminTabProps> = ({
  subjects,
  onRefreshPublicData,
  onNotify,
}) => {
  const [subview, setSubview] = useState<MockAdminSubview>('editor');
  const [mocks, setMocks] = useState<MockTest[]>([]);
  const [isLoadingMocks, setIsLoadingMocks] = useState(false);

  // Subject Creator
  const [newSubjectId, setNewSubjectId] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [isSavingSubject, setIsSavingSubject] = useState(false);

  // Active Mock Editor State
  const [editingMockId, setEditingMockId] = useState<string | null>(null);
  const [mockTitle, setMockTitle] = useState('');
  const [mockSubjectId, setMockSubjectId] = useState(DEFAULT_MOCK_SUBJECT.id);
  const [mockMode, setMockMode] = useState<MockMode>('mashq');
  const [mockStatus, setMockStatus] = useState<MockStatus>('draft');
  const [mockDuration, setMockDuration] = useState('60');
  const [mockMinAge, setMockMinAge] = useState('');
  const [mockMaxAge, setMockMaxAge] = useState('');
  const [mockStartsAt, setMockStartsAt] = useState('');
  const [mockRaschEnabled, setMockRaschEnabled] = useState(true);
  const [passages, setPassages] = useState<MockPassage[]>([]);
  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [keyMap, setKeyMap] = useState<Record<string, MockKeyEntry>>({});
  const [isSavingMock, setIsSavingMock] = useState(false);
  const [isLoadingMockKey, setIsLoadingMockKey] = useState(false);

  // Passage Form State
  const [editingPassageId, setEditingPassageId] = useState<string | null>(null);
  const [passageTitle, setPassageTitle] = useState('');
  const [passageKind, setPassageKind] = useState<MockPassageKind>('ilmiy');
  const [passageContent, setPassageContent] = useState('');
  const [passageGlossaryText, setPassageGlossaryText] = useState('');

  // Question Form State
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qType, setQType] = useState<MockQuestionType>('test');
  const [qPrompt, setQPrompt] = useState('');
  const [qPassageId, setQPassageId] = useState('');
  const [qPoints, setQPoints] = useState('1');
  const [qExtraKind, setQExtraKind] = useState<'none' | 'text' | 'arrow' | 'table'>('none');
  const [qExtraContent, setQExtraContent] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qMatchE, setQMatchE] = useState('');
  const [qMatchF, setQMatchF] = useState('');
  const [qCorrectOpt, setQCorrectOpt] = useState('A');
  const [qAcceptableText, setQAcceptableText] = useState('');
  const [qPartALabel, setQPartALabel] = useState('a)');
  const [qPartAPoints, setQPartAPoints] = useState('1');
  const [qAcceptableAText, setQAcceptableAText] = useState('');
  const [qPartBLabel, setQPartBLabel] = useState('b)');
  const [qPartBPoints, setQPartBPoints] = useState('1');
  const [qAcceptableBText, setQAcceptableBText] = useState('');

  // JSON Import Modal
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);

  // Admin Google Auth & Error Tracking
  const [adminUser, setAdminUser] = useState<User | null>(() => auth.currentUser);
  const [mocksError, setMocksError] = useState<string | null>(null);

  // Results & Grading Subview State
  const [selectedResultsMockId, setSelectedResultsMockId] = useState<string>('');
  const [resultsList, setResultsList] = useState<MockResultDoc[]>([]);
  const [resultsKeyMap, setResultsKeyMap] = useState<Record<string, MockKeyEntry>>({});
  const [keysLoaded, setKeysLoaded] = useState(false);
  const [keyLoadError, setKeyLoadError] = useState<string | null>(null);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [waitingLiveCount, setWaitingLiveCount] = useState<number>(0);
  const [isLoadingResults, setIsLoadingResults] = useState(false);
  const [resultSearch, setResultSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');
  const [sortField, setSortField] = useState<SortField>('totalScore');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [inspectCandidate, setInspectCandidate] = useState<MockResultDoc | null>(null);
  const [gradeOverrides, setGradeOverrides] = useState<Record<string, MockQuestionGrade>>({});
  const [isSavingGrades, setIsSavingGrades] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAdminUser(user);
    });
    return unsub;
  }, []);

  const hasGoogleProvider = Boolean(
    adminUser?.providerData?.some((p) => p.providerId === 'google.com')
  );
  const isVerifiedGoogleAdmin = Boolean(
    adminUser &&
      adminUser.email === ADMIN_EMAIL &&
      adminUser.emailVerified === true &&
      hasGoogleProvider
  );

  const loadMocks = useCallback(async () => {
    setIsLoadingMocks(true);
    setMocksError(null);
    console.log('[Admin Mock Read] Mocklar ro‘yxati yuklanmoqda...');
    try {
      const list = await fetchAllMocksAdmin();
      setMocks(list);
      setSelectedResultsMockId((prev) => prev || list[0]?.id || '');
      console.log(`[Admin Mock Read] ${list.length} ta mock yuklandi.`);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      const msg = error instanceof Error ? error.message : String(error);
      console.error('[Admin Mock Read] Mocklarni yuklashda xatolik:', code, msg, error);
      setMocksError(`Mocklarni yuklashda xatolik (${code || 'xato'}): ${msg}`);
    } finally {
      setIsLoadingMocks(false);
    }
  }, []);

  useEffect(() => {
    void loadMocks();
  }, [loadMocks]);

  const resetMockEditor = () => {
    setEditingMockId(null);
    setMockTitle('');
    setMockSubjectId(subjects[0]?.id ?? DEFAULT_MOCK_SUBJECT.id);
    setMockMode('mashq');
    setMockStatus('draft');
    setMockDuration('60');
    setMockMinAge('');
    setMockMaxAge('');
    setMockStartsAt('');
    setMockRaschEnabled(true);
    setPassages([]);
    setQuestions([]);
    setKeyMap({});
    resetPassageForm();
    resetQuestionForm();
  };

  const resetPassageForm = () => {
    setEditingPassageId(null);
    setPassageTitle('');
    setPassageKind('ilmiy');
    setPassageContent('');
    setPassageGlossaryText('');
  };

  const resetQuestionForm = () => {
    setEditingQuestionId(null);
    setQType('test');
    setQPrompt('');
    setQPassageId('');
    setQPoints('1');
    setQExtraKind('none');
    setQExtraContent('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQMatchE('');
    setQMatchF('');
    setQCorrectOpt('A');
    setQAcceptableText('');
    setQPartALabel('a)');
    setQPartAPoints('1');
    setQAcceptableAText('');
    setQPartBLabel('b)');
    setQPartBPoints('1');
    setQAcceptableBText('');
  };

  const handleLoadMockIntoEditor = async (m: MockTest) => {
    setEditingMockId(m.id);
    setMockTitle(m.title);
    setMockSubjectId(m.subjectId);
    setMockMode(m.mode);
    setMockStatus(m.status);
    setMockDuration(String(m.durationMinutes));
    setMockMinAge(m.minAge ? String(m.minAge) : '');
    setMockMaxAge(m.maxAge ? String(m.maxAge) : '');
    setMockStartsAt(toDatetimeLocalValue(m.startsAtMs));
    setMockRaschEnabled(m.raschConfig?.enabled ?? true);
    setPassages(m.passages);
    setQuestions(m.questions);
    resetPassageForm();
    resetQuestionForm();
    setSubview('editor');
    setIsLoadingMockKey(true);
    try {
      const k = await fetchMockKeyAdmin(m.id);
      if (
        Object.keys(k.keys).length === 0 &&
        (m.id === ONA_TILI_10_VARIANT_MOCK_ID || m.id === ONA_TILI_6_VARIANT_MOCK_ID)
      ) {
        const builtin = await fetchAdminBuiltinKeys(m.id);
        setKeyMap(builtin ?? {});
      } else {
        setKeyMap(k.keys);
      }
    } catch {
      setKeyMap({});
    } finally {
      setIsLoadingMockKey(false);
    }
  };

  const handleLoadBuiltinVariantKeys = async (targetMockId: string, label: string) => {
    setIsLoadingMockKey(true);
    try {
      const builtin = await fetchAdminBuiltinKeys(targetMockId);
      if (builtin) {
        setKeyMap(builtin);
        onNotify(`${label} yuklandi. Saqlash tugmasini bosing.`);
      } else {
        onNotify("Ichki kalit topilmadi.");
      }
    } finally {
      setIsLoadingMockKey(false);
    }
  };

  // --- Subject Handlers ---
  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = newSubjectId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_');
    const cleanName = newSubjectName.trim();
    if (cleanId.length < 2 || cleanName.length < 2) {
      onNotify("Fan ID (lotin harf/raqam) va fan nomini kiriting.");
      return;
    }
    setIsSavingSubject(true);
    try {
      await setDoc(doc(db, 'mockSubjects', cleanId), {
        name: cleanName,
        createdAt: serverTimestamp(),
      });
      setNewSubjectId('');
      setNewSubjectName('');
      await onRefreshPublicData();
      onNotify(`"${cleanName}" fani qo'shildi.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `mockSubjects/${cleanId}`);
    } finally {
      setIsSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (subjectId: string) => {
    if (subjectId === DEFAULT_MOCK_SUBJECT.id) return;
    try {
      await deleteDoc(doc(db, 'mockSubjects', subjectId));
      await onRefreshPublicData();
      onNotify("Fan o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `mockSubjects/${subjectId}`);
    }
  };

  // --- Passage Handlers ---
  const handleSavePassage = () => {
    if (!passageTitle.trim() || !passageContent.trim()) {
      onNotify("Matn sarlavhasi va matnini kiriting.");
      return;
    }
    const glossary: MockGlossaryItem[] = passageGlossaryText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const sepIdx = line.indexOf('—') !== -1 ? line.indexOf('—') : line.indexOf('-');
        if (sepIdx === -1) return { word: line, meaning: '' };
        return {
          word: line.slice(0, sepIdx).trim(),
          meaning: line.slice(sepIdx + 1).trim(),
        };
      })
      .filter((g) => g.word.length > 0);

    const newPassage: MockPassage = {
      id: editingPassageId ?? makeId('p'),
      title: passageTitle.trim(),
      kind: passageKind,
      content: passageContent.trim(),
      glossary,
    };

    setPassages((prev) =>
      editingPassageId ? prev.map((p) => (p.id === editingPassageId ? newPassage : p)) : [...prev, newPassage]
    );
    resetPassageForm();
    onNotify("Matn bloki ro'yxatga saqlandi (Mockni saqlashni unutmang).");
  };

  const handleDeletePassage = (passageId: string) => {
    setPassages((prev) => prev.filter((p) => p.id !== passageId));
    setQuestions((prev) =>
      prev.map((q) => (q.passageId === passageId ? { ...q, passageId: undefined } : q))
    );
    if (editingPassageId === passageId) resetPassageForm();
  };

  // --- Question Handlers ---
  const handleCopyLastMatchingOptions = () => {
    const lastMatching = [...questions].reverse().find((q) => q.type === 'matching' && q.matchingOptions);
    if (!lastMatching?.matchingOptions) {
      onNotify("Oldingi moslashtirish savoli topilmadi.");
      return;
    }
    setQOptA(lastMatching.matchingOptions.A);
    setQOptB(lastMatching.matchingOptions.B);
    setQOptC(lastMatching.matchingOptions.C);
    setQOptD(lastMatching.matchingOptions.D);
    setQMatchE(lastMatching.matchingOptions.E);
    setQMatchF(lastMatching.matchingOptions.F);
    onNotify("Oldingi moslashtirish variantlari nusxalandi.");
  };

  const handleSaveQuestion = () => {
    if (!qPrompt.trim()) {
      onNotify('Savol matnini kiriting.');
      return;
    }

    const qId = editingQuestionId ?? makeId('q');
    const existing = editingQuestionId ? questions.find((q) => q.id === editingQuestionId) : null;
    const order = existing ? existing.order : questions.length + 1;

    let extraBlock: MockExtraBlock | undefined;
    if (qExtraKind !== 'none' && qExtraContent.trim()) {
      if (qExtraKind === 'table') {
        const rows = qExtraContent
          .split('\n')
          .map((line) => line.split('|').map((cell) => cell.trim()))
          .filter((r) => r.some(Boolean));
        extraBlock = { kind: 'table', content: qExtraContent.trim(), rows };
      } else {
        extraBlock = { kind: qExtraKind, content: qExtraContent.trim() };
      }
    }

    const base: MockQuestion = {
      id: qId,
      order,
      type: qType,
      prompt: qPrompt.trim(),
      ...(qPassageId ? { passageId: qPassageId } : {}),
      ...(extraBlock ? { extraBlock } : {}),
      points: Math.max(0.5, Number(qPoints) || 1),
    };

    const nextKey: MockKeyEntry = {};

    if (qType === 'test') {
      if (!qOptA.trim() || !qOptB.trim() || !qOptC.trim() || !qOptD.trim()) {
        onNotify('Test savoli uchun A, B, C, D variantlarini to‘liq kiriting.');
        return;
      }
      base.options = {
        A: qOptA.trim(),
        B: qOptB.trim(),
        C: qOptC.trim(),
        D: qOptD.trim(),
      };
      nextKey.correctOption = (['A', 'B', 'C', 'D'].includes(qCorrectOpt) ? qCorrectOpt : 'A');
    } else if (qType === 'matching') {
      if (!qOptA.trim() || !qOptB.trim() || !qOptC.trim() || !qOptD.trim()) {
        onNotify('Moslashtirish uchun A–F variantlarini kiriting.');
        return;
      }
      base.matchingOptions = {
        A: qOptA.trim(),
        B: qOptB.trim(),
        C: qOptC.trim(),
        D: qOptD.trim(),
        E: qMatchE.trim(),
        F: qMatchF.trim(),
      };
      nextKey.correctOption = (['A', 'B', 'C', 'D', 'E', 'F'].includes(qCorrectOpt)
        ? qCorrectOpt
        : 'A');
    } else if (qType === 'short_written') {
      nextKey.acceptableAnswers = splitAcceptableList(qAcceptableText);
    } else if (qType === 'two_part_written') {
      const pA = Math.max(0.5, Number(qPartAPoints) || 1);
      const pB = Math.max(0.5, Number(qPartBPoints) || 1);
      base.partALabel = qPartALabel.trim() || 'a)';
      base.partBLabel = qPartBLabel.trim() || 'b)';
      base.partAPoints = pA;
      base.partBPoints = pB;
      base.points = Math.round((pA + pB) * 100) / 100;
      nextKey.acceptableAnswersA = splitAcceptableList(qAcceptableAText);
      nextKey.acceptableAnswersB = splitAcceptableList(qAcceptableBText);
    }

    setQuestions((prev) =>
      editingQuestionId
        ? prev.map((q) => (q.id === editingQuestionId ? base : q))
        : [...prev, base]
    );
    setKeyMap((prev) => ({ ...prev, [qId]: nextKey }));
    resetQuestionForm();
    onNotify("Savol va javob kaliti qo'shildi (Mockni saqlashni unutmang).");
  };

  const handleEditQuestion = (q: MockQuestion) => {
    setEditingQuestionId(q.id);
    setQType(q.type);
    setQPrompt(q.prompt);
    setQPassageId(q.passageId ?? '');
    setQPoints(String(q.points));
    if (q.extraBlock) {
      setQExtraKind(q.extraBlock.kind);
      setQExtraContent(q.extraBlock.content);
    } else {
      setQExtraKind('none');
      setQExtraContent('');
    }
    const key = keyMap[q.id] ?? {};
    if (q.type === 'test') {
      setQOptA(q.options?.A ?? '');
      setQOptB(q.options?.B ?? '');
      setQOptC(q.options?.C ?? '');
      setQOptD(q.options?.D ?? '');
      setQCorrectOpt(key.correctOption ?? 'A');
    } else if (q.type === 'matching') {
      setQOptA(q.matchingOptions?.A ?? '');
      setQOptB(q.matchingOptions?.B ?? '');
      setQOptC(q.matchingOptions?.C ?? '');
      setQOptD(q.matchingOptions?.D ?? '');
      setQMatchE(q.matchingOptions?.E ?? '');
      setQMatchF(q.matchingOptions?.F ?? '');
      setQCorrectOpt(key.correctOption ?? 'A');
    } else if (q.type === 'short_written') {
      setQAcceptableText(joinAcceptableList(key.acceptableAnswers));
    } else if (q.type === 'two_part_written') {
      setQPartALabel(q.partALabel ?? 'a)');
      setQPartAPoints(String(q.partAPoints ?? 1));
      setQAcceptableAText(joinAcceptableList(key.acceptableAnswersA));
      setQPartBLabel(q.partBLabel ?? 'b)');
      setQPartBPoints(String(q.partBPoints ?? 1));
      setQAcceptableBText(joinAcceptableList(key.acceptableAnswersB));
    }
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next.map((q, idx) => ({ ...q, order: idx + 1 }));
    });
  };

  const handleDeleteQuestion = (qId: string) => {
    setQuestions((prev) =>
      prev.filter((q) => q.id !== qId).map((q, idx) => ({ ...q, order: idx + 1 }))
    );
    setKeyMap((prev) => {
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
    if (editingQuestionId === qId) resetQuestionForm();
  };

  // --- JSON Import ---
  const handleApplyJsonImport = () => {
    setJsonError(null);
    try {
      const parsed = JSON.parse(jsonInput) as {
        passages?: MockPassage[];
        questions?: MockQuestion[];
        answerKey?: Record<string, MockKeyEntry>;
      };
      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        setJsonError("JSON ichida kamida 1 ta savol ('questions' massivi) bo'lishi kerak.");
        return;
      }
      const nextPassages = Array.isArray(parsed.passages) ? parsed.passages : [];
      const nextQuestions: MockQuestion[] = parsed.questions.map((q, idx) => ({
        ...q,
        id: q.id || `q_${idx + 1}`,
        order: typeof q.order === 'number' ? q.order : idx + 1,
        points: Number(q.points ?? 1),
      }));
      const nextKeys: Record<string, MockKeyEntry> = parsed.answerKey ?? {};

      setPassages(nextPassages);
      setQuestions(nextQuestions.sort((a, b) => a.order - b.order));
      setKeyMap(nextKeys);
      setJsonModalOpen(false);
      onNotify(
        `${nextQuestions.length} ta savol va ${nextPassages.length} ta matn import qilindi. "Mockni saqlash" tugmasini bosing.`
      );
    } catch {
      setJsonError("JSON formati noto'g'ri. Sintaksisni tekshiring.");
    }
  };

  const handleJsonFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonInput(text);
    setJsonError(null);
  };

  // --- Save Mock + Keys ---
  const handleSaveMock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mockTitle.trim().length < 3) {
      onNotify('Mock nomini kamida 3 ta belgi bilan kiriting.');
      return;
    }
    if (questions.length === 0) {
      onNotify("Kamida 1 ta savol qo'shing.");
      return;
    }

    const subj = subjects.find((s) => s.id === mockSubjectId) ?? DEFAULT_MOCK_SUBJECT;
    const durationNum = Math.max(1, Math.min(300, Number(mockDuration) || 60));
    const minAgeNum = mockMinAge.trim() ? Number(mockMinAge) : null;
    const maxAgeNum = mockMaxAge.trim() ? Number(mockMaxAge) : null;
    const startsAtTs =
      mockMode === 'jonli' && mockStartsAt ? Timestamp.fromDate(new Date(mockStartsAt)) : null;

    const id = editingMockId ?? makeId('mock');
    const orderedQuestions = questions.map((q, idx) => ({ ...q, order: idx + 1 }));

    setIsSavingMock(true);
    try {
      const existingMock = editingMockId ? mocks.find((m) => m.id === editingMockId) : null;
      const mergedRaschConfig: RaschConfig = normalizeRaschConfig({
        ...(existingMock?.raschConfig ?? DEFAULT_RASCH_CONFIG),
        enabled: mockRaschEnabled,
      });

      const basePayload = {
        title: mockTitle.trim(),
        subjectId: subj.id,
        subjectName: subj.name,
        mode: mockMode,
        status: mockStatus,
        durationMinutes: durationNum,
        minAge: minAgeNum,
        maxAge: maxAgeNum,
        startsAt: startsAtTs,
        ...(existingMock?.entryEndsAtMs
          ? { entryEndsAt: Timestamp.fromMillis(existingMock.entryEndsAtMs) }
          : {}),
        ...(existingMock?.closesAtMs
          ? { closesAt: Timestamp.fromMillis(existingMock.closesAtMs) }
          : {}),
        ...(existingMock?.resultsReleaseAtMs
          ? { resultsReleaseAt: Timestamp.fromMillis(existingMock.resultsReleaseAtMs) }
          : {}),
        liveStartedAt:
          mockStatus === 'live'
            ? existingMock?.liveStartedAtMs
              ? Timestamp.fromMillis(existingMock.liveStartedAtMs)
              : serverTimestamp()
            : existingMock?.liveStartedAtMs
              ? Timestamp.fromMillis(existingMock.liveStartedAtMs)
              : null,
        resultsPublished: existingMock?.resultsPublished ?? false,
        raschConfig: mergedRaschConfig,
        passages,
        questions: orderedQuestions,
        updatedAt: serverTimestamp(),
      };

      console.log(`[Admin Mock Save] Saqlanmoqda: mockTests/${id}`, {
        isExisting: Boolean(existingMock?.createdAtMs),
        questionsCount: orderedQuestions.length,
        keysCount: Object.keys(keyMap).length,
      });

      if (existingMock?.createdAtMs) {
        await updateDoc(doc(db, 'mockTests', id), basePayload);
      } else {
        await setDoc(doc(db, 'mockTests', id), {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'mockKeys', id), {
        mockId: id,
        keys: keyMap,
        updatedAt: serverTimestamp(),
      });

      setEditingMockId(id);
      await loadMocks();
      await onRefreshPublicData();
      onNotify("Mock va javoblar kaliti muvaffaqiyatli saqlandi.");
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      const msg = error instanceof Error ? error.message : String(error);
      console.error(`[Admin Mock Save] Xatolik (mockTests/${id}):`, code, msg, error);
      onNotify(`Mockni saqlashda xatolik (${code || 'xato'}): ${msg}`);
    } finally {
      setIsSavingMock(false);
    }
  };

  // --- Live Mock Controls ---
  const ensureMockDocUpdated = async (
    m: MockTest,
    patch: { status?: MockStatus; liveStartedAt?: unknown; resultsPublished?: boolean }
  ) => {
    if (m.createdAtMs) {
      await updateDoc(doc(db, 'mockTests', m.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'mockTests', m.id), {
        title: m.title,
        subjectId: m.subjectId,
        subjectName: m.subjectName,
        mode: m.mode,
        status: patch.status ?? m.status,
        durationMinutes: m.durationMinutes,
        minAge: m.minAge ?? null,
        maxAge: m.maxAge ?? null,
        startsAt: m.startsAtMs ? Timestamp.fromMillis(m.startsAtMs) : null,
        ...(m.entryEndsAtMs ? { entryEndsAt: Timestamp.fromMillis(m.entryEndsAtMs) } : {}),
        ...(m.closesAtMs ? { closesAt: Timestamp.fromMillis(m.closesAtMs) } : {}),
        ...(m.resultsReleaseAtMs
          ? { resultsReleaseAt: Timestamp.fromMillis(m.resultsReleaseAtMs) }
          : {}),
        liveStartedAt: patch.liveStartedAt ?? (m.liveStartedAtMs ? Timestamp.fromMillis(m.liveStartedAtMs) : null),
        resultsPublished: patch.resultsPublished ?? m.resultsPublished,
        passages: m.passages,
        questions: m.questions,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  };

  const handleStartLiveMock = async (m: MockTest) => {
    try {
      await ensureMockDocUpdated(m, {
        status: 'live',
        liveStartedAt: serverTimestamp(),
      });
      await loadMocks();
      await onRefreshPublicData();
      onNotify(`"${m.title}" jonli mocki boshlandi!`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `mockTests/${m.id}`);
    }
  };

  const handleStopLiveMock = async (m: MockTest) => {
    try {
      await ensureMockDocUpdated(m, { status: 'closed' });
      await loadMocks();
      await onRefreshPublicData();
      onNotify(`"${m.title}" to'xtatildi va yopildi.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `mockTests/${m.id}`);
    }
  };

  const handleDeleteMock = async (mockId: string) => {
    try {
      await deleteDoc(doc(db, 'mockTests', mockId));
      await deleteDoc(doc(db, 'mockKeys', mockId)).catch(() => {});
      if (editingMockId === mockId) resetMockEditor();
      await loadMocks();
      await onRefreshPublicData();
      onNotify("Mock o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `mockTests/${mockId}`);
    }
  };

  // --- Real-time Results & Waiting Listeners ---
  const selectedResultsMock = useMemo(
    () => mocks.find((m) => m.id === selectedResultsMockId) ?? null,
    [mocks, selectedResultsMockId]
  );

  useEffect(() => {
    if (subview !== 'results' || !selectedResultsMockId) return;

    console.log('[Admin Auth Check]', {
      uid: adminUser?.uid ?? null,
      email: adminUser?.email ?? null,
      emailVerified: adminUser?.emailVerified ?? false,
      hasGoogleProvider,
      isVerifiedGoogleAdmin,
    });

    if (!isVerifiedGoogleAdmin) {
      setIsLoadingResults(false);
      setResultsList([]);
      setResultsKeyMap({});
      setKeysLoaded(false);
      setResultsError(
        "Admin Google hisobi bilan kirmagan yoki email_verified=true tasdiqlanmagan. Natijalarni o'qish uchun admin Google akkauntiga kiring."
      );
      return;
    }

    setIsLoadingResults(true);
    setResultsError(null);
    setKeyLoadError(null);
    setKeysLoaded(false);
    let active = true;

    console.log(`[Admin Kalit O'qish] Kalit yuklanmoqda: mockKeys/${selectedResultsMockId}`);
    void fetchMockKeyAdmin(selectedResultsMockId)
      .then(async (k) => {
        if (!active) return;
        if (
          Object.keys(k.keys).length === 0 &&
          (selectedResultsMockId === ONA_TILI_10_VARIANT_MOCK_ID ||
            selectedResultsMockId === ONA_TILI_6_VARIANT_MOCK_ID)
        ) {
          const builtin = await fetchAdminBuiltinKeys(selectedResultsMockId);
          if (active) {
            const resolved = builtin ?? {};
            setResultsKeyMap(resolved);
            setKeysLoaded(true);
            console.log(
              `[Admin Kalit O'qish] Builtin kalit yuklandi (${Object.keys(resolved).length} ta savol).`
            );
          }
        } else {
          setResultsKeyMap(k.keys);
          setKeysLoaded(true);
          console.log(
            `[Admin Kalit O'qish] mockKeys/${selectedResultsMockId} yuklandi (${Object.keys(k.keys).length} ta savol).`
          );
        }
      })
      .catch((error) => {
        if (!active) return;
        const code = (error as { code?: string })?.code ?? '';
        const msg = error instanceof Error ? error.message : String(error);
        console.error(
          `[Admin Kalit O'qish] Xatolik (mockKeys/${selectedResultsMockId}):`,
          code,
          msg,
          error
        );
        setResultsKeyMap({});
        setKeysLoaded(true);
        setKeyLoadError(`Kalitni o'qishda xatolik (${code || 'xato'}): ${msg}`);
      });

    console.log(
      `[Admin Natijalar O'qish] Listener ulanmoqda: mockResults (mockId=${selectedResultsMockId})`
    );
    const qRes = query(collection(db, 'mockResults'), where('mockId', '==', selectedResultsMockId));
    const unsubRes = onSnapshot(
      qRes,
      (snap) => {
        const list = snap.docs.map((d) =>
          mapMockResultDoc(d.id, d.data() as Record<string, unknown>)
        );
        console.log(
          `[Admin Natijalar O'qish] ${list.length} ta hujjat o'qildi (mockId=${selectedResultsMockId}):`,
          list.map((x) => `${x.id}:${x.status}`)
        );
        setResultsList(list);
        setResultsError(null);
        setIsLoadingResults(false);
      },
      (error) => {
        const code = (error as { code?: string })?.code ?? '';
        const msg = error instanceof Error ? error.message : String(error);
        console.error(
          `[Admin Natijalar O'qish] Xatolik (mockId=${selectedResultsMockId}):`,
          code,
          msg,
          error
        );
        setResultsError(
          `mockResults o'qishda xatolik (${code || 'xato'}): ${msg}. Admin Google akkaunti (email_verified: true) bilan kirganingizni va Firestore qoidalarini tekshiring.`
        );
        setIsLoadingResults(false);
      }
    );

    const qWait = query(collection(db, 'mockWaiting'), where('mockId', '==', selectedResultsMockId));
    const unsubWait = onSnapshot(
      qWait,
      (snap) => {
        setWaitingLiveCount(snap.size);
      },
      (error) => {
        console.error('[Admin Kutayotganlar O\'qish] Xatolik:', error);
      }
    );

    return () => {
      active = false;
      unsubRes();
      unsubWait();
    };
  }, [subview, selectedResultsMockId, adminUser, hasGoogleProvider, isVerifiedGoogleAdmin]);

  const keyAudit = useMemo(() => {
    if (!selectedResultsMock) {
      return {
        objectiveCount: 0,
        matchedObjectiveCount: 0,
        missingKeyWarning: null as string | null,
      };
    }
    const objectiveQuestions = selectedResultsMock.questions.filter(
      (q) => q.type === 'test' || q.type === 'matching'
    );
    const matchedObjectiveCount = objectiveQuestions.filter((q) => {
      const opt = resultsKeyMap[q.id]?.correctOption;
      return typeof opt === 'string' && opt.trim().length > 0;
    }).length;
    const totalKeysCount = Object.keys(resultsKeyMap).length;

    let missingKeyWarning: string | null = null;
    if (keysLoaded && !keyLoadError) {
      if (totalKeysCount === 0 || (objectiveQuestions.length > 0 && matchedObjectiveCount === 0)) {
        missingKeyWarning = `Kalit kiritilmagan! mockKeys/${selectedResultsMock.id} hujjatida javoblar kaliti topilmadi — test va moslashtirish savollari 0 ball deb hisoblanmoqda.`;
      } else if (objectiveQuestions.length > matchedObjectiveCount) {
        const missingCount = objectiveQuestions.length - matchedObjectiveCount;
        missingKeyWarning = `Kalit to'liq emas: ${objectiveQuestions.length} ta test/moslashtirish savolidan ${missingCount} tasida to'g'ri javob harfi kiritilmagan.`;
      }
    }

    return {
      objectiveCount: objectiveQuestions.length,
      matchedObjectiveCount,
      missingKeyWarning,
    };
  }, [keyLoadError, keysLoaded, resultsKeyMap, selectedResultsMock]);

  // Compute graded view + ranks for every result
  const gradedResults = useMemo(() => {
    if (!selectedResultsMock) return [];
    const computed = resultsList.map((r) => {
      const summary = gradeMockSubmission(
        selectedResultsMock.questions,
        r.answers,
        resultsKeyMap,
        r.questionGrades
      );
      const durationMs =
        r.startedAt && r.finishedAt
          ? Math.max(0, r.finishedAt.toMillis() - r.startedAt.toMillis())
          : Number.MAX_SAFE_INTEGER;
      return {
        ...r,
        testScore: summary.testScore,
        writtenScore: summary.writtenScore,
        totalScore: summary.totalScore,
        questionGrades: summary.questionGrades,
        needsManualReview: summary.needsManualReview,
        durationMs,
      };
    });

    if (computed.length > 0) {
      console.log(`[Admin Ball Hisoblash] mockId=${selectedResultsMock.id}`, {
        participantRows: computed.length,
        objectiveKeysFound: `${keyAudit.matchedObjectiveCount}/${keyAudit.objectiveCount}`,
        missingKeyWarning: keyAudit.missingKeyWarning,
      });
    }

    // Rank submitted participants by Rasch score (when Rasch enabled) or totalScore DESC, then duration ASC
    const raschEnabled = selectedResultsMock.raschConfig?.enabled ?? true;
    const submittedSorted = computed
      .filter((c) => c.status !== 'jarayonda')
      .slice()
      .sort((a, b) => {
        const aPrimary = raschEnabled ? (a.raschScore ?? a.totalScore) : a.totalScore;
        const bPrimary = raschEnabled ? (b.raschScore ?? b.totalScore) : b.totalScore;
        if (bPrimary !== aPrimary) return bPrimary - aPrimary;
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        return a.durationMs - b.durationMs;
      });
    const rankMap = new Map<string, number>();
    submittedSorted.forEach((item, idx) => {
      rankMap.set(item.id, idx + 1);
    });

    return computed.map((item) => ({
      ...item,
      rank: rankMap.get(item.id) ?? null,
    }));
  }, [keyAudit.matchedObjectiveCount, keyAudit.missingKeyWarning, keyAudit.objectiveCount, resultsKeyMap, resultsList, selectedResultsMock]);

  const liveStats = useMemo(() => {
    let solving = 0;
    let submitted = 0;
    let manualReview = 0;
    for (const r of gradedResults) {
      if (r.status === 'jarayonda') solving += 1;
      else submitted += 1;
      if (r.needsManualReview) manualReview += 1;
    }
    return { waiting: waitingLiveCount, solving, submitted, manualReview };
  }, [gradedResults, waitingLiveCount]);

  const filteredSortedResults = useMemo(() => {
    const qLower = resultSearch.trim().toLowerCase();
    const list = gradedResults.filter((r) => {
      if (resultFilter === 'needs_review' && !r.needsManualReview) return false;
      if (
        resultFilter !== 'all' &&
        resultFilter !== 'needs_review' &&
        r.status !== resultFilter
      ) {
        return false;
      }
      if (!qLower) return true;
      return (
        r.name.toLowerCase().includes(qLower) ||
        r.telegram.toLowerCase().includes(qLower) ||
        r.region.toLowerCase().includes(qLower)
      );
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return list.slice().sort((a, b) => {
      if (sortField === 'name') return a.name.localeCompare(b.name) * mult;
      if (sortField === 'age') return (a.age - b.age) * mult;
      if (sortField === 'testScore') return ((a.testScore ?? 0) - (b.testScore ?? 0)) * mult;
      if (sortField === 'writtenScore')
        return ((a.writtenScore ?? 0) - (b.writtenScore ?? 0)) * mult;
      if (sortField === 'raschScore') return ((a.raschScore ?? 0) - (b.raschScore ?? 0)) * mult;
      if (sortField === 'warnings') return (a.warnings.length - b.warnings.length) * mult;
      if (sortField === 'duration') return (a.durationMs - b.durationMs) * mult;
      return ((a.totalScore ?? 0) - (b.totalScore ?? 0)) * mult;
    });
  }, [gradedResults, resultFilter, resultSearch, sortDir, sortField]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const openInspectCandidate = (item: (typeof gradedResults)[number]) => {
    setInspectCandidate(item);
    setGradeOverrides(item.questionGrades ?? {});
  };

  const handleSaveManualGrades = async () => {
    if (!inspectCandidate || !selectedResultsMock) return;
    setIsSavingGrades(true);
    try {
      const summary = gradeMockSubmission(
        selectedResultsMock.questions,
        inspectCandidate.answers,
        resultsKeyMap,
        gradeOverrides
      );
      await updateDoc(doc(db, 'mockResults', inspectCandidate.id), {
        testScore: summary.testScore,
        writtenScore: summary.writtenScore,
        totalScore: summary.totalScore,
        questionGrades: summary.questionGrades,
        needsManualReview: summary.needsManualReview,
      });
      if (selectedResultsMock.raschConfig?.enabled !== false) {
        try {
          await requestServerRaschCalibrate({
            mockId: selectedResultsMock.id,
            raschConfig: selectedResultsMock.raschConfig,
            publishResults: Boolean(selectedResultsMock.resultsPublished),
          });
          onNotify("Baholar saqlandi va Rasch ko'rsatkichlari qayta hisoblandi.");
        } catch {
          onNotify("Baholar saqlandi. Rasch ballarini yangilash uchun qayta hisoblang.");
        }
      } else {
        onNotify("Baholar saqlandi.");
      }
      setInspectCandidate(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `mockResults/${inspectCandidate.id}`);
    } finally {
      setIsSavingGrades(false);
    }
  };

  const handlePublishResults = async () => {
    if (!selectedResultsMock) return;
    if (!isVerifiedGoogleAdmin) {
      const msg = "E'lon qilish uchun Google admin hisobi (email_verified=true) bilan kirish shart.";
      setResultsError(msg);
      onNotify(msg);
      return;
    }
    if (keyAudit.objectiveCount > 0 && keyAudit.matchedObjectiveCount === 0) {
      const msg = "Kalit kiritilmagan! Avval muharrirda javoblar kalitini kiriting va saqlang.";
      onNotify(msg);
      return;
    }

    const submittedCount = gradedResults.filter((r) => r.status !== 'jarayonda').length;
    const savedInProgressCount = gradedResults.filter(
      (r) => r.status === 'jarayonda' && Object.keys(r.answers ?? {}).length > 0
    ).length;

    if (submittedCount === 0 && savedInProgressCount === 0) {
      onNotify("E'lon qilish uchun kamida 1 ta topshirilgan yoki javob saqlangan natija bo'lishi kerak.");
      return;
    }

    console.log('[Admin Publish] E‘lon qilish boshlandi:', {
      mockId: selectedResultsMock.id,
      submittedCount,
      savedInProgressCount,
      raschConfig: selectedResultsMock.raschConfig,
    });

    setIsPublishing(true);
    setResultsError(null);
    try {
      const res = await requestServerRaschCalibrate({
        mockId: selectedResultsMock.id,
        raschConfig: selectedResultsMock.raschConfig,
        publishResults: true,
      });
      console.log('[Admin Publish] Natijalar e‘lon qilindi:', res);
      await loadMocks();
      await onRefreshPublicData();
      onNotify(
        `Natijalar hisoblandi va mockPublic ga yozildi (${res.publishedCount ?? res.calibration.participantCount} nafar ishtirokchi)!`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "E'lon qilishda xatolik.";
      console.error('[Admin Publish] Xatolik:', msg, error);
      setResultsError(msg);
      onNotify(msg);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDownloadMockCsv = () => {
    if (!selectedResultsMock) return;
    const headers = [
      "O'rin",
      'Ism va familiya',
      'Yosh',
      'Telegram',
      'Viloyat',
      'Status',
      'Test balli',
      'Yozma ball',
      'Xom jami ball',
      'Rasch ball (0-100)',
      'Daraja',
      'Bilim indeksi (theta)',
      'Kalibratsiya holati',
      'Sarflangan vaqt',
      'Ogohlantirishlar soni',
    ];
    const rows = filteredSortedResults.map((r) =>
      [
        r.rank ?? '—',
        r.name,
        r.age,
        r.telegram,
        r.region,
        r.status,
        r.testScore ?? 0,
        r.writtenScore ?? 0,
        r.totalScore ?? 0,
        r.raschScore ?? '—',
        r.grade ?? '—',
        typeof r.theta === 'number' ? r.theta.toFixed(2) : '—',
        r.isProvisional === false ? 'Kalibrlangan' : 'Vaqtinchalik',
        formatDurationMs(r.startedAt, r.finishedAt),
        r.warnings.length,
      ].map(escapeCsvCell)
    );
    const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `mock-natijalar-${selectedResultsMock.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Subview Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setSubview('editor')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${
              subview === 'editor'
                ? 'bg-white dark:bg-slate-900 text-[#0F5257] dark:text-[#5EC2C7] shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Mocklar va muharrir ({mocks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubview('results')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center gap-2 cursor-pointer ${
              subview === 'results'
                ? 'bg-white dark:bg-slate-900 text-[#0F5257] dark:text-[#5EC2C7] shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Natijalar va tekshirish</span>
          </button>
        </div>

        {subview === 'editor' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setJsonInput('');
                setJsonError(null);
                setJsonModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              <span>JSON&apos;dan import</span>
            </button>
            <button
              type="button"
              onClick={resetMockEditor}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Yangi mock</span>
            </button>
          </div>
        )}
      </div>

      {subview === 'editor' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Subject Manager + Existing Mocks */}
          <div className="lg:col-span-4 space-y-6">
            {/* Subject Manager */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <BookOpen className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]" />
                <h2 className="text-lg font-bold">Fanlar ({subjects.length})</h2>
              </div>
              <form onSubmit={(e) => void handleAddSubject(e)} className="space-y-2.5">
                <input
                  type="text"
                  value={newSubjectName}
                  onChange={(e) => setNewSubjectName(e.target.value)}
                  placeholder="Fan nomi (masalan: Matematika)"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubjectId}
                    onChange={(e) => setNewSubjectId(e.target.value)}
                    placeholder="Fan ID (matematika)"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
                  />
                  <button
                    type="submit"
                    disabled={isSavingSubject}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold cursor-pointer"
                  >
                    Qo&apos;shish
                  </button>
                </div>
              </form>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {subjects.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {s.name}
                      </p>
                      <p className="text-xs font-mono text-slate-500">{s.id}</p>
                    </div>
                    {s.id !== DEFAULT_MOCK_SUBJECT.id && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSubject(s.id)}
                        className="p-2 text-red-600 dark:text-red-400 cursor-pointer"
                        aria-label="Fanni o'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Existing Mocks List */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Mavjud mocklar
              </h2>
              {mocksError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 font-medium"
                >
                  {mocksError}
                </div>
              )}
              {isLoadingMocks ? (
                <p className="text-sm text-slate-500">Yuklanmoqda...</p>
              ) : mocks.length === 0 ? (
                <p className="text-sm text-slate-500">Hozircha mocklar yaratilmagan.</p>
              ) : (
                <div className="space-y-3">
                  {mocks.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border space-y-3 ${
                        editingMockId === m.id
                          ? 'border-[#0F5257] dark:border-[#5EC2C7] bg-[#EAF3F3]/40 dark:bg-[#0F5257]/15'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="text-[#0F5257] dark:text-[#5EC2C7]">
                            {m.mode === 'jonli' ? 'Jonli' : 'Mashq'} · {m.status}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {m.questions.length} savol
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{m.title}</p>
                        <p className="text-xs text-slate-500">{m.subjectName}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleLoadMockIntoEditor(m)}
                          className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Tahrirlash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedResultsMockId(m.id);
                            setSubview('results');
                          }}
                          className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Natijalar</span>
                        </button>

                        {m.mode === 'jonli' && m.status !== 'live' && m.status !== 'closed' && (
                          <button
                            type="button"
                            onClick={() => void handleStartLiveMock(m)}
                            className="min-h-[40px] px-3 rounded-lg bg-[#0F5257] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Mockni boshlash</span>
                          </button>
                        )}
                        {m.mode === 'jonli' && m.status === 'live' && (
                          <button
                            type="button"
                            onClick={() => void handleStopLiveMock(m)}
                            className="min-h-[40px] px-3 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5" />
                            <span>Mockni to&apos;xtatish</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteMock(m.id)}
                          className="min-h-[40px] px-2.5 rounded-lg text-red-600 dark:text-red-400 text-xs font-semibold cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Mock Metadata + Passages + Questions Editor */}
          <form
            onSubmit={(e) => void handleSaveMock(e)}
            className="lg:col-span-8 space-y-6"
          >
            {/* Mock Settings */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {editingMockId ? 'Mockni tahrirlash' : 'Yangi mock yaratish'}
                </h2>
                {isLoadingMockKey && (
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Kalit yuklanmoqda...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1">Mock nomi</label>
                  <input
                    type="text"
                    required
                    value={mockTitle}
                    onChange={(e) => setMockTitle(e.target.value)}
                    placeholder="Masalan: Ona tili — 1-milliy sertifikat mock"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Fan</label>
                  <select
                    value={mockSubjectId}
                    onChange={(e) => setMockSubjectId(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1">Turi</label>
                  <select
                    value={mockMode}
                    onChange={(e) => setMockMode(e.target.value as MockMode)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="mashq">Mashq</option>
                    <option value="jonli">Jonli</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Holat</label>
                  <select
                    value={mockStatus}
                    onChange={(e) => setMockStatus(e.target.value as MockStatus)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="draft">Qoralama (draft)</option>
                    <option value="upcoming">Kutilmoqda</option>
                    <option value="live">Boshlangan</option>
                    <option value="closed">Yopilgan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Davomiylik (daq)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={mockDuration}
                    onChange={(e) => setMockDuration(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-1">Yosh (min / max)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      placeholder="min"
                      value={mockMinAge}
                      onChange={(e) => setMockMinAge(e.target.value)}
                      className="w-full min-h-[48px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                    />
                    <input
                      type="number"
                      placeholder="max"
                      value={mockMaxAge}
                      onChange={(e) => setMockMaxAge(e.target.value)}
                      className="w-full min-h-[48px] px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              {mockMode === 'jonli' && (
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    Boshlanish sanasi va vaqti (Jonli mock uchun)
                  </label>
                  <input
                    type="datetime-local"
                    value={mockStartsAt}
                    onChange={(e) => setMockStartsAt(e.target.value)}
                    className="w-full sm:w-auto min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                  />
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={mockRaschEnabled}
                    onChange={(e) => setMockRaschEnabled(e.target.checked)}
                    className="w-5 h-5 accent-[#0F5257] cursor-pointer"
                  />
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Rasch 1PL (IRT) modeli asosida baholashni yoqish
                  </span>
                </label>

                {editingMockId === ONA_TILI_10_VARIANT_MOCK_ID && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleLoadBuiltinVariantKeys(
                        ONA_TILI_10_VARIANT_MOCK_ID,
                        "10-variant javoblar kaliti (1–44, 36-savol aniqlashtirish uchun bo'sh)"
                      )
                    }
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] text-xs font-semibold cursor-pointer"
                  >
                    10-variant kalitlarini tiklash (1–44)
                  </button>
                )}
                {editingMockId === ONA_TILI_6_VARIANT_MOCK_ID && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleLoadBuiltinVariantKeys(
                        ONA_TILI_6_VARIANT_MOCK_ID,
                        '6-variant javoblar kaliti (1–44)'
                      )
                    }
                    className="min-h-[40px] px-3.5 rounded-lg border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] text-xs font-semibold cursor-pointer"
                  >
                    6-variant kalitlarini tiklash (1–44)
                  </button>
                )}
              </div>
            </div>

            {/* Passages Manager */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Umumiy matnlar (Ilmiy / Badiiy / G&apos;azal) ({passages.length})
              </h3>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={passageTitle}
                    onChange={(e) => setPassageTitle(e.target.value)}
                    placeholder="Matn sarlavhasi (masalan: 18–22 ilmiy matn)"
                    className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  <select
                    value={passageKind}
                    onChange={(e) => setPassageKind(e.target.value as MockPassageKind)}
                    className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="ilmiy">Ilmiy matn</option>
                    <option value="badiiy">Badiiy matn</option>
                    <option value="gazal">G&apos;azal</option>
                    <option value="boshqa">Boshqa</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={passageContent}
                  onChange={(e) => setPassageContent(e.target.value)}
                  placeholder="Matn mazmuni..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
                <textarea
                  rows={2}
                  value={passageGlossaryText}
                  onChange={(e) => setPassageGlossaryText(e.target.value)}
                  placeholder="Lug'at izohlari (har qatorda: So'z — izoh)"
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSavePassage}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F5257] text-white text-sm font-semibold cursor-pointer"
                  >
                    {editingPassageId ? 'Matnni yangilash' : "Matn qo'shish"}
                  </button>
                  {editingPassageId && (
                    <button
                      type="button"
                      onClick={resetPassageForm}
                      className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                  )}
                </div>
              </div>

              {passages.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {passages.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {p.title}{' '}
                          <span className="font-mono text-xs text-slate-500">({p.kind})</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPassageId(p.id);
                            setPassageTitle(p.title);
                            setPassageKind(p.kind);
                            setPassageContent(p.content);
                            setPassageGlossaryText(
                              (p.glossary ?? []).map((g) => `${g.word} — ${g.meaning}`).join('\n')
                            );
                          }}
                          className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7] cursor-pointer"
                        >
                          Tahrirlash
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePassage(p.id)}
                          className="text-xs font-semibold text-red-600 cursor-pointer"
                        >
                          O&apos;chirish
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Question Builder & List */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Savollar va javoblar kaliti ({questions.length} ta)
              </h3>

              {/* Question Form */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Savol turi</label>
                    <select
                      value={qType}
                      onChange={(e) => setQType(e.target.value as MockQuestionType)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="test">Test (A–D)</option>
                      <option value="matching">Moslashtirish (A–F)</option>
                      <option value="short_written">Yozma qisqa javob</option>
                      <option value="two_part_written">Yozma ikki qismli (a, b)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Bog&apos;langan matn</label>
                    <select
                      value={qPassageId}
                      onChange={(e) => setQPassageId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="">Matnsiz</option>
                      {passages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  {qType !== 'two_part_written' && (
                    <div>
                      <label className="block text-xs font-semibold mb-1">Ball</label>
                      <input
                        type="number"
                        step="0.5"
                        min={0.5}
                        value={qPoints}
                        onChange={(e) => setQPoints(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-mono"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Savol matni</label>
                  <textarea
                    rows={2}
                    value={qPrompt}
                    onChange={(e) => setQPrompt(e.target.value)}
                    placeholder="Savol matnini kiriting..."
                    className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>

                {/* Optional Extra Block */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Qo&apos;shimcha blok</label>
                    <select
                      value={qExtraKind}
                      onChange={(e) =>
                        setQExtraKind(e.target.value as 'none' | 'text' | 'arrow' | 'table')
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    >
                      <option value="none">Yo&apos;q</option>
                      <option value="text">Gap / matn bloki</option>
                      <option value="arrow">Strelkali (so&apos;z1 → so&apos;z2)</option>
                      <option value="table">Jadval (| bilan ajrating)</option>
                    </select>
                  </div>
                  {qExtraKind !== 'none' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold mb-1">Blok mazmuni</label>
                      <textarea
                        rows={2}
                        value={qExtraContent}
                        onChange={(e) => setQExtraContent(e.target.value)}
                        placeholder={
                          qExtraKind === 'table'
                            ? 'Ustun 1 | Ustun 2\nQiymat 1 | Qiymat 2'
                            : "so'z1 → so'z2"
                        }
                        className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                    </div>
                  )}
                </div>

                {/* Type-specific inputs */}
                {(qType === 'test' || qType === 'matching') && (
                  <div className="space-y-3">
                    {qType === 'matching' && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          A–F variantlar ro&apos;yxati
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyLastMatchingOptions}
                          className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7] hover:underline cursor-pointer"
                        >
                          Oldingi moslashtirishdan nusxalash
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="A varianti"
                        value={qOptA}
                        onChange={(e) => setQOptA(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="B varianti"
                        value={qOptB}
                        onChange={(e) => setQOptB(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="C varianti"
                        value={qOptC}
                        onChange={(e) => setQOptC(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      <input
                        type="text"
                        placeholder="D varianti"
                        value={qOptD}
                        onChange={(e) => setQOptD(e.target.value)}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                      />
                      {qType === 'matching' && (
                        <>
                          <input
                            type="text"
                            placeholder="E varianti"
                            value={qMatchE}
                            onChange={(e) => setQMatchE(e.target.value)}
                            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                          />
                          <input
                            type="text"
                            placeholder="F varianti"
                            value={qMatchF}
                            onChange={(e) => setQMatchF(e.target.value)}
                            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                          />
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-xs font-semibold">To&apos;g&apos;ri javob kaliti:</label>
                      <select
                        value={qCorrectOpt}
                        onChange={(e) => setQCorrectOpt(e.target.value)}
                        className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm font-bold"
                      >
                        {(qType === 'matching'
                          ? ['A', 'B', 'C', 'D', 'E', 'F']
                          : ['A', 'B', 'C', 'D']
                        ).map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {qType === 'short_written' && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Qabul qilinadigan javoblar (har qatorda yoki vergul bilan)
                    </label>
                    <textarea
                      rows={2}
                      value={qAcceptableText}
                      onChange={(e) => setQAcceptableText(e.target.value)}
                      placeholder={"bilim\nilm-ma'rifat"}
                      className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>
                )}

                {qType === 'two_part_written' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={qPartALabel}
                          onChange={(e) => setQPartALabel(e.target.value)}
                          placeholder="a) izoh"
                          className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={qPartAPoints}
                          onChange={(e) => setQPartAPoints(e.target.value)}
                          className="w-20 min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={qAcceptableAText}
                        onChange={(e) => setQAcceptableAText(e.target.value)}
                        placeholder="a) uchun qabul qilinadigan javoblar..."
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={qPartBLabel}
                          onChange={(e) => setQPartBLabel(e.target.value)}
                          placeholder="b) izoh"
                          className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          type="number"
                          step="0.5"
                          value={qPartBPoints}
                          onChange={(e) => setQPartBPoints(e.target.value)}
                          className="w-20 min-h-[40px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={qAcceptableBText}
                        onChange={(e) => setQAcceptableBText(e.target.value)}
                        placeholder="b) uchun qabul qilinadigan javoblar..."
                        className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveQuestion}
                    className="min-h-[44px] px-4 rounded-xl bg-[#0F5257] text-white text-sm font-semibold cursor-pointer"
                  >
                    {editingQuestionId ? 'Savolni yangilash' : "Savol qo'shish"}
                  </button>
                  {editingQuestionId && (
                    <button
                      type="button"
                      onClick={resetQuestionForm}
                      className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                  )}
                </div>
              </div>

              {/* Ordered Question List */}
              {questions.length > 0 && (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {questions.map((q, idx) => {
                    const k = keyMap[q.id];
                    return (
                      <div
                        key={q.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                            <span className="font-bold text-[#0F5257] dark:text-[#5EC2C7]">
                              #{q.order}
                            </span>
                            <span>{q.type}</span>
                            <span>{q.points} ball</span>
                            {k?.correctOption && (
                              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                Kalit: {k.correctOption}
                              </span>
                            )}
                            {q.type === 'short_written' && (k?.acceptableAnswers?.length ?? 0) === 0 && (
                              <span className="text-amber-700 dark:text-amber-400 font-semibold">
                                Kalit bo&apos;sh — qo&apos;lda tekshiriladi
                              </span>
                            )}
                            {q.type === 'two_part_written' &&
                              (k?.acceptableAnswersA?.length ?? 0) === 0 &&
                              (k?.acceptableAnswersB?.length ?? 0) === 0 && (
                                <span className="text-amber-700 dark:text-amber-400 font-semibold">
                                  Qo&apos;lda tekshiriladi (ijodiy/esse)
                                </span>
                              )}
                          </div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {q.prompt}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveQuestion(idx, -1)}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            aria-label="Yuqoriga"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === questions.length - 1}
                            onClick={() => handleMoveQuestion(idx, 1)}
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            aria-label="Pastga"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditQuestion(q)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            Tahrir
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="p-2 rounded-lg text-red-600 cursor-pointer"
                            aria-label="O'chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={isSavingMock}
              className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base sm:text-lg cursor-pointer"
            >
              {isSavingMock ? 'Saqlanmoqda...' : 'Mock va kalitni saqlash'}
            </button>
          </form>
        </div>
      ) : (
        /* RESULTS & GRADING VIEW */
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 max-w-md">
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Mockni tanlang
              </label>
              <select
                value={selectedResultsMockId}
                onChange={(e) => setSelectedResultsMockId(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
              >
                {mocks.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.mode === 'jonli' ? 'Jonli' : 'Mashq'})
                  </option>
                ))}
              </select>
            </div>

            {selectedResultsMock && (
              <div className="flex flex-wrap items-center gap-2.5">
                {selectedResultsMock.mode === 'jonli' &&
                  selectedResultsMock.status !== 'live' &&
                  selectedResultsMock.status !== 'closed' && (
                    <button
                      type="button"
                      onClick={() => void handleStartLiveMock(selectedResultsMock)}
                      className="min-h-[48px] px-4 rounded-xl bg-[#0F5257] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Mockni boshlash</span>
                    </button>
                  )}
                {selectedResultsMock.mode === 'jonli' && selectedResultsMock.status === 'live' && (
                  <button
                    type="button"
                    onClick={() => void handleStopLiveMock(selectedResultsMock)}
                    className="min-h-[48px] px-4 rounded-xl bg-red-600 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Square className="w-4 h-4" />
                    <span>Mockni to&apos;xtatish</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownloadMockCsv}
                  disabled={filteredSortedResults.length === 0}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>CSV yuklab olish</span>
                </button>
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => void handlePublishResults()}
                  className="min-h-[48px] px-5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isPublishing ? "E'lon qilinmoqda..." : "Natijalarni e'lon qilish"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Auth / Read / Missing Key Diagnostics */}
          {resultsError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 flex items-start gap-3 text-red-900 dark:text-red-200"
            >
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-bold">Natijalarni o&apos;qish / saqlashda xatolik</p>
                <p>{resultsError}</p>
              </div>
            </div>
          )}

          {keyLoadError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 flex items-start gap-3 text-red-900 dark:text-red-200"
            >
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold">{keyLoadError}</p>
            </div>
          )}

          {keyAudit.missingKeyWarning && selectedResultsMock && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-200"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold">Kalit kiritilmagan</p>
                  <p>{keyAudit.missingKeyWarning}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLoadMockIntoEditor(selectedResultsMock)}
                className="min-h-[40px] px-4 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                Kalit kiritish (Muharrir)
              </button>
            </div>
          )}

          {/* Real-time Counters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500">Kutayotganlar (jonli)</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{liveStats.waiting}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-[#0F5257] dark:text-[#5EC2C7]">Yechayotganlar</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">{liveStats.solving}</p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-emerald-700 dark:text-emerald-400">Topshirganlar</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                {liveStats.submitted}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-amber-700 dark:text-amber-400">Qo&apos;lda tekshirish</p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                {liveStats.manualReview}
              </p>
            </div>
          </div>

          {/* Rasch 1PL Analytics & Calibration */}
          {selectedResultsMock && (
            <RaschAnalyticsSection
              mock={selectedResultsMock}
              onCalibrated={async () => {
                await loadMocks();
                await onRefreshPublicData();
              }}
              onNotify={onNotify}
            />
          )}

          {/* Search & Filters */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={resultSearch}
                onChange={(e) => setResultSearch(e.target.value)}
                placeholder="Ism, @username yoki viloyat..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'needs_review', label: "Qo'lda tekshirish" },
                  { id: 'topshirildi', label: 'Topshirildi' },
                  { id: 'vaqt tugadi', label: 'Vaqt tugadi' },
                  { id: 'jarayonda', label: 'Jarayonda' },
                ] as Array<{ id: ResultFilter; label: string }>
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setResultFilter(f.id)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    resultFilter === f.id
                      ? 'bg-[#0F5257] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Results Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {isLoadingResults ? (
              <div className="p-10 text-center text-sm text-slate-500">Natijalar yuklanmoqda...</div>
            ) : filteredSortedResults.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Ushbu mock bo&apos;yicha hozircha natijalar yo&apos;q.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-3">O&apos;rin</th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('name')}
                          className="cursor-pointer hover:underline"
                        >
                          Ism
                        </button>
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('age')}
                          className="cursor-pointer hover:underline"
                        >
                          Yosh
                        </button>
                      </th>
                      <th className="py-3 px-3">Username</th>
                      <th className="py-3 px-3">Viloyat</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('testScore')}
                          className="cursor-pointer hover:underline"
                        >
                          Test
                        </button>
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('writtenScore')}
                          className="cursor-pointer hover:underline"
                        >
                          Yozma
                        </button>
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('totalScore')}
                          className="cursor-pointer hover:underline"
                        >
                          Xom ball
                        </button>
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('raschScore')}
                          className="cursor-pointer hover:underline"
                        >
                          Rasch (0–100)
                        </button>
                      </th>
                      <th className="py-3 px-3">Daraja</th>
                      <th className="py-3 px-3">θ</th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('duration')}
                          className="cursor-pointer hover:underline"
                        >
                          Vaqt
                        </button>
                      </th>
                      <th className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => toggleSort('warnings')}
                          className="cursor-pointer hover:underline"
                        >
                          Ogohl.
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredSortedResults.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3 font-mono font-bold tabular-nums">
                          {r.rank ?? '—'}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => openInspectCandidate(r)}
                            className="font-semibold text-[#0F5257] dark:text-[#5EC2C7] hover:underline text-left cursor-pointer"
                          >
                            {r.name}
                          </button>
                          {r.needsManualReview && (
                            <span className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              Qo&apos;lda tekshirish
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums">{r.age}</td>
                        <td className="py-3 px-3 font-mono">{r.telegram}</td>
                        <td className="py-3 px-3">{r.region}</td>
                        <td className="py-3 px-3 text-xs font-semibold">{r.status}</td>
                        <td className="py-3 px-3 font-mono tabular-nums">{r.testScore}</td>
                        <td className="py-3 px-3 font-mono tabular-nums">{r.writtenScore}</td>
                        <td className="py-3 px-3 font-mono tabular-nums">{r.totalScore}</td>
                        <td className="py-3 px-3 font-mono font-bold tabular-nums text-[#0F5257] dark:text-[#5EC2C7]">
                          {typeof r.raschScore === 'number' ? r.raschScore : '—'}
                          {r.isProvisional && typeof r.raschScore === 'number' && (
                            <span className="block text-[10px] font-normal text-amber-600 dark:text-amber-400">
                              Vaqtinchalik
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-bold text-xs">{r.grade ?? '—'}</td>
                        <td className="py-3 px-3 font-mono tabular-nums text-xs">
                          {typeof r.theta === 'number'
                            ? r.theta >= 0
                              ? `+${r.theta.toFixed(2)}`
                              : r.theta.toFixed(2)
                            : '—'}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums">
                          {formatDurationMs(r.startedAt, r.finishedAt)}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-red-600 dark:text-red-400">
                          {r.warnings.length}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* JSON Import Modal */}
      {jsonModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                JSON&apos;dan savollarni import qilish
              </h2>
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>JSON fayl yuklash</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void handleJsonFileUpload(e)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setJsonInput(JSON.stringify(SAMPLE_MOCK_IMPORT_JSON, null, 2));
                    setJsonError(null);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] text-sm font-semibold cursor-pointer"
                >
                  Namuna JSON yuklash
                </button>
              </div>

              <textarea
                rows={12}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{ "passages": [...], "questions": [...], "answerKey": {...} }'
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs"
              />

              {jsonError && <p className="text-sm font-semibold text-red-600">{jsonError}</p>}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setJsonModalOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Yopish
              </button>
              <button
                type="button"
                onClick={handleApplyJsonImport}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F5257] text-white text-sm font-semibold cursor-pointer"
              >
                Import qilish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Grading Detail Modal */}
      {inspectCandidate && selectedResultsMock && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-4xl bg-white dark:bg-slate-900 sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {inspectCandidate.name} ({inspectCandidate.telegram})
                </h2>
                <p className="text-xs text-slate-500 font-mono mt-1">
                  {inspectCandidate.region}, {inspectCandidate.district} · Boshlangan:{' '}
                  {formatDateTimeUz(inspectCandidate.startedAt?.toMillis())}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectCandidate(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {typeof inspectCandidate.raschScore === 'number' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Rasch ball
                    </p>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#0F5257] dark:text-[#5EC2C7]">
                      {inspectCandidate.raschScore.toFixed(1)} / 100
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Daraja
                    </p>
                    <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {inspectCandidate.grade ?? '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Bilim indeksi (θ ± SE)
                    </p>
                    <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                      {typeof inspectCandidate.theta === 'number'
                        ? `${inspectCandidate.theta >= 0 ? '+' : ''}${inspectCandidate.theta.toFixed(2)}`
                        : '—'}
                      {typeof inspectCandidate.thetaSe === 'number'
                        ? ` ± ${inspectCandidate.thetaSe.toFixed(2)}`
                        : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Person Fit / Holat
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-1">
                      Infit {inspectCandidate.personFitInfit?.toFixed(2) ?? '—'} ·{' '}
                      {inspectCandidate.isProvisional === false ? 'Kalibrlangan' : 'Vaqtinchalik'}
                    </p>
                  </div>
                </div>
              )}

              {inspectCandidate.warnings.length > 0 && (
                <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1.5">
                  <p className="text-sm font-bold text-red-800 dark:text-red-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Ogohlantirishlar ({inspectCandidate.warnings.length})
                  </p>
                  <ul className="text-xs text-red-700 dark:text-red-200 space-y-1">
                    {inspectCandidate.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3">
                {selectedResultsMock.questions.map((q) => {
                  const ans = inspectCandidate.answers[q.id] ?? {};
                  const key = resultsKeyMap[q.id] ?? {};
                  const grade = gradeOverrides[q.id];

                  return (
                    <div
                      key={q.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7]">
                          Savol #{q.order} ({q.type}) · Max {q.points} ball
                        </span>
                        <span className="text-xs font-mono font-bold">
                          Ball: {grade?.earned ?? 0} / {q.points}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {q.prompt}
                      </p>

                      {(q.type === 'test' || q.type === 'matching') && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                          Nomzod: <strong>{ans.option || '—'}</strong> · Kalit:{' '}
                          <strong>{key.correctOption || '—'}</strong>
                        </p>
                      )}

                      {q.type === 'short_written' && (
                        <div className="space-y-2 pt-1">
                          <p className="text-sm text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg">
                            Nomzod javobi: <strong>{ans.text || '—'}</strong>
                          </p>
                          <p className="text-xs text-slate-500">
                            Qabul qilinadigan: {(key.acceptableAnswers ?? []).join(', ') || '—'}
                          </p>
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-semibold">Qo&apos;lda ball:</label>
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={q.points}
                              value={grade?.earned ?? 0}
                              onChange={(e) => {
                                const val = Math.max(0, Math.min(q.points, Number(e.target.value) || 0));
                                setGradeOverrides((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    earned: val,
                                    maxPoints: q.points,
                                    autoMatched: Boolean(grade?.autoMatched),
                                    needsManualReview: false,
                                    overridden: true,
                                  },
                                }));
                              }}
                              className="w-24 min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm"
                            />
                          </div>
                        </div>
                      )}

                      {q.type === 'two_part_written' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 space-y-1.5">
                            <p className="text-xs font-semibold">
                              a) {ans.partA || '—'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Kalit: {(key.acceptableAnswersA ?? []).join(', ') || '—'}
                            </p>
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={q.partAPoints ?? 1}
                              value={grade?.earnedA ?? 0}
                              onChange={(e) => {
                                const maxA = q.partAPoints ?? 1;
                                const valA = Math.max(0, Math.min(maxA, Number(e.target.value) || 0));
                                const valB = grade?.earnedB ?? 0;
                                setGradeOverrides((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    earned: valA + valB,
                                    earnedA: valA,
                                    earnedB: valB,
                                    maxPoints: q.points,
                                    autoMatched: Boolean(grade?.autoMatched),
                                    needsManualReview: false,
                                    overridden: true,
                                  },
                                }));
                              }}
                              className="w-24 min-h-[36px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                            />
                          </div>
                          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 space-y-1.5">
                            <p className="text-xs font-semibold">
                              b) {ans.partB || '—'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Kalit: {(key.acceptableAnswersB ?? []).join(', ') || '—'}
                            </p>
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={q.partBPoints ?? 1}
                              value={grade?.earnedB ?? 0}
                              onChange={(e) => {
                                const maxB = q.partBPoints ?? 1;
                                const valB = Math.max(0, Math.min(maxB, Number(e.target.value) || 0));
                                const valA = grade?.earnedA ?? 0;
                                setGradeOverrides((prev) => ({
                                  ...prev,
                                  [q.id]: {
                                    earned: valA + valB,
                                    earnedA: valA,
                                    earnedB: valB,
                                    maxPoints: q.points,
                                    autoMatched: Boolean(grade?.autoMatched),
                                    needsManualReview: false,
                                    overridden: true,
                                  },
                                }));
                              }}
                              className="w-24 min-h-[36px] px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setInspectCandidate(null)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={isSavingGrades}
                onClick={() => void handleSaveManualGrades()}
                className="min-h-[44px] px-5 rounded-xl bg-[#0F5257] text-white text-sm font-semibold cursor-pointer"
              >
                {isSavingGrades ? 'Saqlanmoqda...' : 'Baholashni saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
