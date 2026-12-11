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

function mockSeatLayout(container) {
  const buttons = [...container.querySelectorAll('button[data-seat-id]')];
  for (const button of buttons) {
    const [, row, number] = button.dataset.seatId.match(/^([A-G])(\d+)$/);
    const left = (Number(number) - 1) * 25;
    const top = (row.charCodeAt(0) - 65) * 25;
    button.getBoundingClientRect = () => ({ left, top, right: left + 20, bottom: top + 20 });
  }
  document.elementFromPoint = (x, y) => buttons.find((button) => {
    const bounds = button.getBoundingClientRect();
    return x > bounds.left && x < bounds.right && y > bounds.top && y < bounds.bottom;
  }) || container.querySelector('.seat-grid');
}

test('touch hold selection respects seat limits and other input methods', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  let vibrationCalls = 0;
  Object.defineProperty(dom.window.navigator, 'vibrate', { configurable: true, value: () => { vibrationCalls += 1; } });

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
    const renderSeatSelection = (ticketCount) => createElement(SeatSelection, {
      initialData: { seats: ['A1'], tickets: { adult: ticketCount } },
      onBack: () => {},
      onNext: () => {},
      onToast: (message) => toasts.push(message),
    });
    await act(async () => root.render(renderSeatSelection(3)));
    assert.equal(container.querySelector('.step-header'), null);

    const seat = (id) => container.querySelector(`button[data-seat-id="${id}"]`);
    mockSeatLayout(container);
    const pointer = (target, type, pointerType, x = 0, y = 0) => {
      const bounds = target.getBoundingClientRect();
      const event = new dom.window.MouseEvent(type, {
        bubbles: true, button: 0, clientX: bounds.left + 10 + x, clientY: bounds.top + 10 + y,
      });
      Object.defineProperties(event, {
        pointerType: { value: pointerType },
        pointerId: { value: 1 },
        isPrimary: { value: true },
      });
      target.dispatchEvent(event);
    };
    const click = (target) => target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail: 1 }));
    const keyboardClick = (target) => {
      target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
      target.click();
    };
    const touchmove = (target) => {
      const event = new dom.window.Event('touchmove', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'touches', { value: [{ target }] });
      target.dispatchEvent(event);
      return event;
    };
    const selected = (id) => seat(id).getAttribute('aria-pressed') === 'true';
    const status = container.querySelector('[role="status"]');
    const assertNoHoldIndicator = () => {
      assert.equal(container.querySelector('[data-drag-origin="true"]')?.dataset.seatId ?? null, null);
      assert.doesNotMatch(status.textContent, /Multi-row select active/);
      assert.doesNotMatch(status.className, /seat-selection-status--drag-active/);
    };
    const a1 = seat('A1');
    const a2 = seat('A2');
    const a3 = seat('A3');
    let captured = false;
    a1.setPointerCapture = () => { captured = true; };
    a2.setPointerCapture = () => { captured = true; };

    await act(async () => {
      pointer(a2, 'pointerdown', 'touch');
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assert.equal(selected('A2'), true);
    assert.equal(a2.getAttribute('data-drag-preview'), 'true');
    assert.equal(selected('A1'), true);
    assert.equal(a1.hasAttribute('data-drag-preview'), false);
    await act(async () => {
      pointer(a2, 'pointermove', 'touch', -25, 0);
      pointer(a2, 'pointermove', 'touch', 25, 0);
    });
    assert.equal(a1.hasAttribute('data-drag-preview'), false);
    assert.equal(selected('A3'), true);
    assert.equal(a3.getAttribute('data-drag-preview'), 'true');
    await act(async () => {
      pointer(a2, 'pointerup', 'touch', 25, 0);
      click(a2);
    });
    assert.equal(a2.hasAttribute('data-drag-preview'), false);
    assert.equal(a3.hasAttribute('data-drag-preview'), false);
    assert.equal(selected('A2'), true);
    assert.equal(selected('A3'), true);
    await act(async () => { a2.click(); a3.click(); });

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
      pointer(a1, 'pointercancel', 'touch', 0, 11);
      await new Promise((resolve) => setTimeout(resolve, 270));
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
    assertNoHoldIndicator();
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
    assert.equal(a2.getAttribute('data-drag-origin'), 'true');
    assert.equal(container.querySelectorAll('[data-drag-origin="true"]').length, 1);
    assert.equal(status.textContent, 'Multi-row select active — drag across seats');
    assert.match(status.className, /seat-selection-status--drag-active/);
    assert.equal(status.getAttribute('aria-live'), 'polite');
    await act(async () => {
      pointer(a2, 'pointermove', 'touch', 30, 0);
      assert.equal(touchmove(a2).defaultPrevented, true);
    });
    assert.equal(a2.getAttribute('data-drag-origin'), 'true');
    await act(async () => {
      pointer(a2, 'pointerup', 'touch', 30, 0);
      click(a2);
      assert.equal(touchmove(a2).defaultPrevented, false);
    });
    assert.equal(selected('A2'), false);
    assert.equal(selected('A3'), false);
    assert.equal(status.textContent, 'Please select 3 more seats');
    assertNoHoldIndicator();

    await act(async () => {
      pointer(a2, 'pointerdown', 'pen');
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assertNoHoldIndicator();
    assert.equal(a2.getAttribute('data-drag-preview'), 'true');
    await act(async () => {
      pointer(a2, 'pointermove', 'pen', 20, 0);
    });
    assert.equal(a3.getAttribute('data-drag-preview'), 'true');
    await act(async () => {
      pointer(a2, 'pointerup', 'pen', 20, 0);
      click(a2);
    });
    assert.equal(a2.hasAttribute('data-drag-preview'), false);
    assert.equal(a3.hasAttribute('data-drag-preview'), false);
    assert.equal(selected('A2'), true);
    assert.equal(selected('A3'), true);

    await act(async () => {
      pointer(a2, 'pointerdown', 'mouse');
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assertNoHoldIndicator();
    await act(async () => {
      pointer(a2, 'pointermove', 'mouse', 20, 0);
      pointer(a2, 'pointerup', 'mouse', 20, 0);
      click(a2);
    });
    assert.equal(captured, true);
    assert.equal(selected('A2'), false);
    assert.equal(selected('A3'), false);

    await act(async () => pointer(a2, 'pointerdown', 'mouse'));
    assert.equal(a2.getAttribute('data-drag-preview'), 'true');
    await act(async () => pointer(a2, 'pointermove', 'mouse', 20, 0));
    assert.equal(a3.getAttribute('data-drag-preview'), 'true');
    await act(async () => {
      pointer(a2, 'pointerup', 'mouse', 20, 0);
      click(a2);
    });
    assert.equal(a2.hasAttribute('data-drag-preview'), false);
    assert.equal(a3.hasAttribute('data-drag-preview'), false);
    assert.equal(selected('A2'), true);
    assert.equal(selected('A3'), true);
    await act(async () => { a2.click(); a3.click(); });

    for (const shouldSelect of [true, false]) {
      await act(async () => {
        pointer(a2, 'pointerdown', 'touch');
        assert.equal(touchmove(a2).defaultPrevented, false);
        assertNoHoldIndicator();
        await new Promise((resolve) => setTimeout(resolve, 270));
      });
      assert.equal(a2.getAttribute('data-drag-origin'), 'true');
      assert.equal(selected('A2'), shouldSelect);
      await act(async () => {
        pointer(a2, 'pointermove', 'touch', 0, 0);
        pointer(a2, 'pointermove', 'touch', 50, 0);
        assert.equal(touchmove(a2).defaultPrevented, true);
        pointer(a2, 'pointerup', 'touch', 50, 0);
        click(a2);
      });
      assert.equal(selected('A2'), shouldSelect);
      assert.equal(selected('A3'), shouldSelect);
      assert.equal(selected('A4'), shouldSelect);
      assert.equal(touchmove(a2).defaultPrevented, false);
    }

    await act(async () => {
      a2.click();
      a3.click();
      seat('A4').click();
      pointer(a1, 'pointerdown', 'touch');
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assertNoHoldIndicator();
    assert.equal(selected('A1'), false);
    await act(async () => {
      pointer(a1, 'pointerup', 'touch');
      click(a1);
    });
    assert.equal(toasts.length, 2);

    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      keyboardClick(seat('A4'));
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assertNoHoldIndicator();
    assert.equal(selected('A1'), false);
    await act(async () => {
      pointer(a1, 'pointerup', 'touch');
      keyboardClick(a1);
    });

    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      keyboardClick(seat('A4'));
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assertNoHoldIndicator();
    assert.equal(selected('A1'), false);
    await act(async () => {
      pointer(a1, 'pointercancel', 'touch');
      keyboardClick(seat('A4'));
      pointer(a1, 'pointerdown', 'touch');
    });
    await act(async () => root.render(renderSeatSelection(2)));
    await act(async () => new Promise((resolve) => setTimeout(resolve, 270)));
    assertNoHoldIndicator();
    assert.equal(selected('A1'), false);
    await act(async () => {
      pointer(a1, 'pointercancel', 'touch');
      root.render(renderSeatSelection(3));
    });
    await act(async () => {
      pointer(a1, 'pointerdown', 'touch');
      await new Promise((resolve) => setTimeout(resolve, 270));
    });
    assert.equal(status.textContent, 'Multi-row select active — drag across seats');
    assert.equal(a1.getAttribute('data-drag-origin'), 'true');
    assert.equal(a1.getAttribute('data-drag-preview'), 'true');
    assert.doesNotMatch(status.className, /seat-selection-status--complete/);
    await act(async () => pointer(a1, 'pointermove', 'touch', 75, 0));
    assert.equal(selected('A4'), false);
    assert.equal(seat('A4').hasAttribute('data-drag-preview'), false);
    assert.equal(toasts.length, 3);
    await act(async () => pointer(a1, 'pointercancel', 'touch'));
    assertNoHoldIndicator();
    assert.equal(a1.hasAttribute('data-drag-preview'), false);
    assert.equal(status.textContent, '✓ 3 of 3 seats selected');
    assert.match(status.className, /seat-selection-status--complete/);
    assert.equal(vibrationCalls, 0);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});

test('touch taps use exact seat bounds and drag requires horizontal intent', async () => {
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
  try {
    const { SeatSelection } = await vite.ssrLoadModule('/src/pages/Booking/SeatSelection.jsx');
    await act(async () => root.render(createElement(SeatSelection, {
      initialData: { seats: [], tickets: { adult: 8 } },
      onBack: () => {},
      onNext: () => {},
      onToast: () => {},
    })));
    mockSeatLayout(container);
    const seat = (id) => container.querySelector(`button[data-seat-id="${id}"]`);
    const selected = (id) => seat(id).getAttribute('aria-pressed') === 'true';
    const pointer = (target, type, x, y) => {
      const event = new dom.window.MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: y });
      Object.defineProperties(event, {
        pointerType: { value: 'touch' },
        pointerId: { value: 1 },
        isPrimary: { value: true },
      });
      target.dispatchEvent(event);
    };
    const click = (target, detail = 0) => {
      target.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, detail }));
    };
    const keyboardClick = (target) => {
      target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
      click(target);
    };
    const hold = () => new Promise((resolve) => setTimeout(resolve, 270));
    const g1 = seat('G1');
    const g2 = seat('G2');
    const f3 = seat('F3');

    await act(async () => {
      pointer(g1, 'pointerdown', 10, 160);
      pointer(g1, 'pointerup', 10, 160);
      click(g1);
    });
    assert.equal(selected('G1'), true);
    assert.equal(selected('G2'), false);
    await act(async () => {
      pointer(g1, 'pointerdown', 10, 160);
      pointer(g1, 'pointerup', 10, 160);
      click(g1, 1);
    });
    assert.equal(selected('G1'), false);

    await act(async () => {
      pointer(g1, 'pointerdown', 10, 160);
      pointer(g1, 'pointerup', 10, 160);
      click(g2);
    });
    assert.equal(selected('G1'), true);
    assert.equal(selected('G2'), false);
    await act(async () => keyboardClick(g1));

    await act(async () => {
      pointer(g2, 'pointerdown', 10, 160);
      pointer(g2, 'pointerup', 10, 160);
      click(g2);
    });
    assert.equal(selected('G1'), true);
    assert.equal(selected('G2'), false);
    await act(async () => {
      keyboardClick(g1);
      pointer(g2, 'pointerdown', 23, 160);
      pointer(g2, 'pointerup', 23, 160);
      click(g2, 1);
    });
    assert.equal(selected('G1'), false);
    assert.equal(selected('G2'), false);

    const hitTest = document.elementFromPoint;
    document.elementFromPoint = () => container.querySelector('.seat-grid');
    await act(async () => {
      pointer(g1, 'pointerdown', 10, 160);
      pointer(g1, 'pointerup', 10, 160);
      click(g1);
    });
    document.elementFromPoint = hitTest;
    assert.equal(selected('G1'), false);

    await act(async () => {
      pointer(f3, 'pointerdown', 60, 144);
      await hold();
      pointer(f3, 'pointermove', 62, 151);
      pointer(f3, 'pointerup', 62, 151);
      click(f3);
    });
    assert.equal(selected('F3'), true);
    assert.equal(selected('G3'), false);
    await act(async () => keyboardClick(f3));

    await act(async () => {
      pointer(f3, 'pointerdown', 60, 135);
      await hold();
      pointer(f3, 'pointermove', 61, 151);
      pointer(f3, 'pointermove', 85, 135);
      pointer(f3, 'pointerup', 85, 135);
      click(f3);
    });
    assert.equal(selected('F3'), true);
    assert.equal(selected('F4'), true);
    assert.equal(selected('G3'), false);
    await act(async () => {
      keyboardClick(f3);
      keyboardClick(seat('F4'));
    });

    g2.getBoundingClientRect = () => ({ left: 20, right: 40, top: 150, bottom: 170 });
    await act(async () => {
      pointer(g1, 'pointerdown', 19, 160);
      await hold();
      pointer(g1, 'pointermove', 21, 160);
      pointer(g1, 'pointerup', 21, 160);
      click(g1);
    });
    assert.equal(selected('G1'), true);
    assert.equal(selected('G2'), false);
    await act(async () => keyboardClick(g1));

    await act(async () => {
      pointer(g1, 'pointerdown', 10, 160);
      await hold();
      pointer(g1, 'pointermove', 30, 160);
      pointer(g1, 'pointermove', 30, 135);
      pointer(g1, 'pointerup', 30, 135);
      click(g1);
    });
    assert.equal(selected('G1'), true);
    assert.equal(selected('G2'), true);
    assert.equal(selected('F2'), true);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});

test('seat map permits native scrolling and the active pill remains outline-only', async () => {
  const stylesheets = await Promise.all([
    readFile(new URL('../src/pages/Booking/SeatSelection.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/HeroButtons/HeroButton.module.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/Booking/SeatSelectionStatus.module.css', import.meta.url), 'utf8'),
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

  rules[0].walkRules((rule) => {
    if (!rule.selector.includes('button[data-seat-id]')) return;
    rule.walkDecls('touch-action', (declaration) => assert.notEqual(declaration.value, 'pan-y'));
  });
  const calloutRule = rules[0].nodes.find((node) => node.selector?.includes('.root :global(.seat-grid) button[data-seat-id]')
    && node.nodes?.some((child) => child.prop === '-webkit-touch-callout'));
  for (const property of ['user-select', '-webkit-user-select', '-webkit-touch-callout']) {
    assert.equal(calloutRule.nodes.find((node) => node.prop === property)?.value, 'none');
  }
  const rowRules = rules[0].nodes.filter((node) => node.selector === '.root :global(.seat-row)');
  assert.equal(rowRules.at(-1).nodes.find((node) => node.prop === 'gap')?.value, 'clamp(0.1875rem, 1vw, 0.5rem)');
  const activeRule = rules[2].nodes.find((node) => node.selector === '.seat-selection-status--drag-active');
  assert.equal(activeRule.nodes.find((node) => node.prop === 'background')?.value, 'transparent');
  assert.equal(activeRule.nodes.find((node) => node.prop === 'border-color')?.value, 'var(--accent-red)');
  assert.equal(activeRule.nodes.find((node) => node.prop === 'color')?.value, 'var(--accent-red)');
  const previewRule = rules[0].nodes.find((node) => node.selector?.includes('[data-drag-preview="true"]'));
  assert.equal(previewRule.nodes.find((node) => node.prop === 'background')?.value, 'transparent');
  assert.match(previewRule.nodes.find((node) => node.prop === 'box-shadow')?.value, /inset.*var\(--accent-red\)/);
  assert.ok(rules[0].nodes.some((node) => node.type === 'atrule' && node.name === 'keyframes' && node.params === 'seat-drag-pulse'));
  const pulseRule = rules[0].nodes.find((node) => node.selector?.includes('[data-drag-origin="true"])::before'));
  assert.equal(pulseRule.nodes.find((node) => node.prop === 'inset')?.value, '0');
  assert.equal(pulseRule.nodes.find((node) => node.prop === 'pointer-events')?.value, 'none');
  for (const root of rules.slice(0, 2)) {
    root.walkRules((rule) => {
      if (!/(\.seatControl|:global\(\.seat\)).*(:hover|:active)/.test(rule.selector)) return;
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
