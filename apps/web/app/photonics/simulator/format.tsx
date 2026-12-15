import type { Complex } from "./engine";

/* Number formatting for the simulator: true minus signs, no "−0.000", and
   small errors written as a × 10ᵇ. */

const MINUS = "−";

/** Fixed-point number with a typographic minus sign. */
export function fixed(v: number, digits = 3): string {
  const s = v.toFixed(digits);
  if (Number(s) === 0) return (0).toFixed(digits);
  return s.startsWith("-") ? MINUS + s.slice(1) : s;
}

/** a + bi with fixed digits. */
export function fixedComplex(c: Complex, digits = 3): string {
  const im = Number(c.im.toFixed(digits));
  const sign = im < 0 ? MINUS : "+";
  return `${fixed(c.re, digits)} ${sign} ${Math.abs(im).toFixed(digits)}i`;
}

/** Splits a positive number into a mantissa (1 ≤ m < 10, one decimal) and a power of ten. */
export function scientific(value: number): { mantissa: string; exponent: number } {
  let exponent = Math.floor(Math.log10(value));
  let mantissa = (value / 10 ** exponent).toFixed(1);
  if (mantissa === "10.0") {
    mantissa = "1.0";
    exponent += 1;
  }
  return { mantissa, exponent };
}

/** An error: a percentage at 1% and above, otherwise a × 10ᵇ. */
export function ErrorValue({ value }: { value: number }) {
  if (!Number.isFinite(value)) return <>—</>;
  if (value === 0) return <>0</>;
  if (value >= 0.01) return <>{fixed(value * 100, value >= 0.1 ? 1 : 2)}%</>;
  const { mantissa, exponent } = scientific(value);
  return (
    <>
      {mantissa} × 10<sup>{exponent < 0 ? MINUS + Math.abs(exponent) : exponent}</sup>
    </>
  );
}

/** Plain-text version of ErrorValue, for labels and aria text. */
export function errorText(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return "0";
  if (value >= 0.01) return `${fixed(value * 100, value >= 0.1 ? 1 : 2)}%`;
  const { mantissa, exponent } = scientific(value);
  return `${mantissa}e${exponent}`;
}
