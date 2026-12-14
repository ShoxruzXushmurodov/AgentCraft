import { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RegistrationForm } from './components/RegistrationForm';
import { RulesModal } from './components/RulesModal';
import { StatusScreen } from './components/StatusScreen';
import { TestScreen } from './components/TestScreen';
import type { TestStatus } from './data/questions';
import {
  db,
  fetchServerClockMs,
  getResultDocId,
  type CandidateRegistration,
} from './firebase';
import { getTestLock, type StoredTestLock } from './utils/storage';

type AppView = 'registration' | 'rules' | 'testing' | 'locked' | 'admin';

export default function App() {
  const [lockedState, setLockedState] = useState<StoredTestLock | null>(() => getTestLock());
  const [view, setView] = useState<AppView>(() => (getTestLock() ? 'locked' : 'registration'));

  const [candidate, setCandidate] = useState<CandidateRegistration | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [isStartingTest, setIsStartingTest] = useState(false);
  const [testPerfStart, setTestPerfStart] = useState<number>(0);

  const handleRegistrationSubmit = (data: CandidateRegistration) => {
    setCandidate(data);
    setRegistrationError(null);
    setRulesError(null);
    setView('rules');
  };

  const handleAgreeAndStart = async () => {
    if (!candidate) return;
    setIsStartingTest(true);
    setRulesError(null);

    const docId = getResultDocId(candidate.telegram);
    const resultRef = doc(db, 'results', docId);

    try {
      await setDoc(resultRef, {
        name: candidate.name,
        age: candidate.age,
        telegram: candidate.telegram,
        region: candidate.region,
        district: candidate.district,
        answers: '--------------------',
        status: 'jarayonda',
        startedAt: serverTimestamp(),
        finishedAt: null,
        warnings: [],
      });

      // Anchor monotonic countdown to Firestore serverTimestamp
      await fetchServerClockMs();
      setTestPerfStart(performance.now());
      setView('testing');
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      const msg = error instanceof Error ? error.message : '';
      if (code === 'permission-denied' || msg.includes('PERMISSION_DENIED') || msg.includes('insufficient permissions')) {
        setRulesError(
          "Ushbu Telegram username bilan test allaqachon boshlangan yoki topshirilgan. Har bir nomzod faqat bir marta topshira oladi."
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

  const handleTestComplete = (finalStatus: Exclude<TestStatus, 'jarayonda'>) => {
    const updatedLock: StoredTestLock = {
      status: finalStatus,
      telegram: candidate?.telegram ?? '',
      name: candidate?.name ?? '',
      finishedAtMs: Date.now(),
    };
    setLockedState(updatedLock);
    setCandidate(null);
    setView('locked');
  };

  const handleOpenAdmin = () => {
    setView('admin');
  };

  const handleBackFromAdmin = () => {
    const currentLock = getTestLock();
    setLockedState(currentLock);
    setView(currentLock ? 'locked' : 'registration');
  };

  return (
    <ErrorBoundary>
      {view === 'admin' && <AdminPanel onBackToHome={handleBackFromAdmin} />}

      {view === 'locked' && lockedState && (
        <StatusScreen
          status={lockedState.status}
          candidateName={lockedState.name}
          telegram={lockedState.telegram}
          onOpenAdmin={handleOpenAdmin}
        />
      )}

      {view === 'testing' && candidate && (
        <TestScreen
          candidate={candidate}
          perfStart={testPerfStart}
          onComplete={handleTestComplete}
        />
      )}

      {(view === 'registration' || view === 'rules') && (
        <>
          <RegistrationForm
            initialData={candidate}
            submitError={registrationError}
            onSubmit={handleRegistrationSubmit}
            onOpenAdmin={handleOpenAdmin}
          />
          {view === 'rules' && candidate && (
            <RulesModal
              candidateName={candidate.name}
              isStarting={isStartingTest}
              errorMessage={rulesError}
              onAgreeAndStart={() => void handleAgreeAndStart()}
              onCancel={() => {
                setRulesError(null);
                setView('registration');
              }}
            />
          )}
        </>
      )}
    </ErrorBoundary>
  );
}
