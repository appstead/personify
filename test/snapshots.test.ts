import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Customizations } from '../src/core/customizations';
import { FakeConfig } from './fakes';
import { parseSnapshots, snapshotInfo, withNamed, withSnapshot } from '../src/core/snapshots';
import type { SnapshotId, SnapshotRecord } from '../src/core/snapshots';

const snap = (id: string, at: number): SnapshotRecord => ({
  id: id as SnapshotId,
  at,
  reason: `Before ${id}`,
  named: false,
  theme: null,
  settings: { user: { 'editor.fontSize': 14 }, workspace: {}, keys: ['editor.fontSize'], project: 'file:///a' },
  keybindings: { file: '/k.json', text: '[]' },
});

test('a new snapshot goes first and the oldest fall off past the limit', () => {
  let list: SnapshotRecord[] = [];
  for (let i = 1; i <= 4; i++) list = withSnapshot(list, snap(`s${i}`, i), 3);
  assert.deepEqual(
    list.map((s) => s.id),
    ['s4', 's3', 's2']
  );
  assert.deepEqual(snapshotInfo(list.slice(0, 1)), [{ id: 's4', at: 4, reason: 'Before s4', named: false }]);
});

test('stored snapshots survive a round trip through JSON, and malformed ones are dropped', () => {
  const stored: unknown = JSON.parse(JSON.stringify([snap('ok', 1), { id: 'no-settings', at: 2, reason: 'x' }, { id: 'bad-time', at: 'now', reason: 'x', settings: {} }, null]));
  assert.deepEqual(parseSnapshots(stored), [snap('ok', 1)]);
  assert.deepEqual(parseSnapshots('nope'), []);
});

test('a snapshot without readable keybindings keeps its settings', () => {
  const [s] = parseSnapshots([{ id: 'a', at: 1, reason: 'r', settings: { user: { x: 1 } }, keybindings: { file: '/k.json' } }]);
  assert.deepEqual(s?.settings.user, { x: 1 });
  assert.deepEqual(s?.settings.workspace, {});
  assert.equal(s?.keybindings, null);
});

test("the user's own snapshots are not pushed out, and are refused rather than dropped when there are too many", () => {
  const mine = { ...snap('mine', 0), named: true };
  let list = withNamed([], mine);
  for (let i = 1; i <= 4; i++) list = withSnapshot(list, snap(`s${i}`, i), 3);
  assert.deepEqual(list.map((s) => s.id), ['s4', 's3', 's2', 'mine']);
  assert.throws(() => withNamed(list, { ...snap('more', 9), named: true }, 1), /Delete one/);
});

test('a snapshot of an older version has no theme, which is not the same as an unset one', () => {
  const { theme: _theme, named: _named, ...old } = snap('old', 1);
  const stored: unknown = JSON.parse(JSON.stringify([old, { ...snap('unset', 2), theme: { value: null } }, { ...snap('set', 3), theme: { value: 'Dark+' } }]));
  assert.deepEqual(parseSnapshots(stored).map((s) => s.theme), [null, { value: null }, { value: 'Dark+' }]);
});

test('a snapshot of 0.2.0 leaves alone the settings that version did not know, and the workspace', async () => {
  const config = new FakeConfig();
  const c = new Customizations(config);
  await config.write('editor.wordWrap', 'on', 'user');
  await config.write('editor.lineHeight', 30, 'user');
  await config.write('editor.fontSize', 18, 'workspace');
  const [old] = parseSnapshots([{ id: 'a', at: 1, reason: 'r', settings: { user: { 'editor.fontSize': 14 }, workspace: { 'editor.fontSize': 11 } }, keybindings: null }]);
  assert.ok(old);
  await c.restoreSnapshot(old.settings);
  assert.deepEqual([...config.values.user], [['editor.wordWrap', 'on'], ['editor.fontSize', 14]]);
  assert.equal(config.read('editor.fontSize', 'workspace'), 18);
});
