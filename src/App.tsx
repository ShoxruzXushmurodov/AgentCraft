import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { CheckCircle2, Clock } from 'lucide-react';
import {
  ANONYMOUS_AUTH_DISABLED_ERROR,
  ensureAnonymousAuth,
  fetchMyMockResults,
  fetchMyTestResults,
  fetchUserAccountByUid,
  isAdminFirebaseUser,
  registerOrBindUserAccount,
  type UserAccount,
} from './accountFirebase';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MockBrowseSection } from './components/MockBrowseSection';
import { MockRegistrationForm } from './components/MockRegistrationForm';
import { MockRulesModal } from './components/MockRulesModal';
import { MockSolveScreen } from './components/MockSolveScreen';
import { MockWaitingRoom } from './components/MockWaitingRoom';
import { MyResultsSection } from './components/MyResultsSection';
import { ProfileModal } from './components/ProfileModal';
import { RaschResultCard } from './components/RaschResultCard';
import {
  ContactSection,
  CoursesSection,
  EventsSection,
  HomeSection,
  SiteFooter,
  SiteHeader,
  TestsSection,
  UsersSection,
  type PublicTab,
} from './components/PublicSections';
import { RegistrationForm } from './components/RegistrationForm';
import { RulesModal } from './components/RulesModal';
import { StatusScreen } from './components/StatusScreen';
import { TestScreen } from './components/TestScreen';
import {
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TEST_DEFINITION,
  type CourseItem,
  type SiteEventItem,
  type SiteSettingsData,
  type TestDefinition,
} from './data/questions';
import {
  auth,
  db,
  fetchPublicCourses,
  fetchPublicEvents,
  fetchPublicTests,
  fetchServerClockMs,
  fetchSiteSettings,
  getResultDocId,
  type CandidateRegistration,
  type ResultDocument,
} from './firebase';
import {
  fetchMockSubjects,
  fetchPublicMocks,
  getMockResultDocId,
  requestServerMockScore,
  type ServerMockScoreResponse,
} from './mockFirebase';
import {
  DEFAULT_MOCK_SUBJECT,
  type MockAnswerValue,
  type MockResultDoc,
  type MockSubject,
  type MockTest,
} from './types/mock';
import { formatTashkentTime, getMockScheduleInfo } from './utils/mockSchedule';
import { getMockDraft, getMockSubmissionLock, setMockSubmissionLock } from './utils/mockStorage';
import {
  getAllTestLocks,
  getStoredTheme,
  getTestLock,
  saveTheme,
  type StoredTestLock,
  type ThemeMode,
} from './utils/storage';

type AppMode =
  | 'public'
  | 'register'
  | 'rules'
  | 'testing'
  | 'locked'
  | 'admin'
  | 'mock_register'
  | 'mock_rules'
  | 'mock_waiting'
  | 'mock_solving'
  | 'mock_complete';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [mode, setMode] = useState<AppMode>('public');
  const [activeTab, setActiveTab] = useState<PublicTab>('home');

  const [settings, setSettings] = useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);
  const [customTests, setCustomTests] = useState<TestDefinition[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [events, setEvents] = useState<SiteEventItem[]>([]);
  const [mockSubjects, setMockSubjects] = useState<MockSubject[]>([DEFAULT_MOCK_SUBJECT]);
  const [publicMocks, setPublicMocks] = useState<MockTest[]>([]);

  const [account, setAccount] = useState<UserAccount | null>(null);
  const [myTestResults, setMyTestResults] = useState<ResultDocument[]>([]);
  const [myMockResults, setMyMockResults] = useState<MockResultDoc[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);

  // Existing AgentCraft Test State
  const [selectedTest, setSelectedTest] = useState<TestDefinition>(DEFAULT_TEST_DEFINITION);
  const [lockedState, setLockedState] = useState<StoredTestLock | null>(null);
  const [localSubmissions, setLocalSubmissions] = useState<StoredTestLock[]>(() =>
    getAllTestLocks()
  );

  const [candidate, setCandidate] = useState<CandidateRegistration | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [isStartingTest, setIsStartingTest] = useState(false);
  const [testPerfStart, setTestPerfStart] = useState<number>(0);
  const [testStartedAtMs, setTestStartedAtMs] = useState<number>(Date.now());

  // Mock Exam Flow State
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedMock, setSelectedMock] = useState<MockTest | null>(null);
  const [mockCandidate, setMockCandidate] = useState<CandidateRegistration | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [isRegisteringMock, setIsRegisteringMock] = useState(false);
  const [isStartingMock, setIsStartingMock] = useState(false);
  const [mockRemainingSeconds, setMockRemainingSeconds] = useState<number>(3600);
  const [mockInitialAnswers, setMockInitialAnswers] = useState<Record<string, MockAnswerValue>>({});
  const [mockInitialWarnings, setMockInitialWarnings] = useState<string[]>([]);
  const [mockInitialExitCount, setMockInitialExitCount] = useState<number>(0);
  const [mockCompleteStatus, setMockCompleteStatus] = useState<'topshirildi' | 'vaqt tugadi'>(
    'topshirildi'
  );
  const [mockCompleteSummary, setMockCompleteSummary] = useState<ServerMockScoreResponse | null>(
    null
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshPublicData = useCallback(async () => {
    const [nextSettings, nextTests, nextCourses, nextEvents, nextSubjects, nextMocks] =
      await Promise.all([
        fetchSiteSettings(),
        fetchPublicTests(),
        fetchPublicCourses(),
        fetchPublicEvents(),
        fetchMockSubjects(),
        fetchPublicMocks(),
      ]);
    setSettings(nextSettings);
    setCustomTests(nextTests);
    setCourses(nextCourses);
    setEvents(nextEvents);
    setMockSubjects(nextSubjects);
    setPublicMocks(nextMocks);
  }, []);

  const refreshMyHistory = useCallback(async (uid?: string | null) => {
    if (!uid) {
      setMyTestResults([]);
      setMyMockResults([]);
      return;
    }
    const [testsRes, mocksRes] = await Promise.all([
      fetchMyTestResults(uid),
      fetchMyMockResults(uid),
    ]);
    setMyTestResults(testsRes);
    setMyMockResults(mocksRes);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user || isAdminFirebaseUser(user)) {
        setAccount(null);
        setMyTestResults([]);
        setMyMockResults([]);
        return;
      }

      void (async () => {
        const foundAccount = await fetchUserAccountByUid(user.uid);
        if (foundAccount) {
          setAccount(foundAccount);
          await refreshMyHistory(user.uid);
        } else {
          setAccount(null);
          setMyTestResults([]);
          setMyMockResults([]);
        }
      })();
    });
    return unsubscribe;
  }, [refreshMyHistory]);

  useEffect(() => {
    void refreshPublicData();
  }, [refreshPublicData]);

  const allTests = useMemo<TestDefinition[]>(
    () => [DEFAULT_TEST_DEFINITION, ...customTests],
    [customTests]
  );

  const goToHome = useCallback(() => {
    setMode('public');
    setActiveTab('home');
    setRegistrationError(null);
    setRulesError(null);
    setMockError(null);
  }, []);

  const handleSelectTab = useCallback(
    (tab: PublicTab) => {
      setMode('public');
      setActiveTab(tab);
      setLocalSubmissions(getAllTestLocks());
      if (tab === 'mock') {
        setSelectedSubjectId(null);
      }
      if (tab === 'my_results' && account?.uid) {
        void refreshMyHistory(account.uid);
      }
    },
    [account?.uid, refreshMyHistory]
  );

  // --- Existing AgentCraft Test Handlers ---
  const handleStartTestRequest = useCallback(
    (test: TestDefinition) => {
      const existingLock = getTestLock(test.id);
      if (existingLock) {
        setLockedState(existingLock);
        setMode('locked');
        return;
      }

      const accountSubmission = myTestResults.find(
        (r) => r.testId === test.id && r.status !== 'jarayonda'
      );
      if (accountSubmission) {
        setLockedState({
          status:
            accountSubmission.status === 'jarayonda' ? 'topshirildi' : accountSubmission.status,
          telegram: accountSubmission.telegram,
          name: accountSubmission.name,
          age: accountSubmission.age,
          region: accountSubmission.region,
          district: accountSubmission.district,
          testId: accountSubmission.testId,
          testTitle: accountSubmission.testTitle,
          answers: accountSubmission.answers,
          questions: test.questions,
          warnings: accountSubmission.warnings,
          startedAtMs: accountSubmission.startedAt?.toMillis(),
          finishedAtMs:
            accountSubmission.finishedAt?.toMillis() ??
            accountSubmission.startedAt?.toMillis() ??
            Date.now(),
        });
        setMode('locked');
        return;
      }

      setSelectedTest(test);
      setRegistrationError(null);
      setRulesError(null);

      if (account) {
        setCandidate({
          name: account.name,
          age: account.age,
          telegram: account.telegram,
          region: account.region,
          district: account.district,
        });
        setMode('rules');
        return;
      }

      setCandidate(null);
      setMode('register');
    },
    [account, myTestResults]
  );

  const handleRegistrationSubmit = async (data: CandidateRegistration) => {
    setIsRegistering(true);
    setRegistrationError(null);
    try {
      const acc = await registerOrBindUserAccount(data);
      setAccount(acc);
      await refreshMyHistory(acc.uid);
      setCandidate({
        name: acc.name,
        age: acc.age,
        telegram: acc.telegram,
        region: acc.region,
        district: acc.district,
      });
      setRulesError(null);
      setMode('rules');
    } catch (error) {
      setRegistrationError(
        error instanceof Error ? error.message : "Ro'yxatdan o'tishda xatolik yuz berdi."
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const handleAgreeAndStart = async () => {
    if (!candidate) return;
    setIsStartingTest(true);
    setRulesError(null);

    const docId = getResultDocId(candidate.telegram, selectedTest.id);
    const resultRef = doc(db, 'results', docId);
    const initialDashes = '-'.repeat(selectedTest.questions.length);

    try {
      const uid = await ensureAnonymousAuth();
      await setDoc(resultRef, {
        uid,
        name: candidate.name,
        age: candidate.age,
        telegram: candidate.telegram,
        region: candidate.region,
        district: candidate.district,
        testId: selectedTest.id,
        testTitle: selectedTest.title,
        answers: initialDashes,
        status: 'jarayonda',
        startedAt: serverTimestamp(),
        finishedAt: null,
        warnings: [],
      });

      const serverMs = await fetchServerClockMs();
      setTestStartedAtMs(serverMs);
      setTestPerfStart(performance.now());
      setMode('testing');
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      const msg = error instanceof Error ? error.message : '';
      if (
        code === 'permission-denied' ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('insufficient permissions')
      ) {
        setRulesError(
          "Ushbu Telegram username bilan bu test allaqachon boshlangan yoki topshirilgan. Har bir nomzod faqat bir marta topshira oladi."
        );
      } else {
        setRulesError(
          "Testni boshlashda tarmoq xatoligi yuz berdi. Internet aloqasini tekshirib, qayta urinib ko'ring."
        );
      }
    } finally {
      setIsStartingTest(false);
    }
  };

  const handleTestComplete = (completedLock: StoredTestLock) => {
    setLockedState(completedLock);
    setLocalSubmissions(getAllTestLocks());
    setCandidate(null);
    setMode('locked');
    void refreshMyHistory(account?.uid ?? auth.currentUser?.uid);
  };

  // --- Mock Flow Handlers ---
  const handleStartMockRequest = useCallback(
    (mock: MockTest) => {
      const existingLock = getMockSubmissionLock(mock.id);
      if (existingLock) {
        setSelectedMock(mock);
        setMockCompleteStatus(existingLock.status);
        setMockCompleteSummary(existingLock.serverSummary ?? null);
        setMode('mock_complete');
        const schedule = getMockScheduleInfo(mock, Date.now());
        if (
          schedule.areResultsReleased &&
          !existingLock.serverSummary?.available &&
          existingLock.submittedAnswers
        ) {
          void requestServerMockScore(mock.id, existingLock.submittedAnswers).then((score) => {
            if (score) {
              setMockCompleteSummary(score);
              if (score.available) {
                setMockSubmissionLock({
                  ...existingLock,
                  serverSummary: score,
                });
              }
            }
          });
        }
        return;
      }

      const accountSubmission = myMockResults.find(
        (r) => r.mockId === mock.id && r.status !== 'jarayonda'
      );
      if (accountSubmission) {
        setSelectedMock(mock);
        setMockCompleteStatus(
          accountSubmission.status === 'vaqt tugadi' ? 'vaqt tugadi' : 'topshirildi'
        );
        if (typeof accountSubmission.raschScore === 'number') {
          setMockCompleteSummary({
            available: true,
            raschEnabled: true,
            raschScore: accountSubmission.raschScore,
            grade: accountSubmission.grade,
            theta: accountSubmission.theta,
            thetaSe: accountSubmission.thetaSe,
            isProvisional: accountSubmission.isProvisional,
            rawScore: accountSubmission.rawScore,
            maxRawScore: accountSubmission.maxRawScore,
            correctCount: accountSubmission.correctCount,
            incorrectCount: accountSubmission.incorrectCount,
            totalQuestions: accountSubmission.totalGradedQuestions ?? mock.questions.length,
            needsManualReview: accountSubmission.needsManualReview,
          });
        } else {
          setMockCompleteSummary(null);
          const schedule = getMockScheduleInfo(mock, Date.now());
          if (schedule.areResultsReleased) {
            void requestServerMockScore(mock.id, accountSubmission.answers).then((score) => {
              if (score) setMockCompleteSummary(score);
            });
          }
        }
        setMode('mock_complete');
        return;
      }

      setSelectedMock(mock);
      setMockCompleteSummary(null);
      setMockError(null);

      if (account) {
        setMockCandidate({
          name: account.name,
          age: account.age,
          telegram: account.telegram,
          region: account.region,
          district: account.district,
        });
        setMode('mock_rules');
        return;
      }

      setMockCandidate(null);
      setMode('mock_register');
    },
    [account, myMockResults]
  );

  const handleMockRegistrationSubmit = async (data: CandidateRegistration) => {
    setIsRegisteringMock(true);
    setMockError(null);
    try {
      const acc = await registerOrBindUserAccount(data);
      setAccount(acc);
      await refreshMyHistory(acc.uid);
      setMockCandidate({
        name: acc.name,
        age: acc.age,
        telegram: acc.telegram,
        region: acc.region,
        district: acc.district,
      });
      setMode('mock_rules');
    } catch (error) {
      setMockError(
        error instanceof Error ? error.message : "Ro'yxatdan o'tishda xatolik yuz berdi."
      );
    } finally {
      setIsRegisteringMock(false);
    }
  };

  const beginMockSolving = useCallback(
    async (targetMock: MockTest, cand: CandidateRegistration, serverNowMs: number | null) => {
      setIsStartingMock(true);
      setMockError(null);

      let remainingSec = targetMock.durationMinutes * 60;
      if (targetMock.mode === 'jonli') {
        const nowMs = serverNowMs ?? (await fetchServerClockMs());
        const schedule = getMockScheduleInfo(targetMock, nowMs);

        if (schedule.isClosedForAll || targetMock.status === 'closed') {
          setMockError("Ushbu jonli mock yopilgan.");
          setMode('mock_rules');
          setIsStartingMock(false);
          return;
        }
        if (!schedule.canNewCandidateEnter) {
          setMockError(
            `Kirish vaqti tugagan (${formatTashkentTime(targetMock.startsAtMs)}–${formatTashkentTime(targetMock.entryEndsAtMs)} Toshkent vaqti).`
          );
          setMode('mock_rules');
          setIsStartingMock(false);
          return;
        }

        if (targetMock.closesAtMs) {
          remainingSec = Math.max(
            0,
            Math.min(
              targetMock.durationMinutes * 60,
              Math.floor((targetMock.closesAtMs - nowMs) / 1000)
            )
          );
        } else {
          const startAnchorMs = targetMock.liveStartedAtMs ?? targetMock.startsAtMs ?? nowMs;
          const endMs = startAnchorMs + targetMock.durationMinutes * 60_000;
          remainingSec = Math.max(0, Math.floor((endMs - nowMs) / 1000));
        }

        if (remainingSec <= 0) {
          setMockError("Ushbu jonli mockning vaqti tugagan.");
          setMode('mock_rules');
          setIsStartingMock(false);
          return;
        }
      }

      const docId = getMockResultDocId(targetMock.id, cand.telegram);
      console.log(`[Mock Save] Boshlash tekshiruvi: mockResults/${docId}`, {
        mockId: targetMock.id,
        telegram: cand.telegram,
      });

      try {
        const uid = await ensureAnonymousAuth();
        console.log(`[Mock Save] Anonim UID tasdiqlandi: ${uid}`);

        const docRef = doc(db, 'mockResults', docId);
        const existingSnap = await getDoc(docRef);

        if (existingSnap.exists()) {
          const existingData = existingSnap.data() as Record<string, unknown>;
          const existingStatus = typeof existingData.status === 'string' ? existingData.status : '';
          const existingUid = typeof existingData.uid === 'string' ? existingData.uid : '';

          if (existingStatus === 'jarayonda' && existingUid === uid) {
            const startedTs = existingData.startedAt as Timestamp | undefined;
            const startedMs = startedTs?.toMillis?.() ?? Date.now();
            const nowMs = serverNowMs ?? (await fetchServerClockMs());
            let resumedRemaining = Math.max(
              0,
              targetMock.durationMinutes * 60 - Math.floor((nowMs - startedMs) / 1000)
            );
            if (targetMock.mode === 'jonli' && targetMock.closesAtMs) {
              resumedRemaining = Math.min(
                resumedRemaining,
                Math.max(0, Math.floor((targetMock.closesAtMs - nowMs) / 1000))
              );
            }
            if (resumedRemaining <= 0) {
              setMockError("Ushbu mock uchun ajratilgan vaqt allaqachon tugagan.");
              setMode('mock_rules');
              setIsStartingMock(false);
              return;
            }

            const remoteAnswers =
              existingData.answers && typeof existingData.answers === 'object'
                ? (existingData.answers as Record<string, MockAnswerValue>)
                : {};
            const localDraft = getMockDraft(targetMock.id, cand.telegram);
            const mergedAnswers = {
              ...remoteAnswers,
              ...(localDraft?.answers ?? {}),
            };
            const existingWarnings = Array.isArray(existingData.warnings)
              ? existingData.warnings.filter((w): w is string => typeof w === 'string')
              : [];

            console.log(`[Mock Save] Faol 'jarayonda' sessiya tiklandi: mockResults/${docId}`, {
              resumedRemaining,
              answerCount: Object.keys(mergedAnswers).length,
            });

            setMockInitialAnswers(mergedAnswers);
            setMockInitialWarnings(existingWarnings);
            setMockInitialExitCount(localDraft?.exitCount ?? 0);
            setSelectedMock(targetMock);
            setMockRemainingSeconds(resumedRemaining);
            setMode('mock_solving');
            return;
          }

          console.warn(`[Mock Save] Hujjat allaqachon mavjud: status=${existingStatus}`);
          setMockError(
            existingStatus === 'jarayonda'
              ? "Ushbu Telegram username bilan bu mock boshqa qurilmadan boshlangan. Har bir ishtirokchi faqat bir marta qatnasha oladi."
              : "Ushbu Telegram username bilan bu mock allaqachon topshirilgan. Har bir ishtirokchi faqat bir marta qatnasha oladi."
          );
          setMode('mock_rules');
          return;
        }

        const payload = {
          uid,
          mockId: targetMock.id,
          mockTitle: targetMock.title,
          name: cand.name,
          age: Math.round(Number(cand.age) || 18),
          telegram: cand.telegram,
          region: cand.region,
          district: cand.district,
          answers: {},
          status: 'jarayonda',
          startedAt: serverTimestamp(),
          finishedAt: null,
          warnings: [],
        };

        let created = false;
        let lastWriteErr: unknown = null;
        for (let attempt = 1; attempt <= 2 && !created; attempt++) {
          try {
            console.log(`[Mock Save] Yaratish urinishi #${attempt}: mockResults/${docId}`);
            await setDoc(docRef, payload);
            created = true;
            console.log(`[Mock Save] Hujjat muvaffaqiyatli yaratildi: mockResults/${docId}`);
          } catch (err) {
            lastWriteErr = err;
            const errCode = (err as { code?: string })?.code ?? '';
            if (errCode === 'permission-denied') break;
            if (attempt < 2) {
              await new Promise((res) => setTimeout(res, 600));
            }
          }
        }
        if (!created) throw lastWriteErr;

        setMockInitialAnswers({});
        setMockInitialWarnings([]);
        setMockInitialExitCount(0);
        setSelectedMock(targetMock);
        setMockRemainingSeconds(remainingSec);
        setMode('mock_solving');
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        const msg = error instanceof Error ? error.message : String(error);
        console.error(`[Mock Save] Boshlash xatosi (mockResults/${docId}):`, code, msg, error);

        if (msg === ANONYMOUS_AUTH_DISABLED_ERROR) {
          setMockError(ANONYMOUS_AUTH_DISABLED_ERROR);
        } else if (
          code === 'permission-denied' ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('insufficient permissions')
        ) {
          setMockError(
            "Saqlashga ruxsat berilmadi (permission-denied). Ushbu Telegram username bilan mock allaqachon boshlangan yoki ma'lumotlar qoidalarga mos emas."
          );
        } else {
          setMockError(
            `Mockni boshlashda saqlash xatoligi yuz berdi (${code || 'tarmoq xatosi'}): ${msg}. Internet aloqasini tekshirib, qayta urinib ko'ring.`
          );
        }
        setMode('mock_rules');
      } finally {
        setIsStartingMock(false);
      }
    },
    []
  );

  const handleMockAgreeAndStart = async () => {
    if (!selectedMock || !mockCandidate) return;
    setIsStartingMock(true);
    setMockError(null);

    if (selectedMock.mode === 'jonli') {
      const serverNowMs = await fetchServerClockMs();
      const schedule = getMockScheduleInfo(selectedMock, serverNowMs);

      if (schedule.isClosedForAll || selectedMock.status === 'closed') {
        setMockError("Ushbu jonli mock yopilgan.");
        setIsStartingMock(false);
        return;
      }
      if (!schedule.canNewCandidateEnter) {
        setMockError(
          `Kirish vaqti tugagan (${formatTashkentTime(selectedMock.startsAtMs)}–${formatTashkentTime(selectedMock.entryEndsAtMs)} Toshkent vaqti).`
        );
        setIsStartingMock(false);
        return;
      }

      if (schedule.phase === 'before_entry') {
        setIsStartingMock(false);
        setMode('mock_waiting');
        return;
      }
      await beginMockSolving(selectedMock, mockCandidate, serverNowMs);
      return;
    }

    await beginMockSolving(selectedMock, mockCandidate, null);
  };

  const handleOpenAdmin = () => {
    setMode('admin');
  };

  if (mode === 'admin') {
    return (
      <ErrorBoundary>
        <AdminPanel
          settings={settings}
          tests={allTests}
          mockSubjects={mockSubjects}
          courses={courses}
          events={events}
          theme={theme}
          onToggleTheme={toggleTheme}
          onRefreshPublicData={refreshPublicData}
          onBackToHome={goToHome}
        />
      </ErrorBoundary>
    );
  }

  if (mode === 'testing' && candidate) {
    return (
      <ErrorBoundary>
        <TestScreen
          candidate={candidate}
          test={selectedTest}
          perfStart={testPerfStart}
          startedAtMs={testStartedAtMs}
          onComplete={handleTestComplete}
        />
      </ErrorBoundary>
    );
  }

  if (mode === 'mock_solving' && selectedMock && mockCandidate) {
    return (
      <ErrorBoundary>
        <MockSolveScreen
          mock={selectedMock}
          candidate={mockCandidate}
          initialRemainingSeconds={mockRemainingSeconds}
          initialAnswers={mockInitialAnswers}
          initialWarnings={mockInitialWarnings}
          initialExitCount={mockInitialExitCount}
          onComplete={(status, serverSummary) => {
            setMockCompleteStatus(status);
            setMockCompleteSummary(serverSummary ?? null);
            setMockInitialAnswers({});
            setMockInitialWarnings([]);
            setMockInitialExitCount(0);
            setMockCandidate(null);
            setMode('mock_complete');
            void refreshMyHistory(account?.uid ?? auth.currentUser?.uid);
          }}
        />
      </ErrorBoundary>
    );
  }

  const headerActiveTab: PublicTab =
    mode === 'register' || mode === 'rules' || mode === 'locked'
      ? 'tests'
      : mode === 'mock_register' ||
          mode === 'mock_rules' ||
          mode === 'mock_waiting' ||
          mode === 'mock_complete'
        ? 'mock'
        : activeTab;

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] text-slate-900 dark:text-slate-100 flex flex-col">
        <SiteHeader
          activeTab={headerActiveTab}
          settings={settings}
          eventsCount={events.length}
          theme={theme}
          account={account}
          onToggleTheme={toggleTheme}
          onSelectTab={handleSelectTab}
          onOpenProfile={() => setProfileOpen(true)}
        />

        <main className="flex-1">
          {mode === 'locked' && lockedState && (
            <StatusScreen
              lockData={lockedState}
              footerText={settings.footerText}
              onBackToHome={goToHome}
              onGoToTests={() => handleSelectTab('tests')}
            />
          )}

          {(mode === 'register' || mode === 'rules') && (
            <>
              {mode === 'register' && (
                <RegistrationForm
                  selectedTest={selectedTest}
                  initialData={candidate}
                  submitError={registrationError}
                  isSubmitting={isRegistering}
                  onSubmit={handleRegistrationSubmit}
                  onBackToHome={goToHome}
                />
              )}
              {mode === 'rules' && candidate && (
                <RulesModal
                  candidateName={candidate.name}
                  durationMinutes={selectedTest.durationMinutes}
                  isStarting={isStartingTest}
                  errorMessage={rulesError}
                  onAgreeAndStart={() => void handleAgreeAndStart()}
                  onCancel={() => {
                    setRulesError(null);
                    if (account) {
                      setMode('public');
                      setActiveTab('tests');
                    } else {
                      setMode('register');
                    }
                  }}
                />
              )}
            </>
          )}

          {(mode === 'mock_register' || mode === 'mock_rules') && selectedMock && (
            <>
              {mode === 'mock_register' && (
                <MockRegistrationForm
                  mock={selectedMock}
                  submitError={mockError}
                  isSubmitting={isRegisteringMock}
                  onSubmit={handleMockRegistrationSubmit}
                  onBack={() => {
                    setMode('public');
                    setActiveTab('mock');
                  }}
                />
              )}
              {mode === 'mock_rules' && mockCandidate && (
                <MockRulesModal
                  candidateName={mockCandidate.name}
                  mockTitle={selectedMock.title}
                  durationMinutes={selectedMock.durationMinutes}
                  isStarting={isStartingMock}
                  errorMessage={mockError}
                  onAgreeAndStart={() => void handleMockAgreeAndStart()}
                  onCancel={() => {
                    setMockError(null);
                    if (account) {
                      setMode('public');
                      setActiveTab('mock');
                    } else {
                      setMode('mock_register');
                    }
                  }}
                />
              )}
            </>
          )}

          {mode === 'mock_waiting' && selectedMock && mockCandidate && (
            <MockWaitingRoom
              mock={selectedMock}
              candidateName={mockCandidate.name}
              onLiveStarted={(updatedMock, serverNowMs) => {
                void beginMockSolving(updatedMock, mockCandidate, serverNowMs);
              }}
              onMockClosed={() => {
                setMockError("Ushbu jonli mock admin tomonidan yopildi.");
                setMode('public');
                setActiveTab('mock');
                void refreshPublicData();
              }}
              onLeave={() => {
                setMode('public');
                setActiveTab('mock');
              }}
            />
          )}

          {mode === 'mock_complete' && (
            <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-5">
                {mockCompleteStatus === 'vaqt tugadi' ? (
                  <Clock
                    className="w-12 h-12 text-amber-600 dark:text-amber-400 mx-auto"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="w-12 h-12 text-[#0F5257] dark:text-[#5EC2C7] mx-auto"
                    aria-hidden="true"
                  />
                )}

                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
                    {selectedMock?.title ?? 'Mock imtihon'}
                  </p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {mockCompleteStatus === 'vaqt tugadi'
                      ? 'Vaqt tugadi — javoblaringiz saqlandi'
                      : 'Mock muvaffaqiyatli topshirildi!'}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mockCompleteSummary?.available
                      ? "Rasch 1PL natijangiz serverda hisoblandi. Umumiy reyting va kalibratsiya ko'rsatkichlari \"Natijani ko'rish (Rasch)\" bo'limida ham ko'rinadi."
                      : mockCompleteSummary?.message
                        ? mockCompleteSummary.message
                        : selectedMock?.resultsReleaseAtMs &&
                            Date.now() < selectedMock.resultsReleaseAtMs
                          ? `Barcha javoblaringiz saqlandi. Barcha ishtirokchilarning javoblari va Rasch 1PL natijalari Toshkent vaqti bilan soat ${formatTashkentTime(selectedMock.resultsReleaseAtMs)} dan keyin e'lon qilinadi.`
                          : "Barcha javoblaringiz tizimga yozildi. Natijalar admin tomonidan tekshirilib e'lon qilingach, Mocklar bo'limida \"Natijani ko'rish\" tugmasi orqali balingiz, darajangiz va o'rningizni ko'rishingiz mumkin."}
                  </p>
                </div>

                {mockCompleteSummary?.available && (
                  <RaschResultCard
                    title={selectedMock?.title ?? 'Mock imtihon'}
                    raschEnabled={mockCompleteSummary.raschEnabled}
                    raschScore={mockCompleteSummary.raschScore}
                    grade={mockCompleteSummary.grade}
                    theta={mockCompleteSummary.theta}
                    thetaSe={mockCompleteSummary.thetaSe}
                    isProvisional={mockCompleteSummary.isProvisional}
                    rawScore={mockCompleteSummary.rawScore}
                    maxRawScore={mockCompleteSummary.maxRawScore}
                    correctCount={mockCompleteSummary.correctCount}
                    incorrectCount={mockCompleteSummary.incorrectCount}
                    totalQuestions={
                      mockCompleteSummary.totalQuestions ?? selectedMock?.questions.length ?? 0
                    }
                    itemAnalysis={mockCompleteSummary.itemAnalysis}
                    needsManualReview={mockCompleteSummary.needsManualReview}
                  />
                )}

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('public');
                      setActiveTab('mock');
                    }}
                    className="flex-1 min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold cursor-pointer"
                  >
                    Mocklar ro&apos;yxatiga qaytish
                  </button>
                  <button
                    type="button"
                    onClick={goToHome}
                    className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold cursor-pointer"
                  >
                    Bosh sahifaga qaytish
                  </button>
                </div>
              </div>
            </div>
          )}

          {mode === 'public' && activeTab === 'home' && (
            <HomeSection
              settings={settings}
              tests={allTests}
              mocksCount={publicMocks.length}
              courses={courses}
              events={events}
              account={account}
              onStartTest={handleStartTestRequest}
              onSelectTab={handleSelectTab}
              onOpenProfile={() => setProfileOpen(true)}
            />
          )}

          {mode === 'public' && activeTab === 'tests' && (
            <TestsSection
              tests={allTests}
              myTestResults={myTestResults}
              onStartTest={handleStartTestRequest}
              onViewLockedResult={(lock) => {
                setLockedState(lock);
                setMode('locked');
              }}
              onBackToHome={goToHome}
            />
          )}

          {mode === 'public' && activeTab === 'mock' && (
            <MockBrowseSection
              subjects={mockSubjects}
              mocks={publicMocks}
              selectedSubjectId={selectedSubjectId}
              account={account}
              myMockResults={myMockResults}
              onSelectSubject={setSelectedSubjectId}
              onStartMock={handleStartMockRequest}
              onBackToHome={goToHome}
            />
          )}

          {mode === 'public' && activeTab === 'courses' && (
            <CoursesSection courses={courses} onBackToHome={goToHome} />
          )}

          {mode === 'public' && activeTab === 'events' && (
            <EventsSection events={events} onBackToHome={goToHome} />
          )}

          {mode === 'public' && activeTab === 'my_results' && (
            <MyResultsSection
              account={account}
              myTestResults={myTestResults}
              myMockResults={myMockResults}
              localSubmissions={localSubmissions}
              allTests={allTests}
              publicMocks={publicMocks}
              footerText={settings.footerText}
              onOpenProfile={() => setProfileOpen(true)}
              onGoToTests={() => handleSelectTab('tests')}
              onGoToMocks={() => handleSelectTab('mock')}
              onBackToHome={goToHome}
            />
          )}

          {mode === 'public' && activeTab === 'users' && (
            <UsersSection
              localSubmissions={localSubmissions}
              footerText={settings.footerText}
              onBackToHome={goToHome}
              onOpenAdmin={handleOpenAdmin}
            />
          )}

          {mode === 'public' && activeTab === 'contact' && (
            <ContactSection settings={settings} onBackToHome={goToHome} />
          )}
        </main>

        <SiteFooter
          settings={settings}
          onOpenAdmin={handleOpenAdmin}
          onSelectTab={handleSelectTab}
        />

        {profileOpen && account && (
          <ProfileModal
            account={account}
            onUpdated={(nextAccount) => setAccount(nextAccount)}
            onSignedOut={() => {
              setProfileOpen(false);
              setAccount(null);
              setMyTestResults([]);
              setMyMockResults([]);
              setLocalSubmissions(getAllTestLocks());
              setCandidate(null);
              setMockCandidate(null);
              setMode('public');
              setActiveTab('home');
            }}
            onOpenMyResults={() => handleSelectTab('my_results')}
            onClose={() => setProfileOpen(false)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
