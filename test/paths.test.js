import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SKIP = new Set(['node_modules', '.git', '.superpowers', 'local-docs']);
const TEXT = new Set(['.js', '.mjs', '.html', '.json', '.md', '.css']);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (TEXT.has(extname(name))) yield full;
  }
}

const files = [...walk(root)];

test('the scan actually covers the project files', () => {
  assert.ok(files.length >= 20, `only ${files.length} files scanned`);
});

test('index.html loads everything by relative path so it works under a GitHub Pages sub-path', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length > 0);
  for (const ref of refs) {
    assert.ok(!ref.startsWith('/') && !/^[a-z]+:/i.test(ref), `non-relative reference: ${ref}`);
  }
});

test('no file contains a local absolute path or a personal address', () => {
  const bad = [];
  for (const file of files) {
    if (file.endsWith('paths.test.js')) continue;
    const text = readFileSync(file, 'utf8');
    if (/[A-Za-z]:\\(Users|dev)\\/.test(text)) bad.push(`${file}: local path`);
    if (/[\w.+-]+@(gmail|naver|daum|hanmail)\.[a-z]+/i.test(text)) bad.push(`${file}: personal email`);
  }
  assert.deepEqual(bad, []);
});

test('no file looks like it holds a secret', () => {
  const bad = [];
  for (const file of files) {
    if (file.endsWith('paths.test.js')) continue;
    const text = readFileSync(file, 'utf8');
    if (/(api[_-]?key|secret|passwd|password|token)\s*[:=]\s*['"][^'"]{8,}['"]/i.test(text)) bad.push(file);
    if (/(ghp_|github_pat_|sk-[A-Za-z0-9]{20,})/.test(text)) bad.push(file);
  }
  assert.deepEqual(bad, []);
});
