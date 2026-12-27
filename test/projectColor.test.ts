import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_KEYS } from '../src/catalog';
import { contrast, parseColor } from '../src/core/color';
import { currentProjectColor, projectColorChanges, projectColors } from '../src/core/projectColor';

const ratio = (colors: Record<string, string>, text: string, background: string): number => {
  const [a, b] = [parseColor(colors[text] ?? ''), parseColor(colors[background] ?? '')];
  assert.ok(a && b);
  return contrast(a, b);
};

test('every key is in the catalog, and text is readable on light, dark and middle colors', () => {
  for (const color of ['#ffffff', '#000000', '#ffd400', '#1f6feb', '#777777', '#c2185b']) {
    const made = projectColors(color);
    assert.ok(made);
    for (const key of Object.keys(made)) assert.ok(COLOR_KEYS.includes(key), key);
    for (const bar of ['titleBar.active', 'statusBar.', 'activityBar.']) {
      const name = (part: string): string => (bar.endsWith('.') ? bar + part.toLowerCase() : bar + part);
      assert.ok(ratio(made, name('Foreground'), name('Background')) >= 4.1, `${bar} on ${color}`);
    }
    assert.ok(ratio(made, 'activityBar.inactiveForeground', 'activityBar.background') >= 3, color);
    assert.ok(ratio(made, 'titleBar.inactiveForeground', 'titleBar.inactiveBackground') >= 3, color);
  }
  assert.equal(projectColors('blue'), null);
});

test('the color is recognized only while everything made from it is there', () => {
  const made = projectColors('#1f6feb') ?? {};
  assert.equal(currentProjectColor({ ...made, 'sideBar.background': '#000000' }), '#1f6feb');
  assert.equal(currentProjectColor({ ...made, 'statusBar.background': '#000000' }), null);
  assert.equal(currentProjectColor({}), null);
});

test('taking it away leaves what the user changed since', () => {
  const made = projectColors('#1f6feb') ?? {};
  const changes = projectColorChanges({ ...made, 'statusBar.background': '#000000', 'sideBar.background': '#111111' }, null);
  assert.equal(Object.keys(changes).length, Object.keys(made).length - 1);
  assert.ok(!('statusBar.background' in changes) && Object.values(changes).every((v) => v === null));
  assert.deepEqual(projectColorChanges({}, null), {});
});
