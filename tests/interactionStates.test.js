import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const requireFromVite = createRequire(import.meta.resolve('vite'));
const postcss = requireFromVite('postcss');
const sourceDirectory = fileURLToPath(new URL('../src', import.meta.url));

function cssFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? cssFiles(file) : entry.name.endsWith('.css') ? [file] : [];
  });
}

test('hover and active styles use fine-pointer media queries and scoped touch feedback', () => {
  const errors = [];
  for (const file of cssFiles(sourceDirectory)) {
    const source = readFileSync(file, 'utf8');
    const css = postcss.parse(source, { from: file });
    css.walkRules((rule) => {
      if (rule.selector.includes('data-pointer') || rule.selector.includes(':not(:active)')) {
        errors.push(`${file}:${rule.source.start.line}: ${rule.selector}`);
      }
      if (file.endsWith('.module.css') && rule.selector.includes('[data-pressed="true"]')
        && !rule.selector.includes(':global([data-pressed="true"])')) {
        errors.push(`${file}:${rule.source.start.line}: ${rule.selector}`);
      }
      if (!rule.selector.includes(':hover') && !rule.selector.includes(':active')) return;
      let parent = rule.parent;
      while (parent && !(parent.type === 'atrule' && parent.name === 'media'
        && parent.params === '(any-hover: hover) and (any-pointer: fine)')) {
        parent = parent.parent;
      }
      if (!parent) errors.push(`${file}:${rule.source.start.line}: ${rule.selector}`);
    });
  }
  assert.deepEqual(errors, []);
  assert.doesNotMatch(readFileSync(join(sourceDirectory, 'App.jsx'), 'utf8'), /dataset\.pointer|data-pointer/);
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<body\b[^>]*\bontouchstart=/);
});
