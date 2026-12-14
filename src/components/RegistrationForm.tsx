import React, { useState } from 'react';
import { ArrowRight, AlertCircle } from 'lucide-react';
import { UZBEKISTAN_REGIONS, VALIDATION_LIMITS } from '../data/questions';
import type { CandidateRegistration } from '../firebase';

interface RegistrationFormProps {
  initialData?: CandidateRegistration | null;
  submitError?: string | null;
  onSubmit: (data: CandidateRegistration) => void;
  onOpenAdmin: () => void;
}

interface FormErrors {
  name?: string;
  age?: string;
  telegram?: string;
  region?: string;
  district?: string;
}

export const RegistrationForm: React.FC<RegistrationFormProps> = ({
  initialData,
  submitError,
  onSubmit,
  onOpenAdmin,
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
      nextErrors.age = 'Test 15–25 yoshdagilar uchun';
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
    <div className="min-h-screen bg-[#F7F9F9] flex flex-col justify-between">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <span className="text-lg sm:text-xl font-bold tracking-tight text-[#0F5257] whitespace-nowrap shrink-0">
            AgentCraft testi
          </span>
          <span className="text-sm text-slate-500 whitespace-nowrap truncate">
            Nomzodlar saralash bosqichi
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <section className="lg:col-span-5 space-y-6 lg:pt-2">
            <div className="space-y-4">
              <p className="text-sm font-semibold text-[#0F5257]">
                AI Agent loyihasi jamoasi
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-[1.15]">
                Shaxsiyat va yondashuv testi
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                Ushbu test nomzodning muammolarga qarashi, jamoada ishlash uslubi va
                mas&apos;uliyatini aniqlashga yordam beradi. Bu yerda to&apos;g&apos;ri
                yoki noto&apos;g&apos;ri javob yo&apos;q — o&apos;zingizga eng yaqin
                variantni tanlang.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span className="font-semibold text-slate-900 tabular-nums">20 ta savol</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-900 tabular-nums">15:00 daqiqa</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-900 tabular-nums">15–25 yosh</span>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Har bir Telegram username orqali testni faqat bir marta topshirish mumkin.
                Boshlashdan oldin barqaror internet va tinch muhitga ishonch hosil qiling.
              </p>
            </div>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mb-6">
              Ro&apos;yxatdan o&apos;tish
            </h2>

            {submitError && (
              <div
                role="alert"
                className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-red-800"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <p className="text-sm sm:text-base font-medium leading-snug">{submitError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <label
                  htmlFor="candidate-name"
                  className="block text-sm sm:text-base font-semibold text-slate-800 mb-1.5"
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
                  className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
                    errors.name ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
                {errors.name && (
                  <p className="mt-1.5 text-sm font-medium text-red-600">{errors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="candidate-age"
                    className="block text-sm sm:text-base font-semibold text-slate-800 mb-1.5"
                  >
                    Yosh
                  </label>
                  <input
                    id="candidate-age"
                    type="number"
                    inputMode="numeric"
                    min={15}
                    max={25}
                    placeholder="15–25"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      if (errors.age) setErrors((prev) => ({ ...prev, age: undefined }));
                    }}
                    className={`w-full min-h-[48px] px-4 py-3 text-base tabular-nums rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
                      errors.age ? 'border-red-500' : 'border-slate-300'
                    }`}
                  />
                  {errors.age && (
                    <p className="mt-1.5 text-sm font-medium text-red-600">{errors.age}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="candidate-telegram"
                    className="block text-sm sm:text-base font-semibold text-slate-800 mb-1.5"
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
                    className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
                      errors.telegram ? 'border-red-500' : 'border-slate-300'
                    }`}
                  />
                  {errors.telegram && (
                    <p className="mt-1.5 text-sm font-medium text-red-600">{errors.telegram}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="candidate-region"
                    className="block text-sm sm:text-base font-semibold text-slate-800 mb-1.5"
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
                    className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
                      errors.region ? 'border-red-500' : 'border-slate-300'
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
                    <p className="mt-1.5 text-sm font-medium text-red-600">{errors.region}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="candidate-district"
                    className="block text-sm sm:text-base font-semibold text-slate-800 mb-1.5"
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
                    className={`w-full min-h-[48px] px-4 py-3 text-base rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F5257]/25 focus:border-[#0F5257] transition-colors ${
                      errors.district ? 'border-red-500' : 'border-slate-300'
                    }`}
                  />
                  {errors.district && (
                    <p className="mt-1.5 text-sm font-medium text-red-600">{errors.district}</p>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] active:scale-[0.99] text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <span>Testni boshlash</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>

      <footer className="w-full border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          <span className="text-xs sm:text-sm text-slate-500">
            AgentCraft jamoasi · Shaxsiyat testi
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
