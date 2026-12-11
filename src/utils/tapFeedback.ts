type TouchPress = {
  pointerId: number;
  target: HTMLElement;
  startX: number;
  startY: number;
  moved: boolean;
};

let initialized = false;

export function initTapFeedback(): void {
  if (initialized) return;
  initialized = true;

  let press: TouchPress | null = null;
  let pendingTarget: HTMLElement | null = null;
  let pendingTimeout: ReturnType<typeof setTimeout> | null = null;

  function clearPending(): void {
    if (pendingTimeout !== null) clearTimeout(pendingTimeout);
    pendingTimeout = null;
    if (pendingTarget) delete pendingTarget.dataset.pressed;
    pendingTarget = null;
  }

  function clearPress(): void {
    if (press) {
      press.moved = true;
      delete press.target.dataset.pressed;
    }
    clearPending();
  }

  window.addEventListener('pointerdown', (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      delete document.documentElement.dataset.touchInput;
      clearPress();
      press = null;
      return;
    }
    if (!event.isPrimary) return;

    document.documentElement.dataset.touchInput = 'true';
    clearPress();
    press = null;
    if (!(event.target instanceof Element)) return;
    const target = event.target.closest('button, a, [role="button"], [data-tap-target]');
    if (!(target instanceof HTMLElement)
      || target.matches(':disabled')
      || target.closest('[disabled], [aria-disabled="true"]')) return;

    press = {
      pointerId: event.pointerId,
      target,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    target.dataset.pressed = 'true';
  }, { passive: true, capture: true });

  window.addEventListener('pointermove', (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      if (!press) delete document.documentElement.dataset.touchInput;
      return;
    }
    if (!press || event.pointerId !== press.pointerId || press.moved) return;
    if (Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > 10) {
      clearPress();
    }
  }, { passive: true, capture: true });

  window.addEventListener('pointerup', (event: PointerEvent) => {
    if (!press || event.pointerId !== press.pointerId) return;
    const finished = press;
    press = null;
    if (finished.moved) {
      delete finished.target.dataset.pressed;
      return;
    }
    pendingTarget = finished.target;
    pendingTimeout = setTimeout(clearPending, 120);
  }, { passive: true, capture: true });

  window.addEventListener('pointercancel', () => {
    clearPress();
    press = null;
  }, { passive: true, capture: true });

  window.addEventListener('scroll', clearPress, { passive: true, capture: true });
}
