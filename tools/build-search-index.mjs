#!/usr/bin/env node
/**
 * build-search-index.mjs — static, client-side search for the library
 *
 * 1. Indexes every `##` / `###` / `####` heading in the root Markdown docs
 *    (system-design-*.md -> kind "design", everything else -> kind "guide")
 * 2. Indexes the 158 glossary terms, each with its one-line definition
 * 3. Indexes every diagram title and label from diagrams/json/*.json
 *    (architecture components, sequence participants/messages, lifecycle states)
 *
 * Writes:
 *   site/search/index.html   one self-contained page (fetch + filter + highlight)
 *   site/search/index.json   the static index it loads
 *
 * Zero dependencies. Run standalone: node tools/build-search-index.mjs
 * Or via the Pages build:       node tools/build-pages.mjs
 *
 * Doc results link to the Markdown source on GitHub (the Pages build only
 * publishes diagrams, not the docs). Diagram results link to the interactive
 * page under ../diagrams/.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const REPO_URL = 'https://github.com/aishwary11/system-design/blob/master/';
const CATEGORY_DIRS = ['system-design', 'features', 'concepts', 'reference'];
const SKIP_HEADINGS = new Set(['on this page', 'contents', 'table of contents']);
const MAX_SNIPPET = 220;

const stripMd = (s) =>
  String(s)
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*`~]/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * GitHub's heading anchor algorithm: render the Markdown, lowercase, drop
 * punctuation, then turn EACH space into a hyphen. Removing "&" from
 * "Failure Modes & Recovery" leaves two spaces, so GitHub's anchor is
 * "failure-modes--recovery" (the docs' own tables of contents use exactly
 * that), not "failure-modes-recovery".
 */
const ghSlug = (s) =>
  String(s)
    .replace(/<[^>]+>/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*`~]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .trim()
    .replace(/ /g, '-');

function findAnchor(lines, i) {
  for (let j = i - 1; j >= 0 && j >= i - 3; j--) {
    const m = lines[j].match(/<a id="([^"]+)"><\/a>/);
    if (m) return m[1];
  }
  return '';
}

function uniqueSlug(used, text) {
  const base = ghSlug(text) || 'section';
  if (!used.has(base)) {
    used.set(base, 1);
    return base;
  }
  let n = used.get(base);
  let candidate = `${base}-${n}`;
  while (used.has(candidate)) {
    n += 1;
    candidate = `${base}-${n}`;
  }
  used.set(base, n + 1);
  used.set(candidate, 1);
  return candidate;
}

function readDoc(root, file) {
  const md = readFileSync(join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const lines = md.split('\n');
  const isGlossary = file === 'GLOSSARY.md';
  // The 58 design docs are system-design-*.md; system-design-concepts.md is the
  // concept guide that the designs link to, not a design of its own.
  const kind = file.startsWith('system-design-') && file !== 'system-design-concepts.md' ? 'design' : 'guide';
  const titleLine = lines.find((line) => /^#\s+/.test(line));
  const title = stripMd(titleLine ? titleLine.replace(/^#\s+/, '') : file) || file;
  const url = REPO_URL + file;
  const entries = [{ t: title, k: kind, d: title, u: url }];
  const used = new Map();

  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^(#{2,4})\s+(.+?)\s*$/);
    if (h) {
      const text = stripMd(h[2]);
      if (!text || SKIP_HEADINGS.has(text.toLowerCase())) continue;
      if (!/[\p{L}\p{N}]/u.test(text)) continue;
      if (!(isGlossary && h[1] === '###')) {
        const explicit = findAnchor(lines, i);
        if (explicit) used.set(explicit, 1);
        const anchor = explicit || uniqueSlug(used, text);
        entries.push({ t: text, k: kind, d: title, u: `${url}#${anchor}`, y: 'heading' });
      }
    }

    if (!isGlossary) continue;
    const term = lines[i].match(/^###\s+(.+?)\s*$/);
    if (!term) continue;
    const text = stripMd(term[1]);
    if (!text) continue;
    const explicit = findAnchor(lines, i);
    if (explicit) used.set(explicit, 1);
    const anchor = explicit || uniqueSlug(used, text);
    let definition = '';
    for (let j = i + 1; j < lines.length && j < i + 6; j++) {
      const line = lines[j].trim();
      if (!line || line.startsWith('**Failure') || line.startsWith('**Go deeper')) continue;
      if (/^#{1,3}\s/.test(line) || line.startsWith('<')) break;
      definition = stripMd(line);
      break;
    }
    entries.push({
      t: text,
      k: kind,
      d: title,
      u: `${url}#${anchor}`,
      s: definition.slice(0, MAX_SNIPPET),
      y: 'term',
    });
  }
  return { title, kind, entries };
}

function readSpecs(root) {
  const dir = join(root, 'diagrams', 'json');
  const entries = [];
  let diagrams = 0;
  let unmapped = 0;

  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    let spec;
    try {
      spec = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch {
      continue;
    }
    const title = stripMd(spec.meta?.title || file.replace(/\.json$/, ''));
    const output = spec.meta?.output;
    if (!output) continue;

    let category = CATEGORY_DIRS.find((cat) => existsSync(join(root, 'diagrams', cat, output)));
    let href = '';
    if (category) href = `../diagrams/${category}/${output}`;
    else if (existsSync(join(root, 'diagrams', output))) href = `../diagrams/${output}`;
    if (!href) {
      unmapped += 1;
      continue;
    }
    diagrams += 1;
    entries.push({ t: title, k: 'diagram', d: title, u: href, y: 'title' });

    const seen = new Set();
    const addLabel = (label, sublabel, type) => {
      const text = stripMd(label || '');
      if (!text || !/[\p{L}\p{N}]/u.test(text)) return;
      const key = text + '\u0000' + (sublabel || '');
      if (seen.has(key)) return;
      seen.add(key);
      const entry = { t: text, k: 'diagram', d: title, u: href, y: type };
      if (sublabel) entry.s = stripMd(sublabel);
      entries.push(entry);
    };

    if (spec.diagram_type === 'architecture') {
      for (const c of spec.components || []) addLabel(c.label, c.sublabel, 'label');
    } else if (spec.diagram_type === 'sequence') {
      for (const p of spec.participants || []) addLabel(p.label || p.id, '', 'participant');
      for (const m of spec.messages || []) addLabel(m.label, '', 'message');
    } else if (spec.diagram_type === 'lifecycle') {
      for (const s of spec.states || []) addLabel(s.label, s.sublabel, 'state');
      for (const t of spec.transitions || []) addLabel(t.label, '', 'transition');
    }
  }
  return { entries, diagrams, unmapped };
}

export function buildSearchIndex(root, site) {
  const docs = readdirSync(root)
    .filter((f) => f.endsWith('.md'))
    .sort();
  const docEntries = [];
  const docCounts = { design: 0, guide: 0 };
  for (const file of docs) {
    const doc = readDoc(root, file);
    docEntries.push(...doc.entries);
    docCounts[doc.kind] += 1;
  }
  const specs = readSpecs(root);
  const entries = [...docEntries, ...specs.entries];

  const counts = { design: 0, guide: 0, diagram: 0 };
  for (const e of entries) counts[e.k] += 1;

  for (const e of entries) if (e.d === e.t) delete e.d;

  const index = {
    counts,
    docs: docs.length,
    designs: docCounts.design,
    guides: docCounts.guide,
    diagrams: specs.diagrams,
    entries,
  };

  const outDir = join(site, 'search');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'index.json'), JSON.stringify(index));
  writeFileSync(join(outDir, 'index.html'), renderPage(index));

  return {
    entries: entries.length,
    docs: docs.length,
    designs: docCounts.design,
    guides: docCounts.guide,
    diagrams: specs.diagrams,
    unmapped: specs.unmapped,
    counts,
  };
}

function renderPage(index) {
  const total = index.entries.length;
  const itemTotal = index.docs + index.diagrams;
  const fmt = (n) => n.toLocaleString('en-US');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Search — System Design Library</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; margin: 0; }
  body { font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; background: #0d1117; color: #e6edf3; }
  a { color: #58a6ff; text-decoration: none; }
  .wrap { max-width: 900px; margin: 0 auto; padding: 40px 20px 64px; }
  header { margin-bottom: 22px; }
  .crumbs { color: #8b949e; font-size: .85rem; display: flex; gap: 8px 18px; flex-wrap: wrap; }
  h1 { font-size: 1.8rem; letter-spacing: -.02em; margin: 14px 0 6px; }
  .lede { color: #8b949e; max-width: 64ch; }
  .lede b { color: #e6edf3; font-weight: 600; }
  form { display: flex; gap: 10px; margin-top: 24px; }
  .field { position: relative; flex: 1; }
  input[type=search] { width: 100%; font: inherit; font-size: 1.05rem; padding: 14px 44px 14px 16px; color: #e6edf3; background: #161b22; border: 1px solid #30363d; border-radius: 10px; outline: none; }
  input[type=search]:focus { border-color: #58a6ff; box-shadow: 0 0 0 3px rgba(88,166,255,.18); }
  input[type=search]::placeholder { color: #6e7681; }
  #clear { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: #8b949e; font-size: 1.1rem; cursor: pointer; }
  #clear:hover { color: #e6edf3; background: #21262d; }
  #clear[hidden] { display: none; }
  fieldset { border: 0; margin: 0; padding: 0; min-inline-size: 0; }
  .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 16px 0 6px; }
  .chip { font: inherit; font-size: .85rem; color: #c9d1d9; background: #161b22; border: 1px solid #30363d; border-radius: 999px; padding: 6px 12px; cursor: pointer; }
  .chip:hover { border-color: #58a6ff; }
  .chip[aria-pressed=true] { color: #0d1117; background: #58a6ff; border-color: #58a6ff; font-weight: 600; }
  .chip .n { opacity: .7; margin-left: 5px; font-weight: 400; }
  .status { color: #8b949e; font-size: .85rem; min-height: 20px; margin: 10px 0 0; }
  .idle { color: #8b949e; margin-top: 22px; }
  .idle p + p { margin-top: 10px; }
  .idle b { color: #e6edf3; }
  .idle .try { display: inline-block; margin: 2px 6px 2px 0; padding: 2px 9px; border: 1px solid #30363d; border-radius: 999px; font-size: .85rem; color: #c9d1d9; }
  .idle .try:hover { border-color: #58a6ff; color: #58a6ff; }
  #results { list-style: none; padding: 0; margin: 18px 0 0; display: grid; gap: 8px; }
  #results[hidden], #empty[hidden], #idle[hidden] { display: none; }
  .hit { display: block; background: #161b22; border: 1px solid #30363d; border-radius: 10px; padding: 12px 14px; color: inherit; transition: border-color .12s; }
  .hit:hover { border-color: #58a6ff; }
  .hit .row { display: flex; align-items: baseline; gap: 9px; flex-wrap: wrap; }
  .badge { flex: none; font-size: .7rem; letter-spacing: .04em; text-transform: uppercase; font-weight: 600; padding: 1px 7px; border-radius: 4px; }
  .b-design { color: #79c0ff; background: rgba(88,166,255,.12); }
  .b-guide { color: #7ee787; background: rgba(126,231,135,.12); }
  .b-diagram { color: #d2a8ff; background: rgba(210,168,255,.12); }
  .hit .text { font-weight: 550; }
  .hit .doc { color: #8b949e; font-size: .8rem; }
  .hit .doc::before { content: "· "; }
  .hit .snip { display: block; color: #8b949e; font-size: .86rem; margin-top: 4px; }
  mark { color: #f2cc60; background: transparent; font-weight: 650; }
  #empty { margin-top: 22px; color: #8b949e; }
  #empty b { color: #e6edf3; }
  #note { color: #8b949e; font-size: .8rem; margin-top: 14px; }
  footer { margin-top: 48px; padding-top: 16px; border-top: 1px solid #21262d; color: #8b949e; font-size: .8rem; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  @media (max-width: 560px) {
    .wrap { padding-top: 24px; }
    h1 { font-size: 1.45rem; }
    form { flex-wrap: wrap; }
    .hit { padding: 11px 12px; }
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <p class="crumbs"><a href="../">← All diagrams</a><a href="https://github.com/aishwary11/system-design">source on GitHub ↗</a></p>
    <h1>🔎 Search the library</h1>
    <p class="lede">One static index over <b>${fmt(index.docs)} docs</b> — every heading, every glossary term — and <b>${fmt(index.diagrams)} diagrams</b> — every title and label. <b>${fmt(total)}</b> entries, searched entirely in your browser.</p>
  </header>

  <search><form id="search-form">
    <div class="field">
      <input id="q" type="search" name="q" autocomplete="off" spellcheck="false"
             placeholder="Search a design, a section, a term, a service…" aria-label="Search the library">
      <button id="clear" type="button" title="Clear search (Esc)" aria-label="Clear search" hidden>×</button>
    </div>
    <button type="submit" class="sr-only">Search</button>
  </form></search>

  <fieldset class="chips" aria-label="Filter results">
    <legend class="sr-only">Filter results</legend>
    <button class="chip" type="button" data-kind="all" aria-pressed="true">All <span class="n">${fmt(itemTotal)}</span></button>
    <button class="chip" type="button" data-kind="design" aria-pressed="false">Designs <span class="n">${fmt(index.designs)}</span></button>
    <button class="chip" type="button" data-kind="guide" aria-pressed="false">Guides <span class="n">${fmt(index.guides)}</span></button>
    <button class="chip" type="button" data-kind="diagram" aria-pressed="false">Diagrams <span class="n">${fmt(index.diagrams)}</span></button>
  </fieldset>

  <p class="status" id="status" aria-live="polite"></p>

  <section class="idle" id="idle">
    <p>Type a topic to jump to the section that covers it — <b>consistent hashing</b>, <b>outbox</b>, <b>Redis Iris</b>, <b>failure modes</b>, <b>idempotency</b>.</p>
    <p>Try: <a class="try" href="?q=consistent%20hashing">consistent hashing</a><a class="try" href="?q=outbox">outbox</a><a class="try" href="?q=idempotency">idempotency</a><a class="try" href="?q=Redis%20Iris">Redis Iris</a></p>
    <p class="status">Press <b>/</b> to focus the search from anywhere, <b>Esc</b> to clear it.</p>
  </section>

  <p id="empty" hidden></p>
  <ol id="results" aria-label="Search results" hidden></ol>
  <p id="note" hidden></p>

  <footer>
    <span>Generated by <code>tools/build-search-index.mjs</code></span>
    <span>${fmt(index.entries.length)} entries · ${fmt(index.designs)} designs · ${fmt(index.guides)} guides · ${fmt(index.diagrams)} diagrams</span>
  </footer>
</div>
<script>
(function () {
  "use strict";
  var els = {
    form: document.getElementById("search-form"),
    q: document.getElementById("q"),
    clear: document.getElementById("clear"),
    chips: Array.prototype.slice.call(document.querySelectorAll(".chip")),
    status: document.getElementById("status"),
    results: document.getElementById("results"),
    idle: document.getElementById("idle"),
    empty: document.getElementById("empty"),
    note: document.getElementById("note")
  };
  var index = null;
  var kind = "all";
  var timer = null;
  var LIMIT = 80;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function escapeRe(s) {
    return s.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");
  }
  function markTerms(text, terms) {
    if (!terms.length) return esc(text);
    var rx = new RegExp("(" + terms.map(escapeRe).join("|") + ")", "gi");
    var parts = String(text).split(rx);
    var out = "";
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var hit = false;
      for (var j = 0; j < terms.length; j++) {
        if (part.toLowerCase() === terms[j].toLowerCase()) { hit = true; break; }
      }
      out += hit ? "<mark>" + esc(part) + "</mark>" : esc(part);
    }
    return out;
  }

  function setUrl(q) {
    var url = new URL(location.href);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    if (kind !== "all") url.searchParams.set("kind", kind); else url.searchParams.delete("kind");
    history.replaceState(null, "", url);
  }

  function itemHtml(e, terms) {
    var badge = e.k === "design" ? "Design" : e.k === "guide" ? "Guide" : "Diagram";
    var doc = e.d && e.d !== e.t ? '<span class="doc">' + esc(e.d) + "</span>" : "";
    var snip = e.s ? '<span class="snip">' + markTerms(e.s, terms) + "</span>" : "";
    return '<li><a class="hit" href="' + esc(e.u) + '"><span class="row">' +
      '<span class="badge b-' + e.k + '">' + badge + "</span>" +
      '<span class="text">' + markTerms(e.t, terms) + "</span>" + doc +
      "</span>" + snip + "</a></li>";
  }

  function score(e, q, terms) {
    var t = e.t.toLowerCase(), d = (e.d || e.t).toLowerCase(), s = 0;
    if (t === q) s += 140;
    else if (t.indexOf(q) === 0) s += 90;
    else if (t.indexOf(" " + q) >= 0) s += 70;
    else if (t.indexOf(q) >= 0) s += 45;
    if (d.indexOf(q) >= 0) s += 25;
    for (var i = 0; i < terms.length; i++) {
      var term = terms[i];
      if (t.indexOf(term) === 0 || t.indexOf(" " + term) >= 0) s += 6;
      if (d.indexOf(term) >= 0) s += 2;
    }
    if (e.k === "diagram") s += 1;
    return s;
  }

  function render() {
    if (!index) return;
    var q = els.q.value.trim();
    var terms = q.toLowerCase().split(/\\s+/).filter(Boolean);
    setUrl(q);
    els.clear.hidden = !q;
    els.idle.hidden = !!q;
    els.results.hidden = !q;
    els.empty.hidden = true;
    els.note.hidden = true;

    if (!q) {
      els.status.textContent = "";
      els.results.innerHTML = "";
      return;
    }

    var pool = kind === "all" ? index.entries : index.entries.filter(function (e) { return e.k === kind; });
    var matches = [];
    for (var i = 0; i < pool.length; i++) {
      var e = pool[i];
      var hay = (e.t + " " + (e.d || e.t) + " " + (e.s || "")).toLowerCase();
      var ok = true;
      for (var j = 0; j < terms.length; j++) {
        if (hay.indexOf(terms[j]) < 0) { ok = false; break; }
      }
      if (ok) matches.push([score(e, q.toLowerCase(), terms), e]);
    }
    matches.sort(function (a, b) {
      return b[0] - a[0] || a[1].t.localeCompare(b[1].t);
    });

    if (!matches.length) {
      els.results.innerHTML = "";
      els.empty.textContent = "No matches for “" + q + "”. Try a shorter term or a different filter.";
      els.empty.hidden = false;
      els.status.textContent = "No matches";
      return;
    }

    var shown = matches.slice(0, LIMIT);
    els.results.innerHTML = shown.map(function (pair) { return itemHtml(pair[1], terms); }).join("");
    els.status.textContent = matches.length + (matches.length === 1 ? " match" : " matches") +
      (matches.length > LIMIT ? " · showing the first " + LIMIT : "");
    if (matches.length > LIMIT) {
      els.note.textContent = "Only the first " + LIMIT + " matches are shown. Add another word to narrow the list.";
      els.note.hidden = false;
    }
  }

  function selectKind(next) {
    kind = next;
    els.chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.getAttribute("data-kind") === kind ? "true" : "false");
    });
    render();
  }

  els.form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    clearTimeout(timer);
    render();
  });
  els.q.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(render, 60);
  });
  els.clear.addEventListener("click", function () {
    els.q.value = "";
    els.q.focus();
    render();
  });
  els.chips.forEach(function (chip) {
    chip.addEventListener("click", function () { selectKind(chip.getAttribute("data-kind")); });
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "/" && document.activeElement !== els.q) {
      ev.preventDefault();
      els.q.focus();
    } else if (ev.key === "Escape") {
      if (els.q.value) {
        els.q.value = "";
        render();
      }
      els.q.blur();
    }
  });

  var params = new URLSearchParams(location.search);
  if (params.get("q")) els.q.value = params.get("q");
  selectKind(params.get("kind") === "design" || params.get("kind") === "guide" || params.get("kind") === "diagram" ? params.get("kind") : "all");

  fetch("index.json")
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      index = data;
      render();
    })
    .catch(function () {
      els.status.textContent = "The search index could not load. Open this page over HTTP — the published site or a local server — rather than from the file system.";
    });
})();
</script>
</body>
</html>
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = process.cwd();
  const stats = buildSearchIndex(root, join(root, 'site'));
  console.log(
    `search: ${stats.entries} entries (${stats.designs} designs, ${stats.guides} guides, ${stats.diagrams} diagrams) -> site/search/`
  );
  if (stats.unmapped) console.warn(`  warn: ${stats.unmapped} diagram specs have no page under diagrams/ and were skipped`);
}
