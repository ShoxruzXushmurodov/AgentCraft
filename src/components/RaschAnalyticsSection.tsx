import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, BarChart3, CheckCircle2, RefreshCw, Sliders } from 'lucide-react';
import {
  DEFAULT_RASCH_CONFIG,
  normalizeRaschConfig,
  type RaschConfig,
} from '../../shared/rasch';
import {
  fetchMockCalibration,
  requestServerRaschCalibrate,
  type ServerCalibrationResponse,
} from '../mockFirebase';
import type { MockCalibrationDoc, MockTest } from '../types/mock';

interface RaschAnalyticsSectionProps {
  mock: MockTest;
  onCalibrated: (res: ServerCalibrationResponse) => Promise<void> | void;
  onNotify: (msg: string) => void;
}

export const RaschAnalyticsSection: React.FC<RaschAnalyticsSectionProps> = ({
  mock,
  onCalibrated,
  onNotify,
}) => {
  const [calibration, setCalibration] = useState<MockCalibrationDoc | null>(null);
  const [loadingCal, setLoadingCal] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [showConfig, setShowConfig] = useState(false);

  const [config, setConfig] = useState<RaschConfig>(() =>
    normalizeRaschConfig(mock.raschConfig ?? DEFAULT_RASCH_CONFIG)
  );

  useEffect(() => {
    setConfig(normalizeRaschConfig(mock.raschConfig ?? DEFAULT_RASCH_CONFIG));
    setLoadingCal(true);
    let active = true;
    void fetchMockCalibration(mock.id)
      .then((doc) => {
        if (!active) return;
        setCalibration(doc);
        if (doc) {
          setConfig(
            normalizeRaschConfig({
              enabled: doc.enabled,
              scaleMean: doc.scaleMean,
              scaleSlope: doc.scaleSlope,
              minSampleSize: doc.minSampleSize,
              thresholds: doc.thresholds,
            })
          );
        }
      })
      .finally(() => {
        if (active) setLoadingCal(false);
      });
    return () => {
      active = false;
    };
  }, [mock.id, mock.raschConfig]);

  const handleRunCalibration = async (publishResults: boolean) => {
    setRecalculating(true);
    try {
      const res = await requestServerRaschCalibrate({
        mockId: mock.id,
        raschConfig: config,
        publishResults,
      });
      setCalibration(res.calibration);
      await onCalibrated(res);
      onNotify(
        publishResults
          ? "Rasch 1PL kalibratsiya yakunlandi va natijalar e'lon qilindi!"
          : 'Natijalar Rasch 1PL modeli asosida qayta hisoblandi.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kalibratsiyada xatolik.';
      onNotify(msg);
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#0F5257] dark:text-[#5EC2C7]">
            <Activity className="w-5 h-5" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Rasch 1PL (IRT) Kalibratsiya va Statistika
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Savollar qiyinligi (b), qobiliyat indeksi (θ), test ishonchliligi va 0–100 standart shkalasi serverda hisoblanadi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowConfig((p) => !p)}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>{showConfig ? 'Sozlamalarni yopish' : 'Rasch sozlamalari'}</span>
          </button>

          <button
            type="button"
            disabled={recalculating}
            onClick={() => void handleRunCalibration(false)}
            className="min-h-[44px] px-4 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${recalculating ? 'animate-spin' : ''}`} />
            <span>
              {recalculating ? 'Hisoblanmoqda...' : 'Natijalarni qayta hisoblash'}
            </span>
          </button>

          <button
            type="button"
            disabled={recalculating}
            onClick={() => void handleRunCalibration(true)}
            className="min-h-[44px] px-5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Hisoblash va e&apos;lon qilish</span>
          </button>
        </div>
      </div>

      {/* Config Panel */}
      {showConfig && (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
                className="w-5 h-5 accent-[#0F5257] cursor-pointer"
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Ushbu mock uchun Rasch 1PL modelini yoqish
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Shkala markazi (θ = 0 uchun ball)
              </label>
              <input
                type="number"
                step="1"
                value={config.scaleMean}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, scaleMean: Number(e.target.value) || 50 }))
                }
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Shkala koeffitsiyenti (har +1 θ uchun)
              </label>
              <input
                type="number"
                step="0.5"
                min={1}
                value={config.scaleSlope}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, scaleSlope: Math.max(1, Number(e.target.value) || 10) }))
                }
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Minimal ishonchli namuna (ishtirokchilar)
              </label>
              <input
                type="number"
                min={2}
                max={1000}
                value={config.minSampleSize}
                onChange={(e) =>
                  setConfig((p) => ({
                    ...p,
                    minSampleSize: Math.max(2, Number(e.target.value) || 10),
                  }))
                }
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Sertifikat daraja chegaralari (0–100 shkalada)
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {(
                [
                  { key: 'c', label: 'C' },
                  { key: 'cPlus', label: 'C+' },
                  { key: 'b', label: 'B' },
                  { key: 'bPlus', label: 'B+' },
                  { key: 'a', label: 'A' },
                  { key: 'aPlus', label: 'A+' },
                ] as const
              ).map((item) => (
                <div key={item.key}>
                  <label className="block text-xs font-semibold mb-1">{item.label}</label>
                  <input
                    type="number"
                    step="0.5"
                    value={config.thresholds[item.key]}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        thresholds: {
                          ...p.thresholds,
                          [item.key]: Number(e.target.value) || 0,
                        },
                      }))
                    }
                    className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Calibration Summary Cards */}
      {loadingCal ? (
        <p className="text-sm text-slate-500">Kalibratsiya ma&apos;lumotlari yuklanmoqda...</p>
      ) : !calibration ? (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300">
          Hali serverda Rasch kalibratsiyasi o&apos;tkazilmagan. Ishtirokchilar natijalarini hisoblash uchun{' '}
          <strong>&quot;Natijalarni qayta hisoblash&quot;</strong> tugmasini bosing.
        </div>
      ) : (
        <>
          {calibration.isProvisional && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Hozircha <strong>{calibration.participantCount}</strong> nafar topshirgan ishtirokchi bor
                (ishonchli kalibratsiya uchun kamida <strong>{calibration.minSampleSize}</strong> nafar kerak).
                Natijalar <strong>vaqtinchalik</strong> deb belgilangan va kam javobli savollar qiyinligi cheklangan.
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Kalibratsiya holati</p>
              <p className="text-sm font-bold mt-1 text-slate-900 dark:text-slate-100">
                {!calibration.enabled
                  ? "O'chirilgan"
                  : calibration.isProvisional
                    ? 'Vaqtinchalik'
                    : 'Kalibrlangan'}
              </p>
              <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                {calibration.participantCount} ishtirokchi
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Person Separation Reliability</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1 text-[#0F5257] dark:text-[#5EC2C7]">
                {calibration.personReliability.toFixed(2)}
              </p>
              <p className="text-[11px] text-slate-500">0.70+ yaxshi ishonchlilik</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">Kronbax alfasi (α)</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-slate-100">
                {calibration.cronbachAlpha.toFixed(2)}
              </p>
              <p className="text-[11px] text-slate-500">Ichki muvofiqlik</p>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500">O&apos;rtacha qobiliyat (θ ± SD)</p>
              <p className="text-lg font-bold font-mono tabular-nums mt-1 text-slate-900 dark:text-slate-100">
                {calibration.meanTheta >= 0 ? `+${calibration.meanTheta.toFixed(2)}` : calibration.meanTheta.toFixed(2)}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ±{calibration.sdTheta.toFixed(2)}
                </span>
              </p>
            </div>
          </div>

          {/* Item Difficulty Table */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <BarChart3 className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" />
              <span>Savollarning Rasch qiyinlik parametrlari ({calibration.itemStats.length} ta)</span>
            </div>

            <div className="max-h-80 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-2.5 px-3">Savol</th>
                    <th className="py-2.5 px-3">Javoblar</th>
                    <th className="py-2.5 px-3">To&apos;g&apos;ri</th>
                    <th className="py-2.5 px-3">Foiz</th>
                    <th className="py-2.5 px-3">Qiyinlik (b)</th>
                    <th className="py-2.5 px-3">SE</th>
                    <th className="py-2.5 px-3">Holat / Baho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {calibration.itemStats.map((st) => (
                    <tr key={st.questionId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-mono font-bold tabular-nums">#{st.order}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{st.responseCount}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{st.correctCount}</td>
                      <td className="py-2 px-3 font-mono tabular-nums">{st.correctRate}%</td>
                      <td className="py-2 px-3 font-mono font-bold tabular-nums text-[#0F5257] dark:text-[#5EC2C7]">
                        {st.difficultyB >= 0 ? `+${st.difficultyB.toFixed(2)}` : st.difficultyB.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-500">
                        {st.standardError.toFixed(2)}
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`text-xs font-semibold ${
                            !st.isReliable
                              ? 'text-amber-700 dark:text-amber-400'
                              : st.difficultyLabel === 'Qiyin'
                                ? 'text-red-600 dark:text-red-400'
                                : st.difficultyLabel === 'Oson'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {st.difficultyLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
