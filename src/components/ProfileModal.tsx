import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  LogOut,
  Save,
  User,
  X,
} from 'lucide-react';
import {
  signOutUserAccount,
  updateUserProfile,
  type UserAccount,
} from '../accountFirebase';
import { UZBEKISTAN_REGIONS, VALIDATION_LIMITS } from '../data/questions';

interface ProfileModalProps {
  account: UserAccount;
  onUpdated: (nextAccount: UserAccount) => void;
  onSignedOut: () => void;
  onOpenMyResults: () => void;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  account,
  onUpdated,
  onSignedOut,
  onOpenMyResults,
  onClose,
}) => {
  const [name, setName] = useState(account.name);
  const [age, setAge] = useState(String(account.age || ''));
  const [region, setRegion] = useState(account.region);
  const [district, setDistrict] = useState(account.district);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(false);

    const cleanName = name.trim().replace(/\s+/g, ' ');
    const words = cleanName.split(' ').filter((w) => w.length >= 2);
    if (
      cleanName.length < VALIDATION_LIMITS.NAME_MIN ||
      cleanName.length > VALIDATION_LIMITS.NAME_MAX ||
      words.length < 2
    ) {
      setSaveError("Ism va familiyangizni to'liq kiriting (kamida 2 so'z).");
      return;
    }

    const parsedAge = Number(age.trim());
    if (
      !age.trim() ||
      !Number.isInteger(parsedAge) ||
      parsedAge < VALIDATION_LIMITS.AGE_MIN ||
      parsedAge > VALIDATION_LIMITS.AGE_MAX
    ) {
      setSaveError("Yoshingizni to'g'ri kiriting.");
      return;
    }

    if (!region || !UZBEKISTAN_REGIONS.includes(region)) {
      setSaveError("O'zbekiston viloyatlaridan birini tanlang.");
      return;
    }

    const cleanDistrict = district.trim().replace(/\s+/g, ' ');
    if (
      cleanDistrict.length < VALIDATION_LIMITS.DISTRICT_MIN ||
      cleanDistrict.length > VALIDATION_LIMITS.DISTRICT_MAX
    ) {
      setSaveError('Tuman yoki shahar nomini kiriting.');
      return;
    }

    setIsSaving(true);
    try {
      await updateUserProfile(account.username, {
        name: cleanName,
        age: parsedAge,
        region,
        district: cleanDistrict,
      });
      onUpdated({
        ...account,
        name: cleanName,
        age: parsedAge,
        region,
        district: cleanDistrict,
      });
      setSaveSuccess(true);
    } catch {
      setSaveError("Profil ma'lumotlarini saqlashda xatolik yuz berdi.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutUserAccount();
      onSignedOut();
    } catch {
      setSaveError("Chiqishda xatolik yuz berdi.");
      setIsSigningOut(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/40 text-[#0F5257] dark:text-[#5EC2C7] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="profile-modal-title"
                className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                Profil
              </h2>
              <p className="text-sm font-mono text-[#0F5257] dark:text-[#5EC2C7] truncate">
                {account.telegram}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenMyResults();
          }}
          className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/30 border border-[#B8D4D6] dark:border-[#0F5257] text-[#0F5257] dark:text-[#7CD7DC] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <Award className="w-4 h-4" aria-hidden="true" />
          <span>Mening natijalarim sahifasini ochish</span>
        </button>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Telegram username (o&apos;zgartirilmaydi)
            </label>
            <input
              type="text"
              value={account.telegram}
              disabled
              readOnly
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/70 text-slate-500 dark:text-slate-400 font-mono cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="profile-name"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Ism va familiya
              </label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-age"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Yosh
              </label>
              <input
                id="profile-age"
                type="number"
                inputMode="numeric"
                min={VALIDATION_LIMITS.AGE_MIN}
                max={VALIDATION_LIMITS.AGE_MAX}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-region"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Viloyat
              </label>
              <select
                id="profile-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Viloyatni tanlang</option>
                {UZBEKISTAN_REGIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-district"
                className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Tuman yoki shahar
              </label>
              <input
                id="profile-district"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm font-medium text-red-700 dark:text-red-300"
            >
              {saveError}
            </div>
          )}

          {saveSuccess && (
            <div className="p-3.5 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/30 border border-[#B8D4D6] dark:border-[#0F5257] text-sm font-semibold text-[#0F5257] dark:text-[#7CD7DC] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Profil ma&apos;lumotlari saqlandi.</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:opacity-60 text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Saqlanmoqda...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>Saqlash</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
          {!confirmSignOut ? (
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50/60 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Chiqish</span>
            </button>
          ) : (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-3">
              <div className="flex items-start gap-2.5 text-red-900 dark:text-red-200">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <p className="text-sm font-medium leading-snug">
                  Akkauntdan chiqishni tasdiqlaysizmi? Qurilmadagi bog&apos;lanish va saqlangan
                  holatlar o&apos;chiriladi.
                </p>
              </div>
              <div className="flex flex-col-reverse sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => setConfirmSignOut(false)}
                  className="flex-1 min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold text-sm cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => void handleConfirmSignOut()}
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSigningOut ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <LogOut className="w-4 h-4" />
                  )}
                  <span>Ha, chiqish</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
