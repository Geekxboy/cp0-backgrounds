#!/usr/bin/env node
/**
 * Scans the images folder and generates backgrounds.json
 *
 * Two layouts are supported (and can be mixed):
 *   images/meme/spongebob_mocking.png        -> { title: "Spongebob Mocking", category: "Meme" }
 *   images/test_image-abstract.png (loose)   -> { title: "Test Image",        category: "Abstract" }
 * If an image is inside a folder, the top-level folder name is the category.
 * Loose images fall back to parsing "title-category" from the file name.
 *
 * ID: numeric hash of the path relative to the images folder (e.g. "meme/spongebob_mocking.png").
 *     Always the same for the same path; moving or renaming a file changes its ID.
 *
 * Config (env vars, all optional):
 *   IMAGES_DIR  default "images"
 *   OUTPUT      default "backgrounds.json"
 *   BASE_URL    default "https://geekxboy.github.io/cp0-backgrounds/images"
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const IMAGES_DIR = process.env.IMAGES_DIR || 'images';
const OUTPUT = process.env.OUTPUT || 'backgrounds.json';
const BASE_URL = (process.env.BASE_URL || 'https://geekxboy.github.io/cp0-backgrounds/images').replace(/\/+$/, '');
const EXTENSIONS = new Set(['.png', '.jpg', '.jpeg']);

const titleCase = (s) =>
  s.split(/[\s_-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');

function parseLoose(file) {
  const base = path.parse(file).name;
  const i = base.lastIndexOf('-');
  if (i === -1) return { title: titleCase(base), category: 'Uncategorized' };
  return { title: titleCase(base.slice(0, i)), category: titleCase(base.slice(i + 1)) };
}

function parse(relPath) {
  const parts = relPath.split('/');
  if (parts.length === 1) return parseLoose(parts[0]);
  return { title: titleCase(path.parse(parts[parts.length - 1]).name), category: titleCase(parts[0]) };
}

function makeId(relPath) {
  const hex = crypto.createHash('sha256').update(relPath).digest('hex').slice(0, 10);
  return BigInt('0x' + hex).toString(); // 10 hex chars -> up to 13 digits
}

function walk(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) return walk(path.join(dir, e.name), rel);
    return EXTENSIONS.has(path.extname(e.name).toLowerCase()) ? [rel] : [];
  });
}

const result = walk(IMAGES_DIR)
  .sort()
  .map((rel) => ({
    id: makeId(rel),
    ...parse(rel),
    url: `${BASE_URL}/${rel.split('/').map(encodeURIComponent).join('/')}`,
  }));

fs.writeFileSync(OUTPUT, JSON.stringify(result, null, '\t') + '\n');
console.log(`Wrote ${result.length} entries to ${OUTPUT}`);