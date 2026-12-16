import { DEFAULT_MOCK_SUBJECT, type MockTest } from '../types/mock.ts';
import { ONA_TILI_6_VARIANT_PASSAGES } from './onaTili6VariantPassages.ts';

export const ONA_TILI_6_VARIANT_MOCK_ID = 'ona_tili_6_variant';

// Toshkent vaqti (UTC+5) bo'yicha 2026-12-16 jadvali:
// Kirish: 20:00 - 22:00 | Yopilish va Rasch natijalar: 23:00
export const ONA_TILI_6_VARIANT_STARTS_AT_MS = Date.UTC(2026, 11, 16, 15, 0, 0);
export const ONA_TILI_6_VARIANT_ENTRY_ENDS_AT_MS = Date.UTC(2026, 11, 16, 17, 0, 0);
export const ONA_TILI_6_VARIANT_CLOSES_AT_MS = Date.UTC(2026, 11, 16, 18, 0, 0);
export const ONA_TILI_6_VARIANT_RESULTS_RELEASE_AT_MS = Date.UTC(2026, 11, 16, 18, 0, 0);

const MATCHING_33_35_OPTIONS: Record<'A' | 'B' | 'C' | 'D' | 'E' | 'F', string> = {
  A: 'Sodda yoyiq gap ishtirok etgan.',
  B: 'Shaxsi noma’lum gap qatnashgan.',
  C: 'Kirish gap qatnashgan.',
  D: 'Uyushiq bo‘lak ishtirok etgan.',
  E: 'Ajratilgan bo‘lak ishtirok etgan.',
  F: 'To‘liqsiz gap ishtirok etgan.',
};

export const ONA_TILI_6_VARIANT_MOCK: MockTest = {
  id: ONA_TILI_6_VARIANT_MOCK_ID,
  title: 'Milliy sertifikat: Ona tili va adabiyot (6-variant)',
  subjectId: DEFAULT_MOCK_SUBJECT.id,
  subjectName: DEFAULT_MOCK_SUBJECT.name,
  mode: 'jonli',
  status: 'upcoming',
  durationMinutes: 150,
  minAge: null,
  maxAge: null,
  startsAtMs: ONA_TILI_6_VARIANT_STARTS_AT_MS,
  entryEndsAtMs: ONA_TILI_6_VARIANT_ENTRY_ENDS_AT_MS,
  closesAtMs: ONA_TILI_6_VARIANT_CLOSES_AT_MS,
  resultsReleaseAtMs: ONA_TILI_6_VARIANT_RESULTS_RELEASE_AT_MS,
  liveStartedAtMs: null,
  resultsPublished: false,
  passages: ONA_TILI_6_VARIANT_PASSAGES,
  questions: [
    {
      id: 'q1',
      order: 1,
      type: 'test',
      prompt: 'Imloviy jihatdan to‘g‘ri yozilgan so‘zlar qatorini aniqlang.',
      options: {
        A: 'shafqat, chopog‘on, xushomad',
        B: 'uydurma, tavallud, taassuf',
        C: 'navqiron, tadqiqot, saranjom',
        D: 'mutasaddi, namoyonda, ro‘yxat',
      },
      points: 1,
    },
    {
      id: 'q2',
      order: 2,
      type: 'test',
      prompt: 'Imlo qoidalari misollari bilan to‘g‘ri muvofiqlashtirilgan javobni toping.',
      extraBlock: {
        kind: 'text',
        content: `1. Narsaning biror maqsad, ish uchun mo‘ljallanganligini bildiradi.
2. Narsani joyga nisbat berish asosida qo‘shib yoziladi.
3. Narsani boshqa biror narsaga o‘xshatish ma’nosida qo‘shib yoziladi.
4. Narsani o‘zidagi muayyan belgisi asosida qo‘shib yoziladi.

a) sherdil;   b) kirsovun;   c) suvilon;
d) achchiqtosh;   e) tishkovlagich;
f) nosqovoq;   g) qo‘yko‘z;   h) olaqarg‘a`,
      },
      options: {
        A: '1-b, 2-f, 3-a, 4-h',
        B: '1-f, 2-c, 3-e, 4-d',
        C: '1-b, 2-c, 3-g, 4-h',
        D: '1-c, 2-f, 3-e, 4-g',
      },
      points: 1,
    },
    {
      id: 'q3',
      order: 3,
      type: 'test',
      prompt: 'Quyida berilgan leksik tahlil asosida TO‘G‘RI ma’lumot berilgan javobni aniqlang.',
      extraBlock: {
        kind: 'arrow',
        content:
          'Qiyiq (sifat)  ⟶  1. Shakldoshi qiyiq (ot)  |  2. Ko‘chma ma’nosi qaysar  |  3. Sinonimi qiya',
      },
      options: {
        A: '1, 2, 3',
        B: 'faqat 1, 2',
        C: 'faqat 1, 3',
        D: 'faqat 2, 3',
      },
      points: 1,
    },
    {
      id: 'q4',
      order: 4,
      type: 'test',
      prompt: 'O‘zaro ma’nodoshlik hosil qila oladigan so‘zlar qatorini aniqlang.',
      options: {
        A: 'zarur ⟶ hojat ⟶ ehtiyoj',
        B: 'zidlik ⟶ teskari ⟶ xilof',
        C: 'qiymat ⟶ narx ⟶ qimmat',
        D: 'bezak ⟶ ziynat ⟶ hasham',
      },
      points: 1,
    },
    {
      id: 'q5',
      order: 5,
      type: 'test',
      prompt: 'Qaysi javobda ostiga chizilgan so‘zning ma’nosi metonimiya usulida ko‘chmagan?',
      options: {
        A: 'Undan keyin sizning <u>dasturxoningizni</u> solib, qo‘lingizga suv berib, qizingizning choklarini tikishib, xizmatingizni qilib yotardim!',
        B: 'Toki g‘olib ekan muzaffar <u>o‘lka</u>,\nSha’niga she’r aytmoq shoirga odat.',
        C: 'O‘zbek <u>Navoiyni</u> o‘qimay qo‘ysa,\nOltin boshning kalla bo‘lgani shudir.',
        D: 'Sevgidan yetim-u umrdan yarim,\n<u>Qurigan</u> ko‘ksida yolg‘iz belanchak.\nAbadiy firoqni, hayhot, do‘stlarim,\nAbadiy visol deb bildi kelinchak.',
      },
      points: 1,
    },
    {
      id: 'q6',
      order: 6,
      type: 'test',
      prompt: 'Quyidagi gapdagi kelishik qo‘shimchalari haqida to‘g‘ri hukmni aniqlang.',
      extraBlock: {
        kind: 'text',
        content:
          'Ikkalasi ham Nabijonni tug‘ilgan kuniga kelishdi, ulardan biri chiroyli va mazmunli tabrik so‘zi aytdi.',
      },
      options: {
        A: 'Jo‘nalish kelishigi o‘rnida chiqish kelishigini almashtirib qo‘llash mumkin.',
        B: 'Tushum kelishigining noo‘rin qo‘llanishi kuzatilgan.',
        C: 'Chiqish kelishigi o‘rnida tushum kelishigini almashtirib qo‘llash mumkin.',
        D: 'Jo‘nalish kelishigining noo‘rin qo‘llanishi kuzatilgan.',
      },
      points: 1,
    },
    {
      id: 'q7',
      order: 7,
      type: 'test',
      prompt:
        'Berilgan gapda qatnashgan so‘zlarning morfem tarkibi haqidagi hukmlardan nechtasi to‘g‘ri ekanini aniqlang.',
      extraBlock: {
        kind: 'text',
        content: `Qaro qoshing, qalam qoshing,
Qiyiq qayrilma qoshing, qiz.
Qilur qatlima qasd qayrab –
Qilich qotil qaroshing, qiz.

1. Otga xos sintaktik shakl yasovchi qo‘shimchalarning 2 turi ishtirok etgan.
2. Lug‘aviy shakl yasovchi qo‘shimchalar faqat fe’l turkumiga oid so‘zlar tarkibida qatnashgan.
3. Egalik qo‘shimchalari faqat ot turkumiga xos so‘zlar tarkibida uchraydi.
4. Sifat yasovchi qo‘shimchalarning faqat fe’l asoslarga qo‘shilishi kuzatiladi.
5. Yordamchi fe’l o‘rniga fe’l yasovchi qo‘shimchani almashtirib qo‘llash mumkin.`,
      },
      options: {
        A: 'ikkitasi',
        B: 'uchtasi',
        C: 'bittasi',
        D: 'to‘rttasi',
      },
      points: 1,
    },
    {
      id: 'q8',
      order: 8,
      type: 'test',
      prompt: 'Berilgan gapda qatnashgan fe’llar haqidagi xato hukmni aniqlang.',
      extraBlock: {
        kind: 'text',
        content: `Biroviga yoqmas jindek jur’atim,
Biroviga yoqmas men yurgan yo‘lak.
Nogoh biror joyda chiqsa suvratim,
Biri uxlay olmay qiynalsa kerak.`,
      },
      options: {
        A: 'Fe’lning uch xil vazifa shakli qo‘llangan.',
        B: 'Majhul nisbatdagi sodda yasama fe’l mavjud.',
        C: 'Sof fe’llar bir xil shaxs-son ma’nosini ifodalagan.',
        D: 'Fe’llar uch xil sintaktik vazifa bajargan.',
      },
      points: 1,
    },
    {
      id: 'q9',
      order: 9,
      type: 'test',
      prompt: 'Parchada ishtirok etgan so‘zlar haqidagi to‘g‘ri hukmni aniqlang.',
      extraBlock: {
        kind: 'text',
        content:
          'Mushuk bilan kuchukcha qayerda bo‘lmasin, tovuqning nolasini eshitishlari bilanoq darhol yordamga yetib kelishardi, jo‘jalarga ozor berish u yoqda tursin, ikkoviyam ularni onalari bilan bir safda turib kalxatlardan himoya qilishardi.',
      },
      options: {
        A: 'Sonning faqat bir ma’no turi ishtirok etgan.',
        B: 'Ravishlar holning bir xil ma’no turini yuzaga keltirgan.',
        C: 'Shaxsga ishora qilgan kishilik olmoshi qo‘llangan.',
        D: 'Turdosh otning nimani atab kelishiga ko‘ra ikki xil turi mavjud.',
      },
      points: 1,
    },
    {
      id: 'q10',
      order: 10,
      type: 'test',
      prompt: 'Gap haqidagi xato hukmlar sonini aniqlang.',
      extraBlock: {
        kind: 'text',
        content: `Kichikka ulug‘lik ulug‘dan bo‘lar,
Ulug‘ga egilsa, kichik qut olar.

1) vositali to‘ldiruvchilar sifatlar bilan ifodalangan;
2) ot bilan ifodalangan ega qatnashgan;
3) otlashgan so‘z bilan ifodalangan vositasiz to‘ldiruvchi qatnashgan;
4) sifat bilan ifodalangan gap bo‘laklari ushbu gapdagi so‘z birikmalarida hokim qism vazifasini bajargan.`,
      },
      options: {
        A: '2 tasi',
        B: '1 tasi',
        C: '3 tasi',
        D: '4 tasi',
      },
      points: 1,
    },
    {
      id: 'q11',
      order: 11,
      type: 'test',
      prompt: 'Quyidagi gapda qatnashgan so‘z birikmalari haqidagi qaysi fikr to‘g‘ri?',
      extraBlock: {
        kind: 'text',
        content: 'Yaxshi asar muallifning kitobxonga in’om etgan qimmatbaho tortig‘idir.',
      },
      options: {
        A: 'Bitishuvli so‘z birikmasining hokim qismi ega, hol va kesim vazifasini bajargan.',
        B: 'Tobe qismi ham, hokim qismi ham yasama so‘z bilan ifodalangan 2 ta aniqlovchili so‘z birikmasi mavjud.',
        C: 'Aniqlovchili so‘z birikmalarining hokim qismi ega, to‘ldiruvchi va hol vazifasida kelgan.',
        D: '3 ta so‘z birikmasining tobe qismi sifat bilan ifodalangan.',
      },
      points: 1,
    },
    {
      id: 'q12',
      order: 12,
      type: 'test',
      prompt: 'Qaysi gaplarda tire bir xil punktuatsion qoida asosida qo‘yilgan?',
      extraBlock: {
        kind: 'text',
        content: `1. Itni qopag‘on qilgan – egasi.
2. Anqaradan kattalar kelgani haqida xabar qildim – biror natija yo‘q.
3. Mard berib xursand bo‘lar, nomard – olib.
4. Endi sizlar – kelajak sohiblari, yo‘lchi yulduz mayoq singari.
5. O‘sma ketar – qosh qolar.`,
      },
      options: {
        A: '1, 4',
        B: '2, 3, 5',
        C: '2, 5',
        D: '3, 4',
      },
      points: 1,
    },
    {
      id: 'q13',
      order: 13,
      type: 'test',
      prompt:
        '“Maymun yetaklagan odam” hikoyasidagi cholning ushbu iqrori orqali yozuvchi qanday g‘oyani ilgari surgan?',
      extraBlock: {
        kind: 'text',
        content:
          '“Men yigirma yetti yil o‘zimni emas, ana shu maxluqni yetaklab yurdim. Uni boqdim, uni semirtirdim. Endi bo‘lsa u meni yetaklab yuribdi. Men endi odam emas, uning xizmatkoriman. Mana, qara, suratlarimga qara! Ularda odam bormi? Hammasi — o‘sha! Hammasi — maxluq!”',
      },
      options: {
        A: 'Amal va mansabning o‘tkinchiligi, inson keksaygach baribir yolg‘iz qolishi haqidagi hayotiy haqiqat ifodalangan.',
        B: 'Nafs va erkni boy berish oqibatida insonning fe’l-atvori maxluqlashishi va bu jarayonning muqarrarligi aks etgan.',
        C: 'Jamiyatdagi zulmning inson ruhiyatini sindirishi va uni atrofdagilardan butkul begonalashtirishi tasvirlangan.',
        D: 'San’atkorning o‘z asarlarida faqat xunuklikni ko‘rishi natijasida kelib chiqqan ruhiy inqiroz ta’kidlangan.',
      },
      points: 1,
    },
    {
      id: 'q14',
      order: 14,
      type: 'test',
      prompt:
        '“Kecha va kunduz” romanida qaysi adabiy qahramonning nutqi orqali xonliklar va oq podsho hukumatining siyosati: “Senlarning xonlaring bilan bizlarning podshohimiz yurtlariga ko‘p ham achinmaydilar, shekilli... Senlarning Xudoyorxoning: “U yurtim necha kunlik yo‘lda?” — deb so‘ragan, “Bir oylik yo‘lda”, — deganlar. “Unday bo‘lsa, menga unaqa olis joydagi yurtning keragi yo‘q. Olsa, ola bersin!” degan... Bizniki ham, vallohi a’lam, undan qolishmas”, — deya taqqoslanadi?',
      options: {
        A: 'Sharafiddin Xo‘jayev',
        B: 'Hakimjon',
        C: 'Noyib to‘ra',
        D: 'Razzoq so‘fi',
      },
      points: 1,
    },
    {
      id: 'q15',
      order: 15,
      type: 'test',
      prompt: '“Asror bobo” hikoyasining mazmuni haqida berilgan TO‘G‘RI ma’lumotni aniqlang.',
      options: {
        A: 'Asarda armani yigit Og‘abekovning jang maydonlarida qahramonlarcha halok bo‘lishi tasvirlangan.',
        B: 'Asarda Sodiqjonning o‘n to‘rt birodari bilan nemislarga asir tushishi tasvirlangan.',
        C: 'Asror bobo kampiri siquvga olavergach Yodgorboyning maktubini o‘qib berishga majbur bo‘ladi.',
        D: 'Asarda Asror boboning mardikorlikka olinish voqeasiga noroziligi aks etgan.',
      },
      points: 1,
    },
    {
      id: 'q16',
      order: 16,
      type: 'test',
      prompt: 'Quyidagi parcha haqida xato hukm berilgan javobni aniqlang.',
      extraBlock: {
        kind: 'text',
        content: `Yana ne qad jilva qildikim, demakdin lolmen,
Yona qaysi zulf ochildikim, parishonholmen.
Zafdin qaddim alif boldi, ul ikki lomi – zulf
Har yonimdin fitnagar, vah ne ajab, gar lolmen.`,
      },
      options: {
        A: 'Oshiqning qaddi “alif” harfiga qiyoslangan.',
        B: '“Lolmen” so‘zi istixroj san’ati asosida hosil qilingan.',
        C: 'Yorning sochi “lom” harfiga o‘xshatilgan.',
        D: 'Yana va yona so‘zlari tajnis san’atini yuzaga chiqargan.',
      },
      points: 1,
    },
    {
      id: 'q17',
      order: 17,
      type: 'test',
      prompt:
        'Erkin Vohidov qalamiga mansub quyidagi she’riy parcha yuzasidan TO‘G‘RI ma’lumot berilgan javobni aniqlang.',
      extraBlock: {
        kind: 'text',
        content: `Quyoshli kun soyang qolmas izingdan,
Bulut chiqsa, g‘oyib bo‘lar ko‘zingdan.
Oftobing tik kelsa, poyingda yotar,
Kun botarda uzun bo‘lar o‘zingdan.`,
      },
      options: {
        A: 'Munofiq kimsalarning hech qachon o‘zgarmasligi, ularning qing‘ir qilmishlari qoralangan.',
        B: '“Bulut” tushunchasi orqali soxta do‘stlikka ishora qilingan va ayrim insonlarga xos riyokorlik illati fosh etilgan.',
        C: '“Quyosh” tushunchasi badiiy detal sifatida yolg‘onchilardan aziyat chekkan inson qalbini ifodalagan.',
        D: 'Laganbardor kimsalarning turmushda pok insonlardan hech qachon kuchli bo‘la olmasligi aks etgan.',
      },
      points: 1,
    },
    {
      id: 'q18',
      order: 18,
      type: 'test',
      passageId: 'p_ilmiy_6',
      prompt: 'Matn mazmuniga mos to‘g‘ri ma’lumot berilgan javobni aniqlang.',
      options: {
        A: 'Pandalar zaif harakatlanish xususiyatiga ega.',
        B: 'Pandalar kunning yarimini ovqatlanish bilan o‘tkazadi.',
        C: 'Pandalarni xonakilashtirish yo‘lga qo‘yilgan.',
        D: 'Pandalar asosan jamoaviy tarzda hayot kechiradi.',
      },
      points: 1,
    },
    {
      id: 'q19',
      order: 19,
      type: 'test',
      passageId: 'p_ilmiy_6',
      prompt:
        'Qaysi raqamda ajratib ko‘rsatilgan gap fikr takrori orqali matnning mazmuniy tuzilishida uslubiy xatolikni yuzaga chiqargan?',
      options: { A: '1', B: '2', C: '3', D: '4' },
      points: 1,
    },
    {
      id: 'q20',
      order: 20,
      type: 'test',
      passageId: 'p_ilmiy_6',
      prompt: 'Matnda aks etgan ma’lumotni aniqlang.',
      options: {
        A: 'Pandalarda ko‘rish qobiliyati yaxshi rivojlangan.',
        B: 'Pandalarning bo‘yi bir metrga yaqin bo‘ladi.',
        C: 'Pandalarda ko‘payish davri uzoq davom etadi.',
        D: 'Pandalardagi kuchli oyoq ularga suzish imkonini beradi.',
      },
      points: 1,
    },
    {
      id: 'q21',
      order: 21,
      type: 'test',
      passageId: 'p_ilmiy_6',
      prompt: 'Matn asosida noto‘g‘ri shakllantirilgan hukmni toping.',
      options: {
        A: 'Pandalar bambukning past ozuqaviy qiymati sababli kunning yarmini ovqatlanishga sarflashadi.',
        B: 'Pandalar g‘arbliklar tomonidan kashf etilgunga qadar ham tabiatda mavjud bo‘lgan.',
        C: 'Pandalar boshqa ayiq turlaridan faqat o‘zining tashqi ko‘rinishi bilan ajralib turadi.',
        D: 'Pandalar tabiatda xavfsizlik nuqtai nazaridan eng zaif hayvonlar sirasiga kiradi.',
      },
      points: 1,
    },
    {
      id: 'q22',
      order: 22,
      type: 'test',
      passageId: 'p_ilmiy_6',
      prompt: 'Matn mazmuniga ko‘ra to‘g‘ri shakllantirilgan ma’lumotni aniqlang.',
      options: {
        A: 'Voyaga yetgan pandalarning vazni ularning bo‘yidan kamida ikki barobar katta.',
        B: 'Pandalarning mo‘ynasi faqatgina yirtqichlardan yashirinish uchun xizmat qiladi.',
        C: 'Chaqaloq pandalar hayotining dastlabki ikki oyida ko‘rish qobiliyatiga ega bo‘lmaydi.',
        D: 'Pandalar ko‘payish davrida o‘zlarining doimiy yashash muhitini o‘zgartiradilar.',
      },
      points: 1,
    },
    {
      id: 'q23',
      order: 23,
      type: 'test',
      passageId: 'p_badiiy_6',
      prompt: 'Nima uchun muallif hikoyani aynan “So‘nggi saboq” deb nomlagan?',
      options: {
        A: 'Bu dars mosye Amelning 40 yillik faoliyatidagi eng oxirgi ish kuni va u nafaqaga chiqayotgan edi.',
        B: 'Bu dars shunchaki o‘quv dasturining yakuni emas, balki millat tilini boy berish arafasidagi ma’naviy vidolashuv darsi edi.',
        C: 'Elzas va Lotaringiya maktablarida fransuz tili rasman taqiqlangani sababli, dars jadvalidagi so‘nggi soat edi.',
        D: 'Bu mosye Amelning o‘quvchilariga grammatika va husnixat bo‘yicha berishi kerak bo‘lgan eng oxirgi amaliy topshirig‘ini bildiradi.',
      },
      points: 1,
    },
    {
      id: 'q24',
      order: 24,
      type: 'test',
      passageId: 'p_badiiy_6',
      prompt: '1-raqam bilan ajratilgan gapda qanday uslubiy ma’no ifodalangan.',
      extraBlock: {
        kind: 'text',
        content: 'Mana shu ikki og‘izgina so‘z meni larzaga soldi. Ah, razillar!',
      },
      options: {
        A: 'kinoya, kesatiq',
        B: 'hayrat, taajjub',
        C: 'malomat, ta’na',
        D: 'alam, qahr',
      },
      points: 1,
    },
    {
      id: 'q25',
      order: 25,
      type: 'test',
      passageId: 'p_badiiy_6',
      prompt:
        'Fransning: “Hali ularni ham nemischa kuylashga majburlash kerakdir?” degan xayoli orqali muallif qaysi g‘oyani ilgari suradi?',
      options: {
        A: 'Bosqinchi davlat tabiat qonunlariga ham aralashishga kuch-qudrati yetishini ko‘rsatmoqda.',
        B: 'Insonning ichki erkinligi va milliy o‘zligini majburiy qonunlar bilan butkul bo‘g‘ib bo‘lmasligiga ishora qilinmoqda.',
        C: 'Maktabdagi ta’lim tizimi nafaqat bolalar, balki atrof-muhit uchun ham o‘zgarayotganidan norozilikni ifodalaydi.',
        D: 'Fransning darsga bo‘lgan e’tiborsizligi va xayolparastligi tufayli dars mavzusidan uzoqlashishini aks ettiradi.',
      },
      points: 1,
    },
    {
      id: 'q26',
      order: 26,
      type: 'test',
      passageId: 'p_badiiy_6',
      prompt:
        'Alfons Dodening “So‘nggi saboq” hikoyasidagi Mosye Amel obraziga xos bo‘lgan eng to‘g‘ri va to‘laqonli ta’rifni aniqlang.',
      options: {
        A: 'O‘z kasbiga sadoqatli, 40 yil davomida dars jadvaliga qat’iy amal qilgan, lekin milliy inqiroz paytida o‘z ojizligini tan olib, darsni to‘xtatishga majbur bo‘lgan an’anaviy o‘qituvchi timsoli.',
        B: 'O‘z vaqtida o‘quvchilarga yetarlicha bilim bermagani uchun faqat shaxsiy aybdorlik hissini tuygan, dars so‘ngida esa alamini dushman askarlaridan olishni maqsad qilgan hissiyotga beriluvchan qiyofa.',
        C: 'Bayramona liboslari orqali o‘z obro‘sini saqlab qolishga uringan, grammatika qoidalarini hamma narsadan ustun qo‘yuvchi va darsni rasmiy xayrlashuv marosimi sifatida qabul qilgan qat’iyatli pedagog.',
        D: 'O‘z ona tilini millatning “zindon kaliti” deb biluvchi, milliy fojiada o‘zini ham aybdor sanaydigan yuksak vijdonli inson hamda darsni, millat o‘zligini asrash uchun ma’naviy qarshilik maydoniga aylantirgan fidoyi rahbar.',
      },
      points: 1,
    },
    {
      id: 'q27',
      order: 27,
      type: 'test',
      passageId: 'p_badiiy_6',
      prompt:
        'Asar yakunida mosye Amelning gapira olmay, doskaga bor kuchi bilan “YASHASIN FRANSIYA!” deb yozishi orqali muallif qaysi g‘oyani eng yuksak nuqtaga olib chiqqan?',
      options: {
        A: 'Nemis askarlarining surnay ovozlariga javoban o‘zining harbiy vatanparvarlik ruhini namoyish qilish va o‘quvchilarni bosqinchilarga qarshi qurolli isyonga chorlash g‘oyasini ifodalagan.',
        B: 'Til va Vatan tushunchalari ajralmas ekanligini, jismonan taslim etilgan xalqning ruhi o‘z ona tili va milliy g‘ururi orqali omon qolishini hamda bu yengilmas ma’naviy kuch ekanligini aks ettirgan.',
        C: 'Fransuz tilining grammatik va estetik jihatdan nemis tilidan ustunligini, hatto so‘nggi daqiqalarda ham husnixat qoidalariga rioya qilish lozimligi haqidagi pedagogik g‘oyani bildirgan.',
        D: '40 yillik mehnatidan ayrilayotgan o‘qituvchining shaxsiy isyoni va dars soatlari tugaganligini o‘ziga xos ramziy usulda e’lon qilish dushmanga nisbatan alamini ifodalash g‘oyasini ko‘rsatgan.',
      },
      points: 1,
    },
    {
      id: 'q28',
      order: 28,
      type: 'test',
      passageId: 'p_gazal_6',
      prompt: 'G‘azal matla’si haqida berilgan NOTO‘G‘RI ma’lumotni aniqlang.',
      options: {
        A: 'Quyoshning botish holati husni ta’lil asosida tasvirlangan.',
        B: 'Osmondagi shafaq qizil qonga tashbeh qilingan.',
        C: '“G‘urbat” so‘zining turli ma’nolarni ifodalashi iyhom san’atini yuzaga keltirgan.',
        D: 'Yorning porloq yuzi tashxis san’ati orqali ifodalangan.',
      },
      points: 1,
    },
    {
      id: 'q29',
      order: 29,
      type: 'test',
      passageId: 'p_gazal_6',
      prompt: 'G‘azal baytlarida qanday she’riy san’atlar qo‘llangan?',
      extraBlock: {
        kind: 'text',
        content: `1) litota – narsa-predmetlarni kichraytirib tasvirlash;
2) tashxis – jonsiz predmetlarga insonga xos harakatlarni ko‘chirish;
3) tazod – qarama-qarshi ma’noli so‘zlarni qo‘llash;
4) ishtiqoq – bir o‘zakdan hosil qilingan so‘zlarni ishlatish.`,
      },
      options: {
        A: '2 va 3',
        B: 'faqat 2',
        C: '1, 2, 3, 4',
        D: '2, 3, 4',
      },
      points: 1,
    },
    {
      id: 'q30',
      order: 30,
      type: 'test',
      passageId: 'p_gazal_6',
      prompt: 'G‘azalning qaysi bayt(lar)ida iyhom san’ati qo‘llangan?',
      options: {
        A: 'faqat 1',
        B: '1 va 7',
        C: '3 va 4',
        D: 'faqat 3',
      },
      points: 1,
    },
    {
      id: 'q31',
      order: 31,
      type: 'test',
      passageId: 'p_gazal_6',
      prompt: 'G‘azal haqida berilgan TO‘G‘RI ma’lumotni aniqlang.',
      options: {
        A: '9-baytda oshiq yoriga yetishsa uni jahon ichiga bekitishi tasvirlangan.',
        B: '5-baytda oshiqning o‘z raqibiga nisbatan ezgu tilaklari ifodalangan.',
        C: '3-baytda ma’shuqaning og‘zi va belini izlayotgan mudaqqiqlar holati ko‘rsatilgan.',
        D: '2-baytda yor bog‘ga kirgach gullarning hasad qilib xazonday sarg‘ayishi aks etgan.',
      },
      points: 1,
    },
    {
      id: 'q32',
      order: 32,
      type: 'test',
      passageId: 'p_gazal_6',
      prompt: 'G‘azal haqida berilgan XATO hukmni aniqlang.',
      options: {
        A: 'Maqta’da falsafiy-didaktik mazmun yetakchilik qiladi.',
        B: '7-baytda “sokin o‘lmoq” birikmasi 2 xil ma’noni ifodalagan.',
        C: '1-baytda qizil rang o‘xshatish asosi vazifasini bajargan.',
        D: '8-baytda yorning qora xoli shakaristonga qiyoslangan.',
      },
      points: 1,
    },

    // Moslashtirish (33-35)
    {
      id: 'q33',
      order: 33,
      type: 'matching',
      matchingGroupId: 'mg_33_35',
      prompt:
        '33-gapga mos keladigan javobni (A–F) tanlang:\n«Tariximizda bunday benazir siymolarning mavjudligi – takroran aytishga to‘g‘ri keladi – o‘ta noyob hodisadir.»',
      matchingOptions: MATCHING_33_35_OPTIONS,
      points: 1,
    },
    {
      id: 'q34',
      order: 34,
      type: 'matching',
      matchingGroupId: 'mg_33_35',
      prompt:
        '34-gapga mos keladigan javobni (A–F) tanlang:\n«Chin so‘z – mo‘tabar, yaxshi so‘z qisqa – muxtasar.»',
      matchingOptions: MATCHING_33_35_OPTIONS,
      points: 1,
    },
    {
      id: 'q35',
      order: 35,
      type: 'matching',
      matchingGroupId: 'mg_33_35',
      prompt:
        '35-gapga mos keladigan javobni (A–F) tanlang:\n«Inju qiymati haqida so‘zlashish mumkin – so‘z qiymati haqida so‘zlab bo‘lmaydi.»',
      matchingOptions: MATCHING_33_35_OPTIONS,
      points: 1,
    },

    // Qisqa yozma (36-39)
    {
      id: 'q36',
      order: 36,
      type: 'short_written',
      prompt:
        'Har bir ustunda ajratib ko‘rsatilgan uchala so‘z bilan ham ma’nodoshlik hosil qila oladigan so‘zni yozing.',
      extraBlock: {
        kind: 'arrow',
        content: '[ ? ]  ⟶  <u>Suzuk</u> ko‘z  /  <u>O‘jar</u> bola  /  <u>Qiyg‘och</u> qoshlar',
      },
      points: 2,
    },
    {
      id: 'q37',
      order: 37,
      type: 'short_written',
      prompt:
        'Berilgan gapda qo‘llanishi lozim bo‘lgan tinish belgilari to‘g‘ri ketma-ketlikda ko‘rsatilgan javobni aniqlang.',
      extraBlock: {
        kind: 'text',
        content:
          'Hind donishmandi shunday naql qiladi Oqilona suhbatlashishning sharti ikkita yoqimli gapir xushomad qilma faxrlanib so‘zla maqtanma',
      },
      points: 2,
    },
    {
      id: 'q38',
      order: 38,
      type: 'short_written',
      prompt: 'Berilgan gapda qo‘shimchalarning vazifasiga ko‘ra qaysi turini qo‘llab bo‘lmaydi?',
      extraBlock: {
        kind: 'text',
        content:
          'Kun bo‘yi ishlab tol...qan Nazir ota ketmon dasta...ga suya...gancha xayolga toldi. Kunlar juda tez bir-birini quv...b o‘tayotgandek.',
      },
      points: 2,
    },
    {
      id: 'q39',
      order: 39,
      type: 'short_written',
      prompt: 'Ostiga chizilgan sintaktik birlik nomini yozing.',
      extraBlock: {
        kind: 'text',
        content:
          '“Qaysi tilda, - deb yozadi bir maqolasida M.Bobojonov, – sinonimlar, <u>ma’nodosh so‘zlar</u>, ko‘p bo‘lsa o‘sha til eng boy tildir”.',
      },
      points: 2,
    },

    // Ikki qismli yozma (40-44)
    {
      id: 'q40',
      order: 40,
      type: 'two_part_written',
      prompt: 'Quyida berilgan gapni sintaktik tahlil qiling va savollarga javob yozing.',
      extraBlock: {
        kind: 'text',
        content:
          '“Sharq yulduzi” – sen bizning ko‘z tikkan yulduzimizsan. Ijod ufqida hamisha <u>balqib tur</u> [1] yosh shoir va yozuvchilarga <u>yulduz</u> ...[2] yiroq bo‘lma.',
      },
      partALabel: 'a) [1] raqami o‘rnida qo‘llash mumkin bo‘lgan yordamchi so‘zni yozing:',
      partBLabel: 'b) [2] raqami o‘rnida qo‘llash mumkin bo‘lgan yordamchi so‘zni yozing:',
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },
    {
      id: 'q41',
      order: 41,
      type: 'two_part_written',
      prompt: 'Quyida berilgan gaplarni grammatik vositalar orqali bog‘lang va savollarga javob yozing.',
      extraBlock: {
        kind: 'text',
        content: `1. Jazo va nafrat orasida farq bor.
2. G‘azabni vaqt davolaydi.
3. Nafrat chorasiz darddir.
4. Jazo chora nafrat g‘azab taqozosidir.`,
      },
      partALabel:
        'a) raqamlab ko‘rsatilgan qaysi gaplar o‘zaro bog‘langan qo‘shma gapni hosil qiladi?',
      partBLabel:
        'b) raqamlab ko‘rsatilgan qaysi gaplar o‘zaro izoh munosabatli bog‘lovchisiz qo‘shma gapni hosil qiladi?',
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },
    {
      id: 'q42',
      order: 42,
      type: 'two_part_written',
      prompt: 'Aruz vazni asosida tuzilgan savollarga javob yozing.',
      partALabel: 'a) ramal bahrining asosiy rukni nomini yozing:',
      partBLabel: 'b) hazaj bahrining asosiy rukni nomini yozing:',
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },
    {
      id: 'q43',
      order: 43,
      type: 'two_part_written',
      prompt: 'She’riy parchaning qofiyasini tahlil qiling va yozing.',
      extraBlock: {
        kind: 'text',
        content: `Oy yuzungdin yetti kishvar xo‘blarig‘a infi’ol,
Dilrabolig‘ fani husnung davrida topti kamol.`,
      },
      partALabel: 'a) qofiyadosh so‘zlardagi raviyni yozing:',
      partBLabel: 'b) raviyning o‘rniga ko‘ra qofiyaning qaysi turini hosil qilganini yozing:',
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },
    {
      id: 'q44',
      order: 44,
      type: 'two_part_written',
      prompt: 'Quyidagi she’riy parcha asosida tuzilgan savollarga javob yozing.',
      extraBlock: {
        kind: 'text',
        content: `Ne tole’durki, har kimni desam yor,
Manga ul oqibat bo‘lur badandesh.
Biravdur gar ani desam ko‘zumsen,
Chekar mujgon kebi qasdimg‘a yuz nish.`,
      },
      partALabel: 'a) she’riy parchaning janrini aniqlang:',
      partBLabel: 'b) she’rdagi qaysi badiiy timsol jafokor do‘st tushunchasini ifodalagan?',
      points: 3,
      partAPoints: 1.5,
      partBPoints: 1.5,
    },

    // Esse (45)
    {
      id: 'q45',
      order: 45,
      type: 'short_written',
      prompt: 'ESSE. Quyidagi vaziyat yuzasidan o‘z munosabatingizni yozma bayon qiling.',
      extraBlock: {
        kind: 'text',
        content: `• Ayrimlar texnologik rivojlanish insoniyatga bir qator imkoniyatlar yaratganini aytishadi.
• Boshqalar esa bu orqali kiberjinoyatchilik tahdidi ortayotganligini ta’kidlashadi.

ESSE YOZILISHIGA QO‘YILADIGAN TALABLAR:
1. Fikr-mulohazalaringizni publitsistik uslubda bayon qiling.
2. Fikrlaringizni mantiqiy izchillikda, adabiy til me’yorlariga amal qilgan holda ifodalang.
3. Bayon qilinayotgan barcha fikr-mulohazalar faqat mavzu doirasida bo‘lishi lozim.

Esse uch tarkibiy qismdan iborat bo‘lishi lozim:
I. Kirish (ikki-uch jumladan iborat; berilgan vaziyat matnini aynan ko‘chirmang).
II. Asosiy qism (kamida uchta xatboshi; tomonlarning qarashlari va shaxsiy qarashlaringizni hayotiy misollar va dalillar asosida yoriting).
III. Xulosa (fikr-mulohazalarni ikki-uch jumlada umumlashtiring).

DIQQAT! Esse uchun reja tuzilmaydi, epigraf qo‘yilmaydi; esse lotin yozuvida yoziladi; kamida 100 ta so‘z yoziladi.`,
      },
      points: 24,
    },
  ],
};
