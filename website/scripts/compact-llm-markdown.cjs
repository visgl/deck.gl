// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Makes the generated Markdown pages shorter for AI agents, and says which release they describe.
// The plugins run inside @signalwire/docusaurus-plugin-llms-txt, on the HTML tree of each page.

const {version} = require('../../modules/core/package.json');

/** The release that the pages describe, such as "deck.gl 10.0" or "deck.gl 10.1 (prerelease)". */
const docsVersion = `deck.gl ${version.split('.').slice(0, 2).join('.')}${
  version.includes('-') ? ' (prerelease)' : ''
}`;

/** Tests an element for a class name. */
function hasClass(node, className) {
  return Boolean(node.properties?.className?.includes(className));
}

/** Joins all the text inside a node. */
function getText(node) {
  return node.type === 'text' ? node.value : (node.children || []).map(getText).join('');
}

/** Reads the text of a shields.io badge, such as "(from v10.0)". Returns null for other nodes. */
function getBadgeText(node) {
  const source = node.tagName === 'img' ? node.properties.src : '';
  const badge = source?.match(/img\.shields\.io\/badge\/(.+)-\w+\.svg/);
  return badge ? `(${decodeURIComponent(badge[1]).replace(/-/g, ' ')})` : null;
}

/** Makes a code block inline, because a Markdown table cell cannot hold several lines. */
function getInlineCode(block) {
  const text = getText(block).trim().replace(/\s*\n\s*/g, ' ');
  return {type: 'element', tagName: 'code', properties: {}, children: [{type: 'text', value: text}]};
}

/** Removes heading links and comments, replaces badges with text, and joins code lines. */
function compactChildren(parent, isInTableCell = false) {
  if (parent.children.some(node => hasClass(node, 'token-line'))) {
    // Each line is a block that also ends with a line break, which would double every line ending.
    parent.children = [{type: 'text', value: parent.children.map(getText).join('\n')}];
    return;
  }
  parent.children = parent.children
    .filter(node => node.type !== 'comment' && !hasClass(node, 'hash-link'))
    .map(node => {
      if (isInTableCell && node.tagName === 'pre') {
        compactChildren(node);
        return getInlineCode(node);
      }
      const badgeText = getBadgeText(node);
      return badgeText ? {type: 'text', value: badgeText} : node;
    });
  for (const node of parent.children) {
    if (node.children) {
      compactChildren(node, isInTableCell || node.tagName === 'td');
    }
  }
}

/** Finds the parent of the first `h1`, in reading order. */
function findTitleParent(node) {
  for (const child of node.children || []) {
    const parent = child.tagName === 'h1' ? node : findTitleParent(child);
    if (parent) {
      return parent;
    }
  }
  return null;
}

/** Shortens a page without removing its content. */
function rehypeCompact() {
  return tree => compactChildren(tree);
}

/** Adds the release under the page title, or at the top of a page that has no title. */
function rehypeDocsVersion() {
  return tree => {
    const {children} = findTitleParent(tree) || tree;
    const titleIndex = children.findIndex(node => node.tagName === 'h1');
    children.splice(titleIndex + 1, 0, {
      type: 'element',
      tagName: 'p',
      properties: {},
      children: [{type: 'text', value: docsVersion}]
    });
  };
}

module.exports = {docsVersion, rehypeCompact, rehypeDocsVersion};
