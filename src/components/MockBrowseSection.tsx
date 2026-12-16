import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Lock,
  Radio,
  Search,
  X,
} from 'lucide-react';
import type { UserAccount } from '../accountFirebase';
import { VALIDATION_LIMITS } from '../data/questions';
import {
  fetchMockPublicResult,
  requestServerMockScore,
  type ServerMockScoreResponse,
} from '../mockFirebase';
import type { MockPublicResult, MockResultDoc, MockSubject, MockTest } from '../types/mock';
import {
  formatTashkentDateTime,
  formatTashkentTime,
  getMockScheduleInfo,
} from '../utils/mockSchedule';
import { getMockSubmissionLock, setMockSubmissionLock } from '../utils/mockStorage';
import { RaschResultCard } from './RaschResultCard';

interface MockBrowseSectionProps {
  subjects: MockSubject[];
  mocks: MockTest[];
  selectedSubjectId: string | null;
  account: UserAccount | null;
  myMockResults: MockResultDoc[];
  onSelectSubject: (subjectId: string | null) => void;
  onStartMock: (mock: MockTest) => void;
  onBackToHome: () => void;
}

export const MockBrowseSection: React.FC<MockBrowseSectionProps> = ({
  subjects,
  mocks,
  selectedSubjectId,
  account,
  myMockResults,
  onSelectSubject,
  onStartMock,
  onBackToHome,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lookupMock, setLookupMock] = useState<MockTest | null>(null);
  const [lookupTelegram, setLookupTelegram] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<MockPublicResult | null>(null);
  const [lookupServerSummary, setLookupServerSummary] =
    useState<ServerMockScoreResponse | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? null;
  const subjectMocks = activeSubject
    ? mocks.filter((m) => m.subjectId === activeSubject.id && m.status !== 'draft')
    : [];

  const runLookupForHandle = async (targetMock: MockTest, rawHandle: string) => {
    const trimmed = rawHandle.trim();
    const cleanTg = trimmed ? (trimmed.startsWith('@') ? trimmed : `@${trimmed}`) : '';
    if (!VALIDATION_LIMITS.TELEGRAM_REGEX.test(cleanTg)) {
      setLookupError("Telegram username @ bilan boshlanishi kerak (5–32 ta lotin harf, raqam yoki _, masalan: @username).");
      return;
    }

    if (cleanTg !== rawHandle) {
      setLookupTelegram(cleanTg);
    }

    const schedule = getMockScheduleInfo(targetMock, Date.now());
    if (!schedule.areResultsReleased) {
      setLookupError(
        targetMock.resultsReleaseAtMs
          ? `Natijalar Toshkent vaqti bilan soat ${formatTashkentTime(targetMock.resultsReleaseAtMs)} dan keyin Rasch 1PL modelida e'lon qilinadi.`
          : "Natijalar hali e'lon qilinmagan."
      );
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    setLookupServerSummary(null);

    console.log(
      `[MockPublic Lookup] Natija qidirilmoqda: mockId=${targetMock.id}, username=${cleanTg}`
    );

    try {
      const publicRes = await fetchMockPublicResult(targetMock.id, cleanTg);
      if (publicRes) {
        setLookupResult(publicRes);
        return;
      }

      // If admin hasn't published mockPublic yet after 23:00, compute individual Rasch 1PL score from server
      const localLock = getMockSubmissionLock(targetMock.id);
      const accountSubmission = myMockResults.find(
        (r) => r.mockId === targetMock.id && r.status !== 'jarayonda'
      );
      const fallbackAnswers =
        localLock && localLock.telegram.toLowerCase() === cleanTg.toLowerCase()
          ? localLock.submittedAnswers
          : accountSubmission &&
              accountSubmission.telegram.toLowerCase() === cleanTg.toLowerCase()
            ? accountSubmission.answers
            : undefined;

      if (fallbackAnswers) {
        console.log('[MockPublic Lookup] Server /api/mock/score zaxira hisobi ishga tushmoqda...');
        const serverScore = await requestServerMockScore(targetMock.id, fallbackAnswers);
        if (serverScore?.available) {
          if (localLock) {
            setMockSubmissionLock({
              ...localLock,
              serverSummary: serverScore,
            });
          }
          setLookupServerSummary(serverScore);
          return;
        }
        if (serverScore?.message) {
          setLookupError(serverScore.message);
          return;
        }
      }

      setLookupError(
        "Bu username bo'yicha e'lon qilingan natija topilmadi. Admin \"Natijalarni e'lon qilish\" tugmasini bosganidan so'ng qayta tekshiring."
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('[MockPublic Lookup] O‘qishda xatolik:', error);
      setLookupError(`Natijani o'qishda xatolik yuz berdi: ${msg}`);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupMock) return;
    await runLookupForHandle(lookupMock, lookupTelegram);
  };

  if (!activeSubject) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="mb-6">
          <button
            type="button"
            onClick={onBackToHome}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Bosh sahifaga qaytish</span>
          </button>
        </div>

        <div className="space-y-2 mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Mock imtihonlar — Fanlar
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            Jonli va mashq mock sinovlarini topshirish uchun fanni tanlang.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {subjects.map((subject) => {
            const count = mocks.filter(
              (m) => m.subjectId === subject.id && m.status !== 'draft'
            ).length;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => onSelectSubject(subject.id)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0F5257] dark:hover:border-[#5EC2C7] rounded-2xl p-6 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer min-h-[104px]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[#0F5257] dark:text-[#5EC2C7]">
                    <BookOpen className="w-5 h-5" aria-hidden="true" />
                    <span className="text-xs font-semibold">Fan</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {subject.name}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                    {count} ta mock mavjud
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button
          type="button"
          onClick={() => onSelectSubject(null)}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Fanlar ro&apos;yxati</span>
        </button>

        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <span>Bosh sahifaga qaytish</span>
        </button>
      </div>

      <div className="space-y-2 mb-8">
        <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">Fan</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          {activeSubject.name}
        </h1>
      </div>

      {subjectMocks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
            Bu fan bo&apos;yicha hozircha mock imtihonlar joylanmagan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {subjectMocks.map((mock) => {
            const schedule = getMockScheduleInfo(mock, nowMs);
            const localLock = getMockSubmissionLock(mock.id);
            const accountSubmission = myMockResults.find(
              (r) => r.mockId === mock.id && r.status !== 'jarayonda'
            );
            const submittedTelegram =
              localLock?.telegram ?? accountSubmission?.telegram ?? account?.telegram ?? '';
            const isSubmitted = Boolean(localLock || accountSubmission);

            const statusClassName =
              schedule.statusKey === 'closed'
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                : schedule.phase === 'entry_closed_active'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                  : schedule.statusKey === 'live'
                    ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';

            return (
              <div
                key={mock.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <Radio
                        className={`w-3.5 h-3.5 ${
                          mock.mode === 'jonli'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0F5257] dark:text-[#5EC2C7]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{mock.mode === 'jonli' ? 'Jonli' : 'Mashq'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{mock.questions.length} ta savol</span>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${statusClassName}`}
                    >
                      {schedule.statusLabel}
                    </span>
                  </div>

                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {mock.title}
                  </h2>

                  <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        {mock.mode === 'jonli'
                          ? mock.entryEndsAtMs
                            ? `Kirish (Toshkent): ${formatTashkentTime(mock.startsAtMs)} – ${formatTashkentTime(mock.entryEndsAtMs)}`
                            : `Boshlanish (Toshkent): ${formatTashkentDateTime(mock.startsAtMs)}`
                          : 'Boshlanish: Istalgan vaqtda'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        Davomiyligi: {mock.durationMinutes} daqiqa
                        {mock.closesAtMs
                          ? ` · Yopilish: ${formatTashkentTime(mock.closesAtMs)}`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {isSubmitted ? (
                    <button
                      type="button"
                      onClick={() => onStartMock(mock)}
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" />
                      <span>
                        Topshirilgan{submittedTelegram ? ` (${submittedTelegram})` : ''}
                      </span>
                    </button>
                  ) : schedule.isClosedForAll ? (
                    <div className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold text-sm flex items-center justify-center">
                      Mock yopilgan
                    </div>
                  ) : !schedule.canNewCandidateEnter ? (
                    <div className="min-h-[48px] px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold text-sm flex items-center justify-center text-center">
                      Kirish vaqti tugagan ({formatTashkentTime(mock.startsAtMs)}–
                      {formatTashkentTime(mock.entryEndsAtMs)})
                    </div>
                  ) : mock.questions.length === 0 ? (
                    <div className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold text-sm flex items-center justify-center">
                      Savollar tayyorlanmoqda
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onStartMock(mock)}
                      className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {schedule.phase === 'before_entry'
                          ? 'Kutish xonasiga kirish'
                          : 'Mockni boshlash'}
                      </span>
                    </button>
                  )}

                  {schedule.areResultsReleased ? (
                    <button
                      type="button"
                      onClick={() => {
                        const tg = submittedTelegram;
                        setLookupMock(mock);
                        setLookupTelegram(tg);
                        setLookupResult(null);
                        setLookupServerSummary(null);
                        setLookupError(null);
                        if (tg) {
                          void runLookupForHandle(mock, tg);
                        }
                      }}
                      className="w-full min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>Natijani ko&apos;rish (Rasch)</span>
                    </button>
                  ) : mock.resultsReleaseAtMs ? (
                    <div className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-xs font-medium flex items-center justify-center gap-2 text-center">
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Javoblar {formatTashkentTime(mock.resultsReleaseAtMs)} dan keyin Rasch
                        modelida chiqadi
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Published / Post-23:00 Rasch Result Lookup Modal */}
      {lookupMock && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
                  Rasch 1PL natijasi
                </p>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {lookupMock.title}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setLookupMock(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleLookupSubmit(e)} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                  Ro&apos;yxatdan o&apos;tgan Telegram username
                </label>
                <input
                  type="text"
                  value={lookupTelegram}
                  onChange={(e) => setLookupTelegram(e.target.value)}
                  placeholder="@username"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={lookupLoading}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {lookupLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Natijani tekshirish</span>
              </button>
            </form>

            {lookupError && (
              <p className="text-sm font-medium text-red-600 dark:text-red-400">{lookupError}</p>
            )}

            {lookupResult && (
              <RaschResultCard
                title={lookupResult.mockTitle || lookupMock.title}
                telegram={lookupResult.telegram}
                raschEnabled={lookupResult.raschEnabled ?? true}
                raschScore={lookupResult.raschScore ?? lookupResult.totalScore}
                grade={lookupResult.grade}
                theta={lookupResult.theta ?? 0}
                thetaSe={lookupResult.thetaSe}
                isProvisional={lookupResult.isProvisional}
                rawScore={lookupResult.rawScore ?? lookupResult.totalScore}
                maxRawScore={lookupResult.maxRawScore}
                correctCount={lookupResult.correctCount ?? 0}
                incorrectCount={lookupResult.incorrectCount ?? 0}
                totalQuestions={lookupResult.totalQuestions ?? lookupMock.questions.length}
                rank={lookupResult.rank}
                totalParticipants={lookupResult.totalParticipants}
                itemAnalysis={lookupResult.itemAnalysis}
              />
            )}

            {!lookupResult && lookupServerSummary?.available && (
              <RaschResultCard
                title={lookupMock.title}
                telegram={lookupTelegram.trim()}
                raschEnabled={lookupServerSummary.raschEnabled}
                raschScore={lookupServerSummary.raschScore}
                grade={lookupServerSummary.grade}
                theta={lookupServerSummary.theta}
                thetaSe={lookupServerSummary.thetaSe}
                isProvisional={lookupServerSummary.isProvisional}
                rawScore={lookupServerSummary.rawScore}
                maxRawScore={lookupServerSummary.maxRawScore}
                correctCount={lookupServerSummary.correctCount}
                incorrectCount={lookupServerSummary.incorrectCount}
                totalQuestions={
                  lookupServerSummary.totalQuestions ?? lookupMock.questions.length
                }
                itemAnalysis={lookupServerSummary.itemAnalysis}
                needsManualReview={lookupServerSummary.needsManualReview}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
