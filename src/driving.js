// Pointer IDs are independent, so touch steering and throttle can be held together.
export function bindDriving(current) {
  const pressed = new Map();
  const keys = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'back',
    ArrowDown: 'back',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    KeyB: 'brake',
  };
  const buttons = [...document.querySelectorAll('[data-drive]')];
  function send() {
    const state = {};
    for (const btn of buttons) {
      const active = [...pressed.values()].includes(btn.dataset.drive);
      state[btn.dataset.drive] = active;
      btn.classList.toggle('active', active);
    }
    current()?.drive?.(state);
  }
  function release(key) {
    if (pressed.delete(key)) send();
  }
  function clear() {
    if (!pressed.size) return;
    pressed.clear();
    send();
  }
  for (const btn of buttons) {
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      btn.setPointerCapture(ev.pointerId);
      pressed.set(ev.pointerId, btn.dataset.drive);
      send();
    });
    for (const name of ['pointercancel', 'pointerup', 'lostpointercapture']) {
      btn.addEventListener(name, (ev) => release(ev.pointerId));
    }
  }
  window.addEventListener('keydown', (ev) => {
    if (
      !current()?.drive ||
      !keys[ev.code] ||
      ev.metaKey ||
      ev.altKey ||
      ev.ctrlKey ||
      document.querySelector('dialog[open]') ||
      ev.target.matches('input,select,#scopeCanvas')
    )
      return;
    ev.preventDefault();
    if (ev.repeat) return;
    pressed.set(ev.code, keys[ev.code]);
    send();
  });
  window.addEventListener('keyup', (ev) => release(ev.code));
  document.addEventListener(
    'click',
    (ev) => {
      if (!ev.target.closest('[data-drive]')) clear();
    },
    true,
  );
  window.addEventListener('blur', clear);
}
