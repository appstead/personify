// HTML, CSS and Markdown tokens, mapped to the scopes of VS Code's built-in grammars.
import { tokenItem as item } from './types';
import type { Language } from './types';

export const HTML: Language = {
  id: 'html',
  title: 'HTML',
  short: 'HTML',
  // VS Code opens .html files with the derivative grammar; others include the basic one.
  roots: ['text.html.derivative', 'text.html.basic'],
  semanticLanguages: [],
  sampleLanguage: 'html',
  groups: [
    {
      title: 'Tags',
      items: [
        item('tag', 'Tags', '<div>, <img>', ['entity.name.tag']),
        item('tag.custom', 'Custom elements', '<my-card>', ['meta.tag.custom entity.name.tag']),
        item('attr', 'Attributes', 'class, href, disabled', ['entity.other.attribute-name']),
        item('lit.string', 'Attribute values', '"card"', ['string.quoted', 'string.unquoted', 'punctuation.definition.string']),
        item('doctype', 'Doctype', '<!DOCTYPE html>', ['meta.tag.metadata.doctype entity.name.tag', 'meta.tag.metadata.doctype entity.other.attribute-name']),
        item('punc.tag', 'Tag brackets', '< > </ />', ['punctuation.definition.tag']),
        item('punc.sep', 'Equals signs', '=', ['punctuation.separator.key-value']),
      ],
    },
    {
      title: 'Text',
      items: [
        item('lit.escape', 'Entities', '&amp; &nbsp;', ['constant.character.entity', 'punctuation.definition.entity']),
        item('cmt', 'Comments', '<!-- note -->', ['comment', 'punctuation.definition.comment']),
      ],
    },
  ],
  sample: [
    '⟦punc.tag¦<!⟧⟦doctype¦DOCTYPE⟧ ⟦doctype¦html⟧⟦punc.tag¦>⟧',
    '⟦punc.tag¦<⟧⟦tag¦html⟧ ⟦attr¦lang⟧⟦punc.sep¦=⟧⟦lit.string¦"en"⟧⟦punc.tag¦>⟧',
    '  ⟦punc.tag¦<⟧⟦tag¦body⟧⟦punc.tag¦>⟧',
    '    ⟦cmt¦<!-- The main card -->⟧',
    '    ⟦punc.tag¦<⟧⟦tag¦section⟧ ⟦attr¦class⟧⟦punc.sep¦=⟧⟦lit.string¦"card"⟧ ⟦attr¦id⟧⟦punc.sep¦=⟧⟦lit.string¦main⟧ ⟦attr¦hidden⟧⟦punc.tag¦>⟧',
    '      ⟦punc.tag¦<⟧⟦tag¦h1⟧⟦punc.tag¦>⟧Tips ⟦lit.escape¦&amp;⟧ tricks⟦punc.tag¦</⟧⟦tag¦h1⟧⟦punc.tag¦>⟧',
    '      ⟦punc.tag¦<⟧⟦tag¦img⟧ ⟦attr¦src⟧⟦punc.sep¦=⟧⟦lit.string¦"logo.png"⟧ ⟦attr¦alt⟧⟦punc.sep¦=⟧⟦lit.string¦"Logo"⟧ ⟦punc.tag¦/>⟧',
    '      ⟦punc.tag¦<⟧⟦tag.custom¦my-button⟧ ⟦attr¦data-size⟧⟦punc.sep¦=⟧⟦lit.string¦"large"⟧⟦punc.tag¦>⟧Open⟦punc.tag¦</⟧⟦tag.custom¦my-button⟧⟦punc.tag¦>⟧',
    '    ⟦punc.tag¦</⟧⟦tag¦section⟧⟦punc.tag¦>⟧',
    '  ⟦punc.tag¦</⟧⟦tag¦body⟧⟦punc.tag¦>⟧',
    '⟦punc.tag¦</⟧⟦tag¦html⟧⟦punc.tag¦>⟧',
  ],
};

export const CSS: Language = {
  id: 'css',
  title: 'CSS',
  short: 'CSS',
  // Also the start of the scopes of SCSS and Less, which name most tokens the same.
  roots: ['source.css'],
  semanticLanguages: [],
  sampleLanguage: 'css',
  groups: [
    {
      title: 'Selectors',
      items: [
        item('sel.tag', 'Tags', 'a, div', ['entity.name.tag']),
        item('sel.class', 'Classes', '.card', ['entity.other.attribute-name.class']),
        item('sel.id', 'Ids', '#main', ['entity.other.attribute-name.id']),
        item('sel.pseudo', 'Pseudo-classes & elements', ':hover, ::before', ['entity.other.attribute-name.pseudo-class', 'entity.other.attribute-name.pseudo-element']),
        item('sel.attr', 'Attributes', '[data-size]', ['meta.attribute-selector entity.other.attribute-name']),
      ],
    },
    {
      title: 'Declarations',
      items: [
        item('prop', 'Properties', 'color, margin', ['support.type.property-name']),
        item('var', 'Variables', '--gap', ['variable']),
        item('kw.at', 'At-rules', '@media, @import', ['keyword.control.at-rule']),
        item('kw.important', '!important', '!important', ['keyword.other.important']),
      ],
    },
    {
      title: 'Values',
      items: [
        item('val.keyword', 'Keywords', 'auto, flex, center', ['support.constant.property-value']),
        item('val.color', 'Colors', '#ff0000, red', ['constant.other.color', 'support.constant.color']),
        item('val.font', 'Font names', 'Arial, sans-serif', ['support.constant.font-name']),
        item('lit.number', 'Numbers', '8, 100', ['constant.numeric']),
        item('val.unit', 'Units', 'px, em, %', ['keyword.other.unit']),
        item('fn.builtin', 'Functions', 'calc(), var()', ['support.function']),
        item('lit.string', 'Strings', '"logo.png"', ['string.quoted', 'punctuation.definition.string']),
        item('lit.escape', 'Escape sequences', '\\201C', ['constant.character.escape']),
      ],
    },
    {
      title: 'Operators & punctuation',
      items: [
        item('op.general', 'Operators', '> + - * and', ['keyword.operator']),
        item('punc.brace', 'Brackets', '{ } ( )', ['punctuation.section', 'punctuation.definition.parameters'], [], 'Bracket pair colorization (Appearance → Editor) overrides this.'),
        item('punc.sep', 'Separators', ': ; ,', ['punctuation.separator', 'punctuation.terminator']),
      ],
    },
    { title: 'Comments', items: [item('cmt', 'Comments', '/* note */', ['comment', 'punctuation.definition.comment'])] },
  ],
  sample: [
    '⟦kw.at¦@import⟧ ⟦lit.string¦"base.css"⟧⟦punc.sep¦;⟧',
    '',
    '⟦sel.pseudo¦:root⟧ ⟦punc.brace¦{⟧ ⟦var¦--gap⟧⟦punc.sep¦:⟧ ⟦lit.number¦8⟧⟦val.unit¦px⟧⟦punc.sep¦;⟧ ⟦punc.brace¦}⟧',
    '',
    '⟦cmt¦/* Cards grow on wide screens. */⟧',
    '⟦kw.at¦@media⟧ ⟦punc.brace¦(⟧⟦prop¦min-width⟧⟦punc.sep¦:⟧ ⟦lit.number¦600⟧⟦val.unit¦px⟧⟦punc.brace¦)⟧ ⟦punc.brace¦{⟧',
    '  ⟦sel.class¦.card⟧⟦sel.pseudo¦:hover⟧ ⟦op.general¦>⟧ ⟦sel.tag¦a⟧⟦sel.pseudo¦::before⟧⟦punc.sep¦,⟧',
    '  ⟦sel.id¦#main⟧ ⟦sel.tag¦div⟧[⟦sel.attr¦data-size⟧] ⟦punc.brace¦{⟧',
    '    ⟦prop¦content⟧⟦punc.sep¦:⟧ ⟦lit.string¦"⟧⟦lit.escape¦\\201C⟧⟦lit.string¦"⟧⟦punc.sep¦;⟧',
    '    ⟦prop¦display⟧⟦punc.sep¦:⟧ ⟦val.keyword¦flex⟧⟦punc.sep¦;⟧',
    '    ⟦prop¦color⟧⟦punc.sep¦:⟧ ⟦val.color¦#ff0000⟧ ⟦kw.important¦!important⟧⟦punc.sep¦;⟧',
    '    ⟦prop¦width⟧⟦punc.sep¦:⟧ ⟦fn.builtin¦calc⟧⟦punc.brace¦(⟧⟦lit.number¦100⟧⟦val.unit¦%⟧ ⟦op.general¦-⟧ ⟦fn.builtin¦var⟧⟦punc.brace¦(⟧⟦var¦--gap⟧⟦punc.brace¦))⟧⟦punc.sep¦;⟧',
    '    ⟦prop¦font-family⟧⟦punc.sep¦:⟧ ⟦val.font¦Arial⟧⟦punc.sep¦,⟧ ⟦val.font¦sans-serif⟧⟦punc.sep¦;⟧',
    '  ⟦punc.brace¦}⟧',
    '⟦punc.brace¦}⟧',
  ],
};

export const MARKDOWN: Language = {
  id: 'markdown',
  title: 'Markdown',
  short: 'Markdown',
  roots: ['text.html.markdown'],
  semanticLanguages: [],
  sampleLanguage: 'markdown',
  groups: [
    {
      title: 'Text',
      items: [
        item('heading', 'Headings', '# Title', ['markup.heading', 'entity.name.section', 'punctuation.definition.heading']),
        item('bold', 'Bold', '**bold**', ['markup.bold', 'punctuation.definition.bold']),
        item('italic', 'Italic', '*italic*', ['markup.italic', 'punctuation.definition.italic']),
        item('strike', 'Strikethrough', '~~old~~', ['markup.strikethrough', 'punctuation.definition.strikethrough']),
        item('quote', 'Quotes', '> quote', ['markup.quote', 'punctuation.definition.quote']),
      ],
    },
    {
      title: 'Links & code',
      items: [
        item('link.text', 'Link text', '[docs]', ['string.other.link']),
        item('link.url', 'Link addresses', 'https://…', ['markup.underline.link']),
        item('link.ref', 'Link names', '[docs]: https://…', ['constant.other.reference.link']),
        item('code.inline', 'Inline code', '`npm test`', ['markup.inline.raw', 'punctuation.definition.raw']),
        item('code.fence', 'Code block marks', '```', ['markup.fenced_code.block punctuation.definition.markdown']),
        item('code.lang', 'Code block language', '```sh', ['fenced_code.block.language']),
      ],
    },
    {
      title: 'Structure',
      items: [
        item('punc.list', 'List marks', '- 1.', ['punctuation.definition.list.begin']),
        item('punc.table', 'Table lines', '| --- |', ['punctuation.definition.table', 'punctuation.separator.table']),
        item('rule', 'Dividers', '---', ['meta.separator']),
      ],
    },
  ],
  sample: [
    '⟦heading¦# Getting started⟧',
    '',
    'Use ⟦bold¦**one panel**⟧ for ⟦italic¦*everything*⟧, not ⟦strike¦~~ten files~~⟧.',
    'Run ⟦code.inline¦`npm test`⟧ or read the [⟦link.text¦docs⟧](⟦link.url¦https://example.com⟧).',
    '',
    '⟦quote¦> Every change can be undone.⟧',
    '',
    '⟦punc.list¦-⟧ first',
    '⟦punc.list¦-⟧ second',
    '',
    '⟦code.fence¦```⟧⟦code.lang¦text⟧',
    'plain text',
    '⟦code.fence¦```⟧',
    '',
    '⟦punc.table¦|⟧ Key ⟦punc.table¦|⟧ Action ⟦punc.table¦|⟧',
    '⟦punc.table¦|---|---|⟧',
    '⟦punc.table¦|⟧ F5 ⟦punc.table¦|⟧ Run ⟦punc.table¦|⟧',
    '',
    '⟦rule¦---⟧',
    '',
    '[⟦link.ref¦docs⟧]: ⟦link.url¦https://example.com⟧',
  ],
};
