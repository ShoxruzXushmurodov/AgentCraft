import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  ListChecks,
  Loader2,
  Lock,
  User,
  X,
} from 'lucide-react';
import type { UserAccount } from '../accountFirebase';
import { QUESTIONS, type TestDefinition } from '../data/questions';
import type { ResultDocument } from '../firebase';
import {
  fetchMockPublicResult,
  requestServerMockScore,
  type ServerMockScoreResponse,
} from '../mockFirebase';
import type { MockPublicResult, MockResultDoc, MockTest } from '../types/mock';
import { formatTashkentTime, getMockScheduleInfo } from '../utils/mockSchedule';
import { downloadTestResultPdf } from '../utils/pdfExport';
import type { StoredTestLock } from '../utils/storage';
import { RaschResultCard } from './RaschResultCard';

interface MyResultsSectionProps {
  account: UserAccount | null;
  myTestResults: ResultDocument[];
  myMockResults: MockResultDoc[];
  localSubmissions: StoredTestLock[];
  allTests: TestDefinition[];
  publicMocks: MockTest[];
  footerText: string;
  onOpenProfile: () => void;
  onGoToTests: () => void;
  onGoToMocks: () => void;
  onBackToHome: () => void;
}

function formatDateMs(ms?: number | null): string {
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

export const MyResultsSection: React.FC<MyResultsSectionProps> = ({
  account,
  myTestResults,
  myMockResults,
  localSubmissions,
  allTests,
  publicMocks,
  footerText,
  onOpenProfile,
  onGoToTests,
  onGoToMocks,
  onBackToHome,
}) => {
  const [selectedMockDetail, setSelectedMockDetail] = useState<{
    doc: MockResultDoc;
    publicRes: MockPublicResult | null;
    serverRes: ServerMockScoreResponse | null;
    loading: boolean;
    error: string | null;
  } | null>(null);

  const openMockResultModal = async (item: MockResultDoc) => {
    setSelectedMockDetail({
      doc: item,
      publicRes: null,
      serverRes: null,
      loading: true,
      error: null,
    });

    console.log(
      `[MyResults MockPublic] Natija o'qilmoqda: mockId=${item.mockId}, telegram=${item.telegram}`
    );

    try {
      const pub = await fetchMockPublicResult(item.mockId, item.telegram);
      if (pub) {
        setSelectedMockDetail({
          doc: item,
          publicRes: pub,
          serverRes: null,
          loading: false,
          error: null,
        });
        return;
      }

      const serverScore = await requestServerMockScore(item.mockId, item.answers);
      if (serverScore?.available) {
        setSelectedMockDetail({
          doc: item,
          publicRes: null,
          serverRes: serverScore,
          loading: false,
          error: null,
        });
        return;
      }

      setSelectedMockDetail({
        doc: item,
        publicRes: null,
        serverRes: serverScore,
        loading: false,
        error:
          serverScore?.message ||
          "Ushbu mock natijalari hali rasman e'lon qilinmagan.",
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('[MyResults MockPublic] O‘qish xatosi:', error);
      setSelectedMockDetail({
        doc: item,
        publicRes: null,
        serverRes: null,
        loading: false,
        error: `Natijani yuklashda xatolik yuz berdi: ${msg}`,
      });
    }
  };

  // Combine Firestore test results with any local-only locks (deduped by testId)
  const mergedTests: Array<{
    key: string;
    testId: string;
    testTitle: string;
    name: string;
    age?: number;
    telegram: string;
    region?: string;
    district?: string;
    status: 'jarayonda' | 'topshirildi' | 'vaqt tugadi' | 'chiqib ketgan';
    answers: string;
    warnings: string[];
    startedAtMs?: number;
    finishedAtMs?: number;
  }> = [];

  const seenTestIds = new Set<string>();
  for (const r of myTestResults) {
    seenTestIds.add(r.testId);
    mergedTests.push({
      key: r.id,
      testId: r.testId,
      testTitle: r.testTitle,
      name: r.name,
      age: r.age,
      telegram: r.telegram,
      region: r.region,
      district: r.district,
      status: r.status,
      answers: r.answers,
      warnings: r.warnings,
      startedAtMs: r.startedAt?.toMillis(),
      finishedAtMs: r.finishedAt?.toMillis(),
    });
  }
  if (!account) {
    for (const l of localSubmissions) {
      if (seenTestIds.has(l.testId)) continue;
      seenTestIds.add(l.testId);
      mergedTests.push({
        key: `${l.testId}_${l.telegram}`,
        testId: l.testId,
        testTitle: l.testTitle,
        name: l.name,
        age: l.age,
        telegram: l.telegram,
        region: l.region,
        district: l.district,
        status: l.status,
        answers: l.answers,
        warnings: l.warnings ?? [],
        startedAtMs: l.startedAtMs,
        finishedAtMs: l.finishedAtMs,
      });
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div>
        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Bosh sahifaga qaytish</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Mening natijalarim
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            Siz topshirgan barcha testlar va mock imtihonlar tarixi.
          </p>
        </div>

        {account && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm inline-flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            <User className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
            <span>{account.name}</span>
            <span className="font-mono text-xs text-[#0F5257] dark:text-[#5EC2C7]">
              {account.telegram}
            </span>
          </button>
        )}
      </div>

      {!account && mergedTests.length === 0 && myMockResults.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Hali akkaunt yaratilmagan
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Test yoki mock imtihonni boshlash uchun birinchi marta ro&apos;yxatdan
              o&apos;tganingizda Telegram username&apos;ingiz avtomatik ravishda akkaunt sifatida
              saqlanadi va barcha natijalaringiz shu sahifada ko&apos;rinadi.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onGoToTests}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ListChecks className="w-4 h-4" />
              <span>Testlar bo&apos;limiga o&apos;tish</span>
            </button>
            <button
              type="button"
              onClick={onGoToMocks}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Mock imtihonlarga o&apos;tish</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Mock Results */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                  Mock imtihonlar ({myMockResults.length})
                </h2>
              </div>
            </div>

            {myMockResults.length === 0 ? (
              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 py-2">
                Siz hali mock imtihon topshirmagansiz.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {myMockResults.map((m) => {
                  const mockDef = publicMocks.find((p) => p.id === m.mockId);
                  const schedule = mockDef ? getMockScheduleInfo(mockDef, Date.now()) : null;
                  const canViewScore = Boolean(
                    typeof m.raschScore === 'number' ||
                      mockDef?.resultsPublished ||
                      schedule?.areResultsReleased
                  );
                  const submittedMs = m.finishedAt?.toMillis() ?? m.startedAt?.toMillis();

                  return (
                    <div
                      key={m.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                            {m.mockTitle || m.mockId}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                              m.status === 'topshirildi'
                                ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]'
                                : m.status === 'vaqt tugadi'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {m.status === 'topshirildi'
                              ? 'Topshirildi'
                              : m.status === 'vaqt tugadi'
                                ? 'Vaqt tugadi'
                                : 'Jarayonda'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                          <span className="font-mono tabular-nums">
                            {formatDateMs(submittedMs)}
                          </span>
                          {typeof m.raschScore === 'number' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#0F5257] dark:text-[#5EC2C7] tabular-nums">
                                Rasch ball: {m.raschScore.toFixed(1)}
                                {m.grade ? ` (${m.grade})` : ''}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {canViewScore ? (
                        <button
                          type="button"
                          onClick={() => void openMockResultModal(m)}
                          className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                        >
                          <Award className="w-4 h-4" aria-hidden="true" />
                          <span>Natijani ko&apos;rish</span>
                        </button>
                      ) : (
                        <div className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-xs sm:text-sm font-medium inline-flex items-center gap-2 shrink-0">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {mockDef?.resultsReleaseAtMs
                              ? `Soat ${formatTashkentTime(mockDef.resultsReleaseAtMs)} dan keyin`
                              : 'Natija kutilmoqda'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Standard Personality / Custom Test Results */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <CheckCircle2
                className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]"
                aria-hidden="true"
              />
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                AgentCraft va boshqa testlar ({mergedTests.length})
              </h2>
            </div>

            {mergedTests.length === 0 ? (
              <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 py-2">
                Siz hali test topshirmagansiz.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {mergedTests.map((item) => {
                  const testObj = allTests.find((t) => t.id === item.testId);
                  const questionsList =
                    testObj && testObj.questions.length > 0 ? testObj.questions : [...QUESTIONS];
                  const answeredCount = item.answers.replace(/-/g, '').length;

                  return (
                    <div
                      key={item.key}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                            {item.testTitle || 'AgentCraft testi'}
                          </h3>
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-xs font-semibold ${
                              item.status === 'topshirildi'
                                ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]'
                                : item.status === 'vaqt tugadi'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : item.status === 'chiqib ketgan'
                                    ? 'bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                          <span className="font-mono tabular-nums inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            {formatDateMs(item.finishedAtMs ?? item.startedAtMs)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {answeredCount} / {questionsList.length} savol belgilangan
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTestResultPdf({
                            name: item.name,
                            age: item.age,
                            telegram: item.telegram,
                            region: item.region,
                            district: item.district,
                            testTitle: item.testTitle || 'AgentCraft testi',
                            status:
                              item.status === 'jarayonda' ? 'topshirildi' : item.status,
                            answers: item.answers,
                            questions: questionsList,
                            warnings: item.warnings,
                            startedAtMs: item.startedAtMs,
                            finishedAtMs: item.finishedAtMs,
                            footerText,
                          })
                        }
                        className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                      >
                        <FileDown className="w-4 h-4" aria-hidden="true" />
                        <span>PDF yuklab olish</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Mock Rasch Detail Modal */}
      {selectedMockDetail && (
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
                  {selectedMockDetail.doc.mockTitle}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setSelectedMockDetail(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedMockDetail.loading ? (
              <div className="py-10 flex items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
                <Loader2 className="w-5 h-5 animate-spin text-[#0F5257]" />
                <span>Natija yuklanmoqda...</span>
              </div>
            ) : selectedMockDetail.publicRes ? (
              <RaschResultCard
                title={selectedMockDetail.publicRes.mockTitle || selectedMockDetail.doc.mockTitle}
                telegram={selectedMockDetail.publicRes.telegram}
                raschEnabled={selectedMockDetail.publicRes.raschEnabled ?? true}
                raschScore={
                  selectedMockDetail.publicRes.raschScore ??
                  selectedMockDetail.publicRes.totalScore
                }
                grade={selectedMockDetail.publicRes.grade}
                theta={selectedMockDetail.publicRes.theta ?? 0}
                thetaSe={selectedMockDetail.publicRes.thetaSe}
                isProvisional={selectedMockDetail.publicRes.isProvisional}
                rawScore={
                  selectedMockDetail.publicRes.rawScore ??
                  selectedMockDetail.publicRes.totalScore
                }
                maxRawScore={selectedMockDetail.publicRes.maxRawScore}
                correctCount={selectedMockDetail.publicRes.correctCount ?? 0}
                incorrectCount={selectedMockDetail.publicRes.incorrectCount ?? 0}
                totalQuestions={selectedMockDetail.publicRes.totalQuestions ?? 0}
                rank={selectedMockDetail.publicRes.rank}
                totalParticipants={selectedMockDetail.publicRes.totalParticipants}
                itemAnalysis={selectedMockDetail.publicRes.itemAnalysis}
              />
            ) : selectedMockDetail.serverRes?.available ? (
              <RaschResultCard
                title={selectedMockDetail.doc.mockTitle}
                telegram={selectedMockDetail.doc.telegram}
                raschEnabled={selectedMockDetail.serverRes.raschEnabled}
                raschScore={selectedMockDetail.serverRes.raschScore}
                grade={selectedMockDetail.serverRes.grade}
                theta={selectedMockDetail.serverRes.theta}
                thetaSe={selectedMockDetail.serverRes.thetaSe}
                isProvisional={selectedMockDetail.serverRes.isProvisional}
                rawScore={selectedMockDetail.serverRes.rawScore}
                maxRawScore={selectedMockDetail.serverRes.maxRawScore}
                correctCount={selectedMockDetail.serverRes.correctCount}
                incorrectCount={selectedMockDetail.serverRes.incorrectCount}
                totalQuestions={selectedMockDetail.serverRes.totalQuestions}
                itemAnalysis={selectedMockDetail.serverRes.itemAnalysis}
                needsManualReview={selectedMockDetail.serverRes.needsManualReview}
              />
            ) : typeof selectedMockDetail.doc.raschScore === 'number' ? (
              <RaschResultCard
                title={selectedMockDetail.doc.mockTitle}
                telegram={selectedMockDetail.doc.telegram}
                raschEnabled={true}
                raschScore={selectedMockDetail.doc.raschScore}
                grade={selectedMockDetail.doc.grade}
                theta={selectedMockDetail.doc.theta}
                thetaSe={selectedMockDetail.doc.thetaSe}
                isProvisional={selectedMockDetail.doc.isProvisional}
                rawScore={selectedMockDetail.doc.rawScore}
                maxRawScore={selectedMockDetail.doc.maxRawScore}
                correctCount={selectedMockDetail.doc.correctCount}
                incorrectCount={selectedMockDetail.doc.incorrectCount}
                totalQuestions={selectedMockDetail.doc.totalGradedQuestions}
                needsManualReview={selectedMockDetail.doc.needsManualReview}
              />
            ) : (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-sm text-amber-900 dark:text-amber-200">
                {selectedMockDetail.error ||
                  "Natija hozircha e'lon qilinmagan."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
