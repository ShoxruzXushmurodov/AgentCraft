import React, { useState } from 'react';
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react';

interface MockRulesModalProps {
  candidateName: string;
  mockTitle: string;
  durationMinutes: number;
  isStarting: boolean;
  errorMessage: string | null;
  onAgreeAndStart: () => void;
  onCancel: () => void;
}

export const MockRulesModal: React.FC<MockRulesModalProps> = ({
  candidateName,
  mockTitle,
  durationMinutes,
  isStarting,
  errorMessage,
  onAgreeAndStart,
  onCancel,
}) => {
  const [agreed, setAgreed] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mock-rules-title"
      className="fixed inset-0 z-50 bg-[#F7F9F9] dark:bg-[#090F13] overflow-y-auto flex flex-col justify-between p-4 sm:p-6 lg:p-8"
    >
      <div className="max-w-2xl w-full mx-auto my-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 space-y-8">
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-[#0F5257] dark:text-[#5EC2C7]">
            <ShieldAlert className="w-6 h-6 shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold">
              {candidateName} · {mockTitle}
            </span>
          </div>
          <h1
            id="mock-rules-title"
            className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-tight text-balance"
          >
            Mock qoidalari. Diqqat bilan o&apos;qing:
          </h1>
        </div>

        <ol className="space-y-4 text-base sm:text-lg text-slate-800 dark:text-slate-200 leading-relaxed">
          <li className="flex items-start gap-3.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7] tabular-nums shrink-0">
              1.
            </span>
            <span>Sun&apos;iy intellektdan va tashqi manbalardan foydalanish mumkin emas.</span>
          </li>
          <li className="flex items-start gap-3.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7] tabular-nums shrink-0">
              2.
            </span>
            <span>
              Imtihon vaqtida saytdan chiqish taqiqlanadi. Har bir chiqish ogohlantirish sifatida
              yoziladi, <strong>3-marta</strong> chiqishda mock avtomatik topshiriladi.
            </span>
          </li>
          <li className="flex items-start gap-3.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7] tabular-nums shrink-0">
              3.
            </span>
            <span>Screenshot olish, chop etish (Ctrl+P) va nusxalash taqiqlangan.</span>
          </li>
          <li className="flex items-start gap-3.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <span className="font-mono font-bold text-[#0F5257] dark:text-[#5EC2C7] tabular-nums shrink-0">
              4.
            </span>
            <span>
              Umumiy davomiylik:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {durationMinutes} daqiqa
              </strong>{' '}
              (vaqt tugaganda javoblaringiz avtomatik saqlanadi).
            </span>
          </li>
        </ol>

        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm sm:text-base font-medium text-red-700 dark:text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-5">
          <label className="min-h-[48px] flex items-center gap-3.5 cursor-pointer select-none py-1">
            <input
              type="checkbox"
              checked={agreed}
              disabled={isStarting}
              onChange={(e) => setAgreed(e.target.checked)}
              className="w-6 h-6 rounded border-slate-300 dark:border-slate-600 text-[#0F5257] accent-[#0F5257] cursor-pointer shrink-0"
            />
            <span className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Qoidalarga roziman
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              disabled={isStarting}
              onClick={onCancel}
              className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Ortga</span>
            </button>

            <button
              type="button"
              disabled={!agreed || isStarting}
              onClick={onAgreeAndStart}
              className="flex-1 min-h-[52px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-500 disabled:cursor-not-allowed text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Yuklanmoqda...</span>
                </>
              ) : (
                <span>Davom etish</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
