import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { PAGES, SITE, sitemap } from '../tools/build-sitemap.mjs';

// tests/seo.test.mjs
// The public pages as search engines and shared links see them, and the bar with the menu they all have.
const root = new URL('../', import.meta.url), read = (path) => readFileSync(new URL(path, root), 'utf8'), there = (path) => existsSync(new URL(path, root));
const meta = (html, key) => new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`).exec(html)?.[1];
const pages = PAGES.map((p) => ({ ...p, html: read(p.file) }));

test('every page: a title, a description of a length that is shown whole, its address, a picture to share', () => {
  const titles = new Set(), texts = new Set();
  for (const { file, path, html } of pages) {
    const title = /<title>([^<]+)<\/title>/.exec(html)[1], text = meta(html, 'description');
    assert.ok(title.length >= 15 && title.length <= 65, `${file}: ${title.length} letters in the title`);
    assert.ok(text.length >= 100 && text.length <= 165, `${file}: ${text.length} letters in the description`);
    assert.doesNotMatch(title + text, /ß/);
    titles.add(title); texts.add(text);
    assert.match(html, new RegExp(`<link rel="canonical" href="${SITE}${path}" />`), file);
    assert.equal(meta(html, 'og:url'), SITE + path);
    for (const key of ['og:title', 'og:description', 'og:image:alt', 'twitter:card', 'twitter:title', 'twitter:image']) assert.ok(meta(html, key), `${file}: ${key}`);
    assert.ok(there(meta(html, 'og:image').replace(SITE, '')), file);
    assert.match(meta(html, 'robots'), /^index, follow, max-image-preview:large/);
    assert.match(html, /<html lang="de"/);
    assert.ok((html.match(/<h1[ >]/g) || []).length >= 1, `${file}: a first heading`);
  }
  assert.equal(titles.size, pages.length); assert.equal(texts.size, pages.length);
});

test('the structured data can be read, and what it names exists', () => {
  for (const { file, html } of pages) {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.equal(blocks.length, 1, file);
    for (const [url] of JSON.stringify(blocks).matchAll(/https:\/\/davos\.tschopp\.cloud\/assets\/[\w./-]+/g)) assert.ok(there(url.replace(SITE, '')), url);
  }
});

test('every picture of the pages has its text and its size', () => {
  for (const { file, html } of pages) for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    assert.match(tag, /\salt="/, `${file}: ${tag.slice(0, 90)}`); assert.match(tag, /\swidth="\d+" height="\d+"/, `${file}: ${tag.slice(0, 90)}`);
  }
});

test('the sitemap names every page, their pictures and films, and all of it exists', () => {
  // (sitemap.xml itself is written anew by the deploy: what matters is what the tool makes)
  const xml = sitemap(() => '2026-01-01');
  for (const p of PAGES) assert.ok(xml.includes(`<loc>${SITE}${p.path}</loc>`));
  assert.ok(xml.match(/<image:image>/g).length > 200); assert.equal(xml.match(/<video:video>/g).length, 2);
  for (const [, url] of xml.matchAll(/<(?:image:loc|video:content_loc|video:thumbnail_loc)>([^<]+)</g)) assert.ok(there(url.replace(SITE, '')), url);
  assert.match(read('robots.txt'), new RegExp(`Sitemap: ${SITE}sitemap.xml`));
});

test('the same menu on every page, the page itself marked, and all of them published', () => {
  const nav = (html) => /<nav id="menu"[\s\S]*?<\/nav>/.exec(html)[0].replace(/ aria-current="page"/g, '').replace(/href="\.?\/?#/g, 'href="#'), first = nav(pages[0].html);
  const workflow = read('.github/workflows/pages.yml');
  for (const { file, html } of pages) {
    assert.equal(nav(html), first, file);
    assert.match(html, /<link rel="stylesheet" href="\.\/css\/site\.css" \/>/); assert.match(html, /<script src="\.\/js\/site-menu\.js" defer><\/script>/);
    if (['statistik.html', 'heatmap.html', 'changelog.html'].includes(file)) assert.match(html, new RegExp(`href="\\./${file}" aria-current="page"`));
    assert.ok(workflow.includes(` ${file} `), `${file} is published`);
  }
});
