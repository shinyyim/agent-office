#!/usr/bin/env node

/**
 * clip.js — Clip a web page as summarized notes to Obsidian
 *
 * Usage:
 *   node scripts/clip.js <url>
 *   node scripts/clip.js <url> --tags architecture,ai
 *   node scripts/clip.js <url> --title "Custom Title"
 *   node scripts/clip.js <url> --images
 *   node scripts/clip.js <url> --raw        (원본 전문 저장, 요약 안함)
 */

import 'dotenv/config';
import { JSDOM } from 'jsdom';
import TurndownService from 'turndown';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findObsidianRoot(cwd) {
  // 1. cwd itself is a vault root
  if (fs.existsSync(path.join(cwd, '.obsidian'))) return cwd;
  // 2. cwd has an obsidian/ subfolder (e.g. agent_office)
  if (fs.existsSync(path.join(cwd, 'obsidian'))) return path.join(cwd, 'obsidian');
  // 3. walk up to find .obsidian
  let dir = cwd;
  while (dir !== path.dirname(dir)) {
    dir = path.dirname(dir);
    if (fs.existsSync(path.join(dir, '.obsidian'))) return dir;
  }
  // 4. fallback to script-relative location
  return path.join(__dirname, '..', 'obsidian');
}

const OBSIDIAN_DIR = findObsidianRoot(process.cwd());
const CLIPPINGS_DIR = path.join(OBSIDIAN_DIR, 'clippings');
const ATTACHMENTS_DIR = path.join(OBSIDIAN_DIR, 'attachments');

const API_KEY = process.env.ANTHROPIC_API_KEY;

function parseArgs(args) {
  const url = args[0];
  if (!url) {
    console.error('Usage: node scripts/clip.js <url> [--tags tag1,tag2] [--title "Title"] [--images] [--raw]');
    process.exit(1);
  }
  const opts = { url, tags: [], title: '', images: false, raw: false };
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--tags' && args[i + 1]) opts.tags = args[++i].split(',').map(t => t.trim());
    if (args[i] === '--title' && args[i + 1]) opts.title = args[++i];
    if (args[i] === '--images') opts.images = true;
    if (args[i] === '--raw') opts.raw = true;
  }
  return opts;
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');
}

async function fetchPage(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Obsidian Clipper)' },
  });
  if (!res.ok) throw new Error(`Failed to fetch: ${res.status} ${res.statusText}`);
  return res.text();
}

function getImageExtension(url, contentType) {
  if (contentType) {
    const match = contentType.match(/image\/(jpeg|jpg|png|gif|webp|svg\+xml|avif)/);
    if (match) return match[1] === 'jpeg' ? 'jpg' : match[1] === 'svg+xml' ? 'svg' : match[1];
  }
  const urlPath = new URL(url).pathname;
  const ext = path.extname(urlPath).slice(1).toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif'].includes(ext)) return ext;
  return 'png';
}

async function downloadImage(imgUrl, imgDir, index) {
  try {
    const res = await fetch(imgUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Obsidian Clipper)' },
    });
    if (!res.ok) return null;

    const contentType = res.headers.get('content-type');
    const ext = getImageExtension(imgUrl, contentType);
    const filename = `img-${String(index).padStart(2, '0')}.${ext}`;
    const filepath = path.join(imgDir, filename);

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length < 1024) return null;

    fs.writeFileSync(filepath, buffer);
    return filename;
  } catch {
    return null;
  }
}

function extractContent(html, url) {
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;

  const ogTitle = doc.querySelector('meta[property="og:title"]')?.content;
  const title = ogTitle || doc.querySelector('title')?.textContent?.trim() || 'Untitled';

  const author =
    doc.querySelector('meta[name="author"]')?.content ||
    doc.querySelector('meta[property="article:author"]')?.content ||
    '';

  const description =
    doc.querySelector('meta[property="og:description"]')?.content ||
    doc.querySelector('meta[name="description"]')?.content ||
    '';

  const contentEl =
    doc.querySelector('article') ||
    doc.querySelector('[role="main"]') ||
    doc.querySelector('main') ||
    doc.querySelector('.post-content') ||
    doc.querySelector('.entry-content') ||
    doc.querySelector('.content') ||
    doc.body;

  const removeSelectors = ['nav', 'footer', 'aside', 'script', 'style', 'header', '.sidebar', '.comments', '.ad', '[role="navigation"]'];
  removeSelectors.forEach(sel => {
    contentEl.querySelectorAll(sel).forEach(el => el.remove());
  });

  const images = [];
  contentEl.querySelectorAll('img').forEach(img => {
    const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
    if (src) {
      try {
        const absoluteUrl = new URL(src, url).href;
        images.push({ url: absoluteUrl, alt: img.alt || '' });
      } catch { /* skip */ }
    }
  });

  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  });
  turndown.remove(['script', 'style', 'nav', 'footer']);

  const markdown = turndown.turndown(contentEl.innerHTML);

  return { title, author, description, markdown, images };
}

async function summarize(title, markdown) {
  if (!API_KEY) {
    console.warn('  ANTHROPIC_API_KEY not set, skipping summary. Saving raw.');
    return null;
  }

  console.log('  Summarizing with Claude...');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: `Summarize this article into structured notes. Write in the same language as the original article.

Format:
## Summary
1-3 sentence overview of what this article is about.

## Key Points
- Bullet points of the most important ideas/arguments (5-8 points)

## Takeaways
- What's new or notable about this (2-3 points)

Article title: ${title}

Article content:
${markdown.slice(0, 12000)}`,
      }],
    }),
  });

  if (!res.ok) {
    console.warn(`  Claude API error: ${res.status}, saving raw.`);
    return null;
  }

  const data = await res.json();
  return data.content[0].text;
}

async function downloadImages(images, slug) {
  const imgDir = path.join(ATTACHMENTS_DIR, slug);
  fs.mkdirSync(imgDir, { recursive: true });

  const mapping = new Map();
  let index = 0;

  for (const img of images) {
    index++;
    const filename = await downloadImage(img.url, imgDir, index);
    if (filename) {
      mapping.set(img.url, { filename, alt: img.alt });
      console.log(`  Image ${index}: ${filename}`);
    }
  }

  if (mapping.size === 0) {
    fs.rmSync(imgDir, { recursive: true });
  }

  return mapping;
}

function replaceImageLinks(markdown, imageMap, slug) {
  let result = markdown;
  for (const [originalUrl, { filename }] of imageMap) {
    const escapedUrl = originalUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const imgRegex = new RegExp(`!\\[([^\\]]*)\\]\\(${escapedUrl}\\)`, 'g');
    result = result.replace(imgRegex, `![[${slug}/${filename}]]`);
  }
  return result;
}

function buildNote({ title, author, summary, markdown, url, tags, raw }) {
  const today = new Date().toISOString().slice(0, 10);
  const tagList = tags.length > 0
    ? `\n  - ${tags.join('\n  - ')}`
    : '';

  const content = summary || markdown;

  return `---
created: "${today}"
categories:
  - clippings${tagList ? `\ntags:${tagList}` : '\ntags: []'}
author: "${author}"
source: "${url}"
---

# ${title}

${content}

---
*Clipped from [${new URL(url).hostname}](${url}) on ${today}*
`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  console.log(`Clipping: ${opts.url}`);
  const html = await fetchPage(opts.url);
  let { title, author, description, markdown, images } = extractContent(html, opts.url);

  const finalTitle = opts.title || title;
  const slug = slugify(finalTitle);

  // 이미지 다운로드
  if (opts.images && images.length > 0) {
    console.log(`  Found ${images.length} images, downloading...`);
    const imageMap = await downloadImages(images, slug);
    if (imageMap.size > 0) {
      markdown = replaceImageLinks(markdown, imageMap, slug);
      console.log(`  Downloaded ${imageMap.size} images → attachments/${slug}/`);
    }
  }

  // 요약 (--raw 아니면 Claude로 요약)
  let summary = null;
  if (!opts.raw) {
    summary = await summarize(finalTitle, markdown);
  }

  const filename = `${slug}.md`;
  const filepath = path.join(CLIPPINGS_DIR, filename);

  const note = buildNote({
    title: finalTitle,
    author,
    summary,
    markdown,
    url: opts.url,
    tags: opts.tags,
    raw: opts.raw,
  });

  fs.mkdirSync(CLIPPINGS_DIR, { recursive: true });
  fs.writeFileSync(filepath, note);
  console.log(`Saved: obsidian/clippings/${filename}`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
