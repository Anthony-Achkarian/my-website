"use client";

import { useId } from "react";
import { cAbs, cAdd, cArg, cConj, cMul, type Complex, type OptimizerMode } from "./engine";
import { fixed } from "./format";

/* Small SVG charts for the simulator. Each is drawn from the simulation's
   numbers on every render; nothing here is pre-recorded. */

const CYAN = "#22d3ee";
const VIOLET = "#a78bfa";
const GRID = "rgba(148, 163, 184, 0.16)";
const AXIS = "rgba(148, 163, 184, 0.45)";
const TEXT = "rgba(203, 213, 225, 0.85)";
const MINUS = "−";
/** SVG coordinates rounded to 0.01 so server and browser render identical markup. */
const r2 = (v: number) => Math.round(v * 100) / 100;

/* ── Convergence: log₁₀ relative matrix error vs. iteration ──────────── */

export function ConvergenceChart({
  history,
  modes,
  restarts,
  tolerance,
}: {
  history: readonly number[];
  modes: readonly OptimizerMode[];
  restarts: readonly number[];
  tolerance: number;
}) {
  const VW = 560;
  const VH = 250;
  const L = 50;
  const R = 14;
  const T = 14;
  const B = 36;
  const n = history.length;
  const xMax = Math.max(40, n - 1);
  const top = Math.max(1, Math.ceil(Math.log10(Math.max(1, ...history))));
  const bottom = -15;
  const X = (i: number) => L + (i / xMax) * (VW - L - R);
  const Y = (e: number) => T + ((top - Math.log10(Math.max(e, 1e-16))) / (top - bottom)) * (VH - T - B);

  // One polyline per run of iterations from the same optimizer; each new run
  // starts at the previous point so the line stays continuous.
  const segments: { mode: OptimizerMode; points: string[] }[] = [];
  let previous = "";
  for (let i = 0; i < n; i++) {
    const pt = `${X(i).toFixed(1)},${Y(history[i]).toFixed(1)}`;
    const last = segments[segments.length - 1];
    if (!last || last.mode !== modes[i]) segments.push({ mode: modes[i], points: previous ? [previous, pt] : [pt] });
    else last.points.push(pt);
    previous = pt;
  }

  // The top decade gets its own label unless it would sit on top of the 10^0 one.
  const decades: number[] = top > 1 ? [top] : [];
  for (let d = 0; d >= bottom; d -= 3) decades.push(d);
  const xTicks = niceTicks(xMax);

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="ps-chart" role="img" aria-label={
      n ? `Convergence: relative error fell from ${history[0].toExponential(1)} to ${history[n - 1].toExponential(1)} in ${n} iterations.` : "Convergence chart, empty until the optimizer runs."
    }>
      {decades.map((d) => (
        <g key={d}>
          <line x1={L} x2={VW - R} y1={Y(10 ** d)} y2={Y(10 ** d)} stroke={GRID} />
          <text x={L - 8} y={Y(10 ** d) + 4} textAnchor="end" fontSize="11" fill={TEXT}>
            10
            <tspan dy="-6" fontSize="8.5">
              {d < 0 ? MINUS + Math.abs(d) : d}
            </tspan>
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={t} x={X(t)} y={VH - B + 16} textAnchor="middle" fontSize="11" fill={TEXT}>
          {t}
        </text>
      ))}
      <text className="ps-axis-title" x={(L + VW - R) / 2} y={VH - 4} textAnchor="middle" fontSize="11" fill={TEXT}>
        iteration
      </text>
      <line x1={L} x2={L} y1={T} y2={VH - B} stroke={AXIS} />
      <line x1={L} x2={VW - R} y1={VH - B} y2={VH - B} stroke={AXIS} />

      {/* Stopping tolerance */}
      <line x1={L} x2={VW - R} y1={Y(tolerance)} y2={Y(tolerance)} stroke="rgba(74, 222, 128, 0.55)" strokeDasharray="4 4" />
      <text x={L + 8} y={Y(tolerance) - 6} textAnchor="start" fontSize="10.5" fill="rgba(74, 222, 128, 0.9)">
        stopping tolerance 10
        <tspan dy="-5" fontSize="8">
          {MINUS + Math.abs(Math.round(Math.log10(tolerance)))}
        </tspan>
      </text>

      {restarts.map((r) => (
        <line key={r} x1={r2(X(r))} x2={r2(X(r))} y1={T} y2={VH - B} stroke="rgba(248, 113, 113, 0.6)" strokeDasharray="3 4" />
      ))}
      {segments.map((s, i) => (
        <polyline key={i} points={s.points.join(" ")} fill="none" stroke={s.mode === "adam" ? CYAN : VIOLET} strokeWidth="2" strokeLinejoin="round" />
      ))}
      {n === 0 && (
        <text x={(L + VW - R) / 2} y={(T + VH - B) / 2} textAnchor="middle" fontSize="13" fill={TEXT}>
          Press “Optimize circuit” to train the phases
        </text>
      )}
    </svg>
  );
}

function niceTicks(max: number): number[] {
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let t = 0; t <= max + 1e-9; t += step) out.push(Math.round(t));
  return out;
}

/* ── Interference fringe: output power vs. an interferometer's phase ─── */

export function FringePlot({
  theta,
  port,
  current,
  portNames,
}: {
  theta: readonly number[];
  port: readonly [readonly number[], readonly number[]];
  current: number;
  portNames: readonly [string, string];
}) {
  const VW = 560;
  const VH = 250;
  const L = 46;
  const R = 14;
  const T = 16;
  const B = 36;
  const total = port[0][0] + port[1][0];
  const X = (t: number) => L + (t / (2 * Math.PI)) * (VW - L - R);
  const Y = (p: number) => T + (1 - p) * (VH - T - B);
  const frac = (p: number) => (total > 1e-12 ? p / total : 0);
  const line = (vals: readonly number[]) => vals.map((v, i) => `${X(theta[i]).toFixed(1)},${Y(frac(v)).toFixed(1)}`).join(" ");

  // Current operating point (interpolated from the sweep)
  const idx = Math.min(theta.length - 1, Math.round((current / (2 * Math.PI)) * (theta.length - 1)));
  const now = [frac(port[0][idx]), frac(port[1][idx])];
  let hi = 0;
  let lo = 0;
  port[0].forEach((v, i) => {
    if (v > port[0][hi]) hi = i;
    if (v < port[0][lo]) lo = i;
  });

  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} className="ps-chart" role="img" aria-label={
      total > 1e-12
        ? `Interference fringe. At the current phase, ${portNames[0]} receives ${(now[0] * 100).toFixed(0)}% and ${portNames[1]} ${(now[1] * 100).toFixed(0)}% of the light.`
        : "No light reaches this interferometer for the current inputs."
    }>
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line x1={L} x2={VW - R} y1={Y(p)} y2={Y(p)} stroke={GRID} />
          <text x={L - 8} y={Y(p) + 4} textAnchor="end" fontSize="11" fill={TEXT}>
            {p * 100}%
          </text>
        </g>
      ))}
      {[
        [0, "0"],
        [Math.PI / 2, "π/2"],
        [Math.PI, "π"],
        [(3 * Math.PI) / 2, "3π/2"],
        [2 * Math.PI, "2π"],
      ].map(([t, label]) => (
        <text key={label as string} x={X(t as number)} y={VH - B + 16} textAnchor="middle" fontSize="11" fill={TEXT}>
          {label}
        </text>
      ))}
      <text className="ps-axis-title" x={(L + VW - R) / 2} y={VH - 4} textAnchor="middle" fontSize="11" fill={TEXT}>
        internal phase θ
      </text>
      <line x1={L} x2={L} y1={T} y2={VH - B} stroke={AXIS} />
      <line x1={L} x2={VW - R} y1={VH - B} y2={VH - B} stroke={AXIS} />

      {total > 1e-12 ? (
        <>
          <polyline points={line(port[0])} fill="none" stroke={CYAN} strokeWidth="2.2" />
          <polyline points={line(port[1])} fill="none" stroke={VIOLET} strokeWidth="2.2" />
          <text x={r2(X(theta[hi]))} y={r2(Y(frac(port[0][hi])) - 8)} textAnchor="middle" fontSize="10.5" fill={CYAN}>
            constructive
          </text>
          <text x={r2(X(theta[lo]))} y={r2(Y(frac(port[0][lo])) - 12)} textAnchor="middle" fontSize="10.5" fill={CYAN}>
            destructive
          </text>
          <line x1={r2(X(current))} x2={r2(X(current))} y1={T} y2={VH - B} stroke="#fbbf24" strokeWidth="1.5" />
          <circle cx={r2(X(current))} cy={r2(Y(now[0]))} r="4.5" fill={CYAN} stroke="#0b2559" strokeWidth="1.5" />
          <circle cx={r2(X(current))} cy={r2(Y(now[1]))} r="4.5" fill={VIOLET} stroke="#0b2559" strokeWidth="1.5" />
        </>
      ) : (
        <text x={(L + VW - R) / 2} y={(T + VH - B) / 2} textAnchor="middle" fontSize="13" fill={TEXT}>
          No light reaches this interferometer
        </text>
      )}
    </svg>
  );
}

/* ── Superposition: phasor sum for one output ────────────────────────── */

export function PhasorPlot({
  label,
  parts,
  exact,
}: {
  label: string;
  /** The two contributions s·M_i1·x₁ and s·M_i2·x₂, which add to the output. */
  parts: readonly [Complex, Complex];
  /** The exact result (T·x)_i, for comparison. */
  exact: Complex;
}) {
  const id = useId().replace(/:/g, "");
  const S = 200;
  const C = S / 2;
  const sum = cAdd(parts[0], parts[1]);
  const extent = Math.max(cAbs(parts[0]), cAbs(sum), cAbs(exact), cAbs(parts[1]), 1e-9);
  const k = 78 / extent;
  const P = (z: Complex) => ({ x: r2(C + z.re * k), y: r2(C - z.im * k) });
  const o = P({ re: 0, im: 0 });
  const a = P(parts[0]);
  const b = P(sum);
  const e = P(exact);

  // Interference term 2·Re(a·b*) decides constructive vs. destructive.
  const cross = cMul(parts[0], cConj(parts[1])).re;
  const m0 = cAbs(parts[0]);
  const m1 = cAbs(parts[1]);
  let verdict = "one input only";
  if (m0 > 1e-9 && m1 > 1e-9) {
    const angle = Math.abs(((cArg(parts[0]) - cArg(parts[1]) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    verdict = `${cross >= 0 ? "constructive" : "destructive"} · ${Math.round((angle * 180) / Math.PI)}° apart`;
  }

  return (
    <figure className="ps-phasor">
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={`${label}: the two contributions add to ${fixed(sum.re)} ${sum.im < 0 ? "minus" : "plus"} ${Math.abs(sum.im).toFixed(3)} i; ${verdict}.`}>
        <defs>
          {[
            ["c", CYAN],
            ["v", VIOLET],
            ["w", "#f8fafc"],
          ].map(([key, color]) => (
            <marker key={key} id={`${id}-${key}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={color} />
            </marker>
          ))}
        </defs>
        <line x1="10" x2={S - 10} y1={C} y2={C} stroke={GRID} />
        <line x1={C} x2={C} y1="10" y2={S - 10} stroke={GRID} />
        <text x={S - 12} y={C - 6} textAnchor="end" fontSize="10" fill={TEXT}>
          Re
        </text>
        <text x={C + 6} y="18" fontSize="10" fill={TEXT}>
          Im
        </text>
        <circle cx={e.x} cy={e.y} r="7" fill="none" stroke="rgba(74, 222, 128, 0.9)" strokeWidth="1.5" />
        {m0 > 1e-9 && <line x1={o.x} y1={o.y} x2={a.x} y2={a.y} stroke={CYAN} strokeWidth="2" markerEnd={`url(#${id}-c)`} />}
        {m1 > 1e-9 && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={VIOLET} strokeWidth="2" markerEnd={`url(#${id}-v)`} />}
        {cAbs(sum) > 1e-9 && <line x1={o.x} y1={o.y} x2={b.x} y2={b.y} stroke="#f8fafc" strokeWidth="2.4" markerEnd={`url(#${id}-w)`} />}
      </svg>
      <figcaption>
        <strong>{label}</strong> = {fixed(sum.re)}
        <span className="ps-muted"> · {verdict}</span>
      </figcaption>
    </figure>
  );
}
