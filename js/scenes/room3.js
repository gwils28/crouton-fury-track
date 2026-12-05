/* SAS 3 : L'Arène du Roller Derby Post-Apo (timed laps, counter-clockwise). */
class Room3 {
  constructor() {
    this.title = 'SAS 3 : L\'ARÈNE DU ROLLER DERBY';
    this.hud = true;
    this.t = 0;
    this.c = { x: 192, y: 88 }; // track centre (room-local)
    this.outer = { rx: 182, ry: 86 };
    this.inner = { rx: 106, ry: 34 };
    this.fails = 0;
    this.state = 'intro'; // intro | countdown | race | fail | win
    this.player = new Player(0, 0, true);
    this.crowd = this.makeCrowd();
    this.resetRace();
  }

  get timeLimit() {
    return CONFIG.derbyTimeLimit + Math.floor(this.fails / 2) * CONFIG.derbyBonusTime;
  }

  makeCrowd() {
    const rng = seeded(42);
    const out = [];
    for (let i = 0; i < 260 && out.length < 90; i++) {
      const x = 4 + rng() * (W - 8);
      const y = 4 + rng() * (PLAY_H - 10);
      if (this.k(x, y, this.outer) < 1.12) continue;
      out.push({ x, y, col: pick(['#ff5fa2', '#3ab7ff', '#ffe14d', '#3ddc84', '#ff9f1c', '#b685ff', '#ece6da']), ph: rng() * 6 });
    }
    return out;
  }

  /** Normalised ellipse radius of a point. */
  k(x, y, e) {
    return Math.hypot((x - this.c.x) / e.rx, (y - this.c.y) / e.ry);
  }
  angleOf(x, y) {
    return Math.atan2((y - this.c.y) / 58, (x - this.c.x) / 144);
  }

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
    // Oil puddles (slow) and rainbow lightning (boost) on the track
    const onTrack = (a, r) => ({ x: this.c.x + Math.cos(a) * 144 * r, y: this.c.y + Math.sin(a) * 58 * r });
    this.oils = [onTrack(-0.4, 1.05), onTrack(-2.2, 0.95), onTrack(2.6, 1.08), onTrack(0.9, 0.92)].map((o) => ({ ...o, r: 9 }));
    this.bolts = [onTrack(-1.2, 1.0), onTrack(-2.9, 1.0), onTrack(1.9, 1.02)].map((b) => ({ ...b, cd: 0 }));
  }

  enter() {
    Audio8.music.play('derby');
    this.intro();
  }

  async intro() {
    const tok = Game.token;
    await Game.wait(0.6);
    const sp = { speaker: 'PATRIARCAT-MAX' };
    await UI.say([
      `Ha ! Personne n'a jamais bouclé ${CONFIG.derbyLaps} tours de MON track en moins de ${CONFIG.derbyTimeLimit} secondes !`,
      'Dans le sens ANTI-HORAIRE, petite patineuse. Montre-moi ce que tu vaux... si tu l\'oses !',
    ], sp);
    await UI.say('Évite les flaques d\'HUILE (glissantes !) et attrape les ÉCLAIRS ARC-EN-CIEL pour un turbo !');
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
    return 'Sens ANTI-HORAIRE !  Huile = glisse  Éclair arc-en-ciel = turbo';
  }

  // Track collision: keep the skater between the inner and outer ellipses.
  moveEntity(p, dx, dy) {
    p.x += dx;
    p.y += dy;
    const fix = (e, inside) => {
      const k = this.k(p.x, p.y, e);
      if (inside ? k <= 1 : k >= 1) return;
      const ox = p.x - this.c.x;
      const oy = p.y - this.c.y;
      p.x = this.c.x + ox / k;
      p.y = this.c.y + oy / k;
      // remove the normal velocity component (slide along the rail)
      let nx = ox / (e.rx * e.rx);
      let ny = oy / (e.ry * e.ry);
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      const vn = p.vx * nx + p.vy * ny;
      if ((inside && vn > 0) || (!inside && vn < 0)) {
        if (Math.abs(vn) > 70) { SFX.bonk(); FX.shake(1, 0.1); }
        p.vx -= vn * nx * 1.3;
        p.vy -= vn * ny * 1.3;
      }
    };
    fix({ rx: this.outer.rx - 6, ry: this.outer.ry - 6 }, true);
    fix({ rx: this.inner.rx + 5, ry: this.inner.ry + 5 }, false);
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
      FX.showBanner(`TOUR ${this.lap + 1}/${CONFIG.derbyLaps} !`, { scale: 2, rainbow: true, life: 1.2 });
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
    const quips = ['MAX : Trop lent ! Ma grand-mère patine plus vite !', 'MAX : Ha ! Le chrono, c\'est MOI qui le tiens !', 'MAX : Encore raté ! Le track est à MOI !'];
    FX.showBanner('TEMPS ÉCOULÉ !', { scale: 2, color: '#ff3b3b', life: 2.5, sub: pick(quips) });
    if (this.fails % 2 === 0) {
      await Game.wait(2.6);
      FX.showBanner(`+${CONFIG.derbyBonusTime} SECONDES !`, { scale: 2, color: '#3ddc84', life: 2.5, sub: 'Patriarcat-Max s\'est endormi sur son chrono...' });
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
    const sp = { speaker: 'PATRIARCAT-MAX' };
    await UI.say(['Impossible ! Sa glisse est trop fluide !', '...Mes certitudes viennent de déraper. Prends ta relique et file !'], sp);
    await UI.open(new RelicModal(3));
    Game.goto('room4');
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(0, PLAY_Y);
    const { x: cx, y: cy } = this.c;
    // Arena floor and crowd
    Gfx.rect(ctx, 0, 0, W, PLAY_H, '#231a2e');
    for (let y = 0; y < PLAY_H; y += 8) Gfx.rect(ctx, 0, y, W, 1, '#2a2036');
    const cheer = this.state === 'race' && this.player.boost > 0 ? 3 : 1;
    this.crowd.forEach((s) => {
      const b = Math.round(Math.abs(Math.sin(this.t * 4 * cheer + s.ph)) * 2);
      Gfx.rect(ctx, s.x, s.y - b, 3, 4, s.col);
      Gfx.rect(ctx, s.x + 0.5, s.y - 3 - b, 2, 2, '#d39a6a');
      if (cheer > 1 && Math.sin(this.t * 8 + s.ph) > 0.6) Gfx.rect(ctx, s.x - 1, s.y - 5 - b, 1, 2, '#d39a6a');
    });
    // Track surface
    const ell = (e, fill, stroke, lw = 1) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, e.rx, e.ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };
    ell({ rx: this.outer.rx + 3, ry: this.outer.ry + 3 }, '#ffe14d');
    ell(this.outer, '#5a5560');
    ell({ rx: this.outer.rx - 2, ry: this.outer.ry - 2 }, '#6d6874');
    ell({ rx: (this.outer.rx + this.inner.rx) / 2, ry: (this.outer.ry + this.inner.ry) / 2 }, null, 'rgba(255,255,255,0.12)');
    ell({ rx: this.inner.rx + 2, ry: this.inner.ry + 2 }, '#ff3b3b');
    ell(this.inner, '#2a1d3a');
    // Infield decor: rainbow arc logo
    RAINBOW.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 22, 60 - i * 3, 30 - i * 3, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    });
    // Start / finish line (jammer line) at the bottom straight
    for (let i = 0; i < 26; i++) {
      const yy = cy + this.inner.ry + 4 + i * 2;
      if (yy > cy + this.outer.ry - 2) break;
      Gfx.rect(ctx, 160, yy, 2, 2, i % 2 ? '#fff' : '#111');
      Gfx.rect(ctx, 162, yy, 2, 2, i % 2 ? '#111' : '#fff');
    }
    // Direction arrows
    [[cx + 144, cy, '▲'], [cx - 144, cy, '▼'], [cx, cy - 60, '◀'], [cx + 40, cy + 60, '▶']].forEach(([ax, ay, g]) => {
      Font.draw(ctx, g, ax, ay - 3, { align: 'center', color: 'rgba(255,255,255,0.35)' });
    });
    // Oil and bolts
    this.oils.forEach((o) => {
      ctx.fillStyle = '#0e0c12';
      ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, o.r * 0.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2a6a';
      ctx.beginPath(); ctx.ellipse(o.x - 2, o.y - 1, o.r * 0.4, o.r * 0.2, 0, 0, 7); ctx.fill();
      Gfx.rect(ctx, o.x + 2, o.y - 2, 2, 1, '#8a7ae0');
    });
    this.bolts.forEach((b) => {
      if (b.cd > 0) return;
      const bob = Math.round(Math.sin(this.t * 5 + b.x) * 2);
      Gfx.shadow(ctx, b.x, b.y + 4, 8, 3);
      ctx.drawImage(Sprites.lightning, b.x - 4, b.y - 10 + bob);
    });
    // Lieutenant in the infield + race HUD
    ctx.drawImage(Sprites.lieutenant, cx - 8, cy - 22 + (Math.floor(this.t * 2) % 2));
    Font.draw(ctx, 'PATRIARCAT-MAX', cx, cy - 32, { align: 'center', color: '#ff9f1c', shadow: '#000' });
    const left = Math.max(0, this.timeLimit - this.elapsed);
    const lapTxt = `TOUR ${Math.min(this.lap + 1, CONFIG.derbyLaps)}/${CONFIG.derbyLaps}`;
    Font.draw(ctx, lapTxt, cx - 60, cy + 2, { align: 'center', scale: 1, color: '#ffffff', shadow: '#000' });
    Font.draw(ctx, left.toFixed(1) + ' s', cx + 60, cy + 2, { align: 'center', scale: 1, color: left < 5 ? '#ff3b3b' : '#ffe14d', shadow: '#000' });
    // Player
    this.player.draw(ctx);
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
