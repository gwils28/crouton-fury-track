/*
 * Unified input: keyboard (arrows / ZQSD / WASD), gamepad (Gamepad API) and
 * touch (virtual D-pad + A/B buttons + taps on the canvas).
 * Virtual buttons: up, down, left, right, a, b, pause.
 */
const Input = (() => {
  const BTN = ['up', 'down', 'left', 'right', 'a', 'b', 'pause'];
  const kb = {}; // keyboard held state per virtual button
  const touch = {}; // touch held state per virtual button
  const latch = {}; // pressed between frames (catches very short taps)
  let prev = {};
  let cur = {};
  let pressed = {};
  const taps = []; // canvas taps in logical coordinates
  const typed = []; // raw keys typed this frame (digits, Backspace...)
  let usingTouch = false;
  let lastDevice = 'keyboard';

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', KeyZ: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', KeyQ: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'a', Enter: 'a', NumpadEnter: 'a',
    Backspace: 'b', KeyX: 'b',
    Escape: 'pause', KeyP: 'pause',
  };

  window.addEventListener('keydown', (e) => {
    Audio8.init();
    lastDevice = 'keyboard';
    const b = KEYMAP[e.code];
    if (b) {
      if (!kb[b]) latch[b] = true;
      kb[b] = true;
      e.preventDefault();
    }
    if (!e.repeat) typed.push(e.key);
    const k = (e.key || '').toLowerCase(); // layout-aware (AZERTY friendly)
    if (k === 'm' && !e.repeat) Audio8.muted = !Audio8.muted;
    if (k === 'f' && !e.repeat) toggleFullscreen();
  });
  window.addEventListener('keyup', (e) => {
    const b = KEYMAP[e.code];
    if (b) kb[b] = false;
  });
  window.addEventListener('blur', () => {
    BTN.forEach((b) => { kb[b] = false; touch[b] = false; });
  });

  // ---- Gamepad ----
  function readGamepad(state) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const btn = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0;
      const ay = p.axes[1] || 0;
      const any = btn(0) || btn(1) || btn(9) || btn(12) || btn(13) || btn(14) || btn(15) || Math.abs(ax) > 0.5 || Math.abs(ay) > 0.5;
      if (any) { lastDevice = 'gamepad'; Audio8.init(); }
      state.up = state.up || btn(12) || ay < -0.45;
      state.down = state.down || btn(13) || ay > 0.45;
      state.left = state.left || btn(14) || ax < -0.45;
      state.right = state.right || btn(15) || ax > 0.45;
      state.a = state.a || btn(0) || btn(2);
      state.b = state.b || btn(1) || btn(3);
      state.pause = state.pause || btn(9) || btn(8);
    }
  }

  // ---- Touch controls ----
  function setupTouch(canvas) {
    const dpad = document.getElementById('dpad');
    const knob = document.getElementById('dpad-knob');
    const showTouch = () => {
      if (!usingTouch) {
        usingTouch = true;
        document.body.classList.add('touch');
        window.dispatchEvent(new Event('resize'));
      }
      lastDevice = 'touch';
    };
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) showTouch();
    window.addEventListener('touchstart', () => { showTouch(); Audio8.init(); }, { passive: true });

    // D-pad: direction from the pointer position relative to the pad centre (8-way).
    let dpadId = null;
    const setDir = (e) => {
      const r = dpad.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dead = r.width * 0.12;
      touch.left = dx < -dead && Math.abs(dx) > Math.abs(dy) * 0.4;
      touch.right = dx > dead && Math.abs(dx) > Math.abs(dy) * 0.4;
      touch.up = dy < -dead && Math.abs(dy) > Math.abs(dx) * 0.4;
      touch.down = dy > dead && Math.abs(dy) > Math.abs(dx) * 0.4;
      ['up', 'down', 'left', 'right'].forEach((b) => { if (touch[b] && !prev[b]) latch[b] = true; });
      const max = r.width * 0.3;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, max / len);
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    const clearDir = () => {
      dpadId = null;
      touch.up = touch.down = touch.left = touch.right = false;
      knob.style.transform = '';
    };
    dpad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      showTouch();
      Audio8.init();
      dpadId = e.pointerId;
      dpad.setPointerCapture(e.pointerId);
      setDir(e);
    });
    dpad.addEventListener('pointermove', (e) => { if (e.pointerId === dpadId) setDir(e); });
    dpad.addEventListener('pointerup', clearDir);
    dpad.addEventListener('pointercancel', clearDir);

    document.querySelectorAll('[data-btn]').forEach((el) => {
      const b = el.dataset.btn;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        showTouch();
        Audio8.init();
        touch[b] = true;
        latch[b] = true;
        el.classList.add('down');
        el.setPointerCapture(e.pointerId);
      });
      const up = () => { touch[b] = false; el.classList.remove('down'); };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    const mute = document.getElementById('btn-mute');
    if (mute) mute.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio8.init(); Audio8.muted = !Audio8.muted; });
    const fs = document.getElementById('btn-fs');
    if (fs) fs.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleFullscreen(); });

    // Taps / clicks on the canvas, converted to logical coordinates.
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Audio8.init();
      const r = canvas.getBoundingClientRect();
      taps.push({ x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H });
    });
  }

  function toggleFullscreen() {
    const d = document;
    const el = d.documentElement;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el);
    } else {
      (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d);
    }
  }

  /** Called once per frame before game logic. */
  function update() {
    prev = cur;
    cur = {};
    BTN.forEach((b) => (cur[b] = !!(kb[b] || touch[b])));
    readGamepad(cur);
    pressed = {};
    BTN.forEach((b) => (pressed[b] = (cur[b] && !prev[b]) || !!latch[b]));
    BTN.forEach((b) => (latch[b] = false));
  }

  /** Called once per frame after game logic. */
  function endFrame() {
    taps.length = 0;
    typed.length = 0;
  }

  return {
    setupTouch,
    update,
    endFrame,
    toggleFullscreen,
    held: (b) => !!cur[b],
    pressed: (b) => !!pressed[b],
    /** Consume a press so nothing else reacts to it this frame. */
    consume: (b) => { pressed[b] = false; },
    dir() {
      let x = (cur.right ? 1 : 0) - (cur.left ? 1 : 0);
      let y = (cur.down ? 1 : 0) - (cur.up ? 1 : 0);
      if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    /** Returns the first tap inside rect (and consumes it), or null. */
    tapIn(x, y, w, h) {
      const i = taps.findIndex((t) => t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h);
      if (i < 0) return null;
      return taps.splice(i, 1)[0];
    },
    anyTap() { return taps.length ? taps.splice(0, taps.length)[0] : null; },
    typed: () => typed,
    get touchMode() { return usingTouch; },
    get device() { return lastDevice; },
  };
})();
