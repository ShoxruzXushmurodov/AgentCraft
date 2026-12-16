import type { MockKeyEntry } from '../../src/types/mock.ts';

/**
 * Server-only answer keys for built-in mock exams.
 * NEVER import this file from frontend `src/` modules so answer keys are never bundled to candidates.
 */
export const BUILTIN_MOCK_KEYS: Record<string, Record<string, MockKeyEntry>> = {
  ona_tili_10_variant: {
    q1: { correctOption: 'B' },
    q2: { correctOption: 'C' },
    q3: { correctOption: 'D' },
    q4: { correctOption: 'A' },
    q5: { correctOption: 'D' },
    q6: { correctOption: 'A' },
    q7: { correctOption: 'B' },
    q8: { correctOption: 'C' },
    q9: { correctOption: 'D' },
    q10: { correctOption: 'A' },
    q11: { correctOption: 'A' },
    q12: { correctOption: 'D' },
    q13: { correctOption: 'A' },
    q14: { correctOption: 'D' },
    q15: { correctOption: 'B' },
    q16: { correctOption: 'C' },
    q17: { correctOption: 'D' },
    q18: { correctOption: 'C' },
    q19: { correctOption: 'B' },
    q20: { correctOption: 'C' },
    q21: { correctOption: 'C' },
    q22: { correctOption: 'A' },
    q23: { correctOption: 'C' },
    q24: { correctOption: 'C' },
    q25: { correctOption: 'A' },
    q26: { correctOption: 'B' },
    q27: { correctOption: 'B' },
    q28: { correctOption: 'B' },
    q29: { correctOption: 'B' },
    q30: { correctOption: 'C' },
    q31: { correctOption: 'B' },
    q32: { correctOption: 'C' },

    // Moslashtirish (33-35)
    q33: { correctOption: 'D' },
    q34: { correctOption: 'C' },
    q35: { correctOption: 'B' },

    // 36-savol: "Aniqlashtirish kerak" — qasddan bo'sh qoldirilgan, qo'lda tekshiriladi / admin to'ldiradi
    q36: { acceptableAnswers: [] },

    // Qisqa yozma (37-39)
    q37: { acceptableAnswers: [': → ,', ': ⟶ ,', ': -> ,', ':→,', ':⟶,', ':->,'] },
    q38: { acceptableAnswers: ['a’zosi', "a'zosi"] },
    q39: { acceptableAnswers: ['topganday'] },

    // Ikki qismli yozma (40-44)
    q40: {
      acceptableAnswersA: ['tamosini'],
      acceptableAnswersB: ['yulinib'],
    },
    q41: {
      acceptableAnswersA: ['ammo'],
      acceptableAnswersB: ['Zidlik munosabati'],
    },
    q42: {
      acceptableAnswersA: ['Kitobat san’ati', "Kitobat san'ati"],
      acceptableAnswersB: ['Alif va nun'],
    },
    q43: {
      acceptableAnswersA: ['n'],
      acceptableAnswersB: ['bo‘lur', "bo'lur"],
    },
    q44: {
      acceptableAnswersA: ['Xo‘roz', "Xo'roz"],
      acceptableAnswersB: ['Tovuq'],
    },

    // 45-savol: Esse (qo'lda baholanadi)
    q45: { acceptableAnswers: [] },
  },

  ona_tili_6_variant: {
    q1: { correctOption: 'B' },
    q2: { correctOption: 'C' },
    q3: { correctOption: 'A' },
    q4: { correctOption: 'D' },
    q5: { correctOption: 'C' },
    q6: { correctOption: 'A' },
    q7: { correctOption: 'B' },
    q8: { correctOption: 'D' },
    q9: { correctOption: 'B' },
    q10: { correctOption: 'C' },
    q11: { correctOption: 'D' },
    q12: { correctOption: 'B' },
    q13: { correctOption: 'C' },
    q14: { correctOption: 'A' },
    q15: { correctOption: 'C' },
    q16: { correctOption: 'B' },
    q17: { correctOption: 'B' },
    q18: { correctOption: 'B' },
    q19: { correctOption: 'C' },
    q20: { correctOption: 'D' },
    q21: { correctOption: 'D' },
    q22: { correctOption: 'C' },
    q23: { correctOption: 'B' },
    q24: { correctOption: 'B' },
    q25: { correctOption: 'B' },
    q26: { correctOption: 'C' },
    q27: { correctOption: 'B' },
    q28: { correctOption: 'C' },
    q29: { correctOption: 'C' },
    q30: { correctOption: 'B' },
    q31: { correctOption: 'A' },
    q32: { correctOption: 'B' },

    // Moslashtirish (33-35)
    q33: { correctOption: 'A' },
    q34: { correctOption: 'D' },
    q35: { correctOption: 'B' },

    // Qisqa yozma (36-39)
    q36: { acceptableAnswers: ['Ko‘ngil', "Ko'ngil"] },
    q37: {
      acceptableAnswers: [
        'Hind donishmandi shunday naql qiladi: «Oqilona suhbatlashishning sharti ikkita yoqimli gap hisoblanadi, ...»',
        'Hind donishmandi shunday naql qiladi: "Oqilona suhbatlashishning sharti ikkita yoqimli gap hisoblanadi, ..."',
        'Hind donishmandi shunday naql qiladi: «Oqilona suhbatlashishning sharti ikkita yoqimli gap hisoblanadi, …»',
        'Hind donishmandi shunday naql qiladi: «Oqilona suhbatlashishning sharti ikkita yoqimli gapir, xushomad qilma; faxrlanib so‘zla, maqtanma.»',
      ],
    },
    q38: { acceptableAnswers: ['-chan', 'chan'] },
    q39: {
      acceptableAnswers: [
        '«ma’nodosh so‘zlar»',
        "«ma'nodosh so'zlar»",
        'ma’nodosh so‘zlar',
        "ma'nodosh so'zlar",
      ],
    },

    // Ikki qismli yozma (40-44)
    q40: {
      acceptableAnswersA: ['ham'],
      acceptableAnswersB: ['ham'],
    },
    q41: {
      acceptableAnswersA: ['1 va 2', '1, 2', '1va2', '1-2'],
      acceptableAnswersB: ['3 va 4', '3, 4', '3va4', '3-4'],
    },
    q42: {
      acceptableAnswersA: ['Foilotun'],
      acceptableAnswersB: ['Maf’uvlu', "Maf'uvlu", 'Mafuvlu', 'Maf‘uvlu'],
    },
    q43: {
      acceptableAnswersA: ['ol', '-ol'],
      acceptableAnswersB: ['Muqayyad qofiya', 'muqayyad'],
    },
    q44: {
      acceptableAnswersA: ['Ruboiy'],
      acceptableAnswersB: ['Do‘st', "Do'st"],
    },

    // 45-savol: Esse (qo'lda baholanadi)
    q45: { acceptableAnswers: [] },
  },
};
