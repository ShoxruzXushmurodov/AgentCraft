import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Flag,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CRITICAL_TIME_SECONDS } from '../data/questions';
import { db, type CandidateRegistration } from '../firebase';
import {
  commitMockResultFinalRest,
  getMockResultDocId,
  mapMockTestDoc,
  requestServerMockScore,
  sanitizeAnswersMap,
  sendKeepaliveMockCommit,
  type ServerMockScoreResponse,
} from '../mockFirebase';
import type { MockAnswerValue, MockPassage, MockQuestion, MockTest } from '../types/mock';
import { clearMockDraft, saveMockDraft, setMockSubmissionLock } from '../utils/mockStorage';
import { FormattedText } from './FormattedText';

interface MockSolveScreenProps {
  mock: MockTest;
  candidate: CandidateRegistration;
  initialRemainingSeconds: number;
  initialAnswers?: Record<string, MockAnswerValue>;
  initialWarnings?: string[];
  initialExitCount?: number;
  onComplete: (
    status: 'topshirildi' | 'vaqt tugadi',
    serverSummary?: ServerMockScoreResponse | null
  ) => void;
}

const TEST_OPTIONS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
const MATCHING_OPTIONS: Array<'A' | 'B' | 'C' | 'D' | 'E' | 'F'> = ['A', 'B', 'C', 'D', 'E', 'F'];

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function isQuestionAnswered(q: MockQuestion, ans?: MockAnswerValue): boolean {
  if (!ans) return false;
  if (q.type === 'test' || q.type === 'matching') {
    return Boolean(ans.option && ans.option.trim().length > 0);
  }
  if (q.type === 'short_written') {
    return Boolean(ans.text && ans.text.trim().length > 0);
  }
  if (q.type === 'two_part_written') {
    return Boolean(
      (ans.partA && ans.partA.trim().length > 0) ||
        (ans.partB && ans.partB.trim().length > 0)
    );
  }
  return false;
}

function formatClockLabel(): string {
  return new Date().toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export const MockSolveScreen: React.FC<MockSolveScreenProps> = ({
  mock,
  candidate,
  initialRemainingSeconds,
  initialAnswers = {},
  initialWarnings = [],
  initialExitCount = 0,
  onComplete,
}) => {
  const questions = mock.questions;
  const docId = getMockResultDocId(mock.id, candidate.telegram);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, MockAnswerValue>>(initialAnswers);
  const [remainingSeconds, setRemainingSeconds] = useState(initialRemainingSeconds);
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [mobilePassageOpen, setMobilePassageOpen] = useState(false);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [failedFinalStatus, setFailedFinalStatus] = useState<'topshirildi' | 'vaqt tugadi' | null>(
    null
  );

  const perfStartRef = useRef<number>(performance.now());
  const answersRef = useRef<Record<string, MockAnswerValue>>(initialAnswers);
  const warningsRef = useRef<string[]>(initialWarnings);
  const exitCountRef = useRef<number>(initialExitCount);
  const terminatedRef = useRef(false);
  const isFinalizingRef = useRef(false);
  const dirtyRef = useRef(false);
  const lastPrintWarnRef = useRef(0);
  const lastExitRef = useRef(0);

  const persistToFirestore = useCallback(
    async (
      nextAnswers: Record<string, MockAnswerValue>,
      nextWarnings: string[]
    ): Promise<boolean> => {
      if (terminatedRef.current) return true;
      const cleanAnswers = sanitizeAnswersMap(nextAnswers);
      const cleanWarnings = nextWarnings.slice(0, 50);

      saveMockDraft({
        mockId: mock.id,
        telegram: candidate.telegram,
        answers: cleanAnswers,
        warnings: cleanWarnings,
        exitCount: exitCountRef.current,
        updatedAtMs: Date.now(),
      });

      console.log(`[Mock Save] Javoblar saqlanmoqda: mockResults/${docId}`, {
        answeredCount: Object.keys(cleanAnswers).length,
      });

      try {
        await updateDoc(doc(db, 'mockResults', docId), {
          answers: cleanAnswers,
          warnings: cleanWarnings,
        });
        dirtyRef.current = false;
        setSyncNotice(null);
        console.log(`[Mock Save] Muvaffaqiyatli saqlandi: mockResults/${docId}`);
        return true;
      } catch (error) {
        const code = (error as { code?: string })?.code ?? '';
        const msg = error instanceof Error ? error.message : String(error);
        console.error(`[Mock Save] Saqlash xatosi (mockResults/${docId}):`, code, msg, error);
        dirtyRef.current = true;
        setSyncNotice(
          `Javoblarni serverga saqlashda xatolik (${code || 'tarmoq'}): ${msg}. Javoblar qurilmada saqlangan — qayta yuborilmoqda.`
        );
        return false;
      }
    },
    [candidate.telegram, docId, mock.id]
  );

  const finalizeMock = useCallback(
    async (status: 'topshirildi' | 'vaqt tugadi', keepaliveOnly = false) => {
      if (terminatedRef.current || isFinalizingRef.current) return;
      isFinalizingRef.current = true;
      setSubmitError(null);

      const finalAnswers = sanitizeAnswersMap(answersRef.current);
      const finalWarnings = warningsRef.current.slice(0, 50);

      if (keepaliveOnly) {
        terminatedRef.current = true;
        clearMockDraft(mock.id, candidate.telegram);
        sendKeepaliveMockCommit(docId, finalAnswers, finalWarnings, status);
        onComplete(status, null);
        return;
      }

      let saved = false;
      let lastErrorMsg = '';

      for (let attempt = 1; attempt <= 3 && !saved; attempt++) {
        try {
          console.log(
            `[Mock Save] Yakuniy saqlash (urinish #${attempt}/3): mockResults/${docId}`,
            { status, answerCount: Object.keys(finalAnswers).length }
          );
          await updateDoc(doc(db, 'mockResults', docId), {
            answers: finalAnswers,
            warnings: finalWarnings,
            status,
            finishedAt: serverTimestamp(),
          });
          saved = true;
          console.log(`[Mock Save] Yakuniy saqlash muvaffaqiyatli: mockResults/${docId}`);
        } catch (err) {
          const code = (err as { code?: string })?.code ?? '';
          const msg = err instanceof Error ? err.message : String(err);
          lastErrorMsg = code ? `${code}: ${msg}` : msg;
          console.error(
            `[Mock Save] Yakuniy saqlash xatosi #${attempt} (mockResults/${docId}):`,
            lastErrorMsg,
            err
          );
          if (attempt < 3) {
            await new Promise((res) => setTimeout(res, 650 * attempt));
          }
        }
      }

      if (!saved) {
        console.log(`[Mock Save] REST fallback orqali saqlashga urinish: mockResults/${docId}`);
        const restResult = await commitMockResultFinalRest(
          docId,
          finalAnswers,
          finalWarnings,
          status
        );
        if (restResult.ok) {
          saved = true;
          console.log(`[Mock Save] REST fallback muvaffaqiyatli: mockResults/${docId}`);
        } else {
          lastErrorMsg = restResult.error || lastErrorMsg;
        }
      }

      if (!saved) {
        isFinalizingRef.current = false;
        setIsSubmitting(false);
        setFailedFinalStatus(status);
        setSubmitError(
          `Javoblar serverga saqlanmadi (${lastErrorMsg || "noma'lum xatolik"}). Javoblaringiz qurilmada xavfsiz saqlangan. Internetni tekshirib, "Qayta urinish" tugmasini bosing.`
        );
        return;
      }

      terminatedRef.current = true;
      isFinalizingRef.current = false;
      clearMockDraft(mock.id, candidate.telegram);

      const serverSummary = await requestServerMockScore(mock.id, finalAnswers);

      setMockSubmissionLock({
        mockId: mock.id,
        mockTitle: mock.title,
        telegram: candidate.telegram,
        name: candidate.name,
        status,
        finishedAtMs: Date.now(),
        submittedAnswers: finalAnswers,
        serverSummary,
      });

      onComplete(status, serverSummary);
    },
    [candidate.name, candidate.telegram, docId, mock.id, mock.title, onComplete]
  );

  const recordWarning = useCallback(
    (entryText: string, uiAlertText: string) => {
      if (terminatedRef.current) return;
      const entry = `${entryText} (${formatClockLabel()})`.slice(0, 200);
      const nextWarnings = [...warningsRef.current, entry].slice(0, 50);
      warningsRef.current = nextWarnings;
      setWarningModal(uiAlertText);
      void persistToFirestore(answersRef.current, nextWarnings);
    },
    [persistToFirestore]
  );

  // Monotonic server-anchored timer
  useEffect(() => {
    const tick = () => {
      if (terminatedRef.current) return;
      const elapsedSec = Math.floor((performance.now() - perfStartRef.current) / 1000);
      const nextRemaining = Math.max(0, initialRemainingSeconds - elapsedSec);
      setRemainingSeconds(nextRemaining);
      if (nextRemaining <= 0) {
        void finalizeMock('vaqt tugadi');
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [finalizeMock, initialRemainingSeconds]);

  // Listen if Admin stops the live mock mid-exam
  useEffect(() => {
    if (mock.mode !== 'jonli') return;
    const unsub = onSnapshot(doc(db, 'mockTests', mock.id), (snap) => {
      if (!snap.exists() || terminatedRef.current) return;
      const updated = mapMockTestDoc(snap.id, snap.data() as Record<string, unknown>);
      if (updated.status === 'closed') {
        void finalizeMock('vaqt tugadi');
      }
    });
    return unsub;
  }, [finalizeMock, mock.id, mock.mode]);

  // Auto-save every 20 seconds (written answers & dirty retries)
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (terminatedRef.current) return;
      if (dirtyRef.current) {
        void persistToFirestore(answersRef.current, warningsRef.current);
      } else {
        // Periodic 20s save for written inputs
        void persistToFirestore(answersRef.current, warningsRef.current);
      }
    }, 20_000);

    const retryId = window.setInterval(() => {
      if (!terminatedRef.current && dirtyRef.current) {
        void persistToFirestore(answersRef.current, warningsRef.current);
      }
    }, 5_000);

    return () => {
      window.clearInterval(intervalId);
      window.clearInterval(retryId);
    };
  }, [persistToFirestore]);

  // 3-strike exit handling (mock is NOT aborted on 1st or 2nd exit; auto-submits on 3rd)
  useEffect(() => {
    const handleExitAttempt = () => {
      if (terminatedRef.current) return;
      const now = Date.now();
      if (now - lastExitRef.current < 1200) return;
      lastExitRef.current = now;

      const nextExit = exitCountRef.current + 1;
      exitCountRef.current = nextExit;

      if (nextExit >= 3) {
        const finalWarn = `Saytdan chiqish #3 — mock avtomatik topshirildi (${formatClockLabel()})`.slice(
          0,
          200
        );
        warningsRef.current = [...warningsRef.current, finalWarn].slice(0, 50);
        void finalizeMock('topshirildi');
      } else {
        recordWarning(
          `Saytdan chiqish #${nextExit}`,
          `Ogohlantirish (${nextExit}/3): Mock davomida saytdan chiqish taqiqlanadi. 3-marta chiqsangiz mock avtomatik topshiriladi.`
        );
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleExitAttempt();
      }
    };

    const handleBlur = () => {
      window.setTimeout(() => {
        if (!document.hasFocus() || document.hidden) {
          handleExitAttempt();
        }
      }, 80);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!terminatedRef.current) {
        sendKeepaliveMockCommit(docId, answersRef.current, warningsRef.current, 'jarayonda');
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [docId, finalizeMock, recordWarning]);

  // Anti-copy, right-click, PrintScreen, Ctrl+P blocking (allowing typing inside input/textarea!)
  useEffect(() => {
    document.body.classList.add('test-active-print-block');

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea';
    };

    const handleContextMenu = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleClipboardBlock = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleSelectStart = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const handleKeyGuard = (e: KeyboardEvent) => {
      const keyLower = e.key.toLowerCase();
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen') {
        e.preventDefault();
        const now = Date.now();
        if (now - lastPrintWarnRef.current > 800) {
          lastPrintWarnRef.current = now;
          recordWarning(
            'PrintScreen bosildi',
            "Diqqat! Screenshot olish taqiqlangan. Ushbu harakat ogohlantirishlar ro'yxatiga yozildi."
          );
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && keyLower === 'p') {
        e.preventDefault();
        const now = Date.now();
        if (now - lastPrintWarnRef.current > 800) {
          lastPrintWarnRef.current = now;
          recordWarning(
            'Chop etish (Ctrl+P) urinishi',
            'Diqqat! Sahifani chop etish taqiqlangan. Ushbu harakat qayd etildi.'
          );
        }
        return;
      }
      if (
        !isEditableTarget(e.target) &&
        (e.ctrlKey || e.metaKey) &&
        ['c', 'x', 'a', 's', 'u'].includes(keyLower)
      ) {
        e.preventDefault();
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleClipboardBlock);
    document.addEventListener('cut', handleClipboardBlock);
    document.addEventListener('selectstart', handleSelectStart);
    window.addEventListener('keydown', handleKeyGuard, true);
    window.addEventListener('keyup', handleKeyGuard, true);

    return () => {
      document.body.classList.remove('test-active-print-block');
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleClipboardBlock);
      document.removeEventListener('cut', handleClipboardBlock);
      document.removeEventListener('selectstart', handleSelectStart);
      window.removeEventListener('keydown', handleKeyGuard, true);
      window.removeEventListener('keyup', handleKeyGuard, true);
    };
  }, [recordWarning]);

  const currentQuestion = questions[currentIndex];
  const currentPassage: MockPassage | undefined = useMemo(() => {
    if (!currentQuestion?.passageId) return undefined;
    return mock.passages.find((p) => p.id === currentQuestion.passageId);
  }, [currentQuestion, mock.passages]);

  const updateAnswer = (qId: string, patch: Partial<MockAnswerValue>, immediateSave: boolean) => {
    const next = {
      ...answersRef.current,
      [qId]: {
        ...(answersRef.current[qId] ?? {}),
        ...patch,
      },
    };
    answersRef.current = next;
    setAnswers(next);
    dirtyRef.current = true;
    saveMockDraft({
      mockId: mock.id,
      telegram: candidate.telegram,
      answers: next,
      warnings: warningsRef.current,
      exitCount: exitCountRef.current,
      updatedAtMs: Date.now(),
    });
    if (immediateSave) {
      void persistToFirestore(next, warningsRef.current);
    }
  };

  const toggleFlag = () => {
    if (!currentQuestion) return;
    const prevFlag = Boolean(answers[currentQuestion.id]?.flagged);
    updateAnswer(currentQuestion.id, { flagged: !prevFlag }, true);
  };

  const goToQuestion = (idx: number) => {
    if (dirtyRef.current) {
      void persistToFirestore(answersRef.current, warningsRef.current);
    }
    setCurrentIndex(idx);
    setNavigatorOpen(false);
  };

  const unansweredCount = useMemo(
    () => questions.filter((q) => !isQuestionAnswered(q, answers[q.id])).length,
    [answers, questions]
  );

  const isCriticalTime = remainingSeconds <= CRITICAL_TIME_SECONDS;
  const currentAns = currentQuestion ? answers[currentQuestion.id] : undefined;

  if (!currentQuestion) return null;

  return (
    <div className="min-h-screen bg-[#F7F9F9] dark:bg-[#090F13] flex flex-col">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="min-w-0 flex items-center gap-2 sm:gap-3">
            <span className="text-sm sm:text-base font-bold text-[#0F5257] dark:text-[#5EC2C7] truncate max-w-[140px] sm:max-w-xs">
              {mock.title}
            </span>
            <span className="font-mono text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
              {currentIndex + 1}/{questions.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-2.5 sm:px-3 py-1.5 rounded-lg border font-mono tabular-nums font-bold text-xs sm:text-base inline-flex items-center gap-1.5 ${
                isCriticalTime
                  ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
                  : 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 border-[#B8D4D6] dark:border-[#0F5257] text-[#0F5257] dark:text-[#7CD7DC]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span>{formatTimer(remainingSeconds)}</span>
            </div>

            <button
              type="button"
              onClick={() => setNavigatorOpen((p) => !p)}
              className="lg:hidden min-h-[44px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Savollar
            </button>

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              className="min-h-[44px] px-3 sm:px-4 rounded-lg bg-[#0F5257] hover:bg-[#0A3D41] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Topshirish</span>
            </button>
          </div>
        </div>

        {/* Desktop Compact Question Number Strip */}
        <div className="hidden lg:block border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <div className="max-w-7xl mx-auto px-6 py-2 flex flex-wrap items-center gap-1.5">
            {questions.map((q, idx) => {
              const answered = isQuestionAnswered(q, answers[q.id]);
              const flagged = Boolean(answers[q.id]?.flagged);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`w-8 h-8 rounded-lg font-mono text-xs font-bold tabular-nums flex items-center justify-center border transition-colors cursor-pointer relative ${
                    isCurrent
                      ? 'ring-2 ring-[#0F5257] dark:ring-[#5EC2C7] ring-offset-1 dark:ring-offset-slate-900'
                      : ''
                  } ${
                    answered
                      ? 'bg-[#0F5257] border-[#0F5257] text-white'
                      : flagged
                        ? 'bg-amber-100 dark:bg-amber-950 border-amber-400 text-amber-900 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {q.order}
                  {flagged && answered && (
                    <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Mobile Question Navigator Drawer */}
      {navigatorOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Savollar xaritasi ({questions.length - unansweredCount}/{questions.length})
            </span>
            <button
              type="button"
              onClick={() => setNavigatorOpen(false)}
              className="text-xs font-semibold text-slate-500 cursor-pointer"
            >
              Yopish
            </button>
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-11 gap-1.5">
            {questions.map((q, idx) => {
              const answered = isQuestionAnswered(q, answers[q.id]);
              const flagged = Boolean(answers[q.id]?.flagged);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`min-h-[40px] rounded-lg font-mono text-xs font-bold tabular-nums flex items-center justify-center border cursor-pointer ${
                    isCurrent ? 'ring-2 ring-[#0F5257] dark:ring-[#5EC2C7]' : ''
                  } ${
                    answered
                      ? 'bg-[#0F5257] border-[#0F5257] text-white'
                      : flagged
                        ? 'bg-amber-100 dark:bg-amber-950 border-amber-400 text-amber-900 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {q.order}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {syncNotice && (
        <div
          role="alert"
          className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200"
        >
          <span>{syncNotice}</span>
          <button
            type="button"
            onClick={() => void persistToFirestore(answersRef.current, warningsRef.current)}
            className="px-3 py-1 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-semibold cursor-pointer"
          >
            Qayta urinish
          </button>
        </div>
      )}

      {submitError && (
        <div className="max-w-4xl w-full mx-auto px-4 pt-4">
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-900 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <p className="text-sm font-semibold">{submitError}</p>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setIsSubmitting(true);
                void finalizeMock(failedFinalStatus ?? 'topshirildi');
              }}
              className="min-h-[44px] px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold shrink-0 cursor-pointer"
            >
              {isSubmitting ? 'Saqlanmoqda...' : 'Qayta urinish (Saqlash)'}
            </button>
          </div>
        </div>
      )}

      {warningModal && (
        <div className="max-w-4xl w-full mx-auto px-4 pt-4">
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-red-900 dark:text-red-200"
          >
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <p className="text-sm sm:text-base font-semibold">{warningModal}</p>
            </div>
            <button
              type="button"
              onClick={() => setWarningModal(null)}
              className="min-h-[44px] px-4 rounded-lg bg-red-700 hover:bg-red-800 text-white text-sm font-semibold shrink-0 cursor-pointer"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-8">
        {/* Mobile Passage Button */}
        {currentPassage && (
          <div className="lg:hidden mb-4">
            <button
              type="button"
              onClick={() => setMobilePassageOpen(true)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/30 border border-[#B8D4D6] dark:border-[#0F5257] text-[#0F5257] dark:text-[#7CD7DC] font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Matnni ko&apos;rish: {currentPassage.title}</span>
            </button>
          </div>
        )}

        <div
          className={`grid grid-cols-1 gap-6 items-start ${
            currentPassage ? 'lg:grid-cols-12' : 'max-w-3xl mx-auto'
          }`}
        >
          {/* Desktop Passage Pane */}
          {currentPassage && (
            <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-32 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-h-[75vh] overflow-y-auto space-y-4 test-protected">
              <div>
                <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7] uppercase">
                  {currentPassage.kind === 'ilmiy'
                    ? 'Ilmiy matn'
                    : currentPassage.kind === 'badiiy'
                      ? 'Badiiy matn'
                      : currentPassage.kind === 'gazal'
                        ? "G'azal matni"
                        : 'Matn'}
                </p>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {currentPassage.title}
                </h2>
              </div>

              <div className="text-base text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {currentPassage.content}
              </div>

              {currentPassage.glossary && currentPassage.glossary.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Lug&apos;at izohlari
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                    {currentPassage.glossary.map((g, idx) => (
                      <li key={idx}>
                        <strong className="text-slate-900 dark:text-slate-100">{g.word}</strong> —{' '}
                        {g.meaning}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </aside>
          )}

          {/* Question Card */}
          <section
            className={`${
              currentPassage ? 'lg:col-span-7' : 'w-full'
            } bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6`}
          >
            <div className="flex items-start justify-between gap-3 test-protected">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7] font-mono tabular-nums">
                  Savol #{currentQuestion.order} · {currentQuestion.points} ball
                </p>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                  <FormattedText text={currentQuestion.prompt} />
                </h1>
              </div>

              <button
                type="button"
                onClick={toggleFlag}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  currentAns?.flagged
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-800 dark:text-amber-300'
                    : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Keyinroq qaytish</span>
              </button>
            </div>

            {/* Optional Extra Block (text, table, or word1 -> word2) */}
            {currentQuestion.extraBlock && currentQuestion.extraBlock.content && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm sm:text-base text-slate-800 dark:text-slate-200 test-protected">
                {currentQuestion.extraBlock.kind === 'table' &&
                currentQuestion.extraBlock.rows &&
                currentQuestion.extraBlock.rows.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <tbody>
                        {currentQuestion.extraBlock.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b last:border-b-0 border-slate-200 dark:border-slate-800"
                          >
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-2 px-3">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="whitespace-pre-line font-medium">
                    <FormattedText text={currentQuestion.extraBlock.content} />
                  </p>
                )}
              </div>
            )}

            {/* TYPE 1: TEST (A-D) */}
            {currentQuestion.type === 'test' && currentQuestion.options && (
              <div className="space-y-3 test-protected">
                {TEST_OPTIONS.map((letter) => {
                  const selected = currentAns?.option === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => updateAnswer(currentQuestion.id, { option: letter }, true)}
                      className={`w-full min-h-[54px] p-4 rounded-xl border text-left flex items-center gap-3.5 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 border-[#0F5257] dark:border-[#5EC2C7] text-slate-900 dark:text-slate-100'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-lg font-mono font-bold text-sm flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#0F5257] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="flex-1 text-base leading-snug whitespace-pre-line">
                        <FormattedText text={currentQuestion.options?.[letter] ?? ''} />
                      </span>
                      {selected && (
                        <Check
                          className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* TYPE 2: MATCHING (A-F) */}
            {currentQuestion.type === 'matching' && currentQuestion.matchingOptions && (
              <div className="space-y-4 test-protected">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Umumiy variantlar ro&apos;yxati (A–F)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-800 dark:text-slate-200">
                    {MATCHING_OPTIONS.map((letter) => (
                      <div key={letter} className="flex items-start gap-2">
                        <span className="font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7]">
                          {letter})
                        </span>
                        <span>{currentQuestion.matchingOptions?.[letter]}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {MATCHING_OPTIONS.map((letter) => {
                    const selected = currentAns?.option === letter;
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => updateAnswer(currentQuestion.id, { option: letter }, true)}
                        className={`min-h-[48px] rounded-xl border font-mono text-base font-bold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0F5257] border-[#0F5257] text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TYPE 3: SHORT WRITTEN / ESSE */}
            {currentQuestion.type === 'short_written' && (() => {
              const isEssay =
                currentQuestion.order === 45 ||
                currentQuestion.prompt.toLowerCase().includes('esse');
              const val = currentAns?.text ?? '';
              const wordCount = val.trim() ? val.trim().split(/\s+/).length : 0;
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {isEssay ? 'Esse matni (lotin yozuvida):' : 'Qisqa yozma javobingiz:'}
                    </label>
                    {isEssay && (
                      <span
                        className={`text-xs font-mono font-semibold tabular-nums ${
                          wordCount >= 100
                            ? 'text-[#0F5257] dark:text-[#5EC2C7]'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        So&apos;zlar soni: {wordCount} / 100+
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={isEssay ? 10 : 3}
                    value={val}
                    onChange={(e) =>
                      updateAnswer(currentQuestion.id, { text: e.target.value }, false)
                    }
                    onBlur={() => void persistToFirestore(answersRef.current, warningsRef.current)}
                    placeholder={
                      isEssay
                        ? 'Esseni shu yerga yozing (kamida 100 ta so‘z)...'
                        : 'Javobingizni shu yerga yozing...'
                    }
                    className="w-full p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
                  />
                </div>
              );
            })()}

            {/* TYPE 4: TWO-PART WRITTEN */}
            {currentQuestion.type === 'two_part_written' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {currentQuestion.partALabel || 'a) Qism javobi:'} ({currentQuestion.partAPoints ?? 1}{' '}
                    ball)
                  </label>
                  <textarea
                    rows={2}
                    value={currentAns?.partA ?? ''}
                    onChange={(e) =>
                      updateAnswer(currentQuestion.id, { partA: e.target.value }, false)
                    }
                    onBlur={() => void persistToFirestore(answersRef.current, warningsRef.current)}
                    placeholder="a) qism uchun javob..."
                    className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {currentQuestion.partBLabel || 'b) Qism javobi:'} ({currentQuestion.partBPoints ?? 1}{' '}
                    ball)
                  </label>
                  <textarea
                    rows={2}
                    value={currentAns?.partB ?? ''}
                    onChange={(e) =>
                      updateAnswer(currentQuestion.id, { partB: e.target.value }, false)
                    }
                    onBlur={() => void persistToFirestore(answersRef.current, warningsRef.current)}
                    placeholder="b) qism uchun javob..."
                    className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
                  />
                </div>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => goToQuestion(Math.max(0, currentIndex - 1))}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-200 font-semibold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Oldingi</span>
              </button>

              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goToQuestion(Math.min(questions.length - 1, currentIndex + 1))}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Keyingi</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Topshirish</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Passage Overlay */}
      {mobilePassageOpen && currentPassage && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full h-[85vh] sm:max-w-2xl bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden test-protected">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentPassage.title}
              </h2>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setMobilePassageOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <p className="text-base text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {currentPassage.content}
              </p>
              {currentPassage.glossary && currentPassage.glossary.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Lug&apos;at izohlari
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                    {currentPassage.glossary.map((g, idx) => (
                      <li key={idx}>
                        <strong>{g.word}</strong> — {g.meaning}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3 text-slate-900 dark:text-slate-100">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
              <h2 className="text-xl font-bold">Mockni topshirish</h2>
            </div>

              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {unansweredCount > 0 ? (
                <>
                  Hali <strong className="text-red-600 dark:text-red-400">{unansweredCount} ta</strong>{' '}
                  savolga javob berilmagan. Shunga qaramay topshirishni tasdiqlaysizmi?
                </>
              ) : (
                'Barcha savollarga javob berildi. Mockni yakunlashni tasdiqlaysizmi?'
              )}
            </p>

            {submitError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-sm text-red-800 dark:text-red-200 font-medium"
              >
                {submitError}
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setSubmitError(null);
                  setConfirmSubmitOpen(false);
                }}
                className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Qaytib tekshirish
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setIsSubmitting(true);
                  void finalizeMock(failedFinalStatus ?? 'topshirildi');
                }}
                className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold cursor-pointer"
              >
                {isSubmitting ? 'Yuborilmoqda...' : submitError ? 'Qayta urinish' : 'Ha, topshirish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
