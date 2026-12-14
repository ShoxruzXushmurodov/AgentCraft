import React from 'react';
import { CheckCircle2, Clock, Ban } from 'lucide-react';
import type { TestStatus } from '../data/questions';

interface StatusScreenProps {
  status: Exclude<TestStatus, 'jarayonda'>;
  candidateName?: string;
  telegram?: string;
  onOpenAdmin: () => void;
}

export const StatusScreen: React.FC<StatusScreenProps> = ({
  status,
  candidateName,
  telegram,
  onOpenAdmin,
}) => {
  const isSubmitted = status === 'topshirildi';
  const isTimeout = status === 'vaqt tugadi';

  return (
    <div className="min-h-screen bg-[#F7F9F9] flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-[#0F5257] whitespace-nowrap shrink-0">
            AgentCraft testi
          </span>
          <span className="text-sm text-slate-500 whitespace-nowrap">
            Test yakunlandi
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            {isSubmitted && (
              <CheckCircle2 className="w-8 h-8 text-[#0F5257] shrink-0" aria-hidden="true" />
            )}
            {isTimeout && (
              <Clock className="w-8 h-8 text-amber-600 shrink-0" aria-hidden="true" />
            )}
            {!isSubmitted && !isTimeout && (
              <Ban className="w-8 h-8 text-red-600 shrink-0" aria-hidden="true" />
            )}

            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
              {isSubmitted && 'Test muvaffaqiyatli topshirildi'}
              {isTimeout && 'Vaqt tugadi'}
              {!isSubmitted && !isTimeout && 'Siz saytdan chiqqaningiz uchun test bekor qilindi'}
            </h1>
          </div>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            {isSubmitted &&
              "Barcha javoblaringiz tizimga saqlandi. Jamoa ma'lumotlarni ko'rib chiqib, Telegram orqali siz bilan bog'lanadi."}
            {isTimeout &&
              "Ajratilgan 15:00 daqiqa yakunlandi. Shu paytgacha belgilangan javoblaringiz avtomatik tarzda saqlandi."}
            {!isSubmitted &&
              !isTimeout &&
              "Test jarayonida boshqa sahifa yoki ilovaga o'tganingiz sababli test to'xtatildi va joriy javoblaringiz saqlandi. Qayta topshirish imkoniyati mavjud emas."}
          </p>

          {(candidateName || telegram) && (
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              {candidateName && <span className="font-medium text-slate-800">{candidateName}</span>}
              {candidateName && telegram && <span aria-hidden="true">·</span>}
              {telegram && <span className="font-mono">{telegram}</span>}
            </div>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm text-slate-500">
            AgentCraft jamoasi · Test yopiq
          </span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[48px] px-3 text-xs sm:text-sm font-medium text-slate-500 hover:text-[#0F5257] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin panel
          </button>
        </div>
      </footer>
    </div>
  );
};
