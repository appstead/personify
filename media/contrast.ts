// The readability hint under a text color: its contrast with the background, and a shade that is easier to read.
import { contrast, over, parseColor, readableShade } from '../src/core/color.js';
import type { Rgba } from '../src/core/color';
import type { TextOn } from '../src/catalog/contrast';
import { $, $opt } from './dom.js';
import { S } from './state.js';

/** WCAG AA for normal text, and for what is meant to stand back. */
const MIN = 4.5;
const MIN_QUIET = 3;

/** The color on screen: the user's, else the theme's as VS Code passes it to the page. */
function shownColor(key: string, theme: CSSStyleDeclaration): Rgba | null {
  return parseColor(S.appearance?.colors[key] ?? theme.getPropertyValue(`--vscode-${key.replace(/\./g, '-')}`));
}

function background(on: readonly string[], theme: CSSStyleDeclaration): Rgba | null {
  let shown: Rgba | null = null;
  for (const key of on) {
    const next = shownColor(key, theme);
    if (next) shown = shown ? over(shown, next) : next;
    if (shown?.a === 1) return shown;
  }
  return null;
}

interface TextColor extends TextOn {
  /** The text color's own key; null for a token, which passes its color. */
  readonly key: string | null;
  /** What the user picked; null while it is the theme's. */
  readonly own: string | null;
  /** The theme's color of a token. */
  readonly inherited: string | null;
}

/** Shows the hint in a row, but only where the user changed the text or what is under it: the rest is the theme's choice. */
export function syncContrast(row: HTMLElement, color: TextColor | null): void {
  const label = $('.row-label', row);
  let el = $opt('.contrast', label);
  const theme = getComputedStyle(document.documentElement);
  const touched = color !== null && (color.own !== null || color.on.some((key) => S.appearance?.colors[key]));
  const under = touched ? background(color.on, theme) : null;
  const text = !touched ? null : color.own ? parseColor(color.own) : color.key ? shownColor(color.key, theme) : color.inherited ? parseColor(color.inherited) : null;
  if (!under || !text || !color) return el?.remove();
  if (!el) {
    el = document.createElement('div');
    el.className = 'contrast';
    label.appendChild(el);
  }
  const min = color.quiet ? MIN_QUIET : MIN;
  const ratio = contrast(text, under);
  const low = ratio < min;
  const shade = low ? readableShade(text, under, min) : null;
  el.classList.toggle('low', low);
  // Rounded down: 4.49 is not 4.5.
  const shown = (Math.floor(ratio * 10) / 10).toFixed(1);
  el.innerHTML = low ? `<span>⚠ Hard to read: contrast ${shown}, better ${min} or more</span>${shade ? `<button class="link-btn" data-fix="${shade}" title="Use ${shade}, the closest shade that is readable">Fix</button>` : ''}` : `<span>Contrast ${shown}</span>`;
}
