// Keyboard + mouse state. Held keys are polled each frame; one-shot actions
// (scan, land, chart, upgrade choice...) are queued as named presses.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    presses: [],
    mouseX: 760,
    mouseY: 330,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseSeen: false,
    clicks: [],
    get up() { return this.keys.has('KeyW') || this.keys.has('ArrowUp'); },
    get down() { return this.keys.has('KeyS') || this.keys.has('ArrowDown'); },
    get left() { return this.keys.has('ArrowLeft'); },
    get right() { return this.keys.has('ArrowRight'); },
    get strafeLeft() { return this.keys.has('KeyA'); },
    get strafeRight() { return this.keys.has('KeyD'); },
  };

  const pressMap = {
    Space: 'scan', KeyE: 'interact', KeyF: 'dock', KeyC: 'chart',
    KeyP: 'pause', KeyH: 'help', KeyM: 'mute', KeyR: 'restart',
    Digit1: 'upgrade1', Digit2: 'upgrade2', Digit3: 'upgrade3',
    Enter: 'confirm',
  };

  window.addEventListener('keydown', (event) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) {
      input.keys.add(event.code);
      const action = pressMap[event.code];
      if (action) input.presses.push(action);
      input.presses.push('any');
    }
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.code));
  window.addEventListener('blur', () => input.keys.clear());

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x; input.mouseY = p.y; input.mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toCanvas(event);
    input.mouseX = p.x; input.mouseY = p.y; input.mouseSeen = true;
    input.clicks.push({ x: p.x, y: p.y, button: event.button });
    input.presses.push('any');
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

export function drainPresses(input) {
  const drained = input.presses;
  input.presses = [];
  return drained;
}

export function drainClicks(input) {
  const drained = input.clicks;
  input.clicks = [];
  return drained;
}
