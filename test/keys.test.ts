import { test } from 'node:test';
import assert from 'node:assert/strict';
import { translateKey } from '../src/core/keys';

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
