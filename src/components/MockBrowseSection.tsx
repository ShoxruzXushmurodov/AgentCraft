import React, { useState } from 'react';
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
  Radio,
  Search,
  X,
} from 'lucide-react';
import { VALIDATION_LIMITS } from '../data/questions';
import { fetchMockPublicResult } from '../mockFirebase';
import type { MockPublicResult, MockSubject, MockTest } from '../types/mock';
import { getMockSubmissionLock } from '../utils/mockStorage';

interface MockBrowseSectionProps {
  subjects: MockSubject[];
  mocks: MockTest[];
  selectedSubjectId: string | null;
  onSelectSubject: (subjectId: string | null) => void;
  onStartMock: (mock: MockTest) => void;
  onBackToHome: () => void;
}

function getEffectiveMockStatus(mock: MockTest): {
  key: 'upcoming' | 'live' | 'closed';
  label: string;
  className: string;
} {
  if (mock.status === 'closed') {
    return {
      key: 'closed',
      label: 'Yopilgan',
      className:
        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    };
  }
  if (mock.mode === 'mashq') {
    return {
      key: 'live',
      label: 'Boshlangan',
      className:
        'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]',
    };
  }
  const now = Date.now();
  if (mock.status === 'live') {
    const startMs = mock.liveStartedAtMs ?? mock.startsAtMs ?? now;
    const endMs = startMs + mock.durationMinutes * 60_000;
    if (now >= endMs) {
      return {
        key: 'closed',
        label: 'Yopilgan',
        className:
          'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
      };
    }
    return {
      key: 'live',
      label: 'Boshlangan',
      className:
        'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]',
    };
  }
  if (mock.startsAtMs && now >= mock.startsAtMs) {
    const endMs = mock.startsAtMs + mock.durationMinutes * 60_000;
    if (now >= endMs) {
      return {
        key: 'closed',
        label: 'Yopilgan',
        className:
          'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700',
      };
    }
    return {
      key: 'live',
      label: 'Boshlangan',
      className:
        'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7] border-[#B8D4D6] dark:border-[#0F5257]',
    };
  }
  return {
    key: 'upcoming',
    label: 'Kutilmoqda',
    className:
      'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  };
}

function formatStartDate(ms?: number | null): string {
  if (!ms) return 'Istalgan vaqtda';
  return new Date(ms).toLocaleString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const MockBrowseSection: React.FC<MockBrowseSectionProps> = ({
  subjects,
  mocks,
  selectedSubjectId,
  onSelectSubject,
  onStartMock,
  onBackToHome,
}) => {
  const [lookupMock, setLookupMock] = useState<MockTest | null>(null);
  const [lookupTelegram, setLookupTelegram] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<MockPublicResult | null>(null);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId) ?? null;
  const subjectMocks = activeSubject
    ? mocks.filter((m) => m.subjectId === activeSubject.id && m.status !== 'draft')
    : [];

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupMock) return;
    const cleanTg = lookupTelegram.trim();
    if (!VALIDATION_LIMITS.TELEGRAM_REGEX.test(cleanTg)) {
      setLookupError("Telegram username @ bilan boshlanishi kerak (masalan: @username).");
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await fetchMockPublicResult(lookupMock.id, cleanTg);
      if (!res) {
        setLookupError("Bu username bo'yicha e'lon qilingan natija topilmadi.");
      } else {
        setLookupResult(res);
      }
    } catch {
      setLookupError("Natijani tekshirishda xatolik yuz berdi.");
    } finally {
      setLookupLoading(false);
    }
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
            const statusInfo = getEffectiveMockStatus(mock);
            const localLock = getMockSubmissionLock(mock.id);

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
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${statusInfo.className}`}
                    >
                      {statusInfo.label}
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
                          ? `Boshlanish: ${formatStartDate(mock.startsAtMs)}`
                          : 'Boshlanish: Istalgan vaqtda'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono tabular-nums">
                        Davomiyligi: {mock.durationMinutes} daqiqa
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {localLock ? (
                    <div className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" />
                      <span>Topshirilgan ({localLock.telegram})</span>
                    </div>
                  ) : statusInfo.key === 'closed' ? (
                    <div className="min-h-[48px] px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold text-sm flex items-center justify-center">
                      Mock yopilgan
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
                        {statusInfo.key === 'upcoming'
                          ? "Kutish xonasiga kirish"
                          : "Mockni boshlash"}
                      </span>
                    </button>
                  )}

                  {mock.resultsPublished && (
                    <button
                      type="button"
                      onClick={() => {
                        setLookupMock(mock);
                        setLookupTelegram(localLock?.telegram ?? '');
                        setLookupResult(null);
                        setLookupError(null);
                      }}
                      className="w-full min-h-[48px] px-5 py-2.5 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Award className="w-4 h-4" aria-hidden="true" />
                      <span>Natijani ko&apos;rish</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Published Result Lookup Modal */}
      {lookupMock && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
                  E&apos;lon qilingan natija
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
              <div className="p-5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/30 border border-[#B8D4D6] dark:border-[#0F5257] space-y-3">
                <p className="text-sm font-mono text-slate-600 dark:text-slate-300">
                  {lookupResult.telegram}
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Jami ball</p>
                    <p className="text-3xl font-bold font-mono tabular-nums text-[#0F5257] dark:text-[#5EC2C7]">
                      {lookupResult.totalScore}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">O&apos;rni</p>
                    <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      #{lookupResult.rank}{' '}
                      <span className="text-sm font-normal text-slate-500">
                        / {lookupResult.totalParticipants}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
