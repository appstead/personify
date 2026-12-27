// The Syntax colors page: a language's tokens, its sample, and the page of custom scopes.
import { sameKind } from '../src/catalog/tokenKinds.js';
import { hasStyle } from '../src/core/style.js';
import { syncPreview } from './appearancePreview.js';
import { colorControl, handleColorEvent, setColorCtl } from './colorControl.js';
import { syncContrast } from './contrast.js';
import { updateCounts } from './counts.js';
import { customHtml, renderCustomRows, sendCustom, syncCustom, updateCustom } from './customScopes.js';
import { $, $$, $opt, esc, flash, targetOf, toast } from './dom.js';
import { applyFilter, syncOverride } from './rows.js';
import { paintToken, sampleHtml } from './sample.js';
import { S, cancelPending, flushPending, queueSend, send } from './state.js';
import { openTakeDialog } from './takeTheme.js';
import { closeTokenPopover, openTokenPopover, syncTokenPopover } from './tokenPopover.js';
import { currentLang, showThemeColor, shownStyle, styleKey, styleToggles, syncStyleButtons, toggleStyle, tokenOnEditor } from './tokenStyle.js';

/** Where the sample's colors come from, or why the theme's are missing. */
function themeSourceText(): string {
  const t = S.themeSyntax;
  if (!t) return '';
  switch (t.problem) {
    case null:
      return `Colors from ${t.theme}, with your changes on top`;
    case 'tmTheme':
      return `${t.theme} is an older .tmTheme file, so its colors are not shown here; dimmed tokens keep them in the editor`;
    case 'notFound':
    case 'unreadable':
      return `${t.theme}'s colors could not be read; dimmed tokens keep them in the editor`;
    default: {
      const unknownProblem: never = t.problem;
      return unknownProblem;
    }
  }
}

/** Scrolls the token list to a token's row and flashes it. */
export function showTokenRow(itemId: string): void {
  const row = $opt(`#tab-syntax .token-row[data-item="${itemId}"]`);
  if (!row) return;
  if (row.classList.contains('hidden')) {
    S.filters.syntax = '';
    $<HTMLInputElement>('#tab-syntax [data-filter]').value = '';
    applyFilter('syntax');
  }
  const details = row.closest<HTMLDetailsElement>('details');
  if (details) details.open = true;
  row.scrollIntoView({ block: 'center', behavior: 'smooth' });
  flash(row);
}

function semanticBar(): string {
  return `<div class="semantic-bar">
    <div><b>Semantic highlighting</b><span class="muted"> · language servers can recolor names (variables, types, functions) on top of the grammar. Personify writes both, so your colors win either way.</span></div>
    <div class="seg" data-semantic><button data-val="">Theme default</button><button data-val="true">On</button><button data-val="false">Off</button></div>
  </div>`;
}

export function renderSyntax(): void {
  const langs = S.catalog.languages;
  const first = langs[0];
  if (S.lang !== 'custom' && !langs.some((l) => l.id === S.lang) && first) S.lang = first.id;
  const lang = currentLang();
  const content = S.lang === 'custom' ? customHtml() : lang ? languageHtml(lang) : '';
  $('#tab-syntax').innerHTML = `<div class="content">${content}</div>`;
  if (S.lang === 'custom') renderCustomRows();
  else applyFilter('syntax');
  syncSyntax();
}

function languageHtml(lang: Language): string {
  const groups = lang.groups
    .map(
      (g) => `<details class="card" open>
        <summary><span>${esc(g.title)}</span><small class="muted" data-group-count></small></summary>
        <div class="rows">${g.items
          .map((item) => {
            const search = `${item.label} ${item.example} ${item.scopes.join(' ')}`.toLowerCase();
            return `<div class="row token-row" data-item="${esc(item.id)}" data-search="${esc(search)}">
              <div class="row-label">
                <div class="label">${esc(item.label)}<span class="dot" title="Customized"></span></div>
                <div class="desc"><code class="example">${esc(item.example)}</code>${item.hint ? `<div class="hint">ⓘ ${esc(item.hint)}</div>` : ''}</div>
              </div>
              <div class="row-control">${colorControl()}${styleToggles()}</div>
              <button class="icon-btn reset" data-action="reset-token" title="Reset to theme">↺</button>
            </div>`;
          })
          .join('')}</div>
      </details>`
    )
    .join('');
  return `
    <div class="content-head">
      <div>
        <h2>${esc(lang.title)}</h2><p>Click a token in the code to find its setting. Unset tokens keep your theme's colors.</p>
        <div class="chip-row"><span class="meta-chip">Writes to <b>editor.tokenColorCustomizations</b></span><span class="meta-chip">Changed <b data-changed="syntax"></b></span></div>
      </div>
      <div class="actions">
        <button class="btn secondary" data-action="take-theme">Take from a theme…</button>
        <button class="btn secondary" data-action="open-sample">Open sample in editor</button>
        <button class="btn secondary" data-action="inspect">⌖ Inspect token</button>
        <button class="btn ghost" data-action="reset-lang">Reset ${esc(lang.short)}</button>
      </div>
    </div>
    ${semanticBar()}
    <div class="syntax-layout">
      <div class="preview-wrap">
        <div class="preview-head"><b>${esc(lang.short)} sample</b><span class="muted" id="syntax-source">${esc(themeSourceText())}</span></div>
        <div class="preview"><pre>${sampleHtml(lang)}</pre></div>
      </div>
      <div class="token-list">
        <input type="search" class="search" data-filter="syntax" placeholder="Filter tokens (e.g. string, async, scope)…" value="${esc(S.filters.syntax)}">
        ${groups}
        <div class="empty-state hidden">No tokens match this filter.</div>
      </div>
    </div>`;
}

export function syncSyntax(): void {
  if (!S.syntax || !$opt('#tab-syntax .content')) return;
  const items = S.syntax.items;
  updateCounts();
  // The editor preview on the Appearance page colors its code with these rules.
  syncPreview();

  const sem = $opt('#tab-syntax [data-semantic]');
  if (sem) {
    const { value, effective } = S.syntax.semanticHighlighting;
    const val = value === null ? '' : String(value);
    $$('button', sem).forEach((b) => b.classList.toggle('active', b.dataset.val === val));
    $('[data-val=""]', sem).textContent = `Default (${effective === null ? 'theme' : effective ? 'on' : 'off'})`;
  }

  if (S.lang === 'custom') return syncCustom();
  const lang = currentLang();
  if (!lang) return;
  for (const row of $$('#tab-syntax .token-row')) {
    const key = styleKey(lang.id, row.dataset.item ?? '');
    const st = items[key];
    const ctl = $opt('.color-ctl', row);
    setColorCtl(ctl, st?.fg ?? null);
    showThemeColor(ctl, S.themeSyntax?.items[key]?.fg ?? null);
    syncStyleButtons(row, st?.fontStyle ?? null);
    syncOverride(row, S.overrides.syntax[key]);
    syncContrast(row, tokenOnEditor({ own: st?.fg ?? null, inherited: S.themeSyntax?.items[key]?.fg ?? null, comment: key.includes('/cmt') }));
    row.classList.toggle('modified', hasStyle(st));
  }
  const head = $opt('#syntax-source');
  if (head) head.textContent = themeSourceText();
  for (const card of $$('#tab-syntax details.card')) {
    const rows = $$('.token-row', card);
    const n = rows.filter((r) => r.classList.contains('modified')).length;
    $('[data-group-count]', card).textContent = n ? `${n} of ${rows.length} changed` : String(rows.length);
  }
  const bg = S.appearance?.colors['editor.background'];
  const fg = S.appearance?.colors['editor.foreground'];
  const preview = $opt('#tab-syntax .preview');
  if (preview) {
    preview.style.background = bg || '';
    preview.style.color = fg || '';
  }
  // Without the theme's colors, tokens the user has not styled are dimmed rather than shown in a wrong color.
  const themeKnown = S.themeSyntax?.problem === null;
  for (const span of $$('#tab-syntax .tok')) {
    const st = shownStyle(styleKey(lang.id, span.dataset.item ?? ''));
    paintToken(span, st);
    span.classList.toggle('dim', !st.fg && !themeKnown);
  }
  syncTokenPopover();
}

function setTokenStyle(itemId: string, patch: Partial<TokenStyle> | null): void {
  const lang = currentLang();
  const syntax = S.syntax;
  if (!lang || !syntax) return;
  const key = styleKey(lang.id, itemId);
  let next: TokenStyle | null = patch === null ? null : { ...(syntax.items[key] ?? { fg: null, fontStyle: null }), ...patch };
  if (next && !hasStyle(next)) next = null;
  if (next) syntax.items[key] = next;
  else delete syntax.items[key];
  syncSyntax();
  const style = next;
  queueSend(`t:${key}`, () => send({ type: 'setSyntax', changes: [{ langId: lang.id, itemId, style }] }));
}

/** Gives the tokens of the same kind in the other languages the style this one has. */
function useEverywhere(itemId: string): void {
  flushPending();
  const lang = currentLang();
  const syntax = S.syntax;
  const key = styleKey(lang?.id ?? '', itemId);
  const style = syntax?.items[key];
  const label = lang?.groups.flatMap((g) => g.items).find((i) => i.id === itemId)?.label;
  if (!syntax || !style || !label) return;
  const changes = sameKind(key).flatMap((other) => {
    const [langId, otherId] = other.split('/');
    return langId && otherId ? [{ langId, itemId: otherId, style }] : [];
  });
  for (const c of changes) syntax.items[styleKey(c.langId, c.itemId)] = c.style;
  send({ type: 'batch', label: `${label}: one style in all languages`, changes: { colors: {}, settings: {}, syntax: changes, custom: null } });
}

/** A click inside the popover. */
function onPopover(pop: HTMLElement, t: Element): void {
  const itemId = pop.dataset.item ?? '';
  const preset = t.closest<HTMLElement>('.tp-preset');
  if (preset) return setTokenStyle(itemId, { fg: preset.dataset.color ?? null });
  switch (t.closest<HTMLElement>('[data-tp]')?.dataset.tp) {
    case 'close':
      return closeTokenPopover();
    case 'reset':
      return setTokenStyle(itemId, null);
    case 'everywhere':
      return useEverywhere(itemId);
    case 'list':
      closeTokenPopover();
      return showTokenRow(itemId);
  }
}

function resetLanguage(): void {
  const lang = currentLang();
  const syntax = S.syntax;
  if (!lang || !syntax) return;
  const changes = lang.groups
    .flatMap((g) => g.items)
    .filter((i) => {
      const key = styleKey(lang.id, i.id);
      const pending = cancelPending(`t:${key}`);
      return pending || hasStyle(syntax.items[key]);
    })
    .map((i) => {
      delete syntax.items[styleKey(lang.id, i.id)];
      return { langId: lang.id, itemId: i.id, style: null };
    });
  if (!changes.length) return toast('Nothing to reset here');
  send({ type: 'batch', label: `${lang.title} reset to theme colors`, changes: { colors: {}, settings: {}, syntax: changes, custom: null } });
  syncSyntax();
}

/** A button of the page. */
function onAction(action: HTMLElement): void {
  const lang = currentLang();
  switch (action.dataset.action) {
    case 'reset-token':
      return setTokenStyle(action.closest<HTMLElement>('.row')?.dataset.item ?? '', null);
    case 'reset-lang':
      return resetLanguage();
    case 'take-theme':
      return lang && openTakeDialog('syntax', lang);
    case 'open-sample':
      if (lang) send({ type: 'openSample', langId: lang.id });
      return;
    case 'inspect': {
      const langId = lang?.id ?? S.catalog.languages[0]?.id;
      if (langId) send({ type: 'inspectScope', langId });
      return;
    }
    case 'add-custom': {
      const id = Date.now().toString(36);
      S.custom.push({ id, scope: '', fg: null, fontStyle: null });
      renderCustomRows();
      syncSyntax();
      $opt<HTMLInputElement>(`#custom-rows .custom-row[data-id="${id}"] .scope-input`)?.focus();
      return;
    }
    case 'delete-custom': {
      const id = action.closest<HTMLElement>('.row')?.dataset.id;
      S.custom = S.custom.filter((c) => c.id !== id);
      renderCustomRows();
      syncSyntax();
      return queueSend('custom', sendCustom, 0);
    }
  }
}

export function wireSyntax(): void {
  const root = $('#tab-syntax');
  const onColor = (ctl: HTMLElement, value: string | null): void => {
    const pop = ctl.closest<HTMLElement>('#tok-pop');
    if (pop) return setTokenStyle(pop.dataset.item ?? '', { fg: value || null });
    const row = ctl.closest<HTMLElement>('.row');
    if (!row) return;
    if (row.classList.contains('custom-row')) updateCustom(row.dataset.id ?? '', { fg: value || null });
    else setTokenStyle(row.dataset.item ?? '', { fg: value || null });
  };
  const onInput = (e: Event): void => {
    if (handleColorEvent(e, onColor)) return;
    const t = e.target;
    if (!(t instanceof HTMLInputElement)) return;
    if (t.dataset.filter) {
      S.filters.syntax = t.value;
      return applyFilter('syntax');
    }
    if (t.classList.contains('scope-input')) updateCustom(t.closest<HTMLElement>('.row')?.dataset.id ?? '', { scope: t.value });
  };
  root.addEventListener('input', onInput);
  root.addEventListener('change', onInput);

  root.addEventListener('click', (e) => {
    const t = targetOf(e);
    if (!t) return;
    const semBtn = t.closest<HTMLElement>('[data-semantic] button');
    if (semBtn) {
      if (!S.syntax) return;
      const v = semBtn.dataset.val;
      const value = v === '' ? null : v === 'true';
      S.syntax.semanticHighlighting.value = value;
      if (value !== null) S.syntax.semanticHighlighting.effective = value;
      syncSyntax();
      return send({ type: 'setSemanticHighlighting', value });
    }
    const styleBtn = t.closest<HTMLElement>('.style-btn');
    if (styleBtn) {
      const row = styleBtn.closest<HTMLElement>('.row, #tok-pop');
      const style = styleBtn.dataset.style ?? '';
      if (!row) return;
      if (row.classList.contains('custom-row')) {
        const c = S.custom.find((x) => x.id === row.dataset.id);
        return c && updateCustom(c.id, { fontStyle: toggleStyle(c.fontStyle, style) });
      }
      const itemId = row.dataset.item ?? '';
      const st = S.syntax?.items[styleKey(S.lang, itemId)];
      return setTokenStyle(itemId, { fontStyle: toggleStyle(st?.fontStyle ?? null, style) });
    }
    const fix = t.closest<HTMLElement>('[data-fix]')?.dataset.fix;
    const fixRow = t.closest<HTMLElement>('.row');
    if (fix && fixRow) return onColor(fixRow, fix);
    const tok = t.closest<HTMLElement>('.tok');
    if (tok) return openTokenPopover(tok);
    const pop = t.closest<HTMLElement>('#tok-pop');
    if (pop) return onPopover(pop, t);
    const action = t.closest<HTMLElement>('[data-action]');
    if (action) onAction(action);
  });

  // Hovering a token row highlights its tokens in the preview.
  // An open popover keeps its own tokens highlighted.
  root.addEventListener('mouseover', (e) => {
    const row = targetOf(e)?.closest<HTMLElement>('.token-row');
    const id = row?.dataset.item ?? $opt('#tok-pop')?.dataset.item ?? '';
    if (root.dataset.hover === id) return;
    root.dataset.hover = id;
    $$('.tok', root).forEach((s) => s.classList.toggle('hl', s.dataset.item === id));
  });
  // The popover closes on Esc or a click anywhere outside it (a click on another token opens that one).
  document.addEventListener('mousedown', (e) => {
    const t = targetOf(e);
    if ($opt('#tok-pop') && !t?.closest('#tok-pop, .tok')) closeTokenPopover();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $opt('#tok-pop')) closeTokenPopover();
  });
}
