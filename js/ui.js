/*
 * UI overlays (dialogs, choice menus, relic modal, keypad, pause menu...).
 * Overlays are stacked; only the top one receives input. Opening an overlay
 * returns a Promise resolved with its result, which lets scenes script
 * sequences with async/await.
 */
const UI = {
  stack: [],
  open(overlay) {
    return new Promise((resolve) => {
      overlay.resolve = resolve;
      this.stack.push(overlay);
      if (overlay.onOpen) overlay.onOpen();
    });
  },
  close(overlay, result) {
    const i = this.stack.indexOf(overlay);
    if (i >= 0) this.stack.splice(i, 1);
    if (overlay.resolve) overlay.resolve(result);
  },
  clear() { this.stack = []; },
  get active() { return this.stack.length > 0; },
  get paused() { return this.stack.some((o) => o.pausesGame); },
  top() { return this.stack[this.stack.length - 1]; },
  update(dt) {
    const top = this.top();
    if (top) top.update(dt);
    this.stack.forEach((o) => { if (o !== top && o.idle) o.idle(dt); });
  },
  draw(ctx) { this.stack.forEach((o) => o.draw(ctx)); },

  // Convenience helpers
  say(pages, opts) { return this.open(new DialogBox(Array.isArray(pages) ? pages : [pages], opts)); },
  choose(question, options, opts) { return this.open(new ChoiceBox(question, options, opts)); },
};

/** Tap anywhere or press A. */
function confirmPressed() {
  return Input.pressed('a') || !!Input.anyTap();
}

/* ---------------- Dialog box (Pokémon-style typewriter) ---------------- */
class DialogBox {
  constructor(pages, opts = {}) {
    this.opts = opts;
    this.box = opts.box || { x: 6, y: 146, w: W - 12, h: 50 };
    const maxChars = Math.floor((this.box.w - 20) / Font.ADV);
    // Split every page into chunks of 3 lines
    this.chunks = [];
    pages.forEach((p) => {
      const lines = Font.wrap(p, maxChars);
      for (let i = 0; i < lines.length; i += 3) this.chunks.push(lines.slice(i, i + 3));
    });
    this.idx = 0;
    this.shown = 0;
    this.t = 0;
    this.speed = opts.speed || 55; // chars per second
    this.autoT = 0;
  }
  get total() { return this.chunks[this.idx].join('').length; }
  update(dt) {
    this.t += dt;
    const before = Math.floor(this.shown);
    if (this.shown < this.total) {
      this.shown = Math.min(this.total, this.shown + dt * this.speed);
      if (Math.floor(this.shown) !== before && Math.floor(this.shown) % 2 === 0) SFX.blip();
    }
    if (this.opts.auto && this.shown >= this.total) {
      this.autoT += dt;
      if (this.autoT > this.opts.auto) return this.advance();
    }
    if (this.opts.noSkip) return;
    if (confirmPressed()) {
      if (this.shown < this.total) this.shown = this.total;
      else this.advance();
    }
  }
  advance() {
    this.autoT = 0;
    if (this.idx < this.chunks.length - 1) {
      this.idx++;
      this.shown = 0;
      SFX.select();
    } else {
      UI.close(this);
    }
  }
  draw(ctx) {
    const { x, y, w, h } = this.box;
    Gfx.panel(ctx, x, y, w, h, this.opts.style);
    if (this.opts.speaker) {
      const sw = Font.width(this.opts.speaker) + 14;
      Gfx.panel(ctx, x + 6, y - 13, sw, 16, { bg: this.opts.speakerColor || '#3b2a5a', inner: '#e0d0ff' });
      Font.draw(ctx, this.opts.speaker, x + 13, y - 7, { color: '#ffe14d' });
    }
    let left = Math.floor(this.shown);
    this.chunks[this.idx].forEach((line, i) => {
      const part = [...line].slice(0, Math.max(0, left)).join('');
      left -= [...line].length;
      Font.draw(ctx, part, x + 10, y + 9 + i * 12, { color: this.opts.color || '#1d1830' });
    });
    if (this.shown >= this.total && !this.opts.auto && Math.floor(this.t * 3) % 2 === 0) {
      Font.draw(ctx, '▼', x + w - 14, y + h - 12, { color: '#e0242c' });
    }
  }
}

/* ---------------- Multiple choice (question + options) ---------------- */
class ChoiceBox {
  constructor(question, options, opts = {}) {
    this.q = Font.wrap(question, 56);
    this.options = options;
    this.opts = opts;
    this.sel = 0;
    this.t = 0;
    const qh = this.q.length * 12;
    this.h = 30 + qh + options.length * 16;
    this.y = Math.max(PLAY_Y + 2, 196 - this.h);
  }
  optRect(i) { return { x: 40, y: this.y + 22 + this.q.length * 12 + i * 16, w: W - 80, h: 15 }; }
  update(dt) {
    this.t += dt;
    if (Input.pressed('up')) { this.sel = (this.sel + this.options.length - 1) % this.options.length; SFX.select(); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % this.options.length; SFX.select(); }
    for (let i = 0; i < this.options.length; i++) {
      const r = this.optRect(i);
      if (Input.tapIn(r.x, r.y - 2, r.w, r.h)) { this.sel = i; SFX.confirm(); UI.close(this, i); return; }
    }
    if (Input.pressed('a') && this.t > 0.25) { SFX.confirm(); UI.close(this, this.sel); }
  }
  draw(ctx) {
    Gfx.panel(ctx, 6, this.y, W - 12, this.h);
    if (this.opts.speaker) {
      const sw = Font.width(this.opts.speaker) + 14;
      Gfx.panel(ctx, 12, this.y - 13, sw, 16, { bg: '#3b2a5a', inner: '#e0d0ff' });
      Font.draw(ctx, this.opts.speaker, 19, this.y - 7, { color: '#ffe14d' });
    }
    Font.drawLines(ctx, this.q, 16, this.y + 10, { color: '#1d1830', lineHeight: 12 });
    this.options.forEach((o, i) => {
      const r = this.optRect(i);
      const on = i === this.sel;
      if (on) Gfx.rect(ctx, r.x - 4, r.y - 3, r.w, r.h, '#ffe9a8');
      Font.draw(ctx, `${i + 1}. ${o}`, r.x + 10, r.y, { color: on ? '#b0142a' : '#1d1830' });
      if (on) Font.draw(ctx, '▶', r.x, r.y + (Math.floor(this.t * 4) % 2), { color: '#b0142a' });
    });
  }
}

/* ---------------- Relic modal: the "real chest" hybrid mechanic ---------------- */
// Real-life relics with their own name and picture; the others use the generic magnet
const REAL_RELICS = {
  1: { name: 'les MOUSQUETONS ARC-EN-CIEL !', sprite: 'carabiner' },
  2: { name: 'la LAMPE TORCHE REBELLE !', sprite: 'torch' },
  3: { name: 'les BILLES D\'ACIER !', sprite: 'balls' },
};

class RelicModal {
  constructor(n) {
    this.n = n;
    this.t = 0;
    this.pausesGame = true;
  }
  onOpen() {
    SFX.relic();
    FX.flash('#fff', 0.3);
    setTimeout(() => SFX.fanfare(), 500);
  }
  update(dt) {
    this.t += dt;
    if (this.t % 0.25 < dt) FX.confetti(3);
    if (this.t > 1.2 && confirmPressed()) {
      SFX.confirm();
      Game.relics = Math.max(Game.relics, this.n);
      Game.relicGlow = 1.5;
      UI.close(this);
    }
  }
  draw(ctx) {
    const t = this.t;
    ctx.fillStyle = 'rgba(8,4,16,0.82)';
    ctx.fillRect(0, 0, W, H);
    const x = 14, y = 22, w = W - 28, h = 168;
    // Rainbow animated border
    const seg = 8;
    const shift = Math.floor(t * 12);
    for (let i = 0; i * seg < w + 6; i++) {
      const col = RAINBOW[(i + shift) % 6];
      Gfx.rect(ctx, x - 3 + i * seg, y - 3, seg, 3, col);
      Gfx.rect(ctx, x + w + 3 - (i + 1) * seg, y + h, seg, 3, col);
    }
    for (let i = 0; i * seg < h + 6; i++) {
      const col = RAINBOW[(i + shift + 3) % 6];
      Gfx.rect(ctx, x - 3, y + h + 3 - (i + 1) * seg, 3, seg, col);
      Gfx.rect(ctx, x + w, y - 3 + i * seg, 3, seg, col);
    }
    Gfx.rect(ctx, x, y, w, h, '#1b1230');
    Gfx.rect(ctx, x + 2, y + 2, w - 4, h - 4, '#2a1d4a');
    Font.draw(ctx, '🔒 COFFRE RÉEL DÉVERROUILLÉ !', W / 2, y + 12, { align: 'center', scale: 2, color: '#ffe14d', shadow: '#000', wave: 1 });
    // Spinning relic
    const sx = Math.abs(Math.cos(t * 3));
    const rw = Math.max(2, Math.round(36 * sx));
    for (let i = 0; i < 8; i++) {
      const a = t * 2 + (i * Math.PI) / 4;
      Gfx.rect(ctx, W / 2 + Math.cos(a) * 30, y + 60 + Math.sin(a) * 20, 2, 2, RAINBOW[i % 6]);
    }
    const real = REAL_RELICS[this.n];
    ctx.drawImage(real ? Sprites[real.sprite] : Sprites.relic, Math.round(W / 2 - rw / 2), y + 44, rw, 33);
    Font.draw(ctx, real ? `Relique ${this.n}/4 : demande au Maître du Jeu de te remettre` : 'Demande au Maître du Jeu de te remettre', W / 2, y + 90, { align: 'center', color: '#ffffff' });
    Font.draw(ctx, real ? real.name : `la RELIQUE MAGNÉTIQUE n°${this.n}/4 !`, W / 2, y + 104, { align: 'center', scale: 2, rainbow: true, shadow: '#000' });
    // Collected slots
    for (let i = 0; i < 4; i++) {
      const on = i < this.n;
      ctx.drawImage(on ? Sprites.relic : Sprites.relicOff, W / 2 - 38 + i * 20, y + 128);
    }
    if (t > 1.2 && Math.floor(t * 2.5) % 2 === 0) {
      Font.draw(ctx, "(Appuie sur ESPACE / A une fois l'objet en main)", W / 2, y + h - 16, { align: 'center', color: '#9be7ff' });
    }
  }
}

/* ---------------- Quad skates pop-up (SAS 1) ---------------- */
class SkatesModal {
  constructor() { this.t = 0; this.pausesGame = true; }
  onOpen() { SFX.pickup(); SFX.sparkle(); SFX.relic(); FX.flash('#fff', 0.3); }
  update(dt) {
    this.t += dt;
    if (this.t % 0.3 < dt) FX.confetti(2);
    if (this.t > 1 && confirmPressed()) { SFX.confirm(); UI.close(this); }
  }
  draw(ctx) {
    const t = this.t;
    ctx.fillStyle = 'rgba(10,6,20,0.85)';
    ctx.fillRect(0, 0, W, H);
    Gfx.panel(ctx, 50, 22, W - 100, 172, { bg: '#2a1d4a', inner: RAINBOW[Math.floor(t * 8) % 6] });
    Font.draw(ctx, 'PATINS QUAD !', W / 2, 34, { align: 'center', scale: 2, rainbow: true, shadow: '#000', wave: 1 });
    for (let i = 0; i < 12; i++) {
      const a = t + (i * Math.PI) / 6;
      const r = 62 + Math.sin(t * 4 + i) * 5;
      Gfx.rect(ctx, W / 2 + Math.cos(a) * r * 1.5, 98 + Math.sin(a) * r * 0.62, 3, 3, RAINBOW[i % 6]);
    }
    // The pair, popping in at 7x
    const k = Math.min(1, t * 4);
    const s = Math.max(1, Math.round(7 * k));
    const by = Math.round(Math.sin(t * 3) * 3);
    ctx.drawImage(Sprites.skates, W / 2 - 9 * s, 92 - 5 * s + by, 14 * s, 10 * s);
    ctx.drawImage(Sprites.skates, W / 2 - 4 * s, 104 - 5 * s + by, 14 * s, 10 * s);
    Font.draw(ctx, 'Tu retrouves tes PATINS ! Vitesse x2 !', W / 2, 156, { align: 'center', color: '#ffffff' });
    if (t > 1 && Math.floor(t * 2.5) % 2 === 0) Font.draw(ctx, '(ESPACE / A : les chausser)', W / 2, 174, { align: 'center', color: '#9be7ff' });
  }
}

/* ---------------- Shout modal (APPEL DE LA MEUTE) ---------------- */
class ShoutModal {
  constructor() { this.t = 0; this.pausesGame = true; }
  onOpen() { SFX.alert(); SFX.crowd(); }
  update(dt) {
    this.t += dt;
    if (this.t % 0.3 < dt) FX.confetti(2);
    if (this.t > 1.5 && confirmPressed()) { SFX.confirm(); UI.close(this); }
  }
  draw(ctx) {
    const t = this.t;
    ctx.fillStyle = 'rgba(10,0,20,0.9)';
    ctx.fillRect(0, 0, W, H);
    Font.draw(ctx, '✨ APPEL DE LA MEUTE ✨', W / 2, 26, { align: 'center', scale: 2, rainbow: true, shadow: '#000' });
    Font.draw(ctx, 'Toute la famille dans le salon, criez ensemble :', W / 2, 56, { align: 'center', color: '#fff' });
    const s = 5 + (Math.sin(t * 10) > 0 ? 1 : 0);
    Font.draw(ctx, 'CROUTON !', W / 2, 108 - s * 4, { align: 'center', scale: s, rainbow: true, shadow: '#000', wave: 2 });
    Font.draw(ctx, '♥ À PLEINE VOIX ! ♥', W / 2, 150, { align: 'center', color: '#ff5fa2', scale: 1 });
    if (t > 1.5 && Math.floor(t * 2.5) % 2 === 0) {
      Font.draw(ctx, '(Appuie sur ESPACE / A quand le salon a crié !)', W / 2, 176, { align: 'center', color: '#9be7ff' });
    }
  }
}

/* ---------------- Digicode keypad ---------------- */
class Keypad {
  constructor(riddle, answer) {
    this.riddle = riddle;
    this.answer = String(answer);
    this.value = '';
    this.sel = 0;
    this.t = 0;
    this.fails = 0;
    this.msg = '';
    this.msgT = 0;
    this.shake = 0;
    this.keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', 'OK'];
    this.ok = false;
  }
  keyRect(i) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return { x: 270 + col * 32, y: 70 + row * 26, w: 28, h: 22 };
  }
  press(k) {
    if (this.ok) return;
    if (k === '←') { this.value = this.value.slice(0, -1); SFX.key(); return; }
    if (k === 'OK') return this.submit();
    if (this.value.length < 4) { this.value += k; SFX.key(); }
  }
  submit() {
    if (this.value === this.answer) {
      this.ok = true;
      this.msg = 'ACCÈS AUTORISÉ';
      SFX.pickup();
      FX.flash('#39ff14', 0.3);
      this.okT = 0;
    } else {
      this.fails++;
      SFX.error();
      this.shake = 0.3;
      this.msg = 'CODE ERRONÉ !';
      this.msgT = 1.5;
      this.value = '';
    }
  }
  update(dt) {
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.msgT = Math.max(0, this.msgT - dt);
    if (this.ok) {
      this.okT += dt;
      if (this.okT > 1.2) UI.close(this, true);
      return;
    }
    if (Input.pressed('left') && this.sel % 3 > 0) { this.sel--; SFX.select(); }
    if (Input.pressed('right') && this.sel % 3 < 2) { this.sel++; SFX.select(); }
    if (Input.pressed('up') && this.sel >= 3) { this.sel -= 3; SFX.select(); }
    if (Input.pressed('down') && this.sel < 9) { this.sel += 3; SFX.select(); }
    const typed = Input.typed();
    if (typed.includes('Enter')) { this.submit(); return; } // physical Enter always validates
    if (Input.pressed('a') && this.t > 0.2) this.press(this.keys[this.sel]);
    if (Input.pressed('b')) {
      if (this.value) this.press('←');
      else { SFX.cancel(); UI.close(this, false); return; }
    }
    this.keys.forEach((k, i) => {
      const r = this.keyRect(i);
      if (Input.tapIn(r.x, r.y, r.w, r.h)) { this.sel = i; this.press(k); }
    });
    if (Input.tapIn(16, 180, 80, 16)) { SFX.cancel(); UI.close(this, false); return; }
    typed.forEach((k) => {
      if (/^[0-9]$/.test(k)) this.press(k);
      else if (k === 'Delete') this.press('←');
    });
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(5,10,5,0.85)';
    ctx.fillRect(0, 0, W, H);
    const ox = this.shake > 0 ? Math.round(rand(-3, 3)) : 0;
    // Terminal frame
    Gfx.rect(ctx, 8 + ox, 20, W - 16, 178, '#141218');
    Gfx.rect(ctx, 10 + ox, 22, W - 20, 174, '#2d3436');
    Gfx.rect(ctx, 16 + ox, 28, 238, 150, '#06140a');
    // Scanlines
    for (let y = 28; y < 178; y += 2) Gfx.rect(ctx, 16 + ox, y, 238, 1, 'rgba(57,255,20,0.04)');
    Font.draw(ctx, 'TERMINAL DE LA MEUTE v2.084', 22 + ox, 33, { color: '#39ff14' });
    let y = 48;
    this.riddle.forEach((line) => {
      Font.wrap(line, 37).forEach((l) => {
        Font.draw(ctx, l, 22 + ox, y, { color: '#8dffa0' });
        y += 11;
      });
      y += 3;
    });
    if (this.fails >= 2) Font.draw(ctx, 'Indice : 4 roues par patin...', 22 + ox, 150, { color: '#ffe14d' });
    if (this.fails >= 4) Font.draw(ctx, `Indice ultime : 8 + ${CONFIG.youngestRecruitAge} + 7`, 22 + ox, 162, { color: '#ffe14d' });
    // Display
    Gfx.rect(ctx, 270 + ox, 30, 92, 32, '#06140a');
    const blink = Math.floor(this.t * 3) % 2 ? '_' : ' ';
    Font.draw(ctx, this.ok ? this.value : this.value + blink, 316 + ox, 36, { align: 'center', scale: 2, color: this.ok ? '#39ff14' : '#ffe14d' });
    if (this.msgT > 0 || this.ok) Font.draw(ctx, this.msg, 316 + ox, 52, { align: 'center', color: this.ok ? '#39ff14' : '#ff3b3b' });
    // Keys
    this.keys.forEach((k, i) => {
      const r = this.keyRect(i);
      const on = i === this.sel;
      Gfx.rect(ctx, r.x + ox, r.y, r.w, r.h, '#0d0d10');
      Gfx.rect(ctx, r.x + ox + 1, r.y + 1, r.w - 2, r.h - 3, on ? '#ffe14d' : k === 'OK' ? '#2f7a3a' : k === '←' ? '#7a2f2f' : '#9aa4a8');
      Font.draw(ctx, k, r.x + ox + r.w / 2, r.y + 7, { align: 'center', color: on ? '#1d1830' : '#ffffff' });
    });
    Font.draw(ctx, '◀ Retour (X / B)', 20 + ox, 184, { color: '#9aa4a8' });
  }
}

/* ---------------- Pause menu (also the Game Master's rescue menu) ---------------- */
class PauseMenu {
  constructor() {
    this.sel = 0;
    this.pausesGame = true;
    this.t = 0;
    this.mode = 'main';
  }
  /** Rooms offered in "Choisir une salle": the bonus match only once unlocked. */
  get rooms() { return ROOM_LIST.filter((r) => !r.bonus || Bonus.unlocked); }
  get items() {
    if (this.mode === 'rooms') return this.rooms.map((r) => r.label).concat(['◀ Retour']);
    return ['Reprendre', 'Recommencer la salle', 'Choisir une salle', `Son : ${Audio8.muted ? 'NON' : 'OUI'}`, `Musique : ${Audio8.musicOn ? 'OUI' : 'NON'}`, 'Plein écran'];
  }
  get step() { return this.mode === 'rooms' ? 13 : 15; }
  itemRect(i) { return { x: 110, y: (this.mode === 'rooms' ? 44 : 52) + i * this.step, w: 164, h: this.step - 1 }; }
  activate(i) {
    SFX.confirm();
    if (this.mode === 'rooms') {
      const rooms = this.rooms;
      if (i >= rooms.length) { this.mode = 'main'; this.sel = 2; return; }
      UI.close(this);
      Game.jump(rooms[i].id);
      return;
    }
    switch (i) {
      case 0: UI.close(this); break;
      case 1: UI.close(this); Game.restartScene(); break;
      case 2: this.mode = 'rooms'; this.sel = 0; break;
      case 3: Audio8.muted = !Audio8.muted; break;
      case 4: Audio8.musicOn = !Audio8.musicOn; break;
      case 5: Input.toggleFullscreen(); break;
    }
  }
  update(dt) {
    this.t += dt;
    const n = this.items.length;
    if (Input.pressed('up')) { this.sel = (this.sel + n - 1) % n; SFX.select(); }
    if (Input.pressed('down')) { this.sel = (this.sel + 1) % n; SFX.select(); }
    for (let i = 0; i < n; i++) {
      const r = this.itemRect(i);
      if (Input.tapIn(r.x, r.y - 2, r.w, r.h)) { this.sel = i; this.activate(i); return; }
    }
    if (Input.pressed('a')) return this.activate(this.sel);
    if (Input.pressed('pause') || Input.pressed('b')) {
      SFX.cancel();
      if (this.mode === 'rooms') this.mode = 'main';
      else UI.close(this);
    }
  }
  draw(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.75)';
    ctx.fillRect(0, 0, W, H);
    const items = this.items;
    const top = this.mode === 'rooms' ? 18 : 22;
    Gfx.panel(ctx, 96, top, 192, (this.mode === 'rooms' ? 34 : 38) + items.length * this.step);
    Font.draw(ctx, this.mode === 'rooms' ? 'CHOISIR UNE SALLE' : 'PAUSE', W / 2, top + 10, { align: 'center', color: '#b0142a' });
    items.forEach((it, i) => {
      const r = this.itemRect(i);
      const on = i === this.sel;
      if (on) Gfx.rect(ctx, r.x - 4, r.y - 3, r.w, r.h, '#ffe9a8');
      Font.draw(ctx, it, r.x + 10, r.y, { color: on ? '#b0142a' : '#1d1830' });
      if (on) Font.draw(ctx, '▶', r.x, r.y, { color: '#b0142a' });
    });
  }
}

/* ---------------- HUD and help bar ---------------- */
const HUD = {
  draw(ctx, title) {
    Gfx.rect(ctx, 0, 0, W, PLAY_Y - 1, '#120e1c');
    Gfx.rect(ctx, 0, PLAY_Y - 1, W, 1, '#3b3355');
    if (title) Font.draw(ctx, title, 6, 5, { color: '#ffe14d' });
    // Relic inventory
    const glow = Game.relicGlow > 0;
    Font.draw(ctx, 'RELIQUES', W - 104, 5, { color: '#9a8fc0' });
    for (let i = 0; i < 4; i++) {
      const on = i < Game.relics;
      const x = W - 54 + i * 13;
      if (on && glow && i === Game.relics - 1) {
        Gfx.rect(ctx, x - 2, 1, 16, 15, RAINBOW[Math.floor(Game.time * 12) % 6]);
      }
      ctx.drawImage(on ? Sprites.relic : Sprites.relicOff, x, 3);
      if (on && Math.floor(Game.time * 2 + i) % 6 === 0) Gfx.rect(ctx, x + 2, 4, 1, 1, '#fff');
    }
  },
  help(ctx, text) {
    Gfx.rect(ctx, 0, HELP_Y - 2, W, H - HELP_Y + 2, '#120e1c');
    Gfx.rect(ctx, 0, HELP_Y - 2, W, 1, '#3b3355');
    const t = text || (Input.touchMode
      ? 'CROIX : bouger   A : interagir / valider   II : pause'
      : 'ZQSD/FLÈCHES : bouger  ESPACE : agir  ÉCHAP : pause  M : son');
    Font.draw(ctx, t, W / 2, HELP_Y + 3, { align: 'center', color: '#c8c0e0' });
    if (Font.width(t) > W) console.warn('Help text too long:', t);
  },
};
