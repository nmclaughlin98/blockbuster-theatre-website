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

test('disabled calendar arrows are visibly dimmed', () => {
  const file = join(sourceDirectory, 'components', 'DatePicker', 'DatePicker.module.css');
  const css = postcss.parse(readFileSync(file, 'utf8'));
  let opacity;
  css.walkRules((rule) => {
    if (!rule.selector.includes('.react-datepicker__navigation):disabled')) return;
    opacity = rule.nodes.find((node) => node.type === 'decl' && node.prop === 'opacity')?.value;
  });
  assert.ok(opacity && Number(opacity) <= 0.2);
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

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 15);
    const lastOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 2, 0);
    const distantPast = new Date(now.getFullYear() - 2, now.getMonth() + 3, 15);
    const distantFuture = new Date(now.getFullYear() + 2, now.getMonth() - 3, 15);
    const calendarProps = {
      ...props,
      selected: today,
      minDate: firstOfMonth,
      maxDate: lastOfNextMonth,
      includeDates: [today, nextMonth],
      allowSameDay: true,
    };
    await act(async () => root.render(createElement(DatePicker, { ...calendarProps, key: 'navigation' })));
    const previous = () => container.querySelector('button[aria-label="Previous Month"]');
    const next = () => container.querySelector('button[aria-label="Next Month"]');
    const todayButton = () => [...container.querySelectorAll('button')].find((button) => button.textContent === 'Today');
    const month = () => container.querySelector('.react-datepicker__current-month').textContent;
    const currentMonth = month();
    assert.equal(previous().disabled, true);
    assert.equal(next().disabled, false);
    assert.equal(container.querySelectorAll('.react-datepicker__day-name').length, 7);
    await act(async () => previous().click());
    assert.equal(month(), currentMonth);
    await act(async () => next().click());
    assert.notEqual(month(), currentMonth);
    assert.equal(previous().disabled, false);
    assert.equal(next().disabled, true);
    await act(async () => todayButton().click());
    assert.equal(chosenDate.toDateString(), today.toDateString());
    assert.equal(month(), currentMonth);

    const middayToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
    await act(async () => root.render(createElement(DatePicker, {
      ...props, selected: today, minDate: middayToday, maxDate: middayToday, key: 'same-day-bounds',
    })));
    assert.equal(todayButton().disabled, false);

    for (const constraints of [
      { minDate: nextMonth },
      { maxDate: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1) },
      { selected: distantPast, maxDate: distantPast },
      { selected: distantFuture, minDate: distantFuture },
      { includeDates: [nextMonth] },
      { includeDates: [] },
      { excludeDates: [today] },
      { excludeDates: [{ date: today }] },
      { filterDate: () => false },
      { readOnly: true },
      { includeDateIntervals: [{ start: nextMonth, end: nextMonth }] },
      { excludeDateIntervals: [{ start: today, end: today }] },
    ]) {
      await act(async () => root.render(createElement(DatePicker, {
        ...props, selected: nextMonth, ...constraints, key: JSON.stringify(Object.keys(constraints)),
      })));
      assert.equal(todayButton().disabled, false, `Today must remain enabled for ${Object.keys(constraints)}`);
      chosenDate = undefined;
      await act(async () => todayButton().click());
      assert.equal(chosenDate, undefined);
      assert.equal(month(), currentMonth, `Today must show the current month for ${Object.keys(constraints)}`);
    }
    await act(async () => root.render(createElement(DatePicker, {
      ...props, selected: nextMonth, includeDates: [], monthsShown: 2, key: 'multiple-months',
    })));
    await act(async () => todayButton().click());
    assert.equal(month(), currentMonth);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});
