import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, LANGUAGES, sampleText, textMateScopes } from '../src/catalog';
import { parseProfile, profileFile } from '../src/core/profile';
import { parseClientMessage, parsePrefs } from '../src/protocol';

test('parsePrefs falls back to user settings and all themes', () => {
  assert.deepEqual(parsePrefs(undefined), { scope: 'user', themeMode: 'all' });
  assert.deepEqual(parsePrefs({ scope: 'workspace', themeMode: 'nope' }), { scope: 'workspace', themeMode: 'all' });
});

test('parseClientMessage drops unknown messages and values of the wrong type', () => {
  assert.equal(parseClientMessage(null), null);
  assert.equal(parseClientMessage({ type: 'eval', code: '1' }), null);
  assert.deepEqual(parseClientMessage({ type: 'ready', extra: 1 }), { type: 'ready' });
  assert.deepEqual(parseClientMessage({ type: 'setSemanticHighlighting', value: 'yes' }), { type: 'setSemanticHighlighting', value: null });
  assert.deepEqual(parseClientMessage({ type: 'setSemanticHighlighting', value: false }), { type: 'setSemanticHighlighting', value: false });
  assert.deepEqual(parseClientMessage({ type: 'setColors', changes: { a: '#fff', b: '', c: 5 } }), { type: 'setColors', changes: { a: '#fff', b: null, c: null } });
  assert.deepEqual(parseClientMessage({ type: 'setSettings', changes: { a: 3, b: true, c: { x: 1 } } }), { type: 'setSettings', changes: { a: 3, b: true, c: null } });
  assert.deepEqual(parseClientMessage({ type: 'setSyntax', changes: [{ langId: 'go', itemId: 'x', style: { fg: '#f00' } }, { langId: 1 }] }), {
    type: 'setSyntax',
    changes: [{ langId: 'go', itemId: 'x', style: { fg: '#f00', fontStyle: null } }],
  });
  assert.equal(parseClientMessage({ type: 'openSample' }), null);
});

test('keybinding edits need a command, and the entry where they edit in place', () => {
  const remove = { type: 'kb', edit: { op: 'remove', entry: { index: 2, id: 'i' }, command: 'x' } };
  assert.deepEqual(parseClientMessage(remove), remove);
  assert.equal(parseClientMessage({ type: 'kb', edit: { ...remove.edit, entry: { index: -1, id: 'i' } } }), null);
  assert.equal(parseClientMessage({ type: 'kb', edit: { ...remove.edit, entry: { index: 2 } } }), null);
  assert.equal(parseClientMessage({ type: 'kb', edit: { op: 'update', command: 'x', key: 'a' } }), null);
  assert.equal(parseClientMessage({ type: 'kb', edit: { op: 'writeText', command: 'x' } }), null);
  assert.deepEqual(parseClientMessage({ type: 'kb', edit: { op: 'add', command: 'x', key: 'a', args: [1] } }), { type: 'kb', edit: { op: 'add', command: 'x', key: 'a', when: '', args: [1] } });
});

test('a profile round-trips; other files are rejected', () => {
  const state = { colors: { a: '#fff' }, settings: { 'editor.fontSize': 14 }, textMateRules: [{ name: 'personify:go/x', scope: ['source.go comment'], settings: { foreground: '#888888' } }], semanticRules: { 'type:go': { bold: true } } };
  const file = JSON.parse(JSON.stringify(profileFile({ state, keybindings: [{ key: 'a', command: 'x' }, { command: 'noKey' }], now: new Date(0), platform: 'win32' })));
  assert.equal(file.exportedAt, '1970-01-01T00:00:00.000Z');
  assert.deepEqual(parseProfile(file), { ...state, keybindings: [{ key: 'a', command: 'x' }], system: 'other' });
  assert.equal(parseProfile({ colors: {} }), null);
  assert.deepEqual(parseProfile({ personify: 1, colors: { a: 1 }, settings: 'x' }), { colors: {}, settings: {}, textMateRules: [], semanticRules: {}, keybindings: [], system: null });
});

test('catalog: keys are unique, and every token in a sample is an item of its language', () => {
  const keys = AREAS.flatMap((a) => a.groups.flatMap((g) => g.items.flatMap((i) => (i.kind === 'note' ? [] : [i.key]))));
  assert.equal(new Set(keys).size, keys.length);
  for (const lang of LANGUAGES) {
    const ids = new Set(lang.groups.flatMap((g) => g.items.map((i) => i.id)));
    const used = lang.sample.flatMap((line) => [...line.matchAll(/⟦([^¦]*)¦/g)].map((m) => m[1]));
    assert.deepEqual(used.filter((id) => !ids.has(id ?? '')), [], lang.id);
    assert.ok(!sampleText(lang).includes('⟦'));
  }
  const jsts = LANGUAGES[0];
  const item = jsts?.groups[0]?.items[0];
  assert.ok(jsts && item);
  assert.deepEqual(textMateScopes(jsts, item).slice(0, 2), [`source.js ${item.scopes[0]}`, `source.ts ${item.scopes[0]}`]);
});

test('import and snapshot messages carry only what they need', () => {
  assert.deepEqual(parseClientMessage({ type: 'importApply', replace: 'yes', convert: true, shortcuts: [0, 'x', -1, 2] }), { type: 'importApply', replace: false, convert: true, shortcuts: [0, 2] });
  assert.deepEqual(parseClientMessage({ type: 'importCancel', file: 'x' }), { type: 'importCancel' });
  assert.deepEqual(parseClientMessage({ type: 'restoreSnapshot', id: 'abc' }), { type: 'restoreSnapshot', id: 'abc' });
  assert.equal(parseClientMessage({ type: 'restoreSnapshot', id: '' }), null);
  assert.equal(parseClientMessage({ type: 'restoreSnapshot' }), null);
});

test('a batch keeps only well-formed changes, and an undo may name its step', () => {
  assert.deepEqual(parseClientMessage({ type: 'batch', label: 'Reset', changes: { colors: { a: null }, settings: { b: {} }, syntax: [{}], custom: 1 } }), {
    type: 'batch',
    label: 'Reset',
    changes: { colors: { a: null }, settings: { b: null }, syntax: [], custom: null },
  });
  assert.deepEqual(parseClientMessage({ type: 'undo', id: 3 }), { type: 'undo', id: 3 });
  assert.deepEqual(parseClientMessage({ type: 'undo', id: 'x' }), { type: 'undo', id: null });
});
