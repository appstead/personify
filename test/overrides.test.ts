import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, Customizations, TOKENS } from '../src/core/customizations';
import { blockMatches } from '../src/core/overrides';
import { FakeConfig } from './fakes';
import type { Target } from '../src/core/types';

const THEME = 'Dark+';
const BG = 'editor.background';
const ALL: Target = { scope: 'user', theme: null };
const DARK: Target = { scope: 'user', theme: THEME };
const WS: Target = { scope: 'workspace', theme: null };
const WS_DARK: Target = { scope: 'workspace', theme: THEME };
const rule = (id: string, foreground: string) => ({ name: `personify:${id}`, scope: ['x'], settings: { foreground } });

function setup(values: { user?: unknown; workspace?: unknown }, key = COLORS): Customizations {
  const config = new FakeConfig();
  if (values.user) config.values.user.set(key, values.user);
  if (values.workspace) config.values.workspace.set(key, values.workspace);
  return new Customizations(config);
}

test('a theme block matches by name, by several names and by wildcards at the ends', () => {
  for (const key of ['[Dark+]', '[Light+][Dark+]', '[Dark*]', '[*+]', '[*ark*]', '[*]']) assert.ok(blockMatches(key, THEME), key);
  for (const key of ['Dark+', '[Dark]', '[dark+]', '[Light*]', '[D*+]', BG]) assert.ok(!blockMatches(key, THEME), key);
});

test('the theme block wins over all themes, and the workspace over the user in the same block', () => {
  const c = setup({ user: { [BG]: '#111111', '[Dark+]': { [BG]: '#222222' } }, workspace: { [BG]: '#333333' } });
  const at = (target: Target) => c.overrides(target, THEME).appearance[BG];
  assert.deepEqual(at(ALL), { scope: 'user', block: '[Dark+]', reachable: true, value: '#222222' });
  assert.deepEqual(at(WS), { scope: 'user', block: '[Dark+]', reachable: true, value: '#222222' });
  assert.equal(at(DARK), undefined);
  assert.equal(at(WS_DARK), undefined);
});

test('a value written lower down is inherited, not an override', () => {
  const c = setup({ user: { [BG]: '#111111' } });
  assert.deepEqual(c.overrides(WS_DARK, THEME).appearance, {});
  assert.deepEqual(c.overrides(DARK, THEME).appearance, {});
});

test('an override with the same value changes nothing on screen, so it is not reported', () => {
  assert.deepEqual(setup({ user: { [BG]: '#111111' }, workspace: { [BG]: '#111111' } }).overrides(ALL, THEME).appearance, {});
});

test('blocks of other themes do not count; a wildcard block does, but cannot be reached from the panel', () => {
  const c = setup({ user: { '[Light+]': { [BG]: '#ffffff' }, '[*ark*]': { [BG]: '#000000' } } });
  assert.deepEqual(c.overrides(ALL, THEME).appearance[BG], { scope: 'user', block: '[*ark*]', reachable: false, value: '#000000' });
});

test('a workspace setting wins over the user one', () => {
  const config = new FakeConfig();
  config.values.workspace.set('editor.fontSize', 18);
  const c = new Customizations(config);
  assert.deepEqual(c.overrides(ALL, THEME).appearance, { 'editor.fontSize': { scope: 'workspace', block: null, reachable: true, value: '18' } });
  assert.deepEqual(c.overrides(WS, THEME).appearance, {});
});

test('a workspace list of token rules replaces the user list of the same block, mentioned rules or not', () => {
  const real = setup({ user: { textMateRules: [rule('jsts/lit.string', '#111111'), rule('jsts/cmt', '#222222')] }, workspace: { textMateRules: [rule('jsts/lit.string', '#333333')] } }, TOKENS).overrides(ALL, THEME).syntax;
  assert.deepEqual(real['jsts/lit.string'], { scope: 'workspace', block: null, reachable: true, value: '#333333' });
  assert.deepEqual(real['jsts/cmt'], { scope: 'workspace', block: null, reachable: true, value: null });
  assert.equal(real['jsts/lit.number'], undefined, 'a token nobody styled is not reported');
});

test('token rules of the theme block win over those of all themes', () => {
  const c = setup({ user: { textMateRules: [rule('jsts/cmt', '#111111')], '[Dark+]': { textMateRules: [rule('jsts/cmt', '#222222')] } } }, TOKENS);
  assert.deepEqual(c.overrides(ALL, THEME).syntax['jsts/cmt'], { scope: 'user', block: '[Dark+]', reachable: true, value: '#222222' });
  assert.deepEqual(c.overrides(DARK, THEME).syntax, {});
});
