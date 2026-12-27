import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UndoStack, mergeChanges } from '../src/core/undo';
import type { UndoStep } from '../src/core/undo';

const step = (part: Partial<UndoStep>): UndoStep => ({ id: 1, label: 'x', group: null, at: 0, settings: [], file: null, ...part });
const change = (before: unknown, after: unknown): UndoStep['settings'] => [{ scope: 'user', key: 'k', before, after }];

test('writes of one setting are one change, and none when it ends where it began', () => {
  assert.deepEqual(mergeChanges([...change(1, 2), ...change(2, 3)]), change(1, 3));
  assert.deepEqual(mergeChanges([...change(1, 2), ...change(2, 1)]), []);
});

test('quick edits of one group are one step that goes back to before the first', () => {
  const stack = new UndoStack();
  stack.push(step({ id: 1, group: 'c', at: 0, settings: change('a', 'b') }));
  stack.push(step({ id: 2, group: 'c', at: 900, settings: change('b', 'c') }));
  assert.deepEqual(stack.pop(), step({ id: 2, group: 'c', at: 900, settings: change('a', 'c') }));
  assert.equal(stack.pop(), null);
});

test('a later edit, another group, or a value changed by hand in between starts a new step', () => {
  for (const next of [
    step({ id: 2, group: 'c', at: 1001, settings: change('b', 'c') }),
    step({ id: 2, group: 'd', at: 1, settings: change('b', 'c') }),
    step({ id: 2, group: 'c', at: 1, settings: change('by hand', 'c') }),
  ]) {
    const stack = new UndoStack();
    stack.push(step({ id: 1, group: 'c', at: 0, settings: change('a', 'b') }));
    stack.push(next);
    assert.equal(stack.pop()?.id, 2);
    assert.equal(stack.pop()?.id, 1);
  }
});

test('the oldest steps are dropped after fifty', () => {
  const stack = new UndoStack();
  for (let id = 1; id <= 51; id++) stack.push(step({ id, settings: change(id, id + 1) }));
  let last: UndoStep | null = null;
  for (let s = stack.pop(); s; s = stack.pop()) last = s;
  assert.equal(last?.id, 2);
});
