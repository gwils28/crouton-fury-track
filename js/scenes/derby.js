/*
 * BONUS STAGE: a roller derby match, player vs computer (unlocked after the story).
 *
 * Simplified rules (the essentials):
 * - Each team has 1 jammer (star on the helmet) and 2 blockers. The player controls her team's jammer.
 * - Everyone skates counter-clockwise. Blockers skate together in the "pack".
 * - A jammer's first pass through the pack scores nothing. The first jammer out becomes LEAD JAMMER
 *   and may call the jam off (button B).
 * - After that, each lap she gains on an opposing blocker scores 1 point.
 * - A hip check (button A) knocks opponents aside. A match is 3 jams (plus one overtime jam if tied).
 */

const DERBY = {
  jams: 3,
  jamTime: 45, // seconds per jam
  packSpeed: 0.34, // pack pace in radians of track per second (about 37 px/s)
};

const DERBY_CHARS = [
  { id: 'crouton', name: 'CROUTON', spd: 4, agi: 4, pow: 3, desc: 'La légende des Terres Désolées : équilibrée et redoutable.' },
  { id: 'paillette', name: 'PAILLETTE', spd: 5, agi: 3, pow: 2, desc: 'Rapide comme une paillette au vent, mais légère.' },
  { id: 'mecano', name: 'LE MÉCANO', spd: 3, agi: 5, pow: 3, desc: 'Vire, freine et accélère en un éclair.' },
  { id: 'bot', name: 'BRICOLO-BOT', spd: 3, agi: 2, pow: 5, desc: 'Lourd à lancer, mais ses hip checks font trembler la piste.' },
];

const DERBY_LEVELS = [
  { name: 'RECRUE', color: '#3ddc84', desc: 'Les War Boys débutent : idéal pour apprendre.', jammer: 78, blocker: 50, hit: 0.15, stun: 0.35, think: 0.9, callOff: 0, jamHit: 0 },
  { name: 'TITULAIRE', color: '#ffe14d', desc: 'Un vrai match, serré et équilibré.', jammer: 94, blocker: 66, hit: 0.45, stun: 0.5, think: 0.45, callOff: 2, jamHit: 0.3 },
  { name: 'LÉGENDE', color: '#ff3b3b', desc: 'Les War Boys ne font aucun cadeau !', jammer: 104, blocker: 76, hit: 0.75, stun: 0.6, think: 0.2, callOff: 1, jamHit: 0.7 },
];

const TEAM_NAMES = ['LA MEUTE', 'WAR BOYS'];
const TEAM_COLORS = ['#b685ff', '#ff6b6b'];
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Unlock flag for the bonus stage, kept in the browser between visits. */
const Bonus = {
  key: 'crouton-fury-track.bonus',
  mem: false,
  get unlocked() {
    try { return this.mem || localStorage.getItem(this.key) === '1'; } catch (e) { return this.mem; }
  },
  unlock() {
    const was = this.unlocked;
    this.mem = true;
    try { localStorage.setItem(this.key, '1'); } catch (e) { /* private mode: memory only */ }
    return !was;
  },
};

class DerbySkater {
  constructor(opts) {
    Object.assign(this, {
      x: 0, y: 0, vx: 0, vy: 0, dir: 'right', anim: 0, stun: 0, dash: 0, dashCd: 0,
      prog: 0, lastA: 0, quiet: true, passedAll: false, bracing: false, think: 0, laneGoal: 1,
    }, opts);
    this.scored = new Map();
  }
  get mass() { return 1 + this.power * 0.15 + (this.bracing ? 0.8 : 0); }
  get lane() { return TRACK.laneOf(this.x, this.y); }
  get speed() { return Math.hypot(this.vx, this.vy); }

  place(prog, lane) {
    const p = TRACK.posAt(prog, lane);
    this.x = p.x;
    this.y = p.y;
    this.vx = this.vy = 0;
    this.prog = prog;
    this.lastA = TRACK.angleOf(p.x, p.y);
    this.stun = this.dash = this.dashCd = 0;
    this.dir = 'right';
  }
  /** Unit vector pointing counter-clockwise along the track at the skater's position. */
  forward() {
    const l = clamp(this.lane, 0.8, 1.2);
    const a = TRACK.posAt(this.prog, l);
    const b = TRACK.posAt(this.prog + 0.05, l);
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  }
  hipCheck(dir) {
    if (this.dashCd > 0 || this.stun > 0) return false;
    let d = dir;
    if (!d) d = this.speed > 10 ? { x: this.vx / this.speed, y: this.vy / this.speed } : this.forward();
    this.vx = d.x * this.maxSpeed * 1.9;
    this.vy = d.y * this.maxSpeed * 1.9;
    this.dash = 0.25;
    this.dashCd = 1.1;
    SFX.boost();
    return true;
  }
  /** d: desired unit direction (or null), mul: fraction of the max speed. */
  move(dt, d, mul = 1) {
    this.dash = Math.max(0, this.dash - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.stun > 0) {
      this.stun -= dt;
      this.vx *= 1 - Math.min(1, 2.5 * dt);
      this.vy *= 1 - Math.min(1, 2.5 * dt);
    } else if (this.dash <= 0) {
      const max = this.maxSpeed * mul;
      const has = d && (d.x || d.y);
      const f = Math.min(1, (has ? this.accel : 1.5) * dt);
      this.vx += ((has ? d.x : 0) * max - this.vx) * f;
      this.vy += ((has ? d.y : 0) * max - this.vy) * f;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    TRACK.confine(this);
    const a = TRACK.angleOf(this.x, this.y);
    this.prog -= wrapAngle(a - this.lastA);
    this.lastA = a;
    const sp = this.speed;
    if (sp > 8) {
      this.anim += dt * 5;
      if (Math.abs(this.vx) > Math.abs(this.vy)) this.dir = this.vx > 0 ? 'right' : 'left';
      else this.dir = this.vy > 0 ? 'down' : 'up';
    } else this.anim = 0;
  }

  draw(ctx, t, match) {
    Gfx.shadow(ctx, this.x, this.y, 11, 4);
    if (this.isPlayer) {
      ctx.strokeStyle = Math.floor(t * 4) % 2 ? '#ffe14d' : '#ff9f1c';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(this.x, this.y, 10, 5, 0, 0, 7); ctx.stroke();
    }
    const blink = this.stun > 0 && Math.floor(t * 16) % 2;
    if (!blink) {
      if (this.char.id === 'bot') {
        const bob = this.speed > 8 ? Math.round(Math.abs(Math.sin(this.anim * 3))) : 0;
        ctx.drawImage(Sprites.botFixed, Math.round(this.x - 8), Math.round(this.y - 21 - bob));
        Gfx.rect(ctx, this.x - 6, this.y - 1, 3, 2, '#ffdd33');
        Gfx.rect(ctx, this.x + 3, this.y - 1, 3, 2, '#ffdd33');
      } else {
        const set = Sprites.derby[this.char.id][this.dir];
        ctx.drawImage(set[this.speed > 8 ? Math.floor(this.anim) % 4 : 0], Math.round(this.x - 8), Math.round(this.y - 20));
      }
    }
    if (this.dash > 0) FX.add({ x: this.x + rand(-4, 4), y: this.y + PLAY_Y - rand(2, 14), vx: -this.vx * 0.2, vy: -this.vy * 0.2, life: 0.3, size: 2, color: '#ffffff' });
    if (this.role === 'jammer') {
      Font.draw(ctx, '★', this.x, this.y - 29, { align: 'center', color: '#ffe14d', shadow: '#000' });
      if (match.lead === this && Math.floor(t * 3) % 2 === 0) {
        Font.draw(ctx, 'LEAD', this.x, this.y - 38, { align: 'center', color: '#3ddc84', shadow: '#000' });
      }
    }
    if (this.stun > 0) {
      for (let i = 0; i < 3; i++) {
        const a = t * 8 + (i * Math.PI * 2) / 3;
        Gfx.rect(ctx, this.x + Math.cos(a) * 7, this.y - 23 + Math.sin(a) * 2, 2, 2, '#ffe14d');
      }
    }
  }
}

/** Between-jam scoreboard. */
class DerbyScoreCard {
  constructor(match, title) { this.m = match; this.title = title; this.t = 0; }
  update(dt) {
    this.t += dt;
    if (this.t > 0.8 && confirmPressed()) { SFX.confirm(); UI.close(this); }
  }
  draw(ctx) {
    const m = this.m;
    ctx.fillStyle = 'rgba(10,6,20,0.7)';
    ctx.fillRect(0, 0, W, H);
    Gfx.panel(ctx, 52, 40, W - 104, 120, { bg: '#2a2236', inner: '#ffe14d', border: '#5a4a20' });
    Font.draw(ctx, this.title, W / 2, 50, { align: 'center', scale: 2, color: '#ffe14d', shadow: '#000' });
    Font.draw(ctx, TEAM_NAMES[0], 120, 78, { align: 'center', color: TEAM_COLORS[0] });
    Font.draw(ctx, TEAM_NAMES[1], W - 120, 78, { align: 'center', color: TEAM_COLORS[1] });
    Font.draw(ctx, String(m.score[0]), 120, 90, { align: 'center', scale: 3, color: '#fff', shadow: '#000' });
    Font.draw(ctx, String(m.score[1]), W - 120, 90, { align: 'center', scale: 3, color: '#fff', shadow: '#000' });
    Font.draw(ctx, '-', W / 2, 92, { align: 'center', scale: 2, color: '#c8c0e0' });
    Font.draw(ctx, `Ce jam : +${m.jamPts[0]}  /  +${m.jamPts[1]}`, W / 2, 122, { align: 'center', color: '#c8c0e0' });
    if (this.t > 0.8 && Math.floor(this.t * 2.5) % 2 === 0) {
      Font.draw(ctx, '(ESPACE / A : jam suivant)', W / 2, 142, { align: 'center', color: '#9be7ff' });
    }
  }
}

class DerbyScene {
  constructor() {
    this.t = 0;
    this.hud = false;
    this.pausable = true;
    this.state = 'select'; // select | level | rules | countdown | jam | between | end
    this.charSel = 0;
    this.lvlSel = 0;
    this.endSel = 0;
    this.crowd = TRACK.makeCrowd();
    this.skaters = [];
    this.score = [0, 0];
    this.jamPts = [0, 0];
    this.jam = 0;
    this.lead = null;
    this.packProg = 0;
    this.jamT = 0;
  }
  get level() { return DERBY_LEVELS[this.lvlSel]; }
  get player() { return this.jammers[0]; }

  enter() { Audio8.music.play('derby'); }

  help() {
    switch (this.state) {
      case 'select': return Input.touchMode ? 'Touche une patineuse, puis C\'EST PARTI' : '◀ ▶ : choisir   ESPACE : valider   X : retour';
      case 'level': return Input.touchMode ? 'Touche un niveau' : '▲ ▼ : choisir   ESPACE : valider   X : retour';
      case 'rules': return Input.touchMode ? 'Touche l\'écran pour le coup d\'envoi' : 'ESPACE : coup d\'envoi   X : retour';
      case 'end': return Input.touchMode ? 'Touche un bouton' : '◀ ▶ : choisir   ESPACE : valider';
      default:
        return Input.touchMode ? 'CROIX : patiner   A : hip check   B : stopper le jam' : 'FLÈCHES : patiner  ESPACE : hip check  X : stopper (LEAD)';
    }
  }

  // ---------------- Menus ----------------
  cardRect(i) { return { x: 8 + i * 93, y: 30, w: 88, h: 118 }; }
  goBtn() { return { x: W / 2 - 66, y: 172, w: 132, h: 16 }; }
  lvlRect(i) { return { x: 40, y: 42 + i * 44, w: W - 80, h: 38 }; }
  endBtns() {
    const list = [
      { label: 'Revanche', fn: () => this.startMatch() },
      { label: 'Changer d\'équipe', fn: () => { this.state = 'select'; } },
      { label: 'Quitter', fn: () => Game.goto('title') },
    ].map((b) => ({ ...b, y: 176, w: Font.width(b.label) + 16, h: 14 }));
    // Centre the row of buttons
    let x = (W - list.reduce((a, b) => a + b.w, 0) - 12 * (list.length - 1)) / 2;
    list.forEach((b) => { b.x = Math.round(x); x += b.w + 12; });
    return list;
  }

  updateMenus() {
    if (this.state === 'select') {
      if (Input.pressed('left')) { this.charSel = (this.charSel + 3) % 4; SFX.select(); }
      if (Input.pressed('right')) { this.charSel = (this.charSel + 1) % 4; SFX.select(); }
      for (let i = 0; i < 4; i++) {
        const r = this.cardRect(i);
        if (Input.tapIn(r.x, r.y, r.w, r.h)) { this.charSel = i; SFX.select(); }
      }
      const g = this.goBtn();
      if (Input.pressed('a') || Input.tapIn(g.x, g.y, g.w, g.h)) { SFX.confirm(); this.state = 'level'; return; }
      if (Input.pressed('b')) { SFX.cancel(); Game.goto('title'); }
    } else if (this.state === 'level') {
      if (Input.pressed('up')) { this.lvlSel = (this.lvlSel + 2) % 3; SFX.select(); }
      if (Input.pressed('down')) { this.lvlSel = (this.lvlSel + 1) % 3; SFX.select(); }
      for (let i = 0; i < 3; i++) {
        const r = this.lvlRect(i);
        if (Input.tapIn(r.x, r.y, r.w, r.h)) { this.lvlSel = i; SFX.confirm(); this.state = 'rules'; return; }
      }
      if (Input.pressed('a')) { SFX.confirm(); this.state = 'rules'; return; }
      if (Input.pressed('b')) { SFX.cancel(); this.state = 'select'; }
    } else if (this.state === 'rules') {
      if (Input.pressed('a') || Input.anyTap()) { SFX.confirm(); this.startMatch(); return; }
      if (Input.pressed('b')) { SFX.cancel(); this.state = 'level'; }
    } else if (this.state === 'end') {
      if (this.t - this.endT < 1.5) return;
      const bs = this.endBtns();
      if (Input.pressed('left')) { this.endSel = (this.endSel + 2) % 3; SFX.select(); }
      if (Input.pressed('right')) { this.endSel = (this.endSel + 1) % 3; SFX.select(); }
      for (let i = 0; i < 3; i++) {
        const b = bs[i];
        if (Input.tapIn(b.x, b.y - 2, b.w, b.h + 2)) { SFX.confirm(); return b.fn(); }
      }
      if (Input.pressed('a')) { SFX.confirm(); bs[this.endSel].fn(); }
    }
  }

  // ---------------- Match flow ----------------
  startMatch() {
    this.score = [0, 0];
    this.jam = 0;
    this.overtime = false;
    this.endSel = 0;
    this.nextJam();
  }

  setupJam() {
    const me = DERBY_CHARS[this.charSel];
    const lv = this.level;
    const mates = DERBY_CHARS.filter((c) => c !== me).slice(0, 2);
    const skaterStats = (c) => ({ maxSpeed: 76 + c.spd * 8, accel: 3 + c.agi * 1.1, power: c.pow });
    const warboy = { id: 'warboy', name: 'WAR BOY' };
    const P = -Math.PI / 2 - 0.22; // jammer line
    this.packProg = P + 0.57;
    const jm = new DerbySkater({ team: 0, role: 'jammer', char: me, isPlayer: true, name: me.name, ...skaterStats(me) });
    const jc = new DerbySkater({ team: 1, role: 'jammer', char: warboy, name: 'MAX-NITRO', maxSpeed: lv.jammer, accel: 6, power: 3 });
    jm.place(P, 0.92);
    jc.place(P, 1.1);
    const blockers = [
      new DerbySkater({ team: 0, role: 'blocker', char: mates[0], name: mates[0].name, maxSpeed: 68, accel: 6, power: mates[0].pow, slot: -0.06, slotLane: 0.9, laneOff: 0 }),
      new DerbySkater({ team: 1, role: 'blocker', char: warboy, name: 'WAR BOY', maxSpeed: lv.blocker, accel: 6, power: 3, slot: -0.02, slotLane: 1.1, laneOff: 0 }),
      new DerbySkater({ team: 0, role: 'blocker', char: mates[1], name: mates[1].name, maxSpeed: 68, accel: 6, power: mates[1].pow, slot: 0.04, slotLane: 1.1, laneOff: 0.14 }),
      new DerbySkater({ team: 1, role: 'blocker', char: warboy, name: 'WAR BOY', maxSpeed: lv.blocker, accel: 6, power: 3, slot: 0.07, slotLane: 0.9, laneOff: -0.14 }),
    ];
    blockers.forEach((b) => b.place(this.packProg + b.slot, b.slotLane));
    this.jammers = [jm, jc];
    this.blockers = blockers;
    this.skaters = [jm, jc, ...blockers];
    this.lead = null;
    this.jamPts = [0, 0];
    this.jamT = DERBY.jamTime;
    this.beepSec = -1;
    this.elapsed = 0;
  }

  async nextJam() {
    const tok = Game.token;
    this.jam++;
    this.setupJam();
    this.state = 'countdown';
    const label = this.overtime ? 'JAM DE PROLONGATION !' : `JAM ${this.jam} / ${DERBY.jams}`;
    FX.showBanner(label, { scale: 2, rainbow: true, life: 1.4, sub: this.jam === 1 ? 'Tu es la JAMMEUSE à l\'anneau jaune !' : null });
    await Game.wait(1.6);
    if (tok !== Game.token) return;
    for (const n of ['3', '2', '1']) {
      FX.showBanner(n, { scale: 4, life: 0.6, color: '#ffe14d' });
      SFX.beep(false);
      await Game.wait(0.6);
      if (tok !== Game.token) return;
    }
    SFX.whistle(1);
    SFX.crowd();
    FX.showBanner('JAM !', { scale: 4, life: 0.7, rainbow: true });
    this.state = 'jam';
  }

  async endJam(reason) {
    if (this.state !== 'jam') return;
    const tok = Game.token;
    this.state = 'between';
    SFX.whistle(4);
    FX.showBanner(reason === 'call' ? 'JAM ARRÊTÉ PAR LA LEAD !' : 'FIN DU JAM !', { scale: 2, color: '#ffe14d', life: 1.6 });
    await Game.wait(1.8);
    if (tok !== Game.token) return;
    const last = this.jam >= DERBY.jams;
    if (last && this.score[0] === this.score[1] && !this.overtime) {
      this.overtime = true;
      await UI.open(new DerbyScoreCard(this, 'ÉGALITÉ !'));
      if (tok !== Game.token) return;
      return this.nextJam();
    }
    if (!last) {
      await UI.open(new DerbyScoreCard(this, `FIN DU JAM ${this.jam}`));
      if (tok !== Game.token) return;
      return this.nextJam();
    }
    this.finish();
  }

  finish() {
    this.state = 'end';
    this.endT = this.t;
    const [a, b] = this.score;
    if (a > b) {
      SFX.fanfare();
      SFX.crowd();
      FX.flash('#fff', 0.4);
      for (let i = 0; i < 8; i++) FX.confetti(10);
    } else if (a < b) {
      SFX.error();
    } else {
      SFX.relic();
    }
  }

  callOff(team) {
    if (this.lead !== this.jammers[team]) return;
    this.endJam('call');
  }

  // ---------------- AI ----------------
  /** Point on the track and the steering toward it, with a pace along the pack. */
  steer(s, targetProg, lane, pace) {
    const rel = wrapAngle(targetProg - s.prog);
    const tp = TRACK.posAt(s.prog + rel, lane);
    const dx = tp.x - s.x;
    const dy = tp.y - s.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fw = s.forward();
    const gain = Math.min(s.maxSpeed, dist * 4);
    const vx = (dx / dist) * gain + fw.x * pace;
    const vy = (dy / dist) * gain + fw.y * pace;
    const l = Math.hypot(vx, vy) || 1;
    return { d: { x: vx / l, y: vy / l }, mul: Math.min(1, l / s.maxSpeed), dist };
  }

  blockerAI(b, dt) {
    const J = this.jammers[1 - b.team];
    const rel = wrapAngle(J.prog - this.packProg);
    const engaged = rel > -1.1 && rel < 0.55;
    const packPx = DERBY.packSpeed * 110;
    let res;
    if (engaged) {
      const off = clamp(rel + 0.2, -0.55, 0.65);
      res = this.steer(b, this.packProg + off, clamp(J.lane + b.laneOff, 0.82, 1.18), packPx);
    } else {
      res = this.steer(b, this.packProg + b.slot, b.slotLane, packPx);
    }
    const dj = Math.hypot(J.x - b.x, (J.y - b.y) * 1.5);
    b.bracing = engaged && dj < 34;
    // Hip check the opposing jammer when she is right there
    const chance = b.team === 1 ? this.level.hit : 0.4;
    if (engaged && dj < 16 && J.stun <= 0 && Math.random() < chance * dt * 3) {
      const l = dj || 1;
      b.hipCheck({ x: (J.x - b.x) / l, y: (J.y - b.y) / l });
    }
    return res;
  }

  jammerAI(j, dt) {
    const lv = this.level;
    const opps = this.blockers.filter((b) => b.team !== j.team);
    j.think -= dt;
    if (j.think <= 0) {
      j.think = lv.think;
      let best = j.laneGoal;
      let bestCost = 1e9;
      [0.86, 1.0, 1.14].forEach((lane) => {
        let cost = Math.abs(lane - j.lane) * 0.3;
        opps.forEach((b) => {
          const ahead = wrapAngle(b.prog - j.prog);
          if (ahead > 0 && ahead < 0.7) cost += (0.7 - ahead) * Math.max(0, 0.2 - Math.abs(b.lane - lane)) * 20;
        });
        if (cost < bestCost) { bestCost = cost; best = lane; }
      });
      j.laneGoal = best;
    }
    // Hip check a blocker in the way
    if (lv.jamHit > 0) {
      const wall = opps.find((b) => {
        const ahead = wrapAngle(b.prog - j.prog);
        return ahead > 0 && ahead < 0.15 && Math.hypot(b.x - j.x, (b.y - j.y) * 1.5) < 16;
      });
      if (wall && Math.random() < lv.jamHit * dt * 4) j.hipCheck();
    }
    // Call the jam off when ahead by at least lv.callOff points (0 = never)
    if (this.lead === j && lv.callOff > 0) {
      const me = this.jammers[1 - j.team];
      const ahead = this.jamPts[j.team] - this.jamPts[1 - j.team];
      const threat = me.passedAll && wrapAngle(me.prog - this.packProg) > -0.8 && wrapAngle(me.prog - this.packProg) < -0.15;
      if (ahead >= lv.callOff && (this.jamT < 15 || threat)) this.callOff(j.team);
    }
    return this.steer(j, j.prog + 0.35, j.laneGoal, 0);
  }

  // ---------------- Physics and scoring ----------------
  collide(a, b) {
    const dx = b.x - a.x;
    const dy = (b.y - a.y) * 1.5;
    const d = Math.hypot(dx, dy);
    const R = 12;
    if (d >= R || d < 0.01) return;
    const nx = dx / d;
    const ny = dy / d;
    const ma = a.mass;
    const mb = b.mass;
    const o = R - d;
    a.x -= (nx * o * mb) / (ma + mb);
    a.y -= (ny * o * mb) / (ma + mb) / 1.5;
    b.x += (nx * o * ma) / (ma + mb);
    b.y += (ny * o * ma) / (ma + mb) / 1.5;
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vn < 0) {
      const j = (-1.2 * vn) / (1 / ma + 1 / mb);
      a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
      b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
      if (vn < -50) SFX.bonk();
    }
    [[a, b, 1], [b, a, -1]].forEach(([h, v, sgn]) => {
      if (h.dash <= 0 || h.team === v.team || v.stun > 0) return;
      h.dash = 0;
      const cpuHit = h.team === 1;
      v.stun = cpuHit ? this.level.stun : 0.4 + h.power * 0.12;
      const k = (160 * h.mass) / v.mass;
      v.vx += nx * sgn * k;
      v.vy += ny * sgn * k;
      SFX.bigHit();
      FX.shake(3, 0.25);
      FX.burst(v.x, v.y + PLAY_Y - 10, 14, ['#ffe14d', '#ffffff', TEAM_COLORS[h.team]], { speed: 90 });
      FX.floatText(v.isPlayer ? 'OUILLE !' : 'BAM !', v.x, v.y + PLAY_Y - 30, { color: v.isPlayer ? '#ff3b3b' : '#ffe14d' });
    });
  }

  scoring() {
    this.jammers.forEach((J) => {
      if (!J.passedAll && this.blockers.every((b) => J.prog - b.prog > 0.05)) {
        J.passedAll = true;
        if (!this.lead) {
          this.lead = J;
          SFX.relic();
          FX.showBanner(`★ LEAD JAMMER : ${J.name} ★`, {
            scale: 1, life: 1.8, y: 60, color: TEAM_COLORS[J.team],
            sub: J.isPlayer ? 'Tu peux arrêter le jam quand tu veux (B / X) !' : null,
          });
        } else {
          FX.floatText('PASSAGE INITIAL', J.x, J.y + PLAY_Y - 34, { color: '#c8c0e0' });
        }
      }
      if (!J.passedAll) return;
      this.blockers.forEach((b) => {
        if (b.team === J.team) return;
        const n = Math.floor((J.prog - b.prog) / (Math.PI * 2));
        const prev = J.scored.get(b) || 0;
        if (n > prev) {
          J.scored.set(b, n);
          const pts = n - prev;
          this.score[J.team] += pts;
          this.jamPts[J.team] += pts;
          if (J.team === 0) SFX.sparkle(); else SFX.beep(false);
          FX.floatText(`+${pts}`, J.x, J.y + PLAY_Y - 34, { color: TEAM_COLORS[J.team], scale: 2 });
        }
      });
    });
  }

  updateJam(dt) {
    this.elapsed += dt;
    this.jamT -= dt;
    this.packProg += DERBY.packSpeed * dt;
    const me = this.player;
    if (Input.pressed('a')) me.hipCheck();
    if (Input.pressed('b')) {
      if (this.lead === me) this.callOff(0);
      else FX.floatText('Seule la LEAD peut arrêter le jam', me.x, me.y + PLAY_Y - 34, { color: '#c8c0e0' });
    }
    this.skaters.forEach((s) => {
      if (s.isPlayer) return s.move(dt, Input.dir(), 1);
      const r = s.role === 'jammer' ? this.jammerAI(s, dt) : this.blockerAI(s, dt);
      s.move(dt, r.d, r.mul);
    });
    for (let i = 0; i < this.skaters.length; i++) {
      for (let j = i + 1; j < this.skaters.length; j++) this.collide(this.skaters[i], this.skaters[j]);
    }
    this.skaters.forEach((s) => TRACK.confine(s));
    this.scoring();
    const sec = Math.ceil(this.jamT);
    if (this.jamT <= 5 && sec !== this.beepSec && sec > 0) { this.beepSec = sec; SFX.beep(false); }
    if (this.jamT <= 0) this.endJam('time');
  }

  update(dt, blocked) {
    this.t += dt;
    if (this.state === 'jam' && !blocked) return this.updateJam(dt);
    if (this.state === 'countdown' || this.state === 'between') {
      // Skaters glide to a stop between jams
      this.skaters.forEach((s) => s.move(dt, null, 0));
      return;
    }
    if (!blocked) this.updateMenus();
  }

  // ---------------- Drawing ----------------
  draw(ctx) {
    ctx.save();
    ctx.translate(0, PLAY_Y);
    TRACK.draw(ctx, this.t, this.crowd, this.state === 'jam' ? 2 : 1);
    if (this.skaters.length && this.state !== 'select' && this.state !== 'level' && this.state !== 'rules') this.drawMatch(ctx);
    ctx.restore();
    this.drawTopBar(ctx);
    if (this.state === 'select') this.drawSelect(ctx);
    if (this.state === 'level') this.drawLevel(ctx);
    if (this.state === 'rules') this.drawRules(ctx);
    if (this.state === 'end') this.drawEnd(ctx);
  }

  drawMatch(ctx) {
    const { x: cx, y: cy } = TRACK.c;
    // Pack zone: a light band where the blockers play
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, TRACK.mid.rx, TRACK.mid.ry, 0, -(this.packProg + 0.65), -(this.packProg - 0.55));
    ctx.stroke();
    ctx.lineWidth = 1;
    // Infield: jam clock and lead jammer
    const left = Math.max(0, this.jamT);
    const clock = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    Font.draw(ctx, this.overtime && this.jam > DERBY.jams ? 'PROLONGATION' : `JAM ${this.jam}/${DERBY.jams}`, cx, cy - 26, { align: 'center', color: '#c8c0e0', shadow: '#000' });
    Font.draw(ctx, clock, cx, cy - 16, { align: 'center', scale: 2, color: left < 6 ? '#ff3b3b' : '#ffffff', shadow: '#000' });
    const lead = this.lead ? `★ LEAD : ${this.lead.name}` : '★ LEAD : personne';
    Font.draw(ctx, lead, cx, cy + 2, { align: 'center', color: this.lead ? TEAM_COLORS[this.lead.team] : '#8a84a0', shadow: '#000' });
    [...this.skaters].sort((a, b) => a.y - b.y).forEach((s) => s.draw(ctx, this.t, this));
  }

  drawTopBar(ctx) {
    Gfx.rect(ctx, 0, 0, W, PLAY_Y - 1, '#120e1c');
    Gfx.rect(ctx, 0, PLAY_Y - 1, W, 1, '#3b3355');
    if (!this.skaters.length || ['select', 'level', 'rules'].includes(this.state)) {
      Font.draw(ctx, '★ STAGE BONUS : MATCH DE ROLLER DERBY ★', W / 2, 5, { align: 'center', rainbow: true });
      return;
    }
    Font.draw(ctx, TEAM_NAMES[0], 6, 5, { color: TEAM_COLORS[0] });
    Font.draw(ctx, String(this.score[0]), 66, 2, { scale: 2, color: '#ffffff' });
    Font.draw(ctx, String(this.score[1]), W - 66, 2, { scale: 2, color: '#ffffff', align: 'right' });
    Font.draw(ctx, TEAM_NAMES[1], W - 6, 5, { align: 'right', color: TEAM_COLORS[1] });
    Font.draw(ctx, `Niveau ${this.level.name}`, W / 2, 5, { align: 'center', color: this.level.color });
  }

  drawCharIcon(ctx, c, x, y, s = 2) {
    if (c.id === 'bot') ctx.drawImage(Sprites.botFixed, x - 8 * s, y - 20 * s, 16 * s, 20 * s);
    else ctx.drawImage(Sprites.derby[c.id].down[Math.floor(this.t * 4) % 4], x - 8 * s, y - 20 * s, 16 * s, 20 * s);
  }

  drawSelect(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.82)';
    ctx.fillRect(0, PLAY_Y, W, PLAY_H + 8);
    Font.draw(ctx, 'CHOISIS TA JAMMEUSE', W / 2, 21, { align: 'center', color: '#ffe14d', shadow: '#000' });
    DERBY_CHARS.forEach((c, i) => {
      const r = this.cardRect(i);
      const on = i === this.charSel;
      Gfx.panel(ctx, r.x, r.y + 2, r.w, r.h, { bg: on ? '#3b2a5a' : '#221a32', inner: on ? '#ffe14d' : '#5a4a7a', border: '#120e1c' });
      const bob = on ? Math.round(Math.sin(this.t * 6) * 2) : 0;
      Gfx.shadow(ctx, r.x + r.w / 2, r.y + 54, 16, 4);
      this.drawCharIcon(ctx, c, r.x + r.w / 2, r.y + 54 + bob);
      Font.draw(ctx, c.name, r.x + r.w / 2, r.y + 62, { align: 'center', color: on ? '#ffe14d' : '#ffffff' });
      [['VIT', c.spd], ['AGI', c.agi], ['PUI', c.pow]].forEach(([lab, v], k) => {
        const yy = r.y + 78 + k * 12;
        Font.draw(ctx, lab, r.x + 8, yy, { color: '#c8c0e0' });
        for (let p = 0; p < 5; p++) Gfx.rect(ctx, r.x + 32 + p * 10, yy, 8, 7, p < v ? RAINBOW[k * 2] : '#3b3355');
      });
    });
    Font.draw(ctx, DERBY_CHARS[this.charSel].desc, W / 2, 156, { align: 'center', color: '#e8e0f8' });
    const g = this.goBtn();
    Gfx.rect(ctx, g.x, g.y, g.w, g.h, Math.floor(this.t * 3) % 2 ? '#ffe14d' : '#ffb03a');
    Font.draw(ctx, 'C\'EST PARTI ! ▶', W / 2, g.y + 4, { align: 'center', color: '#120e1c' });
  }

  drawLevel(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.82)';
    ctx.fillRect(0, PLAY_Y, W, PLAY_H + 8);
    Font.draw(ctx, 'NIVEAU DES WAR BOYS', W / 2, 24, { align: 'center', scale: 2, color: '#ffe14d', shadow: '#000' });
    DERBY_LEVELS.forEach((l, i) => {
      const r = this.lvlRect(i);
      const on = i === this.lvlSel;
      Gfx.panel(ctx, r.x, r.y, r.w, r.h, { bg: on ? '#3b2a5a' : '#221a32', inner: on ? l.color : '#5a4a7a', border: '#120e1c' });
      if (on) Font.draw(ctx, '▶', r.x + 10, r.y + 15, { color: l.color });
      Font.draw(ctx, `${'★'.repeat(i + 1)} ${l.name}`, r.x + 24, r.y + 7, { scale: 2, color: l.color, shadow: '#000' });
      Font.draw(ctx, l.desc, r.x + 24, r.y + 25, { color: '#e8e0f8' });
    });
    Font.draw(ctx, 'Le niveau Légende est vraiment coriace !', W / 2, 178, { align: 'center', color: '#8a84a0' });
  }

  drawRules(ctx) {
    ctx.fillStyle = 'rgba(10,6,20,0.85)';
    ctx.fillRect(0, PLAY_Y, W, PLAY_H + 8);
    Gfx.panel(ctx, 14, 22, W - 28, 172, { bg: '#2a2236', inner: '#ff9f1c', border: '#5a3a10' });
    Font.draw(ctx, 'LES RÈGLES (VERSION EXPRESS)', W / 2, 30, { align: 'center', color: '#ffe14d' });
    const me = DERBY_CHARS[this.charSel];
    const lines = [
      [`★ Tu joues ${me.name}, la JAMMEUSE (étoile, anneau jaune).`, '#ffffff'],
      ['  Tes 2 bloqueuses gênent la jammeuse adverse.', '#c8c0e0'],
      ['• On patine dans le sens ANTI-HORAIRE.', '#ffffff'],
      ['• 1er passage à travers le pack : 0 point.', '#ffffff'],
      ['  La 1re jammeuse sortie devient LEAD.', '#3ddc84'],
      ['• Ensuite : +1 point par bloqueuse adverse doublée,', '#ffffff'],
      ['  à chaque nouveau tour.', '#ffffff'],
      [Input.touchMode ? '• A : HIP CHECK (bouscule !)   B : la LEAD stoppe le jam' : '• ESPACE : HIP CHECK   X : la LEAD stoppe le jam', '#ffe14d'],
      [`• ${DERBY.jams} jams de ${DERBY.jamTime} s : le plus de points gagne !`, '#ffffff'],
    ];
    lines.forEach(([l, c], i) => Font.draw(ctx, l, 26, 46 + i * 14, { color: c }));
    if (Math.floor(this.t * 2.5) % 2 === 0) {
      Font.draw(ctx, Input.touchMode ? '(Touche l\'écran : coup d\'envoi !)' : '(ESPACE / A : coup d\'envoi !)', W / 2, 178, { align: 'center', color: '#9be7ff' });
    }
  }

  drawEnd(ctx) {
    const [a, b] = this.score;
    ctx.fillStyle = 'rgba(10,6,20,0.9)';
    ctx.fillRect(0, PLAY_Y, W, PLAY_H + 8);
    let title;
    let sub;
    if (a > b) {
      title = 'VICTOIRE DE LA MEUTE !';
      sub = this.lvlSel === 2 ? 'LÉGENDE DU TRACK ! Les War Boys sont K.O. !' : 'Essaie le niveau supérieur !';
      if (Math.random() < 0.3) FX.confetti(1);
    } else if (a < b) {
      title = 'LES WAR BOYS GAGNENT...';
      sub = 'Prends ta revanche, la Meute ne lâche rien !';
    } else {
      title = 'MATCH NUL !';
      sub = 'Une égalité parfaite, quel suspense !';
    }
    Font.draw(ctx, title, W / 2, 34, { align: 'center', scale: 2, rainbow: a > b, color: a < b ? '#ff6b6b' : '#ffe14d', shadow: '#000' });
    Font.draw(ctx, TEAM_NAMES[0], 110, 66, { align: 'center', color: TEAM_COLORS[0] });
    Font.draw(ctx, TEAM_NAMES[1], W - 110, 66, { align: 'center', color: TEAM_COLORS[1] });
    Font.draw(ctx, String(a), 110, 80, { align: 'center', scale: 4, color: '#fff', shadow: '#000' });
    Font.draw(ctx, String(b), W - 110, 80, { align: 'center', scale: 4, color: '#fff', shadow: '#000' });
    const jump = a > b ? Math.abs(Math.sin(this.t * 5)) * 6 : 0;
    this.drawCharIcon(ctx, DERBY_CHARS[this.charSel], W / 2, 130 - jump);
    Font.draw(ctx, sub, W / 2, 150, { align: 'center', color: '#e8e0f8' });
    if (this.t - this.endT > 1.5) {
      this.endBtns().forEach((bt, i) => {
        const on = i === this.endSel;
        Gfx.rect(ctx, bt.x, bt.y - 2, bt.w, bt.h + 2, on ? '#ffe14d' : '#3b3355');
        Font.draw(ctx, bt.label, bt.x + bt.w / 2, bt.y + 1, { align: 'center', color: on ? '#120e1c' : '#c8c0e0' });
      });
    }
  }
}
