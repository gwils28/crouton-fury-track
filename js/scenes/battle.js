/* Final boss: turn-based battle against Immortan Rouille (Pokémon style). */

const MOVES = [
  { id: 'hip', name: 'HIP CHECK DÉMOLISSEUR' },
  { id: 'speech', name: 'DISCOURS MILITANT' },
  { id: 'bolts', name: 'LANCER DE BOULONS' },
  { id: 'pack', name: '✨ APPEL DE LA MEUTE ✨' },
];

// The rebel mechanics answering the pack call (x: final screen position, ty: where the beam hits the boss)
const REBELS = [
  { name: 'MOLETTE', sprite: 'mechanicBack', x: 4, beam: '#ff9f1c', ty: 26, line: "Une grille, ça s'ouvre. Un tyran, ça se démonte !" },
  { name: 'PAILLETTE', sprite: 'pailletteBack', x: 100, beam: '#ff5fa2', ty: 74, line: 'Tu as appelé, chérie ? On a mis nos plus belles roues !' },
  { name: 'CHUN-LI', sprite: 'chunliBack', x: 146, beam: '#5bcefa', ty: 88, line: 'Une promesse est une promesse. Épaule contre épaule, la Meute !' },
];

// Taunts of the tyrant, depending on the state of the fight
const TAUNTS = {
  start: [
    "Je t'ai laissée frapper. Par politesse. C'est fini, la politesse.",
    "C'est tout ? Mon dernier détartrage m'a fait plus mal.",
    'Chaque boulon de cette Citadelle porte MON nom. Le tien, qui s\'en souviendra ?',
  ],
  hurt: [
    'Tu trembles, jammeuse. Je l\'entends jusque dans tes roulements.',
    'Regarde-toi. Tu tiens debout par habitude.',
    'Abandonne. Je te ferai une place dans ma collection de choses cassées.',
  ],
  rage: [
    'PERSONNE ne me fait saigner de la limaille ! PERSONNE !',
    "J'ai enterré des révolutions entières sous cette salle ! Tu marches dessus !",
    'Je ne suis pas le roi de la rouille. JE SUIS LA ROUILLE !',
  ],
  critical: [
    'Pourquoi tu ne TOMBES pas ?! TOMBE !!',
    'Un souffle. Il me suffit d\'un SOUFFLE pour t\'éteindre !',
    "Crie, si tu veux. Ici, personne n'a jamais répondu.",
  ],
};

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
        Font.draw(ctx, `🔒 APPEL DE LA MEUTE ${this.battle.untried.length ? `(${this.battle.untried.length})` : '...'}`, r.x + 9, r.y, { color: '#8a84a0' });
      } else {
        Font.draw(ctx, m.name, r.x + 9, r.y, { color: on ? '#b0142a' : '#1d1830', rainbow: m.id === 'pack' });
        // Small dot on the attacks not tried yet (the pack call needs all of them)
        if (m.id !== 'pack' && !this.battle.used.has(m.id) && Math.floor(this.t * 3) % 2 === 0) {
          Gfx.rect(ctx, r.x + r.w - 16, r.y + 1, 4, 4, '#3ab7ff');
        }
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
    this.lastStands = 0;
    this.used = new Set(); // attacks tried at least once
    this.paralyzed = false;
    this.paraImmune = false; // no two paralyses in a row
    this.enraged = false;
    this.critical = false; // 1 HP left: the pack call is available
    this.beatT = 0;
    this.allies = []; // rebels who joined the final attack
  }
  /** Attacks not tried yet. Once they all are, the tyrant's ultimate attack leaves Crouton at 1 HP and unlocks the pack call. */
  get untried() { return MOVES.filter((m) => m.id !== 'pack' && !this.used.has(m.id)); }
  get packReady() { return this.critical; }
  get criticalDue() { return !this.critical && !this.untried.length && (this.turn >= 5 || this.boss.hp <= this.boss.max * 0.4); }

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
      if (this.paralyzed) {
        // Paralysed: Crouton loses her turn and the tyrant strikes again.
        this.paralyzed = false;
        this.paraImmune = true;
        SFX.zap();
        FX.shake(2, 0.3);
        await this.say(`${CONFIG.heroName} est paralysée ! Elle ne peut pas bouger ce tour-ci !`);
        await this.bossTurn();
        continue;
      }
      this.paraImmune = false;
      const choice = await UI.open(new BattleMenu(this));
      const move = MOVES[choice].id;
      if (move === 'pack' && !this.packReady) {
        SFX.cancel();
        if (!this.untried.length) {
          await this.say("CROUTON prend son souffle pour crier... mais ce n'est pas encore le moment. Tiens bon !");
          continue;
        }
        const names = this.untried.map((m) => m.name).join(', ');
        await this.say(['La MEUTE observe CROUTON depuis le salon... Elle veut voir TOUTES ses attaques avant de répondre !', `Encore à essayer : ${names}.`]);
        continue;
      }
      if (move === 'pack') return this.ultimate();
      this.used.add(move);
      let bossSkips = false;
      if (move === 'hip') await this.hipCheck();
      if (move === 'bolts') await this.throwBolts();
      if (move === 'speech') bossSkips = await this.speech();
      this.turn++;
      await this.checkRage();
      // Endless speeches cannot postpone the ultimate attack forever
      if (this.criticalDue && (!bossSkips || this.turn >= 7)) await this.apocalypse();
      else if (!bossSkips) await this.bossTurn();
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

  /** Below half HP the tyrant gets angry: his attacks hit harder. */
  async checkRage() {
    if (this.enraged || this.boss.hp > this.boss.max / 2) return;
    this.enraged = true;
    SFX.bigHit();
    FX.flash('#ff0000', 0.4);
    FX.shake(5, 0.6);
    await UI.say('ASSEZ !! Tu crois m\'avoir ABÎMÉ ?! Je suis fait de tout ce que j\'ai BRISÉ !', { speaker: 'IMMORTAN ROUILLE' });
    // He rebuilds himself with the scrap of the throne hall
    SFX.charge();
    await this.tween(1, () => {
      const a = rand(0, Math.PI * 2);
      FX.add({ x: 300 + Math.cos(a) * 80, y: 60 + Math.sin(a) * 50, vx: -Math.cos(a) * 90, vy: -Math.sin(a) * 60, life: 0.8, size: 2, color: pick(['#b5652a', '#c9803a', '#8a979a']) });
    });
    this.boss.hp = Math.min(this.boss.max, this.boss.hp + 200);
    this.boss.shown = this.boss.hp;
    FX.floatText('+200', 300, 56, { color: '#3ddc84', scale: 2 });
    await this.say('La ferraille de la salle vole vers lui... IMMORTAN ROUILLE se REBOULONNE et devient FURIEUX !');
  }

  async taunt() {
    const mood = this.critical ? 'critical' : this.enraged ? 'rage' : this.hero.hp < 60 ? 'hurt' : 'start';
    this.taunts = this.taunts || {};
    const n = this.taunts[mood] || 0;
    this.taunts[mood] = n + 1;
    await UI.say(TAUNTS[mood][n % TAUNTS[mood].length], { speaker: 'IMMORTAN ROUILLE' });
  }

  /** Scripted ultimate attack: Crouton always survives with exactly 1 HP. */
  async apocalypse() {
    Audio8.music.stop();
    await UI.say(['...Fini de jouer.', "Tu sais pourquoi on m'appelle IMMORTAN ? Parce que tous ceux qui ont essayé... ne sont plus là pour en parler."], { speaker: 'IMMORTAN ROUILLE' });
    await this.say('IMMORTAN ROUILLE rassemble toute la rouille de la Citadelle...');
    SFX.charge();
    FX.shake(3, 1.4);
    await this.tween(1.4, (k) => { this.boss.dy = -k * 14; this.dark = k * 0.6; });
    await this.say('IMMORTAN ROUILLE déchaîne l\'APOCALYPSE ROUILLÉE !!!');
    await this.tween(0.15, (k) => { this.boss.dx = -k * 60; this.boss.dy = -14 * (1 - k); });
    SFX.bigHit();
    FX.flash('#ff2a2a', 0.6);
    FX.shake(10, 1.2);
    FX.burst(76, 110, 80, ['#7a3a1a', '#b5652a', '#ff6b3d', '#ffd23f'], { speed: 180 });
    FX.floatText('-' + (this.hero.hp - 1), 80, 96, { color: '#ff3b3b', scale: 3, life: 1.6 });
    this.hero.hp = 1;
    this.hero.flash = 0.8;
    this.critical = true;
    this.paralyzed = false;
    // The HP bar drains slowly while everybody holds their breath
    this.slowDrain = Math.max(8, this.hero.shown / 2.2);
    await this.tween(0.3, (k) => { this.boss.dx = -60 * (1 - k); this.hero.dy = k * 8; });
    while (this.hero.shown > 1) await this.tween(0.1, () => {});
    this.slowDrain = 0;
    await this.tween(0.9, () => {});
    await this.say(['CROUTON s\'effondre...', '...', '...mais une roue tourne encore. CROUTON se relève !! Il lui reste 1 PV !']);
    await this.tween(0.5, (k) => { this.hero.dy = 8 * (1 - k); this.dark = 0.6 - k * 0.25; });
    await UI.say('Un. Seul. Point de vie. C\'est presque mignon. Une dernière volonté, jammeuse ?', { speaker: 'IMMORTAN ROUILLE' });
    SFX.sparkle();
    await this.say('CROUTON se souvient de CHUN-LI : "Plus on est nombreux, plus je suis fort." ✨ L\'APPEL DE LA MEUTE est disponible ! ✨');
    this.lastSel = 3;
    Audio8.music.play('boss');
  }

  async bossTurn() {
    // Weighted move list: mostly painful attacks, one paralysing shock, rarely a harmless monologue.
    const moves = [
      { n: 'TAXE SUR LES ROULEMENTS', d: [16, 22], w: 3 },
      { n: 'JET DE ROUILLE', d: [14, 20], w: 3 },
      { n: 'ÉCRASEMENT DU TRÔNE', d: [24, 32], w: 2, heavy: true },
      { n: 'CHAÎNE ÉLECTRIQUE', d: [10, 15], w: this.paraImmune || this.critical ? 0 : 2, para: true },
      { n: 'MANSPLAINING', d: [0, 0], w: 1, msg: 'Il explique le roller derby à CROUTON. Ce n\'est pas très efficace...' },
    ];
    let r = Math.random() * moves.reduce((a, m) => a + m.w, 0);
    const m = moves.find((mv) => (r -= mv.w) < 0) || moves[0];
    await this.taunt();
    await this.say(`IMMORTAN ROUILLE utilise ${m.n} !`);
    if (m.heavy) {
      // Telegraphed heavy blow: the tyrant rises before slamming down
      SFX.charge();
      await this.tween(0.5, (k) => { this.boss.dy = -k * 16; });
      await this.tween(0.15, (k) => { this.boss.dy = -16 * (1 - k); this.boss.dx = -k * 50; });
    } else {
      await this.tween(0.2, (k) => { this.boss.dx = -k * 30; });
    }
    if (m.d[1] > 0) {
      let dmg = Math.round(randInt(m.d[0], m.d[1]) * (this.enraged ? 1.25 : 1));
      let lastStand = false;
      // Before the ultimate attack she keeps at least a few HP; afterwards she stays at 1. Never 0.
      if (this.hero.hp - dmg < 5) {
        dmg = this.hero.hp - (this.critical ? 1 : Math.max(2, Math.min(5, this.hero.hp - 1)));
        lastStand = true;
      }
      dmg = Math.max(0, dmg);
      this.hero.hp -= dmg;
      this.hero.flash = 0.6;
      if (m.heavy) { SFX.bigHit(); FX.shake(8, 0.6); FX.flash('#ff2a2a', 0.25); } else { SFX.hit(); FX.shake(4, 0.35); }
      if (m.para) {
        SFX.zap();
        this.hero.shock = 1;
        FX.sparks(76, 110, 30);
      }
      FX.floatText(dmg ? '-' + dmg : 'ELLE TIENT !', 80, 100, { color: '#ff3b3b', scale: 2 });
      await this.tween(0.2, (k) => { this.boss.dx = (m.heavy ? -50 : -30) * (1 - k); });
      await Game.wait(0.4);
      if (m.heavy) await this.say('Le coup est terrible !');
      if (!this.warned && !this.critical && this.hero.hp <= 35) {
        this.warned = true;
        await this.say('CROUTON vacille... Ses roulettes fument. Le salon retient son souffle.');
      }
      if (m.para) {
        this.paralyzed = true;
        await this.say(`${CONFIG.heroName} est électrocutée ! Elle est PARALYSÉE et perdra son prochain tour !`);
      }
      if (lastStand) {
        const lines = [
          'Le coup aurait dû l\'achever... CROUTON est TOUJOURS debout !',
          'CROUTON vacille... mais refuse de tomber !',
          'Ses genouillères encaissent tout ! CROUTON est toujours debout !',
        ];
        await this.say(lines[Math.min(this.lastStands++, lines.length - 1)]);
      }
    } else {
      await this.tween(0.2, (k) => { this.boss.dx = -30 * (1 - k); });
      await this.say(m.msg);
    }
  }

  /** The rebel mechanics keep the promise made in SAS 1. */
  async rebelsJoin() {
    // False hope first: nobody answers...
    Audio8.music.stop();
    await this.tween(0.8, () => {});
    await this.say(['Le cri résonne dans les couloirs de la Citadelle...', '...', '...Rien. Le silence.']);
    await UI.say(['Ha. Haha. HAHAHAHA ! Tu vois ? Personne. Il n\'y a JAMAIS personne.', 'Adieu, jammeuse.'], { speaker: 'IMMORTAN ROUILLE' });
    SFX.charge();
    await this.tween(1.1, (k) => { this.boss.dy = -k * 14; this.boss.dx = -k * 30; this.dark = 0.35 + k * 0.3; });
    SFX.bigHit();
    SFX.crowd();
    FX.shake(6, 0.9);
    FX.flash('#fff', 0.3);
    Audio8.music.play('derby');
    await this.tween(0.3, (k) => { this.boss.dy = -14 * (1 - k); this.boss.dx = -30 * (1 - k); this.dark = 0.65 * (1 - k); });
    await this.say('BOUM ! La porte du trône vole en éclats ! Un grondement de roulettes... Les MÉCANOS REBELLES ont entendu l\'APPEL !');
    for (const r of REBELS) {
      const ally = { ...r, dx: -220 };
      this.allies.push(ally);
      SFX.boost();
      await this.tween(0.45, (k) => { ally.dx = -220 * (1 - k) * (1 - k); });
      FX.burst(ally.x + 18, 140, 16, RAINBOW, { speed: 70 });
      await UI.say(r.line, { speaker: r.name });
    }
    await UI.say("Mes... mes propres mécanos ?! C'est MOI qui vous ai donné vos clés à molette !", { speaker: 'IMMORTAN ROUILLE' });
    await UI.say('Justement. On vient te les rendre.', { speaker: 'CHUN-LI' });
    await this.say(`${CONFIG.heroName} et les MÉCANOS REBELLES lancent le COUP DE GRÂCE !`);
  }

  async ultimate() {
    await this.say(`${CONFIG.heroName} lance l'APPEL DE LA MEUTE !`);
    await UI.open(new ShoutModal());
    await this.rebelsJoin();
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
    await UI.say('Non... Je suis... IMMORTAN... Je suis... en pièces... détachées...', { speaker: 'IMMORTAN ROUILLE' });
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
    this.hero.shock = Math.max(0, (this.hero.shock || 0) - dt);
    if (this.paralyzed && Math.random() < 0.15) FX.sparks(60 + rand(0, 40), 100 + rand(0, 30), 2);
    [this.boss, this.hero].forEach((u) => {
      u.flash = Math.max(0, u.flash - dt);
      const rate = (u === this.hero && this.slowDrain ? this.slowDrain : u.max * 0.6) * dt;
      if (u.shown > u.hp) u.shown = Math.max(u.hp, u.shown - rate);
    });
    // Heartbeat when Crouton is in danger
    this.danger = !this.allies.length && this.hero.hp <= 35;
    this.beatT -= dt;
    if (this.danger && this.beatT <= 0) { SFX.heart(); this.beatT = this.critical ? 0.7 : 1.1; }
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
    const by = 4 + b.dy + Math.round(Math.sin(t * 2) * 1.5);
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
      const jitter = this.paralyzed ? Math.round(Math.sin(t * 50)) : 0;
      ctx.drawImage(Sprites.crouton.skate.up[this.paralyzed ? 0 : Math.floor(t * 4) % 4], hx + jitter, hy, 48, 60);
      if ((h.shock > 0 || this.paralyzed) && Math.floor(t * 12) % 3 === 0) {
        ctx.globalAlpha = 0.55;
        this.shockSil = this.shockSil || Gfx.silhouette(Sprites.crouton.skate.up[0], '#ffe14d');
        ctx.drawImage(this.shockSil, hx + jitter, hy, 48, 60);
        ctx.globalAlpha = 1;
      }
    }
    // Rebel allies (back view, 3x like Crouton)
    this.allies.forEach((a, i) => {
      const spr = Sprites[a.sprite];
      const ax = Math.round(a.x + a.dx);
      const ay = 144 - spr.height * 3 + Math.round(Math.sin(t * 4 + i * 2));
      Gfx.shadow(ctx, ax + spr.width * 1.5, 143, spr.width * 2.6, 6);
      if (h.glow > 0) {
        a.sil = a.sil || Gfx.silhouette(spr, a.beam);
        ctx.globalAlpha = 0.6 * h.glow;
        ctx.drawImage(a.sil, ax - 3, ay - 3, spr.width * 3 + 6, spr.height * 3 + 6);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(spr, ax, ay, spr.width * 3, spr.height * 3);
    });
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
    // Final attack: one beam per rebel, then Crouton's rainbow laser
    if (this.beam > 0) {
      this.allies.forEach((a, i) => {
        const x0 = a.x + Sprites[a.sprite].width * 1.5;
        const k = Math.min(1, this.beam * 4);
        for (const [w, c] of [[7, a.beam], [3, '#fff']]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w + Math.sin(t * 40 + i);
          ctx.beginPath();
          ctx.moveTo(x0, 100);
          ctx.lineTo(lerp(x0, 300, k), lerp(100, a.ty, k));
          ctx.stroke();
        }
      });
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
    if (this.dark > 0) Gfx.rect(ctx, 0, 0, W, H, `rgba(0,0,0,${this.dark})`);
    if (this.danger) {
      // Red frame pulsing with the heartbeat
      const a = (this.critical ? 0.55 : 0.3) * clamp(this.beatT / (this.critical ? 0.7 : 1.1), 0.15, 1);
      for (let i = 0; i < 4; i++) {
        const c = `rgba(255,20,20,${a * (1 - i / 4)})`;
        Gfx.rect(ctx, 0, i * 4, W, 4, c);
        Gfx.rect(ctx, i * 4, 0, 4, H, c);
        Gfx.rect(ctx, W - 4 - i * 4, 0, 4, H, c);
      }
    }
    // Info boxes
    this.drawHpBox(ctx, 10, 10, 'IMMORTAN ROUILLE', 'Nv.99', b, true);
    // Crouton's box leaves room for the rebels during the final attack
    if (!this.allies.length) this.drawHpBox(ctx, 198, 104, CONFIG.heroName, 'Nv.42', h, true);
    if (this.defMult > 1) Font.draw(ctx, 'DÉF ▼', 150, 54, { color: '#3ab7ff', shadow: '#000' });
    if (this.enraged) Font.draw(ctx, 'FURIE ▲', 96, 54, { color: '#ff3b3b', shadow: '#000' });
    if (this.paralyzed) {
      Gfx.rect(ctx, 204, 132, 22, 9, '#d4a017');
      Font.draw(ctx, 'PAR', 207, 133, { color: '#120e1c' });
    }
    // Empty text box when idle
    if (!UI.active) Gfx.panel(ctx, 6, 146, W - 12, 50);
  }
}
