import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { getUpcomingScreeningDates, getWeekdayForDate } from '../src/api/booking-api.js';

test('detail and timetable navigate using the selected registry screening date', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  const oldWindow = globalThis.window;
  const oldDocument = globalThis.document;
  const oldElement = globalThis.Element;
  const oldHTMLElement = globalThis.HTMLElement;
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const oldActEnvironment = globalThis.IS_REACT_ACT_ENVIRONMENT;
  const oldFetch = globalThis.fetch;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Element = dom.window.Element;
  globalThis.HTMLElement = dom.window.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });

  const dates = getUpcomingScreeningDates();
  const screenings = [dates[0], dates[6]].map((date) => ({
    date, time: '19:30', screen: '2', showtimeId: `123456_${date}_1930`,
  }));
  const movie = {
    movieId: 123456, title: 'Registry Film', slug: 'registry-film', visible: true,
    isComingSoon: false, showtimes: { Monday: screenings },
  };
  const requestedUrls = [];
  globalThis.fetch = async (input) => {
    const url = new URL(input);
    requestedUrls.push(url);
    if (url.pathname.endsWith('/config.json')) return new Response(JSON.stringify({}));
    if (url.pathname === '/movies/123456') return new Response(JSON.stringify(movie));
    if (url.pathname === '/movies') return new Response(JSON.stringify({ movies: [movie] }));
    throw new Error(`Unexpected request: ${url}`);
  };
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  async function waitFor(selector) {
    for (let attempt = 0; attempt < 30 && !container.querySelector(selector); attempt += 1) {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    }
    assert.ok(container.querySelector(selector), `Missing ${selector}`);
  }

  try {
    const [{ Detail }, { Timetable }, { TicketSelection }, { ConfigProvider }] = await Promise.all([
      vite.ssrLoadModule('/src/pages/MovieDetail/Detail.jsx'),
      vite.ssrLoadModule('/src/pages/Timetable/Timetable.jsx'),
      vite.ssrLoadModule('/src/pages/Booking/TicketSelection.jsx'),
      vite.ssrLoadModule('/src/context/ConfigContext.jsx'),
    ]);
    await act(async () => {
      root.render(createElement(ConfigProvider, null,
        createElement(MemoryRouter, { initialEntries: ['/movie/123456'] },
          createElement(Routes, null,
            createElement(Route, { path: '/movie/:slug', element: createElement(Detail) })))));
    });
    await waitFor('.detail-showtime-chip');
    let chips = [...container.querySelectorAll('.detail-showtime-chip')];
    assert.equal(chips.length, 2);
    await act(async () => chips[1].click());
    assert.equal(chips[0].getAttribute('aria-pressed'), 'false');
    assert.equal(chips[1].getAttribute('aria-pressed'), 'true');
    let booking = new URL(container.querySelector('.book-now-button').href);
    assert.equal(booking.searchParams.get('date'), dates[6]);
    assert.equal(booking.searchParams.get('showtimeId'), screenings[1].showtimeId);
    assert.equal(requestedUrls.filter((url) => url.pathname === '/movies/123456').length, 1);
    assert.equal(requestedUrls.find((url) => url.pathname === '/movies/123456').searchParams.has('date'), false);

    await act(async () => {
      root.render(createElement(ConfigProvider, null,
        createElement(MemoryRouter, { initialEntries: ['/timetable'] }, createElement(Timetable))));
    });
    await waitFor('.timetable-showtime-chip');
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    assert.equal(tabs.length, 7);
    await act(async () => tabs[6].click());
    await waitFor('.timetable-showtime-chip');
    booking = new URL(container.querySelector('.timetable-showtime-chip').href);
    assert.equal(booking.searchParams.get('date'), dates[6]);
    assert.equal(booking.searchParams.get('showtimeId'), screenings[1].showtimeId);
    assert.ok(requestedUrls.filter((url) => url.pathname === '/movies')
      .every((url) => !url.searchParams.has('date')));

    const selection = {
      type: 'movie', id: '123456', movieId: 123456, title: 'Registry Film', label: 'Registry Film',
    };
    const requests = [];
    globalThis.fetch = async (input, options = {}) => {
      const url = new URL(input);
      requests.push({ url, options });
      if (url.pathname.endsWith('/config.json')) return new Response(JSON.stringify({}));
      if (url.pathname === '/film-selections') return new Response(JSON.stringify({ selections: [selection] }));
      if (url.pathname === '/movies/123456') {
        return new Response(JSON.stringify({ ...movie, showtimes: {
          Monday: screenings.filter((screening) => screening.date === url.searchParams.get('date')),
        } }));
      }
      if (url.pathname === '/api/v1/bookings/guest') {
        return new Response(JSON.stringify({
          showtimeId: url.searchParams.get('showtimeId'), date: url.searchParams.get('date'), bookedSeats: [],
        }));
      }
      if (url.pathname === '/ticket-pricing') {
        return new Response(JSON.stringify({ pricing: { ticketTiers: [
          { id: 'adult', label: 'Adult', price: 12, currency: 'GBP' },
        ] } }));
      }
      if (url.pathname === '/checkout/validate') return new Response(JSON.stringify({ total: 12 }));
      throw new Error(`Unexpected request: ${url}`);
    };
    let nextData;
    await act(async () => {
      root.render(createElement(ConfigProvider, null, createElement(TicketSelection, {
        initialData: { selection, date: dates[6], showtime: screenings[1], tickets: {} },
        onNext: (data) => { nextData = data; },
        onToast: (message) => assert.fail(message),
      })));
    });
    await waitFor('[aria-label="Increase Adult tickets"]');
    await act(async () => container.querySelector('[aria-label="Increase Adult tickets"]').click());
    for (let attempt = 0; attempt < 30 && !requests.some(({ url }) => url.pathname === '/checkout/validate'); attempt += 1) {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    }
    const pricingRequest = requests.find(({ url }) => url.pathname === '/ticket-pricing');
    assert.equal(pricingRequest.url.searchParams.get('date'), dates[6]);
    assert.equal(pricingRequest.url.searchParams.get('day'), getWeekdayForDate(dates[6]));
    const checkoutRequest = requests.find(({ url }) => url.pathname === '/checkout/validate');
    assert.ok(checkoutRequest);
    assert.deepEqual(JSON.parse(checkoutRequest.options.body), {
      movieId: 123456,
      date: dates[6],
      showtime: { day: getWeekdayForDate(dates[6]), time: '19:30', screen: '2' },
      tickets: [{ tierId: 'adult', quantity: 1 }],
    });
    await act(async () => container.querySelector('.booking-continue-button').click());
    assert.equal(nextData.showtime.showtimeId, screenings[1].showtimeId);
    assert.equal(nextData.date, dates[6]);
  } finally {
    await act(async () => root.unmount());
    container.remove();
    await vite.close();
    dom.window.close();
    globalThis.window = oldWindow;
    globalThis.document = oldDocument;
    globalThis.Element = oldElement;
    globalThis.HTMLElement = oldHTMLElement;
    globalThis.fetch = oldFetch;
    globalThis.IS_REACT_ACT_ENVIRONMENT = oldActEnvironment;
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
  }
});
