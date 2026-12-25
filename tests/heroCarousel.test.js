import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('carousel indicators are keyboard-focusable buttons that change slides', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  dom.window.requestAnimationFrame = (callback) => dom.window.setTimeout(callback, 0);
  dom.window.cancelAnimationFrame = (frame) => dom.window.clearTimeout(frame);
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
    const { HeroCarousel } = await vite.ssrLoadModule('/src/components/HeroCarousel/HeroCarousel.jsx');
    await act(async () => root.render(createElement(
      MemoryRouter,
      null,
      createElement(HeroCarousel, {
        movies: [
          { movieId: '1', title: 'First film' },
          { movieId: '2', title: 'Second film' },
        ],
      }),
    )));

    const indicators = container.querySelectorAll('button[aria-label^="Go to slide"]');
    assert.equal(indicators.length, 2);
    assert.equal(indicators[0].getAttribute('aria-current'), 'true');
    indicators[1].focus();
    assert.equal(document.activeElement, indicators[1]);
    await act(async () => indicators[1].click());
    assert.equal(indicators[1].getAttribute('aria-current'), 'true');
    assert.equal(indicators[0].hasAttribute('aria-current'), false);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
  }
});
