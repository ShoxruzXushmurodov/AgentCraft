export type RaschGradeLabel = 'Daraja berilmagan' | 'C' | 'C+' | 'B' | 'B+' | 'A' | 'A+';

export interface RaschGradeThresholds {
  c: number;
  cPlus: number;
  b: number;
  bPlus: number;
  a: number;
  aPlus: number;
}

export interface RaschConfig {
  enabled: boolean;
  scaleMean: number;
  scaleSlope: number;
  minSampleSize: number;
  thresholds: RaschGradeThresholds;
}

export const DEFAULT_RASCH_THRESHOLDS: RaschGradeThresholds = {
  c: 46,
  cPlus: 50,
  b: 55,
  bPlus: 60,
  a: 65,
  aPlus: 70,
};

export const DEFAULT_RASCH_CONFIG: RaschConfig = {
  enabled: true,
  scaleMean: 50,
  scaleSlope: 10,
  minSampleSize: 10,
  thresholds: { ...DEFAULT_RASCH_THRESHOLDS },
};

export interface RaschItemDefinition {
  questionId: string;
  order: number;
  maxPoints: number;
}

export interface RaschItemObservation {
  questionId: string;
  /** Fractional score in [0, 1] (0 = incorrect, 1 = full marks, intermediate for partial credit) */
  scoreRatio: number;
  /** Earned raw points */
  earned: number;
  maxPoints: number;
}

export interface RaschPersonInput {
  participantId: string;
  observations: Record<string, RaschItemObservation>;
  rawScore: number;
  maxRawScore: number;
  correctCount: number;
  incorrectCount: number;
  ungradedCount: number;
  totalQuestions: number;
}

export type DifficultyBandLabel =
  | 'Oson'
  | 'O‘rta'
  | 'Qiyin'
  | 'Ishonchsiz (kam javob)';

export interface RaschItemStat {
  questionId: string;
  order: number;
  responseCount: number;
  correctCount: number;
  correctRate: number;
  difficultyB: number;
  effectiveB: number;
  standardError: number;
  isReliable: boolean;
  difficultyLabel: DifficultyBandLabel;
}

export interface RaschPersonEstimate {
  participantId: string;
  theta: number;
  thetaMle: number;
  thetaSe: number;
  raschScore: number;
  grade: RaschGradeLabel;
  isProvisional: boolean;
  rawScore: number;
  maxRawScore: number;
  correctCount: number;
  incorrectCount: number;
  ungradedCount: number;
  totalQuestions: number;
  personInfit: number;
  personOutfit: number;
}

export interface RaschCalibrationResult {
  config: RaschConfig;
  participantCount: number;
  isCalibrated: boolean;
  isProvisional: boolean;
  personReliability: number;
  cronbachAlpha: number;
  meanTheta: number;
  sdTheta: number;
  itemStats: RaschItemStat[];
  personEstimates: Record<string, RaschPersonEstimate>;
}

export function normalizeRaschConfig(partial?: Partial<RaschConfig> | null): RaschConfig {
  const rawT = partial?.thresholds;
  const c = Number.isFinite(rawT?.c) ? Number(rawT!.c) : DEFAULT_RASCH_THRESHOLDS.c;
  const cPlus = Number.isFinite(rawT?.cPlus) ? Number(rawT!.cPlus) : DEFAULT_RASCH_THRESHOLDS.cPlus;
  const b = Number.isFinite(rawT?.b) ? Number(rawT!.b) : DEFAULT_RASCH_THRESHOLDS.b;
  const bPlus = Number.isFinite(rawT?.bPlus) ? Number(rawT!.bPlus) : DEFAULT_RASCH_THRESHOLDS.bPlus;
  const a = Number.isFinite(rawT?.a) ? Number(rawT!.a) : DEFAULT_RASCH_THRESHOLDS.a;
  const aPlus = Number.isFinite(rawT?.aPlus) ? Number(rawT!.aPlus) : DEFAULT_RASCH_THRESHOLDS.aPlus;

  return {
    enabled: partial?.enabled !== undefined ? Boolean(partial.enabled) : true,
    scaleMean: Number.isFinite(partial?.scaleMean) ? Number(partial!.scaleMean) : 50,
    scaleSlope:
      Number.isFinite(partial?.scaleSlope) && Number(partial!.scaleSlope) > 0
        ? Number(partial!.scaleSlope)
        : 10,
    minSampleSize:
      Number.isFinite(partial?.minSampleSize) && Number(partial!.minSampleSize) >= 2
        ? Math.round(Number(partial!.minSampleSize))
        : 10,
    thresholds: { c, cPlus, b, bPlus, a, aPlus },
  };
}

/**
 * 1PL Rasch Probability: P(X_ij = 1) = 1 / (1 + exp(-(theta - b)))
 */
export function raschProbability(theta: number, difficultyB: number): number {
  const z = theta - difficultyB;
  if (z >= 35) return 1 - 1e-15;
  if (z <= -35) return 1e-15;
  return 1 / (1 + Math.exp(-z));
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function round3(val: number): number {
  return Math.round(val * 1000) / 1000;
}

/**
 * Converts theta on the logit scale to a stable 0-100 standard score
 * anchored by per-test calibration parameters (scaleMean, scaleSlope).
 */
export function thetaToStandardScore(
  theta: number,
  scaleMean = 50,
  scaleSlope = 10
): number {
  const raw = scaleMean + scaleSlope * theta;
  const clamped = Math.max(0, Math.min(100, raw));
  return round2(clamped);
}

/**
 * Assigns certification grade based on calibrated standard score (0-100) and configured cutoffs.
 */
export function scoreToGrade(
  score: number,
  thresholds: RaschGradeThresholds = DEFAULT_RASCH_THRESHOLDS
): RaschGradeLabel {
  if (score >= thresholds.aPlus) return 'A+';
  if (score >= thresholds.a) return 'A';
  if (score >= thresholds.bPlus) return 'B+';
  if (score >= thresholds.b) return 'B';
  if (score >= thresholds.cPlus) return 'C+';
  if (score >= thresholds.c) return 'C';
  return 'Daraja berilmagan';
}

export function classifyDifficulty(b: number, isReliable: boolean): DifficultyBandLabel {
  if (!isReliable) return 'Ishonchsiz (kam javob)';
  if (b < -0.6) return 'Oson';
  if (b > 0.6) return 'Qiyin';
  return 'O‘rta';
}

/**
 * Estimates person ability theta via Bayesian EAP (Expected A Posteriori)
 * over [-4.5, 4.5] quadrature with N(0, 1.25^2) prior.
 * Works robustly for small samples, all-correct, and all-wrong responses.
 */
export function estimateThetaEAP(
  responses: Array<{ scoreRatio: number; difficultyB: number }>,
  priorMean = 0,
  priorSd = 1.25
): { theta: number; se: number } {
  if (responses.length === 0) {
    return { theta: 0, se: priorSd };
  }

  const gridMin = -4.5;
  const gridMax = 4.5;
  const steps = 121;
  const stepSize = (gridMax - gridMin) / (steps - 1);
  const priorVar = priorSd * priorSd;

  const logWeights: number[] = new Array(steps);
  const gridPoints: number[] = new Array(steps);
  let maxLogWeight = -Infinity;

  for (let g = 0; g < steps; g++) {
    const theta = gridMin + g * stepSize;
    gridPoints[g] = theta;
    let logLik = -0.5 * ((theta - priorMean) * (theta - priorMean)) / priorVar;

    for (let i = 0; i < responses.length; i++) {
      const { scoreRatio, difficultyB } = responses[i];
      const r = Math.max(0, Math.min(1, scoreRatio));
      const p = raschProbability(theta, difficultyB);
      logLik += r * Math.log(p) + (1 - r) * Math.log(1 - p);
    }

    logWeights[g] = logLik;
    if (logLik > maxLogWeight) maxLogWeight = logLik;
  }

  let weightSum = 0;
  let meanSum = 0;
  const probs: number[] = new Array(steps);

  for (let g = 0; g < steps; g++) {
    const w = Math.exp(logWeights[g] - maxLogWeight);
    probs[g] = w;
    weightSum += w;
    meanSum += gridPoints[g] * w;
  }

  const theta = weightSum > 0 ? meanSum / weightSum : 0;
  let varSum = 0;
  for (let g = 0; g < steps; g++) {
    const diff = gridPoints[g] - theta;
    varSum += diff * diff * probs[g];
  }
  const se = weightSum > 0 ? Math.sqrt(varSum / weightSum) : priorSd;

  return {
    theta: round3(Math.max(-4.5, Math.min(4.5, theta))),
    se: round3(se),
  };
}

/**
 * Estimates person ability via Regularized MLE (Newton-Raphson).
 * Uses small ridge regularization only to prevent divergence on 0%/100% scores.
 */
export function estimateThetaMLE(
  responses: Array<{ scoreRatio: number; difficultyB: number }>
): number {
  if (responses.length === 0) return 0;

  let rawSum = 0;
  for (const r of responses) rawSum += Math.max(0, Math.min(1, r.scoreRatio));
  const clampedSum = Math.max(0.5, Math.min(responses.length - 0.5, rawSum));
  let theta = Math.log(clampedSum / (responses.length - clampedSum));

  const isExtreme = rawSum <= 1e-6 || rawSum >= responses.length - 1e-6;
  const ridge = isExtreme ? 0.35 : 0.02;

  for (let iter = 0; iter < 30; iter++) {
    let grad = -ridge * theta;
    let info = ridge;
    for (let i = 0; i < responses.length; i++) {
      const p = raschProbability(theta, responses[i].difficultyB);
      grad += responses[i].scoreRatio - p;
      info += p * (1 - p);
    }
    const delta = Math.max(-1.0, Math.min(1.0, grad / Math.max(info, 1e-6)));
    theta = Math.max(-4.5, Math.min(4.5, theta + delta));
    if (Math.abs(delta) < 1e-4) break;
  }

  return round3(theta);
}

function computePersonFit(
  theta: number,
  responses: Array<{ scoreRatio: number; difficultyB: number }>
): { infit: number; outfit: number } {
  if (responses.length === 0) return { infit: 1, outfit: 1 };
  let outfitSum = 0;
  let infitNum = 0;
  let infitDen = 0;
  for (const r of responses) {
    const p = raschProbability(theta, r.difficultyB);
    const variance = Math.max(1e-4, p * (1 - p));
    const sqResidual = (r.scoreRatio - p) * (r.scoreRatio - p);
    outfitSum += sqResidual / variance;
    infitNum += sqResidual;
    infitDen += variance;
  }
  return {
    infit: round2(infitDen > 0 ? infitNum / infitDen : 1),
    outfit: round2(outfitSum / responses.length),
  };
}

/**
 * Runs full 2-stage 1PL Rasch calibration:
 * Stage 1: Joint Maximum Likelihood (regularized JMLE) calibrates item difficulties b_i
 *          separately from final scoring, with population ability prior N(0, 1.25^2) identification
 *          and small-sample shrinkage so sparse items cannot skew scores.
 * Stage 2: Evaluates every participant's theta_j (EAP & MLE), 0-100 scaled score, and grade
 *          against the exact same calibrated item bank.
 */
export function calibrateRaschCohort(
  items: RaschItemDefinition[],
  personsInput: RaschPersonInput[],
  rawConfig?: Partial<RaschConfig> | null
): RaschCalibrationResult {
  const config = normalizeRaschConfig(rawConfig);

  // Deduplicate persons by participantId just in case caller passed duplicates
  const dedupMap = new Map<string, RaschPersonInput>();
  for (const p of personsInput) {
    if (!dedupMap.has(p.participantId)) {
      dedupMap.set(p.participantId, p);
    }
  }
  const persons = Array.from(dedupMap.values());
  const participantCount = persons.length;
  const isProvisional = participantCount < config.minSampleSize;

  // Map item index
  const itemIds = items.map((it) => it.questionId);
  const itemCount = itemIds.length;
  const personCount = persons.length;

  // Build observation counts per item
  const itemRespCounts = new Array<number>(itemCount).fill(0);
  const itemCorrectSums = new Array<number>(itemCount).fill(0);

  for (let j = 0; j < personCount; j++) {
    const obsMap = persons[j].observations;
    for (let i = 0; i < itemCount; i++) {
      const obs = obsMap[itemIds[i]];
      if (obs) {
        itemRespCounts[i] += 1;
        itemCorrectSums[i] += Math.max(0, Math.min(1, obs.scoreRatio));
      }
    }
  }

  // Initialize b_i from smoothed empirical log-odds
  const b = new Array<number>(itemCount).fill(0);
  for (let i = 0; i < itemCount; i++) {
    const n = itemRespCounts[i];
    if (n > 0) {
      const c = itemCorrectSums[i];
      const pSmoothed = (c + 0.5) / (n + 1);
      b[i] = Math.max(-4.0, Math.min(4.0, -Math.log(pSmoothed / (1 - pSmoothed))));
    }
  }

  // Initialize theta_j from smoothed empirical log-odds
  const thetaWork = new Array<number>(personCount).fill(0);
  for (let j = 0; j < personCount; j++) {
    const obsMap = persons[j].observations;
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < itemCount; i++) {
      const obs = obsMap[itemIds[i]];
      if (obs) {
        sum += Math.max(0, Math.min(1, obs.scoreRatio));
        cnt += 1;
      }
    }
    if (cnt > 0) {
      const pSmoothed = (sum + 0.5) / (cnt + 1);
      thetaWork[j] = Math.max(-4.0, Math.min(4.0, Math.log(pSmoothed / (1 - pSmoothed))));
    }
  }

  // Stage 1: Regularized JMLE iterations (only if >= 2 persons)
  if (personCount >= 2) {
    const priorPrecisionTheta = 1 / (1.25 * 1.25); // N(0, 1.25^2) population scale anchor
    for (let outer = 0; outer < 35; outer++) {
      let maxChange = 0;

      // Update item difficulties b_i
      for (let i = 0; i < itemCount; i++) {
        const n = itemRespCounts[i];
        if (n === 0) continue;

        // Stronger Bayesian prior for sparse items prevents extreme +/-4 explosions
        const itemPriorPrecision = n < config.minSampleSize ? 1.2 : 0.25;
        let grad = -itemPriorPrecision * b[i];
        let info = itemPriorPrecision;

        for (let j = 0; j < personCount; j++) {
          const obs = persons[j].observations[itemIds[i]];
          if (!obs) continue;
          const p = raschProbability(thetaWork[j], b[i]);
          grad += p - obs.scoreRatio;
          info += p * (1 - p);
        }

        const step = Math.max(-0.75, Math.min(0.75, grad / Math.max(info, 1e-6)));
        const nextB = Math.max(-4.0, Math.min(4.0, b[i] + step));
        maxChange = Math.max(maxChange, Math.abs(nextB - b[i]));
        b[i] = nextB;
      }

      // Update working person abilities theta_j under population prior N(0, 1.25^2)
      let thetaSum = 0;
      for (let j = 0; j < personCount; j++) {
        let grad = -priorPrecisionTheta * thetaWork[j];
        let info = priorPrecisionTheta;
        const obsMap = persons[j].observations;

        for (let i = 0; i < itemCount; i++) {
          const obs = obsMap[itemIds[i]];
          if (!obs) continue;
          const p = raschProbability(thetaWork[j], b[i]);
          grad += obs.scoreRatio - p;
          info += p * (1 - p);
        }

        const step = Math.max(-0.75, Math.min(0.75, grad / Math.max(info, 1e-6)));
        const nextT = Math.max(-4.5, Math.min(4.5, thetaWork[j] + step));
        maxChange = Math.max(maxChange, Math.abs(nextT - thetaWork[j]));
        thetaWork[j] = nextT;
        thetaSum += nextT;
      }

      // Softly recenter cohort mean theta toward 0 so b_i expresses true item difficulty
      // relative to the candidate distribution (keeps 50 = average cohort ability)
      if (personCount >= config.minSampleSize) {
        const meanT = thetaSum / personCount;
        for (let j = 0; j < personCount; j++) thetaWork[j] -= meanT;
        for (let i = 0; i < itemCount; i++) {
          if (itemRespCounts[i] > 0) {
            b[i] = Math.max(-4.0, Math.min(4.0, b[i] - meanT));
          }
        }
      }

      if (maxChange < 1e-4) break;
    }
  }

  // Compute Item Stats + SE + Reliability + Small-Sample Shrinkage
  const itemStats: RaschItemStat[] = items.map((item, i) => {
    const responseCount = itemRespCounts[i];
    const correctCount = round2(itemCorrectSums[i]);
    const correctRate = responseCount > 0 ? round2((correctCount / responseCount) * 100) : 0;

    let infoSum = 0;
    for (let j = 0; j < personCount; j++) {
      if (!persons[j].observations[item.questionId]) continue;
      const p = raschProbability(thetaWork[j], b[i]);
      infoSum += p * (1 - p);
    }

    const se = responseCount > 0 ? round3(1 / Math.sqrt(Math.max(infoSum, 0.05))) : 4.0;
    const isReliable =
      responseCount >= config.minSampleSize &&
      se <= 1.15 &&
      correctCount > 0 &&
      correctCount < responseCount;

    // Dampen difficulty toward 0 if item is uncalibrated / sparse
    const shrinkage =
      responseCount <= 0 ? 0 : Math.min(1, responseCount / Math.max(1, config.minSampleSize));
    const difficultyB = round3(b[i]);
    const effectiveB = round3(difficultyB * shrinkage);

    return {
      questionId: item.questionId,
      order: item.order,
      responseCount,
      correctCount,
      correctRate,
      difficultyB,
      effectiveB,
      standardError: se,
      isReliable,
      difficultyLabel: classifyDifficulty(difficultyB, isReliable),
    };
  });

  const effectiveBByItem = new Map<string, number>();
  for (const st of itemStats) {
    effectiveBByItem.set(st.questionId, st.effectiveB);
  }

  // Stage 2: Score every participant independently against the calibrated item parameters
  const personEstimates: Record<string, RaschPersonEstimate> = {};
  const thetas: number[] = [];
  const ses: number[] = [];

  for (const person of persons) {
    const responsePairs: Array<{ scoreRatio: number; difficultyB: number }> = [];
    for (const [qId, obs] of Object.entries(person.observations)) {
      const effB = effectiveBByItem.get(qId);
      if (effB !== undefined) {
        responsePairs.push({
          scoreRatio: Math.max(0, Math.min(1, obs.scoreRatio)),
          difficultyB: effB,
        });
      }
    }

    const eap = estimateThetaEAP(responsePairs);
    const thetaMle = estimateThetaMLE(responsePairs);
    const fit = computePersonFit(eap.theta, responsePairs);
    const raschScore = thetaToStandardScore(eap.theta, config.scaleMean, config.scaleSlope);
    const grade = scoreToGrade(raschScore, config.thresholds);

    thetas.push(eap.theta);
    ses.push(eap.se);

    personEstimates[person.participantId] = {
      participantId: person.participantId,
      theta: eap.theta,
      thetaMle,
      thetaSe: eap.se,
      raschScore,
      grade,
      isProvisional,
      rawScore: round2(person.rawScore),
      maxRawScore: round2(person.maxRawScore),
      correctCount: person.correctCount,
      incorrectCount: person.incorrectCount,
      ungradedCount: person.ungradedCount,
      totalQuestions: person.totalQuestions,
      personInfit: fit.infit,
      personOutfit: fit.outfit,
    };
  }

  // Compute Person Separation Reliability & Cronbach's alpha
  let meanTheta = 0;
  let sdTheta = 0;
  let personReliability = 0;
  if (thetas.length > 1) {
    meanTheta = thetas.reduce((acc, v) => acc + v, 0) / thetas.length;
    const obsVar =
      thetas.reduce((acc, v) => acc + (v - meanTheta) * (v - meanTheta), 0) /
      (thetas.length - 1);
    sdTheta = Math.sqrt(Math.max(0, obsVar));
    const meanSqSe = ses.reduce((acc, v) => acc + v * v, 0) / ses.length;
    personReliability =
      obsVar > 1e-6 ? Math.max(0, Math.min(0.99, (obsVar - meanSqSe) / obsVar)) : 0;
  }

  const cronbachAlpha = computeCronbachAlpha(itemIds, persons);

  return {
    config,
    participantCount,
    isCalibrated: participantCount > 0,
    isProvisional,
    personReliability: round3(personReliability),
    cronbachAlpha: round3(cronbachAlpha),
    meanTheta: round3(meanTheta),
    sdTheta: round3(sdTheta),
    itemStats,
    personEstimates,
  };
}

function computeCronbachAlpha(itemIds: string[], persons: RaschPersonInput[]): number {
  if (persons.length < 2 || itemIds.length < 2) return 0;

  // Use only items attempted by at least 2 participants with non-zero variance
  let sumItemVars = 0;
  let activeItems = 0;
  const totalScores = new Array<number>(persons.length).fill(0);

  for (const qId of itemIds) {
    const vals: number[] = [];
    for (let j = 0; j < persons.length; j++) {
      const obs = persons[j].observations[qId];
      if (obs) {
        vals.push(obs.scoreRatio);
        totalScores[j] += obs.scoreRatio;
      }
    }
    if (vals.length >= 2) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const variance = vals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (vals.length - 1);
      sumItemVars += variance;
      activeItems += 1;
    }
  }

  if (activeItems < 2) return 0;
  const meanTotal = totalScores.reduce((a, b) => a + b, 0) / totalScores.length;
  const totalVar =
    totalScores.reduce((a, b) => a + (b - meanTotal) * (b - meanTotal), 0) /
    (totalScores.length - 1);

  if (totalVar <= 1e-6) return 0;
  const alpha = (activeItems / (activeItems - 1)) * (1 - sumItemVars / totalVar);
  return Math.max(0, Math.min(0.99, alpha));
}

/**
 * Scores a single participant against an existing saved calibration (if available)
 * or uncalibrated fallback (all effectiveB = 0, marked provisional).
 */
export function scoreSingleParticipantRasch(
  person: RaschPersonInput,
  savedItemStats: RaschItemStat[] | null,
  rawConfig?: Partial<RaschConfig> | null,
  cohortParticipantCount = 1
): RaschPersonEstimate {
  const config = normalizeRaschConfig(rawConfig);
  const effMap = new Map<string, number>();
  if (savedItemStats) {
    for (const st of savedItemStats) {
      effMap.set(st.questionId, st.effectiveB);
    }
  }

  const pairs: Array<{ scoreRatio: number; difficultyB: number }> = [];
  for (const [qId, obs] of Object.entries(person.observations)) {
    pairs.push({
      scoreRatio: Math.max(0, Math.min(1, obs.scoreRatio)),
      difficultyB: effMap.get(qId) ?? 0,
    });
  }

  const eap = estimateThetaEAP(pairs);
  const thetaMle = estimateThetaMLE(pairs);
  const fit = computePersonFit(eap.theta, pairs);
  const raschScore = thetaToStandardScore(eap.theta, config.scaleMean, config.scaleSlope);
  const grade = scoreToGrade(raschScore, config.thresholds);
  const isProvisional = !savedItemStats || cohortParticipantCount < config.minSampleSize;

  return {
    participantId: person.participantId,
    theta: eap.theta,
    thetaMle,
    thetaSe: eap.se,
    raschScore,
    grade,
    isProvisional,
    rawScore: round2(person.rawScore),
    maxRawScore: round2(person.maxRawScore),
    correctCount: person.correctCount,
    incorrectCount: person.incorrectCount,
    ungradedCount: person.ungradedCount,
    totalQuestions: person.totalQuestions,
    personInfit: fit.infit,
    personOutfit: fit.outfit,
  };
}
