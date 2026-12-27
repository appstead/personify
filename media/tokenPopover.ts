// The popover that styles one kind of token right where it is clicked in the sample.
import { sameKind } from '../src/catalog/tokenKinds.js';
import { hasStyle } from '../src/core/style.js';
import { HEX_RE, colorControl, setColorCtl } from './colorControl.js';
import { $$, $opt, esc } from './dom.js';
import { S } from './state.js';
import { currentLang, showThemeColor, styleKey, styleToggles, syncStyleButtons } from './tokenStyle.js';

const PRESETS = ['#7aa2f7', '#bb9af7', '#9ece6a', '#e0af68', '#f7768e', '#7dcfff', '#ff9e64', '#c0caf5'];

/** Colors the user already picked come first, so their palette stays consistent. */
function presetColors(): string[] {
  const used = [...Object.values(S.syntax?.items ?? {}).map((s) => s.fg), ...S.custom.map((c) => c.fg)].flatMap((c) => (c && HEX_RE.test(c) ? [c.toLowerCase()] : []));
  return [...new Set([...used, ...PRESETS])].slice(0, 10);
}

/** Opens it at `tok`; `syncTokenPopover` fills it in. */
export function openTokenPopover(tok: HTMLElement): void {
  closeTokenPopover();
  const lang = currentLang();
  const id = tok.dataset.item ?? '';
  const item = lang?.groups.flatMap((g) => g.items).find((i) => i.id === id);
  const wrap = tok.closest<HTMLElement>('.preview-wrap');
  if (!lang || !item || !wrap) return;
  const count = $$(`.tok[data-item="${id}"]`, wrap).length;
  const pop = document.createElement('div');
  pop.className = 'tok-pop';
  pop.id = 'tok-pop';
  pop.dataset.item = id;
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', `Style of ${item.label}`);
  pop.innerHTML = `
    <div class="tp-head">
      <div class="tp-title"><b>${esc(item.label)}</b><code class="key">${esc(item.scopes.join(' · ') || item.semantic.join(' · '))}</code></div>
      <button class="icon-btn" data-tp="close" title="Close (Esc)">×</button>
    </div>
    <div class="tp-presets">${presetColors().map((c) => `<button class="tp-preset" data-color="${c}" title="${c}" aria-label="${c}"></button>`).join('')}</div>
    <div class="tp-row">${colorControl()}${styleToggles()}</div>
    <div class="tp-foot">
      <span class="muted small">${count} in sample</span>
      <span class="tp-actions">${sameKind(styleKey(lang.id, id)).length ? '<button class="btn ghost" data-tp="everywhere" title="Give the same tokens of the other languages this style">Use in all languages</button>' : ''}<button class="btn ghost" data-tp="list">Show in list</button><button class="btn ghost" data-tp="reset">Reset</button><button class="btn" data-tp="close">Done</button></span>
    </div>`;
  wrap.appendChild(pop);
  for (const b of $$('.tp-preset', pop)) b.style.background = b.dataset.color ?? '';
  // Under the token, kept inside the preview column.
  const box = wrap.getBoundingClientRect();
  const at = tok.getBoundingClientRect();
  pop.style.left = `${Math.max(8, Math.min(at.left - box.left - 16, box.width - pop.offsetWidth - 8))}px`;
  pop.style.top = `${at.bottom - box.top + 8}px`;
  $$('.tok', wrap).forEach((s) => s.classList.toggle('hl', s.dataset.item === id));
  syncTokenPopover();
  $opt<HTMLElement>('.tp-preset', pop)?.focus();
}

export function closeTokenPopover(): void {
  const pop = $opt('#tok-pop');
  if (!pop) return;
  pop.remove();
  $$('#tab-syntax .tok.hl').forEach((s) => s.classList.remove('hl'));
}

export function syncTokenPopover(): void {
  const pop = $opt('#tok-pop');
  const lang = currentLang();
  if (!pop || !lang) return;
  const key = styleKey(lang.id, pop.dataset.item ?? '');
  const st = S.syntax?.items[key];
  setColorCtl($opt('.color-ctl', pop), st?.fg ?? null);
  showThemeColor($opt('.color-ctl', pop), S.themeSyntax?.items[key]?.fg ?? null);
  syncStyleButtons(pop, st?.fontStyle ?? null);
  const fg = (st?.fg ?? '').toLowerCase();
  const everywhere = $opt<HTMLButtonElement>('[data-tp="everywhere"]', pop);
  if (everywhere) everywhere.disabled = !hasStyle(st);
  $$('.tp-preset', pop).forEach((b) => b.classList.toggle('active', b.dataset.color === fg));
}
