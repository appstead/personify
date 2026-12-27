// The Appearance page: colors and settings, area by area.
import { TEXT_ON } from '../src/catalog/contrast.js';
import { highlightPreview, syncPreview } from './appearancePreview.js';
import { colorControl, handleColorEvent, setColorCtl } from './colorControl.js';
import { syncContrast } from './contrast.js';
import { updateCounts } from './counts.js';
import { $, $$, $opt, esc, flash, targetOf, toast } from './dom.js';
import { fontControlHtml, syncFontSample, wireFonts } from './fonts.js';
import { PREVIEWS } from './previews.js';
import { handleProjectColor, projectColorHtml, syncProjectColor } from './projectColor.js';
import { applyFilter, syncOverride, targetChip } from './rows.js';
import { S, cancelPending, openSettings, queueSend, send } from './state.js';
import { openTakeDialog } from './takeTheme.js';

// VS Code nests only color customizations under "[Theme]"; fonts and sizes are plain settings.
const themeNote = (area: Area): string =>
  area.groups.some((g) => g.items.some((i) => i.kind === 'setting'))
    ? `<div class="theme-note muted small ${S.prefs?.themeMode === 'current' ? '' : 'hidden'}">Fonts, sizes and other settings here apply to every theme: VS Code keeps only colors per theme.</div>`
    : '';

const shownValue = (v: SettingValue): string => (typeof v === 'boolean' ? (v ? 'on' : 'off') : String(v));

function settingControl(item: SettingItem): string {
  switch (item.type) {
    case 'number':
      return `<div class="num-ctl">
        <input type="range" class="range" min="${item.min}" max="${item.max}" step="${item.step}">
        <input type="number" class="num" min="${item.min}" max="${item.max}" step="${item.step}">
        ${item.unit ? `<span class="unit">${esc(item.unit)}</span>` : ''}
      </div>`;
    case 'font':
      return fontControlHtml;
    case 'enum':
      return `<select class="select"><option value="">Default</option>${item.options.map((o) => `<option value="${esc(String(o))}">${esc(shownValue(o))}</option>`).join('')}</select>`;
    case 'boolean':
      return `<div class="seg"><button data-val="">Default</button><button data-val="true">On</button><button data-val="false">Off</button></div>`;
    default: {
      const unknownItem: never = item;
      return unknownItem;
    }
  }
}

function appearanceRow(item: AreaItem): string {
  if (item.kind === 'note') return `<div class="note">ⓘ ${esc(item.text)}</div>`;
  const hint = item.kind === 'color' ? item.desc : item.hint;
  const search = `${item.label} ${item.key} ${hint}`.toLowerCase();
  return `<div class="row" data-kind="${item.kind}" data-key="${esc(item.key)}" data-search="${esc(search)}">
    <div class="row-label">
      <div class="label">${esc(item.label)}<span class="dot" title="Customized"></span></div>
      <div class="desc"><code class="key">${esc(item.key)}</code>${hint ? ` · ${esc(hint)}` : ''}</div>
    </div>
    <div class="row-control">${item.kind === 'color' ? colorControl() : settingControl(item)}</div>
    <button class="icon-btn reset" data-action="reset-item" title="Reset to default">↺</button>
  </div>`;
}

/** What changed in the open area, with where it came from. */
function renderChanges(): void {
  const box = $opt('#pv-changes');
  const area = S.catalog.areas.find((a) => a.id === S.area);
  const state = S.appearance;
  if (!box || !area || !state) return;
  const shown = (v: SettingValue | null): string => (v === null || v === '' ? 'default' : shownValue(v));
  const rows = area.groups
    .flatMap((g) => g.items)
    .flatMap((item) => {
      if (item.kind === 'color') {
        const value = state.colors[item.key];
        if (!value) return [];
        return [`<div class="change" data-key="${esc(item.key)}"><span class="change-label">${esc(item.label)}</span><span class="change-value"><span class="muted">theme</span> → <span class="mini-swatch" data-swatch="${esc(value)}"></span><code>${esc(value)}</code></span><button class="icon-btn" data-action="reset-key" data-kind="color" data-key="${esc(item.key)}" title="Back to the theme color">↺</button></div>`];
      }
      if (item.kind !== 'setting') return [];
      const st = state.settings[item.key];
      if (!st || st.value === null) return [];
      return [`<div class="change" data-key="${esc(item.key)}"><span class="change-label">${esc(item.label)}</span><span class="change-value"><span class="muted">${esc(shown(st.def))}</span> → <code>${esc(shown(st.value))}${item.type === 'number' && item.unit ? ` ${esc(item.unit)}` : ''}</code></span><button class="icon-btn" data-action="reset-key" data-kind="setting" data-key="${esc(item.key)}" title="Back to the default">↺</button></div>`];
    });
  $('#pv-changes-count').textContent = String(rows.length);
  box.innerHTML = rows.length ? rows.join('') : '<div class="change-empty">Nothing changed here yet. Every edit applies instantly and shows up here, ready to undo.</div>';
  for (const sw of $$('.mini-swatch', box)) sw.style.background = sw.dataset.swatch ?? '';
}

export function renderAppearance(): void {
  const areas = S.catalog.areas;
  const area = areas.find((a) => a.id === S.area) ?? areas[0];
  if (!area) return;
  S.area = area.id;
  $('#tab-appearance').innerHTML = `
    <div class="content">
      <div class="content-head">
        <div>
          <h2>${esc(area.title)}</h2><p>${esc(area.desc)}</p>
          <div class="chip-row"><span class="target-chip">${targetChip()}</span><span class="meta-chip">Changed <b data-changed="appearance"></b></span></div>
          ${themeNote(area)}
        </div>
        <div class="actions">
          ${area.id === 'terminal' ? '<button class="btn secondary" data-action="take-theme">Take from a theme…</button>' : ''}
          <button class="btn secondary" data-action="open-settings-json">Open settings.json</button>
          <button class="btn ghost" data-action="reset-area">Reset ${esc(area.title.toLowerCase())}</button>
        </div>
      </div>
      <div class="toolbar">
        <input type="search" class="search" data-filter="appearance" placeholder="Filter ${esc(area.title.toLowerCase())} settings…" value="${esc(S.filters.appearance)}">
        <div class="jump">${area.groups.map((g, i) => `<button class="chip" data-jump="${i}">${esc(g.title)}</button>`).join('')}</div>
      </div>
      <div class="appearance-layout">
        <div class="settings-col">
          ${area.id === 'window' ? projectColorHtml() : ''}
          ${area.groups.map((g, i) => `<section class="card" data-group="${i}"><h3>${esc(g.title)}<small data-group-count></small></h3><div class="rows">${g.items.map(appearanceRow).join('')}</div></section>`).join('')}
          <div class="empty-state hidden">Nothing matches this filter.</div>
        </div>
        <aside class="preview-col">
          <details class="pv-card" open>
            <summary><b>Live preview</b><span class="muted">Your theme plus your changes</span></summary>
            ${PREVIEWS[area.id]?.() ?? ''}
            <div class="pv-caption" id="pv-caption"></div>
          </details>
          <section class="card changes-card">
            <h3>Changed in ${esc(area.title)}<small id="pv-changes-count"></small></h3>
            <div id="pv-changes"></div>
          </section>
        </aside>
      </div>
    </div>`;
  highlightPreview('');
  applyFilter('appearance');
  syncAppearance();
}

export function syncAppearance(): void {
  if (!S.appearance || !$opt('#tab-appearance .content')) return;
  const { colors, settings } = S.appearance;
  for (const row of $$('#tab-appearance .row')) {
    const key = row.dataset.key ?? '';
    syncOverride(row, S.overrides.appearance[key]);
    if (row.dataset.kind === 'color') {
      setColorCtl($opt('.color-ctl', row), colors[key] ?? null);
      row.classList.toggle('modified', Boolean(colors[key]));
      const on = TEXT_ON[key];
      syncContrast(row, on ? { ...on, key, own: colors[key] ?? null, inherited: null } : null);
      continue;
    }
    const st = settings[key] ?? { value: null, effective: null, def: null };
    const shown = st.effective ?? st.def;
    const own = st.value === null ? '' : String(st.value);
    row.classList.toggle('modified', st.value !== null);
    const range = $opt<HTMLInputElement>('.range', row);
    if (range) {
      const num = $<HTMLInputElement>('.num', row);
      if (document.activeElement !== range) range.value = String(st.value ?? shown ?? '');
      if (document.activeElement !== num) num.value = own;
      num.placeholder = shown === null ? '' : String(shown);
    }
    const font = $opt<HTMLInputElement>('.font-input', row);
    if (font) {
      if (document.activeElement !== font) font.value = own;
      font.placeholder = shown ? String(shown) : 'Same as editor';
      syncFontSample(row, font.value || (shown ? String(shown) : ''));
    }
    const select = $opt<HTMLSelectElement>('.select', row);
    if (select) {
      if (document.activeElement !== select) select.value = own;
      const first = select.options[0];
      if (first) first.textContent = `Default (${shown === null ? '' : shownValue(shown)})`;
    }
    const seg = $opt('.seg', row);
    if (seg) {
      $$('button', seg).forEach((b) => b.classList.toggle('active', b.dataset.val === own));
      $('[data-val=""]', seg).textContent = `Default (${shown ? 'on' : 'off'})`;
    }
  }
  syncProjectColor();
  for (const card of $$('#tab-appearance .settings-col .card[data-group]')) {
    const rows = $$('.row', card);
    const n = rows.filter((r) => r.classList.contains('modified')).length;
    $('[data-group-count]', card).textContent = n ? `${n} of ${rows.length} changed` : String(rows.length);
  }
  syncPreview();
  renderChanges();
  updateCounts();
}

function setColor(key: string, value: string | null): void {
  if (!S.appearance) return;
  if (value) S.appearance.colors[key] = value;
  else delete S.appearance.colors[key];
  syncAppearance();
  queueSend(`c:${key}`, () => send({ type: 'setColors', changes: { [key]: value } }));
}

function setSetting(key: string, value: SettingValue | null, ms?: number): void {
  if (!S.appearance) return;
  const st = S.appearance.settings[key] ?? (S.appearance.settings[key] = { value: null, effective: null, def: null });
  st.value = value;
  if (value !== null) st.effective = value;
  syncAppearance();
  queueSend(`s:${key}`, () => send({ type: 'setSettings', changes: { [key]: value } }), ms);
}

/** Scrolls the open area to a setting's row and flashes it. */
export function showSettingRow(key: string): void {
  const row = $opt(`#tab-appearance .row[data-key="${key}"]`);
  if (!row) return;
  if (row.classList.contains('hidden')) {
    S.filters.appearance = '';
    $<HTMLInputElement>('#tab-appearance [data-filter]').value = '';
    applyFilter('appearance');
  }
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  flash(row);
}

/** The option a list shows as text: `true` and `"true"` are different values in settings.json. */
function enumValue(key: string, text: string): SettingValue | null {
  const item = S.catalog.areas.flatMap((a) => a.groups.flatMap((g) => g.items)).find((i) => i.kind === 'setting' && i.key === key);
  return item?.kind === 'setting' && item.type === 'enum' ? (item.options.find((o) => String(o) === text) ?? null) : null;
}

export function wireAppearance(): void {
  const root = $('#tab-appearance');
  const onColor = (ctl: HTMLElement, value: string | null): void => setColor(ctl.closest<HTMLElement>('.row')?.dataset.key ?? '', value);
  const onInput = (e: Event): void => {
    if (handleProjectColor(e) || handleColorEvent(e, onColor)) return;
    const t = e.target;
    if (!(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
    if (t.dataset.filter) {
      S.filters.appearance = t.value;
      return applyFilter('appearance');
    }
    const row = t.closest<HTMLElement>('.row');
    if (!row) return;
    const key = row.dataset.key ?? '';
    if (t.classList.contains('range')) {
      $<HTMLInputElement>('.num', row).value = t.value;
      setSetting(key, Number(t.value));
    } else if (t.classList.contains('num')) {
      if (t.value === '') setSetting(key, null, 600);
      else if (!Number.isNaN(Number(t.value))) {
        $<HTMLInputElement>('.range', row).value = t.value;
        setSetting(key, Number(t.value), 400);
      }
    } else if (t.classList.contains('font-input')) {
      syncFontSample(row, t.value);
      setSetting(key, t.value.trim() || null, 600);
    } else if (t.classList.contains('select') && e.type === 'change') {
      setSetting(key, enumValue(key, t.value), 0);
    }
  };
  root.addEventListener('input', onInput);
  root.addEventListener('change', onInput);
  wireFonts(root);
  // Hovering or focusing a setting outlines where it shows up in the preview.
  const onPoint = (e: Event): void => {
    const key = targetOf(e)?.closest<HTMLElement>('.row[data-key], .change[data-key]')?.dataset.key ?? '';
    if (root.dataset.hover === key) return;
    root.dataset.hover = key;
    highlightPreview(key);
  };
  root.addEventListener('mouseover', onPoint);
  root.addEventListener('focusin', onPoint);
  root.addEventListener('click', (e) => {
    const t = targetOf(e);
    if (!t) return;
    if (handleProjectColor(e)) return;
    const jump = t.closest<HTMLElement>('[data-jump]');
    if (jump) {
      $opt(`#tab-appearance .card[data-group="${jump.dataset.jump ?? ''}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    const resetKey = t.closest<HTMLElement>('[data-action="reset-key"]');
    if (resetKey) {
      const key = resetKey.dataset.key ?? '';
      return resetKey.dataset.kind === 'color' ? setColor(key, null) : setSetting(key, null, 0);
    }
    // A click in the preview finds the setting behind it.
    const shown = t.closest<HTMLElement>('.pv [data-pv], .change[data-key]');
    if (shown) {
      const key = shown.dataset.key ?? (shown.dataset.pv ?? '').split(/\s+/).find((p) => p.includes(':'))?.split(':')[1];
      if (key) showSettingRow(key);
      return;
    }
    const fix = t.closest<HTMLElement>('[data-fix]')?.dataset.fix;
    if (fix) return setColor(t.closest<HTMLElement>('.row')?.dataset.key ?? '', fix);
    const segBtn = t.closest<HTMLElement>('.seg button');
    if (segBtn) {
      const v = segBtn.dataset.val;
      return setSetting(segBtn.closest<HTMLElement>('.row')?.dataset.key ?? '', v === '' ? null : v === 'true', 0);
    }
    const action = t.closest<HTMLElement>('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'reset-item') {
      const row = action.closest<HTMLElement>('.row');
      if (!row) return;
      if (row.dataset.kind === 'color') setColor(row.dataset.key ?? '', null);
      else setSetting(row.dataset.key ?? '', null, 0);
    } else if (action.dataset.action === 'reset-area') {
      resetArea();
    } else if (action.dataset.action === 'take-theme') {
      const lang = S.catalog.languages[0];
      if (lang) openTakeDialog('terminal', lang);
    } else if (action.dataset.action === 'open-settings-json') {
      openSettings();
    }
  });
}

function resetArea(): void {
  const area = S.catalog.areas.find((a) => a.id === S.area);
  const state = S.appearance;
  if (!area || !state) return;
  const colors: Record<string, string | null> = {};
  const settings: Record<string, SettingValue | null> = {};
  // A queued write would land after the reset and bring the value back, so it is dropped and its key reset too.
  for (const item of area.groups.flatMap((g) => g.items)) {
    if (item.kind === 'color') {
      if (cancelPending(`c:${item.key}`) || state.colors[item.key]) colors[item.key] = null;
      delete state.colors[item.key];
    } else if (item.kind === 'setting') {
      const st = state.settings[item.key];
      if (cancelPending(`s:${item.key}`) || (st && st.value !== null)) settings[item.key] = null;
      if (st) st.value = null;
    }
  }
  if (!Object.keys(colors).length && !Object.keys(settings).length) return toast('Nothing to reset here');
  send({ type: 'batch', label: `${area.title} reset to defaults`, changes: { colors, settings, syntax: [], custom: null } });
  syncAppearance();
}
