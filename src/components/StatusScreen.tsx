import React from 'react';
import { ArrowLeft, Ban, CheckCircle2, Clock, FileDown, ListChecks } from 'lucide-react';
import { QUESTIONS } from '../data/questions';
import { downloadTestResultPdf } from '../utils/pdfExport';
import type { StoredTestLock } from '../utils/storage';

interface StatusScreenProps {
  lockData: StoredTestLock;
  footerText: string;
  onBackToHome: () => void;
  onGoToTests: () => void;
}

export const StatusScreen: React.FC<StatusScreenProps> = ({
  lockData,
  footerText,
  onBackToHome,
  onGoToTests,
}) => {
  const { status, name, telegram, testTitle } = lockData;
  const isSubmitted = status === 'topshirildi';
  const isTimeout = status === 'vaqt tugadi';

  const handleDownloadPdf = () => {
    const questionsList =
      lockData.questions && lockData.questions.length > 0 ? lockData.questions : [...QUESTIONS];
    downloadTestResultPdf({
      name: lockData.name,
      age: lockData.age,
      telegram: lockData.telegram,
      region: lockData.region,
      district: lockData.district,
      testTitle: lockData.testTitle || 'AgentCraft testi',
      status: lockData.status,
      answers: lockData.answers || '-'.repeat(questionsList.length),
      questions: questionsList,
      warnings: lockData.warnings ?? [],
      startedAtMs: lockData.startedAtMs,
      finishedAtMs: lockData.finishedAtMs,
      footerText,
    });
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-6">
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

      <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          {isSubmitted && (
            <CheckCircle2
              className="w-8 h-8 text-[#0F5257] dark:text-[#5EC2C7] shrink-0"
              aria-hidden="true"
            />
          )}
          {isTimeout && (
            <Clock className="w-8 h-8 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
          )}
          {!isSubmitted && !isTimeout && (
            <Ban className="w-8 h-8 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
          )}

          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              {testTitle}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {isSubmitted && 'Test muvaffaqiyatli topshirildi'}
              {isTimeout && 'Vaqt tugadi'}
              {!isSubmitted && !isTimeout && 'Siz saytdan chiqqaningiz uchun test bekor qilindi'}
            </h1>
          </div>
        </div>

        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
          {isSubmitted &&
            "Barcha javoblaringiz tizimga saqlandi. Jamoa ma'lumotlarni ko'rib chiqib, Telegram orqali siz bilan bog'lanadi."}
          {isTimeout &&
            "Ajratilgan vaqt yakunlandi. Shu paytgacha belgilangan javoblaringiz avtomatik tarzda saqlandi."}
          {!isSubmitted &&
            !isTimeout &&
            "Test jarayonida boshqa sahifa yoki ilovaga o'tganingiz sababli test to'xtatildi va joriy javoblaringiz saqlandi. Ushbu testni qayta topshirish imkoniyati mavjud emas."}
        </p>

        {(name || telegram) && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            {name && (
              <span className="font-medium text-slate-800 dark:text-slate-200">{name}</span>
            )}
            {name && telegram && <span aria-hidden="true">·</span>}
            {telegram && <span className="font-mono">{telegram}</span>}
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <FileDown className="w-5 h-5" aria-hidden="true" />
            <span>Natijani PDF yuklab olish</span>
          </button>

          <button
            type="button"
            onClick={onGoToTests}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ListChecks className="w-4 h-4" aria-hidden="true" />
            <span>Testlar bo&apos;limi</span>
          </button>
        </div>
      </div>
    </div>
  );
};
