import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMissing, applyEdit, buildRows, entryId, humanize, parseDefaultKeybindings, parseKeybindings } from '../src/core/keybindings';
import { normalizeKey } from '../src/core/keys';
import type { JsonObject } from '../src/core/json';
import type { EntryRef, KeybindingEdit } from '../src/core/types';

const apply = (text: string, edit: KeybindingEdit): unknown[] | null => parseKeybindings(applyEdit(text, parseKeybindings(text) ?? [], edit));

/** The entry at `index` of `text`, as the panel knows it. */
const ref = (text: string, index: number): EntryRef => ({ index, id: entryId((parseKeybindings(text) ?? [])[index] as JsonObject) });

test('normalizeKey ignores modifier order and case', () => {
  assert.equal(normalizeKey('Shift+Cmd+P'), normalizeKey('cmd+shift+p'));
  assert.equal(normalizeKey(' cmd+k  shift+cmd+s '), 'cmd+k cmd+shift+s');
});

test('humanize turns a command id into a title', () => {
  assert.equal(humanize('workbench.action.files.saveAll'), 'Files: Save All');
  assert.equal(humanize('editor.action.formatDocument'), 'Format Document');
  assert.equal(humanize('git.commit_staged'), 'Git: Commit staged');
});

test('parseKeybindings accepts comments and trailing commas, and rejects broken JSON', () => {
  assert.deepEqual(parseKeybindings('// mine\n[{ "key": "a", "command": "x" },]'), [{ key: 'a', command: 'x' }]);
  assert.equal(parseKeybindings('[{ "key": '), null);
  assert.equal(parseKeybindings('{}'), null);
});

test('default keybindings: shortcuts with a key and command, and the commands listed without one', () => {
  const text = '[\n{ "key": "cmd+s", "command": "save" },\n{ "key": "cmd+p" },\n{ "key": "f1", "command": "help", "when": "x", "args": 1 }\n]\n// Here are other available commands:\n// - workbench.action.zoomIn\n//  - git.sync\n';
  const { list, unbound } = parseDefaultKeybindings(text);
  assert.deepEqual(list, [
    { key: 'cmd+s', command: 'save', when: '', args: undefined },
    { key: 'f1', command: 'help', when: 'x', args: 1 },
  ]);
  assert.deepEqual(unbound, ['workbench.action.zoomIn', 'git.sync']);
});

test('buildRows marks switched-off defaults and lists the user entries that have a key', () => {
  const defaults = [
    { key: 'cmd+s', command: 'save', when: '', args: undefined },
    { key: 'cmd+p', command: 'quickOpen', when: 'editorFocus', args: undefined },
  ];
  const user = [{ key: 'Shift+Cmd+P', command: '-quickOpen' }, { key: 'cmd+k', command: 'mine', when: 'x' }, { command: 'noKey' }, 'junk'];
  const rows = buildRows({ defaults, user, title: (id) => id.toUpperCase() });
  assert.deepEqual(
    rows.map((r) => [r.id, r.source, r.command, r.title, r.source === 'default' ? r.removal : r.entry.index]),
    [
      ['d0', 'default', 'save', 'SAVE', null],
      ['d1', 'default', 'quickOpen', 'QUICKOPEN', null],
      ['u1', 'user', 'mine', 'MINE', 1],
    ]
  );
  const removed = buildRows({ defaults, user: [{ key: 'cmd+p', command: '-quickOpen' }], title: (id) => id });
  assert.equal(removed[1]?.removal?.index, 0);
});

test('add, disable and replace append entries; when and args only when set', () => {
  assert.deepEqual(apply('[]', { op: 'add', command: 'x', key: 'cmd+1', when: '', args: undefined }), [{ key: 'cmd+1', command: 'x' }]);
  assert.deepEqual(apply('[]', { op: 'add', command: 'x', key: 'cmd+1', when: 'w', args: { a: 1 } }), [{ key: 'cmd+1', command: 'x', when: 'w', args: { a: 1 } }]);
  assert.deepEqual(apply('[]', { op: 'disableDefault', command: 'x', key: 'cmd+1', when: '' }), [{ key: 'cmd+1', command: '-x' }]);
  assert.deepEqual(apply('[]', { op: 'replaceDefault', command: 'x', oldKey: 'cmd+1', oldWhen: 'w', key: 'cmd+2', when: '', args: undefined }), [
    { key: 'cmd+1', command: '-x', when: 'w' },
    { key: 'cmd+2', command: 'x' },
  ]);
});

test('update, remove and restore keep the comments and check the entry did not move', () => {
  const text = '[\n  // keep me\n  { "key": "a", "command": "x", "when": "w" },\n  { "key": "b", "command": "-y" }\n]';
  const updated = applyEdit(text, parseKeybindings(text) ?? [], { op: 'update', entry: ref(text, 0), command: 'x', key: 'c', when: '', args: undefined });
  assert.match(updated, /\/\/ keep me/);
  assert.deepEqual(parseKeybindings(updated), [{ key: 'c', command: 'x' }, { key: 'b', command: '-y' }]);
  assert.deepEqual(apply(text, { op: 'remove', entry: ref(text, 0), command: 'x' }), [{ key: 'b', command: '-y' }]);
  assert.deepEqual(apply(text, { op: 'restore', entry: ref(text, 1), command: 'y' }), [{ key: 'a', command: 'x', when: 'w' }]);
  assert.throws(() => applyEdit(text, parseKeybindings(text) ?? [], { op: 'remove', entry: { ...ref(text, 0), index: 1 }, command: 'x' }), /changed outside Personify/);
});

test('an edit never lands on another shortcut of the same command', () => {
  const text = '[{"key":"a","command":"x"},{"key":"b","command":"x"},{"key":"c","command":"-y"},{"key":"d","command":"-y"}]';
  const remove: KeybindingEdit = { op: 'remove', entry: ref(text, 0), command: 'x' };
  const once = applyEdit(text, parseKeybindings(text) ?? [], remove);
  assert.throws(() => apply(once, remove), /changed outside Personify/);
  assert.throws(() => apply(once, { ...remove, op: 'update', key: 'z', when: '', args: undefined }), /changed outside Personify/);
  assert.throws(() => apply(once, { op: 'restore', entry: ref(text, 2), command: 'y' }), /changed outside Personify/);
  assert.deepEqual(apply(once, { ...remove, entry: ref(once, 0) }), [{ key: 'c', command: '-y' }, { key: 'd', command: '-y' }]);
});

test('resetCommand drops every entry of a command and its removals', () => {
  const text = JSON.stringify([{ key: 'a', command: 'x' }, { key: 'b', command: 'y' }, { key: 'c', command: '-x' }], null, 2);
  assert.deepEqual(apply(text, { op: 'resetCommand', command: 'x' }), [{ key: 'b', command: 'y' }]);
});

test('removing the last entry of a one-line file leaves valid JSON', () => {
  const text = JSON.stringify([{ key: 'a', command: 'x' }, { key: 'b', command: 'y' }, { key: 'c', command: '-x' }]);
  assert.deepEqual(apply(text, { op: 'resetCommand', command: 'x' }), [{ key: 'b', command: 'y' }]);
  assert.deepEqual(apply(text, { op: 'restore', entry: ref(text, 2), command: 'x' }), [{ key: 'a', command: 'x' }, { key: 'b', command: 'y' }]);
  const oneLine = '[{"key":"a","command":"x"},{"key":"b","command":"y"}] // mine';
  assert.deepEqual(apply(oneLine, { op: 'remove', entry: ref(oneLine, 1), command: 'y' }), [{ key: 'a', command: 'x' }]);
});

test('a removal switches off the user entries above it, not the ones after it', () => {
  const user = [{ key: 'cmd+j', command: 'x' }, { key: 'shift+cmd+j', command: '-x' }, { key: 'Cmd+Shift+J', command: 'x' }, { command: '-y' }];
  const rows = buildRows({ defaults: [{ key: 'cmd+y', command: 'y', when: 'a', args: undefined }], user, title: (id) => id });
  assert.deepEqual(
    rows.map((r) => [r.id, r.removal?.index ?? null]),
    [
      ['d0', 3],
      ['u0', null],
      ['u2', null],
    ]
  );
  const before = buildRows({ defaults: [], user: [{ key: 'shift+cmd+j', command: 'x' }, { key: 'cmd+shift+j', command: '-x' }], title: (id) => id });
  assert.equal(before[0]?.removal?.index, 1);
});

test('addMissing appends only the entries the file does not have, each once', () => {
  const text = '[\n  { "key": "a", "command": "x" }\n]';
  const { text: next, added } = addMissing(text, parseKeybindings(text) ?? [], [{ key: 'a', command: 'x' }, { key: 'b', command: 'y', args: 1 }, { key: 'b', command: 'y', args: 1 }]);
  assert.equal(added, 1);
  assert.deepEqual(parseKeybindings(next), [{ key: 'a', command: 'x' }, { key: 'b', command: 'y', args: 1 }]);
});

test('changing a shortcut writes its arguments only when they change', () => {
  const text = '[{ "key": "a", "command": "x", "args": { /* mine */ "to":  "down" } }]';
  const update = (args: unknown): string => applyEdit(text, parseKeybindings(text) ?? [], { op: 'update', entry: ref(text, 0), command: 'x', key: 'b', when: '', args });
  assert.match(update({ to: 'down' }), /"args": \{ \/\* mine \*\/ "to": {2}"down" \}/);
  assert.deepEqual(parseKeybindings(update({ to: 'up' })), [{ key: 'b', command: 'x', args: { to: 'up' } }]);
  assert.deepEqual(parseKeybindings(update(undefined)), [{ key: 'b', command: 'x' }]);
});
