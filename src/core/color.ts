// Colors as numbers: how readable a text is on its background, by WCAG 2. The panel page loads this module too.

export interface Rgba {
  /** 0–255. */
  readonly r: number;
  readonly g: number;
  readonly b: number;
  /** 0–1. */
  readonly a: number;
}

/** #rgb, #rgba, #rrggbb, #rrggbbaa, rgb() or rgba(); null for anything else. */
export function parseColor(text: string): Rgba | null {
  const t = text.trim();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(t)?.[1];
  if (hex) {
    const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex;
    const at = (i: number): number => parseInt(full.slice(i, i + 2), 16);
    return { r: at(0), g: at(2), b: at(4), a: full.length === 8 ? at(6) / 255 : 1 };
  }
  const parts = /^rgba?\(([^)]+)\)$/i.exec(t)?.[1]?.split(/[\s,/]+/).filter(Boolean).map(Number) ?? [];
  const [r, g, b, a = 1] = parts;
  return r === undefined || g === undefined || b === undefined || parts.some(Number.isNaN) ? null : { r, g, b, a };
}

export const toHex = ({ r, g, b }: Rgba): string => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** `top` painted over `bottom`. */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const a = top.a + bottom.a * (1 - top.a);
  if (!a) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = (t: number, u: number): number => (t * top.a + u * bottom.a * (1 - top.a)) / a;
  return { r: mix(top.r, bottom.r), g: mix(top.g, bottom.g), b: mix(top.b, bottom.b), a };
}

function luminance({ r, g, b }: Rgba): number {
  const linear = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** From 1 (the same) to 21 (black on white). A see-through text is painted over the background first. */
export function contrast(text: Rgba, background: Rgba): number {
  const [low = 0, high = 0] = [luminance(over(text, background)), luminance(background)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

/** The shade of `text` closest to it that has at least `min` contrast on `background`, as hex; null when none has. */
export function readableShade(text: Rgba, background: Rgba, min: number): string | null {
  const start = over(text, background);
  const STEPS = 50;
  for (let i = 0; i <= STEPS; i++) {
    const found = [255, 0].flatMap((v) => {
      const shade = over({ r: v, g: v, b: v, a: i / STEPS }, start);
      // Rounded to hex first: that is what gets written.
      const hex = toHex(shade);
      const c = contrast(parseColor(hex) ?? shade, background);
      return c >= min ? [{ hex, c }] : [];
    });
    const best = found.sort((a, b) => b.c - a.c)[0];
    if (best) return best.hex;
  }
  return null;
}
