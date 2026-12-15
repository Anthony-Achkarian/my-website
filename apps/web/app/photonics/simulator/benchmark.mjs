// Benchmark for the photonic simulation engine. Writes results.json, which the
// project page displays, so every number on the page comes from this run.
//
//   cd apps/web && npm run bench:photonics
//
// All randomness is seeded, so the output is reproducible.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as E from "./engine.ts";

const SEED = 20261215;
const rng = E.mulberry32(SEED);
const sorted = (v) => [...v].sort((a, b) => a - b);
const quantile = (v, q) => sorted(v)[Math.min(v.length - 1, Math.floor(q * v.length))];
const median = (v) => quantile(v, 0.5);

/* 1. Power conservation of the full 4×4 chip ─────────────────────────── */
function unitarityDeviation(T) {
  let worst = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      let re = 0;
      let im = 0;
      for (let k = 0; k < 4; k++) {
        const a = E.matEntry(T, i, k);
        const b = E.matEntry(T, j, k);
        re += a.re * b.re + a.im * b.im;
        im += a.im * b.re - a.re * b.im;
      }
      worst = Math.max(worst, Math.hypot(re - (i === j ? 1 : 0), im));
    }
  }
  return worst;
}
let unitarityWorst = 0;
const UNITARITY_SAMPLES = 1000;
for (let n = 0; n < UNITARITY_SAMPLES; n++) {
  const T = E.chipTransfer(E.randomPhases(rng), E.fabricatedChip(0.1 * rng()));
  unitarityWorst = Math.max(unitarityWorst, unitarityDeviation(T));
}

/* 2. Exact gradient vs. central finite differences ───────────────────── */
let gradientWorst = 0;
const GRADIENT_SAMPLES = 500;
for (let n = 0; n < GRADIENT_SAMPLES; n++) {
  const target = E.prepareTarget(E.randomRealMatrix(rng, 2));
  const chip = E.fabricatedChip(0.06 * rng());
  const p = E.randomPhases(rng);
  const g = new Float64Array(E.PARAM_COUNT);
  E.lossAndGradient(p, chip, target, g);
  for (let i = 0; i < E.PARAM_COUNT; i++) {
    const h = 1e-6;
    const a = p.slice();
    const b = p.slice();
    a[i] += h;
    b[i] -= h;
    const fd = (E.lossAndGradient(a, chip, target) - E.lossAndGradient(b, chip, target)) / (2 * h);
    gradientWorst = Math.max(gradientWorst, Math.abs(fd - g[i]) / Math.max(1e-6, Math.abs(fd)));
  }
}

/* 3. Optimizing an ideal chip toward random targets ─────────────────── */
const IDEAL_TARGETS = 500;
const ideal = { iterations: [], adam: [], polish: [], errors: [], restarts: 0, converged: 0, ms: 0 };
const solved = [];
{
  const t0 = performance.now();
  for (let n = 0; n < IDEAL_TARGETS; n++) {
    const entries = E.randomRealMatrix(rng);
    const target = E.prepareTarget(entries);
    const res = E.optimize(target, E.IDEAL_CHIP, E.randomPhases(rng), {}, SEED + n);
    ideal.iterations.push(res.iterations);
    ideal.adam.push(res.modes.filter((m) => m === "adam").length);
    ideal.polish.push(res.modes.filter((m) => m === "lm").length);
    ideal.errors.push(res.error);
    ideal.restarts += res.restarts.length;
    if (res.converged) ideal.converged += 1;
    solved.push({ entries, target, phases: res.phases });
  }
  ideal.ms = (performance.now() - t0) / IDEAL_TARGETS;
}

/* 4. Optical output vs. conventional matrix multiplication ──────────── */
const INPUTS_PER_TARGET = 100;
const productErrors = [];
let productWorstScaled = 0;
for (const { entries, target, phases } of solved.slice(0, 100)) {
  const normT = Math.hypot(...entries.flat());
  for (let k = 0; k < INPUTS_PER_TARGET; k++) {
    const x = [2 * rng() - 1, 2 * rng() - 1];
    const cmp = E.compareProduct(phases, E.IDEAL_CHIP, target, x);
    const y = [entries[0][0] * x[0] + entries[0][1] * x[1], entries[1][0] * x[0] + entries[1][1] * x[1]];
    const err = Math.hypot(cmp.optical[0].re - y[0], cmp.optical[0].im, cmp.optical[1].re - y[1], cmp.optical[1].im);
    productErrors.push(err / Math.max(1e-300, Math.hypot(y[0], y[1])));
    productWorstScaled = Math.max(productWorstScaled, err / (normT * Math.hypot(x[0], x[1])));
  }
}

/* 5. Coupler fabrication errors: reuse ideal phases vs. re-optimize ──── */
const CALIBRATION_TARGETS = 200;
const calibration = [0.01, 0.02, 0.05, 0.1].map((maxError) => {
  const fab = E.fabricatedChip(maxError);
  const naive = [];
  const calibrated = [];
  for (const { target, phases } of solved.slice(0, CALIBRATION_TARGETS)) {
    naive.push(E.matrixError(phases, fab, target));
    calibrated.push(E.optimize(target, fab, phases, {}, SEED).error);
  }
  const gains = naive.map((v, i) => v / Math.max(calibrated[i], 1e-16));
  return {
    maxCouplerError: maxError,
    ratios: fab.ratios,
    naiveMedian: median(naive),
    naiveP90: quantile(naive, 0.9),
    calibratedMedian: median(calibrated),
    calibratedP90: quantile(calibrated, 0.9),
    medianImprovement: median(gains),
  };
});

/* 6. Adam alone, without the second-stage polish ─────────────────────── */
const ADAM_ONLY_TARGETS = 100;
const ADAM_ONLY_ITERATIONS = 4000;
const adamRng = E.mulberry32(SEED + 1);
const adamOnly = solved.slice(0, ADAM_ONLY_TARGETS).map(({ target }) =>
  E.optimize(target, E.IDEAL_CHIP, E.randomPhases(adamRng), { polishBelow: 0, plateauWindow: 1e9, maxIterations: ADAM_ONLY_ITERATIONS }, SEED).error
);

const results = {
  generatedAt: new Date().toISOString(),
  node: process.version,
  seed: SEED,
  command: "npm run bench:photonics",
  optimizer: E.OPTIMIZE_DEFAULTS,
  unitarity: { samples: UNITARITY_SAMPLES, maxDeviation: unitarityWorst },
  gradientCheck: { samples: GRADIENT_SAMPLES, step: 1e-6, maxRelativeDifference: gradientWorst },
  ideal: {
    targets: IDEAL_TARGETS,
    entryRange: 1,
    converged: ideal.converged,
    tolerance: E.OPTIMIZE_DEFAULTS.tolerance,
    medianIterations: median(ideal.iterations),
    p95Iterations: quantile(ideal.iterations, 0.95),
    maxIterations: Math.max(...ideal.iterations),
    medianAdamIterations: median(ideal.adam),
    medianPolishIterations: median(ideal.polish),
    medianError: median(ideal.errors),
    maxError: Math.max(...ideal.errors),
    restarts: ideal.restarts,
    msPerTarget: ideal.ms,
  },
  products: {
    targets: 100,
    inputsPerTarget: INPUTS_PER_TARGET,
    medianRelativeError: median(productErrors),
    maxRelativeError: Math.max(...productErrors),
    maxErrorScaled: productWorstScaled,
  },
  calibration: { targets: CALIBRATION_TARGETS, rows: calibration },
  adamOnly: {
    targets: ADAM_ONLY_TARGETS,
    iterations: ADAM_ONLY_ITERATIONS,
    medianError: median(adamOnly),
    p90Error: quantile(adamOnly, 0.9),
    bestError: Math.min(...adamOnly),
  },
};

const out = fileURLToPath(new URL("./results.json", import.meta.url));
writeFileSync(out, JSON.stringify(results, null, 2) + "\n");
console.log(JSON.stringify(results, null, 2));
