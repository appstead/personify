import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_KEYS } from '../src/catalog';
import { TEXT_ON } from '../src/catalog/contrast';
import { contrast, over, parseColor, readableShade } from '../src/core/color';
import type { Rgba } from '../src/core/color';

const color = (text: string): Rgba => {
  const c = parseColor(text);
  assert.ok(c, text);
  return c;
};

test('colors are read as settings and as the browser write them', () => {
  assert.deepEqual(parseColor('#F00'), { r: 255, g: 0, b: 0, a: 1 });
  assert.deepEqual(parseColor('#0000ff80'), { r: 0, g: 0, b: 255, a: 128 / 255 });
  assert.deepEqual(parseColor('rgba(1, 2, 3, 0.5)'), { r: 1, g: 2, b: 3, a: 0.5 });
  assert.deepEqual(parseColor(' rgb(1 2 3) '), { r: 1, g: 2, b: 3, a: 1 });
  for (const bad of ['', 'red', '#12', '#12345', 'rgb(1, 2)', 'rgb(a, b, c)']) assert.equal(parseColor(bad), null, bad);
});

test('contrast follows WCAG, whichever of the two is lighter', () => {
  assert.equal(contrast(color('#000'), color('#fff')), 21);
  assert.equal(contrast(color('#fff'), color('#fff')), 1);
  assert.equal(contrast(color('#767676'), color('#fff')).toFixed(2), '4.54');
  assert.equal(contrast(color('#fff'), color('#767676')).toFixed(2), '4.54');
});

test('a see-through color counts as it looks on its background', () => {
  assert.deepEqual(over(color('#ffffff80'), color('#000')), { r: 128, g: 128, b: 128, a: 1 });
  assert.ok(contrast(color('#ffffff20'), color('#000')) < 2);
});

test('the suggested shade is readable, and is the color itself when that already is', () => {
  assert.equal(readableShade(color('#cccccc'), color('#1e1e1e'), 4.5), '#cccccc');
  for (const [text, bg] of [['#333366', '#1e1e1e'], ['#dddd88', '#ffffff'], ['#808080', '#777777'], ['#ff000040', '#000000']] as const) {
    const shade = readableShade(color(text), color(bg), 4.5);
    assert.ok(shade && contrast(color(shade), color(bg)) >= 4.5, `${text} on ${bg}: ${shade}`);
  }
  assert.equal(readableShade(color('#808080'), color('#777777'), 21), null);
});

test('every text and background of the readability table is a color of the catalog', () => {
  for (const [key, { on }] of Object.entries(TEXT_ON)) for (const k of [key, ...on]) assert.ok(COLOR_KEYS.includes(k), k);
});
