import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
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
  db,
  fetchPublicCourses,
  fetchPublicEvents,
  fetchPublicTests,
  fetchServerClockMs,
  fetchSiteSettings,
  getResultDocId,
  type CandidateRegistration,
} from './firebase';
import {
  getAllTestLocks,
  getStoredTheme,
  getTestLock,
  saveTheme,
  type StoredTestLock,
  type ThemeMode,
} from './utils/storage';

type AppMode = 'public' | 'register' | 'rules' | 'testing' | 'locked' | 'admin';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());
  const [mode, setMode] = useState<AppMode>('public');
  const [activeTab, setActiveTab] = useState<PublicTab>('home');

  const [settings, setSettings] = useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);
  const [customTests, setCustomTests] = useState<TestDefinition[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [events, setEvents] = useState<SiteEventItem[]>([]);

  const [selectedTest, setSelectedTest] = useState<TestDefinition>(DEFAULT_TEST_DEFINITION);
  const [lockedState, setLockedState] = useState<StoredTestLock | null>(null);
  const [localSubmissions, setLocalSubmissions] = useState<StoredTestLock[]>(() =>
    getAllTestLocks()
  );

  const [candidate, setCandidate] = useState<CandidateRegistration | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [isStartingTest, setIsStartingTest] = useState(false);
  const [testPerfStart, setTestPerfStart] = useState<number>(0);
  const [testStartedAtMs, setTestStartedAtMs] = useState<number>(Date.now());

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
    const [nextSettings, nextTests, nextCourses, nextEvents] = await Promise.all([
      fetchSiteSettings(),
      fetchPublicTests(),
      fetchPublicCourses(),
      fetchPublicEvents(),
    ]);
    setSettings(nextSettings);
    setCustomTests(nextTests);
    setCourses(nextCourses);
    setEvents(nextEvents);
  }, []);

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
    setRulesError(null);
  }, []);

  const handleSelectTab = useCallback((tab: PublicTab) => {
    setMode('public');
    setActiveTab(tab);
    setLocalSubmissions(getAllTestLocks());
  }, []);

  const handleStartTestRequest = useCallback((test: TestDefinition) => {
    const existingLock = getTestLock(test.id);
    if (existingLock) {
      setLockedState(existingLock);
      setMode('locked');
      return;
    }
    setSelectedTest(test);
    setCandidate(null);
    setRulesError(null);
    setMode('register');
  }, []);

  const handleRegistrationSubmit = (data: CandidateRegistration) => {
    setCandidate(data);
    setRulesError(null);
    setMode('rules');
  };

  const handleAgreeAndStart = async () => {
    if (!candidate) return;
    setIsStartingTest(true);
    setRulesError(null);

    const docId = getResultDocId(candidate.telegram, selectedTest.id);
    const resultRef = doc(db, 'results', docId);
    const initialDashes = '-'.repeat(selectedTest.questions.length);

    try {
      await setDoc(resultRef, {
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

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] text-slate-900 dark:text-slate-100 flex flex-col">
        <SiteHeader
          activeTab={mode === 'register' || mode === 'rules' || mode === 'locked' ? 'tests' : activeTab}
          settings={settings}
          eventsCount={events.length}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSelectTab={handleSelectTab}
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
              <RegistrationForm
                selectedTest={selectedTest}
                initialData={candidate}
                onSubmit={handleRegistrationSubmit}
                onBackToHome={goToHome}
              />
              {mode === 'rules' && candidate && (
                <RulesModal
                  candidateName={candidate.name}
                  durationMinutes={selectedTest.durationMinutes}
                  isStarting={isStartingTest}
                  errorMessage={rulesError}
                  onAgreeAndStart={() => void handleAgreeAndStart()}
                  onCancel={() => {
                    setRulesError(null);
                    setMode('register');
                  }}
                />
              )}
            </>
          )}

          {mode === 'public' && activeTab === 'home' && (
            <HomeSection
              settings={settings}
              tests={allTests}
              courses={courses}
              events={events}
              onStartTest={handleStartTestRequest}
              onSelectTab={handleSelectTab}
            />
          )}

          {mode === 'public' && activeTab === 'tests' && (
            <TestsSection
              tests={allTests}
              onStartTest={handleStartTestRequest}
              onViewLockedResult={(lock) => {
                setLockedState(lock);
                setMode('locked');
              }}
              onBackToHome={goToHome}
            />
          )}

          {mode === 'public' && activeTab === 'courses' && (
            <CoursesSection courses={courses} onBackToHome={goToHome} />
          )}

          {mode === 'public' && activeTab === 'events' && (
            <EventsSection events={events} onBackToHome={goToHome} />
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
      </div>
    </ErrorBoundary>
  );
}
