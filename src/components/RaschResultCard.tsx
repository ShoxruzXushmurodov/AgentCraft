import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ChevronDown, ChevronUp, HelpCircle, XCircle } from 'lucide-react';
import type { RaschGradeLabel } from '../../shared/rasch';
import type { MockItemAnalysisEntry } from '../types/mock';

export interface RaschResultCardProps {
  title: string;
  telegram?: string;
  raschEnabled?: boolean;
  raschScore?: number;
  grade?: RaschGradeLabel;
  theta?: number;
  thetaSe?: number;
  isProvisional?: boolean;
  rawScore?: number;
  maxRawScore?: number;
  correctCount?: number;
  incorrectCount?: number;
  totalQuestions?: number;
  rank?: number | null;
  totalParticipants?: number | null;
  itemAnalysis?: MockItemAnalysisEntry[];
  needsManualReview?: boolean;
}

function getGradeStyles(grade?: RaschGradeLabel): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-[#0F5257] text-white border-[#0F5257]';
    case 'B+':
    case 'B':
      return 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#7CD7DC] border-[#B8D4D6] dark:border-[#0F5257]';
    case 'C+':
    case 'C':
      return 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  }
}

export const RaschResultCard: React.FC<RaschResultCardProps> = ({
  title,
  telegram,
  raschEnabled = true,
  raschScore = 0,
  grade = 'Daraja berilmagan',
  theta = 0,
  thetaSe,
  isProvisional = false,
  rawScore,
  maxRawScore,
  correctCount = 0,
  incorrectCount = 0,
  totalQuestions = 0,
  rank,
  totalParticipants,
  itemAnalysis = [],
  needsManualReview = false,
}) => {
  const [showDifficultyDetails, setShowDifficultyDetails] = useState(false);

  const bandSummary = useMemo(() => {
    const easy = { total: 0, correct: 0 };
    const medium = { total: 0, correct: 0 };
    const hard = { total: 0, correct: 0 };
    const unreliable = { total: 0, correct: 0 };

    for (const item of itemAnalysis) {
      if (item.isUngraded) continue;
      if (!item.isReliable) {
        unreliable.total += 1;
        if (item.isCorrect) unreliable.correct += 1;
      } else if (item.difficultyLabel === 'Oson') {
        easy.total += 1;
        if (item.isCorrect) easy.correct += 1;
      } else if (item.difficultyLabel === 'Qiyin') {
        hard.total += 1;
        if (item.isCorrect) hard.correct += 1;
      } else {
        medium.total += 1;
        if (item.isCorrect) medium.correct += 1;
      }
    }
    return { easy, medium, hard, unreliable };
  }, [itemAnalysis]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 text-left">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
            {raschEnabled ? 'Rasch 1PL (IRT) baholash natijasi' : 'Test natijasi'}
          </p>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>
          {telegram && (
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{telegram}</p>
          )}
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span
            className={`px-3 py-1.5 rounded-xl border font-bold text-sm ${getGradeStyles(grade)}`}
          >
            Daraja: {grade}
          </span>
          {(isProvisional || needsManualReview) && (
            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Vaqtinchalik natija
            </span>
          )}
        </div>
      </div>

      {(isProvisional || needsManualReview) && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          {needsManualReview
            ? "Ba'zi yozma savollar yoki esse hali qo'lda tekshirilmagan. Yakuniy natija admin tekshiruvi va kalibratsiyadan so'ng yangilanadi."
            : "Ishtirokchilar soni yetarli kalibratsiya me'yoridan kam bo'lgani uchun bu natija vaqtinchalik hisoblanadi."}
        </div>
      )}

      {/* Primary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/25 border border-[#B8D4D6] dark:border-[#0F5257]">
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {raschEnabled ? 'Rasch standart ball' : 'Ball (0–100)'}
          </p>
          <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0F5257] dark:text-[#7CD7DC] mt-0.5">
            {raschScore}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400"> / 100</span>
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Bilim indeksi (θ)</p>
          <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {theta >= 0 ? `+${theta.toFixed(2)}` : theta.toFixed(2)}
          </p>
          {typeof thetaSe === 'number' && thetaSe > 0 && (
            <p className="text-[11px] font-mono text-slate-500 tabular-nums">±{thetaSe.toFixed(2)} SE</p>
          )}
        </div>

        {typeof rank === 'number' && rank > 0 ? (
          <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Reyting o&apos;rni</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-1.5">
              <Award className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
              <span>#{rank}</span>
              {totalParticipants ? (
                <span className="text-xs font-normal text-slate-500">/ {totalParticipants}</span>
              ) : null}
            </p>
          </div>
        ) : (
          <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">Xom ball</p>
            <p className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {rawScore ?? 0}
              {maxRawScore ? (
                <span className="text-xs font-normal text-slate-500"> / {maxRawScore}</span>
              ) : null}
            </p>
          </div>
        )}
      </div>

      {/* Counts Row */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">To&apos;g&apos;ri</p>
          <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
            {correctCount}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Noto&apos;g&apos;ri</p>
          <p className="text-lg font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-0.5">
            {incorrectCount}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jami savollar</p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {totalQuestions}
          </p>
        </div>
      </div>

      {/* Difficulty Analysis Summary */}
      {itemAnalysis.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Savollarning qiyinlik darajasi tahlili
            </h4>
            <button
              type="button"
              onClick={() => setShowDifficultyDetails((prev) => !prev)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{showDifficultyDetails ? "Ro'yxatni yopish" : 'Batafsil savollar'}</span>
              {showDifficultyDetails ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <p className="font-semibold text-emerald-800 dark:text-emerald-300">Oson savollar</p>
              <p className="font-mono font-bold tabular-nums text-sm mt-0.5">
                {bandSummary.easy.correct} / {bandSummary.easy.total}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <p className="font-semibold text-slate-700 dark:text-slate-200">O&apos;rta savollar</p>
              <p className="font-mono font-bold tabular-nums text-sm mt-0.5">
                {bandSummary.medium.correct} / {bandSummary.medium.total}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
              <p className="font-semibold text-amber-800 dark:text-amber-300">Qiyin savollar</p>
              <p className="font-mono font-bold tabular-nums text-sm mt-0.5">
                {bandSummary.hard.correct} / {bandSummary.hard.total}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <p className="font-semibold text-slate-500 dark:text-slate-400">Kalibrlanmagan</p>
              <p className="font-mono font-bold tabular-nums text-sm mt-0.5">
                {bandSummary.unreliable.correct} / {bandSummary.unreliable.total}
              </p>
            </div>
          </div>

          {showDifficultyDetails && (
            <div className="max-h-64 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {itemAnalysis.map((item) => (
                <div
                  key={item.order}
                  className="px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    {item.isUngraded ? (
                      <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : item.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
                    )}
                    <span className="font-mono font-bold tabular-nums">#{item.order}</span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {item.isUngraded
                        ? 'Tekshirilmoqda'
                        : item.isCorrect
                          ? "To'g'ri"
                          : item.isPartial
                            ? `Qisman (${item.earned}/${item.maxPoints})`
                            : "Noto'g'ri"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-slate-600 dark:text-slate-300">
                      {item.difficultyLabel}
                    </span>
                    {item.isReliable && (
                      <span className="text-slate-400">
                        (b={item.difficultyB >= 0 ? `+${item.difficultyB.toFixed(2)}` : item.difficultyB.toFixed(2)})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
