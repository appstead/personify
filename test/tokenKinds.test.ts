import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES } from '../src/catalog';
import { TOKEN_KINDS, sameKind } from '../src/catalog/tokenKinds';

test('every token of a kind exists, has one kind, and can be clicked in its sample', () => {
  const all = TOKEN_KINDS.flat();
  assert.equal(new Set(all).size, all.length);
  for (const key of all) {
    const [langId, itemId] = key.split('/');
    const lang = LANGUAGES.find((l) => l.id === langId);
    assert.ok(lang);
    assert.ok(lang.groups.some((g) => g.items.some((i) => i.id === itemId)), key);
    assert.ok(lang.sample.some((line) => line.includes(`⟦${itemId}¦`)), `${key} is not in the sample`);
  }
});

test('the same kind is looked up in the other languages only', () => {
  assert.deepEqual(sameKind('jsts/lit.bool'), ['go/lit.const', 'python/lit.const', 'json/lit.const', 'yaml/lit.const']);
  assert.deepEqual(sameKind('markdown/heading'), []);
});
