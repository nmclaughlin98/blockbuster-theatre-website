import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { JSDOM } from 'jsdom';

test('renders a labeled segmented progress bar below the step heading', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });

  try {
    const { BookingStepHeader } = await vite.ssrLoadModule(
      '/src/pages/Booking/BookingStepComponents.jsx',
    );
    const markup = renderToStaticMarkup(createElement(BookingStepHeader, {
      title: 'Review Your Booking',
      description: 'Check the details before confirming.',
      currentStep: 3,
      skipGuestInfo: true,
    }));

    assert.ok(markup.indexOf('Review Your Booking') < markup.indexOf('<div id="progressbar"'));
    assert.equal((markup.match(/Review Your Booking/g) || []).length, 1);
    const dom = new JSDOM(markup);
    const list = dom.window.document.querySelector('ol[aria-label="Booking progress"]');
    const steps = [...list.querySelectorAll('li')];
    assert.deepEqual(steps.map((step) => step.textContent), [
      '1. Tickets', '2. Seats', '3. Details', '4. Review',
    ]);
    assert.equal(list.querySelectorAll('[aria-current="step"]').length, 1);
    assert.equal(steps[3].getAttribute('aria-current'), 'step');
    assert.equal(steps[2].getAttribute('aria-label'), '3. Details (provided by your account)');
    assert.ok(steps.slice(0, 3).every((step) => step.className.includes('progressCompleted')));
    assert.match(steps[3].className, /progressActive/);
    assert.ok(steps.every((step) => step.children.length === 2));
    dom.window.close();
  } finally {
    await vite.close();
  }
});

test('marks the current guest step without completing later steps', async () => {
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const { ProgressBar } = await vite.ssrLoadModule('/src/pages/Booking/BookingStepComponents.jsx');
    const dom = new JSDOM(renderToStaticMarkup(createElement(ProgressBar, { currentStep: 2 })));
    const steps = [...dom.window.document.querySelectorAll('li')];
    assert.equal(steps[2].getAttribute('aria-current'), 'step');
    assert.equal(steps[2].getAttribute('aria-label'), '3. Details');
    assert.ok(steps.slice(0, 2).every((step) => step.className.includes('progressCompleted')));
    assert.doesNotMatch(steps[3].className, /progressCompleted|progressActive/);
    dom.window.close();
  } finally {
    await vite.close();
  }
});
