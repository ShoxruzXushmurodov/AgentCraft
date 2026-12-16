import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { UZBEKISTAN_REGIONS, VALIDATION_LIMITS } from '../data/questions';
import type { CandidateRegistration } from '../firebase';
import type { MockTest } from '../types/mock';

interface MockRegistrationFormProps {
  mock: MockTest;
  submitError?: string | null;
  isSubmitting?: boolean;
  onSubmit: (data: CandidateRegistration) => void | Promise<void>;
  onBack: () => void;
}

interface FormErrors {
  name?: string;
  age?: string;
  telegram?: string;
  region?: string;
  district?: string;
}

export const MockRegistrationForm: React.FC<MockRegistrationFormProps> = ({
  mock,
  submitError,
  isSubmitting = false,
  onSubmit,
  onBack,
}) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [telegram, setTelegram] = useState('');
  const [region, setRegion] = useState('');
  const [district, setDistrict] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  const minAge = typeof mock.minAge === 'number' && mock.minAge > 0 ? mock.minAge : VALIDATION_LIMITS.AGE_MIN;
  const maxAge = typeof mock.maxAge === 'number' && mock.maxAge > 0 ? mock.maxAge : VALIDATION_LIMITS.AGE_MAX;
  const hasAgeBounds = Boolean(mock.minAge || mock.maxAge);

  const validate = (): CandidateRegistration | null => {
    const nextErrors: FormErrors = {};

    const cleanName = name.trim().replace(/\s+/g, ' ');
    const words = cleanName.split(' ').filter((w) => w.length >= 2);
    if (
      cleanName.length < VALIDATION_LIMITS.NAME_MIN ||
      cleanName.length > VALIDATION_LIMITS.NAME_MAX ||
      words.length < 2
    ) {
      nextErrors.name = "Ism va familiyangizni to'liq kiriting (kamida 2 so'z)";
    }

    const parsedAge = Number(age.trim());
    if (!age.trim() || !Number.isInteger(parsedAge) || parsedAge < minAge || parsedAge > maxAge) {
      nextErrors.age = hasAgeBounds
        ? `Ushbu mock ${minAge}–${maxAge} yoshdagilar uchun`
        : "Yoshingizni to'g'ri kiriting";
    }

    const cleanTelegram = telegram.trim();
    if (!VALIDATION_LIMITS.TELEGRAM_REGEX.test(cleanTelegram)) {
      nextErrors.telegram =
        "Telegram username @ bilan boshlansin va 5–32 ta lotin harf, raqam yoki _ dan iborat bo'lsin";
    }

    if (!region || !UZBEKISTAN_REGIONS.includes(region)) {
      nextErrors.region = "O'zbekiston viloyatlaridan birini tanlang";
    }

    const cleanDistrict = district.trim().replace(/\s+/g, ' ');
    if (
      cleanDistrict.length < VALIDATION_LIMITS.DISTRICT_MIN ||
      cleanDistrict.length > VALIDATION_LIMITS.DISTRICT_MAX
    ) {
      nextErrors.district = 'Tuman yoki shahar nomini kiriting';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return null;

    return {
      name: cleanName,
      age: parsedAge,
      telegram: cleanTelegram,
      region,
      district: cleanDistrict,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validate();
    if (valid) onSubmit(valid);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Mocklar ro&apos;yxatiga qaytish</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <section className="lg:col-span-5 space-y-5">
          <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
            {mock.subjectName} · {mock.mode === 'jonli' ? 'Jonli mock' : 'Mashq mock'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 leading-tight text-balance">
            {mock.title}
          </h1>
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {mock.questions.length} ta savol · {mock.durationMinutes} daqiqa
              {hasAgeBounds ? ` · ${minAge}–${maxAge} yosh` : ''}
            </p>
            <p>
              Bir Telegram username orqali ushbu mockni faqat bir marta topshirish mumkin.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">
            Mock uchun ro&apos;yxatdan o&apos;tish
          </h2>

          {submitError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-3 text-red-800 dark:text-red-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
              <p className="text-sm sm:text-base font-medium">{submitError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Ism va familiya
              </label>
              <input
                type="text"
                placeholder="Masalan: Azizbek Karimov"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                }}
                className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                  errors.name ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {errors.name && (
                <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Yosh
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder={hasAgeBounds ? `${minAge}–${maxAge}` : 'Yoshingiz'}
                  value={age}
                  onChange={(e) => {
                    setAge(e.target.value);
                    if (errors.age) setErrors((p) => ({ ...p, age: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base tabular-nums rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                    errors.age ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                />
                {errors.age && (
                  <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                    {errors.age}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Telegram username
                </label>
                <input
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="@username"
                  value={telegram}
                  onChange={(e) => {
                    setTelegram(e.target.value);
                    if (errors.telegram) setErrors((p) => ({ ...p, telegram: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                    errors.telegram ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                />
                {errors.telegram && (
                  <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                    {errors.telegram}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Viloyat
                </label>
                <select
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    if (errors.region) setErrors((p) => ({ ...p, region: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                    errors.region ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <option value="">Viloyatni tanlang</option>
                  {UZBEKISTAN_REGIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                {errors.region && (
                  <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                    {errors.region}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Tuman yoki shahar
                </label>
                <input
                  type="text"
                  placeholder="Masalan: Chilonzor tumani"
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    if (errors.district) setErrors((p) => ({ ...p, district: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
                    errors.district ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
                  }`}
                />
                {errors.district && (
                  <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">
                    {errors.district}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  <span>Akkaunt tekshirilmoqda...</span>
                </>
              ) : (
                <>
                  <span>Davom etish</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
