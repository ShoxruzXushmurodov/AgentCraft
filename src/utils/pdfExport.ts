import { jsPDF } from 'jspdf';
import type { AnswerLetter, QuestionItem, TestStatus } from '../data/questions';

export interface PdfExportPayload {
  name: string;
  age?: number;
  telegram: string;
  region?: string;
  district?: string;
  testTitle: string;
  status: TestStatus;
  answers: string;
  questions: QuestionItem[];
  warnings?: string[];
  startedAtMs?: number;
  finishedAtMs?: number;
  footerText?: string;
}

function normalizeForPdf(input: string): string {
  return input
    .replace(/[\u2018\u2019\u02BB\u02BC`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E\n]/g, '');
}

function formatDateTime(ms?: number): string {
  if (!ms) return '-';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDuration(startMs?: number, endMs?: number): string {
  if (!startMs || !endMs) return '-';
  const sec = Math.max(0, Math.round((endMs - startMs) / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const STATUS_LABELS: Record<TestStatus, string> = {
  topshirildi: 'Topshirildi',
  'vaqt tugadi': 'Vaqt tugadi',
  'chiqib ketgan': 'Chiqib ketgan (bekor qilindi)',
  jarayonda: 'Jarayonda',
};

export function downloadTestResultPdf(payload: PdfExportPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = 18;
    }
  };

  // Header band
  doc.setFillColor(15, 82, 87);
  doc.rect(margin, y - 6, maxWidth, 16, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(normalizeForPdf(payload.testTitle || 'AgentCraft testi'), margin + 4, y + 3);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Nomzod test natijasi hisoboti', margin + 4, y + 8);
  y += 18;

  // Candidate summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text("Nomzod ma'lumotlari", margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const metaRows: Array<[string, string]> = [
    ['Ism va familiya:', payload.name || '-'],
    ['Telegram:', payload.telegram || '-'],
    ...(payload.age ? [['Yosh:', String(payload.age)] as [string, string]] : []),
    ...(payload.region
      ? [
          [
            'Hudud:',
            `${payload.region}${payload.district ? `, ${payload.district}` : ''}`,
          ] as [string, string],
        ]
      : []),
    ['Holat:', STATUS_LABELS[payload.status] || payload.status],
    ['Yakunlangan sana:', formatDateTime(payload.finishedAtMs)],
    ['Sarflangan vaqt:', formatDuration(payload.startedAtMs, payload.finishedAtMs)],
    ['Ogohlantirishlar:', String(payload.warnings?.length ?? 0)],
  ];

  for (const [label, value] of metaRows) {
    ensureSpace(6);
    doc.setFont('helvetica', 'bold');
    doc.text(normalizeForPdf(label), margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(normalizeForPdf(value), margin + 42, y);
    y += 5.5;
  }

  y += 4;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Questions & Answers
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Savollar va tanlangan javoblar', margin, y);
  y += 7;

  payload.questions.forEach((q, idx) => {
    const ch = payload.answers[idx] ?? '-';
    const isAnswered = ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D';
    const answerText = isAnswered
      ? `${ch}) ${q.options[ch as AnswerLetter]}`
      : 'Javob berilmagan (-)';

    const qLines = doc.splitTextToSize(
      normalizeForPdf(`${idx + 1}. [${q.group}] ${q.text}`),
      maxWidth
    ) as string[];
    const aLines = doc.splitTextToSize(normalizeForPdf(`Javob: ${answerText}`), maxWidth - 4) as string[];

    ensureSpace(qLines.length * 5 + aLines.length * 5 + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(qLines, margin, y);
    y += qLines.length * 4.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    if (isAnswered) {
      doc.setTextColor(15, 82, 87);
    } else {
      doc.setTextColor(100, 116, 139);
    }
    doc.text(aLines, margin + 3, y);
    y += aLines.length * 4.8 + 3;
  });

  if (payload.warnings && payload.warnings.length > 0) {
    ensureSpace(14);
    y += 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(185, 28, 28);
    doc.text("Qayd etilgan ogohlantirishlar:", margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const w of payload.warnings) {
      const wLines = doc.splitTextToSize(normalizeForPdf(`- ${w}`), maxWidth) as string[];
      ensureSpace(wLines.length * 4.5 + 2);
      doc.text(wLines, margin, y);
      y += wLines.length * 4.5;
    }
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  const footerLabel = normalizeForPdf(payload.footerText || 'Powered by Shoxruz Pirnazarov');
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(footerLabel, margin, pageHeight - 8);
    doc.text(`${p} / ${totalPages}`, pageWidth - margin - 12, pageHeight - 8);
  }

  const safeSlug = payload.telegram.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase() || 'nomzod';
  doc.save(`natija-${safeSlug}.pdf`);
}
