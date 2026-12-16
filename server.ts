import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ONA_TILI_10_VARIANT_MOCK, ONA_TILI_10_VARIANT_MOCK_ID } from './src/data/onaTili10VariantMock.ts';
import { ONA_TILI_6_VARIANT_MOCK, ONA_TILI_6_VARIANT_MOCK_ID } from './src/data/onaTili6VariantMock.ts';
import {
  DEFAULT_RASCH_CONFIG,
  calibrateRaschCohort,
  normalizeRaschConfig,
  round2,
  scoreSingleParticipantRasch,
  scoreToGrade,
  type RaschConfig,
  type RaschItemStat,
  type RaschPersonInput,
} from './shared/rasch.ts';
import {
  buildCandidateItemAnalysis,
  buildRaschItems,
  buildRaschPersonInput,
  gradeMockSubmission,
} from './src/utils/mockGrading.ts';
import type {
  MockAnswerValue,
  MockKeyEntry,
  MockQuestion,
  MockQuestionGrade,
  MockTest,
} from './src/types/mock.ts';
import { BUILTIN_MOCK_KEYS } from './server/data/builtinMockKeys.ts';
import {
  restBatchCommit,
  restGetDoc,
  restQueryByField,
  type RestCommitWrite,
} from './server/firebaseRest.ts';
import {
  requireAdminToken,
  type AdminAuthenticatedRequest,
} from './server/verifyFirebaseToken.ts';

const PORT = Number(process.env.PORT || 3000);
const ID_REGEX = /^[a-zA-Z0-9_-]{2,80}$/;

function getMockResultDocId(mockId: string, telegram: string): string {
  const handle = telegram.trim().replace(/^@/, '').toLowerCase();
  return `${mockId}_${handle}`;
}

function normalizeMockFromRest(
  id: string,
  data: Record<string, unknown>
): MockTest {
  const rawQuestions = Array.isArray(data.questions) ? (data.questions as MockQuestion[]) : [];
  return {
    id,
    title: String(data.title ?? ''),
    subjectId: String(data.subjectId ?? 'ona_tili'),
    subjectName: String(data.subjectName ?? 'Ona tili va adabiyot'),
    mode: (data.mode as MockTest['mode']) ?? 'mashq',
    status: (data.status as MockTest['status']) ?? 'draft',
    durationMinutes: Number(data.durationMinutes ?? 60),
    minAge: typeof data.minAge === 'number' ? data.minAge : null,
    maxAge: typeof data.maxAge === 'number' ? data.maxAge : null,
    startsAtMs: typeof data.startsAt === 'number' ? data.startsAt : null,
    entryEndsAtMs: typeof data.entryEndsAt === 'number' ? data.entryEndsAt : null,
    closesAtMs: typeof data.closesAt === 'number' ? data.closesAt : null,
    resultsReleaseAtMs: typeof data.resultsReleaseAt === 'number' ? data.resultsReleaseAt : null,
    liveStartedAtMs: typeof data.liveStartedAt === 'number' ? data.liveStartedAt : null,
    resultsPublished: Boolean(data.resultsPublished ?? false),
    raschConfig: data.raschConfig
      ? normalizeRaschConfig(data.raschConfig as Partial<RaschConfig>)
      : { ...DEFAULT_RASCH_CONFIG },
    passages: Array.isArray(data.passages) ? (data.passages as MockTest['passages']) : [],
    questions: rawQuestions.slice().sort((a, b) => a.order - b.order),
    createdAtMs: typeof data.createdAt === 'number' ? data.createdAt : undefined,
    updatedAtMs: typeof data.updatedAt === 'number' ? data.updatedAt : undefined,
  };
}

function toTimestampDate(ms: number | null | undefined): Date | null {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  return new Date(ms);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Admin-only endpoint: retrieve built-in server answer keys to seed/edit in Firestore
  app.get(
    '/api/admin/builtin-keys/:mockId',
    requireAdminToken,
    (req: AdminAuthenticatedRequest, res) => {
      const mockId = String(req.params.mockId || '').trim();
      if (!ID_REGEX.test(mockId)) {
        res.status(400).json({ error: "Noto'g'ri mock ID." });
        return;
      }
      const keys = BUILTIN_MOCK_KEYS[mockId];
      if (!keys) {
        res.status(404).json({ error: "Ushbu mock uchun ichki kalit topilmadi." });
        return;
      }
      res.json({ mockId, keys });
    }
  );

  // Server-side candidate scoring endpoint (returns non-secret score & Rasch analysis; zero keys exposed)
  app.post('/api/mock/score', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        mockId?: unknown;
        answers?: unknown;
      };
      const mockId = typeof body.mockId === 'string' ? body.mockId.trim() : '';
      if (!ID_REGEX.test(mockId)) {
        res.status(400).json({ error: "Noto'g'ri mock ID." });
        return;
      }
      if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
        res.status(400).json({ error: "Javoblar formati noto'g'ri." });
        return;
      }
      const answers = body.answers as Record<string, MockAnswerValue>;

      // Load mock definition (from public Firestore or built-in fallback)
      let mock: MockTest | null = null;
      const remoteMockDoc = await restGetDoc('mockTests', mockId);
      if (remoteMockDoc) {
        mock = normalizeMockFromRest(remoteMockDoc.id, remoteMockDoc.data);
      } else if (mockId === ONA_TILI_10_VARIANT_MOCK_ID) {
        mock = ONA_TILI_10_VARIANT_MOCK;
      } else if (mockId === ONA_TILI_6_VARIANT_MOCK_ID) {
        mock = ONA_TILI_6_VARIANT_MOCK;
      }

      if (!mock) {
        res.status(404).json({ error: 'Mock topilmadi.' });
        return;
      }

      // Enforce post-23:00 Tashkent release lock for scheduled live mocks
      if (mock.resultsReleaseAtMs && Date.now() < mock.resultsReleaseAtMs && !mock.resultsPublished) {
        res.json({
          available: false,
          releaseAtMs: mock.resultsReleaseAtMs,
          message:
            "Barcha ishtirokchilarning javoblari va Rasch 1PL natijalari Toshkent vaqti bilan soat 23:00 dan keyin e'lon qilinadi.",
        });
        return;
      }

      // Answer keys must come strictly from server memory (never client!)
      const keyMap = BUILTIN_MOCK_KEYS[mockId];
      if (!keyMap) {
        res.json({
          available: false,
          message:
            "Ushbu mock javoblari admin tomonidan tekshirilib e'lon qilingach ko'rsatiladi.",
        });
        return;
      }

      // Load saved calibration (non-PII, public item difficulties & thresholds)
      const calDoc = await restGetDoc('mockCalibration', mockId);
      const savedItemStats =
        calDoc && Array.isArray(calDoc.data.itemStats)
          ? (calDoc.data.itemStats as RaschItemStat[])
          : null;
      const savedConfig = calDoc
        ? normalizeRaschConfig({
            enabled: Boolean(calDoc.data.enabled ?? true),
            scaleMean: Number(calDoc.data.scaleMean ?? 50),
            scaleSlope: Number(calDoc.data.scaleSlope ?? 10),
            minSampleSize: Number(calDoc.data.minSampleSize ?? 10),
            thresholds: calDoc.data.thresholds as RaschConfig['thresholds'],
          })
        : normalizeRaschConfig(mock.raschConfig);
      const cohortCount = calDoc ? Number(calDoc.data.participantCount ?? 0) : 0;

      const grading = gradeMockSubmission(mock.questions, answers, keyMap);
      const personInput = buildRaschPersonInput('candidate', mock.questions, grading, keyMap);

      if (!savedConfig.enabled) {
        const pct =
          grading.maxRawScore > 0
            ? round2((grading.totalScore / grading.maxRawScore) * 100)
            : 0;
        res.json({
          available: true,
          raschEnabled: false,
          raschScore: pct,
          grade: scoreToGrade(pct, savedConfig.thresholds),
          theta: 0,
          thetaSe: 0,
          isProvisional: grading.needsManualReview,
          rawScore: grading.totalScore,
          maxRawScore: grading.maxRawScore,
          correctCount: personInput.correctCount,
          incorrectCount: personInput.incorrectCount,
          ungradedCount: personInput.ungradedCount,
          totalQuestions: mock.questions.length,
          needsManualReview: grading.needsManualReview,
          itemAnalysis: buildCandidateItemAnalysis(
            mock.questions,
            grading,
            keyMap,
            savedItemStats ?? []
          ),
        });
        return;
      }

      const estimate = scoreSingleParticipantRasch(
        personInput,
        savedItemStats,
        savedConfig,
        cohortCount
      );

      res.json({
        available: true,
        raschEnabled: true,
        raschScore: estimate.raschScore,
        grade: estimate.grade,
        theta: estimate.theta,
        thetaSe: estimate.thetaSe,
        isProvisional: estimate.isProvisional || grading.needsManualReview,
        rawScore: estimate.rawScore,
        maxRawScore: estimate.maxRawScore,
        correctCount: estimate.correctCount,
        incorrectCount: estimate.incorrectCount,
        ungradedCount: estimate.ungradedCount,
        totalQuestions: mock.questions.length,
        needsManualReview: grading.needsManualReview,
        itemAnalysis: buildCandidateItemAnalysis(
          mock.questions,
          grading,
          keyMap,
          savedItemStats ?? []
        ),
      });
    } catch (err) {
      console.error('Server /api/mock/score error:', err);
      res.status(500).json({ error: 'Natijani serverda hisoblashda xatolik yuz berdi.' });
    }
  });

  // Admin-only server-side Rasch 1PL calibration, scoring, and optional publish
  app.post(
    '/api/rasch/calibrate',
    requireAdminToken,
    async (req: AdminAuthenticatedRequest, res) => {
      try {
        const adminToken = req.adminUser!.idToken;
        const body = (req.body ?? {}) as {
          mockId?: unknown;
          raschConfig?: Partial<RaschConfig>;
          publishResults?: boolean;
        };

        const mockId = typeof body.mockId === 'string' ? body.mockId.trim() : '';
        if (!ID_REGEX.test(mockId)) {
          res.status(400).json({ error: "Noto'g'ri mock ID." });
          return;
        }

        const requestedPublish = Boolean(body.publishResults);
        console.log(
          `[Server Rasch] Boshlandi: mockId=${mockId}, publishResults=${requestedPublish}, admin=${req.adminUser?.email ?? 'unknown'}`
        );

        // 1. Load Mock Definition
        const mockDoc = await restGetDoc('mockTests', mockId, adminToken);
        const writes: RestCommitWrite[] = [];

        let mock: MockTest;
        if (mockDoc) {
          mock = normalizeMockFromRest(mockDoc.id, mockDoc.data);
        } else if (mockId === ONA_TILI_10_VARIANT_MOCK_ID) {
          mock = { ...ONA_TILI_10_VARIANT_MOCK };
        } else if (mockId === ONA_TILI_6_VARIANT_MOCK_ID) {
          mock = { ...ONA_TILI_6_VARIANT_MOCK };
        } else {
          res.status(404).json({ error: 'Mock topilmadi.' });
          return;
        }

        const effectiveConfig = normalizeRaschConfig(
          body.raschConfig ?? mock.raschConfig ?? DEFAULT_RASCH_CONFIG
        );
        const shouldPublish = Boolean(body.publishResults || mock.resultsPublished);

        // Persist updated mockTests doc without touching createdAt on existing Firestore docs
        if (mockDoc) {
          writes.push({
            collection: 'mockTests',
            docId: mock.id,
            fields: {
              resultsPublished: shouldPublish,
              raschConfig: effectiveConfig,
            },
            updateMaskPaths: ['resultsPublished', 'raschConfig'],
            serverTimestampFields: ['updatedAt'],
          });
        } else {
          writes.push({
            collection: 'mockTests',
            docId: mock.id,
            fields: {
              title: mock.title,
              subjectId: mock.subjectId,
              subjectName: mock.subjectName,
              mode: mock.mode,
              status: mock.status,
              durationMinutes: Math.round(mock.durationMinutes),
              minAge: mock.minAge ?? null,
              maxAge: mock.maxAge ?? null,
              startsAt: toTimestampDate(mock.startsAtMs),
              ...(mock.entryEndsAtMs ? { entryEndsAt: toTimestampDate(mock.entryEndsAtMs) } : {}),
              ...(mock.closesAtMs ? { closesAt: toTimestampDate(mock.closesAtMs) } : {}),
              ...(mock.resultsReleaseAtMs
                ? { resultsReleaseAt: toTimestampDate(mock.resultsReleaseAtMs) }
                : {}),
              liveStartedAt: toTimestampDate(mock.liveStartedAtMs),
              resultsPublished: shouldPublish,
              raschConfig: effectiveConfig,
              passages: mock.passages,
              questions: mock.questions,
            },
            serverTimestampFields: ['createdAt', 'updatedAt'],
          });
        }

        // 2. Load Answer Keys (prefer Firestore admin key doc; fall back to built-in server key & seed it)
        console.log(`[Server Rasch] Kalit o'qilmoqda: mockKeys/${mockId}`);
        const keyDoc = await restGetDoc('mockKeys', mockId, adminToken);
        let keySource = 'mockKeys';
        let keyMap: Record<string, MockKeyEntry> =
          keyDoc && keyDoc.data.keys && typeof keyDoc.data.keys === 'object'
            ? (keyDoc.data.keys as Record<string, MockKeyEntry>)
            : {};

        if (Object.keys(keyMap).length === 0 && BUILTIN_MOCK_KEYS[mockId]) {
          keySource = 'builtin';
          keyMap = BUILTIN_MOCK_KEYS[mockId];
          writes.push({
            collection: 'mockKeys',
            docId: mockId,
            fields: {
              mockId,
              keys: keyMap,
            },
            serverTimestampFields: ['updatedAt'],
          });
        }

        const hasObjectiveQuestions = mock.questions.some(
          (q) => q.type === 'test' || q.type === 'matching'
        );
        const keyedObjectiveCount = mock.questions.filter(
          (q) =>
            (q.type === 'test' || q.type === 'matching') &&
            Boolean(keyMap[q.id]?.correctOption?.trim())
        ).length;

        console.log(
          `[Server Rasch] Kalitlar holati: manba=${keySource}, jamiKalit=${Object.keys(keyMap).length}, testMoslashtirishKaliti=${keyedObjectiveCount}`
        );

        if (hasObjectiveQuestions && (Object.keys(keyMap).length === 0 || keyedObjectiveCount === 0)) {
          console.warn(`[Server Rasch] Kalit kiritilmagan: mockKeys/${mockId}`);
          res.status(400).json({
            error:
              "Kalit kiritilmagan! Avval Mocklar va muharrir bo'limidan test/moslashtirish javoblar kalitini kiriting va saqlang.",
          });
          return;
        }

        // 3. Load all mockResults for this mockId
        console.log(`[Server Rasch] mockResults o'qilmoqda: mockId=${mockId}`);
        const rawResults = await restQueryByField('mockResults', 'mockId', mockId, adminToken);
        console.log(`[Server Rasch] mockResults o'qildi: ${rawResults.length} ta hujjat`);

        const isMockClosedNow =
          mock.status === 'closed' || (mock.closesAtMs !== null && mock.closesAtMs !== undefined && Date.now() >= mock.closesAtMs);

        // Deduplicate by normalized telegram handle and keep submitted/finished entries (plus closed jarayonda with saved answers)
        const dedupedSubmitted = new Map<
          string,
          {
            docId: string;
            data: Record<string, unknown>;
            answers: Record<string, MockAnswerValue>;
            existingGrades?: Record<string, MockQuestionGrade>;
            durationMs: number;
            telegram: string;
            autoCloseNeeded: boolean;
          }
        >();

        let skippedInProgress = 0;
        for (const r of rawResults) {
          const status = String(r.data.status ?? 'jarayonda');
          const answersObj =
            r.data.answers && typeof r.data.answers === 'object' && !Array.isArray(r.data.answers)
              ? (r.data.answers as Record<string, MockAnswerValue>)
              : {};
          const hasSavedAnswers = Object.keys(answersObj).length > 0;

          if (status === 'jarayonda' && !(isMockClosedNow && hasSavedAnswers)) {
            skippedInProgress += 1;
            continue;
          }

          const telegram = String(r.data.telegram ?? '');
          const normHandle = telegram.trim().replace(/^@/, '').toLowerCase();
          if (!normHandle) continue;

          const startedMs = typeof r.data.startedAt === 'number' ? r.data.startedAt : 0;
          const finishedMs =
            typeof r.data.finishedAt === 'number'
              ? r.data.finishedAt
              : mock.closesAtMs && status === 'jarayonda'
                ? mock.closesAtMs
                : startedMs;
          const durationMs = Math.max(0, finishedMs - startedMs);

          // Keep earliest canonical submission for that user
          if (!dedupedSubmitted.has(normHandle)) {
            dedupedSubmitted.set(normHandle, {
              docId: r.id,
              data: r.data,
              answers: answersObj,
              existingGrades:
                (r.data.questionGrades as Record<string, MockQuestionGrade>) ?? undefined,
              durationMs,
              telegram,
              autoCloseNeeded: status === 'jarayonda',
            });
          }
        }

        const cohortEntries = Array.from(dedupedSubmitted.values());
        console.log(
          `[Server Rasch] Baholash tarkibi: jami=${cohortEntries.length}, o'tkazib yuborilgan(jarayonda)=${skippedInProgress}`
        );

        if (shouldPublish && cohortEntries.length === 0) {
          res.status(400).json({
            error: "E'lon qilish uchun topshirilgan natijalar topilmadi.",
          });
          return;
        }

        const raschItems = buildRaschItems(mock.questions);
        const gradingsByDocId = new Map<string, ReturnType<typeof gradeMockSubmission>>();
        const personInputs: RaschPersonInput[] = [];

        for (const entry of cohortEntries) {
          const grading = gradeMockSubmission(
            mock.questions,
            entry.answers,
            keyMap,
            entry.existingGrades
          );
          gradingsByDocId.set(entry.docId, grading);
          personInputs.push(
            buildRaschPersonInput(entry.docId, mock.questions, grading, keyMap)
          );
        }

        const calibration = calibrateRaschCohort(raschItems, personInputs, effectiveConfig);

        // Build calibration document to store in mockCalibration/{mockId}
        const calibrationDocPayload = {
          mockId,
          enabled: effectiveConfig.enabled,
          isCalibrated: calibration.isCalibrated,
          isProvisional: effectiveConfig.enabled ? calibration.isProvisional : true,
          participantCount: calibration.participantCount,
          minSampleSize: effectiveConfig.minSampleSize,
          scaleMean: effectiveConfig.scaleMean,
          scaleSlope: effectiveConfig.scaleSlope,
          thresholds: effectiveConfig.thresholds,
          personReliability: calibration.personReliability,
          cronbachAlpha: calibration.cronbachAlpha,
          meanTheta: calibration.meanTheta,
          sdTheta: calibration.sdTheta,
          itemStats: calibration.itemStats,
        };

        writes.push({
          collection: 'mockCalibration',
          docId: mockId,
          fields: calibrationDocPayload,
          serverTimestampFields: ['calibratedAt'],
        });

        // Prepare ranked list for mockResults + mockPublic updates
        interface RankedCandidate {
          docId: string;
          telegram: string;
          durationMs: number;
          autoCloseNeeded: boolean;
          grading: ReturnType<typeof gradeMockSubmission>;
          personInput: RaschPersonInput;
          raschScore: number;
          theta: number;
          thetaSe: number;
          grade: ReturnType<typeof scoreToGrade>;
          isProvisional: boolean;
          infit: number;
          outfit: number;
          displayTotalScore: number;
        }

        const ranked: RankedCandidate[] = cohortEntries.map((entry) => {
          const grading = gradingsByDocId.get(entry.docId)!;
          const pInput = personInputs.find((p) => p.participantId === entry.docId)!;
          const est = calibration.personEstimates[entry.docId];

          if (effectiveConfig.enabled && est) {
            return {
              docId: entry.docId,
              telegram: entry.telegram,
              durationMs: entry.durationMs,
              autoCloseNeeded: entry.autoCloseNeeded,
              grading,
              personInput: pInput,
              raschScore: est.raschScore,
              theta: est.theta,
              thetaSe: est.thetaSe,
              grade: est.grade,
              isProvisional: est.isProvisional,
              infit: est.personInfit,
              outfit: est.personOutfit,
              displayTotalScore: est.raschScore,
            };
          }

          const pct =
            grading.maxRawScore > 0
              ? round2((grading.totalScore / grading.maxRawScore) * 100)
              : 0;
          return {
            docId: entry.docId,
            telegram: entry.telegram,
            durationMs: entry.durationMs,
            autoCloseNeeded: entry.autoCloseNeeded,
            grading,
            personInput: pInput,
            raschScore: pct,
            theta: 0,
            thetaSe: 0,
            grade: scoreToGrade(pct, effectiveConfig.thresholds),
            isProvisional: true,
            infit: 1,
            outfit: 1,
            displayTotalScore: grading.totalScore,
          };
        });

        ranked.sort((a, b) => {
          if (b.displayTotalScore !== a.displayTotalScore) {
            return b.displayTotalScore - a.displayTotalScore;
          }
          if (b.grading.totalScore !== a.grading.totalScore) {
            return b.grading.totalScore - a.grading.totalScore;
          }
          return a.durationMs - b.durationMs;
        });

        const totalParticipants = ranked.length;
        const baseResultFieldsMask = [
          'testScore',
          'writtenScore',
          'totalScore',
          'questionGrades',
          'needsManualReview',
          'rawScore',
          'maxRawScore',
          'correctCount',
          'incorrectCount',
          'totalGradedQuestions',
          'theta',
          'thetaSe',
          'raschScore',
          'grade',
          'isProvisional',
          'personFitInfit',
          'personFitOutfit',
        ];

        const publishedDocIds: string[] = [];

        ranked.forEach((item, idx) => {
          const rank = idx + 1;
          const resultFields: Record<string, unknown> = {
            testScore: item.grading.testScore,
            writtenScore: item.grading.writtenScore,
            totalScore: item.grading.totalScore,
            questionGrades: item.grading.questionGrades,
            needsManualReview: item.grading.needsManualReview,
            rawScore: item.grading.totalScore,
            maxRawScore: item.grading.maxRawScore,
            correctCount: item.personInput.correctCount,
            incorrectCount: item.personInput.incorrectCount,
            totalGradedQuestions:
              item.personInput.correctCount + item.personInput.incorrectCount,
            theta: item.theta,
            thetaSe: item.thetaSe,
            raschScore: item.raschScore,
            grade: item.grade,
            isProvisional: item.isProvisional,
            personFitInfit: item.infit,
            personFitOutfit: item.outfit,
          };
          const maskPaths = [...baseResultFieldsMask];
          const serverTsFields: string[] = [];

          if (item.autoCloseNeeded) {
            resultFields.status = 'vaqt tugadi';
            maskPaths.push('status');
            serverTsFields.push('finishedAt');
          }

          writes.push({
            collection: 'mockResults',
            docId: item.docId,
            fields: resultFields,
            updateMaskPaths: maskPaths,
            ...(serverTsFields.length > 0 ? { serverTimestampFields: serverTsFields } : {}),
          });

          if (shouldPublish) {
            const pubId = getMockResultDocId(mockId, item.telegram);
            publishedDocIds.push(pubId);
            writes.push({
              collection: 'mockPublic',
              docId: pubId,
              fields: {
                mockId,
                mockTitle: mock.title,
                telegram: item.telegram,
                totalScore: item.displayTotalScore,
                rank,
                totalParticipants,
                raschEnabled: effectiveConfig.enabled,
                raschScore: item.raschScore,
                grade: item.grade,
                correctCount: item.personInput.correctCount,
                incorrectCount: item.personInput.incorrectCount,
                totalQuestions: mock.questions.length,
                theta: item.theta,
                thetaSe: item.thetaSe,
                isProvisional: item.isProvisional,
                rawScore: item.grading.totalScore,
                maxRawScore: item.grading.maxRawScore,
                itemAnalysis: buildCandidateItemAnalysis(
                  mock.questions,
                  item.grading,
                  keyMap,
                  calibration.itemStats
                ),
              },
              serverTimestampFields: ['publishedAt'],
            });
          }
        });

        console.log(
          `[Server Rasch] Batch commit yuborilmoqda: jamiYozuv=${writes.length}, mockPublic=${publishedDocIds.length}`
        );
        await restBatchCommit(writes, adminToken);
        console.log(
          `[Server Rasch] Muvaffaqiyatli saqlandi! mockId=${mockId}, published=${shouldPublish}, mockPublic=${publishedDocIds.length}`
        );

        res.json({
          ok: true,
          mockId,
          published: shouldPublish,
          publishedCount: publishedDocIds.length,
          publishedDocIds,
          calibration: {
            ...calibrationDocPayload,
            calibratedAtMs: Date.now(),
          },
          participantEstimates: calibration.personEstimates,
        });
      } catch (err) {
        console.error('[Server Rasch] Xatolik:', err);
        const msg = err instanceof Error ? err.message : "Kalibratsiyada xatolik yuz berdi.";
        res.status(500).json({ error: msg });
      }
    }
  );

  // Serve Vite in dev, or built dist/ in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist/index.html'));
  if (isProd) {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AgentCraft server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
