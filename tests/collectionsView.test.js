import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import { JSDOM } from 'jsdom';

test('shows collections unless they are explicitly inactive', async (t) => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { CollectionsView } = await vite.ssrLoadModule(
      '/src/pages/collections/Collections.jsx',
    );
    const collection = (collectionId, name, isActive) => ({
      collectionId,
      collectionName: name,
      description: `${name} description.`,
      posterUrl: '',
      heroImageUrl: '',
      ...(isActive === undefined ? {} : { isActive }),
    });

    await t.test('movie and collection cards share a frame while retaining their content and links', async () => {
      const [{ MovieCard }, { CollectionCard }] = await Promise.all([
        vite.ssrLoadModule('/src/components/MoviePoster/MovieCard.jsx'),
        vite.ssrLoadModule('/src/pages/Collections/CollectionCard.jsx'),
      ]);
      const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
        createElement(MovieCard, {
          movie: { title: 'A Film', runtime: 120, poster: 'https://example.com/film.jpg' },
          loading: 'lazy',
        }),
        createElement(CollectionCard, { collection: {
          collectionId: '123', collectionName: 'A Collection', description: 'A description',
          posterUrl: 'https://example.com/collection.jpg', heroImageUrl: '',
        } }),
        createElement(MovieCard, { movie: { title: 'Future Film' }, comingSoon: true }),
        createElement(MovieCard, { movie: { title: 'Zero Runtime', runtime: 0 } }),
        createElement(MovieCard, { movie: { title: 'Null Runtime', runtime: null } }),
      ));
      const dom = new JSDOM(markup);
      const document = dom.window.document;
      const movie = document.querySelector('[aria-label="View details for A Film"]');
      const collection = document.querySelector('[aria-label="View A Collection collection"]');
      assert.ok([...movie.classList].some((name) => collection.classList.contains(name)));
      assert.equal(movie.getAttribute('href'), '/movie/a-film');
      assert.equal(collection.getAttribute('href'), '/collection/123');
      assert.equal(document.querySelector('[aria-label="View details for Future Film"]').getAttribute('href'), '/coming-soon/future-film');
      assert.match(movie.textContent, /120 mins/);
      for (const title of ['Future Film', 'Zero Runtime', 'Null Runtime']) {
        assert.doesNotMatch(document.querySelector(`[aria-label="View details for ${title}"]`).textContent, /mins/);
      }
      assert.match(collection.textContent, /A description/);
      assert.equal(movie.querySelector('img').getAttribute('loading'), 'lazy');
      assert.equal(collection.querySelector('img').getAttribute('loading'), 'lazy');
      assert.equal(collection.querySelector('img').getAttribute('src'), 'https://example.com/collection.jpg');
      dom.window.close();
    });
    await t.test('movie and collection grids share the same grid layout component', async () => {
      const { MovieGrid } = await vite.ssrLoadModule('/src/components/MoviePoster/MovieGrid.jsx');
      const markup = renderToStaticMarkup(createElement(MemoryRouter, null,
        createElement(MovieGrid, { movies: [{ title: 'Grid Film' }] }),
        createElement(CollectionsView, {
          collections: [collection('321', 'Grid Collection')],
          loading: false,
          error: null,
          onRetry: () => { },
        }),
      ));
      const document = new JSDOM(markup).window.document;
      const grids = [...document.querySelectorAll('[class*="PosterGrid__grid--"]')];
      assert.equal(grids.length, 2);
      assert.deepEqual([...grids[0].classList], [...grids[1].classList]);
      assert.match(grids[0].textContent, /Grid Film/);
      assert.match(grids[1].textContent, /Grid Collection/);
    });
    const markup = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CollectionsView, {
      collections: [
        collection('1', 'Active Collection', true),
        collection('2', 'Unspecified Collection'),
        collection('3', 'Inactive Collection', false),
      ],
      loading: false,
      error: null,
      onRetry: () => { },
    })));

    assert.match(markup, /Active Collection/);
    assert.match(markup, /Unspecified Collection/);
    assert.doesNotMatch(markup, /Inactive Collection/);

    const emptyMarkup = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(CollectionsView, {
      collections: [collection('4', 'Only Inactive Collection', false)],
      loading: false,
      error: null,
      onRetry: () => { },
    })));
    assert.match(emptyMarkup, /No collections are available right now/);
    assert.doesNotMatch(emptyMarkup, /Only Inactive Collection/);
  } finally {
    await vite.close();
  }
});
