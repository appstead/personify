// What the rows of the Appearance and the Syntax page have in common.
import { $, $$, $opt, esc } from './dom.js';
import { S } from './state.js';
import type { FilterTab } from './state.js';

export const targetChip = (): string =>
  S.prefs
    ? `<span class="meta-chip">Writes to <b>${S.prefs.scope === 'workspace' ? 'workspace' : 'user'} settings.json</b></span><span class="meta-chip">Colors <b>${S.prefs.themeMode === 'current' ? esc(S.prefs.theme) : 'all themes'}</b></span>`
    : '';

/** Says under a row's label that another place wins, and offers to go there. */
export function syncOverride(row: HTMLElement, o: Override | undefined): void {
  const label = $('.row-label', row);
  let el = $opt('.override', label);
  if (!o) return el?.remove();
  if (!el) {
    el = document.createElement('div');
    el.className = 'override';
    label.appendChild(el);
  }
  const level = o.scope === 'workspace' ? 'workspace settings' : 'user settings';
  const where = o.block === null ? level : `${o.block.slice(1, -1)} in ${level}`;
  const go = o.reachable ? `<button class="link-btn" data-goto-scope="${o.scope}" data-goto-theme="${o.block === null ? 'all' : 'current'}">Go there</button>` : `<button class="link-btn" data-open-settings="${o.scope}">Open settings.json</button>`;
  el.innerHTML = `<span>⚠ Overridden by ${esc(where)}${o.value === null ? '' : ` (<code>${esc(o.value)}</code>)`}</span>${go}`;
}

export function applyFilter(tab: FilterTab): void {
  const root = $(`#tab-${tab}`);
  const q = S.filters[tab].trim().toLowerCase();
  let visible = 0;
  for (const card of $$('.card', root).filter((c) => !c.matches('.changes-card, #project-color'))) {
    let any = false;
    for (const row of $$('[data-search]', card)) {
      const show = !q || (row.dataset.search ?? '').includes(q);
      row.classList.toggle('hidden', !show);
      any = any || show;
    }
    const note = $opt('.note', card);
    if (note) note.classList.toggle('hidden', Boolean(q));
    card.classList.toggle('hidden', !any);
    if (any) visible++;
  }
  const empty = $opt('.empty-state', root);
  if (empty) empty.classList.toggle('hidden', visible > 0);
}
