// Which tokens of different languages mean the same, for giving one style to all of them. The panel page loads this module too.

/** Each list holds `langId/itemId` of the tokens of one kind. */
export const TOKEN_KINDS: readonly (readonly string[])[] = [
  ['jsts/cmt', 'go/cmt', 'python/cmt', 'html/cmt', 'css/cmt', 'json/cmt', 'yaml/cmt'],
  ['jsts/lit.string', 'go/lit.string', 'python/lit.string', 'html/lit.string', 'css/lit.string', 'json/lit.string', 'yaml/lit.string'],
  ['jsts/lit.escape', 'go/lit.escape', 'python/lit.escape', 'html/lit.escape', 'css/lit.escape', 'json/lit.escape'],
  ['jsts/lit.number', 'go/lit.number', 'python/lit.number', 'css/lit.number', 'json/lit.number', 'yaml/lit.number'],
  ['jsts/lit.bool', 'jsts/lit.null', 'go/lit.const', 'python/lit.const', 'json/lit.const', 'yaml/lit.const'],
  ['jsts/kw.import', 'go/kw.package', 'python/kw.import', 'css/kw.at'],
  ['jsts/kw.cond', 'jsts/kw.loop', 'jsts/kw.flow', 'jsts/kw.trycatch', 'go/kw.control', 'python/kw.control'],
  ['jsts/kw.func', 'go/kw.func', 'python/kw.func'],
  ['jsts/fn.decl', 'go/fn.decl', 'python/fn.decl'],
  ['jsts/fn.call', 'go/fn.call', 'python/fn.call'],
  ['jsts/fn.builtin', 'go/fn.builtin', 'python/fn.builtin', 'css/fn.builtin'],
  ['jsts/deco', 'python/deco'],
  ['jsts/id.param', 'go/id.param', 'python/id.param'],
  ['jsts/id.prop', 'go/id.field', 'python/id.prop'],
  ['jsts/id.key', 'css/prop', 'json/key', 'yaml/key'],
  ['jsts/id.var', 'go/id.var'],
  ['jsts/id.const', 'go/id.const', 'python/id.const'],
  ['jsts/type.class', 'jsts/type.name', 'go/type.name', 'python/type.class'],
  ['jsts/type.primitive', 'go/type.builtin', 'python/type.builtin'],
  ['jsts/jsx.tag', 'html/tag', 'css/sel.tag'],
  ['jsts/jsx.component', 'html/tag.custom'],
  ['jsts/jsx.attr', 'html/attr', 'css/sel.attr'],
  ['jsts/jsx.punc', 'html/punc.tag'],
  ['jsts/op.general', 'go/op.general', 'python/op.general', 'css/op.general'],
  ['jsts/op.assign', 'go/op.assign', 'python/op.assign'],
  ['jsts/punc.brace', 'go/punc.brace', 'python/punc.brace', 'css/punc.brace', 'json/punc.brace', 'yaml/punc.brace'],
  ['jsts/punc.sep', 'go/punc.sep', 'python/punc.sep', 'css/punc.sep', 'json/punc.sep', 'yaml/punc.sep'],
];

/** The same kind of token in the other languages. */
export function sameKind(key: string): string[] {
  const lang = key.slice(0, key.indexOf('/') + 1);
  return (TOKEN_KINDS.find((kind) => kind.includes(key)) ?? []).filter((k) => !k.startsWith(lang));
}
