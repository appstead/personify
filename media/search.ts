// The search field in the top bar: every setting, color, token and command in one list.
import { search } from '../src/core/search.js';
import type { SearchItem } from '../src/core/search';
import { $, $$, esc, targetOf } from './dom.js';
import { S, isMac } from './state.js';

/** What a result opens. */
export type Place = { tab: 'appearance'; sub: string; key: string } | { tab: 'syntax'; sub: string; itemId: string } | { tab: 'hotkeys'; command: string };
type Hit = SearchItem & { place: Place };

const LIMIT = 30;

function everything(): Hit[] {
  const settings = S.catalog.areas.flatMap((a) => a.groups.flatMap((g) => g.items.flatMap((i): Hit[] => (i.kind === 'note' ? [] : [{ title: i.label, path: `${a.title} › ${g.title}`, key: i.key, place: { tab: 'appearance', sub: a.id, key: i.key } }]))));
  const tokens = S.catalog.languages.flatMap((l) => l.groups.flatMap((g) => g.items.map((i): Hit => ({ title: i.label, path: `${l.short} › ${g.title}`, key: i.scopes.join(', '), place: { tab: 'syntax', sub: l.id, itemId: i.id } }))));
  const commands = (S.kb?.commands ?? []).map((c): Hit => ({ title: c.title, path: 'Hotkeys', key: c.id, place: { tab: 'hotkeys', command: c.id } }));
  return [...settings, ...tokens, ...commands];
}

export const searchFieldHtml = (): string => `
  <div class="find" role="search">
    <input type="search" class="search" id="find" placeholder="Find anything (${isMac() ? '⌘F' : 'Ctrl+F'})" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="find-list" aria-label="Find a setting, color, token or command">
    <div class="find-list hidden" id="find-list" role="listbox"></div>
  </div>`;

export function wireSearch(open: (place: Place) => void): void {
  const input = $<HTMLInputElement>('#find');
  const list = $('#find-list');
  // Collected when the field is entered: commands may have been added since.
  let items: Hit[] = [];
  let hits: Hit[] = [];
  let at = 0;

  const show = (visible: boolean): void => {
    list.classList.toggle('hidden', !visible);
    input.setAttribute('aria-expanded', String(visible));
  };
  const mark = (): void => {
    $$('.find-hit', list).forEach((el, i) => {
      el.classList.toggle('active', i === at);
      el.setAttribute('aria-selected', String(i === at));
      if (i === at) el.scrollIntoView({ block: 'nearest' });
    });
  };
  const update = (): void => {
    hits = search(items, input.value, LIMIT);
    at = 0;
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<div class="find-hit" role="option" data-hit="${i}"><b>${esc(h.title)}</b><span>${esc(h.path)}</span><code>${esc(h.key)}</code></div>`).join('')
      : '<div class="find-none">Nothing found.</div>';
    mark();
    show(Boolean(input.value.trim()));
  };
  const choose = (i: number): void => {
    const hit = hits[i];
    if (!hit) return;
    input.value = '';
    show(false);
    input.blur();
    open(hit.place);
  };

  input.addEventListener('focus', () => {
    items = everything();
    update();
  });
  input.addEventListener('input', update);
  input.addEventListener('blur', () => show(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') choose(at);
    else if (e.key === 'Escape') input.blur();
    else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      mark();
    } else return;
    e.preventDefault();
  });
  // mousedown: a click would blur the field and hide the list first.
  list.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const hit = targetOf(e)?.closest<HTMLElement>('[data-hit]');
    if (hit) choose(Number(hit.dataset.hit));
  });
  document.addEventListener('keydown', (e) => {
    if (!(isMac() ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey || e.code !== 'KeyF' || document.querySelector('.modal-backdrop, .recording')) return;
    e.preventDefault();
    input.focus();
    input.select();
  });
}
