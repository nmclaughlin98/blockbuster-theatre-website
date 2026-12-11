import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import postcss from 'postcss';
import { createServer } from 'vite';

test('touch swipes select seats or scroll by direction without breaking other inputs', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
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
  const toasts = [];
  try {
    const { SeatSelection } = await vite.ssrLoadModule('/src/pages/Booking/SeatSelection.jsx');
    await act(async () => root.render(createElement(SeatSelection, {
      initialData: { seats: ['A1'], tickets: { adult: 3 } },
      onBack: () => {},
      onNext: () => {},
      onToast: (message) => toasts.push(message),
    })));

    const seat = (id) => container.querySelector(`button[data-seat-id="${id}"]`);
    const pointer = (target, type, pointerType, x = 0, y = 0) => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
      Object.defineProperties(event, {
        pointerType: { value: pointerType },
        pointerId: { value: 1 },
        isPrimary: { value: true },
      });
      target.dispatchEvent(event);
    };
    const click = (target) => target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
    const touchmove = (target) => {
      const event = new dom.window.Event('touchmove', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: [{ target }] });
      target.dispatchEvent(event);
      return event;
    };
    const selected = (id) => seat(id).getAttribute('aria-pressed') === 'true';
    const a1 = seat('A1');
    const a2 = seat('A2');
    const a3 = seat('A3');
    let captured = false;
    a1.setPointerCapture = () => { captured = true; };
    a2.setPointerCapture = () => { captured = true; };
    document.elementFromPoint = () => a3;

    for (const [x, y] of [[0, 20], [15, 20]]) {
      await act(async () => {
        pointer(a1, 'pointerdown', 'touch');
        pointer(a1, 'pointermove', 'touch', x, y);
        assert.equal(touchmove(a1).defaultPrevented, false);
        pointer(a1, 'pointercancel', 'touch', x, y);
      });
      assert.equal(selected('A1'), true);
      assert.equal(selected('A3'), false);
      assert.equal(captured, false);
      assert.equal(document.documentElement.classList.contains('seat-selection-dragging'), false);
    }

    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      pointer(a1, 'pointermove', 'touch', 0, 11);
      await new Promise((resolve) => setTimeout(resolve, 270));
      pointer(a1, 'pointerup', 'touch', 0, 11);
      click(a1);
    });
    assert.equal(selected('A1'), true);

    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      pointer(a1, 'pointerup', 'touch');
      click(a1);
      pointer(a2, 'pointerdown', 'touch');
      pointer(a2, 'pointerup', 'touch');
      click(a2);
      a3.click();
    });
    assert.equal(selected('A1'), false);
    assert.equal(selected('A2'), true);
    assert.equal(selected('A3'), true);

    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      pointer(a1, 'pointercancel', 'touch');
      pointer(a1, 'pointerdown', 'touch');
      window.dispatchEvent(new dom.window.Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 270));
      pointer(a1, 'pointerup', 'touch');
      click(a1);
    });
    assert.equal(selected('A1'), false);

    await act(async () => {
      seat('A5').click();
      seat('A4').click();
      seat('A5').click();
    });
    assert.deepEqual(toasts, ['Maximum number of seats selected.']);

    await act(async () => {
      pointer(a2, 'pointerdown', 'touch');
      pointer(a2, 'pointermove', 'touch', 6, 8);
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assert.equal(selected('A2'), false);
    await act(async () => {
      pointer(a2, 'pointermove', 'touch', 30, 0);
      assert.equal(touchmove(a2).defaultPrevented, true);
      pointer(a2, 'pointerup', 'touch', 30, 0);
      click(a2);
      assert.equal(touchmove(a2).defaultPrevented, false);
    });
    assert.equal(selected('A2'), false);
    assert.equal(selected('A3'), false);

    await act(async () => {
      pointer(a2, 'pointerdown', 'pen');
      pointer(a2, 'pointermove', 'pen', 20, 0);
      pointer(a2, 'pointerup', 'pen', 20, 0);
      click(a2);
    });
    assert.equal(selected('A2'), true);
    assert.equal(selected('A3'), true);

    await act(async () => {
      pointer(a2, 'pointerdown', 'mouse');
      pointer(a2, 'pointermove', 'mouse', 20, 0);
      pointer(a2, 'pointerup', 'mouse', 20, 0);
      click(a2);
    });
    assert.equal(captured, true);
    assert.equal(selected('A2'), false);
    assert.equal(selected('A3'), false);

    document.elementFromPoint = (x) => x < 10 ? a2 : x < 20 ? a3 : seat('A4');
    for (const shouldSelect of [true, false]) {
      await act(async () => {
        pointer(a2, 'pointerdown', 'touch');
        pointer(a2, 'pointermove', 'touch', 30, 0);
        assert.equal(touchmove(a2).defaultPrevented, true);
        pointer(a2, 'pointerup', 'touch', 30, 0);
        click(a2);
      });
      assert.equal(selected('A2'), shouldSelect);
      assert.equal(selected('A3'), shouldSelect);
      assert.equal(selected('A4'), shouldSelect);
      assert.equal(touchmove(a2).defaultPrevented, false);
    }
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});

test('seat map permits native scrolling while seat swipes select', async () => {
  const stylesheets = await Promise.all([
    readFile(new URL('../src/pages/Booking/SeatSelection.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/HeroButtons/HeroButton.module.css', import.meta.url), 'utf8'),
  ]);
  const rules = stylesheets.map((source) => postcss.parse(source));
  for (const [root, selector] of [
    [rules[0], '.root :global(.seating-plan)'],
    [rules[0], '.root :global(.seat-grid)'],
    [rules[1], '.seatControl'],
  ]) {
    const declarations = [];
    root.walkRules(selector, (rule) => rule.walkDecls('touch-action', (declaration) => declarations.push(declaration.value)));
    assert.ok(declarations.length > 0, `Missing touch-action on ${selector}`);
    assert.ok(declarations.every((value) => value === 'manipulation' || value === 'pan-x pan-y'), selector);
  }

  const seatRule = rules[0].nodes.find((node) => node.selector === '.root :global(.seat-grid) button[data-seat-id]:not(:disabled)');
  assert.equal(seatRule.nodes.find((node) => node.prop === 'touch-action')?.value, 'pan-y');
  assert.equal(seatRule.nodes.find((node) => node.prop === 'min-width'), undefined);
  assert.equal(seatRule.nodes.find((node) => node.prop === 'min-height'), undefined);
  const rowRules = rules[0].nodes.filter((node) => node.selector === '.root :global(.seat-row)');
  assert.equal(rowRules.at(-1).nodes.find((node) => node.prop === 'gap')?.value, 'clamp(0.1875rem, 1vw, 0.5rem)');
  for (const root of rules) {
    root.walkRules((rule) => {
      if (!/(\.seatControl|:global\(\.seat\)).*(:hover|:active|data-pressed)/.test(rule.selector)) return;
      rule.walkDecls('transform', (declaration) => assert.doesNotMatch(declaration.value, /scale\(/));
    });
  }
});

test('preserves selected seats while loading and reports the selection count', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { SeatSelection } = await vite.ssrLoadModule('/src/pages/booking/SeatSelection.jsx');
    const renderSeatSelection = (initialData) => renderToStaticMarkup(createElement(SeatSelection, {
      initialData,
      onBack: () => { },
      onNext: () => { },
      onToast: () => { },
    }));
    const markup = renderSeatSelection({
      seats: ['A2'],
      tickets: { adult: 1 },
      showtime: { showtimeId: '559924_2026-11-01_1215', date: '2026-11-01' },
    });
    const selectedButton = markup.match(/<button\b[^>]*aria-label="Seat A2, selected"[^>]*>/)?.[0];
    const remainingSeatMarkup = renderSeatSelection({
      seats: ['A2'],
      tickets: { adult: 2 },
    });
    const remainingSeatsMarkup = renderSeatSelection({
      seats: [],
      tickets: { adult: 3 },
    });
    const unsortedSeatMarkup = renderSeatSelection({
      seats: ['D2', 'D1'],
      tickets: { adult: 2 },
    });
    const completePluralMarkup = renderSeatSelection({
      seats: ['A2', 'A3'],
      tickets: { adult: 2 },
    });

    assert.ok(selectedButton);
    assert.match(selectedButton, /\bdisabled=/);
    assert.match(markup, /Selected Seats: <strong>A2<\/strong>/);
    assert.match(markup, /seat-selection-status--complete[^>]*>✓ 1 of 1 seat selected/);
    assert.match(unsortedSeatMarkup, /Selected Seats: <strong>D1, D2<\/strong>/);
    assert.match(remainingSeatMarkup, /Please select 1 more seat/);
    assert.match(remainingSeatsMarkup, /Please select 3 more seats/);
    assert.match(completePluralMarkup, /✓ 2 of 2 seats selected/);
  } finally {
    await vite.close();
  }
});
