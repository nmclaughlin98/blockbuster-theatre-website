import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('touch feedback cancels on movement, scrolling and cancellation', async (context) => {
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="scroller"><button id="button"><span id="child">Tap</span></button></div>
    <button id="other">Other</button>
    <button id="disabled" disabled>Disabled</button>
    <div aria-disabled="true"><span id="disabled-child" data-tap-target>Disabled</span></div>
    <a id="link" href="/">Link</a>
  </body></html>`, { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  globalThis.Element = dom.window.Element;
  globalThis.HTMLElement = dom.window.HTMLElement;

  const registered = [];
  const addEventListener = dom.window.addEventListener.bind(dom.window);
  dom.window.addEventListener = (type, listener, options) => {
    registered.push({ type, options });
    addEventListener(type, listener, options);
  };
  const vite = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const { initTapFeedback } = await vite.ssrLoadModule('/src/utils/tapFeedback.ts');
    initTapFeedback();
    initTapFeedback();
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'scroll']) {
      const listeners = registered.filter((entry) => entry.type === type);
      assert.equal(listeners.length, 1, `${type} is registered once`);
      assert.equal(listeners[0].options.passive, true);
      assert.equal(listeners[0].options.capture, true);
    }

    context.mock.timers.enable({ apis: ['setTimeout'] });
    const button = document.getElementById('button');
    const child = document.getElementById('child');
    const other = document.getElementById('other');
    const link = document.getElementById('link');
    function pointer(target, type, { x = 0, y = 0, id = 1, pointerType = 'touch', primary = true } = {}) {
      const event = new dom.window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperties(event, {
        pointerId: { value: id },
        pointerType: { value: pointerType },
        isPrimary: { value: primary },
      });
      target.dispatchEvent(event);
    }

    pointer(child, 'pointerdown');
    assert.equal(button.dataset.pressed, 'true');
    assert.equal(document.documentElement.dataset.touchInput, 'true');
    pointer(window, 'pointermove', { x: 6, y: 8 });
    assert.equal(button.dataset.pressed, 'true');
    pointer(window, 'pointerup', { x: 6, y: 8 });
    context.mock.timers.tick(119);
    assert.equal(button.dataset.pressed, 'true');
    context.mock.timers.tick(1);
    assert.equal(button.dataset.pressed, undefined);

    pointer(button, 'pointerdown');
    pointer(window, 'pointermove', { x: 6, y: 9 });
    assert.equal(button.dataset.pressed, undefined);
    pointer(window, 'pointerup', { x: 6, y: 9 });
    context.mock.timers.tick(120);
    assert.equal(button.dataset.pressed, undefined);

    pointer(button, 'pointerdown');
    pointer(window, 'pointermove', { id: 2, x: 20 });
    assert.equal(button.dataset.pressed, 'true');
    document.getElementById('scroller').dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(button.dataset.pressed, undefined);
    pointer(window, 'pointerup');
    context.mock.timers.tick(120);
    assert.equal(button.dataset.pressed, undefined);

    pointer(button, 'pointerdown');
    pointer(window, 'pointerup');
    pointer(other, 'pointerdown');
    assert.equal(button.dataset.pressed, undefined);
    assert.equal(other.dataset.pressed, 'true');
    pointer(window, 'pointercancel');
    assert.equal(other.dataset.pressed, undefined);

    pointer(link, 'pointerdown');
    pointer(window, 'pointerup');
    window.dispatchEvent(new dom.window.Event('scroll'));
    assert.equal(link.dataset.pressed, undefined);
    context.mock.timers.tick(120);

    for (const id of ['disabled', 'disabled-child']) {
      const target = document.getElementById(id);
      pointer(target, 'pointerdown');
      assert.equal(target.dataset.pressed, undefined);
    }
    pointer(button, 'pointerdown', { primary: false });
    assert.equal(button.dataset.pressed, undefined);
    pointer(button, 'pointerdown', { pointerType: 'mouse' });
    assert.equal(button.dataset.pressed, undefined);
    assert.equal(document.documentElement.dataset.touchInput, undefined);
  } finally {
    context.mock.timers.reset();
    await vite.close();
    dom.window.close();
  }
});
