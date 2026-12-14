import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  type Timestamp,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  QUESTIONS,
  type AnswerLetter,
  type TestStatus,
} from '../data/questions';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type ResultDocument,
} from '../firebase';

interface AdminPanelProps {
  onBackToHome: () => void;
}

type StatusFilter = 'all' | TestStatus;

const STATUS_META: Record<
  TestStatus,
  { label: string; className: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  topshirildi: {
    label: 'Topshirildi',
    className: 'bg-[#EAF3F3] text-[#0F5257] border-[#B8D4D6]',
    Icon: CheckCircle2,
  },
  'vaqt tugadi': {
    label: 'Vaqt tugadi',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  'chiqib ketgan': {
    label: 'Chiqib ketgan',
    className: 'bg-red-50 text-red-800 border-red-200',
    Icon: Ban,
  },
  jarayonda: {
    label: 'Jarayonda',
    className: 'bg-slate-100 text-slate-700 border-slate-300',
    Icon: Loader2,
  },
};

function formatTimestampUz(ts: Timestamp | null): string {
  if (!ts) return '—';
  const date = ts.toDate();
  return date.toLocaleString('uz-UZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatDurationSpent(startedAt: Timestamp | null, finishedAt: Timestamp | null): string {
  if (!startedAt || !finishedAt) return '—';
  const diffSec = Math.max(0, Math.round((finishedAt.toMillis() - startedAt.toMillis()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBackToHome }) => {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [results, setResults] = useState<ResultDocument[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedCandidate, setSelectedCandidate] = useState<ResultDocument | null>(null);

  const isAuthorizedAdmin = Boolean(
    currentUser && currentUser.email === ADMIN_EMAIL && currentUser.emailVerified === true
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (user.email === ADMIN_EMAIL && user.emailVerified) {
          setCurrentUser(user);
          setAuthError(null);
        } else {
          setAuthError("Ruxsat yo'q");
          setCurrentUser(null);
          await signOut(auth);
        }
      } else {
        setCurrentUser(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadResults = useCallback(async () => {
    if (!authReady || !isAuthorizedAdmin) return;
    setIsLoadingData(true);
    setDataError(null);
    const path = 'results';
    try {
      const q = query(collection(db, path), orderBy('startedAt', 'desc'), limit(300));
      const snapshot = await getDocs(q);
      const list: ResultDocument[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          name: String(data.name ?? ''),
          age: Number(data.age ?? 0),
          telegram: String(data.telegram ?? ''),
          region: String(data.region ?? ''),
          district: String(data.district ?? ''),
          answers: String(data.answers ?? '--------------------'),
          status: (data.status as TestStatus) ?? 'jarayonda',
          startedAt: (data.startedAt as Timestamp | null) ?? null,
          finishedAt: (data.finishedAt as Timestamp | null) ?? null,
          warnings: Array.isArray(data.warnings) ? data.warnings.map(String) : [],
        };
      });
      setResults(list);
    } catch (error) {
      setDataError("Ma'lumotlarni yuklashda xatolik yuz berdi.");
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setIsLoadingData(false);
    }
  }, [authReady, isAuthorizedAdmin]);

  useEffect(() => {
    if (authReady && isAuthorizedAdmin) {
      void loadResults();
    }
  }, [authReady, isAuthorizedAdmin, loadResults]);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL || !cred.user.emailVerified) {
        await signOut(auth);
        setAuthError("Ruxsat yo'q");
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError("Google orqali kirishda xatolik yuz berdi.");
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setResults([]);
    setSelectedCandidate(null);
    onBackToHome();
  };

  const filteredResults = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();
    return results.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!queryLower) return true;
      return (
        item.name.toLowerCase().includes(queryLower) ||
        item.telegram.toLowerCase().includes(queryLower)
      );
    });
  }, [results, searchTerm, statusFilter]);

  const counts = useMemo(() => {
    return results.reduce(
      (acc, item) => {
        acc.total += 1;
        acc[item.status] += 1;
        return acc;
      },
      {
        total: 0,
        topshirildi: 0,
        'vaqt tugadi': 0,
        'chiqib ketgan': 0,
        jarayonda: 0,
      }
    );
  }, [results]);

  const handleDownloadCsv = () => {
    const headers = [
      'Ism va familiya',
      'Yosh',
      'Telegram',
      'Viloyat',
      'Tuman / Shahar',
      'Holat',
      'Boshlangan sana',
      'Sarflangan vaqt',
      'Ogohlantirishlar soni',
      'Ogohlantirishlar',
      'Javoblar kodi',
      ...QUESTIONS.map((q) => `S${q.id}: ${q.text}`),
    ];

    const rows = filteredResults.map((item) => {
      const answerCells = QUESTIONS.map((q, idx) => {
        const ch = item.answers[idx] ?? '-';
        if (ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D') {
          return `${ch}: ${q.options[ch as AnswerLetter]}`;
        }
        return 'Javob berilmagan (-)';
      });

      return [
        item.name,
        item.age,
        item.telegram,
        item.region,
        item.district,
        item.status,
        formatTimestampUz(item.startedAt),
        formatDurationSpent(item.startedAt, item.finishedAt),
        item.warnings.length,
        item.warnings.join(' | '),
        item.answers,
        ...answerCells,
      ].map(escapeCsvCell);
    });

    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `agentcraft-natijalar-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F9F9] flex items-center justify-center p-4">
        <div className="flex items-center gap-3 text-slate-600 text-base font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-[#0F5257]" aria-hidden="true" />
          <span>Tekshirilmoqda...</span>
        </div>
      </div>
    );
  }

  if (!isAuthorizedAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F9F9] flex flex-col justify-between p-4 sm:p-6">
        <div className="max-w-md w-full mx-auto my-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0F5257]">AgentCraft testi</p>
            <h1 className="text-2xl font-bold text-slate-900">Admin panel</h1>
            <p className="text-base text-slate-600 leading-relaxed">
              Natijalarni ko&apos;rish uchun ruxsat etilgan Google akkaunti bilan kiring.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-3 text-red-800"
            >
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
              <span className="text-base font-semibold">{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleLogin()}
              className="w-full min-h-[52px] px-6 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Kirilmoqda...</span>
                </>
              ) : (
                <span>Google bilan kirish</span>
              )}
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Bosh sahifaga qaytish</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F9F9] flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-lg sm:text-xl font-bold text-[#0F5257] whitespace-nowrap">
              AgentCraft Admin
            </span>
            <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
              ·
            </span>
            <span className="text-sm text-slate-500 truncate hidden sm:inline">
              {currentUser?.email}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadResults()}
              disabled={isLoadingData}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Yangilash</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={filteredResults.length === 0}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:bg-slate-300 disabled:text-slate-500 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>CSV yuklab olish</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-slate-700 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Chiqish</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Summary Counts Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs sm:text-sm text-slate-500 font-medium">Jami arizalar</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {counts.total}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs sm:text-sm text-[#0F5257] font-medium">Topshirildi</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {counts.topshirildi}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs sm:text-sm text-amber-700 font-medium">Vaqt tugadi</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {counts['vaqt tugadi']}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs sm:text-sm text-red-700 font-medium">Chiqib ketgan</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {counts['chiqib ketgan']}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
            <p className="text-xs sm:text-sm text-slate-600 font-medium">Jarayonda</p>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1">
              {counts.jarayonda}
            </p>
          </div>
        </section>

        {/* Search & Status Filters */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ism yoki @username bo'yicha qidirish..."
              className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
            {(
              [
                { value: 'all', label: 'Barchasi' },
                { value: 'topshirildi', label: 'Topshirildi' },
                { value: 'vaqt tugadi', label: 'Vaqt tugadi' },
                { value: 'chiqib ketgan', label: 'Chiqib ketgan' },
                { value: 'jarayonda', label: 'Jarayonda' },
              ] as { value: StatusFilter; label: string }[]
            ).map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#0F5257] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {dataError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-base font-medium"
          >
            {dataError}
          </div>
        )}

        {/* Applicants List */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {isLoadingData ? (
            <div className="p-12 flex items-center justify-center gap-3 text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-[#0F5257]" aria-hidden="true" />
              <span className="text-base font-medium">Arizachilar yuklanmoqda...</span>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="text-lg font-semibold text-slate-900">Natijalar topilmadi</p>
              <p className="text-base text-slate-500">
                Hozircha bu mezon bo&apos;yicha arizachilar mavjud emas.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3.5 px-4">Ism va familiya</th>
                      <th className="py-3.5 px-3">Yosh</th>
                      <th className="py-3.5 px-4">Telegram</th>
                      <th className="py-3.5 px-4">Viloyat / Tuman</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Sana</th>
                      <th className="py-3.5 px-4 text-right">Sarflangan vaqt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredResults.map((item) => {
                      const meta = STATUS_META[item.status] ?? STATUS_META.jarayonda;
                      const StatusIcon = meta.Icon;
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedCandidate(item)}
                              className="min-h-[44px] font-semibold text-[#0F5257] hover:underline text-left cursor-pointer"
                            >
                              {item.name}
                            </button>
                            {item.warnings.length > 0 && (
                              <span className="ml-2 text-xs font-medium text-red-700">
                                ({item.warnings.length} ogohlantirish)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-3 font-mono tabular-nums text-slate-700">
                            {item.age}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700">
                            {item.telegram}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700">
                            <div>{item.region}</div>
                            <div className="text-xs text-slate-500">{item.district}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${meta.className}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{meta.label}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                            {formatTimestampUz(item.startedAt)}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-slate-900 font-semibold text-right whitespace-nowrap">
                            {formatDurationSpent(item.startedAt, item.finishedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile / Tablet Cards */}
              <div className="lg:hidden divide-y divide-slate-200">
                {filteredResults.map((item) => {
                  const meta = STATUS_META[item.status] ?? STATUS_META.jarayonda;
                  const StatusIcon = meta.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCandidate(item)}
                      className="w-full text-left p-4 hover:bg-slate-50 transition-colors space-y-2.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-bold text-[#0F5257]">{item.name}</p>
                          <p className="text-sm font-mono text-slate-600 mt-0.5">
                            {item.telegram} · <span className="tabular-nums">{item.age} yosh</span>
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${meta.className}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <div className="text-sm text-slate-600">
                        {item.region} · {item.district}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
                        <span>{formatTimestampUz(item.startedAt)}</span>
                        <span>
                          Vaqt: {formatDurationSpent(item.startedAt, item.finishedAt)}
                        </span>
                      </div>

                      {item.warnings.length > 0 && (
                        <p className="text-xs font-semibold text-red-700">
                          Ogohlantirishlar: {item.warnings.length} ta
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Candidate Detail Modal / Drawer */}
      {selectedCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="candidate-detail-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-0 sm:p-4 lg:p-6"
        >
          <div className="w-full h-full sm:h-auto sm:max-h-[90vh] max-w-4xl bg-white sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-white">
              <div className="min-w-0">
                <h2
                  id="candidate-detail-title"
                  className="text-xl sm:text-2xl font-bold text-slate-900 truncate"
                >
                  {selectedCandidate.name}
                </h2>
                <p className="text-sm text-slate-600 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="font-mono">{selectedCandidate.telegram}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedCandidate.age} yosh</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedCandidate.region}, {selectedCandidate.district}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setSelectedCandidate(null)}
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Summary Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Holat</p>
                  <p className="text-base font-bold text-slate-900 mt-0.5">
                    {STATUS_META[selectedCandidate.status]?.label ?? selectedCandidate.status}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Boshlangan sana</p>
                  <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                    {formatTimestampUz(selectedCandidate.startedAt)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-xs text-slate-500 font-medium">Sarflangan vaqt</p>
                  <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                    {formatDurationSpent(
                      selectedCandidate.startedAt,
                      selectedCandidate.finishedAt
                    )}
                  </p>
                </div>
              </div>

              {/* Warnings */}
              <div className="space-y-2">
                <h3 className="text-base font-bold text-slate-900">
                  Ogohlantirishlar ({selectedCandidate.warnings.length})
                </h3>
                {selectedCandidate.warnings.length === 0 ? (
                  <p className="text-sm text-slate-500">Ogohlantirishlar qayd etilmagan.</p>
                ) : (
                  <ul className="space-y-2">
                    {selectedCandidate.warnings.map((warning, idx) => (
                      <li
                        key={idx}
                        className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
                      >
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{warning}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* 20 Questions & Full Chosen Option Text */}
              <div className="space-y-3">
                <h3 className="text-base font-bold text-slate-900">
                  20 ta savol va tanlangan javoblar
                </h3>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {QUESTIONS.map((q, index) => {
                    const ch = selectedCandidate.answers[index] ?? '-';
                    const isAnswered = ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D';
                    const optionText = isAnswered
                      ? q.options[ch as AnswerLetter]
                      : 'Javob berilmagan';

                    return (
                      <div key={q.id} className="p-4 space-y-1.5">
                        <p className="text-xs font-medium text-slate-500">
                          {q.id}. {q.group}
                        </p>
                        <p className="text-sm sm:text-base font-semibold text-slate-900">
                          {q.text}
                        </p>
                        <div className="pt-1 flex items-start gap-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-xs font-bold shrink-0 ${
                              isAnswered
                                ? 'bg-[#0F5257] text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {ch}
                          </span>
                          <span
                            className={`text-sm sm:text-base ${
                              isAnswered ? 'text-slate-800 font-medium' : 'text-slate-400 italic'
                            }`}
                          >
                            {optionText}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
