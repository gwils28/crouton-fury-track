/*
 * Game core: scene state machine, transitions, main loop and screen scaling.
 * States: title -> intro -> room1..room5 -> battle -> victory, plus the bonus derby match.
 */
const SCENES = {
  title: () => new TitleScene(),
  intro: () => new IntroScene(),
  room1: () => new Room1(),
  room2: () => new Room2(),
  room3: () => new Room3(),
  room4: () => new Room4(),
  room5: () => new Room5(),
  battle: () => new BattleScene(),
  victory: () => new VictoryScene(),
  derby: () => new DerbyScene(),
};

// Used by the pause menu "Choisir une salle" (Game Master / demo mode).
const ROOM_LIST = [
  { id: 'title', label: 'Écran titre', relics: 0 },
  { id: 'intro', label: 'Introduction', relics: 0 },
  { id: 'room1', label: 'SAS 1 : Cellule', relics: 0 },
  { id: 'room2', label: 'SAS 2 : War Boys', relics: 1 },
  { id: 'room3', label: 'SAS 3 : Arène Derby', relics: 2 },
  { id: 'room4', label: 'SAS 4 : Atelier', relics: 3 },
  { id: 'room5', label: 'SAS 5 : Trône', relics: 4 },
  { id: 'battle', label: 'Combat final', relics: 4 },
  { id: 'victory', label: 'Victoire', relics: 4 },
  { id: 'derby', label: '★ BONUS : Match de derby', relics: 4, bonus: true },
];

const Game = {
  scene: null,
  sceneId: null,
  express: false, // short version of the story, chosen on the title screen
  relics: 0,
  relicGlow: 0,
  time: 0,
  fade: 1,
  fadeDir: -1,
  pending: null,
  timers: [],
  token: 0,

  /** Change scene with a fade to black. */
  goto(id) {
    if (this.pending) return;
    this.pending = id;
    this.fadeDir = 1;
  },
  jump(id) {
    const r = ROOM_LIST.find((x) => x.id === id);
    if (r) this.relics = r.relics;
    this.pending = null;
    this.goto(id);
  },
  restartScene() {
    const r = ROOM_LIST.find((x) => x.id === this.sceneId);
    if (r) this.relics = r.relics;
    this.pending = null;
    this.goto(this.sceneId);
  },
  switchNow(id) {
    this.token++;
    this.timers = [];
    UI.clear();
    FX.reset();
    this.sceneId = id;
    this.scene = SCENES[id]();
    if (this.scene.enter) this.scene.enter();
  },
  /** Promise resolved after `sec` seconds of (unpaused) game time. Dropped on scene change. */
  wait(sec) {
    return new Promise((res) => this.timers.push({ t: sec, res, token: this.token }));
  },

  update(dt) {
    this.time += dt;
    this.relicGlow = Math.max(0, this.relicGlow - dt);
    // Fade transitions
    if (this.fadeDir) {
      this.fade = clamp(this.fade + this.fadeDir * dt * 3.2, 0, 1);
      if (this.fadeDir > 0 && this.fade >= 1) {
        this.switchNow(this.pending);
        this.pending = null;
        this.fadeDir = -1;
      } else if (this.fadeDir < 0 && this.fade <= 0) {
        this.fadeDir = 0;
      }
    }
    if (!this.scene) return;
    // Pause menu
    if (Input.pressed('pause') && !UI.paused && this.scene.pausable !== false && !this.pending) {
      SFX.select();
      UI.open(new PauseMenu());
      Input.consume('pause');
    }
    const paused = UI.paused;
    const blocked = UI.active || !!this.pending;
    if (UI.active) UI.update(dt);
    if (!paused) {
      this.scene.update(dt, blocked);
      this.timers.forEach((t) => (t.t -= dt));
      const done = this.timers.filter((t) => t.t <= 0 && t.token === this.token);
      this.timers = this.timers.filter((t) => t.t > 0);
      done.forEach((t) => t.res());
    }
    FX.update(dt);
  },

  draw(ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (!this.scene) return;
    ctx.save();
    const [sx, sy] = FX.shakeOffset();
    ctx.translate(sx, sy);
    this.scene.draw(ctx);
    ctx.restore();
    if (this.scene.hud) HUD.draw(ctx, this.scene.title);
    UI.draw(ctx);
    FX.drawParticles(ctx);
    FX.drawOverlay(ctx);
    HUD.help(ctx, this.scene.help && this.scene.help());
    if (this.fade > 0) {
      ctx.globalAlpha = this.fade;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  },
};

/* ---------------- Boot ---------------- */
(function boot() {
  const canvas = document.getElementById('screen');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  Input.setupTouch(canvas);

  function resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const touch = document.body.classList.contains('touch');
    // On tablets with spare vertical room, put the controls under the screen.
    // Reserve a band of at least 150 px for the controls if the screen stays wide enough.
    const spare = vh - (vw * H) / W;
    const band = Math.max(150, Math.min(spare, 260));
    const below = touch && ((vh - band) * W) / H >= vw * 0.72;
    const availH = below ? vh - band : vh;
    const scale = Math.min(vw / W, availH / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
    document.body.classList.toggle('controls-below', below);
    document.documentElement.style.setProperty('--below-h', below ? Math.floor(vh - H * scale) + 'px' : '0px');
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();

  // Start scene (?scene=room3 jumps straight to a room, handy for testing)
  const params = new URLSearchParams(location.search);
  const q = params.get('scene');
  Game.express = params.get('mode') === 'express';
  const start = q && SCENES[q] ? q : 'title';
  const r = ROOM_LIST.find((x) => x.id === start);
  Game.relics = r ? r.relics : 0;
  Game.switchNow(start);

  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05); // rAF time can precede boot time on the first frame
    last = now;
    // Never let an unexpected error freeze the game during the live event.
    try {
      Input.update();
      Game.update(dt);
      Game.draw(ctx);
    } catch (err) {
      console.error(err);
      if (Game.pending) { Game.pending = null; Game.fadeDir = -1; }
    }
    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
