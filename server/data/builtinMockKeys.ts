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
};
