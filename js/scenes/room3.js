/* SAS 3 : L'Arène du Roller Derby Post-Apo (timed laps, counter-clockwise, falling tyres). */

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

/** Pre-race card: what the puddles, bolts and tyres do, with their pictures. */
class DerbyLegend {
  constructor() { this.t = 0; this.pausesGame = true; }
  update(dt) {
    this.t += dt;
    if (this.t > 0.6 && confirmPressed()) { SFX.confirm(); UI.close(this); }
  }
  draw(ctx) {
    const t = this.t;
    ctx.fillStyle = 'rgba(10,6,20,0.85)';
    ctx.fillRect(0, 0, W, H);
    Gfx.panel(ctx, 30, 22, W - 60, 168, { bg: '#2a2236', inner: '#ff9f1c', border: '#5a3a10' });
    Font.draw(ctx, 'RÈGLES DU TRACK', W / 2, 32, { align: 'center', scale: 2, color: '#ffe14d', shadow: '#000' });
    const row = (y, icon, title, col, line) => {
      icon(70, y + 8);
      Font.draw(ctx, title, 100, y, { color: col, shadow: '#000' });
      Font.draw(ctx, line, 100, y + 11, { color: '#e8e0f8' });
    };
    row(60, (x, y) => drawOil(ctx, x, y, 11), "FLAQUE NOIRE = HUILE", '#c8c0e0', 'Tu glisses et tu RALENTIS. Contourne-la !');
    row(94, (x, y) => ctx.drawImage(Sprites.lightning, x - 8, y - 14 + Math.round(Math.sin(t * 5) * 2), 16, 24), 'ÉCLAIR ARC-EN-CIEL = TURBO', '#ffe14d', 'Fonce dessus : vitesse x1,6 !');
    row(128, (x, y) => {
      const blink = Math.floor(t * 4) % 2;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.ellipse(x - 14, y + 4, 9, 5, 0, 0, 7); ctx.fill();
      if (blink) Font.draw(ctx, '!', x - 15, y - 4, { color: '#ff3b3b' });
      drawTyre(ctx, x + 10, y + 6);
    }, 'OMBRE = PNEU GÉANT QUI TOMBE', '#ff3b3b', "Écarte-toi ! Puis contourne le pneu.");
    if (t > 0.6 && Math.floor(t * 2.5) % 2 === 0) {
      Font.draw(ctx, '(ESPACE / A : en piste !)', W / 2, 170, { align: 'center', color: '#9be7ff' });
    }
  }
}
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
    this.oils = [onTrack(-0.4, 1.05), onTrack(-2.2, 0.95), onTrack(2.6, 1.08), onTrack(0.9, 0.92), onTrack(-1.6, 1.12), onTrack(1.6, 0.9)].map((o) => ({ ...o, r: 9 }));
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
    const sp = { speaker: 'PATRIARCAT-MAX' };
    await UI.say([
      `Ha ! Personne n'a jamais bouclé ${CONFIG.derbyLaps} tours de MON track en moins de ${CONFIG.derbyTimeLimit} secondes !`,
      'Dans le sens ANTI-HORAIRE, petite patineuse. Montre-moi ce que tu vaux... si tu l\'oses !',
      "Les FLAQUES NOIRES sur la piste ? C'est de l'HUILE de vidange. Tu vas glisser et ramer, hé hé !",
      "Les ÉCLAIRS ARC-EN-CIEL ? Ces maudits rebelles les ont semés partout. Fonce dessus et tu as un TURBO. Grr... je n'aurais jamais dû te le dire !",
      "Et mes War Boys vont te jeter des PNEUS GÉANTS depuis les tribunes ! Quand une OMBRE apparaît, c'est qu'un pneu arrive...",
    ], sp);
    if (tok !== Game.token) return;
    await UI.open(new DerbyLegend());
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
    return 'ANTI-HORAIRE !  Huile = lent  Éclair = turbo  Ombre = pneu';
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
      ctx.ellipse(cx, cy + 22, 40 - i * 3, 22 - i * 3, 0, Math.PI, Math.PI * 2);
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
    // Lieutenant in the infield + race HUD
    ctx.drawImage(Sprites.lieutenant, cx - 8, cy - 22 + (Math.floor(this.t * 2) % 2));
    Font.draw(ctx, 'PATRIARCAT-MAX', cx, cy - 32, { align: 'center', color: '#ff9f1c', shadow: '#000' });
    const left = Math.max(0, this.timeLimit - this.elapsed);
    const lapTxt = `TOUR ${Math.min(this.lap + 1, CONFIG.derbyLaps)}/${CONFIG.derbyLaps}`;
    // Infield legend: what the puddles and the bolts do
    drawOil(ctx, cx - 66, cy - 2, 8);
    Font.draw(ctx, 'HUILE', cx - 66, cy + 5, { align: 'center', color: '#c8c0e0', shadow: '#000' });
    Font.draw(ctx, '= LENT', cx - 66, cy + 14, { align: 'center', color: '#c8c0e0', shadow: '#000' });
    ctx.drawImage(Sprites.lightning, cx + 62, cy - 12);
    Font.draw(ctx, 'ÉCLAIR', cx + 66, cy + 5, { align: 'center', color: '#ffe14d', shadow: '#000' });
    Font.draw(ctx, '= TURBO', cx + 66, cy + 14, { align: 'center', color: '#ffe14d', shadow: '#000' });
    // Tyres on the ground and the player, sorted by depth
    const ground = this.tyres.filter((t) => t.state === 'ground');
    const blinkOut = (t) => t.life - t.t < 1 && Math.floor(this.t * 10) % 2;
    ground.filter((t) => t.y <= this.player.y).forEach((t) => blinkOut(t) || drawTyre(ctx, t.x, t.y));
    this.player.draw(ctx);
    ground.filter((t) => t.y > this.player.y).forEach((t) => blinkOut(t) || drawTyre(ctx, t.x, t.y));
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
