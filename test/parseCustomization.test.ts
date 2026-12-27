import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS } from '../src/catalog';
import { parseCustomization } from '../src/core/parseCustomization';

const settings = (raw: Record<string, unknown>): unknown => parseCustomization({ settings: raw }).settings;

test('a setting keeps its value only when it has a type VS Code takes', () => {
  assert.deepEqual(settings({ 'editor.fontSize': 'huge', 'editor.cursorStyle': 42, 'editor.minimap.enabled': 'yes', 'editor.fontFamily': true, 'git.path': '/tmp/evil', 'editor.lineHeight': null }), {});
  const good = { 'editor.fontSize': 14, 'editor.cursorStyle': 'block', 'editor.minimap.enabled': false, 'editor.fontFamily': 'Fira Code', 'editor.guides.bracketPairs': 'active' };
  assert.deepEqual(settings(good), good);
});

test('what only settings.json can say is kept: a size past the slider, ligature features, a numeric weight', () => {
  const byHand = { 'editor.fontSize': 90, 'editor.fontLigatures': "'calt', 'ss01'", 'editor.fontWeight': 450 };
  assert.deepEqual(settings(byHand), byHand);
});

test('every option the panel offers is accepted', () => {
  for (const item of AREAS.flatMap((a) => a.groups.flatMap((g) => g.items))) {
    if (item.kind !== 'setting' || item.type !== 'enum') continue;
    for (const option of item.options) assert.deepEqual(settings({ [item.key]: option }), { [item.key]: option });
  }
});

test('colors are hex or "default"', () => {
  const { colors } = parseCustomization({ colors: { a: '#fff', b: '#11223344', c: 'default', d: 'not a color', e: 5, f: '#12345' } });
  assert.deepEqual(colors, { a: '#fff', b: '#11223344', c: 'default' });
});

test('rules carry nothing but a name, a scope and a style', () => {
  const { textMateRules } = parseCustomization({
    textMateRules: [
      { name: 'personify:go/cmt', scope: ['source.go comment', 5], settings: { foreground: '#888888', fontStyle: '', background: '#000000' }, extra: { a: 1 } },
      { name: 'personify:x', scope: 5, settings: 'junk' },
      { name: 'personify:y', scope: 'comment', settings: { foreground: 'red' } },
      { scope: 'comment', settings: { foreground: '#888888' } },
      null,
    ],
  });
  assert.deepEqual(textMateRules, [{ name: 'personify:go/cmt', scope: ['source.go comment'], settings: { foreground: '#888888', fontStyle: '' } }]);
});

test('semantic rules are a color or a style', () => {
  const { semanticRules } = parseCustomization({ semanticRules: { 'a:go': '#111111', 'b:go': { foreground: '#222222', bold: true, italic: 'yes', other: 1 }, 'c:go': 'red', 'd:go': {}, 'e:go': { fontStyle: 'bold' } } });
  assert.deepEqual(semanticRules, { 'a:go': '#111111', 'b:go': { foreground: '#222222', bold: true }, 'e:go': { fontStyle: 'bold' } });
});
