import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fontFamilies } from '../src/core/fonts';

test('names are read with and without quotes', () => {
  assert.deepEqual(fontFamilies(`"Fira Code", 'SF Mono',Menlo , monospace`), ['Fira Code', 'SF Mono', 'Menlo', 'monospace']);
  assert.deepEqual(fontFamilies('"A, B", C'), ['A, B', 'C']);
  assert.deepEqual(fontFamilies(' '), []);
});
