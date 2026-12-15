import type { Metadata } from "next";
import Link from "next/link";
import katex from "katex";
import "katex/dist/katex.min.css";
import SiteNav from "../../components/SiteNav";
import SiteFooter from "../../components/SiteFooter";
import RevealOnScroll from "../../components/RevealOnScroll";
import Simulator from "./Simulator";
import results from "./results.json";
import { OPTIMIZE_DEFAULTS, THERMO_OPTIC, heaterTemperatureRise } from "./engine";
import { ErrorValue } from "./format";
import { CSS } from "./styles";

const DESCRIPTION =
  "A simulated photonic processor that multiplies a vector by a 2×2 matrix using interfering light, with its phase shifters tuned by gradient-based optimization. Interactive, with equations, method and verified results.";

export const metadata: Metadata = {
  title: "AI-Assisted Photonic Computing",
  description: DESCRIPTION,
  alternates: { canonical: "/photonics/simulator" },
  openGraph: {
    type: "website",
    siteName: "Ark Industries",
    title: "AI-Assisted Photonic Computing — Ark Industries",
    description: DESCRIPTION,
    url: "/photonics/simulator",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI-Assisted Photonic Computing — Ark Industries",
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

const EQ = {
  wave: String.raw`E(z,t) = \operatorname{Re}\!\left\{ a\, e^{\,i(\beta z - \omega t)} \right\}, \qquad \beta = \frac{2\pi n_{\mathrm{eff}}}{\lambda}`,
  coupler: String.raw`\frac{d}{dz}\begin{pmatrix} a \\ b \end{pmatrix} = i\kappa \begin{pmatrix} b \\ a \end{pmatrix} \;\Longrightarrow\; \begin{pmatrix} a' \\ b' \end{pmatrix} = \begin{pmatrix} \cos\kappa L & i\sin\kappa L \\ i\sin\kappa L & \cos\kappa L \end{pmatrix} \begin{pmatrix} a \\ b \end{pmatrix}`,
  heater: String.raw`\Delta\phi = \frac{2\pi}{\lambda}\,\frac{dn}{dT}\,\Delta T\,L \qquad\Longrightarrow\qquad \Delta T_{\pi} = \frac{\lambda}{2L\,(dn/dT)}`,
  mzi: String.raw`T_{\mathrm{MZI}}(\theta,\phi) = B\,P(\theta)\,B\,P(\phi) = i\,e^{i\theta/2} \begin{pmatrix} \sin\frac{\theta}{2} & \cos\frac{\theta}{2} \\[2pt] \cos\frac{\theta}{2} & -\sin\frac{\theta}{2} \end{pmatrix} \begin{pmatrix} e^{i\phi} & 0 \\ 0 & 1 \end{pmatrix}`,
  interference: String.raw`I_{\mathrm{out}} = I_1 + I_2 + 2\sqrt{I_1 I_2}\,\cos\Delta\varphi`,
  svd: String.raw`T = U\,\Sigma\,V^{\dagger}, \qquad M_{\mathrm{chip}}(\Phi) = D(\alpha_1,\alpha_2)\; T_{\mathrm{MZI}}(\theta_2,\phi_2)\; A(\theta_3,\theta_4)\; T_{\mathrm{MZI}}(\theta_1,\phi_1)`,
  attenuator: String.raw`A = \begin{pmatrix} a_3 & 0 \\ 0 & a_4 \end{pmatrix}, \qquad |a_k| = \left|\sin\tfrac{\theta_k}{2}\right| \le 1`,
  output: String.raw`\hat{y} = s\,M_{\mathrm{chip}}\,x, \qquad s = \sigma_{\max}(T), \qquad \hat{y}_i = s\,\big(M_{i1}x_1 + M_{i2}x_2\big)`,
  loss: String.raw`\mathcal{L}(\Phi) = \frac{\lVert M_{\mathrm{chip}}(\Phi) - T/s \rVert_F^2}{\lVert T/s \rVert_F^2}, \qquad \varepsilon = \sqrt{\mathcal{L}} = \frac{\lVert s\,M_{\mathrm{chip}} - T \rVert_F}{\lVert T \rVert_F}`,
  gradient: String.raw`\frac{\partial T_{\mathrm{chip}}}{\partial \phi} = \big(S_K \cdots S_{j+1}\big)\; i\,E_{ww}\; \big(S_j \cdots S_1\big)`,
  adam: String.raw`\begin{aligned} m_t &= \beta_1 m_{t-1} + (1-\beta_1)\,g_t, \qquad v_t = \beta_2 v_{t-1} + (1-\beta_2)\,g_t^2 \\ \Phi_t &= \Phi_{t-1} - \eta_t\,\frac{\hat m_t}{\sqrt{\hat v_t} + \epsilon}, \qquad g_t = \nabla \mathcal{L}(\Phi_{t-1}) \end{aligned}`,
  lm: String.raw`\big(J^{\top}J + \lambda\,\operatorname{diag}(J^{\top}J)\big)\,\delta = -J^{\top}r, \qquad \Phi \leftarrow \Phi + \delta`,
  outputError: String.raw`\varepsilon_y = \frac{\lVert \hat{y} - Tx \rVert}{\lVert Tx \rVert}`,
};

const MODEL = [
  {
    title: "Light in a waveguide",
    body: (
      <>
        A silicon waveguide guides one optical mode at λ = 1550 nm. Its state is a complex amplitude <Tex>a</Tex>: |a|² is
        the power and arg a the phase. All paths on the chip have the same length, so the propagation phase βL is common to
        every waveguide and cancels out of every interference.
      </>
    ),
    eq: EQ.wave,
  },
  {
    title: "Directional coupler",
    body: (
      <>
        Where two waveguides run close together, their evanescent fields overlap and power transfers between them. Coupled-mode
        theory gives the transfer matrix; the cross-power ratio is <Tex>{String.raw`r = \sin^2\kappa L`}</Tex>, so κL = π/4
        makes the 50:50 beam splitter <Tex>{String.raw`B = \tfrac{1}{\sqrt2}\begin{pmatrix}1 & i\\ i & 1\end{pmatrix}`}</Tex>.
        The matrix is unitary for any κL: couplers move power, they never create or destroy it.
      </>
    ),
    eq: EQ.coupler,
  },
  {
    title: "Thermo-optic phase shifter",
    body: (
      <>
        A heater above the waveguide warms the silicon, and silicon&apos;s refractive index rises with temperature
        (dn/dT = {THERMO_OPTIC.dndT.toExponential(2).replace("e-4", " × 10⁻⁴")} K⁻¹ near 300 K). This semiconductor property is how
        the chip is programmed. For a {THERMO_OPTIC.heaterLength * 1e6} µm heater, a π phase shift needs ΔT ≈{" "}
        {heaterTemperatureRise(Math.PI).toFixed(1)} K. The simulator shows ΔT for every heater.
      </>
    ),
    eq: EQ.heater,
  },
  {
    title: "Mach–Zehnder interferometer",
    body: (
      <>
        Coupler, a phase θ on one arm, coupler. With an external phase φ in front (<Tex>{String.raw`P(\theta)=\operatorname{diag}(e^{i\theta},1)`}</Tex>),
        one MZI can apply any 2×2 unitary up to output phases. θ sets how the light divides between the outputs; φ sets the
        relative phase of the inputs.
      </>
    ),
    eq: EQ.mzi,
  },
  {
    title: "Interference",
    body: (
      <>
        At the second coupler the two arms recombine. Their fields add, not their powers, so the output depends on their phase
        difference Δφ: in phase they interfere constructively, π apart destructively. The simulator&apos;s interference plot
        sweeps θ and shows these fringes for whichever interferometer you pick.
      </>
    ),
    eq: EQ.interference,
  },
];

const SVD = [
  {
    title: "Any matrix from interferometers",
    body: (
      <>
        Every matrix factors as T = UΣV† (singular value decomposition), with U and V unitary and Σ diagonal. MZI 1 realizes V†,
        two attenuators realize Σ, and MZI 2 with two output phase shifters realizes U. Eight heaters, eight real degrees of
        freedom: enough for any complex 2×2 matrix whose singular values are at most 1.
      </>
    ),
    eq: EQ.svd,
  },
  {
    title: "Attenuators",
    body: (
      <>
        Each attenuator is an MZI with one output sent to an absorbing drop port. Its amplitude transmission |sin(θ/2)| sets one
        singular value. A passive chip cannot amplify, so it implements T/s with s = σ<sub>max</sub>(T), and the receiver
        multiplies by s electronically.
      </>
    ),
    eq: EQ.attenuator,
  },
  {
    title: "Superposition and readout",
    body: (
      <>
        Optics is linear, so each output field is a superposition of light from both inputs. Coherent (phase-sensitive) detection
        reads each output field, signs included; ×s gives the result, which is compared with T·x computed in double precision.
      </>
    ),
    eq: EQ.output,
  },
];

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default function PhotonicSimulatorPage() {
  const r = results;
  const productCount = r.products.targets * r.products.inputsPerTarget;
  return (
    <>
      <SiteNav />
      <RevealOnScroll />

      <main className="ps-page">
        {/* ── Header ── */}
        <header className="ps-hero">
          <div className="container ps-hero-inner">
            <Link href="/photonics" className="ps-back">
              ← Photonic Chips
            </Link>
            <div className="section-label">Project · Photonic computing</div>
            <h1>AI-Assisted Photonic Computing</h1>
            <p className="ps-lead">
              I explored photonic computing by designing and simulating a processor that uses light instead of electrical signals
              to multiply a vector by a matrix, the operation at the heart of artificial intelligence. Computational optimization
              configures its optical components, using models of electromagnetism, wave interference, and the semiconductor
              physics of silicon.
            </p>
            <ul className="ps-facts" aria-label="Project facts">
              <li>2×2 Mach–Zehnder processor</li>
              <li>Transfer-matrix model at 1550 nm</li>
              <li>Adam + Levenberg–Marquardt</li>
              <li>{r.ideal.converged}/{r.ideal.targets} targets to 10⁻¹²</li>
            </ul>
            <p className="ps-disclaimer">
              <strong>Simulation only.</strong> Everything on this page is computed. No chip was fabricated or measured.
            </p>
            <div className="hero-buttons ps-hero-buttons">
              <a href="#simulator" className="btn-primary">
                Run the simulator
              </a>
              <a href="#method" className="btn-secondary">
                Read the method
              </a>
            </div>
          </div>
        </header>

        {/* ── Simulator ── */}
        <section id="simulator" className="ps-section" aria-labelledby="sim-title">
          <div className="container ps-wide">
            <header className="ps-head">
              <div className="section-label">Interactive</div>
              <h2 id="sim-title" className="section-title">
                A 2×2 photonic matrix multiplier.
              </h2>
              <p className="section-sub">
                Change the input, the target matrix or any heater and the whole chip is recomputed. Press Optimize to let the
                optimizer tune all eight heaters toward the target.
              </p>
            </header>
            <Simulator />
          </div>
        </section>

        {/* ── Method: physics ── */}
        <section id="method" className="ps-section" aria-labelledby="method-title">
          <div className="container">
            <header className="ps-head fade-up">
              <div className="section-label">Method · Physics</div>
              <h2 id="method-title" className="section-title">
                From guided light to a transfer matrix.
              </h2>
              <p className="section-sub">
                The chip is modeled as linear optics at one wavelength. Each component is a small complex matrix acting on the
                waveguides it touches; the whole chip is their product, a 4×4 matrix including the two drop ports.
              </p>
            </header>
            <ol className="ps-steps">
              {MODEL.map((m, i) => (
                <li key={m.title} className="ps-step fade-up">
                  <div className="ps-step-text">
                    <span className="ps-num">0{i + 1}</span>
                    <h3>{m.title}</h3>
                    <p>{m.body}</p>
                  </div>
                  <Tex block>{m.eq}</Tex>
                </li>
              ))}
            </ol>

            <header className="ps-head ps-head--inner fade-up">
              <div className="section-label">Method · Architecture</div>
              <h2 className="section-title">Matrix multiplication with light.</h2>
            </header>
            <ol className="ps-steps" start={MODEL.length + 1}>
              {SVD.map((m, i) => (
                <li key={m.title} className="ps-step fade-up">
                  <div className="ps-step-text">
                    <span className="ps-num">0{MODEL.length + i + 1}</span>
                    <h3>{m.title}</h3>
                    <p>{m.body}</p>
                  </div>
                  <Tex block>{m.eq}</Tex>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Method: optimization ── */}
        <section id="optimization" className="ps-section" aria-labelledby="opt-title">
          <div className="container">
            <header className="ps-head fade-up">
              <div className="section-label">Method · Optimization</div>
              <h2 id="opt-title" className="section-title">
                Training the phases like a neural network.
              </h2>
              <p className="section-sub">
                Instead of solving for the heater settings by hand, the circuit is treated as a differentiable model and its eight
                phases Φ are trained to minimize the error, the same way a neural network layer is trained.
              </p>
            </header>
            <div className="ps-opt-grid">
              <article className="ps-card fade-up">
                <h3>Loss</h3>
                <p>The normalized squared distance between what the chip does and what it should do. Its square root, ε, is the relative matrix error reported everywhere on this page.</p>
                <Tex block>{EQ.loss}</Tex>
              </article>
              <article className="ps-card fade-up">
                <h3>Exact gradients</h3>
                <p>
                  The chip is a product of stage matrices S<sub>K</sub>⋯S<sub>1</sub>, and each heater appears once, as e
                  <sup>iφ</sup> on one waveguide w in stage j. Its derivative is an outer product of a suffix and a prefix
                  product, so one forward and one backward sweep give all eight derivatives exactly (reverse-mode
                  differentiation, written out by hand). Tests check them against finite differences.
                </p>
                <Tex block>{EQ.gradient}</Tex>
              </article>
              <article className="ps-card fade-up">
                <h3>Stage 1 · Adam</h3>
                <p>
                  Adam, the optimizer widely used to train neural networks, descends from arbitrary starting phases (step size{" "}
                  {OPTIMIZE_DEFAULTS.lr} rad, halving every {OPTIMIZE_DEFAULTS.halfLife} iterations; β₁ = {OPTIMIZE_DEFAULTS.beta1}, β₂ ={" "}
                  {OPTIMIZE_DEFAULTS.beta2}). Adam normalizes each step by the gradient&apos;s running size, so near the answer
                  its steps stay about as large as η and the error levels off: run alone for {r.adamOnly.iterations.toLocaleString("en-US")}{" "}
                  iterations, it reached a median error of <ErrorValue value={r.adamOnly.medianError} /> on {r.adamOnly.targets} targets.
                </p>
                <Tex block>{EQ.adam}</Tex>
              </article>
              <article className="ps-card fade-up">
                <h3>Stage 2 · Levenberg–Marquardt</h3>
                <p>
                  Below {OPTIMIZE_DEFAULTS.polishBelow * 100}% error, or once Adam stops improving, a damped Gauss–Newton
                  method takes over with the same exact Jacobian. As the damping λ shrinks near the solution it becomes plain
                  Gauss–Newton and closes the last orders of magnitude in about {r.ideal.medianPolishIterations} steps (median). If it settles above{" "}
                  {OPTIMIZE_DEFAULTS.restartAbove * 100}% error (a poor local minimum), the optimizer restarts from random phases, up
                  to {OPTIMIZE_DEFAULTS.maxRestarts} times.
                </p>
                <Tex block>{EQ.lm}</Tex>
              </article>
            </div>
          </div>
        </section>

        {/* ── Results ── */}
        <section id="results" className="ps-section" aria-labelledby="results-title">
          <div className="container">
            <header className="ps-head fade-up">
              <div className="section-label">Results</div>
              <h2 id="results-title" className="section-title">
                Verified, not assumed.
              </h2>
              <p className="section-sub">
                Every number below comes from the benchmark script in the repository (seed {r.seed}, Node {r.node}, run{" "}
                {fmtDate(r.generatedAt)}), and the same claims are enforced by an automated test suite.
              </p>
            </header>

            <div className="ps-stats fade-up">
              <div className="ps-stat">
                <span className="ps-stat-value">
                  {r.ideal.converged}/{r.ideal.targets}
                </span>
                <span className="ps-stat-label">
                  random target matrices reproduced on an ideal chip to a relative error below 10⁻¹² (worst{" "}
                  <ErrorValue value={r.ideal.maxError} />), with {r.ideal.restarts} restarts
                </span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">{r.ideal.medianIterations}</span>
                <span className="ps-stat-label">
                  median iterations from random phases ({r.ideal.medianAdamIterations} Adam + {r.ideal.medianPolishIterations}{" "}
                  polish; 95th percentile {r.ideal.p95Iterations}), about {r.ideal.msPerTarget.toFixed(1)} ms per matrix
                </span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">
                  <ErrorValue value={r.products.maxRelativeError} />
                </span>
                <span className="ps-stat-label">
                  worst relative error ε<sub>y</sub> of the optical output against direct multiplication, over{" "}
                  {productCount.toLocaleString("en-US")} matrix–vector products (median <ErrorValue value={r.products.medianRelativeError} />)
                </span>
              </div>
              <div className="ps-stat">
                <span className="ps-stat-value">
                  <ErrorValue value={r.unitarity.maxDeviation} />
                </span>
                <span className="ps-stat-label">
                  worst deviation from energy conservation (‖TT† − I‖) across {r.unitarity.samples.toLocaleString("en-US")} random
                  chips, including imperfect couplers
                </span>
              </div>
            </div>

            <div className="ps-results-grid">
              <article className="ps-card fade-up">
                <h3>Accuracy of the optical output</h3>
                <Tex block>{EQ.outputError}</Tex>
                <p>
                  For each of {r.products.targets} solved matrices, {r.products.inputsPerTarget} random inputs x were sent through
                  the simulated chip and compared with T·x computed in ordinary double-precision arithmetic. The largest error,
                  scaled by ‖T‖‖x‖, was <ErrorValue value={r.products.maxErrorScaled} />. The analytic gradients agreed with central
                  finite differences to <ErrorValue value={r.gradientCheck.maxRelativeDifference} /> (relative) over{" "}
                  {r.gradientCheck.samples} random points, a gap set by the finite-difference step, not by the gradients.
                </p>
              </article>
              <article className="ps-card fade-up">
                <h3>Imperfect couplers and calibration</h3>
                <p>
                  Real couplers miss 50:50. Each row uses a fixed error pattern scaled to ±δ, on the same {r.calibration.targets}{" "}
                  targets: phases tuned for the ideal chip versus phases re-optimized for the actual chip (median relative matrix
                  error).
                </p>
                <div className="ps-table-wrap">
                  <table className="ps-table ps-table--results">
                    <thead>
                      <tr>
                        <th scope="col">Coupler error ±δ</th>
                        <th scope="col">Ideal-chip phases</th>
                        <th scope="col">Re-optimized</th>
                        <th scope="col">Improvement</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.calibration.rows.map((row) => (
                        <tr key={row.maxCouplerError}>
                          <th scope="row">{(row.maxCouplerError * 100).toFixed(0)}%</th>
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
                  Calibration recovers most of the accuracy, but not all: with unbalanced couplers an interferometer can no longer
                  switch light fully, so some matrices fall outside what the chip can reach. That residual is a physical limit of
                  the imperfect chip, not of the optimizer.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ── Simulation vs hardware ── */}
        <section id="limits" className="ps-section" aria-labelledby="limits-title">
          <div className="container">
            <header className="ps-head fade-up">
              <div className="section-label">Scope</div>
              <h2 id="limits-title" className="section-title">
                Simulation is not hardware.
              </h2>
              <p className="section-sub">
                The errors above, near 10⁻¹², describe a double-precision computer model. A physical photonic processor would be
                far less precise, for reasons this model leaves out.
              </p>
            </header>
            <div className="ps-scope fade-up">
              <article className="ps-card">
                <h3>Modeled here</h3>
                <ul className="ps-list ps-list--yes">
                  <li>Single-mode waveguides at one wavelength (1550 nm), linear and steady-state</li>
                  <li>Lossless directional couplers from coupled-mode theory, with optional fixed splitting-ratio errors</li>
                  <li>Thermo-optic phase shifters as exact phase factors; ΔT from silicon&apos;s dn/dT</li>
                  <li>Attenuators that send unwanted light to absorbing drop ports</li>
                  <li>Coherent detection of the output field, scaled by the electronic gain s</li>
                  <li>Exact gradients, Adam and Levenberg–Marquardt, in double precision</li>
                </ul>
              </article>
              <article className="ps-card">
                <h3>Not modeled</h3>
                <ul className="ps-list ps-list--no">
                  <li>Propagation and insertion loss, back-reflections</li>
                  <li>Thermal crosstalk between heaters, heater drift, and finite heater response time</li>
                  <li>Wavelength dependence of the couplers, and fabrication errors other than splitting ratio</li>
                  <li>Laser phase and intensity noise, detector shot and thermal noise</li>
                  <li>Resolution of the DACs driving the heaters and the ADCs reading the detectors</li>
                  <li>The modulators that encode x, and energy or speed per operation</li>
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* ── Source code ── */}
        <section id="code" className="ps-section" aria-labelledby="code-title">
          <div className="container">
            <header className="ps-head fade-up">
              <div className="section-label">Source code</div>
              <h2 id="code-title" className="section-title">
                Open, documented, tested.
              </h2>
              <p className="section-sub">
                The physics and optimization live in one dependency-free TypeScript file, so the browser and the test suite run
                exactly the same code.
              </p>
            </header>
            <div className="ps-code fade-up">
              <ul className="ps-files">
                {[
                  ["engine.ts", "Physics model, exact gradients, Adam, Levenberg–Marquardt, interference sweeps"],
                  ["engine.test.mjs", "12 tests: energy conservation, MZI closed form, gradient check, convergence, optics vs. arithmetic, calibration"],
                  ["benchmark.mjs", "Seeded benchmark that writes results.json, the numbers shown above"],
                  ["Simulator.tsx", "Interactive controls, optimization loop, results"],
                  ["ChipCanvas.tsx", "Chip drawing: light computed point by point from the model"],
                  ["Charts.tsx", "Convergence, interference and phasor plots"],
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
            </div>
          </div>
        </section>

        {/* ── References ── */}
        <section className="ps-section ps-section--refs" aria-labelledby="refs-title">
          <div className="container">
            <h2 id="refs-title" className="ps-refs-title">
              References
            </h2>
            <ol className="ps-refs">
              <li>
                M. Reck, A. Zeilinger, H. J. Bernstein, P. Bertani, “Experimental realization of any discrete unitary operator,”{" "}
                <em>Physical Review Letters</em> 73, 58 (1994).
              </li>
              <li>
                W. R. Clements et al., “Optimal design for universal multiport interferometers,” <em>Optica</em> 3, 1460 (2016).
              </li>
              <li>
                Y. Shen et al., “Deep learning with coherent nanophotonic circuits,” <em>Nature Photonics</em> 11, 441 (2017).
              </li>
              <li>
                N. C. Harris et al., “Efficient, compact and low loss thermo-optic phase shifter in silicon,” <em>Optics Express</em> 22,
                10487 (2014). Source of dn/dT = 1.86 × 10⁻⁴ K⁻¹.
              </li>
              <li>D. P. Kingma, J. Ba, “Adam: A method for stochastic optimization,” ICLR (2015), arXiv:1412.6980.</li>
              <li>
                D. W. Marquardt, “An algorithm for least-squares estimation of nonlinear parameters,” <em>Journal of the SIAM</em> 11,
                431 (1963).
              </li>
            </ol>
          </div>
        </section>
      </main>

      <SiteFooter />
      <style>{CSS}</style>
    </>
  );
}
