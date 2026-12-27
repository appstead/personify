// How much is customized, wherever the panel says so.
import { hasStyle } from '../src/core/style.js';
import { $, $$ } from './dom.js';
import { kbView } from './hotkeys.js';
import { renderPalette } from './palette.js';
import { renderSetup } from './profiles.js';
import type { SetupCounts } from './profiles.js';
import { S } from './state.js';
import { styleKey } from './tokenStyle.js';

/** Customized items per page, shown in the rail, the page heads, the session card and the Profiles summary. */
export function updateCounts(): void {
  const set = (sel: string, text: string): void => {
    for (const el of $$(sel)) el.textContent = text;
  };
  const totals: SetupCounts = { hotkeys: kbView.counts.changed, appearance: 0, syntax: 0 };
  const appearance = S.appearance;
  if (appearance) {
    for (const area of S.catalog.areas) {
      const items = area.groups.flatMap((g) => g.items).filter((i) => i.kind !== 'note');
      const n = items.filter((i) => (i.kind === 'color' ? Boolean(appearance.colors[i.key]) : i.kind === 'setting' && (appearance.settings[i.key]?.value ?? null) !== null)).length;
      totals.appearance += n;
      set(`[data-count="appearance:${area.id}"]`, n ? String(n) : '');
      if (area.id === S.area) set('[data-changed="appearance"]', `${n} of ${items.length}`);
    }
  }
  const syntax = S.syntax;
  if (syntax) {
    for (const lang of S.catalog.languages) {
      const items = lang.groups.flatMap((g) => g.items);
      const n = items.filter((i) => hasStyle(syntax.items[styleKey(lang.id, i.id)])).length;
      totals.syntax += n;
      set(`[data-count="syntax:${lang.id}"]`, n ? String(n) : '');
      if (lang.id === S.lang) set('[data-changed="syntax"]', `${n} of ${items.length}`);
    }
    const rules = S.custom.filter((c) => c.scope.trim() && hasStyle(c)).length;
    totals.syntax += rules;
    set('[data-count="syntax:custom"]', rules ? String(rules) : '');
    set('[data-changed="custom"]', String(rules));
  }
  set('[data-count="hotkeys"]', totals.hotkeys ? String(totals.hotkeys) : '');
  const total = totals.hotkeys + totals.appearance + totals.syntax;
  $('#session').classList.toggle('live', total > 0);
  $('#session-title').textContent = total ? 'Applied live' : 'Theme defaults';
  $('#session-count').textContent = total ? `${total} customization${total === 1 ? '' : 's'}` : 'Edits apply instantly and can be undone.';
  renderSetup(totals);
  renderPalette();
}
