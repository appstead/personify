import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalColor, usedColors } from '../src/core/palette';

test('one color has one spelling, and its transparency is part of it', () => {
  assert.equal(canonicalColor(' #ABC '), '#aabbcc');
  assert.equal(canonicalColor('#AABBCCFF'), '#aabbcc');
  assert.equal(canonicalColor('#abcf'), '#aabbcc');
  assert.equal(canonicalColor('#aabbcc80'), '#aabbcc80');
});

test('colors are listed once with every place they are used in, the most used first', () => {
  const found = usedColors({
    colors: { 'sideBar.background': '#111111', 'editorCursor.foreground': '#F0F' },
    items: { 'go/cmt': { fg: '#ff00ff', fontStyle: null }, 'go/kw': { fg: null, fontStyle: 'bold' } },
    custom: [{ id: 'a', scope: 'markup', fg: '#ff00ff', fontStyle: null }],
  });
  assert.deepEqual(found, [
    { color: '#ff00ff', uses: [{ kind: 'color', key: 'editorCursor.foreground' }, { kind: 'token', key: 'go/cmt' }, { kind: 'custom', id: 'a', scope: 'markup' }] },
    { color: '#111111', uses: [{ kind: 'color', key: 'sideBar.background' }] },
  ]);
});
