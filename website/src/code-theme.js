// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

/** Code colors from tokens.css, which change with the site's theme. */
module.exports = {
  plain: {color: 'var(--code-text)', backgroundColor: 'var(--tile)'},
  styles: [
    {types: ['comment', 'prolog', 'cdata'], style: {color: 'var(--code-quiet)'}},
    {
      types: ['keyword', 'tag', 'builtin', 'atrule', 'rule', 'selector'],
      style: {color: 'var(--code-keyword)'}
    },
    {
      types: ['string', 'template-string', 'attr-value', 'number', 'boolean', 'char', 'regex'],
      style: {color: 'var(--code-string)'}
    },
    {
      types: ['punctuation', 'attr-name', 'plain-text', 'script'],
      style: {color: 'var(--code-text)'}
    },
    {types: ['deleted'], style: {color: 'var(--danger)'}},
    {types: ['inserted'], style: {color: 'var(--code-string)'}}
  ]
};
