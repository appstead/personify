// The font field: the names it offers, each in its own font, and whether a font is on this computer.
import { fontFamilies } from '../src/core/fonts.js';
import { $opt, esc, targetOf } from './dom.js';

const FONTS = ['Menlo', 'Monaco', 'SF Mono', 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Source Code Pro', 'Hack', 'IBM Plex Mono', 'Roboto Mono', 'Ubuntu Mono', 'Iosevka', 'Victor Mono', 'Consolas', 'Courier New', 'monospace'];
const GENERIC = /^(monospace|serif|sans-serif|cursive|fantasy|system-ui|ui-[a-z-]+|-apple-system)$/i;
const BASES = ['monospace', 'serif', 'sans-serif'];
const SAMPLE = 'mmmWWWiiilll@#&012';

const known = new Map<string, boolean>();

/** A missing font is drawn as the fallback after it, so the text is as wide as in the fallback alone. */
function isInstalled(name: string): boolean {
  if (GENERIC.test(name)) return true;
  const found = known.get(name);
  if (found !== undefined) return found;
  const ctx = document.createElement('canvas').getContext('2d');
  const width = (font: string): number => {
    if (!ctx) return 0;
    ctx.font = `72px ${font}`;
    return ctx.measureText(SAMPLE).width;
  };
  const installed = !ctx || BASES.some((base) => width(`${JSON.stringify(name)}, ${base}`) !== width(base));
  known.set(name, installed);
  return installed;
}

export const fontControlHtml = `<div class="font-ctl">
    <input type="text" class="text font-input" spellcheck="false" role="combobox" aria-expanded="false">
    <div><div class="font-sample">Aa Bb 0O il1 {} =&gt; !=</div><div class="font-missing"></div></div>
  </div>`;

/** Shows the sample in `value`, and says when its first font is not on this computer. */
export function syncFontSample(row: HTMLElement, value: string): void {
  const sample = $opt('.font-sample', row);
  const note = $opt('.font-missing', row);
  if (!sample || !note) return;
  sample.style.fontFamily = value;
  const [first] = fontFamilies(value);
  note.textContent = first && !isInstalled(first) ? `${first} is not installed` : '';
}

function closeMenu(): void {
  $opt('#font-menu')?.remove();
  $opt('.font-input[aria-expanded="true"]')?.setAttribute('aria-expanded', 'false');
}

function placeMenu(input: HTMLElement, menu: HTMLElement): void {
  const at = input.getBoundingClientRect();
  const below = window.innerHeight - at.bottom;
  menu.style.left = `${at.left}px`;
  menu.style.width = `${at.width}px`;
  menu.style.top = `${below > menu.offsetHeight + 8 ? at.bottom + 4 : Math.max(4, at.top - menu.offsetHeight - 4)}px`;
}

function openMenu(input: HTMLInputElement): void {
  closeMenu();
  const menu = document.createElement('div');
  menu.id = 'font-menu';
  menu.className = 'font-menu';
  const current = fontFamilies(input.value)[0]?.toLowerCase();
  const names = [...FONTS.filter(isInstalled), ...FONTS.filter((f) => !isInstalled(f))];
  menu.innerHTML = names
    .map((name) => `<button data-font="${esc(name)}" class="${name.toLowerCase() === current ? 'active' : ''}" tabindex="-1"><span>${esc(name)}</span>${isInstalled(name) ? '' : '<small>not installed</small>'}</button>`)
    .join('');
  for (const b of menu.querySelectorAll<HTMLElement>('[data-font]')) {
    const name = b.dataset.font ?? '';
    // A generic name in quotes would be taken for a font called that.
    if (isInstalled(name)) b.style.fontFamily = GENERIC.test(name) ? name : JSON.stringify(name);
  }
  // The mouse must not take the focus from the field: losing it closes the menu before the click.
  menu.addEventListener('mousedown', (e) => e.preventDefault());
  menu.addEventListener('click', (e) => {
    const name = targetOf(e)?.closest<HTMLElement>('[data-font]')?.dataset.font;
    if (!name) return;
    input.value = /\s/.test(name) ? `'${name}'` : name;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    closeMenu();
  });
  document.body.appendChild(menu);
  input.setAttribute('aria-expanded', 'true');
  placeMenu(input, menu);
}

export function wireFonts(root: HTMLElement): void {
  const field = (e: Event): HTMLInputElement | null => (e.target instanceof HTMLInputElement && e.target.classList.contains('font-input') ? e.target : null);
  root.addEventListener('focusin', (e) => {
    const input = field(e);
    if (input) openMenu(input);
  });
  root.addEventListener('focusout', (e) => {
    if (field(e)) closeMenu();
  });
  root.addEventListener('keydown', (e) => {
    const input = field(e);
    if (!input || !['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) return;
    const menu = $opt('#font-menu');
    if (!menu) return e.key === 'ArrowDown' ? openMenu(input) : undefined;
    e.preventDefault();
    if (e.key === 'Escape') return closeMenu();
    const options = [...menu.querySelectorAll<HTMLElement>('[data-font]')];
    const at = options.findIndex((o) => o.classList.contains('active'));
    if (e.key === 'Enter') return at < 0 ? closeMenu() : options[at]?.click();
    const next = options[(at + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length];
    options[at]?.classList.remove('active');
    next?.classList.add('active');
    next?.scrollIntoView({ block: 'nearest' });
  });
  // The menu is placed on the window, so it follows the field when the page moves.
  document.addEventListener('scroll', () => {
    const menu = $opt('#font-menu');
    const input = $opt('.font-input[aria-expanded="true"]');
    if (menu && input) placeMenu(input, menu);
  }, true);
}
