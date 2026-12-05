/* Final boss: turn-based battle against Immortan Rouille (Pokémon style). */

const MOVES = [
  { id: 'hip', name: 'HIP CHECK DÉMOLISSEUR' },
  { id: 'speech', name: 'DISCOURS MILITANT' },
  { id: 'bolts', name: 'LANCER DE BOULONS' },
  { id: 'pack', name: '✨ APPEL DE LA MEUTE ✨' },
];

/** 2x2 action menu drawn in the battle text box. Resolves with the move index. */
class BattleMenu {
  constructor(battle) { this.battle = battle; this.sel = battle.lastSel || 0; this.t = 0; }
  rect(i) { return { x: 14 + (i % 2) * 184, y: 162 + Math.floor(i / 2) * 15, w: 180, h: 14 }; }
  update(dt) {
    this.t += dt;
    const s = this.sel;
    if (Input.pressed('left') || Input.pressed('right')) { this.sel = s ^ 1; SFX.select(); }
    if (Input.pressed('up') || Input.pressed('down')) { this.sel = s ^ 2; SFX.select(); }
    for (let i = 0; i < 4; i++) {
      const r = this.rect(i);
      if (Input.tapIn(r.x, r.y - 3, r.w, r.h)) { this.sel = i; return this.pick(); }
    }
    if (Input.pressed('a') && this.t > 0.15) this.pick();
  }
  pick() {
    SFX.confirm();
    this.battle.lastSel = this.sel;
    UI.close(this, this.sel);
  }
  draw(ctx) {
    Gfx.panel(ctx, 6, 146, W - 12, 50);
    Font.draw(ctx, `Que doit faire ${CONFIG.heroName} ?`, 16, 151, { color: '#1d1830' });
    MOVES.forEach((m, i) => {
      const r = this.rect(i);
      const on = i === this.sel;
      const locked = m.id === 'pack' && !this.battle.packReady;
      if (on) Gfx.rect(ctx, r.x - 2, r.y - 3, r.w, r.h, '#ffe9a8');
      if (on) Font.draw(ctx, '▶', r.x, r.y, { color: '#b0142a' });
      if (locked) {
        Font.draw(ctx, `🔒 APPEL DE LA MEUTE (${this.battle.turnsLeft})`, r.x + 9, r.y, { color: '#8a84a0' });
      } else {
        Font.draw(ctx, m.name, r.x + 9, r.y, { color: on ? '#b0142a' : '#1d1830', rainbow: m.id === 'pack' });
      }
    });
  }
}

class BattleScene {
  constructor() {
    this.hud = false;
    this.t = 0;
    this.boss = { hp: CONFIG.bossMaxHp, shown: CONFIG.bossMaxHp, max: CONFIG.bossMaxHp, dx: 200, dy: 0, flash: 0, sink: 0, confused: 0, alpha: 1 };
    this.hero = { hp: CONFIG.heroMaxHp, shown: CONFIG.heroMaxHp, max: CONFIG.heroMaxHp, dx: -200, dy: 0, flash: 0, glow: 0 };
    this.defMult = 1;
    this.turn = 0;
    this.anims = [];
    this.beam = 0;
    this.projectiles = [];
    this.hearts = [];
    this.lastSel = 0;
    this.resistShown = false;
    this.lastStandShown = false;
  }
  get packReady() { return this.turn >= CONFIG.ultimateUnlockTurn; }
  get turnsLeft() { return Math.max(0, CONFIG.ultimateUnlockTurn - this.turn); }

  enter() {
    Audio8.music.play('boss');
    FX.flash('#fff', 0.4);
    this.script();
  }
  help() { return Input.touchMode ? 'Touche une attaque pour la lancer' : 'FLÈCHES : choisir une attaque   ESPACE : valider'; }

  /** Frame-driven tween; fn receives progress 0..1. */
  tween(dur, fn) {
    return new Promise((res) => this.anims.push({ t: 0, dur, fn, res }));
  }
  say(text) { return UI.say(text); }

  async script() {
    const tok = Game.token;
    await this.tween(0.7, (k) => { this.boss.dx = 200 * (1 - k); this.hero.dx = -200 * (1 - k); });
    await this.say('Le tyran IMMORTAN ROUILLE veut se battre !');
    await this.say(`À toi, ${CONFIG.heroName} ! Montre-lui la puissance de la piste !`);
    while (tok === Game.token) {
      const choice = await UI.open(new BattleMenu(this));
      const move = MOVES[choice].id;
      if (move === 'pack' && !this.packReady) {
        SFX.cancel();
        await this.say(`La MEUTE se rassemble dans le salon... Encore ${this.turnsLeft} tour${this.turnsLeft > 1 ? 's' : ''} avant de pouvoir l'appeler !`);
        continue;
      }
      if (move === 'pack') return this.ultimate();
      let bossSkips = false;
      if (move === 'hip') await this.hipCheck();
      if (move === 'bolts') await this.throwBolts();
      if (move === 'speech') bossSkips = await this.speech();
      this.turn++;
      if (!bossSkips) await this.bossTurn();
      if (this.turn === CONFIG.ultimateUnlockTurn) {
        SFX.sparkle();
        FX.confetti(10);
        await this.say('✨ La MEUTE est prête ! L\'APPEL DE LA MEUTE est disponible ! ✨');
      }
    }
  }

  damageBoss(amount) {
    let dmg = Math.round(amount * this.defMult);
    if (this.boss.hp - dmg < 1) {
      dmg = this.boss.hp - 1;
    }
    this.boss.hp -= dmg;
    this.boss.flash = 0.5;
    FX.floatText('-' + dmg, 300, 56, { color: '#ffe14d', scale: 2 });
    return dmg;
  }

  async hipCheck() {
    await this.say(`${CONFIG.heroName} utilise HIP CHECK DÉMOLISSEUR !`);
    SFX.glide();
    await this.tween(0.25, (k) => { this.hero.dx = k * 150; this.hero.dy = -k * 50; });
    SFX.bigHit();
    FX.shake(7, 0.5);
    FX.sparks(290, 70, 30);
    const crit = Math.random() < 0.35;
    this.damageBoss(rand(110, 130) * (crit ? 1.2 : 1));
    await this.tween(0.25, (k) => { this.hero.dx = 150 * (1 - k); this.hero.dy = -50 * (1 - k); });
    await Game.wait(0.4);
    if (crit) await this.say('Coup critique ! C\'est super efficace !');
    await this.checkResist();
  }

  async throwBolts() {
    await this.say(`${CONFIG.heroName} utilise LANCER DE BOULONS !`);
    for (let i = 0; i < 6; i++) {
      this.projectiles.push({ t: -i * 0.1, dur: 0.5 });
      setTimeout(() => SFX.key(), i * 100);
    }
    await this.tween(1.1, () => {});
    SFX.hit();
    FX.shake(3, 0.3);
    this.damageBoss(rand(90, 110));
    await Game.wait(0.5);
    await this.checkResist();
  }

  async checkResist() {
    if (this.boss.hp <= 1 && !this.resistShown) {
      this.resistShown = true;
      await this.say(['IMMORTAN ROUILLE tient encore debout, par pur entêtement rouillé...', 'Seule la MEUTE pourra l\'achever !']);
    }
  }

  async speech() {
    await this.say(`${CONFIG.heroName} utilise DISCOURS MILITANT !`);
    SFX.confused();
    for (let i = 0; i < 8; i++) this.hearts.push({ t: -i * 0.12, g: pick(['♥', '★', '✨']), c: pick(RAINBOW) });
    await this.tween(1.3, () => {});
    this.defMult = Math.min(2, this.defMult * 1.3);
    this.boss.confused = 3;
    await this.say(['La DÉFENSE d\'IMMORTAN ROUILLE baisse !', 'IMMORTAN ROUILLE est confus par tant de déconstruction !']);
    const lines = [
      '"Attends... le patriarcat, c\'est... MOI ?"',
      '"Je... je n\'avais jamais remis en question ma couronne..."',
      '"Il va falloir que je lise un zine. Ou deux."',
      '"Mes privilèges... grincent..."',
      '"Peut-être que la Citadelle devrait être une coopérative ?"',
    ];
    await UI.say(pick(lines), { speaker: 'IMMORTAN ROUILLE' });
    await this.say('Il est trop perturbé pour attaquer ! Il passe son tour.');
    this.boss.confused = 0;
    return true;
  }

  async bossTurn() {
    const moves = [
      { n: 'TAXE SUR LES ROULEMENTS', d: [10, 15] },
      { n: 'JET DE ROUILLE', d: [8, 14] },
      { n: 'MANSPLAINING', d: [0, 0], msg: 'Il explique le roller derby à CROUTON. Ce n\'est pas très efficace...' },
      { n: 'MONOLOGUE INTERMINABLE', d: [0, 0], msg: 'C\'est très long... et pas efficace du tout.' },
    ];
    const m = pick(moves);
    await this.say(`IMMORTAN ROUILLE utilise ${m.n} !`);
    await this.tween(0.2, (k) => { this.boss.dx = -k * 30; });
    await this.tween(0.2, (k) => { this.boss.dx = -30 * (1 - k); });
    if (m.d[1] > 0) {
      let dmg = randInt(m.d[0], m.d[1]);
      let lastStand = false;
      if (this.hero.hp - dmg < 1) { dmg = this.hero.hp - 1; lastStand = true; }
      this.hero.hp -= dmg;
      this.hero.flash = 0.5;
      SFX.hit();
      FX.shake(3, 0.3);
      FX.floatText('-' + dmg, 80, 100, { color: '#ff3b3b', scale: 2 });
      await Game.wait(0.6);
      if (lastStand && !this.lastStandShown) {
        this.lastStandShown = true;
        await this.say('CROUTON tient bon grâce à l\'amour de la meute !');
      }
    } else {
      await this.say(m.msg);
    }
  }

  async ultimate() {
    await this.say(`${CONFIG.heroName} lance l'APPEL DE LA MEUTE !`);
    await UI.open(new ShoutModal());
    // Charge
    SFX.charge();
    await this.tween(1.1, (k) => {
      this.hero.glow = k;
      for (let i = 0; i < 3; i++) {
        const a = rand(0, Math.PI * 2);
        FX.add({ x: 74 + Math.cos(a) * 60, y: 110 + Math.sin(a) * 40, vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 40, life: 0.8, size: 2, color: pick(RAINBOW) });
      }
    });
    // Beam
    SFX.laser();
    FX.flash('#fff', 0.4);
    FX.shake(6, 1.6);
    await this.tween(1.5, (k) => {
      this.beam = k;
      this.boss.flash = 0.2;
      if (Math.random() < 0.6) FX.sparks(300, 64, 4);
    });
    this.beam = 0;
    this.hero.glow = 0;
    SFX.bigHit();
    this.boss.hp = 0;
    FX.floatText('9999', 300, 40, { rainbow: true, scale: 3, life: 2 });
    FX.flash('#fff', 0.5);
    await Game.wait(1.2);
    await this.say('C\'est SUPER-MÉGA-EFFICACE !!!');
    // Faint
    SFX.faint();
    await this.tween(1.2, (k) => {
      this.boss.sink = k;
      if (Math.random() < 0.8) FX.burst(300 + rand(-30, 30), 100, 2, ['#7a3a1a', '#b5652a', '#c9803a', '#ffd23f'], { speed: 60 });
    });
    await this.say(['IMMORTAN ROUILLE est K.O. !', 'Son règne rouillé s\'effondre en un tas de limaille...']);
    Game.goto('victory');
  }

  update(dt) {
    this.t += dt;
    this.anims.forEach((a) => {
      a.t += dt;
      a.fn(Math.min(1, a.t / a.dur));
    });
    const done = this.anims.filter((a) => a.t >= a.dur);
    this.anims = this.anims.filter((a) => a.t < a.dur);
    done.forEach((a) => a.res());
    [this.boss, this.hero].forEach((u) => {
      u.flash = Math.max(0, u.flash - dt);
      const rate = u.max * 0.6 * dt;
      if (u.shown > u.hp) u.shown = Math.max(u.hp, u.shown - rate);
    });
    this.projectiles.forEach((p) => (p.t += dt));
    this.projectiles = this.projectiles.filter((p) => p.t < p.dur);
    this.hearts.forEach((h) => (h.t += dt));
    this.hearts = this.hearts.filter((h) => h.t < 1);
  }

  drawHpBox(ctx, x, y, name, lvl, u, showNum) {
    Gfx.panel(ctx, x, y, 176, 40, { bg: '#fbf7ef' });
    Font.draw(ctx, name, x + 9, y + 8, { color: '#1d1830' });
    Font.draw(ctx, lvl, x + 167, y + 8, { align: 'right', color: '#1d1830' });
    Font.draw(ctx, 'PV', x + 9, y + 20, { color: '#d4a017' });
    Gfx.rect(ctx, x + 24, y + 20, 140, 7, '#1d1830');
    Gfx.rect(ctx, x + 25, y + 21, 138, 5, '#5a5468');
    const k = u.shown / u.max;
    const col = k > 0.5 ? '#3ddc84' : k > 0.2 ? '#ffd23f' : '#ff3b3b';
    Gfx.rect(ctx, x + 25, y + 21, Math.round(138 * k), 5, col);
    Gfx.rect(ctx, x + 25, y + 21, Math.round(138 * k), 1, 'rgba(255,255,255,0.5)');
    if (showNum) Font.draw(ctx, `${Math.ceil(u.shown)} / ${u.max} PV`, x + 167, y + 29, { align: 'right', color: '#1d1830' });
  }

  draw(ctx) {
    const t = this.t;
    // Background: rusty throne hall
    const bands = ['#1a0810', '#24101a', '#2e1420', '#3a1a24', '#4a2028'];
    bands.forEach((c, i) => Gfx.rect(ctx, 0, i * 20, W, 20, c));
    Gfx.rect(ctx, 0, 100, W, 116, '#3a2a30');
    for (let i = 0; i < 8; i++) Gfx.rect(ctx, 0, 100 + i * i * 2, W, 1, '#4a3a40');
    for (let i = 0; i < 6; i++) {
      Gfx.rect(ctx, 20 + i * 70, 0, 14, 100, '#120810');
      Gfx.rect(ctx, 22 + i * 70, 0, 3, 100, '#2a1820');
    }
    // Rays
    if (this.beam > 0) {
      ctx.globalAlpha = 0.3;
      Gfx.rect(ctx, 0, 0, W, H, RAINBOW[Math.floor(t * 20) % 6]);
      ctx.globalAlpha = 1;
    }
    // Platforms
    ctx.fillStyle = '#5a4048';
    ctx.beginPath(); ctx.ellipse(300 + this.boss.dx, 100, 58, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6a5058';
    ctx.beginPath(); ctx.ellipse(300 + this.boss.dx, 98, 54, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a4048';
    ctx.beginPath(); ctx.ellipse(76 + this.hero.dx, 146, 56, 12, 0, 0, 7); ctx.fill();

    // Boss
    const b = this.boss;
    const bx = 252 + b.dx + (b.confused ? Math.sin(t * 12) * 3 : 0);
    const by = 4 + Math.round(Math.sin(t * 2) * 1.5);
    const bh = Math.round(96 * (1 - b.sink));
    if (bh > 0 && !(b.flash > 0 && Math.floor(t * 20) % 2)) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, 100);
      ctx.clip();
      ctx.drawImage(Sprites.boss, Math.round(bx), Math.round(by + 96 * b.sink), 96, 96);
      if (!b.sink) {
        const glow = Math.sin(t * 5) > 0 ? '#ff2a2a' : '#ff8080';
        Sprites.boss.eyes.forEach(([ex, ey]) => Gfx.rect(ctx, bx + ex * 1.5, by + ey * 1.5, 3, 3, glow));
      }
      ctx.restore();
    }
    if (b.confused) {
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + (i * Math.PI * 2) / 3;
        Font.draw(ctx, '?', bx + 48 + Math.cos(a) * 30, by + 4 + Math.sin(a) * 8, { color: '#ffe14d', shadow: '#000' });
      }
    }
    // Hero (back view, 3x)
    const h = this.hero;
    if (!(h.flash > 0 && Math.floor(t * 20) % 2)) {
      const hx = 52 + h.dx;
      const hy = 84 + h.dy + Math.round(Math.sin(t * 3));
      if (h.glow > 0) {
        ctx.globalAlpha = 0.6 * h.glow;
        const g = Gfx.silhouette(Sprites.crouton.skate.up[0], RAINBOW[Math.floor(t * 20) % 6]);
        ctx.drawImage(g, hx - 3, hy - 3, 54, 66);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(Sprites.crouton.skate.up[Math.floor(t * 4) % 4], hx, hy, 48, 60);
    }
    // Projectiles (bolts)
    this.projectiles.forEach((p) => {
      if (p.t < 0) return;
      const k = p.t / p.dur;
      const x = lerp(90, 300, k);
      const y = lerp(100, 50, k) - Math.sin(k * Math.PI) * 40;
      ctx.drawImage(Sprites.nut, Math.round(x), Math.round(y));
    });
    // Hearts (speech)
    this.hearts.forEach((hh) => {
      if (hh.t < 0) return;
      const x = lerp(100, 300, hh.t);
      const y = lerp(96, 50, hh.t) + Math.sin(hh.t * 12) * 6;
      Font.draw(ctx, hh.g, x, y, { color: hh.c, scale: 2 });
    });
    // Rainbow laser beam
    if (this.beam > 0) {
      const x0 = 96, y0 = 104, x1 = 300, y1 = 50;
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const len = Math.hypot(x1 - x0, y1 - y0) * Math.min(1, this.beam * 4);
      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(ang);
      const wob = Math.sin(t * 40) * 2;
      RAINBOW.forEach((c, i) => {
        ctx.fillStyle = RAINBOW[(i + Math.floor(t * 20)) % 6];
        ctx.fillRect(0, -12 - wob + i * 4, len, 4);
      });
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, -2, len, 4);
      ctx.restore();
    }
    // Info boxes
    this.drawHpBox(ctx, 10, 10, 'IMMORTAN ROUILLE', 'Nv.99', b, true);
    this.drawHpBox(ctx, 198, 104, CONFIG.heroName, 'Nv.42', h, true);
    if (this.defMult > 1) Font.draw(ctx, 'DÉF ▼', 150, 54, { color: '#3ab7ff', shadow: '#000' });
    // Empty text box when idle
    if (!UI.active) Gfx.panel(ctx, 6, 146, W - 12, 50);
  }
}
