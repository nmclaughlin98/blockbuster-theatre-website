import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test, { after } from 'node:test';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: dom.window.navigator,
});

const vite = await createServer({
  configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});
const { TicketModal } = await vite.ssrLoadModule('/src/components/TicketModal/TicketModal.jsx');
after(() => vite.close());

const booking = {
  movieTitle: 'Example film',
  date: '2026-12-03',
  time: '18:00',
  screen: '1',
  seats: ['A1'],
  bookingRef: 'BBT-123456',
};

function ModalHarness() {
  const [isOpen, setIsOpen] = useState(true);
  return isOpen
    ? createElement(TicketModal, {
      booking,
      showQRCode: false,
      onClose: () => setIsOpen(false),
    })
    : null;
}

test('keeps the ticket mounted through its closing animation', async () => {
  let reducedMotion = false;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: reducedMotion }),
  });

  const scheduledTimers = new Map();
  const originalSetTimeout = window.setTimeout;
  const originalClearTimeout = window.clearTimeout;
  let nextTimerId = 0;
  window.setTimeout = (callback, delay, ...args) => {
    if (delay === 360) {
      const timerId = ++nextTimerId;
      scheduledTimers.set(timerId, () => callback(...args));
      return timerId;
    }
    return originalSetTimeout(callback, delay, ...args);
  };
  window.clearTimeout = (timerId) => {
    if (scheduledTimers.delete(timerId)) return;
    originalClearTimeout(timerId);
  };

  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  try {
    await act(async () => root.render(createElement(ModalHarness)));
    const dialog = document.body.querySelector('[role="dialog"]');
    const openingClass = dialog.className;
    const closeButton = document.body.querySelector('[aria-label="Close booking details"]');

    await act(async () => {
      closeButton.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    });

    assert.ok(document.body.contains(dialog));
    assert.notEqual(dialog.className, openingClass);
    assert.equal(scheduledTimers.size, 1);

    await act(async () => {
      const [timerId, finishClose] = scheduledTimers.entries().next().value;
      scheduledTimers.delete(timerId);
      finishClose();
    });

    assert.equal(document.body.querySelector('[role="dialog"]'), null);
    assert.equal(document.body.classList.contains('noScroll'), false);

    reducedMotion = true;
    await act(async () => root.render(createElement(ModalHarness, { key: 'reduced-motion' })));
    await act(async () => {
      document.body.querySelector('[aria-label="Close booking details"]').click();
    });
    assert.equal(document.body.querySelector('[role="dialog"]'), null);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    window.setTimeout = originalSetTimeout;
    window.clearTimeout = originalClearTimeout;
  }
});
