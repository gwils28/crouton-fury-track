/* SAS 3 : L'Arène du Roller Derby Post-Apo (timed laps, counter-clockwise, falling tyres, War Boy blockers). */

/** Black oil puddle (slows the skater down). */
function drawOil(ctx, x, y, r) {
  ctx.fillStyle = '#0e0c12';
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a6a';
  ctx.beginPath(); ctx.ellipse(x - 2, y - 1, r * 0.4, r * 0.2, 0, 0, 7); ctx.fill();
  Gfx.rect(ctx, x + 2, y - 2, 2, 1, '#8a7ae0');
}

/** Stack of two giant tyres, (x, y) = centre of the base. */
function drawTyre(ctx, x, y) {
  const ring = (cy) => {
    ctx.fillStyle = '#0c0a10';
    ctx.beginPath(); ctx.ellipse(x, cy + 2, 12, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a2630';
    ctx.beginPath(); ctx.ellipse(x, cy, 12, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#45404e';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      Gfx.rect(ctx, x + Math.cos(a) * 10 - 1, cy + Math.sin(a) * 5.5, 2, 1, '#45404e');
    }
    ctx.fillStyle = '#120e16';
    ctx.beginPath(); ctx.ellipse(x, cy, 5, 3, 0, 0, 7); ctx.fill();
  };
  ring(y - 2);
  ring(y - 8);
  Gfx.rect(ctx, x - 7, y - 12, 4, 1, '#6a6474');
}

/** Mascu-Muscul's gym in the infield, (cx, cy) = track centre. */
function drawGym(ctx, cx, cy) {
  const r = (x, y, w, h, c) => Gfx.rect(ctx, cx + x, cy + y, w, h, c);
  // Rubber tiles, clipped to the infield
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, TRACK.inner.rx, TRACK.inner.ry, 0, 0, Math.PI * 2);
  ctx.clip();
  r(-106, -34, 212, 68, '#2b2a33');
  for (let x = -96; x < 106; x += 16) r(x, -34, 1, 68, '#383742');
  for (let y = -24; y < 34; y += 12) r(-106, y, 212, 1, '#383742');
  ctx.restore();
  // Lifting platform
  r(-72, 14, 56, 13, '#120e1c');
  r(-71, 15, 54, 11, '#8a5a34');
  for (let x = -62; x < -18; x += 9) r(x, 15, 1, 11, '#6b4428');
  const dumbbell = (x, y, c) => {
    r(x, y, 3, 6, c);
    r(x + 3, y + 2, 4, 2, '#c0c8d0');
    r(x + 7, y, 3, 6, c);
  };
  // Dumbbell rack
  r(-8, -26, 2, 25, '#6d7284');
  r(38, -26, 2, 25, '#6d7284');
  [-17, -5].forEach((y, k) => {
    r(-8, y, 48, 2, '#8d93a8');
    [0, 1, 2].forEach((i) => dumbbell(-4 + i * 14, y - 6, ['#e0242c', '#3ab7ff', '#ffd23f'][(i + k) % 3]));
  });
  // Bench press: uprights, loaded bar, red bench
  r(50, -10, 2, 22, '#8d93a8');
  r(72, -10, 2, 22, '#8d93a8');
  r(43, -11, 38, 2, '#c0c8d0');
  [43, 77].forEach((x) => r(x, -16, 4, 12, '#0c0a10'));
  [47, 75].forEach((x) => r(x, -14, 2, 8, '#b02020'));
  r(56, -4, 12, 16, '#120e1c');
  r(57, -3, 10, 14, '#b02020');
  r(57, -3, 10, 2, '#e05050');
  // Kettlebells
  const kettlebell = (x, y, c) => {
    r(x + 1, y, 6, 1, '#c0c8d0');
    r(x + 1, y, 1, 4, '#c0c8d0');
    r(x + 6, y, 1, 4, '#c0c8d0');
    r(x, y + 4, 8, 6, c);
    r(x + 1, y + 3, 6, 8, c);
    r(x + 2, y + 5, 2, 2, '#ffffff');
  };
  kettlebell(-94, -5, '#e0242c');
  kettlebell(-83, 0, '#3ab7ff');
  kettlebell(89, -4, '#9b5cff');
  // Tub of protein
  r(-86, -17, 10, 12, '#120e1c');
  r(-85, -16, 8, 10, '#ece6da');
  r(-85, -17, 8, 2, '#e0242c');
  r(-84, -12, 6, 3, '#ff9f1c');
}

// Mascu-Muscul's macho lines during the race (at most 3 lines of 15 characters in his bubble)
const MACHO_LINES = [
  "T'as demandé à ton mari ?",
  'Le cardio ? Bon pour les proies !',
  'Mon biceps a son propre biceps !',
  '98... 99... euh... 12 !',
  'Fléchir ? Pas dans mon ADN !',
  'Ma sueur ? Des larmes de muscle !',
];
const MACHO_EVERY = 4; // seconds between two lines
const MACHO_SHOWN = 3; // seconds each line stays up

class Room3 {
  constructor() {
    this.title = 'SAS 3 : L\'ARÈNE DU ROLLER DERBY';
    this.hud = true;
    this.t = 0;
    this.c = TRACK.c; // track centre (room-local)
    this.fails = 0;
    this.state = 'intro'; // intro | countdown | race | fail | win
    this.player = new Player(0, 0, true);
    this.crowd = TRACK.makeCrowd();
    this.resetRace();
  }

  get timeLimit() {
    return CONFIG.derbyTimeLimit + Math.floor(this.fails / 2) * CONFIG.derbyBonusTime;
  }

  angleOf(x, y) { return TRACK.angleOf(x, y); }

  resetRace() {
    const p = this.player;
    p.x = 150;
    p.y = this.c.y + 60;
    p.vx = p.vy = 0;
    p.dir = 'right';
    p.boost = p.slow = 0;
    this.elapsed = 0;
    this.lastA = this.angleOf(p.x, p.y);
    this.accum = 0;
    this.maxAccum = 0;
    this.lap = 0;
    this.wrongT = 0;
    this.beepSec = -1;
    this.macho = [...MACHO_LINES].sort(() => Math.random() - 0.5);
    // Oil puddles (slow) and rainbow lightning (boost) on the track
    const onTrack = (a, r) => ({ x: this.c.x + Math.cos(a) * 144 * r, y: this.c.y + Math.sin(a) * 58 * r });
    this.oils = [onTrack(-0.4, 1.05), onTrack(-2.2, 0.95), onTrack(2.6, 1.08), onTrack(0.9, 0.92), onTrack(-1.6, 1.12), onTrack(1.6, 0.9)].map((o) => ({ ...o, r: 9 }));
    this.blockers = [];
    this.tyres = [];
    this.tyreT = 3;
    this.bolts = [onTrack(-1.2, 1.0), onTrack(-2.9, 1.0), onTrack(1.9, 1.02)].map((b) => ({ ...b, cd: 0 }));
  }

  enter() {
    Audio8.music.play('derby');
    this.intro();
  }

  async intro() {
    const tok = Game.token;
    await Game.wait(0.6);
    const sp = { speaker: 'MASCU-MUSCUL' };
    await UI.say([
      `Bienvenue dans MA salle ! ${CONFIG.derbyLaps} tours de piste en ${CONFIG.derbyTimeLimit} secondes, sens ANTI-HORAIRE. Personne n'a jamais réussi.`,
      "Les ÉCLAIRS te boostent, l'HUILE te freine. Et gare aux PNEUS et à mes WAR BOYS ! Allez, montre tes cuisses !",
    ], sp);
    if (tok !== Game.token) return;
    this.countdown();
  }

  async countdown() {
    const tok = Game.token;
    this.resetRace();
    this.state = 'countdown';
    for (const n of ['3', '2', '1']) {
      FX.showBanner(n, { scale: 4, life: 0.8, color: '#ffe14d' });
      SFX.beep(false);
      await Game.wait(0.8);
      if (tok !== Game.token) return;
    }
    FX.showBanner('GO !', { scale: 4, life: 0.8, rainbow: true });
    SFX.beep(true);
    SFX.crowd();
    this.state = 'race';
  }

  help() {
    if (this.state === 'fail') return 'ESPACE / A : recommencer la course';
    return 'ANTI-HORAIRE ! Prends les éclairs, évite tout le reste';
  }

  // Track collision: keep the skater between the inner and outer ellipses.
  moveEntity(p, dx, dy) {
    p.x += dx;
    p.y += dy;
    TRACK.confine(p);
    // Landed tyres are solid obstacles
    for (const t of this.tyres) {
      if (t.state !== 'ground') continue;
      const dx = p.x - t.x;
      const dy = (p.y - t.y) * 1.6;
      const d = Math.hypot(dx, dy) || 0.01;
      const R = 14;
      if (d >= R) continue;
      const nx = dx / d;
      const ny = dy / d;
      p.x = t.x + nx * R;
      p.y = t.y + (ny * R) / 1.6;
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        if (vn < -60) { SFX.bonk(); FX.shake(1, 0.1); }
        p.vx -= vn * nx * 1.4;
        p.vy -= vn * ny * 1.4;
      }
    }
  }

  /** Drop a tyre on the track a bit ahead of the skater. */
  spawnTyre() {
    const p = this.player;
    const a = this.angleOf(p.x, p.y) - rand(0.9, 1.7);
    const r = rand(0.88, 1.12);
    this.tyres.push({ x: this.c.x + Math.cos(a) * 144 * r, y: this.c.y + Math.sin(a) * 58 * r, state: 'fall', t: 0 });
    SFX.tyreFall();
  }

  /** A War Boy enters the track ahead of Crouton. */
  addBlocker() {
    const p = this.player;
    this.blockers.push({ prog: -this.angleOf(p.x, p.y) + 2.2, lane: 1.2, x: 0, y: 0, stun: 0, dir: 'right' });
    SFX.whistle(2);
  }

  /** Blockers skate slowly ahead of Crouton and shift lanes to stay in her way. */
  updateBlockers(dt) {
    const p = this.player;
    const pProg = -this.angleOf(p.x, p.y);
    const pLane = clamp(TRACK.laneOf(p.x, p.y), 0.8, 1.2);
    const ease = Math.max(0.5, 1 - this.fails * 0.1); // indulgence after failed attempts
    this.blockers.forEach((b, i) => {
      b.stun = Math.max(0, b.stun - dt);
      const gap = Math.atan2(Math.sin(b.prog - pProg), Math.cos(b.prog - pProg)); // > 0: ahead of Crouton
      if (b.stun <= 0) {
        b.prog += (gap > 0 && gap < 1.2 ? 0.5 : 0.15) * dt;
        // The second blocker aims slightly beside her so that they form a wall
        const aim = clamp(pLane + (i ? 0.12 : 0), 0.8, 1.2);
        if (gap > 0) b.lane += clamp(aim - b.lane, -0.3 * ease * dt, 0.3 * ease * dt);
      }
      const pos = TRACK.posAt(b.prog, b.lane);
      const dx = pos.x - b.x;
      const dy = pos.y - b.y;
      if (b.x && Math.hypot(dx, dy) > 0.05) b.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      b.x = pos.x;
      b.y = pos.y;
      if (b.stun > 0) return;
      const d = Math.hypot(p.x - b.x, (p.y - b.y) * 1.4);
      if (d >= 13) return;
      // Contact: Crouton bounces off, the blocker is dazed and lets her through
      const nx = (p.x - b.x) / (d || 1);
      const ny = (p.y - b.y) / (d || 1);
      p.vx = nx * 90;
      p.vy = ny * 70;
      p.slow = 0.5;
      p.boost = 0;
      b.stun = 1.8;
      SFX.hit();
      FX.shake(3, 0.25);
      FX.burst((p.x + b.x) / 2, b.y + PLAY_Y - 10, 12, ['#fff', '#ffe14d', '#ff3b3b'], { speed: 80 });
      FX.floatText('BLOQUÉE !', p.x, p.y + PLAY_Y - 26, { color: '#ff3b3b' });
    });
  }

  drawBlocker(ctx, b) {
    Gfx.shadow(ctx, b.x, b.y, 11, 4);
    const wob = b.stun > 0 ? Math.round(Math.sin(this.t * 20)) : 0;
    ctx.drawImage(Sprites.derby.warboy[b.dir][b.stun > 0 ? 0 : Math.floor(this.t * 5) % 4], Math.round(b.x - 8 + wob), Math.round(b.y - 20));
    if (b.stun > 0) Font.draw(ctx, '★', b.x - 2 + Math.cos(this.t * 8) * 7, b.y - 28, { color: '#ffe14d' });
  }

  /** Mascu-Muscul pressing his barbell, twice the size of the skaters; (x, y) = between his feet. */
  drawLifter(ctx, x, y) {
    // One repetition: slow push, shaky hold at the top, quick drop
    const c = (this.t % 2) / 2;
    const k = c < 0.45 ? c / 0.45 : c < 0.75 ? 1 : c < 0.9 ? 1 - (c - 0.75) / 0.15 : 0;
    const shake = k === 1 ? Math.round(Math.sin(this.t * 40)) : 0;
    const top = y - 40;
    const bar = Math.round(lerp(top + 20, top - 6, k)) + shake;
    Gfx.shadow(ctx, x, y, 34, 6);
    ctx.drawImage(Sprites.lieutenant, x - 16, top, 32, 40);
    [-16, 12].forEach((ax) => Gfx.rect(ctx, x + ax, Math.min(bar, top + 18), 4, Math.abs(top + 18 - bar) + 4, '#e0a07a'));
    Gfx.rect(ctx, x - 24, bar, 48, 2, '#c0c8d0');
    [-24, 20].forEach((px) => Gfx.rect(ctx, x + px, bar - 5, 4, 12, '#120e1c'));
    [-20, 18].forEach((px) => Gfx.rect(ctx, x + px, bar - 3, 2, 8, '#b02020'));
    // Drops of sweat
    if (k === 1) [-12, 11].forEach((dx, i) => Gfx.rect(ctx, x + dx, top + 4 + ((this.t * 24 + i * 5) % 12), 1, 2, '#8fe0ff'));
  }

  /** His speech bubble: drawn in the infield, under the skaters, and it never pauses the race. */
  drawMacho(ctx, x, y) {
    Gfx.rect(ctx, x, y + 19, 76, 11, '#120e1c');
    Font.draw(ctx, 'MASCU-MUSCUL', x + 38, y + 21, { align: 'center', color: '#ff9f1c', shadow: '#000' });
    const since = this.elapsed - 1;
    if (this.state !== 'race' || since < 0 || since % MACHO_EVERY > MACHO_SHOWN) return;
    const lines = Font.wrap(this.macho[Math.floor(since / MACHO_EVERY) % this.macho.length], 15);
    const h = lines.length * 10 + 5;
    const top = y - Math.round(h / 2);
    Gfx.rect(ctx, x, top, 99, h, '#120e1c');
    Gfx.rect(ctx, x + 1, top + 1, 97, h - 2, '#fbf7ef');
    Gfx.rect(ctx, x - 3, y - 2, 4, 3, '#fbf7ef'); // tail
    lines.forEach((l, i) => Font.draw(ctx, l, x + 5, top + 4 + i * 10, { color: '#1d1830' }));
  }

  updateTyres(dt) {
    const p = this.player;
    if (CONFIG.derbyTyres) {
      this.tyreT -= dt;
      const live = this.tyres.filter((t) => t.state !== 'gone').length;
      if (this.tyreT <= 0 && live < 2 + this.lap) {
        this.spawnTyre();
        this.tyreT = rand(1.6, 2.6) - this.lap * 0.3;
      }
    }
    this.tyres.forEach((t) => {
      t.t += dt;
      if (t.state === 'fall' && t.t >= 1.1) {
        t.state = 'ground';
        t.t = 0;
        t.life = rand(4.5, 6);
        SFX.thud();
        FX.shake(2, 0.2);
        FX.burst(t.x, t.y + PLAY_Y, 14, ['#8a7a6a', '#5a5048', '#b0a090'], { speed: 60 });
        // Landing on the skater: knocked aside and slowed, never stuck
        const dx = p.x - t.x;
        const dy = (p.y - t.y) * 1.6;
        const d = Math.hypot(dx, dy);
        if (d < 16) {
          const nx = d > 0.5 ? dx / d : 0;
          const ny = d > 0.5 ? dy / d : 1;
          p.vx = nx * 160;
          p.vy = ny * 100;
          p.slow = 0.8;
          p.boost = 0;
          SFX.bonk();
          FX.shake(4, 0.3);
          FX.floatText('BOUM !', p.x, p.y + PLAY_Y - 26, { color: '#ff3b3b' });
        }
      } else if (t.state === 'ground' && t.t >= t.life) {
        t.state = 'gone';
        FX.burst(t.x, t.y + PLAY_Y - 6, 10, ['#2a2630', '#45404e'], { speed: 50 });
      }
    });
    this.tyres = this.tyres.filter((t) => t.state !== 'gone');
  }

  update(dt, blocked) {
    this.t += dt;
    const p = this.player;
    const racing = this.state === 'race' && !blocked;
    p.update(dt, this, racing);
    this.bolts.forEach((b) => (b.cd = Math.max(0, b.cd - dt)));
    if (this.state === 'fail' && !blocked) {
      if (Input.pressed('a') || Input.anyTap()) { SFX.confirm(); this.countdown(); }
      return;
    }
    if (!racing) return;

    this.elapsed += dt;
    this.updateTyres(dt);
    this.updateBlockers(dt);
    // Hazards
    this.oils.forEach((o) => {
      const inside = Math.hypot(p.x - o.x, (p.y - o.y) * 1.6) < o.r;
      if (inside && !o.in) {
        p.slow = 1;
        p.vx *= 0.5; p.vy *= 0.5;
        SFX.splash();
        FX.burst(p.x, p.y + PLAY_Y, 12, ['#111', '#333', '#6a5acd'], { speed: 50 });
        FX.floatText('GLISS !', p.x, p.y + PLAY_Y - 26, { color: '#c8c0e0' });
      }
      o.in = inside;
    });
    this.bolts.forEach((b) => {
      if (b.cd > 0) return;
      if (Math.hypot(p.x - b.x, p.y - 6 - b.y) < 11) {
        b.cd = 3;
        p.boost = 1.6;
        p.slow = 0;
        SFX.boost();
        FX.burst(b.x, b.y + PLAY_Y, 24, RAINBOW, { speed: 110 });
        FX.floatText('TURBO !', p.x, p.y + PLAY_Y - 26, { rainbow: true });
      }
    });
    // Lap counting with the unwrapped angle (counter-clockwise on screen = angle decreasing)
    const a = this.angleOf(p.x, p.y);
    let da = a - this.lastA;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    this.lastA = a;
    this.accum -= da;
    this.maxAccum = Math.max(this.maxAccum, this.accum);
    if (this.accum < this.maxAccum - 1.0 && this.wrongT <= 0) {
      FX.showBanner('MAUVAIS SENS !', { scale: 2, color: '#ff3b3b', life: 1, sub: 'Anti-horaire : vers le haut à droite !' });
      SFX.error();
      this.wrongT = 2.5;
      this.maxAccum = this.accum;
    }
    this.wrongT -= dt;
    const lap = Math.floor(this.accum / (Math.PI * 2));
    if (lap > this.lap) {
      this.lap = lap;
      if (this.lap >= CONFIG.derbyLaps) return this.win();
      SFX.relic();
      const enters = CONFIG.derbyBlockers && (this.lap === 1 || this.lap === CONFIG.derbyLaps - 1);
      if (enters) this.addBlocker();
      FX.showBanner(`TOUR ${this.lap + 1}/${CONFIG.derbyLaps} !`, {
        scale: 2, rainbow: true, life: 1.2, y: 88,
        sub: enters ? (this.blockers.length > 1 ? 'Un DEUXIÈME War Boy entre en piste !' : 'Un War Boy entre en piste !') : null,
      });
      SFX.crowd();
    }
    // Timer
    const left = this.timeLimit - this.elapsed;
    const sec = Math.ceil(left);
    if (left <= 5 && sec !== this.beepSec && sec > 0) { this.beepSec = sec; SFX.beep(false); }
    if (left <= 0) this.fail();
  }

  async fail() {
    this.state = 'fail';
    this.fails++;
    SFX.error();
    FX.shake(3, 0.3);
    const quips = ['MASCU-MUSCUL : Trop lent ! Ma grand-mère patine plus vite !', 'MASCU-MUSCUL : Ha ! Le chrono, c\'est MOI qui le tiens !', 'MASCU-MUSCUL : Encore raté ! Le track est à MOI !'];
    FX.showBanner('TEMPS ÉCOULÉ !', { scale: 2, color: '#ff3b3b', life: 2.5, sub: pick(quips) });
    if (this.fails % 2 === 0) {
      await Game.wait(2.6);
      FX.showBanner(`+${CONFIG.derbyBonusTime} SECONDES !`, { scale: 2, color: '#3ddc84', life: 2.5, sub: 'Mascu-Muscul s\'est endormi sur son chrono...' });
    }
  }

  async win() {
    this.state = 'win';
    SFX.fanfare();
    SFX.crowd();
    FX.flash('#fff', 0.3);
    for (let i = 0; i < 6; i++) FX.confetti(8);
    FX.showBanner('LIGNE D\'ARRIVÉE !', { scale: 2, rainbow: true, life: 2, sub: `Temps : ${this.elapsed.toFixed(1)} s` });
    await Game.wait(2.2);
    const sp = { speaker: 'MASCU-MUSCUL' };
    await UI.say([
      'Impossible ! Sa glisse est trop fluide !',
      '...Je me sens tout déconstruit !',
      'Tiens, mes clés Allen. Moi, j\'ai tout à remonter...',
    ], sp);
    await UI.open(new RelicModal(3));
    Game.goto('room4');
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(0, PLAY_Y);
    const { x: cx, y: cy } = this.c;
    const cheer = this.state === 'race' && this.player.boost > 0 ? 3 : 1;
    TRACK.draw(ctx, this.t, this.crowd, cheer, drawGym);
    // Oil and bolts
    this.oils.forEach((o) => drawOil(ctx, o.x, o.y, o.r));
    // Falling tyre warnings: a growing shadow and a blinking marker
    this.tyres.forEach((t) => {
      if (t.state !== 'fall') return;
      const k = t.t / 1.1;
      ctx.fillStyle = `rgba(0,0,0,${0.25 + k * 0.35})`;
      ctx.beginPath(); ctx.ellipse(t.x, t.y, 4 + k * 9, 2 + k * 5, 0, 0, 7); ctx.fill();
      if (Math.floor(this.t * 8) % 2) {
        ctx.strokeStyle = '#ff3b3b';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(t.x, t.y, 14, 8, 0, 0, 7); ctx.stroke();
      }
    });
    this.bolts.forEach((b) => {
      if (b.cd > 0) return;
      const bob = Math.round(Math.sin(this.t * 5 + b.x) * 2);
      Gfx.shadow(ctx, b.x, b.y + 4, 8, 3);
      ctx.drawImage(Sprites.lightning, b.x - 4, b.y - 10 + bob);
    });
    // Mascu-Muscul working out in the infield
    this.drawLifter(ctx, cx - 44, cy + 25);
    this.drawMacho(ctx, cx - 14, cy - 2);
    const left = Math.max(0, this.timeLimit - this.elapsed);
    const lapTxt = `TOUR ${Math.min(this.lap + 1, CONFIG.derbyLaps)}/${CONFIG.derbyLaps}`;
    // Tyres on the ground, blockers and the player, sorted by depth
    const ground = this.tyres.filter((t) => t.state === 'ground');
    const blinkOut = (t) => t.life - t.t < 1 && Math.floor(this.t * 10) % 2;
    const things = ground.map((t) => ({ y: t.y, draw: () => blinkOut(t) || drawTyre(ctx, t.x, t.y) }));
    this.blockers.forEach((b) => b.x && things.push({ y: b.y, draw: () => this.drawBlocker(ctx, b) }));
    things.push({ y: this.player.y, draw: () => this.player.draw(ctx) });
    things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
    // Tyres still falling from the sky
    this.tyres.forEach((t) => {
      if (t.state !== 'fall') return;
      const k = t.t / 1.1;
      drawTyre(ctx, t.x, t.y - (1 - k) * (1 - k) * 170);
    });
    ctx.restore();
    // Big chrono at the top of the play area
    const chrono = `${lapTxt}   ${left.toFixed(1)} s`;
    Gfx.rect(ctx, W / 2 - 70, PLAY_Y, 140, 16, 'rgba(18,14,28,0.85)');
    Font.draw(ctx, chrono, W / 2, PLAY_Y + 4, { align: 'center', color: left < 5 ? '#ff3b3b' : '#ffffff' });
    if (this.state === 'fail') {
      Gfx.rect(ctx, 60, 150, W - 120, 30, 'rgba(18,14,28,0.9)');
      if (Math.floor(this.t * 2) % 2 === 0) {
        Font.draw(ctx, 'Appuie sur ESPACE / A pour recommencer', W / 2, 161, { align: 'center', color: '#ffe14d' });
      }
    }
  }
}
