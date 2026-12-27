import { test } from 'node:test';
import assert from 'node:assert/strict';
import { search } from '../src/core/search';

const items = [
  { title: 'Text under block cursor', path: 'Terminal', key: 'terminalCursor.background' },
  { title: 'Cursor', path: 'Terminal', key: 'terminalCursor.foreground' },
  { title: 'Cursor', path: 'Editor', key: 'editorCursor.foreground' },
  { title: 'Cursor style', path: 'Editor', key: 'editor.cursorStyle' },
  { title: 'Background', path: 'Editor', key: 'editor.background' },
];
const keys = (query: string, limit = 10): string[] => search(items, query, limit).map((i) => i.key);

test('an exact name comes first, then names that start with the query', () => {
  assert.deepEqual(keys('cursor'), ['terminalCursor.foreground', 'editorCursor.foreground', 'editor.cursorStyle', 'terminalCursor.background']);
  assert.deepEqual(keys('cursor', 1), ['terminalCursor.foreground']);
});

test('a raw key finds its setting, in any case', () => {
  assert.equal(keys('editorcursor.Foreground')[0], 'editorCursor.foreground');
});

test('every word has to match, in the name, the place or the key', () => {
  assert.deepEqual(keys('editor cursor'), ['editorCursor.foreground', 'editor.cursorStyle']);
  assert.deepEqual(keys('cursor nothing'), []);
  assert.deepEqual(keys('  '), []);
});
