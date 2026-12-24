// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

// Adds the Markdown docs of older releases to the built website, for AI agents:
//   build/9.4/llms.txt, build/9.4/docs.md, build/9.4/docs/whats-new.md, ...
// The pages have the same addresses as the current ones, after the release number. They are converted
// from the source files on each release branch, so the older websites don't have to be built.

import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {version: currentVersion} = createRequire(import.meta.url)('../../modules/core/package.json');

const buildDirectory = fileURLToPath(new URL('../build', import.meta.url));
const llmsTxtPath = path.join(buildDirectory, 'llms.txt');
const websiteOrigin = 'https://deck.gl';
const repositoryUrl = 'https://github.com/visgl/deck.gl';
/** The first release to publish. */
const oldestRelease = '8.9';

/** HTML elements that the docs use for layout. Other names in angle brackets are part of the text. */
const layoutElements =
  'a|b|br|center|div|figcaption|figure|h[1-6]|i|iframe|link|p|script|small|span|style|sup|table|tbody|td|tr|Tabs|TabItem';

/** Compares two release numbers, such as "9.4" and "10.0". */
function compareReleases(a, b) {
  const [aMajor, aMinor] = a.split('.').map(Number);
  const [bMajor, bMinor] = b.split('.').map(Number);
  return aMajor - bMajor || aMinor - bMinor;
}

/** Lists the releases before the current one, newest first. A release exists once it has a X.Y.0 tag. */
function getOlderReleases() {
  const tags = execFileSync('git', ['ls-remote', repositoryUrl, 'refs/tags/v*.0'], {
    encoding: 'utf8'
  });
  return [...tags.matchAll(/refs\/tags\/v(\d+\.\d+)\.0$/gm)]
    .map(match => match[1])
    .filter(
      release =>
        compareReleases(release, oldestRelease) >= 0 && compareReleases(release, currentVersion) < 0
    )
    .sort(compareReleases)
    .reverse();
}

/** Downloads the docs folder of a release branch. */
function downloadDocs(release, directory) {
  const options = {stdio: ['ignore', 'ignore', 'inherit']};
  const branch = `${release}-release`;
  const cloneOptions = ['--quiet', '--depth=1', '--filter=blob:none', '--sparse'];
  execFileSync(
    'git',
    ['clone', ...cloneOptions, '--branch', branch, repositoryUrl, directory],
    options
  );
  execFileSync('git', ['-C', directory, 'sparse-checkout', 'set', 'docs'], options);
}

/** Returns the address of a page without its extension: "docs/layers/README" is at "docs/layers". */
function getPagePath(sourcePath) {
  return sourcePath.replace(/\.mdx?$/, '').replace(/\/README$/, '');
}

/** Returns a link that works outside the page, or null if it leads to a file that doesn't exist. */
function resolveLink(link, {release, sourcePath, pagePaths, docsPaths}) {
  const [target, anchor] = link.replace(`${websiteOrigin}/docs`, '/docs').split('#');
  if (!target || /^[a-z]+:/i.test(target)) {
    return link;
  }
  const repositoryPath = target.startsWith('/')
    ? target.slice(1)
    : path.posix.join(path.posix.dirname(sourcePath), target);
  const pagePath = getPagePath(repositoryPath.replace(/\/$/, ''));
  const fragment = anchor ? `#${anchor}` : '';
  if (pagePaths.has(pagePath)) {
    return `${websiteOrigin}/${release}/${pagePath}.md${fragment}`;
  }
  if (repositoryPath.startsWith('docs/')) {
    // Images and other files are not published with the pages, so they load from the repository.
    return docsPaths.has(repositoryPath)
      ? `${repositoryUrl}/raw/${release}-release/${repositoryPath}`
      : null;
  }
  return target.startsWith('/')
    ? `${websiteOrigin}${link}`
    : `${repositoryUrl}/blob/${release}-release/${repositoryPath}${fragment}`;
}

/** Converts an HTML image to Markdown. */
function convertImage(image) {
  const [, source] = image.match(/\ssrc=["']([^"']+)["']/) || [];
  const [, text = ''] = image.match(/\salt=["']([^"']*)["']/) || [];
  return source ? `![${text}](${source})` : '';
}

/** Converts the parts of a page that are not code. */
function convertText(text, page) {
  return (
    text
      .replace(/^import .* from ['"].*\n/gm, '')
      .replace(/<!--[\s\S]*?-->|\{\/\*[\s\S]*?\*\/\}/g, '')
      // Heading IDs
      .replace(/[ \t]*\{#[\w-]+\}[ \t]*$/gm, '')
      // This paragraph of the introduction links to what was the latest release back then.
      .replace(/<p [^>]*>\s*These docs are for[\s\S]*?<\/p>/, '')
      .replace(/<DocsVersion \/>/g, `deck.gl ${page.release}`)
      // Live examples
      .replace(/<BrowserOnly>[\s\S]*?<\/BrowserOnly>/g, '')
      .replace(/^[ \t]*<(?!Tab)[A-Z]\w*(?:\s[^>]*)?\/>[ \t]*$/gm, '')
      .replace(/^[ \t]+(?=<img )/gm, '')
      .replace(/<img [^>]*>/g, convertImage)
      .replace(
        /!\[[^\]]*\]\(https:\/\/img\.shields\.io\/badge\/([^)]+)-\w+\.svg[^)]*\)/g,
        (_, badge) => `(${decodeURIComponent(badge).replace(/-/g, ' ')})`
      )
      .replace(/^[ \t]*<TabItem [^>]*label="([^"]+)"[^>]*>/gm, '$1:')
      .replace(/<iframe [^>]*title="([^"]+)" src="([^"]+)"[\s\S]*?<\/iframe>/g, '[$1]($2)')
      .replace(/<a [^>]*href=["']([^"']+)["'][^>]*>([^<]+)<\/a>/g, '[$2]($1)')
      // A line break inside a line separates two words.
      .replace(/(\S)<br ?\/?>(?=\S)/g, '$1 ')
      .replace(new RegExp(`^[ \\t]*(?=</?(?:${layoutElements})\\b)`, 'gm'), '')
      .replace(new RegExp(`</?(?:${layoutElements})(?:\\s[^>]*)?/?>`, 'g'), '')
      .replace(/(\]\()([^)\s]+)/g, (match, start, link) => {
        const resolvedLink = resolveLink(link, page);
        if (!resolvedLink) {
          page.brokenLinks.push(`${page.sourcePath}: ${link}`);
        }
        return start + (resolvedLink || link);
      })
  );
}

/** Converts a source page to plain Markdown, with the release under its title. */
function convertPage(source, page) {
  const markdown = source
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    // Keeps code blocks and inline code as they are.
    .split(/(^[ \t]*```[\s\S]*?^[ \t]*```[ \t]*$|`[^`\n]+`)/m)
    .map((part, index) => (index % 2 ? part : convertText(part, page)))
    .join('')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const versionLine = `deck.gl ${page.release}`;
  return /^# .+$/m.test(markdown)
    ? `${markdown.replace(/^# .+$/m, title => `${title}\n\n${versionLine}\n`).replace(/\n{3,}/g, '\n\n')}\n`
    : `${versionLine}\n\n${markdown}\n`;
}

/** Lists the pages under the headings of the docs sidebar. */
function formatIndex(items, pages, depth = 2) {
  return items
    .map(item => {
      if (item.items) {
        const heading = `${'#'.repeat(Math.min(depth, 6))} ${item.label}`;
        // A category can have a page of its own.
        const children = item.link?.id ? [item.link.id, ...item.items] : item.items;
        return `\n${heading}\n\n${formatIndex(children, pages, depth + 1)}`;
      }
      const page = pages.get(getPagePath(`docs/${item.id || item}`));
      return page ? `- [${page.title}](${page.url})\n` : '';
    })
    .join('');
}

/** Writes the pages and the index of one release. */
function addRelease(release, sourceDirectory) {
  const docsPaths = new Set(
    readdirSync(path.join(sourceDirectory, 'docs'), {recursive: true}).map(
      docsPath => `docs/${docsPath.split(path.sep).join('/')}`
    )
  );
  const sourcePaths = [...docsPaths].filter(docsPath => /\.mdx?$/.test(docsPath));
  const pagePaths = new Set(sourcePaths.map(getPagePath));
  const brokenLinks = [];
  const pages = new Map();

  for (const sourcePath of sourcePaths) {
    const pagePath = getPagePath(sourcePath);
    const source = readFileSync(path.join(sourceDirectory, sourcePath), 'utf8');
    const markdown = convertPage(source, {
      release,
      sourcePath,
      pagePaths,
      docsPaths,
      brokenLinks
    });
    const outputPath = path.join(buildDirectory, release, `${pagePath}.md`);
    mkdirSync(path.dirname(outputPath), {recursive: true});
    writeFileSync(outputPath, markdown);
    pages.set(pagePath, {
      title: markdown.match(/^# (.+)$/m)?.[1] || path.posix.basename(pagePath),
      url: `${websiteOrigin}/${release}/${pagePath}.md`
    });
  }

  const sidebar = JSON.parse(
    readFileSync(path.join(sourceDirectory, 'docs/table-of-contents.json'), 'utf8')
  );
  const summary = `# deck.gl\n\n> Docs for deck.gl ${release}.\n`;
  const index = `${summary}${formatIndex(sidebar, pages)}`.replace(/\n{3,}/g, '\n\n');
  writeFileSync(path.join(buildDirectory, release, 'llms.txt'), index);

  console.log(`Added ${pages.size} pages for deck.gl ${release}.`);
  if (brokenLinks.length > 0) {
    console.warn(`Links to missing pages:\n  ${brokenLinks.join('\n  ')}`);
  }
}

/** Tells agents how to find the older docs from the current index. */
function linkReleases(releases) {
  const [latest] = releases;
  const line =
    `For older releases (${releases.join(', ')}), put the release in the address, ` +
    `such as ${websiteOrigin}/${latest}/llms.txt or ${websiteOrigin}/${latest}/docs/whats-new.md.`;
  const llmsTxt = readFileSync(llmsTxtPath, 'utf8');
  writeFileSync(
    llmsTxtPath,
    llmsTxt.replace(/^> .+$/m, summary => `${summary}\n\n${line}`)
  );
}

if (!existsSync(llmsTxtPath)) {
  throw new Error('Build the website before adding the older docs.');
}
const releases = getOlderReleases();
for (const release of releases) {
  const temporaryDirectory = mkdtempSync(path.join(tmpdir(), `deck.gl-${release}-`));
  try {
    downloadDocs(release, temporaryDirectory);
    addRelease(release, temporaryDirectory);
  } finally {
    rmSync(temporaryDirectory, {recursive: true, force: true});
  }
}
if (releases.length > 0) {
  linkReleases(releases);
}
