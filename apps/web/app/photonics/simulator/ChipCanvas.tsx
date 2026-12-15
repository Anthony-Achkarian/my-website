"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  COUPLER_NAMES,
  INTERFEROMETERS,
  PARAMS,
  STAGES,
  cAbs2,
  cArg,
  fieldsWithinStage,
  inputFields,
  traceFields,
  wrapPhase,
  type Chip,
  type Complex,
  type Interferometer,
} from "./engine";

/*
 * The photonic chip, drawn from the simulation rather than animated by hand.
 *
 * At every point along every waveguide the brightness is the optical power
 * |a|² from the transfer-matrix model at that point: inside a coupler it is
 * the coupled-mode solution partway through the coupling length, so you can
 * watch power cross between the guides; inside a heater the phase grows
 * linearly. The moving wave pattern is cos(kx − ωt + arg a), so a phase delay
 * shows up as shifted crests. Only the wave's period and speed are made
 * visible: real 1550 nm light oscillates about 2 × 10¹⁴ times per second.
 *
 * Geometry is in "logical units", scaled to fit the canvas.
 */

const H = 410;
const LANE = [112, 192, 272, 352] as const; // y of waveguides 0–3
const IN_W = 112;
const OUT_W = 156;
const GAP = 12;
const PHASE_W = 66;
const BEND = 26;
const RUN = 48;
const COUPLER_W = 2 * BEND + RUN;
const COUPLE_GAP = 12;
const HEATER_INSET = 9;
const STEP = 3;

type Slot = { x0: number; x1: number };
const SLOTS: Slot[] = [];
{
  let x = IN_W;
  for (const stage of STAGES) {
    const w = stage.ops[0].kind === "coupler" ? COUPLER_W : PHASE_W;
    SLOTS.push({ x0: x, x1: x + w });
    x += w + GAP;
  }
}
const CHIP_END = SLOTS[SLOTS.length - 1].x1;
const W = CHIP_END + OUT_W;
const LANE_START = 30;
const DETECTOR_X = CHIP_END + 22;
const AUX_START = SLOTS[4].x0 - 24;
const AUX_END = SLOTS[6].x1 + 34;
const EXTENT: [number, number][] = [
  [AUX_START, AUX_END],
  [LANE_START, DETECTOR_X],
  [LANE_START, DETECTOR_X],
  [AUX_START, AUX_END],
];

const REGIONS = [
  { label: "INPUT", x0: 14, x1: SLOTS[0].x0 - 14, color: "#22d3ee" },
  { label: "V†  ·  MZI 1", x0: SLOTS[0].x0, x1: SLOTS[3].x1, color: "#a78bfa" },
  { label: "Σ  ·  ATTENUATORS", x0: SLOTS[4].x0, x1: SLOTS[6].x1, color: "#a78bfa" },
  { label: "U  ·  MZI 2  ·  OUTPUT PHASE", x0: SLOTS[7].x0, x1: SLOTS[11].x1, color: "#a78bfa" },
  { label: "DETECT", x0: DETECTOR_X - 6, x1: W - 12, color: "#60a5fa" },
] as const;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => (1 - Math.cos(Math.PI * clamp01(t))) / 2;

/** Height of waveguide w at position x: straight, or S-bending into a coupler. */
function laneY(w: number, x: number): number {
  const base = LANE[w];
  for (let k = 0; k < STAGES.length; k++) {
    const slot = SLOTS[k];
    if (x < slot.x0 || x > slot.x1) continue;
    for (const op of STAGES[k].ops) {
      if (op.kind !== "coupler" || (op.top !== w && op.bottom !== w)) continue;
      const mid = (LANE[op.top] + LANE[op.bottom]) / 2;
      const yc = w === op.top ? mid - COUPLE_GAP / 2 : mid + COUPLE_GAP / 2;
      const s = x - slot.x0;
      const t = s < BEND ? smooth(s / BEND) : s > BEND + RUN ? smooth((slot.x1 - x) / BEND) : 1;
      return base + (yc - base) * t;
    }
    return base;
  }
  return base;
}

/** Fields in all four waveguides at position x. */
function fieldsAt(x: number, bounds: Complex[][], phases: ArrayLike<number>, chip: Chip): Complex[] {
  for (let k = 0; k < SLOTS.length; k++) {
    const slot = SLOTS[k];
    if (x < slot.x0) return bounds[k];
    if (x <= slot.x1) {
      const stage = STAGES[k];
      const u =
        stage.ops[0].kind === "coupler"
          ? clamp01((x - slot.x0 - BEND) / RUN)
          : clamp01((x - slot.x0 - HEATER_INSET) / (PHASE_W - 2 * HEATER_INSET));
      return fieldsWithinStage(bounds[k], stage, u, phases, chip);
    }
  }
  return bounds[bounds.length - 1];
}

type Trace = {
  xs: Float32Array;
  ys: Float32Array[];
  power: Float32Array[];
  phase: Float32Array[];
  /** Fields leaving the chip, for the detector labels. */
  output: Complex[];
  /** Total input power, the brightness reference. */
  inputPower: number;
};

function buildTrace(phases: ArrayLike<number>, chip: Chip, x: readonly [number, number]): Trace {
  const bounds = traceFields(phases, chip, inputFields(x[0], x[1]));
  const n = Math.floor(W / STEP) + 1;
  const xs = new Float32Array(n);
  const ys = [0, 1, 2, 3].map(() => new Float32Array(n));
  const power = [0, 1, 2, 3].map(() => new Float32Array(n));
  const phase = [0, 1, 2, 3].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const px = i * STEP;
    xs[i] = px;
    const f = fieldsAt(px, bounds, phases, chip);
    for (let w = 0; w < 4; w++) {
      ys[w][i] = laneY(w, px);
      power[w][i] = cAbs2(f[w]);
      phase[w][i] = cArg(f[w]);
    }
  }
  return { xs, ys, power, phase, output: bounds[bounds.length - 1], inputPower: x[0] * x[0] + x[1] * x[1] };
}

type Heater = { param: number; wg: number; x0: number; x1: number; y: number; above: boolean };
const HEATERS: Heater[] = STAGES.flatMap((stage, k) =>
  stage.ops.flatMap((op) => {
    if (op.kind !== "phase") return [];
    const above = op.wg <= 1;
    return [
      {
        param: op.param,
        wg: op.wg,
        x0: SLOTS[k].x0 + HEATER_INSET,
        x1: SLOTS[k].x1 - HEATER_INSET,
        y: above ? LANE[op.wg] - 15 : LANE[op.wg] + 9,
        above,
      },
    ];
  })
);

/** Region around each interferometer, for the selection outline. */
const DEVICE_BOX: Record<Interferometer["id"], { x0: number; x1: number; y0: number; y1: number }> = {
  mzi1: { x0: SLOTS[1].x0 - 8, x1: SLOTS[3].x1 + 8, y0: LANE[1] - 40, y1: LANE[2] + 18 },
  att1: { x0: SLOTS[4].x0 - 8, x1: SLOTS[6].x1 + 8, y0: LANE[0] - 40, y1: LANE[1] + 16 },
  att2: { x0: SLOTS[4].x0 - 8, x1: SLOTS[6].x1 + 8, y0: LANE[2] - 16, y1: LANE[3] + 40 },
  mzi2: { x0: SLOTS[8].x0 - 8, x1: SLOTS[10].x1 + 8, y0: LANE[1] - 40, y1: LANE[2] + 18 },
};

const BUCKETS = 16;
const WAVE_K = (2 * Math.PI) / 30; // visible wavelength: 30 logical units
const WAVE_OMEGA = 2 * Math.PI * 0.8; // rad/s

export type ChipCanvasProps = {
  phases: readonly number[];
  chip: Chip;
  x: readonly [number, number];
  /** Electronic gain s, so detector labels show the scaled result s·y. */
  scale: number;
  device: Interferometer["id"];
  activeParam: number | null;
  onSelectParam: (param: number) => void;
};

type DrawState = ChipCanvasProps & { trace: Trace; hover: number | null };

function drawChip(ctx: CanvasRenderingContext2D, s: DrawState, time: number, font: string) {
  const { trace } = s;
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };

  // Region labels, as on the Photonic Chips schematic
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 13px ${font}`;
  spaced.letterSpacing = "1.5px";
  for (const r of REGIONS) {
    ctx.fillStyle = r.color;
    ctx.fillText(r.label, (r.x0 + r.x1) / 2, 22);
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r.x0, 34);
    ctx.lineTo(r.x1, 34);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  spaced.letterSpacing = "0px";

  // Outline of the interferometer shown in the interference plot
  const box = DEVICE_BOX[s.device];
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "rgba(167, 139, 250, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, 10);
  ctx.stroke();
  ctx.restore();

  // Waveguides (silicon), drawn faintly underneath the light
  ctx.strokeStyle = "rgba(148, 163, 184, 0.30)";
  ctx.lineWidth = 3;
  for (let w = 0; w < 4; w++) {
    const [a, b] = EXTENT[w];
    const i0 = Math.ceil(a / STEP);
    const i1 = Math.floor(b / STEP);
    ctx.beginPath();
    ctx.moveTo(trace.xs[i0], trace.ys[w][i0]);
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(trace.xs[i], trace.ys[w][i]);
    ctx.stroke();
  }

  // Light: brightness ∝ power, crests at the field's phase. Segments are
  // grouped by brightness so each group is stroked once.
  const ref = Math.max(trace.inputPower, 1e-12);
  for (let w = 0; w < 4; w++) {
    const [a, b] = EXTENT[w];
    const i0 = Math.ceil(a / STEP);
    const i1 = Math.floor(b / STEP);
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    const used = new Array<boolean>(BUCKETS).fill(false);
    for (let i = i0; i < i1; i++) {
      const p = (trace.power[w][i] + trace.power[w][i + 1]) / (2 * ref);
      if (p < 0.003) continue;
      const wave = 0.5 + 0.5 * Math.cos(WAVE_K * trace.xs[i] - WAVE_OMEGA * time + trace.phase[w][i]);
      const level = Math.pow(Math.min(1, p), 0.6) * (0.38 + 0.62 * wave);
      const bucket = Math.min(BUCKETS - 1, Math.round(level * (BUCKETS - 1)));
      if (bucket === 0) continue;
      paths[bucket].moveTo(trace.xs[i], trace.ys[w][i]);
      paths[bucket].lineTo(trace.xs[i + 1], trace.ys[w][i + 1]);
      used[bucket] = true;
    }
    for (let k = 1; k < BUCKETS; k++) {
      if (!used[k]) continue;
      const level = k / (BUCKETS - 1);
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.2 * level})`;
      ctx.lineWidth = 10;
      ctx.stroke(paths[k]);
      ctx.strokeStyle = `rgba(165, 243, 252, ${level})`;
      ctx.lineWidth = 3.2;
      ctx.stroke(paths[k]);
    }
  }

  // Heaters: amber strips beside the waveguide; hotter (larger phase) is brighter
  ctx.textAlign = "center";
  for (const h of HEATERS) {
    const phi = wrapPhase(s.phases[h.param]);
    const heat = phi / (2 * Math.PI);
    const active = s.activeParam === h.param || s.hover === h.param;
    ctx.fillStyle = `rgba(245, 158, 11, ${0.22 + 0.73 * heat})`;
    ctx.strokeStyle = active ? "#fde68a" : "rgba(245, 158, 11, 0.9)";
    ctx.lineWidth = active ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(h.x0, h.y, h.x1 - h.x0, 6, 2);
    ctx.fill();
    ctx.stroke();
    const labelY = h.above ? h.y - 9 : h.y + 21;
    ctx.font = `600 14px ${font}`;
    ctx.fillStyle = active ? "#fde68a" : "#fbbf24";
    ctx.fillText(PARAMS[h.param].symbol, (h.x0 + h.x1) / 2, labelY);
    ctx.font = `500 11px ${font}`;
    ctx.fillStyle = "rgba(203, 213, 225, 0.85)";
    ctx.fillText(`${Math.round((phi * 180) / Math.PI)}°`, (h.x0 + h.x1) / 2, h.above ? labelY - 15 : labelY + 14);
  }

  // Coupler names (and split ratios on an imperfect chip)
  ctx.font = `500 11px ${font}`;
  STAGES.forEach((stage, k) => {
    const couplers = stage.ops.filter((op) => op.kind === "coupler");
    if (!couplers.length) return;
    const label = couplers
      .map((op) => {
        const name = COUPLER_NAMES[op.index];
        const r = s.chip.ratios[op.index];
        return Math.abs(r - 0.5) > 1e-9 ? `${name} ${(r * 100).toFixed(1)}%` : name;
      })
      .join("  ·  ");
    ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
    ctx.fillText(label, (SLOTS[k].x0 + SLOTS[k].x1) / 2, H - 14);
  });

  // Modulators write x₁ and x₂ onto the light
  const xmax = Math.max(Math.abs(s.x[0]), Math.abs(s.x[1]), 1e-9);
  [1, 2].forEach((w, i) => {
    const y = LANE[w];
    ctx.fillStyle = `rgba(34, 211, 238, ${0.12 + 0.5 * (Math.abs(s.x[i]) / xmax)})`;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.8)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(LANE_START, y - 12, 56, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `600 13px ${font}`;
    ctx.fillText(`x${i ? "₂" : "₁"}`, LANE_START + 28, y + 4.5);
    ctx.font = `500 12px ${font}`;
    ctx.fillStyle = "rgba(203, 213, 225, 0.9)";
    ctx.fillText(formatSigned(s.x[i], 2), LANE_START + 28, i ? y + 30 : y - 20);
  });

  // Drop ports: light the attenuators remove is absorbed here
  [0, 3].forEach((w) => {
    const y = LANE[w];
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(AUX_END - 2, y - 7, 16, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.font = `500 11px ${font}`;
    ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
    ctx.textAlign = "left";
    ctx.fillText("drop", AUX_END + 20, y + 4);
    ctx.textAlign = "center";
  });

  // Detectors (coherent detection reads the field; ×s restores the scale)
  [1, 2].forEach((w, i) => {
    const y = LANE[w];
    ctx.fillStyle = "#0b2239";
    ctx.strokeStyle = "rgba(96, 165, 250, 0.9)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(DETECTOR_X, y - 13, 24, 26, 5);
    ctx.fill();
    ctx.stroke();
    const glow = Math.min(1, cAbs2(trace.output[w]) / Math.max(trace.inputPower, 1e-12));
    ctx.fillStyle = `rgba(96, 165, 250, ${0.25 + 0.75 * glow})`;
    ctx.fillRect(DETECTOR_X + 4, y - 9, 5, 18);
    ctx.textAlign = "left";
    ctx.font = `600 13px ${font}`;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`y${i ? "₂" : "₁"}`, DETECTOR_X + 34, y - 2);
    ctx.font = `500 12px ${font}`;
    ctx.fillStyle = "rgba(203, 213, 225, 0.9)";
    ctx.fillText(formatSigned(trace.output[w].re * s.scale, 3), DETECTOR_X + 34, y + 13);
    ctx.textAlign = "center";
  });
}

function formatSigned(v: number, digits: number): string {
  const t = v.toFixed(digits);
  if (Number(t) === 0) return (0).toFixed(digits);
  return t.startsWith("-") ? `−${t.slice(1)}` : t;
}

function heaterAt(x: number, y: number): number | null {
  for (const h of HEATERS) {
    const top = h.above ? h.y - 40 : h.y - 4;
    const bottom = h.above ? h.y + 10 : h.y + 44;
    if (x >= h.x0 - 6 && x <= h.x1 + 6 && y >= top && y <= bottom) return h.param;
  }
  return null;
}

export default function ChipCanvas(props: ChipCanvasProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const trace = useMemo(() => buildTrace(props.phases, props.chip, props.x), [props.phases, props.chip, props.x]);
  const stateRef = useRef<DrawState | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    stateRef.current = { ...props, trace, hover };
    redrawRef.current?.();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const inner = innerRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !inner || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let visible = true;
    let cssWidth = 0;
    let dpr = 1;
    let font = "sans-serif";

    const draw = () => {
      const st = stateRef.current;
      if (!st || !cssWidth) return;
      const k = (cssWidth / W) * dpr;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      drawChip(ctx, st, still ? 0 : performance.now() / 1000, font);
    };
    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      if (!still && visible && !document.hidden) raf = requestAnimationFrame(loop);
      else draw();
    };
    const resize = () => {
      cssWidth = inner.clientWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssHeight = (cssWidth * H) / W;
      canvas.style.height = `${cssHeight}px`;
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      font = getComputedStyle(canvas).fontFamily || "sans-serif";
      draw();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(inner);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    io.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    redrawRef.current = () => {
      if (still || !visible || document.hidden) draw();
    };
    resize();
    sync();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      redrawRef.current = null;
    };
  }, []);

  const toLogical = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
  };

  const out = trace.output;
  const description = `Photonic chip. Inputs x₁ = ${props.x[0].toFixed(2)}, x₂ = ${props.x[1].toFixed(2)}. Detected outputs y₁ = ${(
    out[1].re * props.scale
  ).toFixed(3)}, y₂ = ${(out[2].re * props.scale).toFixed(3)}. ${INTERFEROMETERS.find((d) => d.id === props.device)?.name} is outlined.`;

  return (
    <div className="ps-chip-scroll">
      <div className="ps-chip-inner" ref={innerRef}>
        <canvas
          ref={canvasRef}
          className="ps-chip-canvas"
          role="img"
          aria-label={description}
          style={{ cursor: hover !== null ? "pointer" : "default" }}
          onPointerMove={(e) => {
            const p = toLogical(e);
            setHover(heaterAt(p.x, p.y));
          }}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => {
            const p = toLogical(e);
            const param = heaterAt(p.x, p.y);
            if (param !== null) props.onSelectParam(param);
          }}
        />
      </div>
    </div>
  );
}
