#!/usr/bin/env node
/**
 * One-shot migration script: converts legacy Flask blog posts
 * (blog_server/posts/**) into normalized Astro content-collection
 * markdown files (src/content/blog/*.md).
 *
 * There are three incompatible legacy HTML formats in the source data:
 *
 *   Type A — static HTML: content lives directly in the DOM
 *            (<h2 class="header">, <p class="text">, <p class="footer">).
 *   Type B — content lives in JS template-literal variables inside a
 *            <script> block (headerText / bodyText / footerText), the
 *            DOM elements themselves are empty placeholders.
 *   Type C — only a single combined `stringText` template literal
 *            exists; no separate header/footer. The first non-blank
 *            line becomes the title, the rest becomes the body, and a
 *            trailing sign-off phrase is peeled out on a best-effort
 *            basis.
 *
 * This is kept as a provenance record of the migration — it is not
 * meant to be run again against the same source data.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(REPO_ROOT, 'blog_server', 'posts');
const OUT_DIR = path.join(REPO_ROOT, 'src', 'content', 'blog');

const SKIP_FILES = new Set(['default_blog.txt', '.gitkeep']);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Recursively collect every file under `dir`, skipping SKIP_FILES. */
function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let results = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walk(full));
    } else if (!SKIP_FILES.has(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

/** Title-case a folder name into the canonical category label. */
function toCategory(folderName) {
  return folderName.charAt(0).toUpperCase() + folderName.slice(1).toLowerCase();
}

/**
 * Derive the slug/filename base from the original filename, per the
 * rules: lowercase, spaces -> hyphens, commas dropped (effectively
 * merged into the surrounding hyphen), letter/digit boundaries
 * hyphenated (e.g. "chapter8" -> "chapter-8").
 */
function slugifyFilename(filename) {
  const base = filename.replace(/\.[^.]+$/, '');
  let slug = base
    .toLowerCase()
    .replace(/[\s,_]+/g, '-') // spaces, commas, underscores -> hyphen
    .replace(/([a-z])(\d)/g, '$1-$2') // letter immediately followed by digit
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return slug;
}

/**
 * Normalize a raw extracted text blob into markdown paragraphs.
 * - If the source already contains blank-line-separated blocks, treat
 *   each block as its own paragraph.
 * - Otherwise, collapse internal newlines/whitespace into single
 *   spaces (single soft-wrapped paragraph).
 * Never rewords or corrects the content itself.
 */
function normalizeParagraphs(raw) {
  if (!raw) return '';
  const blocks = raw
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length > 1) {
    return blocks.map((b) => b.replace(/[ \t]*\r?\n[ \t]*/g, ' ').replace(/[ \t]+/g, ' ').trim()).join('\n\n');
  }
  return raw
    .trim()
    .replace(/[ \t]*\r?\n[ \t]*/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Given a raw footer string, detect a leading YYYY-MM-DD date (as seen
 * in Proverbs/wisdom_nuggets.html, where the footer embeds a literal
 * date before the sign-off text, separated by a stray <br>). Returns
 * { date, signoff }; date is undefined when no date prefix is found.
 */
function splitFooterDate(footerRaw) {
  const trimmed = footerRaw.trim();
  const m = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s*(?:<br\s*\/?>\s*)?([\s\S]*)$/i);
  if (m) {
    return { date: m[1], signoff: m[2].trim() };
  }
  return { date: undefined, signoff: trimmed };
}

function matchTemplateLiteral(html, varName) {
  const re = new RegExp('const\\s+' + varName + '\\s*=\\s*`([\\s\\S]*?)`', 'i');
  const m = html.match(re);
  return m ? m[1] : '';
}

/* ------------------------------------------------------------------ */
/* Type detection                                                      */
/* ------------------------------------------------------------------ */

function detectType(html) {
  const headerMatch = html.match(/<h2 class="header"[^>]*>([\s\S]*?)<\/h2>/i);
  const hasVisibleHeader = headerMatch && headerMatch[1].trim().length > 0;
  if (hasVisibleHeader) return 'A';

  const hasScriptVars =
    /const\s+headerText\s*=/.test(html) &&
    /const\s+bodyText\s*=/.test(html) &&
    /const\s+footerText\s*=/.test(html);
  if (hasScriptVars) return 'B';

  if (/const\s+stringText\s*=/.test(html)) return 'C';

  throw new Error('Could not detect post type');
}

/* ------------------------------------------------------------------ */
/* Extractors                                                          */
/* ------------------------------------------------------------------ */

function extractTypeA(html) {
  const headerMatch = html.match(/<h2 class="header"[^>]*>([\s\S]*?)<\/h2>/i);
  const textMatch = html.match(/<p class="text"[^>]*>([\s\S]*?)<\/p>/i);
  const footerMatch = html.match(/<p class="footer"[^>]*>([\s\S]*?)<\/p>/i);

  const title = (headerMatch ? headerMatch[1] : '').trim();
  const body = normalizeParagraphs(textMatch ? textMatch[1] : '');
  const footerRaw = footerMatch ? footerMatch[1] : '';
  const { date, signoff } = splitFooterDate(footerRaw);

  return { title, body, date, signoff: signoff || undefined };
}

function extractTypeB(html) {
  const headerText = matchTemplateLiteral(html, 'headerText');
  const bodyText = matchTemplateLiteral(html, 'bodyText');
  const footerText = matchTemplateLiteral(html, 'footerText');

  const title = headerText.trim();
  const body = normalizeParagraphs(bodyText);
  const signoff = footerText.trim() || undefined;

  return { title, body, date: undefined, signoff };
}

const SIGNOFF_LEAD_RE = /^(shalom|blessed|have a|grace|peace|god bless)/i;

function extractTypeC(html, logLabel) {
  const raw = matchTemplateLiteral(html, 'stringText');
  const lines = raw.split('\n').map((l) => l.trim());

  let idx = 0;
  while (idx < lines.length && lines[idx] === '') idx++;
  const title = lines[idx] || '';

  const bodyLines = lines.slice(idx + 1).filter((l) => l.length > 0);

  // Best-effort peel of a trailing inline sign-off.
  const signoffLines = [];
  while (bodyLines.length > 0) {
    const last = bodyLines[bodyLines.length - 1];
    const wordCount = last.split(/\s+/).filter(Boolean).length;
    const looksLikeSignoff = /^@/.test(last) || (wordCount <= 6 && SIGNOFF_LEAD_RE.test(last));
    if (looksLikeSignoff) {
      signoffLines.unshift(bodyLines.pop());
    } else {
      break;
    }
  }

  const signoff = signoffLines.length ? signoffLines.join('\n') : undefined;
  const body = bodyLines.join('\n\n');

  // Required by the task: visually verify this heuristic split.
  console.log(`\n[Type C] ${logLabel}`);
  console.log(`  title: ${JSON.stringify(title)}`);
  console.log(`  first body line: ${JSON.stringify(bodyLines[0] ?? '')}`);
  console.log(`  last body line:  ${JSON.stringify(bodyLines[bodyLines.length - 1] ?? '')}`);
  console.log(`  signoff: ${signoff ? JSON.stringify(signoff) : '(none detected)'}`);

  return { title, body, date: undefined, signoff };
}

/* ------------------------------------------------------------------ */
/* Frontmatter / file writing                                          */
/* ------------------------------------------------------------------ */

function buildMarkdown({ title, category, date, signoff, body }) {
  const lines = ['---'];
  lines.push(`title: ${JSON.stringify(title)}`);
  if (date) lines.push(`date: ${date}`);
  lines.push(`category: ${JSON.stringify(category)}`);
  if (signoff) lines.push(`signoff: ${JSON.stringify(signoff)}`);
  lines.push('---');
  lines.push('');
  lines.push(body);
  lines.push('');
  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* Main                                                                 */
/* ------------------------------------------------------------------ */

function main() {
  if (!fs.existsSync(POSTS_DIR)) {
    console.error(`Posts directory not found: ${POSTS_DIR}`);
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const files = walk(POSTS_DIR).filter((f) => f.toLowerCase().endsWith('.html'));

  const summary = [];

  for (const file of files) {
    const html = fs.readFileSync(file, 'utf8');
    const folder = path.basename(path.dirname(file));
    const category = toCategory(folder);
    const filename = path.basename(file);
    const slug = `${category.toLowerCase()}-${slugifyFilename(filename)}`;

    const type = detectType(html);
    let extracted;
    if (type === 'A') {
      extracted = extractTypeA(html);
    } else if (type === 'B') {
      extracted = extractTypeB(html);
    } else {
      extracted = extractTypeC(html, `${folder}/${filename}`);
    }

    const md = buildMarkdown({
      title: extracted.title,
      category,
      date: extracted.date,
      signoff: extracted.signoff,
      body: extracted.body,
    });

    const outPath = path.join(OUT_DIR, `${slug}.md`);
    fs.writeFileSync(outPath, md, 'utf8');

    summary.push({
      source: path.relative(REPO_ROOT, file),
      type,
      slug: `${slug}.md`,
      title: extracted.title,
      category,
      date: extracted.date,
      signoff: extracted.signoff,
    });
  }

  console.log('\n=== Migration summary ===');
  for (const s of summary) {
    console.log(
      `\n[Type ${s.type}] ${s.source}\n  -> ${s.slug}\n  title: ${JSON.stringify(s.title)}\n  category: ${s.category}\n  date: ${s.date ?? '(none)'}\n  signoff: ${s.signoff ? JSON.stringify(s.signoff) : '(none)'}`
    );
  }
  console.log(`\nWrote ${summary.length} post(s) to ${path.relative(REPO_ROOT, OUT_DIR)}`);
}

main();
