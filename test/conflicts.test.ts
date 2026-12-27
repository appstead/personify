import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conflictsOf, findConflicts } from '../src/core/conflicts';
import type { Shortcut } from '../src/core/conflicts';

const s = (key: string, command: string, when = ''): Shortcut => ({ key, command, when });
/** `command: outcome other` for every conflict found. */
const summary = (...list: Shortcut[]): string[] => [...findConflicts(list)].flatMap(([item, found]) => found.map((c) => `${item.command} ${c.outcome} ${c.other.command}${c.chord ? ' (chord)' : ''}`));

test('of two shortcuts on the same keys the later one runs', () => {
  assert.deepEqual(summary(s('cmd+shift+p', 'a'), s('Shift+Cmd+P', 'b')), ['a loses b', 'b wins a']);
});

test('the same command twice, or other keys, is no conflict', () => {
  assert.deepEqual(summary(s('cmd+p', 'a'), s('cmd+p', 'a'), s('cmd+shift+p', 'b'), s('cmd+k', 'c'), s('cmd+k1', 'd')), []);
});

test('a key that starts a chord blocks it when later, and never runs when earlier', () => {
  assert.deepEqual(summary(s('cmd+k cmd+s', 'chord'), s('cmd+k', 'single')), ['chord loses single (chord)', 'single wins chord (chord)']);
  assert.deepEqual(summary(s('cmd+k', 'single'), s('cmd+k cmd+s', 'chord')), ['single loses chord (chord)', 'chord wins single (chord)']);
  assert.deepEqual(summary(s('cmd+k cmd+s', 'a'), s('cmd+k cmd+t', 'b')), []);
});

test('a later shortcut in a narrower context depends on it; a wider or equal one always wins', () => {
  assert.deepEqual(summary(s('f1', 'a'), s('f1', 'b', 'editorFocus')), ['a depends b', 'b depends a']);
  assert.deepEqual(summary(s('f1', 'a', 'editorFocus'), s('f1', 'b')), ['a loses b', 'b wins a']);
  assert.deepEqual(summary(s('f1', 'a', '!x && editorFocus'), s('f1', 'b', 'editorFocus&&!x')), ['a loses b', 'b wins a']);
  assert.deepEqual(summary(s('f1', 'a', 'editorFocus'), s('f1', 'b', 'editorFocus && !x')), ['a depends b', 'b depends a']);
});

test('contexts not known to overlap are not reported', () => {
  assert.deepEqual(summary(s('f1', 'a', 'editorFocus'), s('f1', 'b', 'terminalFocus')), []);
  assert.deepEqual(summary(s('f1', 'a', 'x'), s('f1', 'b', 'x || y')), []);
});

test('a candidate is compared by the place it would take', () => {
  const place = { below: [s('f1', 'a')], above: [s('f1', 'b')] };
  assert.deepEqual(conflictsOf(s('f1', 'new'), place).map((c) => [c.other.command, c.outcome]), [['a', 'wins'], ['b', 'loses']]);
  assert.deepEqual(conflictsOf(s('', 'new'), place), []);
});
