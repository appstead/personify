import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, Customizations, MANAGED_KEYS, THEME } from '../src/core/customizations';
import { MAX_SETUPS, applyLook, captureLook, parseSetups, withSetup } from '../src/core/setups';
import { FakeConfig } from './fakes';
import type { Setup, SetupId } from '../src/core/setups';

const BG = 'editor.background';
const EMPTY = { colors: {}, settings: {}, textMateRules: [], semanticRules: {} };
const setup = (name: string, id = name): Setup => ({ id: id as SetupId, name, at: 1, theme: 'Dark+', base: EMPTY, themed: EMPTY, known: MANAGED_KEYS });

test('switching puts the theme, its colors and the plain settings where they were saved', async () => {
  const config = new FakeConfig();
  const c = new Customizations(config);
  await c.setTheme('Dark+');
  await c.setColors({ scope: 'user', theme: null }, { [BG]: '#111111' });
  await c.setColors({ scope: 'user', theme: 'Dark+' }, { [BG]: '#222222' });
  await c.setSettings({ scope: 'user', theme: null }, { 'editor.fontSize': 20 });
  const saved = JSON.parse(JSON.stringify([{ ...setup('Work'), ...captureLook(c, 'Dark+') }]));

  await c.setTheme('Light+');
  await c.setColors({ scope: 'user', theme: null }, { [BG]: null, 'editor.foreground': '#333333' });
  await c.setColors({ scope: 'user', theme: 'Light+' }, { [BG]: '#ffffff' });
  await c.setSettings({ scope: 'user', theme: null }, { 'editor.fontSize': 12, 'editor.lineHeight': 30 });
  await config.write(COLORS, { ...(config.read(COLORS, 'user') as object), 'my.own': '#abcdef' }, 'user');

  const [look] = parseSetups(saved);
  assert.ok(look);
  await applyLook(c, look, { withTheme: true });
  assert.equal(config.read(THEME, 'user'), 'Dark+');
  assert.deepEqual(config.read(COLORS, 'user'), { [BG]: '#111111', 'my.own': '#abcdef', '[Dark+]': { [BG]: '#222222' }, '[Light+]': { [BG]: '#ffffff' } });
  assert.equal(config.read('editor.fontSize', 'user'), 20);
  assert.equal(config.read('editor.lineHeight', 'user'), undefined);
});

test('without its theme the rest still applies, and its colors wait in their own block', async () => {
  const config = new FakeConfig();
  const c = new Customizations(config);
  await c.setTheme('Light+');
  await applyLook(c, { theme: 'Gone', base: { ...EMPTY, colors: { [BG]: '#111111' } }, themed: { ...EMPTY, colors: { [BG]: '#222222' } }, known: MANAGED_KEYS }, { withTheme: false });
  assert.equal(config.read(THEME, 'user'), 'Light+');
  assert.deepEqual(config.read(COLORS, 'user'), { [BG]: '#111111', '[Gone]': { [BG]: '#222222' } });
});

test('saving under a used name replaces that setup in place; names are sorted; a full list is refused', () => {
  const list = [setup('Evening'), setup('Work')].reduce<Setup[]>(withSetup, []);
  const next = withSetup(list, { ...setup('work', 'other'), theme: 'Light+' });
  assert.deepEqual(next.map((s) => [s.id, s.name, s.theme]), [['Evening', 'Evening', 'Dark+'], ['Work', 'work', 'Light+']]);
  const full = Array.from({ length: MAX_SETUPS }, (_, i) => setup(`s${i}`));
  assert.throws(() => withSetup(full, setup('one more')), /Delete one/);
  assert.equal(withSetup(full, setup('s3')).length, MAX_SETUPS);
});

test('malformed setups in storage are dropped', () => {
  assert.deepEqual(parseSetups('x'), []);
  assert.deepEqual(parseSetups([null, { id: 'a', name: 'n', at: 1 }, { ...setup('ok'), theme: 5 }]), [{ ...setup('ok'), theme: null }]);
});

test('a setup saved before a key joined the catalog leaves that key alone', async () => {
  const config = new FakeConfig();
  const c = new Customizations(config);
  await config.write('editor.wordWrap', 'on', 'user');
  await config.write('editor.lineHeight', 30, 'user');
  await config.write(COLORS, { [BG]: '#111111', 'editor.foreground': '#222222' }, 'user');
  const added = ['editor.wordWrap', BG];
  const [old] = parseSetups([{ ...setup('Old'), theme: null, known: MANAGED_KEYS.filter((k) => !added.includes(k)) }]);
  assert.ok(old);
  await applyLook(c, old, { withTheme: false });
  assert.deepEqual([...config.values.user], [['editor.wordWrap', 'on'], [COLORS, { [BG]: '#111111' }]]);
});
