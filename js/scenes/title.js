/* Title screen and intro cutscene. */

/** Synthwave wasteland backdrop: gradient sky, striped sun, citadel, moving grid. */
function drawWasteland(ctx, t, opts = {}) {
  const sky = opts.night
    ? ['#05030c', '#0a0618', '#120a24', '#1a0e30', '#24123a', '#2e1640']
    : ['#1a0b2e', '#2d0f45', '#4a1250', '#7a1a55', '#b02a4a', '#e0503a', '#ff8a3a'];
  const hz = 128;
  const band = hz / sky.length;
  sky.forEach((c, i) => Gfx.rect(ctx, 0, i * band, W, band + 1, c));
  // Stars
  const rng = seeded(7);
  for (let i = 0; i < 40; i++) {
    const sx = rng() * W;
    const sy = rng() * 70;
    if (Math.sin(t * 2 + i) > -0.3) Gfx.rect(ctx, sx, sy, 1, 1, i % 5 ? '#c8b8ff' : '#ffffff');
  }
  // Sun with stripes
  if (!opts.night) {
    const cx = W / 2, cy = 112, rad = 40;
    for (let y = -rad; y < 16; y++) {
      const stripe = y > -12 && (y + Math.floor(t * 8)) % 6 < 2;
      if (stripe) continue;
      const w = Math.sqrt(Math.max(0, rad * rad - y * y));
      Gfx.rect(ctx, cx - w, cy + y, w * 2, 1, y < -20 ? '#ffe14d' : y < 0 ? '#ffb03a' : '#ff6b3d');
    }
  } else {
    Gfx.rect(ctx, 300, 20, 14, 14, '#e8e0c8');
    Gfx.rect(ctx, 304, 22, 10, 10, '#c8c0a8');
  }
  // Citadel silhouette
  const sil = opts.night ? '#000000' : '#12061c';
  Gfx.rect(ctx, 120, 84, 144, 46, sil);
  [[128, 60, 18], [160, 44, 22], [200, 30, 26], [236, 52, 16], [104, 96, 20], [260, 90, 22]].forEach(([x, y, w]) => {
    Gfx.rect(ctx, x, y, w, hz - y, sil);
    for (let i = 0; i < w; i += 5) Gfx.rect(ctx, x + i, y - 4, 2, 4, sil); // spikes
  });
  Gfx.rect(ctx, 211, 16, 4, 14, sil); // antenna
  if (Math.floor(t * 2) % 2 === 0) Gfx.rect(ctx, 211, 14, 4, 3, '#ff2a2a');
  // Lit windows
  const wr = seeded(11);
  for (let i = 0; i < 26; i++) {
    const wx = 110 + Math.floor(wr() * 160);
    const wy = 50 + Math.floor(wr() * 70);
    if (wy > 36) Gfx.rect(ctx, wx, wy, 2, 2, wr() < 0.7 ? '#ffb03a' : '#ff3b3b');
  }
  // Ground with perspective grid
  Gfx.rect(ctx, 0, hz, W, H - hz, '#1a0a26');
  const off = (t * 40) % 12;
  for (let i = 0; i < 9; i++) {
    const y = hz + Math.pow((i * 12 + off) / 100, 1.8) * 90;
    if (y < H) Gfx.rect(ctx, 0, y, W, 1, '#ff3fa0');
  }
  for (let i = -12; i <= 12; i++) {
    ctx.strokeStyle = '#a02a80';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(W / 2 + i * 6, hz);
    ctx.lineTo(W / 2 + i * 60, H);
    ctx.stroke();
  }
  Gfx.rect(ctx, 0, hz, W, 1, '#ff8ad0');
}

class TitleScene {
  constructor() {
    this.t = 0;
    this.cx = -30;
    this.hud = false;
    this.pausable = false;
    this.player = new Player(-30, 180, true);
    this.player.dir = 'right';
    this.menuSel = 0;
  }
  enter() { Audio8.music.play('title'); }
  help() {
    return Input.touchMode ? 'Touche ton choix' : '▲ ▼ : choisir   ESPACE : valider   F : plein écran';
  }
  /** Start menu; the bonus match appears once unlocked. */
  get menu() {
    const items = [
      { label: 'EXPRESS (12 min)', fn: () => this.startStory(true) },
      { label: 'AVENTURE COMPLÈTE (20 à 25 min)', fn: () => this.startStory(false) },
    ];
    if (Bonus.unlocked) items.push({ label: '★ MATCH BONUS : ROLLER DERBY ★', fn: () => this.startBonus(), rainbow: true });
    return items;
  }
  menuRect(i) { return { x: W / 2 - 100, y: 132 + i * 16, w: 200, h: 14 }; }
  startStory(express) {
    Game.express = express;
    Audio8.init();
    SFX.confirm();
    Game.relics = 0;
    Game.goto('intro');
  }
  startBonus() {
    Audio8.init();
    SFX.confirm();
    Game.relics = 4;
    Game.goto('derby');
  }
  update(dt, blocked) {
    this.t += dt;
    const p = this.player;
    p.x += 120 * dt;
    p.vx = 120;
    p.anim += dt * 5;
    if (p.x > W + 40) p.x = -40;
    if (Math.random() < 0.9) {
      FX.add({ x: p.x - 4 + rand(-2, 2), y: p.y - 1, vx: rand(-30, -10), vy: rand(-8, 4), life: 0.6, size: 2, color: RAINBOW[Math.floor(this.t * 20) % 6] });
    }
    if (blocked) return;
    if (Input.tapIn(W - 128, 184, 128, 14) || Input.typed().some((k) => k.toLowerCase() === 'c')) {
      const m = new PauseMenu();
      m.mode = 'rooms';
      SFX.select();
      UI.open(m);
      return;
    }
    const menu = this.menu;
    if (Input.pressed('up')) { this.menuSel = (this.menuSel + menu.length - 1) % menu.length; SFX.select(); }
    if (Input.pressed('down')) { this.menuSel = (this.menuSel + 1) % menu.length; SFX.select(); }
    for (let i = 0; i < menu.length; i++) {
      const r = this.menuRect(i);
      if (Input.tapIn(r.x, r.y - 2, r.w, r.h)) { this.menuSel = i; return menu[i].fn(); }
    }
    if (Input.pressed('a')) menu[this.menuSel].fn();
  }
  draw(ctx) {
    drawWasteland(ctx, this.t);
    const p = this.player;
    Gfx.shadow(ctx, p.x, p.y, 11, 4);
    ctx.drawImage(Sprites.crouton.skate.right[Math.floor(p.anim) % 4], Math.round(p.x - 8), p.y - 20);
    // Logo
    const bob = Math.round(Math.sin(this.t * 2) * 2);
    Font.draw(ctx, 'CROUTON', W / 2 + 3, 22 + bob + 3, { align: 'center', scale: 6, color: '#120e1c' });
    Font.draw(ctx, 'CROUTON', W / 2, 22 + bob, { align: 'center', scale: 6, rainbow: true });
    // Dark outline so the logo stays readable over the citadel
    [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([ox, oy]) =>
      Font.draw(ctx, 'FURY TRACK', W / 2 + ox, 72 + bob + oy, { align: 'center', scale: 3, color: '#120e1c' }));
    Font.draw(ctx, 'FURY TRACK', W / 2, 72 + bob, { align: 'center', scale: 3, color: '#ffe14d', shadow: '#b0142a' });
    Gfx.rect(ctx, W / 2 - 96, 99, 192, 13, 'rgba(18,14,28,0.8)');
    Font.draw(ctx, "- L'Évasion de la Citadelle -", W / 2, 102, { align: 'center', color: '#ffffff', shadow: '#000' });
    this.menu.forEach((m, i) => {
      const r = this.menuRect(i);
      const on = i === this.menuSel;
      Gfx.rect(ctx, r.x, r.y - 2, r.w, r.h, on ? 'rgba(255,225,77,0.95)' : 'rgba(18,14,28,0.8)');
      Font.draw(ctx, m.label, W / 2, r.y + 1, { align: 'center', color: on ? '#120e1c' : '#ffffff', rainbow: !on && m.rainbow });
    });
    if (!Bonus.unlocked) {
      const lock = '🔒 Stage bonus : termine l\'aventure pour le débloquer';
      Gfx.rect(ctx, W / 2 - Font.width(lock) / 2 - 4, 165, Font.width(lock) + 8, 12, 'rgba(18,14,28,0.85)');
      Font.draw(ctx, lock, W / 2, 168, { align: 'center', color: '#c8b8ff' });
    }
    Font.draw(ctx, 'Choisir une salle (C)', W - 4, 188, { align: 'right', color: '#7a6a9a' });
    Font.draw(ctx, 'Secret Santa 2026 ♥', 4, 188, { color: '#7a6a9a' });
  }
}

class IntroScene {
  constructor() {
    this.t = 0;
    this.stage = 0;
    this.hud = false;
  }
  enter() {
    Audio8.music.play('level');
    this.script();
  }
  async script() {
    const tok = Game.token;
    await Game.wait(0.6);
    if (Game.express) {
      this.stage = 1;
      SFX.bigHit();
      await UI.say("An 2084. Le tyran IMMORTAN ROUILLE a enfermé CROUTON, la jammeuse la plus redoutable des Terres Désolées. Il lui faut 4 RELIQUES pour s'évader !");
      if (tok === Game.token) Game.goto('room1');
      return;
    }
    this.stage = 0;
    await UI.say("An 2084. Les Terres Désolées grincent sous la poussière... et sous la tyrannie d'IMMORTAN ROUILLE, le despote de la CITADELLE DU ROULEMENT GRIPPÉ.");
    if (tok !== Game.token) return;
    this.stage = 1;
    SFX.bigHit();
    FX.shake(4, 0.4);
    await UI.say("Le tyran a capturé CROUTON, la jammeuse la plus redoutable des Terres Désolées, et l'a jetée au fond de ses geôles. Sans ses outils. Sans ses patins.");
    if (tok !== Game.token) return;
    this.stage = 2;
    SFX.relic();
    await UI.say("Pour s'évader, elle doit traverser 5 SAS, récupérer les 4 RELIQUES MAGNÉTIQUES... et libérer le légendaire GANTELET D'ATTRACTION ! En piste !");
    if (tok !== Game.token) return;
    Game.goto('room1');
  }
  help() { return 'ESPACE / A : suite du dialogue'; }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const t = this.t;
    drawWasteland(ctx, t, { night: this.stage !== 0 });
    if (this.stage === 1) {
      // The tyrant looms over the citadel
      ctx.globalAlpha = 0.95;
      ctx.drawImage(Sprites.boss, W / 2 - 64, 4, 128, 128);
      ctx.globalAlpha = 1;
      const pulse = Math.sin(t * 6) > 0 ? '#ff2a2a' : '#ff8080';
      Sprites.boss.eyes.forEach(([ex, ey]) => Gfx.rect(ctx, W / 2 - 64 + ex * 2, 4 + ey * 2, 4, 3, pulse));
      // Crouton in a cage
      Gfx.rect(ctx, 40, 100, 30, 30, 'rgba(0,0,0,0.4)');
      ctx.drawImage(Sprites.crouton.walk.down[0], 47, 108);
      for (let i = 0; i < 5; i++) Gfx.rect(ctx, 41 + i * 7, 98, 2, 34, '#8a8798');
      Gfx.rect(ctx, 38, 96, 34, 3, '#8a8798');
    }
    if (this.stage === 2) {
      ctx.drawImage(Sprites.gauntlet, W / 2 - 32, 36, 64, 72);
      for (let i = 0; i < 4; i++) {
        const a = t * 1.5 + (i * Math.PI) / 2;
        ctx.drawImage(Sprites.relic, Math.round(W / 2 - 6 + Math.cos(a) * 56), Math.round(70 + Math.sin(a) * 30));
      }
      if (Math.random() < 0.3) FX.add({ x: W / 2 + rand(-40, 40), y: rand(30, 110), vy: -10, life: 0.6, color: pick(RAINBOW) });
    }
  }
}
