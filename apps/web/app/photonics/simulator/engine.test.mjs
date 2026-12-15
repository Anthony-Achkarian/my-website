// Tests for the photonic simulation engine (engine.ts).
//
//   cd apps/web && npm run test:photonics
//
// Node ≥ 22.18 runs the TypeScript engine directly by stripping its types, so
// these tests exercise exactly the code the browser simulator runs.

import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "./engine.ts";

const rng = E.mulberry32(2026);
const close = (a, b, tol) => Math.abs(a - b) <= tol;

/** max |(A·A†)_ij − δ_ij| for an n×n matrix given as rows of complex numbers. */
function unitarityError(rows) {
  const n = rows.length;
  let worst = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      let s = E.complex(0);
      for (let k = 0; k < n; k++) s = E.cAdd(s, E.cMul(rows[i][k], E.cConj(rows[j][k])));
      worst = Math.max(worst, E.cAbs(E.cSub(s, E.complex(i === j ? 1 : 0))));
    }
  }
  return worst;
}

const mat4Rows = (T) => [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => E.matEntry(T, r, c)));

/** Transfer matrix of a run of stages, acting on channels 1 and 2 only. */
function stagesOnChannels(stages, phases, chip = E.IDEAL_CHIP) {
  const cols = E.CHANNELS.map((c) => {
    let f = [0, 1, 2, 3].map((w) => E.complex(w === c ? 1 : 0));
    for (const s of stages) f = E.propagateStage(f, s, phases, chip);
    return E.CHANNELS.map((r) => f[r]);
  });
  return [0, 1].map((i) => [0, 1].map((j) => cols[j][i]));
}

test("directional couplers are lossless for any splitting ratio", () => {
  for (const r of [0.3, 0.45, 0.5, 0.55, 0.7]) {
    const { t, k } = E.couplerAmplitudes(r);
    const C = [
      [E.complex(t), E.complex(0, k)],
      [E.complex(0, k), E.complex(t)],
    ];
    assert.ok(unitarityError(C) < 1e-15, `ratio ${r}`);
    assert.ok(close(k * k, r, 1e-15));
  }
});

test("a 50:50 coupler splits one input into equal halves, 90° apart", () => {
  const out = E.propagateStage(E.inputFields(1, 0), E.STAGES[1], new Float64Array(8), E.IDEAL_CHIP);
  assert.ok(close(E.cAbs2(out[1]), 0.5, 1e-15));
  assert.ok(close(E.cAbs2(out[2]), 0.5, 1e-15));
  assert.ok(close(E.cArg(out[2]) - E.cArg(out[1]), Math.PI / 2, 1e-15));
});

test("coupled-mode propagation inside a coupler conserves power at every point", () => {
  const chip = E.fabricatedChip(0.08);
  const input = [E.complex(0), E.complex(0.6, 0.3), E.complex(-0.2, 0.7), E.complex(0)];
  const p0 = input.reduce((s, f) => s + E.cAbs2(f), 0);
  for (let u = 0; u <= 1; u += 0.05) {
    const f = E.fieldsWithinStage(input, E.STAGES[1], u, new Float64Array(8), chip);
    assert.ok(close(f.reduce((s, x) => s + E.cAbs2(x), 0), p0, 1e-14));
  }
});

test("an ideal MZI matches its closed-form transfer matrix", () => {
  for (let n = 0; n < 50; n++) {
    const phases = E.randomPhases(rng);
    const [phi, theta] = [phases[0], phases[1]];
    const got = stagesOnChannels(E.STAGES.slice(0, 4), phases);
    // B·P(θ)·B·P(φ) = i·e^{iθ/2} [[sin θ/2, cos θ/2], [cos θ/2, −sin θ/2]] · diag(e^{iφ}, 1)
    const pre = E.cMul(E.complex(0, 1), E.cExpI(theta / 2));
    const s = Math.sin(theta / 2);
    const c = Math.cos(theta / 2);
    const want = [
      [E.cMul(pre, E.cScale(E.cExpI(phi), s)), E.cScale(pre, c)],
      [E.cMul(pre, E.cScale(E.cExpI(phi), c)), E.cScale(pre, -s)],
    ];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) assert.ok(E.cAbs(E.cSub(got[i][j], want[i][j])) < 1e-15);
  }
});

test("the whole chip conserves power: its 4×4 transfer matrix is unitary", () => {
  let worst = 0;
  for (let n = 0; n < 300; n++) {
    const T = E.chipTransfer(E.randomPhases(rng), E.fabricatedChip(0.1 * rng()));
    worst = Math.max(worst, unitarityError(mat4Rows(T)));
  }
  assert.ok(worst < 1e-14, `worst deviation ${worst}`);
});

test("the 2×2 processor is passive: its singular values never exceed 1", () => {
  for (let n = 0; n < 300; n++) {
    const M = E.processorMatrix(E.randomPhases(rng), E.fabricatedChip(0.1 * rng()));
    assert.ok(E.singularValues2(M)[0] <= 1 + 1e-14);
  }
});

test("closed-form singular values match known matrices", () => {
  const sv = (m) => E.singularValues2(m.map((r) => r.map((v) => E.complex(v))));
  assert.deepEqual(sv([[3, 0], [0, -1]]).map((v) => +v.toFixed(12)), [3, 1]);
  const a = 0.7;
  assert.deepEqual(sv([[Math.cos(a), -Math.sin(a)], [Math.sin(a), Math.cos(a)]]).map((v) => +v.toFixed(12)), [1, 1]);
  assert.deepEqual(sv([[1, 2], [2, 4]]).map((v) => +v.toFixed(12)), [5, 0]);
});

test("exact gradients match central finite differences", () => {
  let worst = 0;
  for (let n = 0; n < 100; n++) {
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
      worst = Math.max(worst, Math.abs(fd - g[i]) / Math.max(1e-6, Math.abs(fd)));
    }
  }
  assert.ok(worst < 1e-6, `worst relative difference ${worst}`);
});

test("the optimizer reproduces random target matrices to a relative error below 1e-12", () => {
  for (let n = 0; n < 60; n++) {
    const target = E.prepareTarget(E.randomRealMatrix(rng, 2));
    const res = E.optimize(target, E.IDEAL_CHIP, E.randomPhases(rng), {}, 500 + n);
    assert.ok(res.converged, `target ${n}: error ${res.error} after ${res.iterations} iterations`);
    assert.ok(E.matrixError(res.phases, E.IDEAL_CHIP, target) < 1e-12);
  }
});

test("the optical output equals conventional matrix multiplication", () => {
  for (let n = 0; n < 20; n++) {
    const entries = E.randomRealMatrix(rng, 3);
    const target = E.prepareTarget(entries);
    const { phases } = E.optimize(target, E.IDEAL_CHIP, E.randomPhases(rng), {}, 900 + n);
    const normT = Math.hypot(...entries.flat());
    for (let k = 0; k < 50; k++) {
      const x = [2 * rng() - 1, 2 * rng() - 1];
      const cmp = E.compareProduct(phases, E.IDEAL_CHIP, target, x);
      // y = T·x, computed independently here in plain arithmetic
      const y = [entries[0][0] * x[0] + entries[0][1] * x[1], entries[1][0] * x[0] + entries[1][1] * x[1]];
      const bound = 1e-11 * normT * Math.hypot(x[0], x[1]);
      for (let i = 0; i < 2; i++) {
        assert.ok(Math.abs(cmp.optical[i].re - y[i]) <= bound, `re y${i + 1}`);
        assert.ok(Math.abs(cmp.optical[i].im) <= bound, `im y${i + 1}`);
      }
      // A passive chip cannot create light.
      assert.ok(cmp.power.output + cmp.power.dropped <= cmp.power.input * (1 + 1e-12));
    }
  }
});

test("calibrating for coupler errors beats reusing ideal-chip phases", () => {
  const fab = E.fabricatedChip(0.05);
  const naive = [];
  const calibrated = [];
  for (let n = 0; n < 25; n++) {
    const target = E.prepareTarget(E.randomRealMatrix(rng));
    const ideal = E.optimize(target, E.IDEAL_CHIP, E.randomPhases(rng), {}, 1300 + n);
    const before = E.matrixError(ideal.phases, fab, target);
    const after = E.optimize(target, fab, ideal.phases, {}, 1400 + n).error;
    assert.ok(after <= before);
    naive.push(before);
    calibrated.push(after);
  }
  const median = (v) => [...v].sort((a, b) => a - b)[v.length >> 1];
  assert.ok(median(calibrated) < median(naive) / 10, `naive ${median(naive)}, calibrated ${median(calibrated)}`);
});

test("thermo-optic model: a π shift needs about 41.7 K over a 100 µm silicon heater", () => {
  // ΔT_π = λ / (2·(dn/dT)·L) = 1.55 µm / (2 · 1.86e-4 K⁻¹ · 100 µm)
  assert.ok(close(E.heaterTemperatureRise(Math.PI), 41.666, 1e-3));
  assert.ok(close(E.heaterTemperatureRise(2 * Math.PI + 1), E.heaterTemperatureRise(1), 1e-12));
});
