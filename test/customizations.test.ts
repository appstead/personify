import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, Customizations, SEMANTIC, SEMANTIC_ENABLED, THEME, TOKENS } from '../src/core/customizations';
import { FakeConfig } from './fakes';
import type { Target } from '../src/core/types';

const USER: Target = { scope: 'user', theme: null };
const DARK: Target = { scope: 'user', theme: 'Dark+' };

function setup(): { config: FakeConfig; c: Customizations } {
  const config = new FakeConfig();
  return { config, c: new Customizations(config) };
}

test('colors go under "[Theme]" for one theme, and the block goes away when emptied', async () => {
  const { config, c } = setup();
  await c.setColors(DARK, { 'sideBar.background': '#111111' });
  assert.deepEqual(config.read(COLORS, 'user'), { '[Dark+]': { 'sideBar.background': '#111111' } });
  assert.deepEqual(c.appearanceState(DARK).colors, { 'sideBar.background': '#111111' });
  assert.deepEqual(c.appearanceState(USER).colors, {});
  await c.setColors(DARK, { 'sideBar.background': null });
  assert.equal(config.read(COLORS, 'user'), undefined);
});

test('settings report their own, effective and default values; null or empty removes them', async () => {
  const { config, c } = setup();
  config.defaults.set('editor.fontSize', 12);
  await c.setSettings(USER, { 'editor.fontSize': 14, 'editor.fontFamily': '' });
  assert.deepEqual(c.appearanceState(USER).settings['editor.fontSize'], { value: 14, effective: 14, def: 12 });
  assert.equal(config.read('editor.fontFamily', 'user'), undefined);
  await c.setSettings(USER, { 'editor.fontSize': null });
  assert.deepEqual(c.appearanceState(USER).settings['editor.fontSize'], { value: null, effective: 12, def: 12 });
});

test('a token style writes a TextMate rule and semantic rules, and reads back; reset removes both', async () => {
  const { config, c } = setup();
  await c.setSyntax(USER, [{ langId: 'jsts', itemId: 'fn.decl', style: { fg: '#ff0000', fontStyle: 'bold' } }]);
  const tokens = config.read(TOKENS, 'user') as { textMateRules: { name: string; scope: string[]; settings: unknown }[] };
  assert.equal(tokens.textMateRules[0]?.name, 'personify:jsts/fn.decl');
  assert.ok(tokens.textMateRules[0]?.scope.includes('source.ts meta.definition.function entity.name.function'));
  assert.deepEqual(tokens.textMateRules[0]?.settings, { foreground: '#ff0000', fontStyle: 'bold' });
  const semantic = config.read(SEMANTIC, 'user') as { rules: Record<string, unknown> };
  assert.deepEqual(semantic.rules['function.declaration:typescript'], { foreground: '#ff0000', bold: true, italic: false, underline: false, strikethrough: false });
  assert.deepEqual(c.syntaxState(USER).items, { 'jsts/fn.decl': { fg: '#ff0000', fontStyle: 'bold' } });

  await c.setSyntax(USER, [{ langId: 'jsts', itemId: 'fn.decl', style: null }]);
  assert.equal(config.read(TOKENS, 'user'), undefined);
  assert.equal(config.read(SEMANTIC, 'user'), undefined);
});

test('an empty fontStyle is a style of its own: it clears the theme italic', async () => {
  const { config, c } = setup();
  await c.setSyntax(USER, [{ langId: 'jsts', itemId: 'kw.flow', style: { fg: null, fontStyle: '' } }]);
  const tokens = config.read(TOKENS, 'user') as { textMateRules: { settings: unknown }[] };
  assert.deepEqual(tokens.textMateRules[0]?.settings, { fontStyle: '' });
});

test('custom rules replace each other, skip drafts, and leave hand-written rules alone', async () => {
  const { config, c } = setup();
  await config.write(TOKENS, { textMateRules: [{ scope: 'comment', settings: { foreground: '#888888' } }] }, 'user');
  await c.setCustom(USER, [
    { id: 'a', scope: 'source.go comment, string', fg: '#00ff00', fontStyle: null },
    { id: 'draft', scope: '', fg: '#00ff00', fontStyle: null },
  ]);
  assert.deepEqual(c.syntaxState(USER).custom, [{ id: 'a', scope: 'source.go comment, string', fg: '#00ff00', fontStyle: null }]);
  await c.setCustom(USER, []);
  assert.deepEqual(config.read(TOKENS, 'user'), { textMateRules: [{ scope: 'comment', settings: { foreground: '#888888' } }] });
});

test('export then import with replace restores exactly what Personify wrote', async () => {
  const { config, c } = setup();
  await c.setColors(USER, { 'sideBar.background': '#111111' });
  await c.setSettings(USER, { 'editor.fontSize': 15 });
  await c.setSyntax(USER, [{ langId: 'jsts', itemId: 'fn.decl', style: { fg: '#ff0000', fontStyle: null } }]);
  const exported = c.exportState(USER);

  await c.setColors(USER, { 'sideBar.foreground': '#222222' });
  await c.importState(USER, exported, { replace: true });
  assert.deepEqual(c.exportState(USER), exported);
  assert.equal(config.read('editor.fontSize', 'user'), 15);
});

test('import with merge keeps what the profile does not mention; resetAll keeps what is not in the catalog', async () => {
  const { config, c } = setup();
  await config.write(COLORS, { 'editor.background': '#000000', 'my.own': '#123456' }, 'user');
  await c.importState(USER, { colors: { 'sideBar.background': '#111111' }, settings: {}, textMateRules: [], semanticRules: {} }, { replace: false });
  assert.deepEqual(config.read(COLORS, 'user'), { 'editor.background': '#000000', 'my.own': '#123456', 'sideBar.background': '#111111' });
  await c.resetAll(USER);
  assert.deepEqual(config.read(COLORS, 'user'), { 'my.own': '#123456' });
});

test('restoreSnapshot puts back both levels, and skips the workspace when none is open', async () => {
  const { config, c } = setup();
  await config.write('editor.fontSize', 13, 'user');
  const snap = c.snapshot();
  await c.setSettings(USER, { 'editor.fontSize': 20 });
  await config.write('editor.fontSize', 18, 'workspace');
  config.openProject = null;
  await c.restoreSnapshot(snap);
  assert.equal(config.read('editor.fontSize', 'user'), 13);
  assert.equal(config.read('editor.fontSize', 'workspace'), 18);
});

test('restoreSnapshot leaves the workspace of another project alone, whether the snapshot had a project or not', async () => {
  for (const takenIn of ['file:///a', null]) {
    const { config, c } = setup();
    config.openProject = takenIn;
    await config.write(COLORS, { 'titleBar.activeBackground': '#aa0000' }, 'workspace');
    const snap = c.snapshot();
    config.openProject = 'file:///b';
    const own = { 'titleBar.activeBackground': '#0000bb', 'my.own': '#123456' };
    await config.write(COLORS, own, 'workspace');
    await config.write('editor.fontSize', 18, 'workspace');
    await c.restoreSnapshot(snap);
    assert.deepEqual(config.read(COLORS, 'workspace'), own);
    assert.equal(config.read('editor.fontSize', 'workspace'), 18);
  }
});

test('restoreSnapshot puts the workspace back in its own project, removing what was unset', async () => {
  const { config, c } = setup();
  await config.write('editor.fontSize', 13, 'workspace');
  const snap = c.snapshot();
  await config.write('editor.fontSize', 18, 'workspace');
  await config.write('editor.lineHeight', 30, 'workspace');
  await c.restoreSnapshot(snap);
  assert.deepEqual([...config.values.workspace], [['editor.fontSize', 13]]);
});

test('only a switch that Personify made is counted, whatever made it', async () => {
  const { config, c } = setup();
  await config.write(THEME, 'Dark+', 'user');
  await c.setTheme('Dark+');
  assert.equal(c.themeSwitches, 0);
  await c.setTheme('Light+');
  await config.write(THEME, 'By hand', 'user');
  assert.equal(c.themeSwitches, 1);
  await c.setTheme(null);
  assert.equal(c.themeSwitches, 2);
  assert.equal(config.read(THEME, 'user'), undefined);
});

test('only catalog keys are written, from the webview and from a profile', async () => {
  const { config, c } = setup();
  await c.setColors(USER, { 'sideBar.background': '#111111', 'not.in.catalog': '#222222' });
  await c.setSettings(USER, { 'editor.fontSize': 15, 'git.path': '/tmp/evil' });
  await c.importState(
    USER,
    {
      colors: { 'evil.color': '#333333' },
      settings: { 'python.defaultInterpreterPath': '/tmp/evil', 'editor.fontSize': 16 },
      textMateRules: [{ name: 'someone-else', scope: 'x', settings: {} }],
      semanticRules: { 'evil:go': { bold: true } },
    },
    { replace: false }
  );
  assert.deepEqual(config.read(COLORS, 'user'), { 'sideBar.background': '#111111' });
  assert.equal(config.read('editor.fontSize', 'user'), 16);
  assert.equal(config.read('git.path', 'user'), undefined);
  assert.equal(config.read('python.defaultInterpreterPath', 'user'), undefined);
  assert.equal(config.read(SEMANTIC, 'user'), undefined);
  assert.equal(config.read(TOKENS, 'user'), undefined);
});

test('a write that changes nothing is skipped', async () => {
  const { config, c } = setup();
  await c.resetAll(USER);
  assert.equal(config.writes, 0);
  await c.setSettings(USER, { 'editor.fontSize': 15 });
  await c.setSettings(USER, { 'editor.fontSize': 15 });
  await c.setColors(USER, { 'sideBar.background': null });
  assert.equal(config.writes, 1);
});

test('counting the colors of a theme does not read the plain settings', async () => {
  const { config, c } = setup();
  for (const theme of ['A', 'B', 'C']) await c.setColors({ scope: 'user', theme }, { 'editor.background': '#111111' });
  const read = config.read.bind(config);
  const keys = new Set<string>();
  config.read = (key, scope) => {
    keys.add(key);
    return read(key, scope);
  };
  assert.equal(c.customizedThemes('user').length, 3);
  assert.deepEqual([...keys].sort(), [TOKENS, COLORS].sort());
});

test('semantic highlighting reports the value at the scope apart from the one that applies', async () => {
  const { config, c } = setup();
  await config.write(SEMANTIC_ENABLED, false, 'workspace');
  await c.setSemanticHighlighting(USER, true);
  assert.deepEqual(c.syntaxState(USER).semanticHighlighting, { value: true, effective: false });
  await c.setSemanticHighlighting(USER, null);
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), undefined);
  await c.setSettings(USER, { [SEMANTIC_ENABLED]: true });
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), undefined, 'not a catalog setting');
});

test('semantic highlighting travels with an export and goes away with a reset; a merge without it leaves it', async () => {
  const { config, c } = setup();
  await c.setSemanticHighlighting(USER, true);
  const exported = c.exportState(USER);
  assert.deepEqual(exported.settings, { [SEMANTIC_ENABLED]: true });
  await c.importState(USER, { colors: {}, settings: {}, textMateRules: [], semanticRules: {} }, { replace: false });
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), true);
  await c.clearColors(USER);
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), true, 'it belongs to no theme');
  await c.resetAll(USER);
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), undefined);
  await c.importState(USER, exported, { replace: true });
  assert.equal(config.read(SEMANTIC_ENABLED, 'user'), true);
});

test('colors move between themes without the plain settings, and other themes and rules by hand stay', async () => {
  const config = new FakeConfig();
  const c = new Customizations(config);
  const all: Target = { scope: 'user', theme: null };
  const dark: Target = { scope: 'user', theme: 'Dark+' };
  config.values.user.set(COLORS, { 'my.own': '#123456', '[Light+]': { 'editor.background': '#ffffff' }, '[*Dark*]': { 'editor.background': '#000000' } });
  await c.setColors(all, { 'editor.background': '#111111' });
  await c.setSyntax(all, [{ langId: 'go', itemId: 'cmt', style: { fg: '#888888', fontStyle: null } }]);
  await c.setSettings(all, { 'editor.fontSize': 20 });
  assert.deepEqual(c.customizedThemes('user'), [{ theme: null, count: 2 }, { theme: 'Light+', count: 1 }]);

  await c.copyColors(all, dark);
  await c.clearColors(all);
  assert.deepEqual(c.customizedThemes('user'), [{ theme: 'Dark+', count: 2 }, { theme: 'Light+', count: 1 }]);
  assert.equal(config.read('editor.fontSize', 'user'), 20);
  assert.deepEqual(config.read(COLORS, 'user'), { 'my.own': '#123456', '[Light+]': { 'editor.background': '#ffffff' }, '[*Dark*]': { 'editor.background': '#000000' }, '[Dark+]': { 'editor.background': '#111111' } });
});
