import { test } from 'node:test';
import assert from 'node:assert/strict';
import { takeSyntax, terminalColors } from '../src/core/takeTheme';

const st = (fg: string | null, fontStyle: string | null = null) => ({ fg, fontStyle });

test('only tokens that look different are set, and an old customization in the way is removed', () => {
  const changes = takeSyntax({
    wanted: { 'go/a': st('#111111'), 'go/b': st('#AAAAAA'), 'go/c': st('#cccccc', 'italic'), 'go/d': st(null), 'go/e': st('#eeeeee') },
    active: { 'go/a': st('#000000', 'bold'), 'go/b': st('#aaaaaa', ''), 'go/c': st('#cccccc'), 'go/e': st('#000000') },
    own: { 'go/b': st('#123456'), 'go/e': st('#eeeeee', '') },
  });
  assert.deepEqual(changes, [
    // The active theme's bold is switched off too.
    { langId: 'go', itemId: 'a', style: { fg: '#111111', fontStyle: '' } },
    { langId: 'go', itemId: 'b', style: null },
    { langId: 'go', itemId: 'c', style: { fg: '#cccccc', fontStyle: 'italic' } },
  ]);
});

test('terminal colors are the 16 ANSI ones', () => {
  assert.deepEqual(terminalColors({ 'terminal.ansiRed': '#f00', 'terminal.ansiBrightRed': '#f55', 'terminal.background': '#000', 'editor.background': '#111' }), { 'terminal.ansiRed': '#f00', 'terminal.ansiBrightRed': '#f55' });
});
