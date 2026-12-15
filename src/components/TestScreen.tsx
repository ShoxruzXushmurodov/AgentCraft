import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { AlertTriangle, ArrowLeft, Check, Clock, ShieldAlert } from 'lucide-react';
import {
  CRITICAL_TIME_SECONDS,
  type AnswerLetter,
  type AnswerSlot,
  type TestDefinition,
  type TestStatus,
} from '../data/questions';
import {
  db,
  getResultDocId,
  handleFirestoreError,
  OperationType,
  sendKeepaliveStatusCommit,
  type CandidateRegistration,
} from '../firebase';
import { setTestLock, type StoredTestLock } from '../utils/storage';

interface TestScreenProps {
  candidate: CandidateRegistration;
  test: TestDefinition;
  perfStart: number;
  startedAtMs: number;
  onComplete: (completedLock: StoredTestLock) => void;
}

const OPTION_LETTERS: AnswerLetter[] = ['A', 'B', 'C', 'D'];

function formatRemainingTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatClockLabel(): string {
  const now = new Date();
  return now.toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export const TestScreen: React.FC<TestScreenProps> = ({
  candidate,
  test,
  perfStart,
  startedAtMs,
  onComplete,
}) => {
  const totalDurationSeconds = Math.max(60, test.durationMinutes * 60);
  const questions = test.questions;
  const docId = getResultDocId(candidate.telegram, test.id);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerSlot[]>(() => Array(questions.length).fill('-'));
  const [remainingSeconds, setRemainingSeconds] = useState(totalDurationSeconds);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const answersRef = useRef<AnswerSlot[]>(answers);
  const warningsRef = useRef<string[]>([]);
  const terminatedRef = useRef(false);
  const lastPrintWarnRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);

  const getAnswersString = useCallback((slots: AnswerSlot[]): string => slots.join(''), []);

  const persistProgress = useCallback(
    async (nextAnswers: AnswerSlot[], nextWarnings: string[]) => {
      if (terminatedRef.current) return;
      try {
        await updateDoc(doc(db, 'results', docId), {
          answers: getAnswersString(nextAnswers),
          warnings: nextWarnings.slice(0, 50),
        });
      } catch (error) {
        if (!terminatedRef.current) {
          console.error('Progress save error:', error);
        }
      }
    },
    [docId, getAnswersString]
  );

  const finalizeTest = useCallback(
    async (status: Exclude<TestStatus, 'jarayonda'>, useKeepaliveOnly = false) => {
      if (terminatedRef.current) return;
      terminatedRef.current = true;

      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }

      const finalAnswers = getAnswersString(answersRef.current);
      const finalWarnings = warningsRef.current.slice(0, 50);

      const lockPayload: StoredTestLock = {
        status,
        telegram: candidate.telegram,
        name: candidate.name,
        age: candidate.age,
        region: candidate.region,
        district: candidate.district,
        testId: test.id,
        testTitle: test.title,
        answers: finalAnswers,
        questions,
        warnings: finalWarnings,
        startedAtMs,
        finishedAtMs: Date.now(),
      };

      setTestLock(lockPayload);

      if (useKeepaliveOnly || status === 'chiqib ketgan') {
        sendKeepaliveStatusCommit(docId, finalAnswers, finalWarnings, status);
      }

      if (!useKeepaliveOnly) {
        try {
          await updateDoc(doc(db, 'results', docId), {
            answers: finalAnswers,
            warnings: finalWarnings,
            status,
            finishedAt: serverTimestamp(),
          });
        } catch (error) {
          if (status !== 'chiqib ketgan') {
            handleFirestoreError(error, OperationType.UPDATE, `results/${docId}`);
          }
        }
      }

      onComplete(lockPayload);
    },
    [candidate, docId, getAnswersString, onComplete, questions, startedAtMs, test.id, test.title]
  );

  const recordWarning = useCallback(
    (reason: string, uiText: string) => {
      if (terminatedRef.current) return;
      const now = Date.now();
      if (now - lastPrintWarnRef.current < 800) return;
      lastPrintWarnRef.current = now;

      const entry = `${reason} (${formatClockLabel()})`.slice(0, 200);
      const nextWarnings = [...warningsRef.current, entry].slice(0, 50);
      warningsRef.current = nextWarnings;
      setWarningMessage(uiText);
      void persistProgress(answersRef.current, nextWarnings);
    },
    [persistProgress]
  );

  useEffect(() => {
    const tick = () => {
      if (terminatedRef.current) return;
      const elapsedSec = Math.floor((performance.now() - perfStart) / 1000);
      const nextRemaining = Math.max(0, totalDurationSeconds - elapsedSec);
      setRemainingSeconds(nextRemaining);
      if (nextRemaining <= 0) {
        void finalizeTest('vaqt tugadi');
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
  }, [finalizeTest, perfStart, totalDurationSeconds]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && !terminatedRef.current) {
        void finalizeTest('chiqib ketgan');
      }
    };

    const handleWindowBlur = () => {
      window.setTimeout(() => {
        if ((!document.hasFocus() || document.hidden) && !terminatedRef.current) {
          void finalizeTest('chiqib ketgan');
        }
      }, 60);
    };

    const handlePageHide = () => {
      if (!terminatedRef.current) {
        void finalizeTest('chiqib ketgan', true);
      }
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!terminatedRef.current) {
        void finalizeTest('chiqib ketgan', true);
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [finalizeTest]);

  useEffect(() => {
    document.body.classList.add('test-active-print-block');

    const blockEvent = (e: Event) => {
      e.preventDefault();
    };

    const handleKeyGuard = (e: KeyboardEvent) => {
      const keyLower = e.key.toLowerCase();

      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText('').catch(() => {});
        }
        recordWarning(
          'PrintScreen bosildi',
          "Diqqat! Screenshot olish taqiqlangan. Ushbu harakat ogohlantirishlar ro'yxatiga yozildi."
        );
        return;
      }

      if ((e.ctrlKey || e.metaKey) && keyLower === 'p') {
        e.preventDefault();
        recordWarning(
          'Chop etish (Ctrl+P) urinishi',
          "Diqqat! Sahifani chop etish (Ctrl+P) taqiqlangan. Ushbu harakat qayd etildi."
        );
        return;
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        (keyLower === 'c' ||
          keyLower === 'x' ||
          keyLower === 'a' ||
          keyLower === 's' ||
          keyLower === 'u')
      ) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', blockEvent);
    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    document.addEventListener('paste', blockEvent);
    document.addEventListener('selectstart', blockEvent);
    window.addEventListener('keydown', handleKeyGuard, true);
    window.addEventListener('keyup', handleKeyGuard, true);

    return () => {
      document.body.classList.remove('test-active-print-block');
      document.removeEventListener('contextmenu', blockEvent);
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
      document.removeEventListener('paste', blockEvent);
      document.removeEventListener('selectstart', blockEvent);
      window.removeEventListener('keydown', handleKeyGuard, true);
      window.removeEventListener('keyup', handleKeyGuard, true);
    };
  }, [recordWarning]);

  const handleSelectOption = (letter: AnswerLetter) => {
    if (terminatedRef.current || isSubmitting) return;

    const nextAnswers = [...answersRef.current];
    nextAnswers[currentIndex] = letter;
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);

    void persistProgress(nextAnswers, warningsRef.current);

    if (currentIndex < questions.length - 1) {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
      advanceTimerRef.current = window.setTimeout(() => {
        if (!terminatedRef.current) {
          setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1));
        }
      }, 160);
    }
  };

  const handleBack = () => {
    if (currentIndex > 0 && !isSubmitting) {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const handleFinishSubmit = async () => {
    if (terminatedRef.current || isSubmitting) return;
    setIsSubmitting(true);
    await finalizeTest('topshirildi');
  };

  const currentQuestion = questions[currentIndex];
  const selectedLetter = answers[currentIndex];
  const isCriticalTime = remainingSeconds <= CRITICAL_TIME_SECONDS;
  const progressPercent = ((currentIndex + 1) / questions.length) * 100;
  const answeredCount = answers.filter((a) => a !== '-').length;

  return (
    <div
      className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex flex-col test-protected"
      onContextMenu={(e) => e.preventDefault()}
    >
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2 sm:gap-3">
            <span className="text-sm sm:text-base font-bold text-[#0F5257] dark:text-[#5EC2C7] truncate">
              {currentQuestion.group}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span className="text-sm sm:text-base font-semibold text-slate-700 dark:text-slate-200 font-mono tabular-nums whitespace-nowrap shrink-0">
              {currentIndex + 1} / {questions.length}
            </span>
          </div>

          <div
            aria-live="polite"
            className={`px-3 py-1.5 rounded-lg border font-mono tabular-nums font-bold text-sm sm:text-base inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
              isCriticalTime
                ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
                : 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 border-[#B8D4D6] dark:border-[#0F5257] text-[#0F5257] dark:text-[#7CD7DC]'
            }`}
          >
            {isCriticalTime ? (
              <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-4 h-4 text-[#0F5257] dark:text-[#7CD7DC] shrink-0" aria-hidden="true" />
            )}
            <span>{formatRemainingTime(remainingSeconds)}</span>
          </div>
        </div>

        <div
          role="progressbar"
          aria-valuenow={currentIndex + 1}
          aria-valuemin={1}
          aria-valuemax={questions.length}
          className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 overflow-hidden"
        >
          <div
            className="h-full bg-[#0F5257] dark:bg-[#2F8B91] transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      {warningMessage && (
        <div role="alert" className="max-w-3xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-900 dark:text-red-200">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm sm:text-base font-semibold">{warningMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setWarningMessage(null)}
              className="min-h-[48px] px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex flex-col justify-between gap-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {currentQuestion.group} · Savol {currentIndex + 1}
            </p>
            <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-slate-900 dark:text-slate-100 leading-snug text-balance">
              {currentQuestion.text}
            </h1>
          </div>

          <div className="space-y-3" role="radiogroup" aria-label={currentQuestion.text}>
            {OPTION_LETTERS.map((letter) => {
              const isSelected = selectedLetter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isSubmitting}
                  onClick={() => handleSelectOption(letter)}
                  className={`w-full min-h-[56px] p-4 sm:p-5 rounded-xl border text-left flex items-center gap-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 border-[#0F5257] dark:border-[#4FB5BB] text-slate-900 dark:text-slate-100'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-[#0F5257]/60 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg font-mono font-bold text-base flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0F5257] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 text-base sm:text-lg font-medium leading-snug">
                    {currentQuestion.options[letter]}
                  </span>
                  {isSelected && (
                    <Check
                      className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            disabled={currentIndex === 0 || isSubmitting}
            onClick={handleBack}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-slate-800 dark:text-slate-200 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Orqaga</span>
          </button>

          <div className="flex items-center justify-between sm:justify-end gap-4">
            <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              Belgilangan: {answeredCount} / {questions.length}
            </span>

            {currentIndex === questions.length - 1 && (
              <button
                type="button"
                disabled={selectedLetter === '-' || isSubmitting}
                onClick={() => void handleFinishSubmit()}
                className="min-h-[52px] px-7 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{isSubmitting ? 'Saqlanmoqda...' : 'Testni yakunlash'}</span>
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
