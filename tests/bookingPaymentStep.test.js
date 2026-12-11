import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('formats the screening date and sorts selected seats on review', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { ReviewBooking } = await vite.ssrLoadModule(
      '/src/pages/booking/ReviewBooking.jsx',
    );
    const { ConfigProvider } = await vite.ssrLoadModule('/src/context/ConfigContext.jsx');
    const markup = renderToStaticMarkup(createElement(
      ConfigProvider,
      null,
      createElement(ReviewBooking, {
        initialData: {
          selection: { title: 'Inception' },
          showtime: {
            showtimeId: '559924_2025-10-30_1100',
            date: '2025-10-30',
            time: '11:00',
            screen: '5',
          },
          tickets: { adult: 2 },
          quote: { total: 12 },
          seats: ['D2', 'D1'],
          customer: { firstName: 'Niall', surname: 'McLaughlin', email: 'customer@example.com' },
        },
        onBack: () => { },
        onNext: () => { },
        onSeatConflict: () => { },
        onTicketIssue: () => { },
        onToast: () => { },
      }),
    ));

    assert.doesNotMatch(markup, /class="step-header"/);
    assert.match(markup, /Thurs 30 Oct 2025 - 11:00/);
    assert.match(markup, /Seats<\/span><strong>D1, D2<\/strong>/);
    assert.match(markup, /<h3[^>]*>Booking Details<\/h3>.*Film<\/span><strong>Inception<\/strong>.*Showtime<\/span>.*Screen<\/span>.*Seats<\/span>.*Tickets<\/span><strong>2 Tickets<\/strong>.*<h3[^>]*>Guest Details<\/h3>.*Guest Name<\/span><strong>Niall McLaughlin<\/strong>.*Email<\/span><strong>customer@example\.com<\/strong>.*Total<\/span><strong>£12\.00<\/strong>/);
    assert.doesNotMatch(markup, /2025-10-30 at 11:00/);
  } finally {
    await vite.close();
  }
});
