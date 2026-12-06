/* SAS 4 : L'Atelier Clandestin des Locks & Boulons */
/* 1. catch the runaway bolts, 2. tighten them (timing gauge), 3. retwist the bot's locks (memory game): each lock opens a padlock. */
const BOLT_COUNT = 4;

/** Stardew-like timing gauge: press A when the cursor is inside the green zone, BOLT_COUNT times in a row. */
class BoltGauge {
  constructor() {
    this.t = 0;
    this.done = 0; // bolts tightened in a row
    this.misses = 0;
    this.pos = 0; // 0..1
    this.dirn = 1;
    this.flash = 0;
    this.msg = '';
    this.msgT = 0;
    this.finished = false;
    this.cool = 0.4;
    this.newZone();
  }
  get speed() {
    const base = [0.75, 0.95, 1.15, 1.3][Math.min(this.done, 3)];
    return base * Math.max(0.55, 1 - this.misses * 0.08);
  }
  get zoneW() { return Math.min(0.34, 0.16 * (1 + this.misses * 0.25)); }
  newZone() { this.zone = clamp(0.5 + rand(-0.12, 0.12), this.zoneW / 2 + 0.05, 0.95 - this.zoneW / 2); }

  update(dt) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.msgT = Math.max(0, this.msgT - dt);
    this.cool = Math.max(0, this.cool - dt);
    if (this.finished) {
      this.endT += dt;
      if (Math.random() < 0.5) FX.sparks(rand(60, 120), rand(70, 140), 2);
      if (this.endT > 1.4) UI.close(this, true);
      return;
    }
    this.pos += this.dirn * this.speed * dt;
    if (this.pos > 1) { this.pos = 1; this.dirn = -1; }
    if (this.pos < 0) { this.pos = 0; this.dirn = 1; }
    if (this.cool <= 0 && (Input.pressed('a') || Input.anyTap())) this.hit();
  }

  hit() {
    this.cool = 0.25;
    const inZone = Math.abs(this.pos - this.zone) <= this.zoneW / 2;
    if (inZone) {
      const bolt = this.boltPos(this.done);
      this.done++;
      SFX.bolt();
      SFX.ratchet();
      FX.sparks(bolt.x, bolt.y, 30);
      FX.shake(2, 0.2);
      this.flash = 0.3;
      this.msg = ['SERRÉ !', 'BIEN SERRÉ !', 'EXCELLENT !', 'PARFAIT !'][this.done - 1];
      this.msgT = 1;
      if (this.done >= BOLT_COUNT) {
        this.finished = true;
        this.endT = 0;
        SFX.relic();
      } else {
        this.newZone();
      }
    } else {
      this.misses++;
      SFX.error();
      FX.shake(2, 0.2);
      this.msg = this.done ? 'RATÉ ! Les boulons se desserrent...' : 'RATÉ ! Vise la zone verte !';
      this.msgT = 1.4;
      this.done = 0;
      this.newZone();
    }
  }

  // Bolt positions on the big robot (screen coordinates)
  boltPos(i) {
    const S = 4;
    const ox = 40;
    const oy = 48;
    return [{ x: ox + 5.5 * S, y: oy + 10.5 * S }, { x: ox + 10.5 * S, y: oy + 10.5 * S }, { x: ox + 8 * S, y: oy + 12.5 * S }, { x: ox + 8 * S, y: oy + 8.5 * S }][i];
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.88)';
    ctx.fillRect(0, 0, W, H);
    Gfx.panel(ctx, 14, 22, W - 28, 172, { bg: '#2a2236', inner: '#ffd23f', border: '#5a4a20' });
    Font.draw(ctx, 'RÉPARATION DU BRICOLO-BOT', W / 2, 32, { align: 'center', color: '#ffe14d', scale: 1 });
    // Big robot
    const spr = this.finished ? Sprites.botFixed : Sprites.botBroken;
    ctx.drawImage(spr, 40, 48, 64, 80);
    for (let i = 0; i < BOLT_COUNT; i++) {
      const b = this.boltPos(i);
      const tight = i < this.done;
      ctx.drawImage(tight ? Sprites.nut : Sprites.nutLoose, Math.round(b.x - 5), Math.round(b.y - 5 + (tight ? 0 : Math.sin(this.t * 10 + i) * 1.5)), 10, 10);
    }
    if (!this.finished && Math.random() < 0.08) FX.add({ x: rand(70, 110), y: 50, vy: -20, vx: rand(-5, 5), life: 0.8, size: 2, color: '#777' });
    // Bolt counter
    for (let i = 0; i < BOLT_COUNT; i++) {
      ctx.drawImage(i < this.done ? Sprites.nut : Sprites.nutLoose, 150 + i * 18, 56, 14, 14);
    }
    Font.draw(ctx, `Boulons serrés : ${this.done}/${BOLT_COUNT}`, 230, 60, { color: '#ffffff' });
    // Gauge
    const gx = 150, gy = 100, gw = 200, gh = 18;
    Gfx.rect(ctx, gx - 2, gy - 2, gw + 4, gh + 4, '#120e1c');
    Gfx.rect(ctx, gx, gy, gw, gh, '#5a2a2a');
    const zx = gx + (this.zone - this.zoneW / 2) * gw;
    Gfx.rect(ctx, zx, gy, this.zoneW * gw, gh, this.flash > 0 ? '#ffffff' : '#3ddc84');
    Gfx.rect(ctx, zx, gy, this.zoneW * gw, 2, '#9effc0');
    const cx = Math.round(gx + this.pos * gw);
    Gfx.rect(ctx, cx - 1, gy - 6, 3, gh + 12, '#ffe14d');
    Font.draw(ctx, '▼', cx - 2, gy - 12, { color: '#ffe14d' });
    if (this.msgT > 0) {
      Font.draw(ctx, this.msg, gx + gw / 2, 130, { align: 'center', color: this.msg.startsWith('RATÉ') ? '#ff3b3b' : '#3ddc84', scale: this.msg.length > 14 ? 1 : 2 });
    }
    Font.draw(ctx, 'Appuie sur ESPACE / A quand le curseur', W / 2, 152, { align: 'center', color: '#c8c0e0' });
    Font.draw(ctx, `est dans la zone VERTE, ${BOLT_COUNT} fois de suite !`, W / 2, 164, { align: 'center', color: '#c8c0e0' });
  }
}

// Beads of the locks game, one per direction
const BEADS = [
  { btn: 'up', glyph: '▲', color: '#ffe14d', dx: 0, dy: -1 },
  { btn: 'down', glyph: '▼', color: '#3ddc84', dx: 0, dy: 1 },
  { btn: 'left', glyph: '◀', color: '#3ab7ff', dx: -1, dy: 0 },
  { btn: 'right', glyph: '▶', color: '#ff5fa2', dx: 1, dy: 0 },
];
const LOCK_LENGTHS = [3, 4, 5]; // beads on each lock

/** Padlock icon (12x14); pops open when its lock is twisted. */
function drawPadlock(ctx, x, y, open) {
  const up = open ? 3 : 0;
  Gfx.rect(ctx, x + 2, y - up, 8, 2, '#c0c8d0');
  Gfx.rect(ctx, x + 2, y - up, 2, 6, '#c0c8d0');
  Gfx.rect(ctx, x + 8, y - up, 2, open ? 3 : 6, '#c0c8d0');
  Gfx.rect(ctx, x, y + 5, 12, 9, '#120e1c');
  Gfx.rect(ctx, x + 1, y + 6, 10, 7, open ? '#3ddc84' : '#d4a017');
  Gfx.rect(ctx, x + 5, y + 8, 2, 3, '#120e1c');
}

/** Cable-locks hanging on both sides of the bot's head. s = sprite scale, done = twisted locks. */
function drawBotLocks(ctx, x, y, s, done, t) {
  [2, 13, 1, 14].forEach((col, i) => {
    const tidy = done > Math.min(i, 2);
    for (let r = 0; r < 7; r++) {
      const wob = tidy ? 0 : Math.round(Math.sin(r * 2.1 + i * 2 + t * 3));
      const color = tidy ? (r % 2 ? '#5a3a24' : '#8a5a34') : r % 2 ? '#3a3442' : '#5a5468';
      Gfx.rect(ctx, x + (col + wob) * s, y + (3 + r) * s, s, s, color);
    }
    if (tidy) Gfx.rect(ctx, x + col * s, y + 9 * s, s, s, BEADS[i].color);
  });
}

/** Memory game: watch the beads, then repeat them to twist each lock. Never blocking: the pattern stays visible after 2 misses. */
class LocksGame {
  constructor() {
    this.t = 0;
    this.done = 0;
    this.armed = true;
    this.lit = -1;
    this.litT = 0;
    this.newLock();
  }
  newLock() {
    this.seq = [];
    while (this.seq.length < LOCK_LENGTHS[this.done]) {
      const b = randInt(0, 3);
      // never three identical beads in a row
      if (this.seq.length > 1 && this.seq.slice(-2).every((v) => v === b)) continue;
      this.seq.push(b);
    }
    this.misses = 0;
    this.show();
  }
  show() {
    this.phase = 'show';
    this.timer = 0.8;
    this.idx = 0;
    this.hits = 0;
  }
  light(b, time) { this.lit = b; this.litT = time; SFX.bead(b); }
  padRect(i) { return { x: 288 + BEADS[i].dx * 38 - 17, y: 98 + BEADS[i].dy * 27 - 12, w: 34, h: 24 }; }

  /** Bead index chosen this frame, or -1. */
  readBead() {
    for (let i = 0; i < 4; i++) {
      const r = this.padRect(i);
      if (Input.tapIn(r.x, r.y, r.w, r.h)) return i;
    }
    // Keyboard: every key press counts. Pad / stick / touch: one direction at a time, then back to neutral.
    const keyboard = Input.device === 'keyboard';
    const on = BEADS.map((b, i) => i).filter((i) => Input.pressed(BEADS[i].btn) || (!keyboard && Input.held(BEADS[i].btn)));
    if (!on.length) this.armed = true;
    if (on.length !== 1 || (!keyboard && !this.armed)) return -1;
    this.armed = false;
    return on[0];
  }

  update(dt) {
    this.t += dt;
    this.litT = Math.max(0, this.litT - dt);
    if (this.litT <= 0) this.lit = -1;
    if (this.phase !== 'input') {
      this.timer -= dt;
      if (this.timer > 0) return;
      if (this.phase === 'end') return UI.close(this, true);
      if (this.phase === 'twisted') return this.newLock();
      if (this.phase === 'miss') return this.show();
      if (this.idx < this.seq.length) {
        const step = 0.55 + Math.min(0.3, this.misses * 0.12);
        this.light(this.seq[this.idx++], step * 0.7);
        this.timer = step;
      } else {
        this.phase = 'input';
        this.armed = false;
      }
      return;
    }
    if (Input.pressed('a')) return this.show();
    const b = this.readBead();
    if (b < 0) return;
    this.light(b, 0.25);
    if (b !== this.seq[this.hits]) {
      this.misses++;
      this.hits = 0;
      this.phase = 'miss';
      this.timer = 1.1;
      SFX.error();
      FX.shake(2, 0.2);
      return;
    }
    this.hits++;
    if (this.hits < this.seq.length) return;
    const x = this.lockX(this.done);
    this.done++;
    this.phase = this.done >= LOCK_LENGTHS.length ? 'end' : 'twisted';
    this.timer = 1.5;
    SFX.ratchet();
    SFX.sparkle();
    FX.burst(x, 136, 24, RAINBOW, { speed: 90 });
  }

  lockX(i) { return 136 + i * 34; }

  drawLock(ctx, i) {
    const x = this.lockX(i);
    const tidy = i < this.done;
    const current = i === this.done;
    for (let r = 0; r < 16; r++) {
      const wob = tidy ? 0 : Math.round(Math.sin(r * 1.3 + i * 2 + this.t * 3) * 4);
      Gfx.rect(ctx, x - 4 + wob, 58 + r * 4, 8, 4, tidy ? '#5a3a24' : '#4a4456');
      Gfx.rect(ctx, x - 4 + wob + (r % 4) * 2, 58 + r * 4, 2, 4, tidy ? '#a87848' : '#6d6a78');
    }
    const n = tidy ? LOCK_LENGTHS[i] : current ? this.hits : 0;
    for (let k = 0; k < n; k++) {
      const color = current ? BEADS[this.seq[k]].color : RAINBOW[(k + i) % 6];
      Gfx.rect(ctx, x - 6, 62 + k * 12, 12, 7, '#120e1c');
      Gfx.rect(ctx, x - 5, 63 + k * 12, 10, 5, color);
    }
    drawPadlock(ctx, x - 6, 130, tidy);
    if (current && Math.floor(this.t * 3) % 2) Font.draw(ctx, '▼', x - 2, 48, { color: '#ffe14d' });
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.88)';
    ctx.fillRect(0, 0, W, H);
    Gfx.panel(ctx, 14, 22, W - 28, 172, { bg: '#2a2236', inner: '#ff5fa2', border: '#5a2048' });
    Font.draw(ctx, 'SALON LOCKS : UNE LOCK TRESSÉE, UN CADENAS OUVERT', W / 2, 32, { align: 'center', color: '#ffe14d' });
    ctx.drawImage(Sprites.botFixed, 38, 60, 64, 80);
    drawBotLocks(ctx, 38, 60, 4, this.done, this.t);
    LOCK_LENGTHS.forEach((n, i) => this.drawLock(ctx, i));
    BEADS.forEach((b, i) => {
      const r = this.padRect(i);
      const on = this.lit === i;
      Gfx.rect(ctx, r.x, r.y, r.w, r.h, on ? '#ffffff' : '#120e1c');
      ctx.globalAlpha = on ? 1 : 0.5;
      Gfx.rect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, b.color);
      ctx.globalAlpha = 1;
      Font.draw(ctx, b.glyph, r.x + 12, r.y + 5, { color: on ? '#120e1c' : '#ffffff', scale: 2 });
    });
    const won = this.phase === 'twisted' || this.phase === 'end';
    const msg = { show: 'REGARDE...', input: 'À TOI !', miss: 'OUPS, UN NOEUD !', twisted: 'CLIC ! CADENAS OUVERT !', end: 'QUEL STYLE !' }[this.phase];
    Font.draw(ctx, msg, W / 2, 152, { align: 'center', scale: 2, color: this.phase === 'miss' ? '#ff3b3b' : won ? '#3ddc84' : '#ffffff' });
    if (this.misses >= 2 && this.phase === 'input') {
      // Help: the pattern stays on screen
      const x0 = W / 2 - this.seq.length * 8;
      this.seq.forEach((b, k) => Font.draw(ctx, BEADS[b].glyph, x0 + k * 16 + 5, 176, { color: k < this.hits ? '#5a5468' : BEADS[b].color }));
    } else {
      Font.draw(ctx, 'Refais la suite avec les FLÈCHES   ESPACE / A : revoir', W / 2, 176, { align: 'center', color: '#c8c0e0' });
    }
  }
}

class Room4 extends TopDownRoom {
  constructor() {
    super('SAS 4 : L\'ATELIER DES LOCKS & BOULONS', [
      '###########EE###########',
      '#ww........,,.......wwB#',
      '#..........,,..........#',
      '#..........,,..........#',
      '#..........,,...ww.....#',
      '#..........,,.........w#',
      '#..........,,.........w#',
      '#..........,,....w.....#',
      '#..........,,..........#',
      '#B.........,,.........B#',
      '###########dd###########',
    ]);
    this.hud = true;
    this.player = new Player(192, 150, true);
    this.player.dir = 'up';
    this.stage = 'start'; // start -> chase -> bolts -> locks -> done
    this.caught = 0;
    this.locksDone = 0;
    this.elevOpen = 0; // 0..1 animation
    this.bot = new Entity({
      x: 192, y: 44, hw: 8, hh: 5, range: 24, promptY: 30,
      render: (ctx, e) => {
        const spr = this.fixed ? Sprites.botFixed : Sprites.botBroken;
        const shake = !this.fixed && Math.floor(e.t * 8) % 7 === 0 ? 1 : 0;
        const x = Math.round(e.x - 8 + shake);
        const y = Math.round(e.y - 20);
        Gfx.shadow(ctx, e.x, e.y, 16, 4);
        ctx.drawImage(spr, x, y);
        drawBotLocks(ctx, x, y, 1, this.locksDone, e.t);
        if (!this.fixed && Math.random() < 0.05) FX.add({ x: e.x + rand(-4, 4), y: e.y + PLAY_Y - 22, vy: -15, life: 0.9, size: 2, color: '#666' });
        if (!this.fixed && Math.random() < 0.03) FX.sparks(e.x + rand(-6, 6), e.y + PLAY_Y - 10, 4);
      },
      bubble: true, bubbleY: 34,
      interact: () => this.talkBot(),
    });
    this.entities.push(this.bot);
    this.exit = { x: 174, y: 0, w: 36, h: 26, active: false, once: true, fn: () => this.leave() };
    this.triggers.push(this.exit);
  }
  get fixed() { return this.stage === 'locks' || this.stage === 'done'; }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.6);
      await UI.say([
        "L'Atelier des Locks & Boulons, la planque des MÉCANOS REBELLES ! À gauche, un salon de coiffure pour LOCKS. À droite, un garage à BOULONS.",
        "Mais le tyran est passé par là : BRICOLO-BOT est en vrac, et 3 CADENAS bloquent l'ascenseur du trône.",
      ]);
    });
  }

  help() {
    if (this.stage === 'start') return 'Va voir BRICOLO-BOT, devant l\'ascenseur';
    if (this.stage === 'chase') return 'Roule sur les BOULONS en fuite pour les attraper !';
    if (this.stage === 'bolts') return 'Rapporte les BOULONS à BRICOLO-BOT';
    if (this.stage === 'locks') return 'Rejoins BRICOLO-BOT au salon de coiffure, à gauche';
    return null;
  }

  decorate(x) {
    Font.draw(x, 'SALON LOCKS', 24, 4, { color: '#ff5fa2' });
    Font.draw(x, 'GARAGE BOULONS', 216, 4, { color: '#3ab7ff' });
    // Salon mirrors
    for (let i = 0; i < 3; i++) {
      Gfx.rect(x, 104 + i * 18, 2, 12, 12, '#d4a017');
      Gfx.rect(x, 105 + i * 18, 3, 10, 10, '#9be7ff');
      Gfx.rect(x, 107 + i * 18, 4, 2, 6, '#e8fbff');
    }
    // Tool rack silhouettes
    for (let i = 0; i < 5; i++) {
      Gfx.rect(x, 308 + i * 11, 3, 2, 10, '#c0c8d0');
      Gfx.rect(x, 307 + i * 11, 2, 4, 3, '#c0c8d0');
    }
    // Salon rug and hairdressing chair
    Gfx.rect(x, 36, 62, 72, 44, '#5a2048');
    Gfx.rect(x, 38, 64, 68, 40, '#8a3068');
    Gfx.rect(x, 60, 68, 24, 24, '#141218');
    Gfx.rect(x, 62, 70, 20, 20, '#e0242c');
    Gfx.rect(x, 62, 70, 20, 2, '#ff7a80');
    Gfx.rect(x, 58, 80, 4, 12, '#c0c8d0');
    Gfx.rect(x, 82, 80, 4, 12, '#c0c8d0');
    // Beads scattered on the rug
    for (let i = 0; i < 6; i++) Gfx.rect(x, 42 + i * 11, 100 - (i % 2) * 3, 2, 2, RAINBOW[i]);
  }

  drawGround(ctx) {
    // Elevator doors on the wall
    const ex = 176, ey = 0;
    Gfx.rect(ctx, ex, ey, 32, 16, '#120e1c');
    const open = Math.round(this.elevOpen * 14);
    if (this.elevOpen > 0) {
      Gfx.rect(ctx, ex + 2, ey + 2, 28, 14, '#ffe9a8');
      Gfx.rect(ctx, ex + 2, ey + 10, 28, 6, '#d8b878');
    }
    Gfx.rect(ctx, ex + 2, ey + 2, 14 - open, 14, '#8a92a8');
    Gfx.rect(ctx, ex + 16 + open, ey + 2, 14 - open, 14, '#8a92a8');
    Gfx.rect(ctx, ex + 2, ey + 2, 14 - open, 1, '#b8c0d0');
    Gfx.rect(ctx, ex + 16 + open, ey + 2, 14 - open, 1, '#b8c0d0');
    Gfx.rect(ctx, ex + 14, ey - 1, 4, 2, this.fixed ? '#3ddc84' : Math.floor(this.t * 2) % 2 ? '#ff3b3b' : '#5a1010');
  }

  drawAbove(ctx) {
    // Padlocks on the elevator, one per lock to twist
    if (this.stage !== 'done') for (let i = 0; i < 3; i++) drawPadlock(ctx, 173 + i * 13, 2, false);
    if (this.stage === 'chase') {
      for (let i = 0; i < BOLT_COUNT; i++) ctx.drawImage(i < this.caught ? Sprites.nut : Sprites.nutLoose, 6 + i * 18, 158, 14, 14);
    }
  }

  /** Bolts jump out of the bot, roll around and dodge Crouton. They slow down with time. */
  releaseBolts() {
    for (let i = 0; i < BOLT_COUNT; i++) {
      const a = Math.PI * (0.14 + i * 0.24);
      this.entities.push(new Entity({
        x: 192, y: 64, solid: false, age: 0, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110,
        render: (ctx, e) => {
          Gfx.shadow(ctx, e.x, e.y, 12, 3);
          const hop = Math.abs(Math.sin(e.t * 9 + i)) * 4;
          ctx.drawImage(Sprites.nut, Math.round(e.x - 7), Math.round(e.y - 13 - hop), 14, 14);
          if (Math.floor(e.t * 5 + i) % 4 === 0) Gfx.rect(ctx, e.x - 4, e.y - 11 - hop, 2, 2, '#fff');
        },
      }));
      const bolt = this.entities[this.entities.length - 1];
      bolt.onUpdate = (dt) => this.rollBolt(bolt, dt);
    }
  }

  rollBolt(b, dt) {
    if (!this.control || UI.active) return;
    b.age += dt;
    const p = this.player;
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 14 && b.age > 0.6) return this.catchBolt(b);
    if (d < 48 && b.age > 0.6) {
      b.vx += (dx / d) * 260 * dt;
      b.vy += (dy / d) * 260 * dt;
    }
    const target = (d < 48 ? 78 : 58) * Math.max(0.3, 1 - b.age / 35);
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const k = lerp(sp, target, Math.min(1, dt * 3)) / sp;
    b.vx *= k;
    b.vy *= k;
    const hits = (x, y) => this.blocked(x - 5, y - 4, x + 5, y, b);
    const nx = b.x + b.vx * dt;
    if (hits(nx, b.y)) b.vx *= -1; else b.x = nx;
    const ny = b.y + b.vy * dt;
    if (hits(b.x, ny)) b.vy *= -1; else b.y = ny;
  }

  catchBolt(b) {
    this.entities = this.entities.filter((e) => e !== b);
    this.caught++;
    SFX.pickup();
    FX.sparks(b.x, b.y + PLAY_Y - 6, 20);
    FX.floatText(`${this.caught}/${BOLT_COUNT}`, b.x, b.y + PLAY_Y - 20, { color: '#ffe14d', scale: 2 });
    if (this.caught < BOLT_COUNT) return;
    this.stage = 'bolts';
    this.bot.bubble = true;
    FX.showBanner('TOUS LES BOULONS !', { rainbow: true, life: 1.6 });
  }

  async talkBot() {
    const sp = { speaker: 'BRICOLO-BOT' };
    if (this.stage === 'done') return UI.say("BIP BOUP ! L'ascenseur est ouvert. Va déboulonner le tyran !", sp);
    if (this.stage === 'chase') return UI.say('Krrr... mes b-b-boulons... ils roulent... attrape-les !', sp);
    this.bot.bubble = false;
    if (this.stage === 'start') {
      await UI.say(['BZZ... krrr... Crou-ton ? Le ty-ran a... des-serré... mes b-b-boul...'], sp);
      SFX.bolt();
      FX.shake(3, 0.4);
      FX.sparks(this.bot.x, this.bot.y + PLAY_Y - 8, 30);
      this.releaseBolts();
      this.stage = 'chase';
      await UI.say(`CLING ! CLANG ! ${BOLT_COUNT} BOULONS s'échappent ! Rattrape-les en patins !`);
      return;
    }
    if (this.stage === 'bolts') return this.tightenBolts(sp);
    return this.twistLocks(sp);
  }

  async tightenBolts(sp) {
    await UI.say('On revisse tout ! Appuie sur ESPACE / A quand le curseur passe dans la zone VERTE. Quatre fois de suite !');
    await UI.open(new BoltGauge());
    this.stage = 'locks';
    FX.flash('#39ff14', 0.3);
    SFX.pickup();
    await Game.wait(0.4);
    await UI.say(["BZZZT ! Boulons : OK ! Mais mes LOCKS... quel désastre ! C'est par elles que je commande les cadenas.", 'Les tiennes sont superbes. Tu me refais les miennes ? Suis-moi au salon !'], sp);
    // The bot rolls to the hairdressing chair
    const { x, y } = this.bot;
    for (let i = 1; i <= 30; i++) {
      this.bot.x = lerp(x, 72, i / 30);
      this.bot.y = lerp(y, 92, i / 30);
      await Game.wait(0.02);
    }
    this.bot.bubble = true;
  }

  async twistLocks(sp) {
    await UI.say(['3 LOCKS à tresser, 3 CADENAS à ouvrir. Une lock, un lock. Bip bip ! Humour bilingue.', 'Regarde bien l\'ordre des PERLES, puis refais-le avec les flèches. Le salon a le droit de souffler !'], sp);
    await UI.open(new LocksGame());
    this.locksDone = LOCK_LENGTHS.length;
    this.stage = 'done';
    FX.confetti(20);
    await UI.say([
      'BIP BOUP ! Je suis MAGNIFIQUE ! Alignement chaotique-bienveillant restauré !',
      "Les MÉCANOS REBELLES captent mes locks comme une antenne. Quand tout semblera perdu, lance l'APPEL DE LA MEUTE !",
      'Prends cette 4e relique et va déboulonner le tyran !',
    ], sp);
    await UI.open(new RelicModal(4));
    this.setTile(11, 0, '.');
    this.setTile(12, 0, '.');
    SFX.door();
    for (let i = 0; i <= 20; i++) { this.elevOpen = i / 20; await Game.wait(0.03); }
    this.exit.active = true;
    FX.showBanner('L\'ascenseur est ouvert ▲', { scale: 1, life: 2, y: 70 });
  }

  async leave() {
    SFX.confirm();
    this.player.visible = false;
    Game.goto('room5');
  }
}
