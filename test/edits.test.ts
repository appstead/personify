import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, Customizations } from '../src/core/customizations';
import { Edits } from '../src/core/edits';
import { applyEdit } from '../src/core/keybindings';
import { KeybindingsFile } from '../src/core/keybindingsFile';
import { FakeConfig, FakeFs } from './fakes';
import type { Target } from '../src/core/types';

const USER: Target = { scope: 'user', theme: null };
const DARK: Target = { scope: 'user', theme: 'Dark+' };
const FILE = '/u/keybindings.json';

function setup() {
  const config = new FakeConfig();
  const fs = new FakeFs();
  const settings = new Customizations(config);
  const keybindings = new KeybindingsFile(fs, () => FILE);
  const clock = { now: 0 };
  const edits = new Edits({ settings, keybindings, now: () => clock.now });
  const color = (value: string | null, target = USER) => edits.run({ label: 'Background', group: 'bg' }, () => settings.setColors(target, { 'editor.background': value }));
  return { config, fs, settings, keybindings, clock, edits, color };
}

test('undo puts back the value an edit replaced, not the theme default', async () => {
  const { config, clock, edits, color } = setup();
  await color('#111111');
  clock.now = 5000;
  await color('#222222');
  assert.equal((await edits.undo())?.label, 'Background');
  assert.deepEqual(config.read(COLORS, 'user'), { 'editor.background': '#111111' });
  await edits.undo();
  assert.equal(config.read(COLORS, 'user'), undefined);
  assert.equal(await edits.undo(), null);
});

test('undo works in the theme block where the edit was made and leaves the rest of the setting alone', async () => {
  const { config, edits, color } = setup();
  await config.write(COLORS, { 'my.own': '#123456' }, 'user');
  await color('#111111', DARK);
  await edits.undo();
  assert.deepEqual(config.read(COLORS, 'user'), { 'my.own': '#123456' });
});

test('an edit of settings and keybindings.json is one step', async () => {
  const { config, fs, settings, keybindings, edits } = setup();
  fs.files.set(FILE, '// mine\n[]');
  await edits.run({ label: 'Import' }, async () => {
    await settings.setSettings(USER, { 'editor.fontSize': 20 });
    await settings.setColors(USER, { 'editor.background': '#111111' });
    await keybindings.update(({ text, list }) => applyEdit(text, list, { op: 'add', command: 'x', key: 'a', when: '', args: undefined }));
    await keybindings.update(({ text, list }) => applyEdit(text, list, { op: 'add', command: 'y', key: 'b', when: '', args: undefined }));
  });
  await edits.undo();
  assert.equal(config.read('editor.fontSize', 'user'), undefined);
  assert.equal(config.read(COLORS, 'user'), undefined);
  assert.equal(fs.files.get(FILE), '// mine\n[]');
  assert.equal(edits.next, null);
});

test('a value changed outside Personify is not overwritten, and the steps under it stay reachable', async () => {
  const { config, clock, edits, color } = setup();
  await color('#111111');
  clock.now = 5000;
  await edits.run({ label: 'Font size' }, () => new Customizations(config).setSettings(USER, { 'editor.fontSize': 1 }));
  assert.equal(edits.next?.label, 'Background', 'an edit that wrote nothing through the journal is not a step');
  await color('#222222');
  await config.write(COLORS, { 'editor.background': '#by-hand' }, 'user');
  await assert.rejects(edits.undo());
  assert.deepEqual(config.read(COLORS, 'user'), { 'editor.background': '#by-hand' });
  await config.write(COLORS, { 'editor.background': '#111111' }, 'user');
  assert.equal((await edits.undo())?.label, 'Background');
});

test('a step of settings and keybindings.json is undone as a whole or not at all', async () => {
  const importing = async () => {
    const s = setup();
    s.fs.files.set(FILE, '[]');
    await s.color('#111111');
    await s.edits.run({ label: 'Import' }, async () => {
      await s.settings.setSettings(USER, { 'editor.fontSize': 20 });
      await s.keybindings.update(({ text, list }) => applyEdit(text, list, { op: 'add', command: 'x', key: 'a', when: '', args: undefined }));
    });
    return s;
  };

  const file = await importing();
  file.fs.files.set(FILE, '[{ "key": "z", "command": "mine" }]');
  await assert.rejects(file.edits.undo(), /keybindings.json was changed/);
  assert.equal(file.config.read('editor.fontSize', 'user'), 20);
  assert.equal((await file.edits.undo())?.label, 'Background');

  const setting = await importing();
  const written = setting.fs.files.get(FILE);
  await setting.config.write('editor.fontSize', 30, 'user');
  await assert.rejects(setting.edits.undo(), /editor.fontSize was changed/);
  assert.equal(setting.fs.files.get(FILE), written);
});

test('what a failed edit had already written can be undone', async () => {
  const { config, settings, edits } = setup();
  const failing = edits.run({ label: 'Import' }, async () => {
    await settings.setSettings(USER, { 'editor.fontSize': 20 });
    throw new Error('no');
  });
  await assert.rejects(failing);
  await edits.undo();
  assert.equal(config.read('editor.fontSize', 'user'), undefined);
});

test('an undo that names a step does nothing once another edit came after it', async () => {
  const { edits, clock, color } = setup();
  await color('#111111');
  const id = edits.next?.id ?? -1;
  clock.now = 5000;
  await color('#222222');
  assert.equal(await edits.undo(id), null);
  assert.notEqual(edits.next, null);
});

test('edits run in the order they were made', async () => {
  const { edits } = setup();
  const log: string[] = [];
  const slow = edits.run({ label: 'a' }, async () => {
    await new Promise((r) => setTimeout(r, 5));
    log.push('a');
  });
  const quick = edits.run({ label: 'b' }, async () => void log.push('b'));
  await Promise.all([slow, quick]);
  assert.deepEqual(log, ['a', 'b']);
});
