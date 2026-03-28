#!/usr/bin/env node

/**
 * ref.js — Scrape a URL and save as an Obsidian reference note
 *
 * Usage:
 *   node scripts/ref.js <url>
 *   node scripts/ref.js <url> --categories books,architecture
 *   node scripts/ref.js <url> --rating 6
 *   node scripts/ref.js <url> --genre "architecture theory"
 *
 * Supports: articles, books (Open Library), Wikipedia, general web pages
 */

import { JSDOM } from 'jsdom';
import TurndownService from 'turndown';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function findObsidianRoot(cwd) {
  if (fs.existsSync(path.join(cwd, '.obsidian'))) return cwd;
  if (fs.existsSync(path.join(cwd, 'obsidian'))) return path.join(cwd, 'obsidian');
  let dir = cwd;
  while (dir !== path.dirname(dir)) {
    dir = path.dirname(dir);
    if (fs.existsSync(path.join(dir, '.obsidian'))) return dir;
  }
  return path.join(__dirname, '..', 'obsidian');
}

const OBSIDIAN_DIR = findObsidianRoot(process.cwd());
const REFERENCES_DIR = path.join(OBSIDIAN_DIR, 'references');

function parseArgs(args) {
  const url = args[0];
  if (!url) {
    console.error('Usage: node scripts/ref.js <url> [--categories cat1,cat2] [--rating 1-7] [--genre "genre"]');
    process.exit(1);
  }
  const opts = { url, categories: ['references'], tags: [], rating: null, genre: '' };
  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--categories' && args[i + 1]) {
      const extra = args[++i].split(',').map(t => t.trim()).filter(t => t !== 'references');
      opts.categories = ['references', ...extra];
    }
    if (args[i] === '--tags' && args[i + 1]) opts.tags = args[++i].split(',').map(t => t.trim());
    if (args[i] === '--rating' && args[i + 1]) opts.rating = parseInt(args[++i], 10);
    if (args[i] === '--genre' && args[i + 1]) opts.genre = args[++i];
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
    headers: { 'User-Agent': 'Mozilla/5.0 (Obsidian Reference Scraper)' },
  });
  if (!res.ok) throw new Error(`Failed to fetch: ${res.status} ${res.statusText}`);
  return res.text();
}

// --- Open Library book detection ---
async function tryOpenLibrary(url) {
  // Match ISBN in URL or Open Library URLs
  const isbnMatch = url.match(/isbn[\/=](\d{10,13})/i) ||
                    url.match(/\/(\d{13})\b/) ||
                    url.match(/openlibrary\.org\/works\/(\w+)/);

  if (url.includes('openlibrary.org') || isbnMatch) {
    let apiUrl;
    if (url.includes('/works/')) {
      const workId = url.match(/\/works\/(OL\w+)/)?.[1];
      if (workId) apiUrl = `https://openlibrary.org/works/${workId}.json`;
    } else if (isbnMatch) {
      const isbn = isbnMatch[1];
      apiUrl = `https://openlibrary.org/isbn/${isbn}.json`;
    }

    if (apiUrl) {
      try {
        const res = await fetch(apiUrl);
        if (res.ok) {
          const data = await res.json();
          return {
            type: 'book',
            title: data.title || '',
            author: '', // would need another API call for author details
            description: typeof data.description === 'string'
              ? data.description
              : data.description?.value || '',
            published: data.first_publish_date || '',
            subjects: (data.subjects || []).slice(0, 5),
          };
        }
      } catch { /* fall through */ }
    }
  }
  return null;
}

// --- Wikipedia detection ---
function isWikipedia(url) {
  return url.includes('wikipedia.org');
}

async function scrapeWikipedia(url) {
  const titleMatch = url.match(/\/wiki\/([^#?]+)/);
  if (!titleMatch) return null;
  const pageTitle = decodeURIComponent(titleMatch[1].replace(/_/g, ' '));

  const apiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titleMatch[1])}`;
  try {
    const res = await fetch(apiUrl);
    if (res.ok) {
      const data = await res.json();
      return {
        type: 'wikipedia',
        title: data.title || pageTitle,
        description: data.extract || '',
        thumbnail: data.thumbnail?.source || '',
      };
    }
  } catch { /* fall through */ }
  return null;
}

// --- Generic web page scraper ---
function scrapeGeneric(html, url) {
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;

  const title =
    doc.querySelector('meta[property="og:title"]')?.content ||
    doc.querySelector('title')?.textContent?.trim() ||
    'Untitled';

  const author =
    doc.querySelector('meta[name="author"]')?.content ||
    doc.querySelector('meta[property="article:author"]')?.content ||
    '';

  const description =
    doc.querySelector('meta[property="og:description"]')?.content ||
    doc.querySelector('meta[name="description"]')?.content ||
    '';

  const published =
    doc.querySelector('meta[property="article:published_time"]')?.content?.slice(0, 10) ||
    doc.querySelector('time[datetime]')?.getAttribute('datetime')?.slice(0, 10) ||
    '';

  // Extract key content
  const contentEl =
    doc.querySelector('article') ||
    doc.querySelector('[role="main"]') ||
    doc.querySelector('main') ||
    doc.querySelector('.content') ||
    doc.body;

  const removeSelectors = ['nav', 'footer', 'aside', 'script', 'style', 'header', '.sidebar', '.comments', '.ad'];
  removeSelectors.forEach(sel => {
    contentEl.querySelectorAll(sel).forEach(el => el.remove());
  });

  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  });
  turndown.remove(['script', 'style', 'nav']);

  const markdown = turndown.turndown(contentEl.innerHTML);

  // Truncate to key sections (first ~3000 chars for reference notes)
  const truncated = markdown.length > 3000
    ? markdown.slice(0, 3000) + '\n\n*[Content truncated — see source for full text]*'
    : markdown;

  return { title, author, description, published, markdown: truncated };
}

function buildNote({ title, author, description, markdown, url, categories, tags, rating, genre, published, type }) {
  const today = new Date().toISOString().slice(0, 10);
  const catList = categories.map(c => `  - ${c}`).join('\n');
  const tagList = tags.length > 0
    ? `\n  - ${tags.join('\n  - ')}`
    : '';

  return `---
created: "${today}"
categories:
${catList}${tagList ? `\ntags:${tagList}` : '\ntags: []'}
author: "${author}"
genre: "${genre}"
${rating !== null ? `rating: ${rating}` : 'rating:'}
${published ? `published: "${published}"` : 'published:'}
source: "${url}"
type: "${type || 'article'}"
---

# ${title}

${description ? `> ${description}\n` : ''}
${markdown}

## Notes
-

## Takeaways
-

## Connections
- Related: [[]]

---
*Scraped from [${new URL(url).hostname}](${url}) on ${today}*
`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  console.log(`Scraping reference: ${opts.url}`);

  let result;

  // Try specialized scrapers first
  const bookData = await tryOpenLibrary(opts.url);
  if (bookData) {
    result = {
      ...bookData,
      markdown: bookData.description,
      type: 'book',
    };
    console.log(`  Detected: Book — "${result.title}"`);
  } else if (isWikipedia(opts.url)) {
    const wikiData = await scrapeWikipedia(opts.url);
    if (wikiData) {
      result = {
        ...wikiData,
        author: '',
        published: '',
        markdown: wikiData.description,
        type: 'wikipedia',
      };
      console.log(`  Detected: Wikipedia — "${result.title}"`);
    }
  }

  // Fallback to generic scraper
  if (!result) {
    const html = await fetchPage(opts.url);
    const scraped = scrapeGeneric(html, opts.url);
    result = { ...scraped, type: 'article' };
    console.log(`  Scraped: "${result.title}"`);
  }

  const slug = slugify(result.title);
  const filename = `${slug}.md`;
  const filepath = path.join(REFERENCES_DIR, filename);

  const note = buildNote({
    ...result,
    url: opts.url,
    categories: opts.categories,
    tags: opts.tags,
    rating: opts.rating,
    genre: opts.genre,
  });

  fs.mkdirSync(REFERENCES_DIR, { recursive: true });
  fs.writeFileSync(filepath, note);
  console.log(`Saved: obsidian/references/${filename}`);
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
