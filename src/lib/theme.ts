// ─── Shared colour tokens ────────────────────────────────────────────────────
// The same values as the custom properties in src/styles/base.css. Charts and
// anything coloured by data need them in JavaScript; everything else uses CSS.

export const C = {
  bg: "#14110e",
  text1: "#efe3c8",
  text2: "#b8aa90",
  text3: "#978a73",
  accent: "#ffb52e",
  accentAlt: "#3fd6bd",
  good: "#10d97e",
  warn: "#f5a020",
  bad: "#ff5a36",
  borderWeak: "rgba(239,227,200,0.10)",
  border: "rgba(239,227,200,0.22)",
  mono: "'VT323', monospace",
  label: "'Silkscreen', monospace",
};

/** Green above zero, red below, plain at zero. */
export const signColor = (n: number) => n > 0 ? C.good : n < 0 ? C.bad : C.text2;

/** For scores out of ten. */
export const scoreColor = (outOfTen: number) => outOfTen >= 8 ? C.good : outOfTen >= 4 ? C.warn : C.bad;
