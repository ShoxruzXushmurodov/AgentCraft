import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileDown,
  ListChecks,
  Loader2,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
  UserCheck,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  fetchAllUserAccountsAdmin,
  rebindUserDeviceAdmin,
  type UserAccount,
} from '../accountFirebase';
import {
  ADMIN_EMAIL,
  DEFAULT_TEST_ID,
  DEFAULT_TEST_TITLE,
  QUESTIONS,
  type AnswerLetter,
  type CourseItem,
  type CourseLesson,
  type EventType,
  type QuestionItem,
  type SiteEventItem,
  type SiteSettingsData,
  type TestDefinition,
  type TestStatus,
} from '../data/questions';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type ResultDocument,
} from '../firebase';
import { downloadTestResultPdf } from '../utils/pdfExport';
import type { ThemeMode } from '../utils/storage';
import type { MockSubject } from '../types/mock';
import { MockAdminTab } from './MockAdminTab';

interface AdminPanelProps {
  settings: SiteSettingsData;
  tests: TestDefinition[];
  mockSubjects: MockSubject[];
  courses: CourseItem[];
  events: SiteEventItem[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onRefreshPublicData: () => Promise<void>;
  onBackToHome: () => void;
}

type AdminTab = 'users' | 'accounts' | 'tests' | 'mocks' | 'courses' | 'events' | 'settings';
type StatusFilter = 'all' | TestStatus;

const STATUS_META: Record<
  TestStatus,
  { label: string; className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  topshirildi: {
    label: 'Topshirildi',
    className:
      'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]',
    Icon: CheckCircle2,
  },
  'vaqt tugadi': {
    label: 'Vaqt tugadi',
    className:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    Icon: Clock,
  },
  'chiqib ketgan': {
    label: 'Chiqib ketgan',
    className:
      'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800',
    Icon: Ban,
  },
  jarayonda: {
    label: 'Jarayonda',
    className:
      'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    Icon: Loader2,
  },
};

function formatTimestampUz(ts: Timestamp | null): string {
  if (!ts) return '—';
  return ts.toDate().toLocaleString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDurationSpent(startedAt: Timestamp | null, finishedAt: Timestamp | null): string {
  if (!startedAt || !finishedAt) return '—';
  const diffSec = Math.max(0, Math.round((finishedAt.toMillis() - startedAt.toMillis()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  settings,
  tests,
  mockSubjects,
  courses,
  events,
  theme,
  onToggleTheme,
  onRefreshPublicData,
  onBackToHome,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Results / Users tab state
  const [results, setResults] = useState<ResultDocument[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedCandidate, setSelectedCandidate] = useState<ResultDocument | null>(null);

  // Registered Accounts (Foydalanuvchilar) tab state
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [accountsSearch, setAccountsSearch] = useState('');
  const [rebindTarget, setRebindTarget] = useState<UserAccount | null>(null);
  const [isRebinding, setIsRebinding] = useState(false);

  // Custom Test Builder state
  const [testTitle, setTestTitle] = useState('');
  const [testDesc, setTestDesc] = useState('');
  const [testDuration, setTestDuration] = useState('15');
  const [draftQuestions, setDraftQuestions] = useState<QuestionItem[]>([
    {
      id: 1,
      group: 'Asosiy',
      text: '',
      options: { A: '', B: '', C: '', D: '' },
    },
  ]);
  const [isSavingTest, setIsSavingTest] = useState(false);

  // Course & Lesson Builder state
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState('AI Agentlar');
  const [courseDesc, setCourseDesc] = useState('');
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [lessonCourseId, setLessonCourseId] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonUrl, setLessonUrl] = useState('');
  const [lessonDuration, setLessonDuration] = useState('12:00');
  const [lessonDesc, setLessonDesc] = useState('');
  const [isSavingLesson, setIsSavingLesson] = useState(false);

  // Events / Notifications Builder state
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<EventType>('yangilik');
  const [eventMessage, setEventMessage] = useState('');
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  // Site Settings Editor state
  const [settingsForm, setSettingsForm] = useState<SiteSettingsData>(settings);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const isAuthorizedAdmin = Boolean(
    currentUser && currentUser.email === ADMIN_EMAIL && currentUser.emailVerified === true
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (user.email === ADMIN_EMAIL && user.emailVerified) {
          setCurrentUser(user);
          setAuthError(null);
        } else if (user.isAnonymous) {
          // Keep candidate anonymous session intact if user visits Admin panel
          setCurrentUser(null);
          setAuthError(null);
        } else {
          setAuthError("Ruxsat yo'q");
          setCurrentUser(null);
          await signOut(auth);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadResults = useCallback(async () => {
    if (!authReady || !isAuthorizedAdmin) return;
    setIsLoadingData(true);
    setDataError(null);
    const path = 'results';
    try {
      const q = query(collection(db, path), orderBy('startedAt', 'desc'), limit(300));
      const snapshot = await getDocs(q);
      const list: ResultDocument[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          name: String(data.name ?? ''),
          age: Number(data.age ?? 0),
          telegram: String(data.telegram ?? ''),
          region: String(data.region ?? ''),
          district: String(data.district ?? ''),
          testId: String(data.testId ?? DEFAULT_TEST_ID),
          testTitle: String(data.testTitle ?? DEFAULT_TEST_TITLE),
          answers: String(data.answers ?? '--------------------'),
          status: (data.status as TestStatus) ?? 'jarayonda',
          startedAt: (data.startedAt as Timestamp | null) ?? null,
          finishedAt: (data.finishedAt as Timestamp | null) ?? null,
          warnings: Array.isArray(data.warnings) ? data.warnings.map(String) : [],
        };
      });
      setResults(list);
    } catch (error) {
      setDataError("Ma'lumotlarni yuklashda xatolik yuz berdi.");
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setIsLoadingData(false);
    }
  }, [authReady, isAuthorizedAdmin]);

  const loadUserAccounts = useCallback(async () => {
    if (!authReady || !isAuthorizedAdmin) return;
    setIsLoadingAccounts(true);
    try {
      const list = await fetchAllUserAccountsAdmin();
      setUserAccounts(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    } finally {
      setIsLoadingAccounts(false);
    }
  }, [authReady, isAuthorizedAdmin]);

  useEffect(() => {
    if (authReady && isAuthorizedAdmin) {
      void loadResults();
      void loadUserAccounts();
    }
  }, [authReady, isAuthorizedAdmin, loadResults, loadUserAccounts]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL || !cred.user.emailVerified) {
        await signOut(auth);
        setAuthError("Ruxsat yo'q");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError("Google orqali kirishda xatolik yuz berdi.");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setResults([]);
    setSelectedCandidate(null);
    onBackToHome();
  };

  const filteredResults = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();
    return results.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!queryLower) return true;
      return (
        item.name.toLowerCase().includes(queryLower) ||
        item.telegram.toLowerCase().includes(queryLower) ||
        item.testTitle.toLowerCase().includes(queryLower)
      );
    });
  }, [results, searchTerm, statusFilter]);

  const filteredAccounts = useMemo(() => {
    const queryLower = accountsSearch.trim().toLowerCase();
    if (!queryLower) return userAccounts;
    return userAccounts.filter(
      (acc) =>
        acc.name.toLowerCase().includes(queryLower) ||
        acc.telegram.toLowerCase().includes(queryLower) ||
        acc.username.toLowerCase().includes(queryLower) ||
        acc.region.toLowerCase().includes(queryLower) ||
        acc.district.toLowerCase().includes(queryLower)
    );
  }, [accountsSearch, userAccounts]);

  const handleConfirmRebind = async () => {
    if (!rebindTarget) return;
    setIsRebinding(true);
    try {
      await rebindUserDeviceAdmin(rebindTarget.username);
      setUserAccounts((prev) =>
        prev.map((acc) => (acc.username === rebindTarget.username ? { ...acc, uid: null } : acc))
      );
      showToast(
        `${rebindTarget.telegram} uchun qurilma bog'lanishi uzildi. Endi boshqa qurilmadan kirish mumkin.`
      );
      setRebindTarget(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${rebindTarget.username}`);
    } finally {
      setIsRebinding(false);
    }
  };

  const counts = useMemo(() => {
    return results.reduce(
      (acc, item) => {
        acc.total += 1;
        acc[item.status] += 1;
        return acc;
      },
      {
        total: 0,
        topshirildi: 0,
        'vaqt tugadi': 0,
        'chiqib ketgan': 0,
        jarayonda: 0,
      }
    );
  }, [results]);

  const getQuestionsForResult = useCallback(
    (item: ResultDocument): QuestionItem[] => {
      const found = tests.find((t) => t.id === item.testId);
      return found ? found.questions : [...QUESTIONS];
    },
    [tests]
  );

  const handleDownloadCsv = () => {
    const headers = [
      'Ism va familiya',
      'Yosh',
      'Telegram',
      'Viloyat',
      'Tuman / Shahar',
      'Test nomi',
      'Holat',
      'Boshlangan sana',
      'Sarflangan vaqt',
      'Ogohlantirishlar soni',
      'Ogohlantirishlar',
      'Javoblar kodi',
    ];

    const rows = filteredResults.map((item) =>
      [
        item.name,
        item.age,
        item.telegram,
        item.region,
        item.district,
        item.testTitle,
        item.status,
        formatTimestampUz(item.startedAt),
        formatDurationSpent(item.startedAt, item.finishedAt),
        item.warnings.length,
        item.warnings.join(' | '),
        item.answers,
      ].map(escapeCsvCell)
    );

    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `agentcraft-natijalar-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- Custom Tests Handlers ---
  const handleAddDraftQuestion = () => {
    setDraftQuestions((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        group: 'Asosiy',
        text: '',
        options: { A: '', B: '', C: '', D: '' },
      },
    ]);
  };

  const handleRemoveDraftQuestion = (index: number) => {
    setDraftQuestions((prev) =>
      prev.filter((_, i) => i !== index).map((q, i) => ({ ...q, id: i + 1 }))
    );
  };

  const handleCreateCustomTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = testTitle.trim();
    const durationNum = Math.max(1, Math.min(180, Number(testDuration) || 15));
    const validQuestions = draftQuestions.filter(
      (q) =>
        q.text.trim().length > 0 &&
        q.options.A.trim().length > 0 &&
        q.options.B.trim().length > 0 &&
        q.options.C.trim().length > 0 &&
        q.options.D.trim().length > 0
    );

    if (cleanTitle.length < 3 || validQuestions.length === 0) {
      showToast("Test nomi va kamida 1 ta to'liq savol kiriting.");
      return;
    }

    setIsSavingTest(true);
    const id = makeDocId('test');
    try {
      await setDoc(doc(db, 'tests', id), {
        title: cleanTitle,
        description: testDesc.trim(),
        durationMinutes: durationNum,
        isActive: true,
        questions: validQuestions.map((q, idx) => ({
          id: idx + 1,
          group: q.group.trim() || 'Savol',
          text: q.text.trim(),
          options: {
            A: q.options.A.trim(),
            B: q.options.B.trim(),
            C: q.options.C.trim(),
            D: q.options.D.trim(),
          },
        })),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTestTitle('');
      setTestDesc('');
      setTestDuration('15');
      setDraftQuestions([
        { id: 1, group: 'Asosiy', text: '', options: { A: '', B: '', C: '', D: '' } },
      ]);
      await onRefreshPublicData();
      showToast("Yangi test qo'shildi va Test bo'limida ko'rindi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `tests/${id}`);
    } finally {
      setIsSavingTest(false);
    }
  };

  const handleToggleCustomTest = async (t: TestDefinition) => {
    if (t.isDefault) return;
    try {
      await updateDoc(doc(db, 'tests', t.id), {
        isActive: !t.isActive,
        updatedAt: serverTimestamp(),
      });
      await onRefreshPublicData();
      showToast(t.isActive ? 'Test vaqtincha yashirildi.' : 'Test faollashtirildi.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `tests/${t.id}`);
    }
  };

  const handleDeleteCustomTest = async (testId: string) => {
    try {
      await deleteDoc(doc(db, 'tests', testId));
      await onRefreshPublicData();
      showToast("Test o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `tests/${testId}`);
    }
  };

  // --- Courses & Video Lessons Handlers ---
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (courseTitle.trim().length < 3) {
      showToast('Kurs nomini kamida 3 ta belgi bilan kiriting.');
      return;
    }
    setIsSavingCourse(true);
    const id = makeDocId('course');
    try {
      await setDoc(doc(db, 'courses', id), {
        title: courseTitle.trim(),
        category: courseCategory.trim() || 'Umumiy',
        description: courseDesc.trim(),
        lessons: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCourseTitle('');
      setCourseDesc('');
      setLessonCourseId(id);
      await onRefreshPublicData();
      showToast("Yangi kurs qo'shildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `courses/${id}`);
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCourse = courses.find((c) => c.id === lessonCourseId) ?? courses[0];
    if (!targetCourse) {
      showToast('Avval kurs yarating.');
      return;
    }
    if (!lessonTitle.trim() || !lessonUrl.trim()) {
      showToast('Dars nomi va video havolasini kiriting.');
      return;
    }

    setIsSavingLesson(true);
    const newLesson: CourseLesson = {
      id: makeDocId('lesson'),
      title: lessonTitle.trim(),
      videoUrl: lessonUrl.trim(),
      duration: lessonDuration.trim() || '10:00',
      description: lessonDesc.trim(),
    };

    try {
      await updateDoc(doc(db, 'courses', targetCourse.id), {
        lessons: [...targetCourse.lessons, newLesson].slice(0, 50),
        updatedAt: serverTimestamp(),
      });
      setLessonTitle('');
      setLessonUrl('');
      setLessonDesc('');
      await onRefreshPublicData();
      showToast("Videodarslik kursga qo'shildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `courses/${targetCourse.id}`);
    } finally {
      setIsSavingLesson(false);
    }
  };

  const handleRemoveLesson = async (course: CourseItem, lessonId: string) => {
    try {
      await updateDoc(doc(db, 'courses', course.id), {
        lessons: course.lessons.filter((l) => l.id !== lessonId),
        updatedAt: serverTimestamp(),
      });
      await onRefreshPublicData();
      showToast("Videodarslik o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `courses/${course.id}`);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      await deleteDoc(doc(db, 'courses', courseId));
      await onRefreshPublicData();
      showToast("Kurs o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
    }
  };

  // --- Events / Notifications Handlers ---
  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (eventTitle.trim().length < 3 || eventMessage.trim().length < 3) {
      showToast('Bildirishnoma sarlavhasi va matnini kiriting.');
      return;
    }
    setIsSavingEvent(true);
    const id = makeDocId('event');
    try {
      await setDoc(doc(db, 'events', id), {
        title: eventTitle.trim(),
        type: eventType,
        message: eventMessage.trim(),
        createdAt: serverTimestamp(),
      });
      setEventTitle('');
      setEventMessage('');
      await onRefreshPublicData();
      showToast("Hodisa bildirishnoma sifatida qo'shildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `events/${id}`);
    } finally {
      setIsSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    try {
      await deleteDoc(doc(db, 'events', eventId));
      await onRefreshPublicData();
      showToast("Bildirishnoma o'chirildi.");
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${eventId}`);
    }
  };

  // --- Site Settings Handler ---
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'site'), {
        siteName: settingsForm.siteName.trim() || 'AgentCraft testi',
        heroBadge: settingsForm.heroBadge.trim(),
        heroTitle: settingsForm.heroTitle.trim() || 'Shaxsiyat va yondashuv testi',
        heroDescription: settingsForm.heroDescription.trim(),
        adminTelegramUrl: settingsForm.adminTelegramUrl.trim(),
        supportTelegramUrl: settingsForm.supportTelegramUrl.trim(),
        supportYoutubeUrl: settingsForm.supportYoutubeUrl.trim(),
        supportGithubUrl: settingsForm.supportGithubUrl.trim(),
        footerText: settingsForm.footerText.trim() || 'Powered by Shoxruz Pirnazarov',
        updatedAt: serverTimestamp(),
      });
      await onRefreshPublicData();
      showToast('Sayt sozlamalari saqlandi.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/site');
    } finally {
      setIsSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 text-base font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
          <span>Tekshirilmoqda...</span>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
              {settings.siteName}
            </p>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Admin panel</h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Boshqaruv paneliga kirish uchun ruxsat etilgan Google akkaunti bilan tizimga kiring.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-center gap-3 text-red-800 dark:text-red-200"
            >
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
              <span className="text-base font-semibold">{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleLogin()}
              className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Kirilmoqda...</span>
                </>
              ) : (
                <span>Google bilan kirish</span>
              )}
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Bosh sahifaga qaytish</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex flex-col">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-lg sm:text-xl font-bold text-[#0F5257] dark:text-[#5EC2C7] whitespace-nowrap">
              AgentCraft Admin
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600 hidden sm:inline">
              ·
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400 truncate hidden md:inline">
              {currentUser?.email}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Rejimni almashtirish"
              className="min-h-[48px] min-w-[48px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Bosh sahifaga qaytish</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Chiqish</span>
            </button>
          </div>
        </div>

        {/* Admin Section Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-100 dark:border-slate-800 overflow-x-auto">
          <div className="flex items-center gap-2 py-2">
            {(
              [
                { id: 'users', label: 'Test natijalari', Icon: UserCheck },
                { id: 'accounts', label: 'Foydalanuvchilar', Icon: Users },
                { id: 'tests', label: 'Testlar', Icon: ListChecks },
                { id: 'mocks', label: 'Mocklar', Icon: ClipboardCheck },
                { id: 'courses', label: 'Kurslar', Icon: BookOpen },
                { id: 'events', label: 'Hodisalar', Icon: Bell },
                { id: 'settings', label: 'Sozlamalar', Icon: Settings },
              ] as Array<{ id: AdminTab; label: string; Icon: React.ComponentType<{ className?: string }> }>
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F5257] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {feedbackBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="p-3.5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/40 border border-[#B8D4D6] dark:border-[#0F5257] text-[#0F5257] dark:text-[#7CD7DC] text-sm font-semibold flex items-center justify-between gap-3">
            <span>{feedbackBanner}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="p-1 cursor-pointer"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* TAB 1: FOYDALANUVCHILAR */}
        {activeTab === 'users' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                Foydalanuvchilar va test natijalari
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadResults()}
                  disabled={isLoadingData}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Yangilash</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={filteredResults.length === 0}
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>CSV yuklab olish</span>
                </button>
              </div>
            </div>

            <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium">
                  Jami arizalar
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
                  {counts.total}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs sm:text-sm text-[#0F5257] dark:text-[#5EC2C7] font-medium">
                  Topshirildi
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
                  {counts.topshirildi}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs sm:text-sm text-amber-700 dark:text-amber-400 font-medium">
                  Vaqt tugadi
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
                  {counts['vaqt tugadi']}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs sm:text-sm text-red-700 dark:text-red-400 font-medium">
                  Chiqib ketgan
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
                  {counts['chiqib ketgan']}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 col-span-2 sm:col-span-1">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 font-medium">
                  Jarayonda
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-1">
                  {counts.jarayonda}
                </p>
              </div>
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Ism, @username yoki test bo'yicha qidirish..."
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                {(
                  [
                    { value: 'all', label: 'Barchasi' },
                    { value: 'topshirildi', label: 'Topshirildi' },
                    { value: 'vaqt tugadi', label: 'Vaqt tugadi' },
                    { value: 'chiqib ketgan', label: 'Chiqib ketgan' },
                    { value: 'jarayonda', label: 'Jarayonda' },
                  ] as { value: StatusFilter; label: string }[]
                ).map((tab) => {
                  const active = statusFilter === tab.value;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setStatusFilter(tab.value)}
                      className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-slate-900 text-[#0F5257] dark:text-[#5EC2C7] shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {dataError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-base font-medium"
              >
                {dataError}
              </div>
            )}

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {isLoadingData ? (
                <div className="p-12 flex items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0F5257]" aria-hidden="true" />
                  <span className="text-base font-medium">Arizachilar yuklanmoqda...</span>
                </div>
              ) : filteredResults.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Natijalar topilmadi
                  </p>
                  <p className="text-base text-slate-500 dark:text-slate-400">
                    Hozircha bu mezon bo&apos;yicha arizachilar mavjud emas.
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          <th className="py-3.5 px-4">Ism va familiya</th>
                          <th className="py-3.5 px-3">Yosh</th>
                          <th className="py-3.5 px-4">Telegram</th>
                          <th className="py-3.5 px-4">Viloyat / Tuman</th>
                          <th className="py-3.5 px-4">Test</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Sana</th>
                          <th className="py-3.5 px-4 text-right">Vaqt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                        {filteredResults.map((item) => {
                          const meta = STATUS_META[item.status] ?? STATUS_META.jarayonda;
                          const StatusIcon = meta.Icon;
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              <td className="py-3.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCandidate(item)}
                                  className="min-h-[44px] font-semibold text-[#0F5257] dark:text-[#5EC2C7] hover:underline text-left cursor-pointer"
                                >
                                  {item.name}
                                </button>
                                {item.warnings.length > 0 && (
                                  <span className="ml-2 text-xs font-medium text-red-700 dark:text-red-400">
                                    ({item.warnings.length} ogohlantirish)
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                {item.age}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                                {item.telegram}
                              </td>
                              <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                                <div>{item.region}</div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {item.district}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 max-w-[160px] truncate">
                                {item.testTitle}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${meta.className}`}
                                >
                                  <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>{meta.label}</span>
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                {formatTimestampUz(item.startedAt)}
                              </td>
                              <td className="py-3.5 px-4 font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold text-right whitespace-nowrap">
                                {formatDurationSpent(item.startedAt, item.finishedAt)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="lg:hidden divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredResults.map((item) => {
                      const meta = STATUS_META[item.status] ?? STATUS_META.jarayonda;
                      const StatusIcon = meta.Icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedCandidate(item)}
                          className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-base font-bold text-[#0F5257] dark:text-[#5EC2C7]">
                                {item.name}
                              </p>
                              <p className="text-sm font-mono text-slate-600 dark:text-slate-300 mt-0.5">
                                {item.telegram} · <span className="tabular-nums">{item.age} yosh</span>
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${meta.className}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{meta.label}</span>
                            </span>
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-300">
                            {item.region} · {item.district}
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            <span>{formatTimestampUz(item.startedAt)}</span>
                            <span>Vaqt: {formatDurationSpent(item.startedAt, item.finishedAt)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {/* TAB 1.5: FOYDALANUVCHILAR (RO'YXATDAN O'TGAN AKKAUNTLAR) */}
        {activeTab === 'accounts' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Ro&apos;yxatdan o&apos;tgan foydalanuvchilar ({userAccounts.length})
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Har bir Telegram username bir qurilmaga bog&apos;lanadi. Zarur hollarda
                  qurilmani qayta bog&apos;lashingiz mumkin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadUserAccounts()}
                disabled={isLoadingAccounts}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoadingAccounts ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Yangilash</span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="relative max-w-md">
                <Search
                  className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={accountsSearch}
                  onChange={(e) => setAccountsSearch(e.target.value)}
                  placeholder="Ism, @username yoki viloyat bo'yicha qidirish..."
                  className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
                />
              </div>
            </div>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {isLoadingAccounts ? (
                <div className="p-12 flex items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-5 h-5 animate-spin text-[#0F5257]" aria-hidden="true" />
                  <span className="text-base font-medium">Foydalanuvchilar yuklanmoqda...</span>
                </div>
              ) : filteredAccounts.length === 0 ? (
                <div className="p-12 text-center space-y-2">
                  <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Foydalanuvchilar topilmadi
                  </p>
                  <p className="text-base text-slate-500 dark:text-slate-400">
                    Hozircha ro&apos;yxatdan o&apos;tgan akkauntlar mavjud emas.
                  </p>
                </div>
              ) : (
                <>
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          <th className="py-3.5 px-4">Ism va familiya</th>
                          <th className="py-3.5 px-4">Username</th>
                          <th className="py-3.5 px-4">Viloyat / Tuman</th>
                          <th className="py-3.5 px-4">Ro&apos;yxatdan o&apos;tgan sana</th>
                          <th className="py-3.5 px-4">Qurilma holati</th>
                          <th className="py-3.5 px-4 text-right">Amal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                        {filteredAccounts.map((acc) => (
                          <tr
                            key={acc.username}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {acc.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                {acc.age} yosh
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-[#0F5257] dark:text-[#5EC2C7] font-semibold">
                              {acc.telegram}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">
                              <div>{acc.region}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {acc.district}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {new Date(acc.createdAtMs).toLocaleString('uz-UZ', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              })}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                                  acc.uid
                                    ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                }`}
                              >
                                {acc.uid ? 'Qurilma ulangan' : "Qayta bog'lashga tayyor"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                disabled={!acc.uid}
                                onClick={() => setRebindTarget(acc)}
                                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Qurilmani qayta bog&apos;lash</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="lg:hidden divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredAccounts.map((acc) => (
                      <div key={acc.username} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                              {acc.name}
                            </p>
                            <p className="text-sm font-mono text-[#0F5257] dark:text-[#5EC2C7]">
                              {acc.telegram} · <span className="tabular-nums">{acc.age} yosh</span>
                            </p>
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                              acc.uid
                                ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]'
                                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {acc.uid ? 'Ulangan' : 'Ochiq'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {acc.region} · {acc.district}
                        </p>
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {new Date(acc.createdAtMs).toLocaleDateString('uz-UZ')}
                          </span>
                          <button
                            type="button"
                            disabled={!acc.uid}
                            onClick={() => setRebindTarget(acc)}
                            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-45 text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Qurilmani qayta bog&apos;lash</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* TAB 2.5: MOCKLAR */}
        {activeTab === 'mocks' && (
          <MockAdminTab
            subjects={mockSubjects}
            onRefreshPublicData={onRefreshPublicData}
            onNotify={showToast}
          />
        )}

        {/* TAB 2: TESTLAR */}
        {activeTab === 'tests' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleCreateCustomTest(e)}
              className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
            >
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Yangi test qo&apos;shish
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Test nomi
                  </label>
                  <input
                    type="text"
                    required
                    value={testTitle}
                    onChange={(e) => setTestTitle(e.target.value)}
                    placeholder="Masalan: Python va AI asoslari testi"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Vaqt (daqiqa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={testDuration}
                    onChange={(e) => setTestDuration(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Qisqacha tavsif
                </label>
                <textarea
                  rows={2}
                  value={testDesc}
                  onChange={(e) => setTestDesc(e.target.value)}
                  placeholder="Test haqida ma'lumot..."
                  className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Savollar ({draftQuestions.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddDraftQuestion}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Savol qo&apos;shish</span>
                  </button>
                </div>

                {draftQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-[#0F5257] dark:text-[#5EC2C7]">
                        Savol #{idx + 1}
                      </span>
                      {draftQuestions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftQuestion(idx)}
                          className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          Olib tashlash
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={q.group}
                        onChange={(e) =>
                          setDraftQuestions((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, group: e.target.value } : item))
                          )
                        }
                        placeholder="Guruh nomi"
                        className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                      />
                      <input
                        type="text"
                        value={q.text}
                        onChange={(e) =>
                          setDraftQuestions((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item))
                          )
                        }
                        placeholder="Savol matni"
                        className="sm:col-span-2 min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(['A', 'B', 'C', 'D'] as AnswerLetter[]).map((letter) => (
                        <input
                          key={letter}
                          type="text"
                          value={q.options[letter]}
                          onChange={(e) =>
                            setDraftQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, options: { ...item.options, [letter]: e.target.value } }
                                  : item
                              )
                            )
                          }
                          placeholder={`${letter} varianti`}
                          className="min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={isSavingTest}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingTest ? 'Saqlanmoqda...' : "Testni qo'shish"}</span>
              </button>
            </form>

            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Mavjud testlar ({tests.length})
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {tests.map((t) => (
                  <div key={t.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">{t.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {t.questions.length} savol · {t.durationMinutes} daq ·{' '}
                          {t.isActive ? 'Faol' : 'Yashirilgan'}
                        </p>
                      </div>
                      {!t.isDefault && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleCustomTest(t)}
                            className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {t.isActive ? 'Yashirish' : 'Yoqish'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCustomTest(t.id)}
                            aria-label="Testni o'chirish"
                            className="min-h-[40px] min-w-[40px] rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: KURSLAR */}
        {activeTab === 'courses' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <form
                onSubmit={(e) => void handleCreateCourse(e)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Yangi kurs yaratish
                </h2>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Kurs nomi
                  </label>
                  <input
                    type="text"
                    required
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder="Masalan: AI Agentlar yaratish kursi"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Yo&apos;nalish / Kategoriya
                  </label>
                  <input
                    type="text"
                    value={courseCategory}
                    onChange={(e) => setCourseCategory(e.target.value)}
                    placeholder="AI Agentlar"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Kurs tavsifi
                  </label>
                  <textarea
                    rows={3}
                    value={courseDesc}
                    onChange={(e) => setCourseDesc(e.target.value)}
                    placeholder="Kursda nimalar o'rgatiladi..."
                    className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSavingCourse}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isSavingCourse ? 'Saqlanmoqda...' : "Kurs qo'shish"}</span>
                </button>
              </form>

              <form
                onSubmit={(e) => void handleAddLesson(e)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
              >
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Kursga videodarslik qo&apos;shish
                </h2>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Kursni tanlang
                  </label>
                  <select
                    value={lessonCourseId || courses[0]?.id || ''}
                    onChange={(e) => setLessonCourseId(e.target.value)}
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {courses.length === 0 && <option value="">Avval kurs yarating</option>}
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Dars nomi
                    </label>
                    <input
                      type="text"
                      required
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="1-dars: Kirish"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Davomiyligi
                    </label>
                    <input
                      type="text"
                      value={lessonDuration}
                      onChange={(e) => setLessonDuration(e.target.value)}
                      placeholder="12:30"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Video havolasi (YouTube yoki MP4 URL)
                  </label>
                  <input
                    type="url"
                    required
                    value={lessonUrl}
                    onChange={(e) => setLessonUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Dars tavsifi
                  </label>
                  <input
                    type="text"
                    value={lessonDesc}
                    onChange={(e) => setLessonDesc(e.target.value)}
                    placeholder="Qisqacha izoh..."
                    className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSavingLesson || courses.length === 0}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>{isSavingLesson ? 'Saqlanmoqda...' : "Videodarslik qo'shish"}</span>
                </button>
              </form>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Mavjud kurslar ({courses.length})
              </h2>
              {courses.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">Hozircha kurslar yo&apos;q.</p>
              ) : (
                <div className="space-y-4">
                  {courses.map((course) => (
                    <div
                      key={course.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
                            {course.category}
                          </p>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                            {course.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCourse(course.id)}
                          aria-label="Kursni o'chirish"
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {course.lessons.length > 0 && (
                        <ul className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 pt-2">
                          {course.lessons.map((l, idx) => (
                            <li
                              key={l.id}
                              className="py-2.5 flex items-center justify-between gap-3 text-sm"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {idx + 1}. {l.title}
                                </span>
                                <span className="ml-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                                  ({l.duration})
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleRemoveLesson(course, l.id)}
                                className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline shrink-0 cursor-pointer"
                              >
                                O&apos;chirish
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: HODISALAR */}
        {activeTab === 'events' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => void handleCreateEvent(e)}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Yangi bildirishnoma / hodisa qo&apos;shish
              </h2>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Sarlavha
                </label>
                <input
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Masalan: Yangi qabul boshlandi"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Turi
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventType)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="yangilik">Yangilik</option>
                  <option value="muhim">Muhim bildirishnoma</option>
                  <option value="ogohlantirish">Ogohlantirish</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Xabar matni
                </label>
                <textarea
                  rows={4}
                  required
                  value={eventMessage}
                  onChange={(e) => setEventMessage(e.target.value)}
                  placeholder="Foydalanuvchilarga ko'rinadigan bildirishnoma matni..."
                  className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingEvent}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                <span>{isSavingEvent ? 'Saqlanmoqda...' : 'Bildirishnoma yuborish'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Joylangan hodisalar ({events.length})
              </h2>
              {events.length === 0 ? (
                <p className="text-slate-500 dark:text-slate-400">Hozircha hodisalar yo&apos;q.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {events.map((ev) => (
                    <div key={ev.id} className="py-4 flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
                          {ev.type.toUpperCase()} ·{' '}
                          {new Date(ev.createdAtMs).toLocaleDateString('uz-UZ')}
                        </p>
                        <h3 className="font-bold text-slate-900 dark:text-slate-100">{ev.title}</h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{ev.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(ev.id)}
                        aria-label="Hodisani o'chirish"
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SOZLAMALAR */}
        {activeTab === 'settings' && (
          <form
            onSubmit={(e) => void handleSaveSettings(e)}
            className="max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Sayt sozlamalarini tahrirlash
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Sayt nomi
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.siteName}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, siteName: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Hero qisqa yorliq
                </label>
                <input
                  type="text"
                  value={settingsForm.heroBadge}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, heroBadge: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Bosh sahifa sarlavhasi
              </label>
              <input
                type="text"
                required
                value={settingsForm.heroTitle}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, heroTitle: e.target.value }))
                }
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Bosh sahifa tavsifi
              </label>
              <textarea
                rows={3}
                value={settingsForm.heroDescription}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, heroDescription: e.target.value }))
                }
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Admin Telegram havolasi
                </label>
                <input
                  type="url"
                  value={settingsForm.adminTelegramUrl}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, adminTelegramUrl: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Qo&apos;llab-quvvatlash Telegram
                </label>
                <input
                  type="url"
                  value={settingsForm.supportTelegramUrl}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, supportTelegramUrl: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  YouTube havolasi
                </label>
                <input
                  type="url"
                  value={settingsForm.supportYoutubeUrl}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, supportYoutubeUrl: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  GitHub havolasi
                </label>
                <input
                  type="url"
                  value={settingsForm.supportGithubUrl}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, supportGithubUrl: e.target.value }))
                  }
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Footer matni
              </label>
              <input
                type="text"
                required
                value={settingsForm.footerText}
                onChange={(e) =>
                  setSettingsForm((prev) => ({ ...prev, footerText: e.target.value }))
                }
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={isSavingSettings}
              className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingSettings ? 'Saqlanmoqda...' : 'Sozlamalarni saqlash'}</span>
            </button>
          </form>
        )}
      </main>

      {/* Candidate Detail Modal */}
      {selectedCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidate-detail-title"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-0 sm:p-4 lg:p-6"
        >
          <div className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-4xl bg-white dark:bg-slate-900 sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="candidate-detail-title"
                  className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 truncate"
                >
                  {selectedCandidate.name}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-mono">{selectedCandidate.telegram}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedCandidate.age} yosh</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedCandidate.region}, {selectedCandidate.district}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setSelectedCandidate(null)}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">Holat</p>
                  <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {STATUS_META[selectedCandidate.status]?.label ?? selectedCandidate.status}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Boshlangan sana
                  </p>
                  <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                    {formatTimestampUz(selectedCandidate.startedAt)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Sarflangan vaqt
                  </p>
                  <p className="text-base font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
                    {formatDurationSpent(
                      selectedCandidate.startedAt,
                      selectedCandidate.finishedAt
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Ogohlantirishlar ({selectedCandidate.warnings.length})
                </h3>
                {selectedCandidate.warnings.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Ogohlantirishlar qayd etilmagan.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {selectedCandidate.warnings.map((warning, idx) => (
                      <li
                        key={idx}
                        className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200 flex items-start gap-2.5"
                      >
                        <AlertTriangle
                          className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{warning}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Savollar va tanlangan javoblar ({selectedCandidate.testTitle})
                </h3>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {getQuestionsForResult(selectedCandidate).map((q, index) => {
                    const ch = selectedCandidate.answers[index] ?? '-';
                    const isAnswered = ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D';
                    const optionText = isAnswered
                      ? q.options[ch as AnswerLetter]
                      : 'Javob berilmagan';

                    return (
                      <div key={q.id} className="p-4 space-y-1.5">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {index + 1}. {q.group}
                        </p>
                        <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                          {q.text}
                        </p>
                        <div className="pt-1 flex items-start gap-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-xs font-bold shrink-0 ${
                              isAnswered
                                ? 'bg-[#0F5257] text-white'
                                : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {ch}
                          </span>
                          <span
                            className={`text-sm sm:text-base ${
                              isAnswered
                                ? 'text-slate-800 dark:text-slate-200 font-medium'
                                : 'text-slate-400 italic'
                            }`}
                          >
                            {optionText}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  downloadTestResultPdf({
                    name: selectedCandidate.name,
                    age: selectedCandidate.age,
                    telegram: selectedCandidate.telegram,
                    region: selectedCandidate.region,
                    district: selectedCandidate.district,
                    testTitle: selectedCandidate.testTitle,
                    status: selectedCandidate.status,
                    answers: selectedCandidate.answers,
                    questions: getQuestionsForResult(selectedCandidate),
                    warnings: selectedCandidate.warnings,
                    startedAtMs: selectedCandidate.startedAt?.toMillis(),
                    finishedAtMs: selectedCandidate.finishedAt?.toMillis(),
                    footerText: settings.footerText,
                  })
                }
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] font-semibold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>PDF yuklab olish</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rebind Device Confirmation Modal */}
      {rebindTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3 text-slate-900 dark:text-slate-100">
              <RefreshCw className="w-6 h-6 text-[#0F5257] dark:text-[#5EC2C7] shrink-0" />
              <h2 className="text-xl font-bold">Qurilmani qayta bog&apos;lash</h2>
            </div>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>{rebindTarget.name}</strong> ({rebindTarget.telegram}) akkauntining joriy
              qurilma bog&apos;lanishini uzishni tasdiqlaysizmi? Shundan so&apos;ng foydalanuvchi
              yangi qurilmadan aynan shu username bilan ro&apos;yxatdan o&apos;tib kira oladi.
            </p>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                disabled={isRebinding}
                onClick={() => setRebindTarget(null)}
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={isRebinding}
                onClick={() => void handleConfirmRebind()}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {isRebinding && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Tasdiqlash</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
