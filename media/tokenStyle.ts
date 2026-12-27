// The style of a token: what is shown, and the controls that change it.
import { syncContrast } from './contrast.js';
import { $, $$ } from './dom.js';
import { S } from './state.js';

export const currentLang = (): Language | undefined => S.catalog.languages.find((l) => l.id === S.lang);

export const styleKey = (langId: string, itemId: string): string => `${langId}/${itemId}`;

const STYLE_BUTTONS: readonly (readonly [string, string, string])[] = [
  ['bold', '<b>B</b>', 'Bold'],
  ['italic', '<i>I</i>', 'Italic'],
  ['underline', '<u>U</u>', 'Underline'],
  ['strikethrough', '<s>S</s>', 'Strikethrough'],
];

export const styleToggles = (): string => `<div class="styles">${STYLE_BUTTONS.map(([s, html, title]) => `<button class="style-btn" data-style="${s}" title="${title}">${html}</button>`).join('')}</div>`;

export function syncStyleButtons(row: HTMLElement, fontStyle: string | null): void {
  const set = (fontStyle ?? '').split(/\s+/);
  $$('.style-btn', row).forEach((b) => b.classList.toggle('active', set.includes(b.dataset.style ?? '')));
}

export function toggleStyle(fontStyle: string | null, style: string): string {
  const set = new Set((fontStyle ?? '').split(/\s+/).filter(Boolean));
  if (set.has(style)) set.delete(style);
  else set.add(style);
  return [...set].join(' ');
}

/** What a token looks like in the editor: the user's style over the theme's, each part on its own. */
export function shownStyle(key: string): TokenStyle {
  const own = S.syntax?.items[key];
  const theme = S.themeSyntax?.items[key];
  return { fg: own?.fg || theme?.fg || null, fontStyle: own?.fontStyle ?? theme?.fontStyle ?? null };
}

/** An unset color control shows the theme's color faintly, and its hex as the placeholder. */
export function showThemeColor(ctl: HTMLElement | null, color: string | null): void {
  if (!ctl) return;
  const shown = !ctl.dataset.value && color !== null;
  ctl.classList.toggle('has-theme', shown);
  if (shown) $('.swatch-fill', ctl).style.background = color;
  $<HTMLInputElement>('.hex', ctl).placeholder = shown ? color : 'theme';
}

export const tokenOnEditor = ({ own, inherited, comment }: { own: string | null; inherited: string | null; comment: boolean }): Parameters<typeof syncContrast>[1] => ({ on: ['editor.background'], quiet: comment, key: null, own, inherited });
