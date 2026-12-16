import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import {
  UZBEKISTAN_REGIONS,
  VALIDATION_LIMITS,
  type TestDefinition,
} from '../data/questions';
import type { CandidateRegistration } from '../firebase';

interface RegistrationFormProps {
  selectedTest: TestDefinition;
  initialData?: CandidateRegistration | null;
  submitError?: string | null;
  isSubmitting?: boolean;
  onSubmit: (data: CandidateRegistration) => void | Promise<void>;
  onBackToHome: () => void;
}

interface FormErrors {
  name?: string;
  age?: string;
  telegram?: string;
  region?: string;
  district?: string;
}

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  selectedTest,
  initialData,
  submitError,
  isSubmitting = false,
  onSubmit,
  onBackToHome,
}) => {
  const [name, setName] = useState(initialData?.name ?? '');
  const [age, setAge] = useState(initialData?.age ? String(initialData.age) : '');
  const [telegram, setTelegram] = useState(initialData?.telegram ?? '');
  const [region, setRegion] = useState(initialData?.region ?? '');
  const [district, setDistrict] = useState(initialData?.district ?? '');
  const [errors, setErrors] = useState<FormErrors>({});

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
    if (
      !age.trim() ||
      !Number.isInteger(parsedAge) ||
      parsedAge < VALIDATION_LIMITS.AGE_MIN ||
      parsedAge > VALIDATION_LIMITS.AGE_MAX
    ) {
      nextErrors.age = "Yoshingizni to'g'ri kiriting";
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
    if (Object.keys(nextErrors).length > 0) {
      return null;
    }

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
    const validData = validate();
    if (validData) {
      onSubmit(validData);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <section className="lg:col-span-5 space-y-6 lg:pt-2">
          <div className="space-y-4">
            <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
              Tanlangan test
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance leading-[1.15]">
              {selectedTest.title}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              {selectedTest.description}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {selectedTest.questions.length} ta savol
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {selectedTest.durationMinutes}:00 daqiqa
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Yosh cheklovisiz
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Har bir Telegram username orqali bu testni faqat bir marta topshirish mumkin.
              Boshlashdan oldin barqaror internet va tinch muhitga ishonch hosil qiling.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">
            Ro&apos;yxatdan o&apos;tish
          </h2>

          {submitError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 flex items-start gap-3 text-red-800 dark:text-red-200"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" aria-hidden="true" />
              <p className="text-sm sm:text-base font-medium leading-snug">{submitError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="candidate-name"
                className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Ism va familiya
              </label>
              <input
                id="candidate-name"
                type="text"
                autoComplete="name"
                placeholder="Masalan: Azizbek Karimov"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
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
                <label
                  htmlFor="candidate-age"
                  className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Yosh
                </label>
                <input
                  id="candidate-age"
                  type="number"
                  inputMode="numeric"
                  min={VALIDATION_LIMITS.AGE_MIN}
                  max={VALIDATION_LIMITS.AGE_MAX}
                  placeholder="Yoshingiz"
                  value={age}
                  onChange={(e) => {
                    setAge(e.target.value);
                    if (errors.age) setErrors((prev) => ({ ...prev, age: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base tabular-nums rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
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
                <label
                  htmlFor="candidate-telegram"
                  className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Telegram username
                </label>
                <input
                  id="candidate-telegram"
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="@username"
                  value={telegram}
                  onChange={(e) => {
                    setTelegram(e.target.value);
                    if (errors.telegram) setErrors((prev) => ({ ...prev, telegram: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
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
                <label
                  htmlFor="candidate-region"
                  className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Viloyat
                </label>
                <select
                  id="candidate-region"
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    if (errors.region) setErrors((prev) => ({ ...prev, region: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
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
                <label
                  htmlFor="candidate-district"
                  className="block text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Tuman yoki shahar
                </label>
                <input
                  id="candidate-district"
                  type="text"
                  placeholder="Masalan: Chilonzor tumani"
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    if (errors.district) setErrors((prev) => ({ ...prev, district: undefined }));
                  }}
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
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

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    <span>Akkaunt tekshirilmoqda...</span>
                  </>
                ) : (
                  <>
                    <span>Testni boshlash</span>
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
