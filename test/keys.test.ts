import { test } from 'node:test';
import assert from 'node:assert/strict';
import { letterOf, translateKey } from '../src/core/keys';

test('Cmd and Ctrl change places between macOS and the other systems, in every chord', () => {
  assert.deepEqual(translateKey('Cmd+K shift+cmd+S', 'other'), { key: 'ctrl+k shift+ctrl+s', unclear: false });
  assert.deepEqual(translateKey('ctrl+k ctrl+shift+s', 'mac'), { key: 'cmd+k cmd+shift+s', unclear: false });
});

test('keys without them stay, and so do the ones macOS keeps for itself', () => {
  for (const to of ['mac', 'other'] as const) for (const key of ['f5', 'alt+up', 'shift+escape']) assert.deepEqual(translateKey(key, to), { key, unclear: false });
  assert.deepEqual(translateKey('ctrl+tab', 'mac'), { key: 'ctrl+tab', unclear: false });
  assert.deepEqual(translateKey('ctrl+`', 'mac'), { key: 'ctrl+`', unclear: false });
});

test('two modifiers that become one, or the Windows key, make the result a guess', () => {
  assert.deepEqual(translateKey('ctrl+cmd+f', 'other'), { key: 'ctrl+f', unclear: true });
  assert.deepEqual(translateKey('win+e', 'mac'), { key: 'ctrl+e', unclear: true });
});

test('a letter is the one the layout types; its place decides only when it types no Latin letter', () => {
  const cases: [string, string, string | null][] = [
    ['KeyZ', 'z', 'z'],
    ['KeyY', 'Z', 'z'], // QWERTZ, with Shift
    ['KeyQ', 'a', 'a'], // AZERTY
    ['Semicolon', 'm', 'm'], // AZERTY
    ['KeyW', ',', ','], // Dvorak
    ['NumpadSubtract', '-', null],
    ['KeyS', 'о', 's'], // a Cyrillic letter that looks Latin
    ['KeyS', 'і', 's'], // Ukrainian
    ['KeyQ', 'œ', 'q'], // Alt on macOS
    ['KeyE', 'Dead', 'e'],
    ['Digit1', '&', null],
    ['Semicolon', 'ж', null],
    ['Enter', 'Enter', null],
  ];
  for (const [code, key, letter] of cases) assert.equal(letterOf({ code, key }), letter, `${code} ${key}`);
});
