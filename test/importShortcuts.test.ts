import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importShortcuts, importedEntry } from '../src/core/importShortcuts';
import { buildRows } from '../src/core/keybindings';
import { parseProfile } from '../src/core/profile';
import type { JsonObject } from '../src/core/json';
import type { KeySystem } from '../src/core/keys';

const title = (id: string): string => id.toUpperCase();
const defaults = [{ key: 'ctrl+s', command: 'save', when: '', args: undefined }];
const user = [{ key: 'Shift+Ctrl+K', command: 'mine' }];
const run = (entries: JsonObject[], convertTo: KeySystem | null = null) =>
  importShortcuts({ entries, convertTo, user, rows: buildRows({ defaults, user, title }), title }).map((s) => [s.key, s.status, s.by, s.suggested]);

test('each shortcut says whether it is new, already there, or takes the keys of another command', () => {
  assert.deepEqual(run([{ key: 'f5', command: 'x' }, { key: 'ctrl+shift+k', command: 'mine' }, { key: 'ctrl+s', command: 'x' }, { key: 'ctrl+shift+k', command: 'x' }]), [
    ['f5', 'new', null, true],
    ['ctrl+shift+k', 'present', null, false],
    ['ctrl+s', 'taken', 'SAVE', true],
    ['ctrl+shift+k', 'taken', 'MINE', false],
  ]);
});

test('converted keys are compared with what is there, and guesses are left to the user', () => {
  assert.deepEqual(run([{ key: 'cmd+shift+k', command: 'mine' }, { key: 'cmd+j', command: 'a' }, { key: 'ctrl+j', command: 'b' }, { key: 'ctrl+cmd+f', command: 'c' }], 'other'), [
    ['ctrl+shift+k', 'present', null, false],
    ['ctrl+j', 'unclear', null, false],
    ['ctrl+j', 'unclear', null, false],
    ['ctrl+f', 'unclear', null, false],
  ]);
});

test('an entry that switches a shortcut off is shown as such, with its args and when', () => {
  const [off, args] = importShortcuts({ entries: [{ key: 'ctrl+s', command: '-save' }, { key: 'f6', command: 'x', when: 'w', args: { a: 1 } }], convertTo: null, user, rows: buildRows({ defaults, user, title }), title });
  assert.deepEqual([off?.off, off?.command, off?.status], [true, 'save', 'new']);
  assert.deepEqual([args?.when, args?.args], ['w', '{"a":1}']);
});

test('only the key of an entry is converted', () => {
  const entry = { key: 'cmd+j', command: 'x', when: 'w', args: [1] };
  assert.deepEqual(importedEntry(entry, 'other'), { ...entry, key: 'ctrl+j' });
  assert.equal(importedEntry(entry, null), entry);
});

test('the system of an older file is known only from a Cmd key', () => {
  const system = (key: string, platform?: string) => parseProfile({ personify: 1, platform, keybindings: [{ key, command: 'x' }] })?.system;
  assert.equal(system('cmd+k'), 'mac');
  assert.equal(system('ctrl+k'), null);
  assert.equal(system('ctrl+k', 'darwin'), 'mac');
  assert.equal(system('cmd+k', 'linux'), 'other');
});
