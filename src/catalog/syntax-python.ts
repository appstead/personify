// Python tokens, mapped to the scopes of VS Code's built-in Python grammar.
// Semantic selectors are the standard token types; they take effect with an extension that provides them, such as Pylance.

import { tokenItem as item } from './types';
import type { Language } from './types';

export const PYTHON: Language = {
  id: 'python',
  title: 'Python',
  short: 'Python',
  roots: ['source.python'],
  semanticLanguages: ['python'],
  sampleLanguage: 'python',
  groups: [
    {
      title: 'Keywords',
      items: [
        item('kw.import', 'Imports', 'import, from, as', ['keyword.control.import']),
        item('kw.control', 'Control flow', 'if, for, return, raise, await, with', ['keyword.control.flow']),
        item('kw.func', 'def / class / lambda', 'def, class, async, lambda', ['storage.type.function', 'storage.type.class']),
        item('kw.logic', 'Word operators', 'and, or, not, in, is', ['keyword.operator.logical']),
        item('kw.self', 'self / cls', 'self, cls', ['variable.language', 'variable.parameter.function.language.special']),
      ],
    },
    {
      title: 'Functions & names',
      items: [
        item('fn.decl', 'Function declarations', 'def start()', ['entity.name.function'], ['function.declaration', 'method.declaration']),
        item('fn.call', 'Function calls', 'start()', ['meta.function-call.generic'], ['function', 'method']),
        item('fn.builtin', 'Built-in functions', 'len, print, range', ['support.function.builtin'], ['function.defaultLibrary']),
        item('fn.magic', 'Special methods', '__init__', ['support.function.magic']),
        item('deco', 'Decorators', '@dataclass', ['entity.name.function.decorator', 'punctuation.definition.decorator'], ['decorator']),
        item('id.param', 'Parameters', 'def f(name), f(name=1)', ['variable.parameter'], ['parameter']),
        item('id.prop', 'Attributes', 'self.name', ['meta.attribute'], ['property']),
        item('id.const', 'Constants', 'MAX_SIZE', ['constant.other.caps']),
      ],
    },
    {
      title: 'Types',
      items: [
        item('type.class', 'Class names', 'class Server', ['entity.name.type.class'], ['class']),
        item('type.inherited', 'Base classes', 'class Server(Base)', ['entity.other.inherited-class']),
        item('type.builtin', 'Built-in types', 'str, int, list', ['support.type'], ['class.defaultLibrary']),
        item('type.exception', 'Exceptions', 'ValueError', ['support.type.exception']),
      ],
    },
    {
      title: 'Literals',
      items: [
        item('lit.string', 'Strings', '"hello"', ['string.quoted', 'string.interpolated', 'punctuation.definition.string']),
        item('lit.prefix', 'String prefixes', 'f"", r"", b""', ['storage.type.string']),
        item('lit.doc', 'Docstrings', '"""Docs."""', ['string.quoted.docstring', 'string.quoted.docstring punctuation.definition.string']),
        item('lit.verb', 'Placeholders', '{ }, %s', ['constant.character.format']),
        item('lit.escape', 'Escape sequences', '\\n, \\t', ['constant.character.escape']),
        item('lit.number', 'Numbers', '42, 0.75, 0xff', ['constant.numeric']),
        item('lit.const', 'True / False / None', 'True, None', ['constant.language']),
      ],
    },
    {
      title: 'Operators & punctuation',
      items: [
        item('op.general', 'Operators', '+ - * / == !=', ['keyword.operator']),
        item('op.assign', 'Assignment', '= +=', ['keyword.operator.assignment']),
        item('punc.brace', 'Brackets', '( ) [ ] { }', ['punctuation.definition.parameters', 'punctuation.definition.arguments', 'punctuation.definition.inheritance', 'punctuation.definition.list', 'punctuation.definition.dict', 'punctuation.parenthesis'], [], 'Bracket pair colorization (Appearance → Editor) overrides this.'),
        item('punc.sep', 'Separators', ', : . ->', ['punctuation.separator', 'punctuation.section']),
      ],
    },
    { title: 'Comments', items: [item('cmt', 'Comments', '# note', ['comment', 'punctuation.definition.comment'])] },
  ],
  sample: [
    '⟦kw.import¦from⟧ dataclasses ⟦kw.import¦import⟧ dataclass',
    '',
    '⟦id.const¦MAX_RETRIES⟧ ⟦op.assign¦=⟧ ⟦lit.number¦3⟧  ⟦cmt¦# per request⟧',
    '',
    '⟦deco¦@dataclass⟧⟦punc.brace¦(⟧⟦id.param¦frozen⟧⟦op.assign¦=⟧⟦lit.const¦True⟧⟦punc.brace¦)⟧',
    '⟦kw.func¦class⟧ ⟦type.class¦Server⟧⟦punc.brace¦(⟧⟦type.inherited¦Base⟧⟦punc.brace¦)⟧⟦punc.sep¦:⟧',
    '    ⟦lit.doc¦"""Handles incoming requests."""⟧',
    '',
    '    ⟦kw.func¦def⟧ ⟦fn.magic¦__init__⟧⟦punc.brace¦(⟧⟦kw.self¦self⟧⟦punc.sep¦,⟧ ⟦id.param¦name⟧⟦punc.sep¦:⟧ ⟦type.builtin¦str⟧⟦punc.brace¦)⟧ ⟦punc.sep¦->⟧ ⟦lit.const¦None⟧⟦punc.sep¦:⟧',
    '        ⟦kw.self¦self⟧⟦punc.sep¦.⟧⟦id.prop¦name⟧ ⟦op.assign¦=⟧ name',
    '',
    '    ⟦kw.func¦async⟧ ⟦kw.func¦def⟧ ⟦fn.decl¦start⟧⟦punc.brace¦(⟧⟦kw.self¦self⟧⟦punc.sep¦,⟧ ⟦id.param¦ports⟧⟦punc.brace¦)⟧⟦punc.sep¦:⟧',
    '        ⟦kw.control¦if⟧ ⟦kw.logic¦not⟧ ports ⟦kw.logic¦or⟧ ⟦fn.builtin¦len⟧⟦punc.brace¦(⟧ports⟦punc.brace¦)⟧ ⟦op.general¦>⟧ ⟦lit.number¦10⟧⟦punc.sep¦:⟧',
    '            ⟦kw.control¦raise⟧ ⟦type.exception¦ValueError⟧⟦punc.brace¦(⟧⟦lit.string¦"bad ports: ⟧⟦lit.verb¦%s⟧⟦lit.escape¦\\n⟧⟦lit.string¦"⟧ ⟦op.general¦%⟧ ports⟦punc.brace¦)⟧',
    '        ⟦kw.control¦for⟧ port ⟦kw.control¦in⟧ ports⟦punc.sep¦:⟧',
    '            ⟦kw.control¦await⟧ ⟦fn.call¦listen⟧⟦punc.brace¦(⟧port⟦punc.sep¦,⟧ ⟦lit.prefix¦f⟧⟦lit.string¦"⟧⟦lit.verb¦{⟧name⟦lit.verb¦}⟧⟦lit.string¦"⟧⟦punc.brace¦)⟧',
    '        ⟦kw.control¦return⟧ ⟦kw.func¦lambda⟧ ⟦id.param¦x⟧⟦punc.sep¦:⟧ x ⟦op.general¦*⟧ ⟦lit.number¦0.75⟧',
  ],
};
