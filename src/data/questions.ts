export type AnswerLetter = 'A' | 'B' | 'C' | 'D';
export type AnswerSlot = AnswerLetter | '-';
export type TestStatus = 'jarayonda' | 'topshirildi' | 'vaqt tugadi' | 'chiqib ketgan';
export type EventType = 'yangilik' | 'muhim' | 'ogohlantirish';

export interface QuestionItem {
  id: number;
  group: string;
  text: string;
  options: Record<AnswerLetter, string>;
}

export interface TestDefinition {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  isActive: boolean;
  isDefault?: boolean;
  questions: QuestionItem[];
}

export interface CourseLesson {
  id: string;
  title: string;
  videoUrl: string;
  duration: string;
  description: string;
}

export interface CourseItem {
  id: string;
  title: string;
  description: string;
  category: string;
  lessons: CourseLesson[];
  createdAtMs: number;
}

export interface SiteEventItem {
  id: string;
  title: string;
  message: string;
  type: EventType;
  createdAtMs: number;
}

export interface SiteSettingsData {
  siteName: string;
  heroBadge: string;
  heroTitle: string;
  heroDescription: string;
  adminTelegramUrl: string;
  supportTelegramUrl: string;
  supportYoutubeUrl: string;
  supportGithubUrl: string;
  footerText: string;
}

export const ADMIN_EMAIL = 'pirnazarovshoxruz567@gmail.com';
export const DEFAULT_TEST_ID = 'agentcraft';
export const DEFAULT_TEST_TITLE = 'AgentCraft shaxsiyat testi';
export const TEST_DURATION_SECONDS = 15 * 60; // 15:00
export const CRITICAL_TIME_SECONDS = 2 * 60; // oxirgi 2 daqiqa

export const DEFAULT_SITE_SETTINGS: SiteSettingsData = {
  siteName: 'AgentCraft testi',
  heroBadge: 'AI Agent loyihasi jamoasi',
  heroTitle: 'Shaxsiyat va yondashuv testi',
  heroDescription:
    "Ushbu test nomzodning muammolarga qarashi, jamoada ishlash uslubi va mas'uliyatini aniqlashga yordam beradi. Bu yerda to'g'ri yoki noto'g'ri javob yo'q — o'zingizga eng yaqin variantni tanlang.",
  adminTelegramUrl: 'https://t.me/PirnazarovShoxruz',
  supportTelegramUrl: 'https://t.me/Beruniy_davomchilari',
  supportYoutubeUrl: 'https://youtube.com/@shoxruz_academy?si=6xOtXzUwHaw5Qlsn',
  supportGithubUrl: 'https://github.com/ShoxruzXushmurodov',
  footerText: 'Powered by Shoxruz Pirnazarov',
};

export const VALIDATION_LIMITS = {
  NAME_MIN: 3,
  NAME_MAX: 120,
  AGE_MIN: 5,
  AGE_MAX: 120,
  TELEGRAM_REGEX: /^@[a-zA-Z0-9_]{5,32}$/,
  DISTRICT_MIN: 2,
  DISTRICT_MAX: 100,
} as const;

export const UZBEKISTAN_REGIONS: readonly string[] = [
  'Toshkent shahri',
  'Toshkent viloyati',
  'Andijon viloyati',
  'Buxoro viloyati',
  "Farg'ona viloyati",
  'Jizzax viloyati',
  'Xorazm viloyati',
  'Namangan viloyati',
  'Navoiy viloyati',
  'Qashqadaryo viloyati',
  "Qoraqalpog'iston Respublikasi",
  'Samarqand viloyati',
  'Sirdaryo viloyati',
  'Surxondaryo viloyati',
];

export const QUESTIONS: readonly QuestionItem[] = [
  {
    id: 1,
    group: 'Muammoga yondashuv',
    text: 'Dastur ishlamay qoldi, xatoni soatlab topa olmayapsiz:',
    options: {
      A: "Tanaffus qilib, yangi ko'z bilan qaytaman",
      B: "Kodni qismlarga bo'lib, log orqali tekshiraman",
      C: "Internet yoki AI'dan yechim izlayman",
      D: "Jamoadoshdan yordam so'rayman",
    },
  },
  {
    id: 2,
    group: 'Muammoga yondashuv',
    text: 'Notanish texnologiya topshirildi:',
    options: {
      A: "Rasmiy hujjatni o'qiyman",
      B: "Video darslik ko'raman",
      C: 'Darrov kichik tajriba loyiha qilaman',
      D: "Biladigan odamdan so'rayman",
    },
  },
  {
    id: 3,
    group: 'Muammoga yondashuv',
    text: "Yechim topolmasangiz, qachon yordam so'raysiz?",
    options: {
      A: '30 daqiqadan keyin',
      B: '1–2 soatdan keyin',
      C: "Butun kun urinib ko'rgach",
      D: "Imkon qadar o'zim hal qilaman",
    },
  },
  {
    id: 4,
    group: "Sabr va qat'iyat",
    text: 'Bir xil xato qayta-qayta chiqsa:',
    options: {
      A: 'Sababini topib, takrorlanmasligi uchun test yozaman',
      B: 'Har safar tuzataveraman',
      C: "Jamoa bilan jarayonni qayta ko'rib chiqaman",
      D: 'Avval asabiylashaman, keyin yechim qidiraman',
    },
  },
  {
    id: 5,
    group: "Sabr va qat'iyat",
    text: "Qiziq bo'lmagan, ammo zarur vazifa:",
    options: {
      A: 'Tezroq tugatib qutulaman',
      B: 'Avtomatlashtirishga harakat qilaman',
      C: 'Boshqa ish bilan navbatlab bajaraman',
      D: "Jiddiy bajarib, undan ham o'rganaman",
    },
  },
  {
    id: 6,
    group: "Sabr va qat'iyat",
    text: "Bir oy natija ko'rinmasa:",
    options: {
      A: "Kichik haftalik maqsadlar qo'yaman",
      B: "Yondashuvimni qayta ko'rib chiqaman",
      C: 'Shunchaki davom etaman',
      D: "Jamoadan fikr-mulohaza so'rayman",
    },
  },
  {
    id: 7,
    group: 'Jamoada ishlash',
    text: 'Jamoadosh fikringizga keskin qarshi chiqdi:',
    options: {
      A: 'Oxirigacha tinglab, dalillarini tahlil qilaman',
      B: "O'z fikrimni dalillar bilan himoya qilaman",
      C: "Ikkala fikrni sinab ko'rishni taklif qilaman",
      D: 'Rahbar qaror qilsin deyman',
    },
  },
  {
    id: 8,
    group: 'Jamoada ishlash',
    text: "Siz vazifani bajardingiz, boshqa a'zo bajarmadi:",
    options: {
      A: 'Unga yordam taklif qilaman',
      B: "Sababini so'rayman",
      C: 'Rahbarga xabar beraman',
      D: "Uning ishini o'zim tugataman",
    },
  },
  {
    id: 9,
    group: 'Jamoada ishlash',
    text: 'Jamoada sizdan bilimliroq inson bor:',
    options: {
      A: "Undan faol o'rganaman",
      B: "Savollar berib, maslahat so'rayman",
      C: "Kod review so'rayman",
      D: "O'z ishimga e'tibor berib, kuzataman",
    },
  },
  {
    id: 10,
    group: "Mas'uliyat",
    text: 'Muddatga ulgurmasligingizni sezdingiz:',
    options: {
      A: "Darhol jamoaga ma'lum qilaman",
      B: 'Vazifani qisqartirib, asosiy qismini topshiraman',
      C: 'Kechalari ishlab yetib olaman',
      D: "Qo'shimcha vaqt so'rayman",
    },
  },
  {
    id: 11,
    group: "Mas'uliyat",
    text: "Xatongiz butun loyihaga ta'sir qildi:",
    options: {
      A: 'Darhol tan olib, tuzatishni boshlayman',
      B: 'Avval hal qilaman, keyin tushuntiraman',
      C: 'Sababini tahlil qilib, hisobot yozaman',
      D: 'Jamoa bilan birga yechim izlayman',
    },
  },
  {
    id: 12,
    group: "Mas'uliyat",
    text: 'Hech kim nazorat qilmaydigan vazifa:',
    options: {
      A: "O'zimga muddatli reja tuzaman",
      B: "Oraliq natijalarni o'zim taqdim etaman",
      C: 'Odatdagidek ishlayman',
      D: 'Muddatga yaqin intensiv ishlayman',
    },
  },
  {
    id: 13,
    group: 'Kreativlik',
    text: "Hayotni yengillashtiradigan yangi AI agent. Qaysi yo'nalish yaqin?",
    options: {
      A: "Ta'lim va o'qish",
      B: "Sog'liq va kundalik reja",
      C: 'Ish va biznes',
      D: "Boshqa g'oya",
    },
  },
  {
    id: 14,
    group: 'Kreativlik',
    text: 'Telegram botni aqlliroq qilish uchun avval nimani qo‘shasiz?',
    options: {
      A: 'Suhbat kontekstini eslab qolishni',
      B: 'Ovozli va fayl xabarlarni tushunishni',
      C: 'Tashqi servislar bilan integratsiyani',
      D: 'Eslatma va avtomatik vazifalarni',
    },
  },
  {
    id: 15,
    group: 'Kreativlik',
    text: 'Bitta muammoga uch xil yechim topish:',
    options: {
      A: 'Osongina topaman',
      B: "Biroz o'ylansam, topaman",
      C: 'Odatda bitta-ikkita topaman',
      D: 'Qiyin, lekin urinaman',
    },
  },
  {
    id: 16,
    group: 'Shaxsiy rivojlanish',
    text: 'Bilim yoki tajriba?',
    options: {
      A: 'Bilim muhimroq',
      B: 'Tajriba muhimroq',
      C: 'Ikkalasi teng',
      D: 'Vaziyatga qarab',
    },
  },
  {
    id: 17,
    group: 'Shaxsiy rivojlanish',
    text: "Mustaqil o'rganishni oxirgi marta qachon qildingiz?",
    options: {
      A: 'Shu haftada',
      B: 'Shu oyda',
      C: 'Bir necha oy oldin',
      D: "Odatda kurs yoki ustoz bilan o'rganaman",
    },
  },
  {
    id: 18,
    group: 'Shaxsiy rivojlanish',
    text: 'Maqsad uchun qancha vaqt muntazam ishlay olasiz?',
    options: {
      A: 'Bir necha hafta',
      B: '1–3 oy',
      C: "6 oydan ko'proq",
      D: "Maqsad aniq bo'lsa, yillab",
    },
  },
  {
    id: 19,
    group: 'Yakuniy',
    text: "AgentCraft jamoasiga qo'shilishning asosiy sababi:",
    options: {
      A: "AI agentlar sohasida o'sish",
      B: 'Amaliy loyiha tajribasi',
      C: 'Kuchli jamoa bilan ishlash',
      D: 'Kelajak kasbiga tayyorlanish',
    },
  },
  {
    id: 20,
    group: 'Yakuniy',
    text: 'Katta mas’uliyat berilsa:',
    options: {
      A: 'Ishlaydigan, sinalgan natija topshiraman',
      B: 'Jamoani muntazam xabardor qilaman',
      C: 'Sifat va muddatni muvozanatda saqlayman',
      D: "Avvalo o'rganishga e'tibor beraman",
    },
  },
];

export const DEFAULT_TEST_DEFINITION: TestDefinition = {
  id: DEFAULT_TEST_ID,
  title: DEFAULT_TEST_TITLE,
  description:
    "AI Agent loyihasi jamoasiga nomzodlar uchun 20 savollik shaxsiyat testi. To'g'ri yoki noto'g'ri javob yo'q.",
  durationMinutes: 15,
  isActive: true,
  isDefault: true,
  questions: [...QUESTIONS],
};
