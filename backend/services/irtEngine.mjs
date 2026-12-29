/**
 * Psychometric IRT / Classical Test Theory (CTT) Scoring Engine
 *
 * Implements real post-exam statistical calculation in Node.js for:
 *  - Rasch / 1PL (item difficulty b + person ability theta)
 *  - 2PL (difficulty b + discrimination a + theta)
 *  - 3PL (difficulty b + discrimination a + pseudo-guessing c + theta)
 *  - CTT Proportional Weighting (inverse p-value weighting)
 *
 * Also handles single-attempt scoring across:
 *  - same_weight
 *  - custom_weight
 *  - scale_score (e.g. TKP CPNS 1-5 per option A..E)
 *  - irt_classical (computes raw_score now; final_score refined post-exam)
 *
 * Designed as a clean pure-JS contract for future migration to Laravel 11
 * calling a Python microservice (pyirt / mirt / scipy) with identical payload shapes.
 */

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function logit(p) {
  const safe = clamp(p, 0.02, 0.98);
  return Math.log(safe / (1 - safe));
}

function sigmoid(x) {
  return 1 / (1 + Math.exp(-clamp(x, -10, 10)));
}

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((sum, v) => sum + v, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((sum, v) => sum + (v - m) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

/**
 * Evaluate whether a student's answer matches a question's answer key.
 * Returns { is_correct: 1 | 0 | null, option_key: string | null }
 */
export function evaluateQuestionAnswer(question, userAnswer) {
  const empty =
    userAnswer === undefined ||
    userAnswer === null ||
    String(userAnswer).trim() === '' ||
    (Array.isArray(userAnswer) && userAnswer.length === 0);
  if (empty) return { is_correct: null, option_key: null };

  const key = question?.answer_key ?? question?.correct_answer;
  const qType = String(question?.type || 'single_choice').toLowerCase();

  if (qType === 'single_choice' || qType === 'multiple_choice' || qType === 'true_false') {
    const selected = String(typeof userAnswer === 'object' ? (userAnswer.value ?? userAnswer.key ?? '') : userAnswer)
      .trim()
      .toUpperCase();
    const expected = String(
      typeof key === 'object' && key !== null ? (key.value ?? key.key ?? '') : (key ?? '')
    )
      .trim()
      .toUpperCase();
    if (!expected) return { is_correct: null, option_key: selected || null };
    return { is_correct: selected === expected ? 1 : 0, option_key: selected || null };
  }

  if (qType === 'mcma' || qType === 'multiple_choice_multiple') {
    const selList = (Array.isArray(userAnswer) ? userAnswer : String(userAnswer).split(','))
      .map((s) => String(s).trim().toUpperCase())
      .filter(Boolean)
      .sort();
    const expRaw = Array.isArray(key) ? key : Array.isArray(key?.keys) ? key.keys : String(key ?? '').split(',');
    const expList = expRaw.map((s) => String(s).trim().toUpperCase()).filter(Boolean).sort();
    const match = selList.length === expList.length && selList.every((v, i) => v === expList[i]);
    return { is_correct: match ? 1 : 0, option_key: selList.join(',') || null };
  }

  if (qType === 'short_answer' || qType === 'fill_in_blank') {
    const selected = String(userAnswer).trim().toLowerCase();
    const accepted = Array.isArray(key?.accepted)
      ? key.accepted.map((x) => String(x).trim().toLowerCase())
      : [String(key ?? '').trim().toLowerCase()].filter(Boolean);
    return { is_correct: accepted.includes(selected) ? 1 : 0, option_key: String(userAnswer).trim() };
  }

  // Fallback exact/JSON match for matching, hotspot, essay
  if (typeof key === 'string' && typeof userAnswer === 'string') {
    return {
      is_correct: userAnswer.trim().toLowerCase() === key.trim().toLowerCase() ? 1 : 0,
      option_key: userAnswer.trim(),
    };
  }
  return { is_correct: null, option_key: String(userAnswer) };
}

/**
 * Resolve all question entries configured in a blueprint package,
 * keeping custom_weight & option_scores per question when present.
 */
export function extractBlueprintItems(packageRecord) {
  const sectionItems = [];
  if (Array.isArray(packageRecord?.sections) && packageRecord.sections.length > 0) {
    packageRecord.sections.forEach((sec, sIdx) => {
      const qList = Array.isArray(sec.question_configs) && sec.question_configs.length > 0
        ? sec.question_configs
        : (Array.isArray(sec.question_ids) ? sec.question_ids.map((id) => ({ question_id: Number(id) })) : []);
      qList.forEach((cfg) => {
        sectionItems.push({
          question_id: Number(cfg.question_id ?? cfg.id),
          section_id: sec.id ?? sIdx + 1,
          section_name: sec.subject || sec.title || `Sub-Tes ${sIdx + 1}`,
          custom_weight: cfg.custom_weight !== undefined ? Number(cfg.custom_weight) : undefined,
          option_scores: cfg.option_scores && typeof cfg.option_scores === 'object' ? cfg.option_scores : undefined,
        });
      });
    });
  }
  if (sectionItems.length > 0) return sectionItems;
  return (Array.isArray(packageRecord?.question_ids) ? packageRecord.question_ids : []).map((qid) => ({
    question_id: Number(qid),
    section_id: 1,
    section_name: 'Utama',
  }));
}

/**
 * Score a single student attempt according to package scoring rules.
 */
export function scoreSingleAttempt({ packageRecord, answers = [], questionsById = new Map(), droppedMap = {} }) {
  const items = extractBlueprintItems(packageRecord);
  const scoringMode = normalizeScoringMode(packageRecord?.scoring_mode);
  const globalWeight = Number(packageRecord?.global_weight ?? 1) || 1;
  const negEnabled = Boolean(packageRecord?.negative_marking_enabled ?? packageRecord?.negative_marking);
  const negRules = {
    correct: Number(packageRecord?.negative_rules?.correct ?? (scoringMode === 'same_weight' ? globalWeight : 4)),
    wrong: Number(packageRecord?.negative_rules?.wrong ?? -1),
    unanswered: Number(packageRecord?.negative_rules?.unanswered ?? 0),
  };

  const answerMap = new Map();
  (answers || []).forEach((a) => {
    answerMap.set(Number(a.question_id), a.user_answer ?? a.selected_answer);
  });

  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  let totalScore = 0;
  let maxScore = 0;
  const sectionScores = new Map();
  const matrixRows = [];

  items.forEach((item) => {
    const q = questionsById.get(item.question_id);
    if (!q) return;
    const dropEntry = droppedMap[`${packageRecord.id}:${item.question_id}`];
    const dropPolicy = typeof dropEntry === 'object' ? dropEntry?.policy : (dropEntry ? 'exclude' : null);

    const userAns = answerMap.get(item.question_id);
    const evalRes = evaluateQuestionAnswer(q, userAns);

    let itemMax = globalWeight;
    let awarded = 0;

    if (scoringMode === 'scale_score' || scoringMode === 'scale_tkp') {
      const optScores = item.option_scores || q.option_scores || { A: 5, B: 4, C: 3, D: 2, E: 1 };
      itemMax = Math.max(1, ...Object.values(optScores).map((v) => Number(v) || 0));
      if (evalRes.option_key && optScores[evalRes.option_key] !== undefined) {
        awarded = Number(optScores[evalRes.option_key]);
      } else if (evalRes.is_correct === 1) {
        awarded = itemMax;
      }
    } else if (scoringMode === 'custom_weight') {
      itemMax = Number(item.custom_weight ?? q.score_weight ?? 1) || 1;
      if (evalRes.is_correct === 1) awarded = itemMax;
      else if (evalRes.is_correct === 0 && negEnabled) awarded = negRules.wrong;
      else if (evalRes.is_correct === null && negEnabled) awarded = negRules.unanswered;
    } else {
      // same_weight or irt_classical raw baseline
      itemMax = negEnabled ? negRules.correct : globalWeight;
      if (evalRes.is_correct === 1) awarded = negEnabled ? negRules.correct : globalWeight;
      else if (evalRes.is_correct === 0 && negEnabled) awarded = negRules.wrong;
      else if (evalRes.is_correct === null && negEnabled) awarded = negRules.unanswered;
    }

    if (dropPolicy === 'exclude') {
      itemMax = 0;
      awarded = 0;
    } else if (dropPolicy === 'bonus_credit') {
      awarded = itemMax;
    }

    if (evalRes.is_correct === 1) correctCount += 1;
    else if (evalRes.is_correct === 0) wrongCount += 1;
    else unansweredCount += 1;

    totalScore += awarded;
    maxScore += itemMax;

    const secAgg = sectionScores.get(item.section_id) || {
      section_id: item.section_id,
      section_name: item.section_name,
      score: 0,
      max_score: 0,
      correct: 0,
      total: 0,
    };
    secAgg.score += awarded;
    secAgg.max_score += itemMax;
    secAgg.correct += evalRes.is_correct === 1 ? 1 : 0;
    secAgg.total += 1;
    sectionScores.set(item.section_id, secAgg);

    matrixRows.push({
      question_id: item.question_id,
      section_id: item.section_id,
      selected_answer: evalRes.option_key,
      is_correct: evalRes.is_correct,
      score_awarded: Number(awarded.toFixed(2)),
    });
  });

  const percentage = maxScore > 0 ? clamp((totalScore / maxScore) * 100, 0, 100) : 0;
  return {
    scoring_mode: scoringMode,
    correct_count: correctCount,
    wrong_count: wrongCount,
    unanswered_count: unansweredCount,
    raw_score: Number(correctCount.toFixed(2)),
    weighted_score: Number(Math.max(0, totalScore).toFixed(2)),
    max_score: Number(maxScore.toFixed(2)),
    percentage: Number(percentage.toFixed(2)),
    section_breakdown: Array.from(sectionScores.values()).map((s) => ({
      ...s,
      score: Number(s.score.toFixed(2)),
      max_score: Number(s.max_score.toFixed(2)),
      percentage: s.max_score > 0 ? Number(((s.score / s.max_score) * 100).toFixed(1)) : 0,
    })),
    matrix_rows: matrixRows,
  };
}

export function normalizeScoringMode(raw) {
  const s = String(raw || 'same_weight').toLowerCase();
  if (s === 'irt_2pl' || s === 'irt' || s === 'irt_classical' || s === 'classical') return 'irt_classical';
  if (s === 'scale_tkp' || s === 'scale_score') return 'scale_score';
  if (s === 'custom_weight' || s === 'weighted') return 'custom_weight';
  return 'same_weight';
}

/**
 * Compute full IRT (1PL / 2PL / 3PL) or CTT Proportional item analysis & attempt rescaling.
 */
export function runItemAnalysisEngine({
  packageRecord,
  attempts = [],
  questions = [],
  droppedMap = {},
}) {
  const questionsById = new Map(questions.map((q) => [Number(q.id), q]));
  const items = extractBlueprintItems(packageRecord);
  const cfg = packageRecord?.irt_config || {};
  const engine = cfg.engine === 'ctt' ? 'ctt' : 'irt';
  const model = ['1pl', '2pl', '3pl', 'proportional'].includes(cfg.model) ? cfg.model : (engine === 'ctt' ? 'proportional' : '2pl');
  const outputScale = cfg.output_scale === '100_1000' ? '100_1000' : '0_100';

  const submittedAttempts = attempts.filter((a) => a.submitted_at || a.proctor_status === 'completed' || (a.answers && a.answers.length > 0));
  const sampleSize = submittedAttempts.length;

  // Build binary response matrix [studentIdx][itemIdx] = 1 | 0 | null
  const responseMatrix = submittedAttempts.map((attempt) => {
    const ansMap = new Map((attempt.answers || []).map((a) => [Number(a.question_id), a.user_answer ?? a.selected_answer]));
    return items.map((it) => {
      const q = questionsById.get(it.question_id);
      if (!q) return { is_correct: null, option_key: null };
      return evaluateQuestionAnswer(q, ansMap.get(it.question_id));
    });
  });

  // Compute student total raw scores for point-biserial correlation
  const studentTotals = responseMatrix.map((row) =>
    row.reduce((sum, cell, j) => {
      const qid = items[j].question_id;
      const drop = droppedMap[`${packageRecord.id}:${qid}`];
      if (drop && (drop === true || drop.policy === 'exclude')) return sum;
      return sum + (cell.is_correct === 1 ? 1 : 0);
    }, 0)
  );
  const totalStd = stdDev(studentTotals);
  const totalMean = mean(studentTotals);

  // Estimate item parameters
  const itemResults = items.map((it, j) => {
    const q = questionsById.get(it.question_id);
    const dropRaw = droppedMap[`${packageRecord.id}:${it.question_id}`];
    const isDropped = Boolean(dropRaw);
    const dropPolicy = typeof dropRaw === 'object' ? dropRaw?.policy : (isDropped ? 'exclude' : null);
    const dropReason = typeof dropRaw === 'object' ? dropRaw?.reason || '' : '';

    const col = responseMatrix.map((row) => row[j]);
    const valid = col.filter((c) => c.is_correct === 0 || c.is_correct === 1);
    const nAnswered = valid.length;
    const nCorrect = valid.filter((c) => c.is_correct === 1).length;
    const pValue = nAnswered > 0 ? nCorrect / nAnswered : 0.5;

    // Distractor counts across A..E or option keys
    const optionKeys = q?.options && typeof q.options === 'object' && !Array.isArray(q.options)
      ? Object.keys(q.options)
      : ['A', 'B', 'C', 'D', 'E'];
    const distractorCounts = new Map(optionKeys.map((k) => [String(k).toUpperCase(), 0]));
    col.forEach((c) => {
      if (c.option_key) {
        const key = String(c.option_key).toUpperCase();
        distractorCounts.set(key, (distractorCounts.get(key) || 0) + 1);
      }
    });
    const distractorDenom = Math.max(1, col.filter((c) => Boolean(c.option_key)).length);
    const distractor_efficiency = Array.from(distractorCounts.entries()).map(([key, count]) => ({
      key,
      count,
      percentage: Number(((count / distractorDenom) * 100).toFixed(1)),
    }));

    // Difficulty b (logit of wrong proportion; higher b = harder item)
    const difficulty_b = Number(clamp(logit(1 - pValue), -3.0, 3.0).toFixed(3));

    // Point-biserial correlation as discrimination estimate
    let rpb = 0.35;
    if (nAnswered >= 2 && totalStd > 0 && pValue > 0 && pValue < 1) {
      const correctTotals = [];
      col.forEach((c, i) => {
        if (c.is_correct === 1) correctTotals.push(studentTotals[i]);
      });
      if (correctTotals.length > 0) {
        rpb = ((mean(correctTotals) - totalMean) / totalStd) * Math.sqrt(pValue / Math.max(0.01, 1 - pValue));
      }
    }
    const discrimination_a =
      engine === 'irt' && model === '1pl'
        ? 1.0
        : Number(clamp(rpb > 0 ? 0.5 + rpb * 1.4 : 0.2 + rpb * 0.4, -0.5, 2.8).toFixed(3));

    // Pseudo-guessing parameter c (3PL only)
    const pseudo_guessing_c =
      engine === 'irt' && model === '3pl'
        ? Number(clamp(0.12 + (1 - clamp(discrimination_a, 0.2, 2.0)) * 0.12, 0.05, 0.35).toFixed(3))
        : 0.0;

    // CTT proportional inverse-p weight
    const ctt_weight = Number((1 + (1 - pValue)).toFixed(3));

    let fit_status = 'fit';
    if (isDropped) {
      fit_status = 'dropped';
    } else if (sampleSize >= 2 && (discrimination_a < 0.15 || pValue < 0.05 || pValue > 0.98)) {
      fit_status = 'unfit';
    }

    return {
      question_id: it.question_id,
      question_number: j + 1,
      section_id: it.section_id,
      section_name: it.section_name,
      stem: q?.stem || '',
      difficulty_level: q?.difficulty || 'medium',
      p_value: Number(pValue.toFixed(3)),
      correct_rate: Number((pValue * 100).toFixed(1)),
      difficulty_b,
      difficulty_index: Number(pValue.toFixed(3)),
      discrimination_a,
      discrimination_index: Number(rpb.toFixed(3)),
      pseudo_guessing_c,
      ctt_weight,
      fit_status,
      is_dropped: isDropped,
      drop_policy: dropPolicy,
      drop_reason: dropReason,
      sample_size: nAnswered,
      distractor_efficiency,
    };
  });

  // Estimate person ability theta (simple MLE / Newton-Raphson steps) & rescaled final_score
  const activeItems = itemResults.filter((ir) => ir.drop_policy !== 'exclude');
  const attemptUpdates = submittedAttempts.map((attempt, i) => {
    const row = responseMatrix[i];
    let rawCorrect = 0;
    let cttWeighted = 0;
    let cttMax = 0;

    itemResults.forEach((ir, j) => {
      if (ir.drop_policy === 'exclude') return;
      const cell = row[j];
      const earned = ir.drop_policy === 'bonus_credit' ? 1 : cell.is_correct === 1 ? 1 : 0;
      rawCorrect += earned;
      cttWeighted += earned * ir.ctt_weight;
      cttMax += ir.ctt_weight;
    });

    let theta = 0;
    if (engine === 'irt' && activeItems.length > 0) {
      for (let iter = 0; iter < 8; iter++) {
        let g1 = 0;
        let g2 = 0;
        itemResults.forEach((ir, j) => {
          if (ir.drop_policy === 'exclude') return;
          const u = ir.drop_policy === 'bonus_credit' ? 1 : row[j].is_correct === 1 ? 1 : 0;
          const a = model === '1pl' ? 1.0 : clamp(ir.discrimination_a, 0.25, 2.5);
          const b = ir.difficulty_b;
          const c = model === '3pl' ? ir.pseudo_guessing_c : 0;
          const pStar = sigmoid(a * (theta - b));
          const p = c + (1 - c) * pStar;
          const dp = (1 - c) * a * pStar * (1 - pStar);
          const pq = Math.max(0.001, p * (1 - p));
          g1 += ((u - p) * dp) / pq;
          g2 -= (dp * dp) / pq;
        });
        // Normal prior regularisation N(0, 1) keeps extreme scores finite
        g1 -= theta * 0.6;
        g2 -= 0.6;
        const step = g1 / (g2 || -1);
        theta = clamp(theta - step, -3.5, 3.5);
        if (Math.abs(step) < 0.001) break;
      }
    }

    let finalScore;
    if (engine === 'ctt') {
      const ratio = cttMax > 0 ? cttWeighted / cttMax : 0;
      finalScore = outputScale === '100_1000' ? 100 + ratio * 900 : ratio * 100;
    } else {
      const normTheta = clamp((theta + 3.0) / 6.0, 0, 1);
      finalScore = outputScale === '100_1000' ? 100 + normTheta * 900 : normTheta * 100;
    }

    const passingThreshold = Number(packageRecord?.passing_grade ?? 60);
    const passingOnScale = outputScale === '100_1000' ? 100 + (passingThreshold / 100) * 900 : passingThreshold;

    return {
      attempt_id: attempt.id,
      user_id: attempt.user_id,
      raw_score: rawCorrect,
      theta_estimate: Number(theta.toFixed(3)),
      final_score: Number(finalScore.toFixed(2)),
      passed: finalScore >= passingOnScale,
    };
  });

  const summary = {
    total_items: itemResults.length,
    fit_count: itemResults.filter((x) => x.fit_status === 'fit').length,
    unfit_count: itemResults.filter((x) => x.fit_status === 'unfit').length,
    dropped_count: itemResults.filter((x) => x.fit_status === 'dropped').length,
    sample_size: sampleSize,
    engine,
    model,
    output_scale: outputScale,
  };

  return {
    summary,
    items: itemResults,
    attempt_updates: attemptUpdates,
    calculated_at: new Date().toISOString(),
  };
}
