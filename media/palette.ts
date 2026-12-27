// The Palette page: every color the user has picked, where it is used, and changing it everywhere at once.
import { canonicalColor, usedColors } from '../src/core/palette.js';
import type { ColorUse, UsedColor } from '../src/core/palette';
import { colorControl, handleColorEvent, setColorCtl } from './colorControl.js';
import { $, $$, $opt, esc, targetOf } from './dom.js';
import type { Place } from './search.js';
import { S, flushPending, send } from './state.js';

const used = (): UsedColor[] => usedColors({ colors: S.appearance?.colors ?? {}, items: S.syntax?.items ?? {}, custom: S.custom });

interface UseInfo {
  label: string;
  place: Place;
}

function useInfo(use: ColorUse): UseInfo | null {
  switch (use.kind) {
    case 'color': {
      const area = S.catalog.areas.find((a) => a.groups.some((g) => g.items.some((i) => i.kind === 'color' && i.key === use.key)));
      const item = area?.groups.flatMap((g) => g.items).find((i) => i.kind === 'color' && i.key === use.key);
      return area && item?.kind === 'color' ? { label: `${area.title} › ${item.label}`, place: { tab: 'appearance', sub: area.id, key: use.key } } : null;
    }
    case 'token': {
      const [langId, itemId] = use.key.split('/');
      const lang = S.catalog.languages.find((l) => l.id === langId);
      const item = lang?.groups.flatMap((g) => g.items).find((i) => i.id === itemId);
      return lang && item ? { label: `${lang.short} › ${item.label}`, place: { tab: 'syntax', sub: lang.id, itemId: item.id } } : null;
    }
    case 'custom':
      return { label: `Custom scope ${use.scope}`, place: { tab: 'syntax', sub: 'custom', itemId: '' } };
    default: {
      const unknownUse: never = use;
      return unknownUse;
    }
  }
}

/** Gives every place that has `from` the color `to`, as one step for Undo. */
function recolor(from: string, to: string): void {
  // Edits still on their way are part of what is recolored.
  flushPending();
  const uses = used().find((u) => u.color === from)?.uses ?? [];
  const same = (color: string | null): boolean => color !== null && canonicalColor(color) === from;
  const colors = Object.fromEntries(uses.flatMap((u) => (u.kind === 'color' ? [[u.key, to]] : [])));
  const syntax = uses.flatMap((u) => {
    const [langId, itemId] = u.kind === 'token' ? u.key.split('/') : [];
    const style = u.kind === 'token' ? S.syntax?.items[u.key] : undefined;
    return langId && itemId && style ? [{ langId, itemId, style: { ...style, fg: to } }] : [];
  });
  const custom = S.custom.some((c) => same(c.fg)) ? S.custom.map((c) => (same(c.fg) ? { ...c, fg: to } : c)) : null;
  send({ type: 'batch', label: `${from} changed to ${to} in ${uses.length} place${uses.length === 1 ? '' : 's'}`, changes: { colors, settings: {}, syntax, custom } });
}

export function wirePalette(open: (place: Place) => void): void {
  const root = $('#tab-palette');
  root.innerHTML = `
    <div class="content wide">
      <div class="content-head"><div><h2>My palette</h2><p>Every color you have picked. Change one here and it changes everywhere it is used, as one step.</p></div></div>
      <section class="card"><div id="palette"></div></section>
    </div>`;
  // On change only: dragging in the color picker would recolor everything many times a second.
  root.addEventListener('change', (e) => {
    handleColorEvent(e, (ctl, value) => {
      const from = ctl.closest<HTMLElement>('[data-color]')?.dataset.color;
      if (from && value && canonicalColor(value) !== from) recolor(from, value);
      else renderPalette();
    });
  });
  root.addEventListener('click', (e) => {
    const at = targetOf(e)?.closest<HTMLElement>('[data-use]')?.dataset;
    const use = used().find((u) => u.color === at?.of)?.uses[Number(at?.use)];
    const info = use && useInfo(use);
    if (info) open(info.place);
  });
  renderPalette();
}

export function renderPalette(): void {
  const list = used();
  // Offered by every color field in the panel.
  const options = $opt('#used-colors');
  if (options) options.innerHTML = list.map(({ color }) => `<option value="${esc(color)}">`).join('');
  const box = $opt('#palette');
  if (!box || box.contains(document.activeElement)) return;
  box.innerHTML = list.length
    ? list
        .map(({ color, uses }) => {
          const links = uses.map((u, i) => `<button class="chip" data-use="${i}" data-of="${esc(color)}">${esc(useInfo(u)?.label ?? '')}</button>`).join('');
          return `<div class="palette-row" data-color="${esc(color)}">${colorControl()}<b>${uses.length} place${uses.length === 1 ? '' : 's'}</b><div class="palette-uses">${links}</div></div>`;
        })
        .join('')
    : '<div class="empty-state">No colors picked yet. They appear here as you change them.</div>';
  for (const row of $$('.palette-row', box)) setColorCtl($opt('.color-ctl', row), row.dataset.color ?? null);
}
