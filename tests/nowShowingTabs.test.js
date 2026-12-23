import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { createServer } from 'vite';

const vite = await createServer({
  configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});
const [{ NowShowing }, { ConfigProvider }] = await Promise.all([
  vite.ssrLoadModule('/src/pages/NowShowing/NowShowing.jsx'),
  vite.ssrLoadModule('/src/context/ConfigContext.jsx'),
]);
test.after(() => vite.close());

const movieResponse = { movies: [{ movieId: '123456', title: 'Cached Film', poster: 'https://example.com/film.jpg' }], nextToken: null };
const collectionResponse = { collections: [{
  collectionId: '123', collectionName: 'Cached Collection', description: 'Films',
  posterUrl: 'https://example.com/collection.jpg', heroImageUrl: '', movieCount: 1,
}] };
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(path) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
  const old = {
    window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement,
    act: globalThis.IS_REACT_ACT_ENVIRONMENT, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'),
    fetch: globalThis.fetch,
  };
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  const calls = [];
  globalThis.fetch = (url) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/config.json')) return Promise.resolve(new Response('{}'));
    return new Promise((resolve) => {
      calls.push({ path, resolve });
    });
  };
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  let navigate;
  let location;
  function RouterProbe() {
    navigate = useNavigate();
    location = useLocation();
    return null;
  }
  await act(async () => {
    root.render(createElement(MemoryRouter, { initialEntries: [path] },
      createElement(RouterProbe),
      createElement(ConfigProvider, null, createElement(NowShowing))));
    await tick();
  });

  return {
    container, calls, dom,
    location: () => location,
    navigate: (url) => navigate(url),
    resolve: async (index, body, status = 200) => {
      await act(async () => {
        calls[index].resolve(new Response(JSON.stringify(body), { status }));
        await tick();
      });
    },
    cleanup: async () => {
      await act(async () => root.unmount());
      container.remove();
      dom.window.close();
      globalThis.window = old.window;
      globalThis.document = old.document;
      globalThis.HTMLElement = old.HTMLElement;
      globalThis.IS_REACT_ACT_ENVIRONMENT = old.act;
      globalThis.fetch = old.fetch;
      if (old.navigator) Object.defineProperty(globalThis, 'navigator', old.navigator);
      else delete globalThis.navigator;
    },
  };
}

test('prefetches after the initial load and preserves both panels, filters, and URL state', async () => {
  const app = await setup('/now-showing?source=test');
  try {
    assert.deepEqual(app.calls.map((call) => call.path), ['/movies']);
    const moviesTab = app.container.querySelector('#now-showing-tab-movies');
    const collectionsTab = app.container.querySelector('#now-showing-tab-collections');
    const moviesPanel = app.container.querySelector('#now-showing-panel-movies');
    const collectionsPanel = app.container.querySelector('#now-showing-panel-collections');
    const tabShell = app.container.querySelector('.now-showing-tab-shell');
    const panels = app.container.querySelector('.now-showing-panels');
    assert.ok(tabShell.contains(app.container.querySelector('[role="tablist"]')));
    assert.ok(panels.contains(moviesPanel));
    assert.ok(panels.contains(collectionsPanel));
    assert.equal(collectionsPanel.hasAttribute('inert'), true);
    await app.resolve(0, movieResponse);
    assert.deepEqual(app.calls.map((call) => call.path), ['/movies', '/collections']);
    assert.equal(collectionsPanel.querySelector('img'), null);
    await app.resolve(1, collectionResponse);
    assert.equal(moviesPanel.querySelector('img').getAttribute('loading'), 'lazy');
    const sort = app.container.querySelector('#movie-sort-select');
    await act(async () => {
      sort.value = 'title-desc';
      sort.dispatchEvent(new app.dom.window.Event('change', { bubbles: true }));
    });

    await act(async () => collectionsTab.click());
    assert.equal(app.location().search, '?source=test&view=collections');
    assert.equal(collectionsTab.getAttribute('aria-selected'), 'true');
    assert.equal(moviesPanel.hasAttribute('inert'), true);
    assert.equal(collectionsPanel.hasAttribute('inert'), false);
    assert.match(collectionsPanel.textContent, /Cached Collection/);
    assert.equal(collectionsPanel.querySelector('img').getAttribute('loading'), 'lazy');
    assert.equal(collectionsPanel.querySelector('[role=status]'), null);
    await act(async () => moviesTab.click());
    assert.equal(app.location().search, '?source=test');
    assert.equal(app.container.querySelector('#now-showing-panel-movies'), moviesPanel);
    assert.equal(app.container.querySelector('#now-showing-panel-collections'), collectionsPanel);
    assert.equal(sort.value, 'title-desc');
    assert.equal(moviesPanel.querySelector('[role=status]'), null);
    assert.equal(app.calls.length, 2);

    await act(async () => {
      app.navigate('/now-showing?view=collections&source=history');
      await tick();
    });
    assert.equal(collectionsTab.getAttribute('aria-selected'), 'true');
    assert.equal(app.calls.length, 2);
  } finally {
    await app.cleanup();
  }
});

test('prioritizes direct-linked collections, supports hover prefetch and keyboard tabs', async () => {
  const app = await setup('/now-showing?view=collections');
  try {
    assert.deepEqual(app.calls.map((call) => call.path), ['/collections']);
    const moviesTab = app.container.querySelector('#now-showing-tab-movies');
    const collectionsTab = app.container.querySelector('#now-showing-tab-collections');
    await act(async () => {
      moviesTab.dispatchEvent(new app.dom.window.MouseEvent('mouseover', { bubbles: true }));
      await tick();
    });
    assert.deepEqual(app.calls.map((call) => call.path), ['/collections', '/movies']);
    await app.resolve(0, collectionResponse);
    await app.resolve(1, movieResponse);
    Object.defineProperties(moviesTab, { offsetLeft: { value: 4 }, offsetWidth: { value: 120 } });
    Object.defineProperties(collectionsTab, { offsetLeft: { value: 128 }, offsetWidth: { value: 120 } });
    await act(async () => app.dom.window.dispatchEvent(new app.dom.window.Event('resize')));
    const indicator = app.container.querySelector('[role=tablist] > span');
    assert.equal(indicator.style.transform, 'translateX(128px)');
    assert.equal(indicator.style.width, '120px');
    await act(async () => {
      collectionsTab.focus();
      collectionsTab.dispatchEvent(new app.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    assert.equal(document.activeElement, moviesTab);
    assert.equal(moviesTab.getAttribute('aria-selected'), 'true');
    assert.equal(indicator.style.transform, 'translateX(4px)');
    assert.equal(app.calls.length, 2);
  } finally {
    await app.cleanup();
  }
});

test('prefetches after an initial error and retries collections only when requested', async () => {
  const app = await setup('/now-showing?view=collections');
  try {
    await app.resolve(0, { message: 'Unavailable' }, 503);
    assert.deepEqual(app.calls.map((call) => call.path), ['/collections', '/movies']);
    const collectionsPanel = app.container.querySelector('#now-showing-panel-collections');
    assert.match(collectionsPanel.textContent, /Unavailable/);
    const moviesTab = app.container.querySelector('#now-showing-tab-movies');
    const collectionsTab = app.container.querySelector('#now-showing-tab-collections');
    await act(async () => {
      moviesTab.click();
      collectionsTab.click();
    });
    assert.equal(app.calls.length, 2);
    await act(async () => {
      collectionsPanel.querySelector('button').click();
      await tick();
    });
    assert.equal(app.calls.length, 3);
    assert.equal(app.calls[2].path, '/collections');
    await app.resolve(2, collectionResponse);
    await app.resolve(1, movieResponse);
    assert.match(collectionsPanel.textContent, /Cached Collection/);
    assert.equal(collectionsPanel.querySelector('[role=alert]'), null);
  } finally {
    await app.cleanup();
  }
});
