// JSON and YAML tokens, mapped to the scopes of VS Code's built-in grammars.
import { tokenItem as item } from './types';
import type { Language } from './types';

export const JSON_LANG: Language = {
  id: 'json',
  title: 'JSON',
  short: 'JSON',
  // Also the start of the scopes of JSON with comments and of JSON Lines.
  roots: ['source.json'],
  semanticLanguages: [],
  sampleLanguage: 'jsonc',
  groups: [
    {
      title: 'Keys & values',
      items: [
        item('key', 'Keys', '"name":', ['support.type.property-name']),
        item('lit.string', 'Strings', '"personify"', ['string.quoted.double', 'punctuation.definition.string']),
        item('lit.escape', 'Escape sequences', '\\n, \\u00e9', ['constant.character.escape']),
        item('lit.number', 'Numbers', '42, 1.5e3', ['constant.numeric']),
        item('lit.const', 'true / false / null', 'true, null', ['constant.language']),
      ],
    },
    {
      title: 'Punctuation',
      items: [
        item('punc.brace', 'Brackets', '{ } [ ]', ['punctuation.definition.dictionary', 'punctuation.definition.array'], [], 'Bracket pair colorization (Appearance → Editor) overrides this.'),
        item('punc.sep', 'Separators', ', :', ['punctuation.separator']),
      ],
    },
    { title: 'Comments', items: [item('cmt', 'Comments', '// note', ['comment', 'punctuation.definition.comment'])] },
  ],
  sample: [
    '⟦punc.brace¦{⟧',
    '  ⟦cmt¦// Comments work in settings.json and tsconfig.json.⟧',
    '  ⟦key¦"name"⟧⟦punc.sep¦:⟧ ⟦lit.string¦"my-project"⟧⟦punc.sep¦,⟧',
    '  ⟦key¦"description"⟧⟦punc.sep¦:⟧ ⟦lit.string¦"First line⟧⟦lit.escape¦\\n⟧⟦lit.string¦second line"⟧⟦punc.sep¦,⟧',
    '  ⟦key¦"private"⟧⟦punc.sep¦:⟧ ⟦lit.const¦true⟧⟦punc.sep¦,⟧',
    '  ⟦key¦"license"⟧⟦punc.sep¦:⟧ ⟦lit.const¦null⟧⟦punc.sep¦,⟧',
    '  ⟦key¦"files"⟧⟦punc.sep¦:⟧ ⟦punc.brace¦[⟧⟦lit.string¦"dist"⟧⟦punc.sep¦,⟧ ⟦lit.string¦"media"⟧⟦punc.brace¦]⟧⟦punc.sep¦,⟧',
    '  ⟦key¦"limits"⟧⟦punc.sep¦:⟧ ⟦punc.brace¦{⟧ ⟦key¦"retries"⟧⟦punc.sep¦:⟧ ⟦lit.number¦3⟧⟦punc.sep¦,⟧ ⟦key¦"ratio"⟧⟦punc.sep¦:⟧ ⟦lit.number¦0.75⟧ ⟦punc.brace¦}⟧',
    '⟦punc.brace¦}⟧',
  ],
};

export const YAML: Language = {
  id: 'yaml',
  title: 'YAML',
  short: 'YAML',
  roots: ['source.yaml'],
  semanticLanguages: [],
  sampleLanguage: 'yaml',
  groups: [
    {
      title: 'Keys & values',
      items: [
        item('key', 'Keys', 'name:', ['entity.name.tag']),
        item('lit.plain', 'Plain text', 'ubuntu-latest', ['string.unquoted.plain']),
        item('lit.string', 'Quoted strings', '"node:22"', ['string.quoted', 'punctuation.definition.string']),
        item('lit.block', 'Blocks of text', 'the lines after |', ['string.unquoted.block']),
        item('lit.number', 'Numbers', '42, 1.5', ['constant.numeric']),
        item('lit.const', 'true / false / null', 'true, null', ['constant.language']),
      ],
    },
    {
      title: 'Structure',
      items: [
        item('op.block', 'Block markers', '| >', ['keyword.control.flow.block-scalar']),
        item('anchor', 'Anchors & aliases', '&base, *base', ['keyword.control.flow.anchor', 'keyword.control.flow.alias', 'variable.other.anchor', 'variable.other.alias']),
        item('tag', 'Tags', '!!str', ['storage.type.tag']),
        item('doc', 'Document markers', '---', ['entity.other.document']),
        item('punc.dash', 'List dashes', '- item', ['punctuation.definition.block.sequence.item']),
        item('punc.brace', 'Brackets', '[ ] { }', ['punctuation.definition.sequence', 'punctuation.definition.mapping'], [], 'Bracket pair colorization (Appearance → Editor) overrides this.'),
        item('punc.sep', 'Separators', ': ,', ['punctuation.separator']),
      ],
    },
    { title: 'Comments', items: [item('cmt', 'Comments', '# note', ['comment', 'punctuation.definition.comment'])] },
  ],
  sample: [
    '⟦cmt¦# Runs on every push.⟧',
    '⟦doc¦---⟧',
    '⟦key¦name⟧⟦punc.sep¦:⟧ ⟦lit.plain¦checks⟧',
    '⟦key¦on⟧⟦punc.sep¦:⟧ ⟦punc.brace¦[⟧⟦lit.plain¦push⟧⟦punc.sep¦,⟧ ⟦lit.string¦"pull_request"⟧⟦punc.brace¦]⟧',
    '⟦key¦defaults⟧⟦punc.sep¦:⟧ ⟦anchor¦&base⟧',
    '  ⟦key¦timeout⟧⟦punc.sep¦:⟧ ⟦lit.number¦10⟧',
    '  ⟦key¦cache⟧⟦punc.sep¦:⟧ ⟦lit.const¦true⟧',
    '⟦key¦jobs⟧⟦punc.sep¦:⟧',
    '  ⟦key¦test⟧⟦punc.sep¦:⟧',
    '    ⟦key¦<<⟧⟦punc.sep¦:⟧ ⟦anchor¦*base⟧',
    '    ⟦key¦image⟧⟦punc.sep¦:⟧ ⟦lit.string¦\'node:22\'⟧',
    '    ⟦key¦version⟧⟦punc.sep¦:⟧ ⟦tag¦!!str⟧ ⟦lit.number¦22⟧',
    '    ⟦key¦steps⟧⟦punc.sep¦:⟧',
    '      ⟦punc.dash¦-⟧ ⟦key¦uses⟧⟦punc.sep¦:⟧ ⟦lit.plain¦checkout⟧',
    '      ⟦punc.dash¦-⟧ ⟦key¦run⟧⟦punc.sep¦:⟧ ⟦op.block¦|⟧',
    '          ⟦lit.block¦npm ci⟧',
    '          ⟦lit.block¦npm test⟧',
  ],
};
