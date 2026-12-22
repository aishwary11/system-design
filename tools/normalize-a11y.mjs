#!/usr/bin/env node
/**
 * normalize-a11y.mjs — fix generated diagram page markup for accessibility
 * and HTML validation:
 *   div[role=group]  -> fieldset (with a legend)
 *   div[role=region] -> section
 *   div[role=dialog] -> dialog
 *   div[aria-label] without a role -> section
 *   role=status      -> removed (the live region keeps aria-live="polite")
 *   role=presentation -> role=none
 *
 * Idempotent. Called by tools/archify-all.mjs after `deliver` + hoistRuntime,
 * because the Archify skill regenerates pages from its own template.
 * Usage: node tools/normalize-a11y.mjs
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIAGRAMS = join(ROOT, 'diagrams');
const CSS_OUT = join(DIAGRAMS, 'archify.css');
const PAGE_DIRS = ['', 'concepts', 'features', 'system-design']
  .map((d) => (d ? join(DIAGRAMS, d) : DIAGRAMS))
  .filter(existsSync);

const CSS_MARKER = '/* a11y-normalized */';
const A11Y_CSS = `${CSS_MARKER}
fieldset { border: 0; margin: 0; padding: 0; min-inline-size: 0; }
dialog { margin: 0; padding: 0; inset: auto; }
dialog.diagram-guide, dialog.semantic-lens { display: block; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
`;
const SR_ONLY_CSS = '.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }';

function addFieldsetLegends(html) {
  const re = /<fieldset\b[^>]*>/g;
  let out = '';
  let pos = 0;
  let match;
  while ((match = re.exec(html))) {
    const end = re.lastIndex;
    if (/^\s*<legend\b/.test(html.slice(end))) continue;
    const label = match[0].match(/\baria-label="([^"]*)"/);
    if (!label) continue;
    out += html.slice(pos, end) + `<legend class="sr-only">${label[1]}</legend>`;
    pos = end;
  }
  return out + html.slice(pos);
}

function convertContainer(html, role, newTag) {
  const openRe = new RegExp('<div[^>]*role="' + role + '"[^>]*>', 'g');
  const edits = [];
  let match;
  while ((match = openRe.exec(html))) {
    const openStart = match.index;
    const openEnd = openRe.lastIndex;
    const tagRe = /<\/?div\b[^>]*>/g;
    tagRe.lastIndex = openEnd;
    let depth = 1;
    let closeStart = -1;
    let closeEnd = -1;
    let t;
    while ((t = tagRe.exec(html))) {
      if (t[0].startsWith('</')) depth -= 1;
      else if (!t[0].endsWith('/>')) depth += 1;
      if (depth === 0) {
        closeStart = t.index;
        closeEnd = tagRe.lastIndex;
        break;
      }
    }
    if (closeStart < 0) throw new Error(`unbalanced div[role=${role}] container`);
    const newOpen = match[0]
      .replace(/^<div\b/, `<${newTag}`)
      .replace(' role="' + role + '"', '');
    edits.push({ start: openStart, end: openEnd, text: newOpen });
    edits.push({ start: closeStart, end: closeEnd, text: `</${newTag}>` });
    openRe.lastIndex = closeEnd;
  }
  for (let i = edits.length - 1; i >= 0; i -= 1) {
    const e = edits[i];
    html = html.slice(0, e.start) + e.text + html.slice(e.end);
  }
  return html;
}

export function normalizeA11y({ quiet = false } = {}) {
  const pages = PAGE_DIRS.flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.html'))
      .map((f) => join(dir, f))
  );
  let changed = 0;

  for (const file of pages) {
    const before = readFileSync(file, 'utf8');
    let html = before;
    // A div with only an accessible name needs an element that accepts it.
    html = html.replace(/<div\b(?=[^>]*\baria-label=)(?![^>]*\brole=)([^>]*)>/g, '<div role="region"$1>');
    html = convertContainer(html, 'group', 'fieldset');
    html = convertContainer(html, 'region', 'section');
    html = convertContainer(html, 'dialog', 'dialog');
    html = html.replace(/ role="status"/g, '');
    html = html.replace(/\brole="presentation"/g, 'role="none"');
    html = html.replace(/<span id="focus-label"><\/span>/g, '<span id="focus-label">Semantic passport</span>');
    html = html.replace(/<a class="semantic-passport-repository" id="focus-repository" target="_blank"/g, '<a class="semantic-passport-repository" id="focus-repository" href="#" target="_blank"');
    html = addFieldsetLegends(html);
    html = html.replace(/[ \t]+$/gm, '');
    if (html !== before) {
      writeFileSync(file, html);
      changed += 1;
    }
  }

  if (existsSync(CSS_OUT)) {
    const css = readFileSync(CSS_OUT, 'utf8');
    if (!css.includes(CSS_MARKER)) writeFileSync(CSS_OUT, css.trimEnd() + '\n' + A11Y_CSS);
    else if (!css.includes('.sr-only')) writeFileSync(CSS_OUT, css.trimEnd() + '\n' + SR_ONLY_CSS + '\n');
  }

  if (!quiet) console.log(`a11y: normalized ${changed}/${pages.length} diagram page(s)`);
  return { pages: pages.length, changed };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  normalizeA11y();
}
