import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('keeps four progress segments on early booking steps for signed-in customers', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const [{ TicketSelection }, { SeatSelection }, { ConfigProvider }] = await Promise.all([
      vite.ssrLoadModule('/src/pages/Booking/TicketSelection.jsx'),
      vite.ssrLoadModule('/src/pages/Booking/SeatSelection.jsx'),
      vite.ssrLoadModule('/src/context/ConfigContext.jsx'),
    ]);
    const countSegments = (markup) => (
      markup.match(/<li aria-label=/g) || []
    ).length;
    const ticketMarkup = (skipGuestInfo) => renderToStaticMarkup(createElement(
      ConfigProvider,
      null,
      createElement(TicketSelection, {
        initialData: { tickets: {} },
        skipGuestInfo,
        onNext: () => {},
        onToast: () => {},
      }),
    ));
    const seatMarkup = (skipGuestInfo) => renderToStaticMarkup(createElement(SeatSelection, {
      initialData: { seats: [], tickets: {} },
      skipGuestInfo,
      onBack: () => {},
      onNext: () => {},
      onToast: () => {},
    }));

    assert.equal(countSegments(ticketMarkup(false)), 5);
    assert.equal(countSegments(ticketMarkup(true)), 4);
    assert.equal(countSegments(seatMarkup(false)), 5);
    assert.equal(countSegments(seatMarkup(true)), 4);
  } finally {
    await vite.close();
  }
});
