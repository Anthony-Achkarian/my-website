"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as E from "./engine";
import ChipCanvas from "./ChipCanvas";
import { ConvergenceChart, FringePlot, PhasorPlot } from "./Charts";
import { ErrorValue, fixed, fixedComplex } from "./format";

/*
 * Interactive 2×2 photonic matrix multiplier. All numbers come from engine.ts
 * on every change: the chip drawing, the outputs, the errors and the plots.
 */

/** An uncalibrated starting point, so the first thing you see is the error. */
const START_PHASES = [0.6, 2.2, 1.9, 2.6, 5.1, 1.2, 0.3, 4.4];
const START_TARGET = [
  [0.9, -0.4],
  [0.3, 0.7],
];
const START_X: [number, number] = [0.8, -0.5];

const c30 = Math.cos(Math.PI / 6);
const s30 = Math.sin(Math.PI / 6);
const r2 = Math.SQRT1_2;
const PRESETS: { name: string; m: number[][] }[] = [
  { name: "Layer weights", m: START_TARGET },
  { name: "Rotation 30°", m: [[c30, -s30], [s30, c30]] },
  { name: "Hadamard", m: [[r2, r2], [r2, -r2]] },
  { name: "Swap", m: [[0, 1], [1, 0]] },
  { name: "Rank 1", m: [[1, 2], [0.5, 1]] },
];

/** Which interferometer an internal heater belongs to. */
const DEVICE_OF_PARAM: Record<number, E.Interferometer["id"]> = { 1: "mzi1", 2: "att1", 3: "att2", 5: "mzi2" };

const GROUPS: { title: string; note: string; params: number[] }[] = [
  { title: "V† · MZI 1", note: "Mixes the inputs", params: [0, 1] },
  { title: "Σ · Attenuators", note: "Scale each channel", params: [2, 3] },
  { title: "U · MZI 2 and output phases", note: "Mixes again, sets signs", params: [4, 5, 6, 7] },
];

type RunView = {
  history: number[];
  modes: E.OptimizerMode[];
  restarts: number[];
  mode: E.OptimizerMode;
  iteration: number;
  done: boolean;
};
const EMPTY_RUN: RunView = { history: [], modes: [], restarts: [], mode: "adam", iteration: 0, done: false };

const round3 = (v: number) => Math.round(v * 1000) / 1000;

function NumberField({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  const [text, setText] = useState(String(round3(value)));
  useEffect(() => {
    // Follow outside changes (presets, random) without fighting the user's typing.
    if (Number(text) !== value) setText(String(round3(value)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      type="number"
      inputMode="decimal"
      step="0.1"
      min={-5}
      max={5}
      value={text}
      aria-label={label}
      onChange={(e) => {
        setText(e.target.value);
        const v = parseFloat(e.target.value);
        if (Number.isFinite(v)) onChange(Math.max(-5, Math.min(5, v)));
      }}
      onBlur={() => setText(String(round3(value)))}
    />
  );
}

export default function Simulator() {
  const [x, setX] = useState<[number, number]>(START_X);
  const [entries, setEntries] = useState<number[][]>(START_TARGET);
  const [phases, setPhases] = useState<number[]>(START_PHASES);
  const [fab, setFab] = useState(0);
  const [device, setDevice] = useState<E.Interferometer["id"]>("mzi1");
  const [activeParam, setActiveParam] = useState<number | null>(null);
  const [run, setRun] = useState<RunView>(EMPTY_RUN);
  const [running, setRunning] = useState(false);
  const optimizer = useRef<E.OptimizerState | null>(null);
  const seed = useRef(1);

  const target = useMemo(() => E.prepareTarget(entries), [entries]);
  const chip = useMemo(() => (fab > 0 ? E.fabricatedChip(fab) : E.IDEAL_CHIP), [fab]);
  const input = useMemo(() => E.inputFields(x[0], x[1]), [x]);
  const error = useMemo(() => E.matrixError(phases, chip, target), [phases, chip, target]);
  const product = useMemo(() => E.compareProduct(phases, chip, target, x), [phases, chip, target, x]);
  const implemented = useMemo(() => E.implementedMatrix(phases, chip, target), [phases, chip, target]);
  const dev = E.INTERFEROMETERS.find((d) => d.id === device) ?? E.INTERFEROMETERS[0];
  const sweep = useMemo(() => E.sweepInterferometer(dev, phases, chip, input, 121), [dev, phases, chip, input]);

  // A new problem invalidates the run in progress.
  useEffect(() => {
    setRunning(false);
    setRun(EMPTY_RUN);
  }, [target, chip]);

  // The optimizer runs a few iterations per animation frame so you can watch
  // the phases, the light and the error change as it trains.
  useEffect(() => {
    if (!running) return;
    const fast = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const tick = () => {
      const st = optimizer.current;
      if (!st) return;
      const steps = fast ? 40 : st.mode === "adam" ? 2 : 1;
      for (let i = 0; i < steps && !st.done; i++) E.optimizerStep(st, chip, target, E.OPTIMIZE_DEFAULTS);
      setPhases(Array.from(st.done ? st.bestPhases : st.phases));
      setRun({
        history: st.history.slice(),
        modes: st.modes.slice(),
        restarts: st.restarts.slice(),
        mode: st.mode,
        iteration: st.iteration,
        done: st.done,
      });
      if (st.done) {
        setRunning(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, chip, target]);

  const startOptimizing = () => {
    seed.current += 1;
    optimizer.current = E.createOptimizer(phases, seed.current);
    setRun(EMPTY_RUN);
    setRunning(true);
  };
  const stopOptimizing = () => setRunning(false);
  const setPhase = (i: number, v: number) => {
    setRunning(false);
    setPhases((p) => p.map((old, j) => (j === i ? v : old)));
  };
  const randomize = () => {
    setRunning(false);
    setPhases(Array.from(E.randomPhases(Math.random)));
  };
  const reset = () => {
    setRunning(false);
    setPhases(START_PHASES);
    setEntries(START_TARGET);
    setX(START_X);
    setFab(0);
    setRun(EMPTY_RUN);
  };
  const selectParam = (p: number) => {
    setActiveParam(p);
    const d = DEVICE_OF_PARAM[p];
    if (d) setDevice(d);
  };

  const tone = running ? "busy" : error < 1e-9 ? "good" : error < 0.02 ? "close" : "off";
  const status = running
    ? run.mode === "adam"
      ? "Training with Adam"
      : "Polishing with Levenberg–Marquardt"
    : error < 1e-9
      ? "Chip matches the target"
      : run.done && fab > 0
        ? "Best fit for this imperfect chip"
        : error < 0.02
          ? "Close to the target"
          : "Not tuned to the target";

  // Each output is a sum of light from both inputs: y_i = s·M_i1·x₁ + s·M_i2·x₂.
  const parts = implemented.map((row) => [E.cScale(row[0], x[0]), E.cScale(row[1], x[1])] as [E.Complex, E.Complex]);
  const portNow = [sweep.port[0], sweep.port[1]].map((p) => {
    const i = Math.round((E.wrapPhase(phases[dev.param]) / (2 * Math.PI)) * (sweep.theta.length - 1));
    const total = sweep.port[0][0] + sweep.port[1][0];
    return total > 1e-12 ? p[i] / total : 0;
  });

  return (
    <div className="ps-sim">
      {/* ── Status and actions ── */}
      <div className="ps-toolbar">
        <div className="ps-status" data-tone={tone} aria-live="polite">
          <span className="ps-status-dot" aria-hidden="true" />
          <span className="ps-status-text">{status}</span>
          <span className="ps-status-meta">
            matrix error <ErrorValue value={error} />
            {running && <> · iteration {run.iteration}</>}
          </span>
        </div>
        <div className="ps-actions">
          {running ? (
            <button type="button" className="btn-secondary" onClick={stopOptimizing}>
              Stop
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={startOptimizing}>
              Optimize circuit
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={randomize}>
            Randomize phases
          </button>
          <button type="button" className="ps-link-btn" onClick={reset}>
            Reset
          </button>
        </div>
      </div>

      {/* ── The chip ── */}
      <div className="ps-chip-card">
        <ChipCanvas
          phases={phases}
          chip={chip}
          x={x}
          scale={target.scale}
          device={device}
          activeParam={activeParam}
          onSelectParam={selectParam}
        />
        <div className="ps-legend">
          <span>
            <i className="ps-key ps-key--light" /> Light: brightness = optical power |a|², crests = phase
          </span>
          <span>
            <i className="ps-key ps-key--heater" /> Heater (phase shifter): brighter = hotter
          </span>
          <span>
            <i className="ps-key ps-key--guide" /> Silicon waveguide; couplers where two guides run close
          </span>
          <span className="ps-hint">Click a heater to inspect it. On a phone, swipe sideways to see the whole chip.</span>
        </div>
      </div>

      {/* ── Controls, heaters, results ── */}
      <div className="ps-grid">
        <section className="ps-panel" aria-labelledby="ps-inputs-title">
          <h3 id="ps-inputs-title">Input vector x</h3>
          <p className="ps-note">Each value is written onto the light in one waveguide. A negative number is light with phase π.</p>
          {[0, 1].map((i) => (
            <label key={i} className="ps-range">
              <span className="ps-range-label">
                x<sub>{i + 1}</sub>
              </span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.01}
                value={x[i]}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setX((old) => (i === 0 ? [v, old[1]] : [old[0], v]));
                }}
              />
              <output>{fixed(x[i], 2)}</output>
            </label>
          ))}

          <h3 id="ps-target-title" className="ps-h3-gap">
            Target matrix T
          </h3>
          <p className="ps-note">The matrix to multiply by. Edit any entry or pick a preset, then optimize.</p>
          <div className="ps-matrix-input" role="group" aria-labelledby="ps-target-title">
            {[0, 1].map((r) =>
              [0, 1].map((c) => (
                <NumberField
                  key={`${r}${c}`}
                  label={`T row ${r + 1}, column ${c + 1}`}
                  value={entries[r][c]}
                  onChange={(v) => setEntries((m) => m.map((row, i) => row.map((old, j) => (i === r && j === c ? v : old))))}
                />
              ))
            )}
          </div>
          <div className="ps-presets">
            {PRESETS.map((p) => (
              <button key={p.name} type="button" onClick={() => setEntries(p.m.map((row) => [...row]))}>
                {p.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEntries(E.randomRealMatrix(Math.random, 1).map((row) => row.map((v) => Math.round(v * 100) / 100)))}
            >
              Random
            </button>
          </div>
          <p className="ps-note ps-mono">
            σ<sub>1</sub> = {fixed(target.singularValues[0])}, σ<sub>2</sub> = {fixed(target.singularValues[1])} → electronic gain s ={" "}
            {fixed(target.scale)}
          </p>

          <h3 className="ps-h3-gap">Fabrication</h3>
          <label className="ps-range">
            <span className="ps-range-label">±δ</span>
            <input type="range" min={0} max={0.1} step={0.005} value={fab} onChange={(e) => setFab(Number(e.target.value))} />
            <output>{(fab * 100).toFixed(1)}%</output>
          </label>
          <p className="ps-note">
            Coupler error: each coupler&apos;s split misses 50:50 by up to δ, in a fixed pattern shown under the chip. Phases
            tuned for a perfect chip are then off. Optimize again to calibrate.
          </p>
        </section>

        <section className="ps-panel" aria-labelledby="ps-heaters-title">
          <h3 id="ps-heaters-title">Phase shifters</h3>
          <p className="ps-note">
            Eight heaters set the phases Φ. Silicon&apos;s refractive index rises with temperature, so ΔT sets the phase (100 µm
            heater, λ = 1550 nm).
          </p>
          {GROUPS.map((g) => (
            <div key={g.title} className="ps-heater-group">
              <div className="ps-heater-head">
                <span>{g.title}</span>
                <span className="ps-muted">{g.note}</span>
              </div>
              {g.params.map((p) => {
                const phi = E.wrapPhase(phases[p]);
                return (
                  <label key={p} className={`ps-range ps-heater${activeParam === p ? " is-active" : ""}`} onFocus={() => selectParam(p)}>
                    <span className="ps-range-label" title={E.PARAMS[p].role}>
                      {E.PARAMS[p].symbol}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={2 * Math.PI}
                      step={0.001}
                      value={phi}
                      aria-label={`${E.PARAMS[p].symbol}, ${E.PARAMS[p].role}`}
                      onChange={(e) => setPhase(p, Number(e.target.value))}
                    />
                    <output>
                      {Math.round((phi * 180) / Math.PI)}°<span className="ps-muted"> · {E.heaterTemperatureRise(phi).toFixed(1)} K</span>
                    </output>
                  </label>
                );
              })}
            </div>
          ))}
        </section>

        <section className="ps-panel ps-results" aria-labelledby="ps-results-title">
          <h3 id="ps-results-title">Optics vs. arithmetic</h3>
          <p className="ps-note">The chip&apos;s output, read by coherent detection and scaled by s, against T·x computed directly.</p>
          <table className="ps-table">
            <thead>
              <tr>
                <th scope="col">Output</th>
                <th scope="col">Exact T·x</th>
                <th scope="col">Optical s·M·x</th>
                <th scope="col">|Error|</th>
              </tr>
            </thead>
            <tbody>
              {[0, 1].map((i) => (
                <tr key={i}>
                  <th scope="row">
                    y<sub>{i + 1}</sub>
                  </th>
                  <td>{fixed(product.exact[i].re, 4)}</td>
                  <td>
                    {fixed(product.optical[i].re, 4)}
                    {Math.abs(product.optical[i].im) >= 5e-5 && (
                      <span className="ps-muted">
                        {" "}
                        {product.optical[i].im < 0 ? "−" : "+"} {Math.abs(product.optical[i].im).toFixed(4)}i
                      </span>
                    )}
                  </td>
                  <td>
                    <ErrorValue value={product.absError[i]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <dl className="ps-metrics">
            <div>
              <dt>Output error ‖ŷ − y‖ / ‖y‖</dt>
              <dd>
                <ErrorValue value={product.relError} />
              </dd>
            </div>
            <div>
              <dt>Matrix error ‖sM − T‖ / ‖T‖</dt>
              <dd>
                <ErrorValue value={error} />
              </dd>
            </div>
            <div>
              <dt>Optical power in → out (dropped)</dt>
              <dd>
                {product.power.input.toFixed(3)} → {product.power.output.toFixed(3)}{" "}
                <span className="ps-muted">({product.power.dropped.toFixed(3)})</span>
              </dd>
            </div>
          </dl>

          <div className="ps-matrices">
            <div>
              <div className="ps-matrix-title">Target T</div>
              <div className="ps-matrix">
                {entries.flat().map((v, i) => (
                  <span key={i}>{fixed(v, 3)}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="ps-matrix-title">Chip s·M</div>
              <div className="ps-matrix">
                {implemented.flat().map((v, i) => (
                  <span key={i} title={fixedComplex(v, 6)}>
                    {fixed(v.re, 3)}
                    {Math.abs(v.im) >= 5e-4 && (
                      <small className="ps-muted">
                        {v.im < 0 ? "−" : "+"} {Math.abs(v.im).toFixed(3)}i
                      </small>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* ── Optimization and physics plots ── */}
      <div className="ps-grid ps-grid--plots">
        <section className="ps-panel" aria-labelledby="ps-conv-title">
          <h3 id="ps-conv-title">Convergence</h3>
          <p className="ps-note">
            Relative matrix error per iteration: <span className="ps-cyan">Adam</span> from the starting phases, then a{" "}
            <span className="ps-violet">Levenberg–Marquardt</span> polish.
            {run.restarts.length > 0 && <> Red lines mark restarts from random phases.</>}
          </p>
          <ConvergenceChart history={run.history} modes={run.modes} restarts={run.restarts} tolerance={E.OPTIMIZE_DEFAULTS.tolerance} />
          {run.done && run.history.length > 0 && (
            <p className="ps-note ps-mono">
              {run.history.length} iterations ({run.modes.filter((m) => m === "adam").length} Adam,{" "}
              {run.modes.filter((m) => m === "lm").length} polish) · final error <ErrorValue value={error} />
            </p>
          )}
        </section>

        <section className="ps-panel" aria-labelledby="ps-fringe-title">
          <h3 id="ps-fringe-title">Interference</h3>
          <div className="ps-seg" role="group" aria-label="Interferometer">
            {E.INTERFEROMETERS.map((d) => (
              <button key={d.id} type="button" aria-pressed={device === d.id} onClick={() => setDevice(d.id)}>
                {d.name}
              </button>
            ))}
          </div>
          <FringePlot theta={sweep.theta} port={sweep.port} current={E.wrapPhase(phases[dev.param])} portNames={dev.portNames} />
          <p className="ps-note">
            Sweeping {E.PARAMS[dev.param].symbol} with the light that actually arrives: <span className="ps-cyan">{dev.portNames[0]}</span>{" "}
            {Math.round(portNow[0] * 100)}%, <span className="ps-violet">{dev.portNames[1]}</span> {Math.round(portNow[1] * 100)}%. The two
            arms recombine in phase at the peaks and out of phase at the troughs.
          </p>
        </section>

        <section className="ps-panel" aria-labelledby="ps-phasor-title">
          <h3 id="ps-phasor-title">Superposition</h3>
          <p className="ps-note">
            Each output field is the sum of light from <span className="ps-cyan">x₁</span> and <span className="ps-violet">x₂</span>. The
            arrows add as complex numbers; the green ring is the exact answer.
          </p>
          <div className="ps-phasors">
            <PhasorPlot label="y₁" parts={parts[0]} exact={product.exact[0]} />
            <PhasorPlot label="y₂" parts={parts[1]} exact={product.exact[1]} />
          </div>
        </section>
      </div>
    </div>
  );
}
