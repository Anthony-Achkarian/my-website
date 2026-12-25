/* Styles for the AI-Assisted Photonic Computing page and its simulator.
   Built on the site's tokens in globals.css (dark blue panels, cyan light,
   amber heaters, violet compute), like the Photonic Chips page. */

export const CSS = `
  /* Light, heaters and chart lines need a dark background to show, so everything
     that draws them sits on a dark panel with its own set of colors. */
  .ps-chip-card, .ps-panel, .ps-status, .ps-eq, .ps-pre {
    --surface-0: #1f2b41; --surface-card: var(--slate);
    --gray-300: #d5ddeb; --gray-400: #b9c5da; --gray-500: #a9b7d0;
    --accent-light: #a9c8ff; --accent-cyan: #22d3ee; --accent-violet: #b9a5fd;
    --border-subtle: rgba(255, 255, 255, 0.1); --border: rgba(255, 255, 255, 0.16);
  }

  /* ── Header ── */
  .ps-hero { padding: calc(var(--nav-h) + clamp(2.25rem, 6vw, 4.5rem)) var(--gutter) clamp(2.5rem, 5vw, 3.75rem); }
  .ps-hero-inner { max-width: var(--container); }
  .ps-back {
    display: inline-block; margin-bottom: 1.6rem;
    font-size: var(--fs-sm); color: var(--gray-400); transition: color 0.2s;
  }
  .ps-back:hover { color: var(--white); }
  .ps-hero h1 {
    font-size: clamp(2.3rem, 5.4vw, 4.1rem); font-weight: 650;
    letter-spacing: -0.032em; line-height: 1.04; margin-bottom: 1.3rem; max-width: 16ch;
  }
  .ps-lead { font-size: var(--fs-lead); color: var(--gray-300); line-height: 1.65; max-width: 64ch; margin-bottom: 1.6rem; }
  .ps-facts { list-style: none; display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1.3rem; }
  .ps-facts li {
    padding: 0.36rem 0.8rem; border-radius: var(--r-pill);
    font-size: var(--fs-xs); font-weight: 600; letter-spacing: 0.04em;
    color: var(--white); background: var(--tint); border: 1px solid var(--border);
  }
  .ps-disclaimer { font-size: var(--fs-sm); color: var(--gray-400); margin-bottom: 1.9rem; }
  .ps-disclaimer strong { color: var(--white); font-weight: 700; }
  .ps-hero-buttons { justify-content: flex-start; }

  /* ── Sections ── */
  .ps-section { border-top: 1px solid var(--border-subtle); }
  .ps-wide { max-width: 1280px; }
  .ps-head { max-width: 720px; margin-bottom: clamp(2rem, 4vw, 2.75rem); }
  .ps-head--inner { margin-top: clamp(3rem, 6vw, 4.5rem); }

  /* ── Simulator: toolbar ── */
  /* minmax(0, 1fr): the wide chip drawing scrolls inside its card instead of widening the page */
  .ps-sim { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
  .ps-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem; }
  .ps-status {
    display: flex; align-items: center; flex-wrap: wrap; gap: 0.3rem 0.65rem;
    padding: 0.55rem 1rem; border-radius: var(--r-pill);
    background: var(--surface-card); border: 1px solid var(--border-subtle); font-size: var(--fs-sm);
  }
  .ps-status-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--gray-500); flex-shrink: 0; }
  .ps-status[data-tone="good"] .ps-status-dot { background: #4ade80; box-shadow: 0 0 10px rgba(74, 222, 128, 0.65); }
  .ps-status[data-tone="close"] .ps-status-dot { background: #fbbf24; }
  .ps-status[data-tone="off"] .ps-status-dot { background: #f87171; }
  .ps-status[data-tone="busy"] .ps-status-dot { background: var(--accent-cyan); animation: psPulse 1.1s ease-in-out infinite; }
  @keyframes psPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(34, 211, 238, 0.6); } 50% { box-shadow: 0 0 0 6px rgba(34, 211, 238, 0); } }
  .ps-status-text { font-weight: 600; }
  .ps-status-meta { color: var(--gray-400); font-variant-numeric: tabular-nums; }
  .ps-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; }
  .ps-link-btn {
    background: none; border: none; cursor: pointer; padding: 0.5rem 0.6rem;
    font: inherit; font-size: var(--fs-sm); color: var(--gray-400); transition: color 0.2s;
  }
  .ps-link-btn:hover { color: var(--white); text-decoration: underline; }

  /* ── Simulator: chip ── */
  .ps-chip-card {
    padding: clamp(0.75rem, 2vw, 1.25rem);
    background: var(--surface-0); border: 1px solid var(--border); border-radius: var(--r-xl);
  }
  .ps-chip-scroll { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; }
  .ps-chip-inner { min-width: 860px; }
  .ps-chip-canvas { display: block; width: 100%; }
  .ps-legend {
    display: flex; flex-wrap: wrap; gap: 0.5rem 1.4rem; margin-top: 0.8rem;
    font-size: var(--fs-xs); color: var(--gray-400);
  }
  .ps-legend span { display: inline-flex; align-items: center; gap: 0.45rem; }
  .ps-key { display: inline-block; width: 18px; height: 4px; border-radius: 2px; }
  .ps-key--light { background: #a5f3fc; box-shadow: 0 0 8px rgba(34, 211, 238, 0.85); }
  .ps-key--heater { background: #f59e0b; height: 6px; }
  .ps-key--guide { background: rgba(148, 163, 184, 0.5); }
  .ps-hint { color: var(--gray-500); }

  /* ── Simulator: panels ── */
  .ps-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; align-items: start; }
  .ps-grid--plots { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.15fr) minmax(0, 0.9fr); }
  .ps-panel {
    min-width: 0; padding: 1.35rem 1.3rem 1.4rem;
    background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--r-lg);
  }
  .ps-panel h3 { font-size: 1.02rem; font-weight: 650; letter-spacing: -0.01em; margin-bottom: 0.35rem; }
  .ps-h3-gap { margin-top: 1.6rem; }
  .ps-note { font-size: 0.82rem; color: var(--gray-400); line-height: 1.55; margin-bottom: 0.85rem; }
  .ps-mono { font-variant-numeric: tabular-nums; }
  .ps-muted { color: var(--gray-500); }
  .ps-cyan { color: var(--accent-cyan); font-weight: 600; }
  .ps-violet { color: var(--accent-violet); font-weight: 600; }

  .ps-range {
    display: grid; grid-template-columns: 2.3rem minmax(0, 1fr) auto; align-items: center; gap: 0.75rem;
    padding: 0.3rem 0.45rem; border-radius: var(--r-sm);
  }
  .ps-range-label { font-weight: 600; font-size: 0.95rem; color: var(--gray-300); }
  .ps-range input[type="range"] { width: 100%; min-width: 0; accent-color: var(--accent-cyan); }
  .ps-range output { min-width: 3.2rem; text-align: right; font-size: 0.82rem; font-variant-numeric: tabular-nums; color: var(--gray-300); }
  .ps-heater .ps-range-label { color: #fbbf24; }
  .ps-heater input[type="range"] { accent-color: #f59e0b; }
  .ps-heater output { min-width: 6.4rem; }
  .ps-heater.is-active { background: rgba(245, 158, 11, 0.1); box-shadow: inset 0 0 0 1px rgba(245, 158, 11, 0.35); }
  .ps-heater-group + .ps-heater-group { margin-top: 0.9rem; }
  .ps-heater-head {
    display: flex; justify-content: space-between; gap: 0.5rem; margin: 0 0.45rem 0.2rem;
    font-size: var(--fs-xs); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent-violet);
  }
  .ps-heater-head .ps-muted { text-transform: none; letter-spacing: 0; font-weight: 500; }

  .ps-matrix-input {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; max-width: 270px;
    padding: 0.5rem 0.7rem; margin-bottom: 0.8rem;
    border-left: 2px solid var(--gray-500); border-right: 2px solid var(--gray-500); border-radius: 6px;
  }
  .ps-matrix-input input {
    width: 100%; min-width: 0; padding: 0.45rem 0.55rem;
    background: var(--surface-0); border: 1px solid var(--border); border-radius: var(--r-sm);
    color: var(--white); font: inherit; font-size: 0.9rem; font-variant-numeric: tabular-nums;
  }
  .ps-matrix-input input:focus-visible { border-color: var(--accent-light); }
  .ps-presets, .ps-seg { display: flex; flex-wrap: wrap; gap: 0.4rem; }
  .ps-presets { margin-bottom: 0.8rem; }
  .ps-seg { margin: 0.45rem 0 0.6rem; }
  .ps-presets button, .ps-seg button {
    padding: 0.32rem 0.7rem; border-radius: var(--r-pill); cursor: pointer;
    border: 1px solid var(--border); background: rgba(255, 255, 255, 0.03);
    color: var(--gray-300); font: inherit; font-size: 0.78rem;
    transition: border-color 0.2s, color 0.2s, background 0.2s;
  }
  .ps-presets button:hover, .ps-seg button:hover { border-color: var(--border-accent); color: var(--white); }
  .ps-seg button[aria-pressed="true"] { background: rgba(167, 139, 250, 0.16); border-color: rgba(167, 139, 250, 0.55); color: var(--white); }

  .ps-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; font-variant-numeric: tabular-nums; }
  .ps-panel .ps-table { margin-bottom: 1rem; }
  .ps-table th, .ps-table td { padding: 0.45rem 0.4rem; text-align: right; border-bottom: 1px solid var(--border-subtle); }
  .ps-table thead th { font-size: 0.68rem; font-weight: 600; letter-spacing: 0.05em; text-transform: uppercase; color: var(--gray-500); }
  .ps-table th:first-child { text-align: left; }
  .ps-metrics { display: grid; gap: 0.45rem; margin-bottom: 1.1rem; }
  .ps-metrics div { display: flex; justify-content: space-between; gap: 1rem; font-size: 0.84rem; }
  .ps-metrics dt { color: var(--gray-400); }
  .ps-metrics dd { text-align: right; font-variant-numeric: tabular-nums; }
  .ps-matrices { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
  .ps-matrix-title {
    margin-bottom: 0.4rem; font-size: 0.68rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--gray-500);
  }
  .ps-matrix {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.25rem 0.6rem; padding: 0.45rem 0.65rem;
    border-left: 2px solid var(--gray-500); border-right: 2px solid var(--gray-500); border-radius: 6px;
    font-size: 0.85rem; font-variant-numeric: tabular-nums; text-align: right;
  }
  .ps-matrix small { display: block; font-size: 0.7rem; }

  .ps-chart { display: block; width: 100%; height: auto; font-family: inherit; }
  .ps-phasors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
  .ps-phasor { margin: 0; min-width: 0; }
  .ps-phasor svg {
    display: block; width: 100%; height: auto;
    background: var(--surface-0); border: 1px solid var(--border-subtle); border-radius: var(--r-md);
  }
  .ps-phasor figcaption { margin-top: 0.45rem; font-size: 0.8rem; color: var(--gray-300); font-variant-numeric: tabular-nums; }

  /* ── Method ── */
  .ps-steps { list-style: none; display: grid; gap: 1rem; }
  .ps-step {
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 1.5rem 2rem; align-items: center;
    padding: 1.6rem 1.7rem; background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--r-lg);
  }
  .ps-step h3, .ps-card h3 { font-size: var(--fs-h3); font-weight: 650; letter-spacing: -0.01em; margin-bottom: 0.55rem; }
  .ps-step p, .ps-card p { font-size: var(--fs-sm); color: var(--gray-400); line-height: 1.7; }
  .ps-num {
    display: block; margin-bottom: 0.6rem;
    font-size: var(--fs-xs); font-weight: 700; letter-spacing: 0.12em; font-variant-numeric: tabular-nums; color: var(--accent-light);
  }
  .ps-eq {
    min-width: 0; overflow-x: auto; overflow-y: hidden; padding: 1rem 1.1rem;
    background: var(--surface-0); border: 1px solid var(--border-subtle); border-radius: var(--r-md); color: var(--white);
  }
  .ps-eq .katex-display { margin: 0; }
  .ps-eq .katex { font-size: 1.06em; }
  .ps-tex .katex { font-size: 1em; }

  .ps-opt-grid, .ps-results-grid, .ps-scope { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.25rem; }
  .ps-results-grid { align-items: start; }
  .ps-card {
    display: flex; flex-direction: column; gap: 0.9rem; min-width: 0;
    padding: 1.6rem 1.6rem 1.7rem; background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--r-lg);
  }
  .ps-card h3 { margin-bottom: 0; }
  .ps-opt-grid .ps-card .ps-eq { margin-top: auto; }

  /* ── Results ── */
  .ps-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1.25rem; margin-bottom: 1.25rem; }
  .ps-stat {
    padding: 1.4rem 1.3rem; background: var(--surface-card);
    border: 1px solid var(--border-subtle); border-top: 2px solid var(--accent-cyan); border-radius: var(--r-lg);
  }
  .ps-stat-value {
    display: block; margin-bottom: 0.5rem;
    font-size: clamp(1.6rem, 2.6vw, 2.1rem); font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums;
  }
  .ps-stat-value sup { font-size: 0.55em; }
  .ps-stat-label { display: block; font-size: 0.83rem; color: var(--gray-400); line-height: 1.55; }
  .ps-table-wrap { overflow-x: auto; }
  .ps-table--results th, .ps-table--results td { padding: 0.6rem 0.5rem; }

  /* ── Scope ── */
  .ps-list { list-style: none; display: grid; gap: 0.6rem; }
  .ps-list li { position: relative; padding-left: 1.6rem; font-size: var(--fs-sm); color: var(--gray-300); line-height: 1.55; }
  .ps-list li::before { position: absolute; left: 0; top: 0; font-weight: 700; }
  .ps-list--yes li::before { content: "✓"; color: var(--good); }
  .ps-list--no li::before { content: "×"; color: var(--bad); font-size: 1.1em; line-height: 1.35; }

  /* ── Source code ── */
  .ps-code { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  .ps-files {
    list-style: none; overflow: hidden;
    background: var(--surface-card); border: 1px solid var(--border-subtle); border-radius: var(--r-lg);
  }
  .ps-files li {
    display: grid; grid-template-columns: 9.5rem minmax(0, 1fr); gap: 1rem;
    padding: 0.85rem 1.2rem; border-bottom: 1px solid var(--border-subtle); font-size: var(--fs-sm);
  }
  .ps-files li:last-child { border-bottom: none; }
  .ps-files a { color: var(--accent-light); font-weight: 600; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; }
  .ps-files a:hover { color: var(--white); }
  .ps-files span { color: var(--gray-400); }
  .ps-pre {
    margin: 0; padding: 1.2rem 1.3rem; overflow-x: auto;
    background: var(--surface-0); border: 1px solid var(--border); border-radius: var(--r-lg);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.84rem; line-height: 1.7; color: var(--gray-300);
  }

  /* ── References ── */
  .ps-refs-title {
    margin-bottom: 1rem; font-size: var(--fs-xs); font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: var(--accent-light);
  }
  .ps-refs { display: grid; gap: 0.5rem; max-width: 860px; padding-left: 1.2rem; font-size: 0.85rem; color: var(--gray-400); line-height: 1.6; }

  /* ── Responsive ── */
  @media (max-width: 1100px) {
    .ps-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ps-results { grid-column: 1 / -1; }
    .ps-grid--plots { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ps-grid--plots > :last-child { grid-column: 1 / -1; }
    .ps-grid--plots > :last-child .ps-phasors { max-width: 520px; }
    .ps-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-width: 860px) {
    .ps-step { grid-template-columns: 1fr; }
    .ps-opt-grid, .ps-results-grid, .ps-scope, .ps-code { grid-template-columns: 1fr; }
  }
  @media (max-width: 720px) {
    .ps-grid, .ps-grid--plots { grid-template-columns: 1fr; }
    .ps-stats { grid-template-columns: 1fr; }
    .ps-files li { grid-template-columns: 1fr; gap: 0.2rem; }
    .ps-toolbar { flex-direction: column; align-items: stretch; }
    .ps-actions .btn-primary, .ps-actions .btn-secondary { flex: 1 1 auto; justify-content: center; }
    .ps-panel { padding: 1.15rem 1rem 1.2rem; }
    .ps-presets, .ps-seg { gap: 0.5rem; }
    .ps-presets button, .ps-seg button { min-height: 38px; padding: 0 0.95rem; font-size: 0.82rem; }
    .ps-link-btn { min-height: 44px; }
    .ps-range input[type="range"] { height: 34px; }
    /* The charts shrink to the screen, so their labels are drawn larger */
    .ps-chart { overflow: visible; margin-bottom: 0.75rem; }
    .ps-chart text { font-size: 17px; }
    .ps-chart tspan { font-size: 12px; }
    .ps-chart .ps-axis-title { transform: translateY(10px); }
    .ps-step { padding: 1.3rem 1.15rem; }
    .ps-card { padding: 1.3rem 1.15rem 1.4rem; }
  }
  @media (max-width: 540px) {
    .ps-hero-buttons { margin: 0; }
  }
  @media (max-width: 360px) {
    .ps-matrices { grid-template-columns: 1fr; }
  }
`;
