import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const requireFromVite = createRequire(import.meta.resolve('vite'));
const postcss = requireFromVite('postcss');
const sourceDirectory = fileURLToPath(new URL('../src', import.meta.url));
const hoverQuery = '(any-hover: hover) and (any-pointer: fine)';

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : [file];
  });
}

test('hover is fine-pointer gated while active and focus-visible work on all inputs', () => {
  const errors = [];
  for (const file of sourceFiles(sourceDirectory)) {
    if (!file.endsWith('.css')) continue;
    const css = postcss.parse(readFileSync(file, 'utf8'), { from: file });
    css.walkRules((rule) => {
      let parent = rule.parent;
      let hoverOnly = false;
      while (parent) {
        if (parent.type === 'atrule' && parent.name === 'media' && parent.params === hoverQuery) {
          hoverOnly = true;
        }
        parent = parent.parent;
      }
      if ((rule.selector.includes(':hover') && !hoverOnly)
        || ((rule.selector.includes(':active') || rule.selector.includes(':focus-visible')) && hoverOnly)
        || rule.selector.includes('data-pointer')
        || rule.selector.includes(':not(:active)')) {
        errors.push(`${file}:${rule.source.start.line}: ${rule.selector}`);
      }
    });
  }
  assert.deepEqual(errors, []);
});

test('obsolete tap feedback is removed and mobile Safari active support is enabled', () => {
  assert.equal(existsSync(join(sourceDirectory, 'utils', 'tapFeedback.ts')), false);
  for (const file of sourceFiles(sourceDirectory)) {
    if (!/\.(css|js|jsx|ts|tsx)$/.test(file)) continue;
    assert.doesNotMatch(readFileSync(file, 'utf8'), /data-(?:pressed|tap-target|touch-input)|initTapFeedback|tapFeedback|dataset\.(?:pressed|touchInput)/, file);
  }
  assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /<body\b[^>]*\bontouchstart=""/);
});

test('native active feedback remains on calendar days and interactive card containers', () => {
  for (const [file, selector, property] of [
    ['components/DatePicker/DatePicker.module.css', '.react-datepicker__day', 'background'],
    ['components/HeroCarousel/HeroCarousel.module.css', '.indicators li', 'background'],
    ['components/MoviePoster/MovieCard.module.css', '.posterCardContainer', 'visibility'],
  ]) {
    const css = postcss.parse(readFileSync(join(sourceDirectory, file), 'utf8'));
    let found = false;
    css.walkRules((rule) => {
      if (rule.selector.includes(selector) && rule.selector.includes(':active')
        && rule.nodes.some((node) => node.type === 'decl' && node.prop === property)) found = true;
    });
    assert.ok(found, `Missing ${selector} active feedback in ${file}`);
  }
});

test('calendar keeps default and custom day contents and date selection', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
  globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  let chosenDate;
  try {
    const { DatePicker } = await vite.ssrLoadModule('/src/components/DatePicker/DatePicker.jsx');
    const props = {
      inline: true,
      showIcon: false,
      selected: new Date(2027, 0, 12),
      onChange: (date) => { chosenDate = date; },
    };
    await act(async () => root.render(createElement(DatePicker, props)));
    const day = () => container.querySelector('.react-datepicker__day--015:not(.react-datepicker__day--outside-month)');
    assert.equal(day().textContent, '15');
    await act(async () => root.render(createElement(DatePicker, {
      ...props,
      renderDayContents: (number) => createElement('span', { 'data-custom-day': number }, `Day ${number}`),
    })));
    assert.equal(day().querySelector('[data-custom-day="15"]').textContent, 'Day 15');
    await act(async () => day().dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
    assert.equal(chosenDate.getFullYear(), 2027);
    assert.equal(chosenDate.getMonth(), 0);
    assert.equal(chosenDate.getDate(), 15);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});
