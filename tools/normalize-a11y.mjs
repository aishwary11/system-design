#!/usr/bin/env node
/**
 * normalize-a11y.mjs — replace generic ARIA role containers in generated
 * diagram pages with native HTML elements (SonarQube Web:S6819):
 *   div[role=group]  -> fieldset
 *   div[role=region] -> section
 *   div[role=dialog] -> dialog
 *   role=status      -> removed (the live region keeps aria-live="polite")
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
`;

function convertContainer(html, role, newTag) {
  const openRe = new RegExp(`<div\\b[^>]*\\brole="${role}"[^>]*>`, 'g');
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
      .replace(new RegExp(`\\s+role="${role}"`), '');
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
    html = convertContainer(html, 'group', 'fieldset');
    html = convertContainer(html, 'region', 'section');
    html = convertContainer(html, 'dialog', 'dialog');
    html = html.replace(/ role="status"/g, '');
    if (html !== before) {
      writeFileSync(file, html);
      changed += 1;
    }
  }

  if (existsSync(CSS_OUT)) {
    const css = readFileSync(CSS_OUT, 'utf8');
    if (!css.includes(CSS_MARKER)) writeFileSync(CSS_OUT, css.trimEnd() + '\n' + A11Y_CSS);
  }

  if (!quiet) console.log(`a11y: normalized ${changed}/${pages.length} diagram page(s)`);
  return { pages: pages.length, changed };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  normalizeA11y();
}
