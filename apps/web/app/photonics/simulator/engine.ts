/*
 * AI-Assisted Photonic Computing: simulation engine
 * ==================================================
 *
 * A transfer-matrix model of a 2×2 photonic matrix multiplier built from
 * Mach–Zehnder interferometers (MZIs), and exact-gradient optimization (Adam)
 * of its phase shifters toward a target matrix. The file has no dependencies,
 * so the browser simulator and the Node test suite run exactly this code.
 *
 * Physical model: one wavelength (λ = 1550 nm), linear optics, steady state.
 *  - Each waveguide carries one guided mode. Its state is a complex amplitude
 *    a, normalized so that |a|² is the optical power in that waveguide.
 *  - Directional coupler, from coupled-mode theory (coupling κ, length L):
 *        [a'; b'] = [[cos κL, i·sin κL], [i·sin κL, cos κL]] · [a; b]
 *    The cross-power ratio is r = sin²(κL); an ideal 50:50 coupler has κL = π/4.
 *  - Thermo-optic phase shifter (a heater over the waveguide): a' = e^{iφ}·a,
 *        φ = (2π/λ) · (dn/dT) · ΔT · L_heater.
 *  - Every path through the chip has the same length, so propagation adds one
 *    common phase e^{iβL} to all waveguides. It changes no interference and is
 *    left out of the transfer matrix (the visualization still draws it).
 *
 * Chip layout: four waveguides, top to bottom
 *    0  drop arm of attenuator 1      1  channel 1 (x₁ in, y₁ out)
 *    2  channel 2 (x₂ in, y₂ out)     3  drop arm of attenuator 2
 *
 * It implements a singular value decomposition, M = U · Σ · V†:
 *    V†  MZI 1: heater φ₁, coupler DC1, heater θ₁, coupler DC2
 *    Σ   attenuators 1 and 2, one per channel: MZIs DC3 → θ₃ → DC5 and
 *        DC4 → θ₄ → DC6, whose unwanted light leaves through the drop arms
 *    U   MZI 2: heater φ₂, DC7, θ₂, DC8, then output heaters α₁ and α₂
 * Eight heaters set the eight real degrees of freedom of a complex 2×2 matrix
 * whose singular values are at most 1 (a passive chip cannot amplify light).
 * A target T is therefore implemented as T/s with s = σ_max(T), and the
 * detected outputs are multiplied by s electronically.
 */

/* ── Complex numbers ─────────────────────────────────────────────────── */

export type Complex = { re: number; im: number };

export const complex = (re: number, im = 0): Complex => ({ re, im });
export const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
export const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
export const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const cConj = (a: Complex): Complex => ({ re: a.re, im: -a.im });
export const cScale = (a: Complex, s: number): Complex => ({ re: a.re * s, im: a.im * s });
export const cAbs2 = (a: Complex): number => a.re * a.re + a.im * a.im;
export const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);
export const cArg = (a: Complex): number => Math.atan2(a.im, a.re);
/** e^{iφ} */
export const cExpI = (phi: number): Complex => ({ re: Math.cos(phi), im: Math.sin(phi) });

const TWO_PI = 2 * Math.PI;
/** Phase wrapped to [0, 2π). */
export const wrapPhase = (phi: number): number => ((phi % TWO_PI) + TWO_PI) % TWO_PI;

/* ── Chip description ────────────────────────────────────────────────── */

export const WAVEGUIDES = 4;
/** Waveguide indices of channel 1 and channel 2. */
export const CHANNELS = [1, 2] as const;

export type ParamInfo = {
  /** Stable identifier. */
  key: string;
  /** Symbol used on the page and in the equations. */
  symbol: string;
  /** What the heater does. */
  role: string;
  /** Which factor of M = U·Σ·V† it belongs to. */
  block: "V†" | "Σ" | "U";
};

/** The eight heater phases, in the order they are stored in a phase vector. */
export const PARAMS: readonly ParamInfo[] = [
  { key: "phi1", symbol: "φ₁", role: "MZI 1 input phase", block: "V†" },
  { key: "theta1", symbol: "θ₁", role: "MZI 1 splitting", block: "V†" },
  { key: "theta3", symbol: "θ₃", role: "Attenuator 1 (channel 1)", block: "Σ" },
  { key: "theta4", symbol: "θ₄", role: "Attenuator 2 (channel 2)", block: "Σ" },
  { key: "phi2", symbol: "φ₂", role: "MZI 2 input phase", block: "U" },
  { key: "theta2", symbol: "θ₂", role: "MZI 2 splitting", block: "U" },
  { key: "alpha1", symbol: "α₁", role: "Output phase, channel 1", block: "U" },
  { key: "alpha2", symbol: "α₂", role: "Output phase, channel 2", block: "U" },
];
export const PARAM_COUNT = PARAMS.length;

/** One optical element acting on one waveguide (heater) or a pair (coupler). */
export type Op =
  | { kind: "coupler"; top: number; bottom: number; index: number }
  | { kind: "phase"; wg: number; param: number };

/** Elements that sit side by side at the same position along the chip. */
export type Stage = { id: string; ops: readonly Op[] };

/** The chip, from input (left) to output (right). */
export const STAGES: readonly Stage[] = [
  { id: "phi1", ops: [{ kind: "phase", wg: 1, param: 0 }] },
  { id: "dc1", ops: [{ kind: "coupler", top: 1, bottom: 2, index: 0 }] },
  { id: "theta1", ops: [{ kind: "phase", wg: 1, param: 1 }] },
  { id: "dc2", ops: [{ kind: "coupler", top: 1, bottom: 2, index: 1 }] },
  {
    id: "att-in",
    ops: [
      { kind: "coupler", top: 0, bottom: 1, index: 2 },
      { kind: "coupler", top: 2, bottom: 3, index: 3 },
    ],
  },
  {
    id: "att-phase",
    ops: [
      { kind: "phase", wg: 0, param: 2 },
      { kind: "phase", wg: 2, param: 3 },
    ],
  },
  {
    id: "att-out",
    ops: [
      { kind: "coupler", top: 0, bottom: 1, index: 4 },
      { kind: "coupler", top: 2, bottom: 3, index: 5 },
    ],
  },
  { id: "phi2", ops: [{ kind: "phase", wg: 1, param: 4 }] },
  { id: "dc7", ops: [{ kind: "coupler", top: 1, bottom: 2, index: 6 }] },
  { id: "theta2", ops: [{ kind: "phase", wg: 1, param: 5 }] },
  { id: "dc8", ops: [{ kind: "coupler", top: 1, bottom: 2, index: 7 }] },
  {
    id: "alpha",
    ops: [
      { kind: "phase", wg: 1, param: 6 },
      { kind: "phase", wg: 2, param: 7 },
    ],
  },
];

export const COUPLER_NAMES = ["DC1", "DC2", "DC3", "DC4", "DC5", "DC6", "DC7", "DC8"] as const;
export const COUPLER_COUNT = COUPLER_NAMES.length;

/** Manufactured properties of one chip. */
export type Chip = {
  /** Cross-power ratio r = sin²(κL) of each coupler, in COUPLER_NAMES order. 0.5 is an ideal 50:50 coupler. */
  readonly ratios: readonly number[];
};

export const IDEAL_CHIP: Chip = { ratios: new Array(COUPLER_COUNT).fill(0.5) };

/**
 * A fixed fabrication-error pattern: how far, and in which direction, each
 * coupler misses 50:50, as a fraction of the worst-case error. Scaling it
 * gives a reproducible imperfect chip, so results can be compared run to run.
 */
export const FAB_PATTERN: readonly number[] = [0.9, -0.6, 0.3, -1.0, 0.7, -0.2, -0.8, 0.5];

/** A chip whose couplers miss 50:50 by up to ±maxError (e.g. 0.05 → ratios between 0.45 and 0.55). */
export function fabricatedChip(maxError: number): Chip {
  return { ratios: FAB_PATTERN.map((u) => 0.5 + maxError * u) };
}

/** Bar amplitude t = cos κL and cross amplitude k = sin κL of a lossless coupler with cross-power ratio r. */
export function couplerAmplitudes(r: number): { t: number; k: number } {
  return { t: Math.sqrt(1 - r), k: Math.sqrt(r) };
}

/* ── 4×4 complex transfer matrices ───────────────────────────────────── */

/** 4×4 complex matrix, row-major, real and imaginary parts stored separately. */
export type Mat4 = { re: Float64Array; im: Float64Array };

const N = WAVEGUIDES;

export function identity4(): Mat4 {
  const m: Mat4 = { re: new Float64Array(N * N), im: new Float64Array(N * N) };
  for (let i = 0; i < N; i++) m.re[i * N + i] = 1;
  return m;
}

function cloneMat(m: Mat4): Mat4 {
  return { re: m.re.slice(), im: m.im.slice() };
}

export function matEntry(m: Mat4, row: number, col: number): Complex {
  return { re: m.re[row * N + col], im: m.im[row * N + col] };
}

/**
 * Multiplies `m` by one stage's matrix S in place: m ← S·m (`left`, acting on
 * rows) or m ← m·S (`right`, acting on columns). Every element touches only its
 * own waveguides, so this costs O(4) per element instead of a full product.
 */
function applyStage(m: Mat4, stage: Stage, phases: ArrayLike<number>, chip: Chip, side: "left" | "right"): void {
  const rows = side === "left";
  for (const op of stage.ops) {
    if (op.kind === "coupler") {
      const { t, k } = couplerAmplitudes(chip.ratios[op.index]);
      for (let q = 0; q < N; q++) {
        const ia = rows ? op.top * N + q : q * N + op.top;
        const ib = rows ? op.bottom * N + q : q * N + op.bottom;
        const ar = m.re[ia];
        const ai = m.im[ia];
        const br = m.re[ib];
        const bi = m.im[ib];
        // [a; b] ← [[t, ik], [ik, t]]·[a; b]. The coupler matrix is symmetric,
        // so the same update is correct for rows and for columns.
        m.re[ia] = t * ar - k * bi;
        m.im[ia] = t * ai + k * br;
        m.re[ib] = t * br - k * ai;
        m.im[ib] = t * bi + k * ar;
      }
    } else {
      const c = Math.cos(phases[op.param]);
      const s = Math.sin(phases[op.param]);
      for (let q = 0; q < N; q++) {
        const i = rows ? op.wg * N + q : q * N + op.wg;
        const re = m.re[i];
        const im = m.im[i];
        m.re[i] = re * c - im * s;
        m.im[i] = re * s + im * c;
      }
    }
  }
}

/** The chip's full 4×4 transfer matrix: output fields = T · input fields. */
export function chipTransfer(phases: ArrayLike<number>, chip: Chip): Mat4 {
  const m = identity4();
  for (const stage of STAGES) applyStage(m, stage, phases, chip, "left");
  return m;
}

/** The 2×2 matrix M the processor applies to (x₁, x₂): the channel block of T. */
export function processorMatrix(phases: ArrayLike<number>, chip: Chip): Complex[][] {
  const t = chipTransfer(phases, chip);
  return CHANNELS.map((r) => CHANNELS.map((c) => matEntry(t, r, c)));
}

/* ── Target matrix and scaling ───────────────────────────────────────── */

export type Target = {
  /** The matrix to multiply by, T (2×2, complex). */
  matrix: Complex[][];
  /** Singular values of T, largest first. */
  singularValues: [number, number];
  /** Electronic gain s = σ_max(T) applied after detection (1 for the zero matrix). */
  scale: number;
  /** What the optics must implement: T/s, whose largest singular value is 1. */
  normalized: Complex[][];
  /** ‖T/s‖²_F, used to normalize the loss (1 for the zero matrix). */
  norm2: number;
};

/** Singular values of a complex 2×2 matrix: square roots of the eigenvalues of A†A, in closed form. */
export function singularValues2(m: Complex[][]): [number, number] {
  const [[a, b], [c, d]] = m;
  const p = cAbs2(a) + cAbs2(c);
  const r = cAbs2(b) + cAbs2(d);
  const q = cAdd(cMul(cConj(a), b), cMul(cConj(c), d));
  const mean = (p + r) / 2;
  const radius = Math.sqrt(((p - r) / 2) ** 2 + cAbs2(q));
  return [Math.sqrt(mean + radius), Math.sqrt(Math.max(0, mean - radius))];
}

export function prepareTarget(entries: readonly (readonly (number | Complex)[])[]): Target {
  const matrix = entries.map((row) => row.map((v) => (typeof v === "number" ? complex(v) : complex(v.re, v.im))));
  const singularValues = singularValues2(matrix);
  const scale = singularValues[0] > 1e-12 ? singularValues[0] : 1;
  const normalized = matrix.map((row) => row.map((v) => cScale(v, 1 / scale)));
  let norm2 = 0;
  for (const row of normalized) for (const v of row) norm2 += cAbs2(v);
  return { matrix, singularValues, scale, normalized, norm2: norm2 > 0 ? norm2 : 1 };
}

/* ── Residuals and exact Jacobian ────────────────────────────────────── */

/** Forward pass only: the chip's 4×4 transfer matrix and the normalized loss. */
function forwardLoss(phases: ArrayLike<number>, chip: Chip, target: Target): number {
  const T = chipTransfer(phases, chip);
  let sum = 0;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const idx = CHANNELS[i] * N + CHANNELS[j];
      const want = target.normalized[i][j];
      sum += (T.re[idx] - want.re) ** 2 + (T.im[idx] - want.im) ** 2;
    }
  }
  return sum / target.norm2;
}

export type Linearization = {
  /** r = (M − T/s) / ‖T/s‖_F as eight reals: Re and Im of entries 11, 12, 21, 22. */
  residual: Float64Array;
  /** Row-major 8×8 Jacobian, J[m·8 + p] = ∂r_m/∂φ_p. */
  jacobian: Float64Array;
  /** ‖r‖², the normalized loss. √loss is the relative matrix error ‖s·M − T‖_F / ‖T‖_F. */
  loss: number;
};

/**
 * Residuals and their exact derivatives with respect to the eight heater phases.
 *
 * The chip is a product of stage matrices, T = S_K ⋯ S_1, and each heater
 * appears in exactly one stage, as the factor e^{iφ} on one waveguide w. So
 *     ∂T/∂φ = (S_K ⋯ S_{k+1}) · (i·E_ww) · (S_k ⋯ S_1),
 * the outer product of column w of the suffix product and row w of the prefix
 * product (E_ww is the matrix unit that selects waveguide w). One forward
 * sweep for the prefixes and one backward sweep for the suffixes give every
 * derivative: reverse-mode differentiation, written out by hand.
 */
export function linearize(phases: ArrayLike<number>, chip: Chip, target: Target): Linearization {
  const K = STAGES.length;
  const P = PARAM_COUNT;
  const prefix: Mat4[] = [identity4()];
  for (let k = 0; k < K; k++) {
    const m = cloneMat(prefix[k]);
    applyStage(m, STAGES[k], phases, chip, "left");
    prefix.push(m);
  }
  const T = prefix[K];
  const inv = 1 / Math.sqrt(target.norm2);

  const residual = new Float64Array(8);
  let loss = 0;
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const idx = CHANNELS[i] * N + CHANNELS[j];
      const want = target.normalized[i][j];
      const m = 2 * (i * 2 + j);
      residual[m] = (T.re[idx] - want.re) * inv;
      residual[m + 1] = (T.im[idx] - want.im) * inv;
      loss += residual[m] ** 2 + residual[m + 1] ** 2;
    }
  }

  const jacobian = new Float64Array(8 * P);
  // Walk backwards; `suffix` is the product of every stage after stage k.
  const suffix = identity4();
  for (let k = K - 1; k >= 0; k--) {
    const stage = STAGES[k];
    const pre = prefix[k + 1];
    for (const op of stage.ops) {
      if (op.kind !== "phase") continue;
      const w = op.wg;
      for (let i = 0; i < 2; i++) {
        const li = CHANNELS[i] * N + w;
        const lr = suffix.re[li];
        const lm = suffix.im[li];
        for (let j = 0; j < 2; j++) {
          const pj = w * N + CHANNELS[j];
          // c = suffix[i][w] · prefix[w][j], and ∂T_ij/∂φ = i·c = (−Im c) + i·(Re c)
          const cr = lr * pre.re[pj] - lm * pre.im[pj];
          const ci = lr * pre.im[pj] + lm * pre.re[pj];
          const m = 2 * (i * 2 + j);
          jacobian[m * P + op.param] = -ci * inv;
          jacobian[(m + 1) * P + op.param] = cr * inv;
        }
      }
    }
    applyStage(suffix, stage, phases, chip, "right");
  }
  return { residual, jacobian, loss };
}

/**
 * Normalized loss L(Φ) = ‖M(Φ) − T/s‖²_F / ‖T/s‖²_F and, when `grad` is given,
 * its exact gradient ∇L = 2·Jᵀr with respect to the eight heater phases.
 */
export function lossAndGradient(phases: ArrayLike<number>, chip: Chip, target: Target, grad?: Float64Array): number {
  if (!grad) return forwardLoss(phases, chip, target);
  const { residual, jacobian, loss } = linearize(phases, chip, target);
  const P = PARAM_COUNT;
  for (let p = 0; p < P; p++) {
    let g = 0;
    for (let m = 0; m < residual.length; m++) g += jacobian[m * P + p] * residual[m];
    grad[p] = 2 * g;
  }
  return loss;
}

/** Relative matrix error ‖s·M − T‖_F / ‖T‖_F of a phase setting. */
export function matrixError(phases: ArrayLike<number>, chip: Chip, target: Target): number {
  return Math.sqrt(forwardLoss(phases, chip, target));
}

/* ── Stage 1: Adam (first-order, as used to train neural networks) ───── */

export type AdamOptions = {
  /** Initial step size, in radians. */
  lr: number;
  beta1: number;
  beta2: number;
  eps: number;
  /** The step size halves every `halfLife` iterations… */
  halfLife: number;
  /** …but never drops below this. */
  lrMin: number;
};

export type AdamState = { m: Float64Array; v: Float64Array; t: number };

export const createAdam = (n: number = PARAM_COUNT): AdamState => ({
  m: new Float64Array(n),
  v: new Float64Array(n),
  t: 0,
});

/** One Adam update of `params` in place (Kingma & Ba, 2015). Returns the step size used. */
export function adamStep(params: Float64Array, grad: Float64Array, state: AdamState, o: AdamOptions): number {
  state.t += 1;
  const lr = Math.max(o.lrMin, o.lr * Math.pow(0.5, state.t / o.halfLife));
  const c1 = 1 - Math.pow(o.beta1, state.t);
  const c2 = 1 - Math.pow(o.beta2, state.t);
  for (let i = 0; i < params.length; i++) {
    const g = grad[i];
    state.m[i] = o.beta1 * state.m[i] + (1 - o.beta1) * g;
    state.v[i] = o.beta2 * state.v[i] + (1 - o.beta2) * g * g;
    params[i] -= (lr * (state.m[i] / c1)) / (Math.sqrt(state.v[i] / c2) + o.eps);
  }
  return lr;
}

/* ── Stage 2: Levenberg–Marquardt (second-order polish) ──────────────── */

/** Solves the n×n system A·x = b by Gaussian elimination with partial pivoting. Returns null if A is singular. */
export function solveLinear(A: Float64Array, b: Float64Array, n: number): Float64Array | null {
  const a = A.slice();
  const x = b.slice();
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r * n + col]) > Math.abs(a[pivot * n + col])) pivot = r;
    if (Math.abs(a[pivot * n + col]) < 1e-300) return null;
    if (pivot !== col) {
      for (let c = 0; c < n; c++) [a[col * n + c], a[pivot * n + c]] = [a[pivot * n + c], a[col * n + c]];
      [x[col], x[pivot]] = [x[pivot], x[col]];
    }
    for (let r = col + 1; r < n; r++) {
      const f = a[r * n + col] / a[col * n + col];
      if (f === 0) continue;
      for (let c = col; c < n; c++) a[r * n + c] -= f * a[col * n + c];
      x[r] -= f * x[col];
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = x[r];
    for (let c = r + 1; c < n; c++) s -= a[r * n + c] * x[c];
    x[r] = s / a[r * n + r];
  }
  return x;
}

export type LMState = { lambda: number };

/**
 * One Levenberg–Marquardt step, a damped Gauss–Newton step: solve
 *     (JᵀJ + λ·diag(JᵀJ)) δ = −Jᵀr
 * and keep the step only if it lowers the loss (then λ ← λ/3, trusting the
 * quadratic model more); otherwise raise λ and retry, which shortens the step
 * toward plain gradient descent. Near a solution it converges quadratically.
 */
export function levenbergMarquardtStep(
  phases: Float64Array,
  chip: Chip,
  target: Target,
  state: LMState
): { loss: number; accepted: boolean } {
  const { residual: r, jacobian: J, loss } = linearize(phases, chip, target);
  const P = PARAM_COUNT;
  const R = r.length;
  const A = new Float64Array(P * P);
  const g = new Float64Array(P);
  for (let a = 0; a < P; a++) {
    for (let m = 0; m < R; m++) g[a] += J[m * P + a] * r[m];
    for (let b = 0; b < P; b++) {
      let s = 0;
      for (let m = 0; m < R; m++) s += J[m * P + a] * J[m * P + b];
      A[a * P + b] = s;
    }
  }
  for (let attempt = 0; attempt < 16; attempt++) {
    const H = A.slice();
    for (let a = 0; a < P; a++) H[a * P + a] += state.lambda * (A[a * P + a] + 1e-12);
    const delta = solveLinear(H, g, P);
    if (delta) {
      const trial = Float64Array.from(phases, (p, i) => wrapPhase(p - delta[i]));
      const trialLoss = forwardLoss(trial, chip, target);
      if (trialLoss < loss) {
        phases.set(trial);
        state.lambda = Math.max(state.lambda / 3, 1e-15);
        return { loss: trialLoss, accepted: true };
      }
    }
    state.lambda = Math.min(state.lambda * 4, 1e15);
  }
  return { loss, accepted: false };
}

/* ── Optimization driver (shared by the simulator and the tests) ─────── */

export type OptimizeOptions = AdamOptions & {
  /** Stop once the relative matrix error is below this. */
  tolerance: number;
  /** Total iterations per call to `optimize`, counting restarts. */
  maxIterations: number;
  /** Hand over from Adam to Levenberg–Marquardt below this error… */
  polishBelow: number;
  /** …or once Adam has improved by less than `plateauGain` (relative) over `plateauWindow` iterations… */
  plateauWindow: number;
  plateauGain: number;
  /** …and has run at least this many iterations since its last start. */
  minAdamIterations: number;
  /** If the polish stalls above this error, restart from random phases (at most `maxRestarts` times). */
  restartAbove: number;
  maxRestarts: number;
};

export const OPTIMIZE_DEFAULTS: OptimizeOptions = {
  lr: 0.15,
  beta1: 0.9,
  beta2: 0.999,
  eps: 1e-12,
  halfLife: 400,
  lrMin: 1e-3,
  tolerance: 1e-12,
  maxIterations: 6000,
  polishBelow: 3e-2,
  plateauWindow: 100,
  plateauGain: 0.01,
  minAdamIterations: 150,
  restartAbove: 5e-2,
  maxRestarts: 3,
};

export type OptimizerMode = "adam" | "lm";

export type OptimizerState = {
  phases: Float64Array;
  mode: OptimizerMode;
  adam: AdamState;
  lm: LMState;
  /** Total iterations so far. */
  iteration: number;
  /** Index into `history` where the current start began. */
  startIndex: number;
  /** Iterations at which the optimizer restarted from random phases. */
  restarts: number[];
  /** Relative matrix error at each iteration, and which optimizer produced it. */
  history: number[];
  modes: OptimizerMode[];
  /** Iteration at which each Adam → Levenberg–Marquardt handover happened. */
  handovers: number[];
  /** Best error seen and the phases that gave it. */
  bestError: number;
  bestPhases: Float64Array;
  lmStalls: number;
  rng: () => number;
  done: boolean;
};

export function createOptimizer(initial: ArrayLike<number>, seed = 1): OptimizerState {
  const phases = Float64Array.from(initial, wrapPhase);
  return {
    phases,
    mode: "adam",
    adam: createAdam(),
    lm: { lambda: 1e-3 },
    iteration: 0,
    startIndex: 0,
    restarts: [],
    history: [],
    modes: [],
    handovers: [],
    bestError: Infinity,
    bestPhases: phases.slice(),
    lmStalls: 0,
    rng: mulberry32(seed),
    done: false,
  };
}

function record(state: OptimizerState, error: number, mode: OptimizerMode): void {
  state.history.push(error);
  state.modes.push(mode);
  if (error < state.bestError) {
    state.bestError = error;
    state.bestPhases = state.phases.slice();
  }
}

function restart(state: OptimizerState): void {
  state.phases = randomPhases(state.rng);
  state.mode = "adam";
  state.adam = createAdam();
  state.lm = { lambda: 1e-3 };
  state.lmStalls = 0;
  state.startIndex = state.history.length;
  state.restarts.push(state.iteration);
}

/**
 * One optimization iteration. Adam descends from wherever the phases start;
 * once it is close (or stops making progress) Levenberg–Marquardt finishes
 * the job with the same exact derivatives. Returns the current relative error.
 */
export function optimizerStep(state: OptimizerState, chip: Chip, target: Target, o: OptimizeOptions): number {
  if (state.done) return state.bestError;
  let error: number;

  if (state.mode === "adam") {
    const grad = new Float64Array(PARAM_COUNT);
    error = Math.sqrt(lossAndGradient(state.phases, chip, target, grad));
    record(state, error, "adam");
    const since = state.history.length - state.startIndex;
    const past = since > o.plateauWindow ? state.history[state.history.length - 1 - o.plateauWindow] : Infinity;
    const plateau = since >= o.minAdamIterations && error > past * (1 - o.plateauGain);
    if (error < o.tolerance) {
      state.done = true;
    } else if (error < o.polishBelow || plateau) {
      state.mode = "lm";
      state.lm = { lambda: 1e-3 };
      state.lmStalls = 0;
      state.handovers.push(state.iteration);
    } else {
      adamStep(state.phases, grad, state.adam, o);
      for (let i = 0; i < state.phases.length; i++) state.phases[i] = wrapPhase(state.phases[i]);
    }
  } else {
    const before = state.history[state.history.length - 1];
    const { loss, accepted } = levenbergMarquardtStep(state.phases, chip, target, state.lm);
    error = Math.sqrt(loss);
    record(state, error, "lm");
    state.lmStalls = accepted && error < before * (1 - 1e-4) ? 0 : state.lmStalls + 1;
    if (error < o.tolerance) {
      state.done = true;
    } else if (state.lmStalls >= 4) {
      // Converged to a minimum that is not the target. If the error is still
      // large, that minimum is a poor local one: start again from random phases.
      if (error > o.restartAbove && state.restarts.length < o.maxRestarts) restart(state);
      else state.done = true;
    }
  }

  state.iteration += 1;
  if (state.iteration >= o.maxIterations) state.done = true;
  return error;
}

export type OptimizeResult = {
  phases: Float64Array;
  error: number;
  iterations: number;
  restarts: number[];
  handovers: number[];
  history: number[];
  modes: OptimizerMode[];
  converged: boolean;
};

/** Runs the optimizer to completion and returns the best phases found. */
export function optimize(
  target: Target,
  chip: Chip,
  initial: ArrayLike<number>,
  options: Partial<OptimizeOptions> = {},
  seed = 1
): OptimizeResult {
  const o = { ...OPTIMIZE_DEFAULTS, ...options };
  const state = createOptimizer(initial, seed);
  while (!state.done) optimizerStep(state, chip, target, o);
  return {
    phases: state.bestPhases,
    error: state.bestError,
    iterations: state.iteration,
    restarts: state.restarts,
    handovers: state.handovers,
    history: state.history,
    modes: state.modes,
    converged: state.bestError < o.tolerance,
  };
}

/* ── Light propagation (for the visualization and the interference plots) */

/** Applies one stage to a field vector (four complex amplitudes), returning a new vector. */
export function propagateStage(fields: readonly Complex[], stage: Stage, phases: ArrayLike<number>, chip: Chip): Complex[] {
  return fieldsWithinStage(fields, stage, 1, phases, chip);
}

/**
 * Fields a fraction u ∈ [0, 1] of the way through a stage. Inside a coupler
 * this is the coupled-mode solution at z = u·L (power flows smoothly between
 * the two waveguides); inside a heater the phase grows linearly, φ·u.
 */
export function fieldsWithinStage(
  fields: readonly Complex[],
  stage: Stage,
  u: number,
  phases: ArrayLike<number>,
  chip: Chip
): Complex[] {
  const out = fields.map((f) => complex(f.re, f.im));
  for (const op of stage.ops) {
    if (op.kind === "coupler") {
      const kappaL = Math.asin(Math.sqrt(chip.ratios[op.index]));
      const t = Math.cos(kappaL * u);
      const k = Math.sin(kappaL * u);
      const a = fields[op.top];
      const b = fields[op.bottom];
      out[op.top] = complex(t * a.re - k * b.im, t * a.im + k * b.re);
      out[op.bottom] = complex(t * b.re - k * a.im, t * b.im + k * a.re);
    } else {
      out[op.wg] = cMul(fields[op.wg], cExpI(phases[op.param] * u));
    }
  }
  return out;
}

/** Input field vector for inputs x₁ and x₂ (a negative number is light with phase π). */
export function inputFields(x1: number | Complex, x2: number | Complex): Complex[] {
  const c = (v: number | Complex) => (typeof v === "number" ? complex(v) : complex(v.re, v.im));
  return [complex(0), c(x1), c(x2), complex(0)];
}

/** Fields in all four waveguides at every stage boundary: result[k] is what enters stage k; the last entry is the output. */
export function traceFields(phases: ArrayLike<number>, chip: Chip, input: readonly Complex[]): Complex[][] {
  const out: Complex[][] = [input.map((f) => complex(f.re, f.im))];
  for (const stage of STAGES) out.push(propagateStage(out[out.length - 1], stage, phases, chip));
  return out;
}

export type Interferometer = {
  id: "mzi1" | "att1" | "att2" | "mzi2";
  name: string;
  /** The internal heater whose phase sets the interference. */
  param: number;
  /** Stage boundary where its two arms meet again (fields there are its outputs). */
  outputBoundary: number;
  /** The waveguides of its two output ports, and their names. */
  ports: readonly [number, number];
  portNames: readonly [string, string];
};

export const INTERFEROMETERS: readonly Interferometer[] = [
  { id: "mzi1", name: "MZI 1", param: 1, outputBoundary: 4, ports: [1, 2], portNames: ["channel 1", "channel 2"] },
  { id: "att1", name: "Attenuator 1", param: 2, outputBoundary: 7, ports: [1, 0], portNames: ["through", "drop"] },
  { id: "att2", name: "Attenuator 2", param: 3, outputBoundary: 7, ports: [2, 3], portNames: ["through", "drop"] },
  { id: "mzi2", name: "MZI 2", param: 5, outputBoundary: 11, ports: [1, 2], portNames: ["channel 1", "channel 2"] },
];

/**
 * Output power at both ports of one interferometer as its internal phase θ is
 * swept over a full period, with everything else held fixed. The peaks are
 * constructive interference and the troughs destructive.
 */
export function sweepInterferometer(
  device: Interferometer,
  phases: ArrayLike<number>,
  chip: Chip,
  input: readonly Complex[],
  samples = 181
): { theta: number[]; port: [number[], number[]] } {
  const trial = Float64Array.from(phases);
  const theta: number[] = [];
  const p0: number[] = [];
  const p1: number[] = [];
  for (let s = 0; s < samples; s++) {
    const th = (TWO_PI * s) / (samples - 1);
    trial[device.param] = th;
    const fields = traceFields(trial, chip, input)[device.outputBoundary];
    theta.push(th);
    p0.push(cAbs2(fields[device.ports[0]]));
    p1.push(cAbs2(fields[device.ports[1]]));
  }
  return { theta, port: [p0, p1] };
}

/* ── Matrix–vector product: optics vs. conventional arithmetic ───────── */

export type ProductComparison = {
  /** y = T·x computed directly in double precision. */
  exact: Complex[];
  /** y = s·M·x: the optical output field, read by coherent detection and scaled by s. */
  optical: Complex[];
  /** |optical − exact| for each output. */
  absError: number[];
  /** ‖optical − exact‖ / ‖exact‖ (0 if the exact result is the zero vector and the optics match it). */
  relError: number;
  /** Optical power in and out of the chip (|x|² and |M·x|²) and the power sent to the drop ports. */
  power: { input: number; output: number; dropped: number };
};

export function compareProduct(phases: ArrayLike<number>, chip: Chip, target: Target, x: readonly [number, number]): ProductComparison {
  const fields = traceFields(phases, chip, inputFields(x[0], x[1]));
  const out = fields[fields.length - 1];
  const optical = CHANNELS.map((w) => cScale(out[w], target.scale));
  const exact = target.matrix.map((row) => cAdd(cScale(row[0], x[0]), cScale(row[1], x[1])));
  const absError = optical.map((y, i) => cAbs(cSub(y, exact[i])));
  const errNorm = Math.hypot(absError[0], absError[1]);
  const exactNorm = Math.hypot(cAbs(exact[0]), cAbs(exact[1]));
  const input = x[0] * x[0] + x[1] * x[1];
  const output = cAbs2(out[1]) + cAbs2(out[2]);
  return {
    exact,
    optical,
    absError,
    relError: exactNorm > 0 ? errNorm / exactNorm : errNorm,
    power: { input, output, dropped: cAbs2(out[0]) + cAbs2(out[3]) },
  };
}

/** s·M: the matrix the chip actually multiplies by, after the electronic gain. */
export function implementedMatrix(phases: ArrayLike<number>, chip: Chip, target: Target): Complex[][] {
  return processorMatrix(phases, chip).map((row) => row.map((v) => cScale(v, target.scale)));
}

/* ── Thermo-optic heaters (semiconductor physics of the phase shifters) ── */

export const THERMO_OPTIC = {
  /** Wavelength, m. */
  wavelength: 1.55e-6,
  /** Thermo-optic coefficient of crystalline silicon near 300 K at 1550 nm, 1/K. */
  dndT: 1.86e-4,
  /** Assumed heater length, m. */
  heaterLength: 100e-6,
} as const;

/**
 * Temperature rise a heater needs for phase φ (wrapped to [0, 2π)):
 * ΔT = φ·λ / (2π·(dn/dT)·L). Assumes the guided mode sees silicon's bulk dn/dT.
 */
export function heaterTemperatureRise(phi: number): number {
  const { wavelength, dndT, heaterLength } = THERMO_OPTIC;
  return (wrapPhase(phi) * wavelength) / (TWO_PI * dndT * heaterLength);
}

/* ── Reproducible randomness ─────────────────────────────────────────── */

/** Small, fast seeded PRNG (mulberry32), so tests and benchmarks are repeatable. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomPhases(rng: () => number): Float64Array {
  return Float64Array.from({ length: PARAM_COUNT }, () => rng() * TWO_PI);
}

/** Random real 2×2 matrix with entries uniform in [−range, range]. */
export function randomRealMatrix(rng: () => number, range = 1): number[][] {
  return [0, 1].map(() => [0, 1].map(() => (2 * rng() - 1) * range));
}
