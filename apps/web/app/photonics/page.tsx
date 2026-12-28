import type { Metadata } from "next";
import Link from "next/link";
import katex from "katex";
import "katex/dist/katex.min.css";
import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import Simulator from "./simulator/Simulator";
import results from "./simulator/results.json";
import { OPTIMIZE_DEFAULTS, THERMO_OPTIC, heaterTemperatureRise } from "./simulator/engine";
import { ErrorValue } from "./simulator/format";
import { CSS as SIMULATOR_CSS } from "./simulator/styles";

const DESCRIPTION =
  "Aventon 1 is a photonic chip design from Ark Industries that computes with light. Try a working simulation: a 2×2 processor that multiplies a vector by a matrix with interfering light, its heaters tuned by gradient-based optimization.";

export const metadata: Metadata = {
  title: "Aventon 1",
  description: DESCRIPTION,
  alternates: { canonical: "/photonics" },
  openGraph: {
    type: "website",
    siteName: "Ark Industries",
    title: "Aventon 1 — Ark Industries",
    description: DESCRIPTION,
    url: "/photonics",
  },
  twitter: {
    card: "summary_large_image",
    title: "Aventon 1 — Ark Industries",
    description: DESCRIPTION,
  },
};

const SOURCE = "https://github.com/Anthony-Achkarian/my-website/blob/main/apps/web/app/photonics/simulator";

/** LaTeX rendered to HTML on the server (KaTeX); a TeX error fails the build. */
function Tex({ children, block = false }: { children: string; block?: boolean }) {
  const html = katex.renderToString(children, { displayMode: block, throwOnError: true });
  return block ? (
    <div className="ps-eq" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="ps-tex" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

const STEPS = [
  { title: "Encode", body: "A laser is split into channels, and each input number is written onto the light in its channel." },
  {
    title: "Compute",
    body: "Interferometers mix the channels. Small heaters set their phases, and those phases are the matrix. The light that comes out is the product.",
  },
  { title: "Read out", body: "Photodetectors turn the light back into electrical signals for the next step." },
];

const PHYSICS = [
  {
    title: "Directional coupler",
    body: "Two waveguides run close together and trade power (coupled-mode theory). κL = π/4 splits light 50:50.",
    eq: String.raw`\begin{pmatrix} a' \\ b' \end{pmatrix} = \begin{pmatrix} \cos\kappa L & i\sin\kappa L \\ i\sin\kappa L & \cos\kappa L \end{pmatrix} \begin{pmatrix} a \\ b \end{pmatrix}`,
  },
  {
    title: "Heater (phase shifter)",
    body: `Heating silicon raises its refractive index (dn/dT = 1.86 × 10⁻⁴ K⁻¹), which delays the light. A π shift needs about ${heaterTemperatureRise(
      Math.PI
    ).toFixed(1)} K over a ${THERMO_OPTIC.heaterLength * 1e6} µm heater.`,
    eq: String.raw`\Delta\phi = \frac{2\pi}{\lambda}\,\frac{dn}{dT}\,\Delta T\,L`,
  },
  {
    title: "Mach–Zehnder interferometer",
    body: "Coupler, a heater on one arm, coupler. The two arms recombine and interfere, so θ decides how the light divides between the outputs.",
    eq: String.raw`T_{\mathrm{MZI}}(\theta,\phi) = i\,e^{i\theta/2} \begin{pmatrix} \sin\frac{\theta}{2} & \cos\frac{\theta}{2} \\[2pt] \cos\frac{\theta}{2} & -\sin\frac{\theta}{2} \end{pmatrix} \begin{pmatrix} e^{i\phi} & 0 \\ 0 & 1 \end{pmatrix}`,
  },
  {
    title: "Any matrix",
    body: "Every matrix factors as T = UΣV†. MZI 1 makes V†, two attenuators make Σ, MZI 2 and two output heaters make U. A passive chip can't amplify, so it implements T/s and the receiver multiplies by s = σ_max(T).",
    eq: String.raw`M_{\mathrm{chip}} = D(\alpha)\,T_{\mathrm{MZI}}(\theta_2,\phi_2)\,A(\theta_3,\theta_4)\,T_{\mathrm{MZI}}(\theta_1,\phi_1), \qquad \hat{y} = s\,M_{\mathrm{chip}}\,x`,
  },
];

const TRAINING = [
  {
    title: "Loss",
    body: "How far the chip's matrix is from the target. Its square root, ε, is the error shown in the simulator.",
    eq: String.raw`\varepsilon = \frac{\lVert s\,M_{\mathrm{chip}}(\Phi) - T \rVert_F}{\lVert T \rVert_F}`,
  },
  {
    title: "Exact gradients",
    body: "Each heater appears once in the product of stage matrices, so its derivative is a product of the stages before and after it. Tests check these against finite differences.",
    eq: String.raw`\frac{\partial T_{\mathrm{chip}}}{\partial \phi} = \big(S_K \cdots S_{j+1}\big)\; i\,E_{ww}\; \big(S_j \cdots S_1\big)`,
  },
  {
    title: "Adam, then Levenberg–Marquardt",
    body: `Adam (the optimizer used to train neural networks) descends from any starting phases; alone it levels off around ${
      results.adamOnly.medianError < 0.01 ? `${(results.adamOnly.medianError * 100).toFixed(2)}%` : "1%"
    } error. Below ${OPTIMIZE_DEFAULTS.polishBelow * 100}% a damped Gauss–Newton step (Levenberg–Marquardt) finishes to full precision.`,
    eq: String.raw`\big(J^{\top}J + \lambda\,\operatorname{diag}(J^{\top}J)\big)\,\delta = -J^{\top}r`,
  },
];

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default function PhotonicsPage() {
  const r = results;
  const productCount = r.products.targets * r.products.inputsPerTarget;
  return (
    <>
      <SiteNav />

      <main className="ps-page">
        {/* ── Intro ── */}
        <header className="hero pg-hero">
          <div className="hero-content pg-hero-content">
            <div className="section-label">Aventon 1 · Photonic Chip · Research</div>
            <h1>Computing with light.</h1>
            <p>
              Chips that do math with light instead of electricity could make AI much faster and more energy-efficient. Below is a
              working simulation of Aventon 1, our first design: a photonic processor that multiplies a vector by a matrix, with
              its settings tuned by AI-style optimization.
            </p>
            <p className="ps-disclaimer">
              <strong>Simulation only.</strong> No chip has been fabricated or measured.
            </p>
            <div className="hero-buttons">
              <a href="#simulator" className="btn-primary">
                Try the simulator
              </a>
              <a href="#how" className="btn-secondary">
                How it works
              </a>
            </div>
          </div>
        </header>

        {/* ── How it works ── */}
        <section id="how" className="ps-section pg-section-tight" aria-labelledby="how-title">
          <div className="container">
            <h2 id="how-title" className="pg-h2">
              How it works
            </h2>
            <ol className="pg-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="ps-num">0{i + 1}</span>
                  <h3>{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Simulator ── */}
        <section id="simulator" className="ps-section" aria-labelledby="sim-title">
          <div className="container ps-wide">
            <header className="ps-head">
              <div className="section-label">Simulator</div>
              <h2 id="sim-title" className="section-title">
                A 2×2 photonic processor you can train.
              </h2>
              <p className="section-sub">
                Change the input, the target matrix or any heater and the chip is recomputed. Press Optimize and the optimizer
                tunes all eight heaters to match the target.
              </p>
            </header>
            <Simulator />
          </div>
        </section>

        {/* ── Results ── */}
        <section id="results" className="ps-section" aria-labelledby="results-title">
          <div className="container">
            <header className="ps-head">
              <div className="section-label">Results</div>
              <h2 id="results-title" className="section-title">
                Verified by tests.
              </h2>
              <p className="section-sub">
                From the benchmark in the repository (seed {r.seed}, run {fmtDate(r.generatedAt)}), enforced by 12 automated tests.
              </p>
            </header>
            <div className="ps-stats">
              <div className="ps-stat">
                <span className="ps-stat-value">
                  {r.ideal.converged}/{r.ideal.targets}
                </span>
                <span className="ps-stat-label">random target matrices matched to an error below 10⁻¹²</span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">{r.ideal.medianIterations}</span>
                <span className="ps-stat-label">median optimizer iterations from random heater settings</span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">
                  <ErrorValue value={r.products.maxRelativeError} />
                </span>
                <span className="ps-stat-label">
                  worst error of the optical output against ordinary multiplication, over {productCount.toLocaleString("en-US")} products
                </span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">
                  {Math.round(Math.min(...r.calibration.rows.map((x) => x.medianImprovement)))}–
                  {Math.round(Math.max(...r.calibration.rows.map((x) => x.medianImprovement)))}×
                </span>
                <span className="ps-stat-label">less error when the optimizer recalibrates a chip with imperfect couplers</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Details, collapsed ── */}
        <section id="details" className="ps-section" aria-labelledby="details-title">
          <div className="container">
            <h2 id="details-title" className="pg-h2">
              Details
            </h2>
            <div className="pg-details">
              <details>
                <summary>The physics model</summary>
                <div className="pg-detail-body">
                  <p>
                    Linear optics at one wavelength (1550 nm). Each component is a small complex matrix acting on the waveguides it
                    touches; the chip is their product.
                  </p>
                  {PHYSICS.map((m) => (
                    <div key={m.title} className="pg-eq-row">
                      <div>
                        <h4>{m.title}</h4>
                        <p>{m.body}</p>
                      </div>
                      <Tex block>{m.eq}</Tex>
                    </div>
                  ))}
                </div>
              </details>

              <details>
                <summary>How the heaters are trained</summary>
                <div className="pg-detail-body">
                  {TRAINING.map((m) => (
                    <div key={m.title} className="pg-eq-row">
                      <div>
                        <h4>{m.title}</h4>
                        <p>{m.body}</p>
                      </div>
                      <Tex block>{m.eq}</Tex>
                    </div>
                  ))}
                </div>
              </details>

              <details>
                <summary>Imperfect couplers</summary>
                <div className="pg-detail-body">
                  <p>
                    Real couplers miss 50:50. Median matrix error on {r.calibration.targets} targets, using phases tuned for a perfect
                    chip versus phases re-optimized for the real one:
                  </p>
                  <div className="ps-table-wrap">
                    <table className="ps-table ps-table--results">
                      <thead>
                        <tr>
                          <th scope="col">Coupler error</th>
                          <th scope="col">Perfect-chip phases</th>
                          <th scope="col">Re-optimized</th>
                          <th scope="col">Improvement</th>
                        </tr>
                      </thead>
                      <tbody>
                        {r.calibration.rows.map((row) => (
                          <tr key={row.maxCouplerError}>
                            <th scope="row">±{(row.maxCouplerError * 100).toFixed(0)}%</th>
                            <td>
                              <ErrorValue value={row.naiveMedian} />
                            </td>
                            <td>
                              <ErrorValue value={row.calibratedMedian} />
                            </td>
                            <td>{Math.round(row.medianImprovement)}×</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p>
                    The error left over is physical: with unbalanced couplers an interferometer can&apos;t fully switch light, so
                    some matrices are out of reach.
                  </p>
                </div>
              </details>

              <details>
                <summary>Simulation vs. hardware</summary>
                <div className="pg-detail-body pg-two">
                  <div>
                    <h4>Modeled</h4>
                    <ul className="ps-list ps-list--yes">
                      <li>Single-mode waveguides at 1550 nm, linear and steady-state</li>
                      <li>Lossless couplers from coupled-mode theory, with optional splitting errors</li>
                      <li>Thermo-optic heaters as exact phase shifts</li>
                      <li>Coherent detection of the output, scaled by s</li>
                    </ul>
                  </div>
                  <div>
                    <h4>Not modeled</h4>
                    <ul className="ps-list ps-list--no">
                      <li>Loss, back-reflections, and wavelength dependence</li>
                      <li>Heat leaking between heaters, and drift</li>
                      <li>Laser and detector noise, DAC and ADC resolution</li>
                      <li>Speed and energy per operation</li>
                    </ul>
                  </div>
                </div>
              </details>

              <details>
                <summary>Source code, tests and references</summary>
                <div className="pg-detail-body">
                  <ul className="ps-files">
                    {[
                      ["engine.ts", "Physics model, gradients, Adam, Levenberg–Marquardt"],
                      ["engine.test.mjs", "12 tests: energy conservation, gradients, convergence, optics vs. arithmetic"],
                      ["benchmark.mjs", "Seeded benchmark that produces the results above"],
                      ["Simulator.tsx", "The interactive simulator"],
                    ].map(([file, what]) => (
                      <li key={file}>
                        <a href={`${SOURCE}/${file}`} target="_blank" rel="noreferrer">
                          {file}
                        </a>
                        <span>{what}</span>
                      </li>
                    ))}
                  </ul>
                  <pre className="ps-pre">
                    <code>{`cd apps/web
npm run test:photonics    # 12 tests, Node ≥ 22.18
npm run bench:photonics   # regenerates results.json`}</code>
                  </pre>
                  <ol className="ps-refs">
                    <li>Reck et al., “Experimental realization of any discrete unitary operator,” Phys. Rev. Lett. 73, 58 (1994).</li>
                    <li>Clements et al., “Optimal design for universal multiport interferometers,” Optica 3, 1460 (2016).</li>
                    <li>Shen et al., “Deep learning with coherent nanophotonic circuits,” Nature Photonics 11, 441 (2017).</li>
                    <li>Harris et al., “Efficient, compact and low loss thermo-optic phase shifter in silicon,” Opt. Express 22, 10487 (2014).</li>
                    <li>Kingma &amp; Ba, “Adam: A method for stochastic optimization,” ICLR (2015).</li>
                    <li>Marquardt, “An algorithm for least-squares estimation of nonlinear parameters,” J. SIAM 11, 431 (1963).</li>
                  </ol>
                </div>
              </details>
            </div>

            <p className="pg-contact">
              Work in integrated photonics or optical computing? <Link href="/contact">Contact us →</Link>
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
      <style>{SIMULATOR_CSS + PAGE_CSS}</style>
    </>
  );
}

const PAGE_CSS = `
  /* ── Intro: compact, on the shared graph-paper hero ── */
  .pg-hero { min-height: auto; padding: calc(var(--nav-h) + clamp(3rem, 8vw, 5.5rem)) var(--gutter) clamp(3rem, 6vw, 4.5rem); }
  .pg-hero-content { max-width: 720px; }
  .pg-hero h1 { margin-bottom: 1.2rem; }
  .pg-hero p { margin-bottom: 1.25rem; }
  .pg-hero .ps-disclaimer { margin-bottom: 2rem; font-size: var(--fs-sm); }

  .pg-section-tight { padding-top: clamp(3rem, 6vw, 4.5rem); padding-bottom: clamp(3rem, 6vw, 4.5rem); }
  .pg-h2 { font-size: var(--fs-h3); font-weight: 650; letter-spacing: -0.01em; margin-bottom: 1.25rem; }

  /* ── Three steps ── */
  .pg-steps { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; }
  .pg-steps li {
    padding: 1.4rem 1.4rem 1.5rem; background: var(--surface-card);
    border: 1px solid var(--border-subtle); border-radius: var(--r-lg);
  }
  .pg-steps h3 { font-size: var(--fs-h3); font-weight: 650; margin-bottom: 0.45rem; }
  .pg-steps p { font-size: var(--fs-sm); color: var(--gray-400); line-height: 1.65; }

  /* ── Collapsible details ── */
  .pg-details { display: grid; gap: 0.75rem; }
  .pg-details details {
    background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--r-lg); overflow: hidden;
  }
  .pg-details summary {
    display: flex; align-items: center; justify-content: space-between; gap: 1rem;
    padding: 1.1rem 1.35rem; cursor: pointer; list-style: none;
    font-weight: 600; font-size: 1rem;
  }
  .pg-details summary::-webkit-details-marker { display: none; }
  .pg-details summary::after {
    content: ''; width: 9px; height: 9px; flex-shrink: 0; margin-top: -4px;
    border-right: 2px solid var(--gray-400); border-bottom: 2px solid var(--gray-400);
    transform: rotate(45deg); transition: transform 0.2s var(--ease);
  }
  .pg-details details[open] summary::after { transform: rotate(-135deg); margin-top: 4px; }
  .pg-details summary:hover { background: rgba(255, 255, 255, 0.03); }
  .pg-detail-body { display: grid; gap: 1rem; padding: 0.25rem 1.35rem 1.5rem; }
  .pg-detail-body > p, .pg-eq-row p { font-size: var(--fs-sm); color: var(--gray-400); line-height: 1.65; }
  .pg-detail-body h4 { font-size: 0.95rem; font-weight: 650; margin-bottom: 0.35rem; }
  .pg-eq-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 1rem 1.75rem; align-items: center; }
  .pg-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pg-details .ps-files { background: var(--surface-0); }

  .pg-contact { margin-top: 2.5rem; font-size: var(--fs-sm); color: var(--gray-400); }
  .pg-contact a { color: var(--accent-light); font-weight: 600; text-decoration: none; }
  .pg-contact a:hover { color: var(--white); }

  @media (max-width: 860px) {
    .pg-steps, .pg-eq-row, .pg-two { grid-template-columns: 1fr; }
  }
  @media (max-width: 560px) {
    .pg-details summary { padding: 1rem 1.1rem; }
    .pg-detail-body { padding: 0.25rem 1.1rem 1.25rem; }
  }
`;
