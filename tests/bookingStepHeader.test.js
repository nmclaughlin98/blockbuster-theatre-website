import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('renders a labeled segmented progress bar below the step heading', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { BookingStepHeader } = await vite.ssrLoadModule(
      '/src/pages/booking/BookingStepComponents.jsx',
    );
    const markup = renderToStaticMarkup(createElement(BookingStepHeader, {
      title: 'Review Your Booking',
      description: 'Check the details before confirming.',
      currentStep: 3,
      skipGuestInfo: true,
    }));

    assert.ok(markup.indexOf('Review Your Booking') < markup.indexOf('<div id="progressbar"'));
    assert.equal((markup.match(/Review Your Booking/g) || []).length, 1);
    assert.doesNotMatch(markup, /booking-progress-current/);
    assert.match(markup, /<ol class="booking-progress-segments" aria-label="Booking progress">/);
    assert.doesNotMatch(markup, /Guest Info/);
    assert.equal((markup.match(/<li aria-label=/g) || []).length, 4);
    assert.match(markup, /aria-label="Review" aria-current="step" class="active "/);
  } finally {
    await vite.close();
  }
});
