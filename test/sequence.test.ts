import { test } from 'node:test';
import assert from 'node:assert/strict';
import { argsText, parseArgs, sequenceArgs, stepsOf } from '../src/core/sequence';

test('arguments are JSON or nothing', () => {
  assert.deepEqual(parseArgs('  '), { ok: true, value: undefined });
  assert.deepEqual(parseArgs('null'), { ok: true, value: null });
  assert.deepEqual(parseArgs('{ "a": [1] }'), { ok: true, value: { a: [1] } });
  assert.equal(parseArgs('down').ok, false);
  assert.equal(argsText(undefined), '');
});

test('steps go to runCommands and back', () => {
  const args = { commands: ['workbench.action.files.saveAll', { command: 'type', args: { text: 'x' } }] };
  const steps = stepsOf(args);
  assert.deepEqual(steps, [{ command: 'workbench.action.files.saveAll', args: '' }, { command: 'type', args: '{"text":"x"}' }]);
  assert.deepEqual(sequenceArgs([...(steps ?? []), { command: ' ', args: '' }]), { ok: true, value: args });
});

test('arguments the list of steps cannot show are left to be edited as JSON', () => {
  assert.equal(stepsOf({ commands: ['a'], other: 1 }), null);
  assert.equal(stepsOf({ commands: [{ command: 'a', when: 'x' }] }), null);
  assert.equal(stepsOf({ commands: [1] }), null);
  assert.equal(stepsOf(undefined), null);
});

test('a wrong step is named', () => {
  assert.deepEqual(sequenceArgs([]), { ok: false, error: 'Add at least one command' });
  assert.deepEqual(sequenceArgs([{ command: 'a', args: '' }, { command: '', args: '1' }]), { ok: false, error: 'Step 2 has arguments but no command' });
  const bad = sequenceArgs([{ command: 'a', args: '{' }]);
  assert.ok(!bad.ok && bad.error.startsWith('Step 1:'));
});
