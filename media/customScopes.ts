// Custom scopes: the rules for TextMate scopes the user types.
import { hasStyle } from '../src/core/style.js';
import { colorControl, setColorCtl } from './colorControl.js';
import { syncContrast } from './contrast.js';
import { $, $$, $opt, esc } from './dom.js';
import { S, queueSend, send } from './state.js';
import { styleToggles, syncStyleButtons, tokenOnEditor } from './tokenStyle.js';

export function customHtml(): string {
  return `
    <div class="content-head">
      <div>
        <h2>Custom scopes</h2><p>Style any TextMate scope, in any language. The inspector shows the scopes of the token under your cursor.</p>
        <div class="chip-row"><span class="meta-chip">Writes to <b>editor.tokenColorCustomizations › textMateRules</b></span><span class="meta-chip">Rules <b data-changed="custom"></b></span></div>
      </div>
      <div class="actions">
        <button class="btn secondary" data-action="inspect">⌖ Inspect token</button>
        <button class="btn" data-action="add-custom">+ Add rule</button>
      </div>
    </div>
    <section class="card"><h3>Rules</h3><div class="rows" id="custom-rows"></div></section>
    <section class="card help">
      <h3>How scopes match</h3>
      <ul class="scope-help">
        <li><span class="scope-chip">comment</span> every comment, in any language</li>
        <li><span class="scope-chip">comment</span><span class="scope-chip">string</span> written <code>comment, string</code>: a comma means “or”</li>
        <li><span class="scope-chip">source.go<i> › </i>comment</span> written <code>source.go comment</code>: a space means “inside”, here comments in Go files only</li>
      </ul>
      <h3>How to find a scope</h3>
      <ol>
        <li>Put the cursor on a token in any file and click <b>⌖ Inspect token</b>: VS Code opens its scope inspector.</li>
        <li>Copy a line from its <b>textmate scopes</b> list, e.g. <code>keyword.control.flow.ts</code>, and paste it here.</li>
      </ol>
    </section>`;
}

export function renderCustomRows(): void {
  const box = $opt('#custom-rows');
  if (!box) return;
  box.innerHTML = S.custom.length
    ? S.custom
        .map(
          (c) => `<div class="row custom-row" data-id="${esc(c.id)}">
            <div class="row-label">
              <input type="text" class="text scope-input" list="scope-list" placeholder="e.g. source.go comment, markup.heading" spellcheck="false" value="${esc(c.scope)}" aria-label="TextMate scopes">
              <div class="scope-line"><span class="scope-chips"></span><span class="scope-hint"></span></div>
            </div>
            <div class="row-control">${colorControl()}${styleToggles()}</div>
            <button class="icon-btn reset" data-action="delete-custom" title="Delete rule">✕</button>
          </div>`
        )
        .join('')
    : `<div class="empty-state">
        <div class="empty-title">No custom rules yet</div>
        <div class="actions center"><button class="btn" data-action="add-custom">+ Add rule</button><button class="btn secondary" data-action="inspect">⌖ Inspect a token first</button></div>
      </div>`;
  syncCustom();
}

/** A rule's scopes as chips: a comma starts another scope, a space means "inside". */
const scopeChips = (scope: string): string =>
  scope
    .split(',')
    .map((s) => s.trim().split(/\s+/).filter(Boolean))
    .filter((parts) => parts.length)
    .map((parts) => `<span class="scope-chip">${parts.map(esc).join('<i> › </i>')}</span>`)
    .join('');

export function syncCustom(): void {
  for (const row of $$('#custom-rows .custom-row')) {
    const c = S.custom.find((x) => x.id === row.dataset.id);
    if (!c) continue;
    const scope = $<HTMLInputElement>('.scope-input', row);
    if (document.activeElement !== scope) scope.value = c.scope;
    setColorCtl($opt('.color-ctl', row), c.fg);
    syncStyleButtons(row, c.fontStyle);
    syncContrast(row, tokenOnEditor({ own: c.fg, inherited: null, comment: c.scope.includes('comment') }));
    row.classList.toggle('modified', hasStyle(c));
    row.classList.toggle('incomplete', !c.scope.trim() || !hasStyle(c));
    $('.scope-chips', row).innerHTML = scopeChips(c.scope);
    // Rules without a scope or a style are not written, so say which part is missing.
    $('.scope-hint', row).textContent = !c.scope.trim() ? 'Type a scope, or pick one from the list' : !hasStyle(c) ? 'Pick a color or a style to save this rule' : '';
  }
}

export function updateCustom(id: string, patch: Partial<CustomRule>): void {
  const c = S.custom.find((x) => x.id === id);
  if (!c) return;
  Object.assign(c, patch);
  syncCustom();
  queueSend('custom', sendCustom, 400);
}

export const sendCustom = (): void => send({ type: 'setCustom', list: S.custom.map(({ id, scope, fg, fontStyle }) => ({ id, scope, fg, fontStyle })) });

export function mergeCustom(server: CustomRule[]): void {
  if (S.pending.has('custom')) return;
  const ids = new Set(server.map((c) => c.id));
  const drafts = S.custom.filter((c) => !ids.has(c.id) && (!c.scope.trim() || !hasStyle(c)));
  S.custom = [...server, ...drafts];
}
