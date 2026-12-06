/* SAS 4 : L'Atelier des Locks & Boulons: catch the runaway bolts, tighten them (timing gauge), then the bot pops the padlocks. */
const BOLT_COUNT = 4;

/** Stardew-like timing gauge: press A when the cursor is inside the green zone, BOLT_COUNT times in a row. */
class BoltGauge {
  constructor() {
    this.t = 0;
    this.base = Game.express ? 2 : 0; // bolts already tight at the start
    this.done = this.base; // bolts tightened in a row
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
    const base = [0.75, 0.95, 1.15, 1.3][Math.min(this.done - this.base, 3)];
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
      this.msg = this.done > this.base ? 'RATÉ ! Les boulons se desserrent...' : 'RATÉ ! Vise la zone verte !';
      this.msgT = 1.4;
      this.done = this.base;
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
    Font.draw(ctx, `est dans la zone VERTE, ${BOLT_COUNT - this.base} fois de suite !`, W / 2, 164, { align: 'center', color: '#c8c0e0' });
  }
}

const PADLOCKS = 3; // on the elevator doors

/** Padlock icon (12x14). */
function drawPadlock(ctx, x, y) {
  Gfx.rect(ctx, x + 2, y, 8, 2, '#c0c8d0');
  Gfx.rect(ctx, x + 2, y, 2, 6, '#c0c8d0');
  Gfx.rect(ctx, x + 8, y, 2, 6, '#c0c8d0');
  Gfx.rect(ctx, x, y + 5, 12, 9, '#120e1c');
  Gfx.rect(ctx, x + 1, y + 6, 10, 7, '#d4a017');
  Gfx.rect(ctx, x + 5, y + 8, 2, 3, '#120e1c');
}

class Room4 extends TopDownRoom {
  constructor() {
    super('SAS 4 : L\'ATELIER DES LOCKS & BOULONS', [
      '###########EE###########',
      '#ww........,,.......wwB#',
      '#..........,,..........#',
      '#..........,,..........#',
      '#.....ww...,,...ww.....#',
      '#..........,,.........w#',
      '#..........,,.........w#',
      '#....w.....,,....w.....#',
      '#..........,,..........#',
      '#B.........,,.........B#',
      '###########dd###########',
    ]);
    this.hud = true;
    this.player = new Player(192, 150, true);
    this.player.dir = 'up';
    this.stage = 'start'; // start -> chase -> bolts -> done
    this.caught = 0;
    this.padlocks = PADLOCKS; // still closed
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
  get fixed() { return this.stage === 'done'; }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.6);
      await UI.say("L'Atelier des Locks & Boulons, garage secret des MÉCANOS REBELLES. BRICOLO-BOT est en vrac, et 3 CADENAS bloquent l'ascenseur du trône !");
    });
  }

  help() {
    if (this.stage === 'start') return 'Va voir BRICOLO-BOT, devant l\'ascenseur';
    if (this.stage === 'chase') return 'Roule sur les BOULONS en fuite pour les attraper !';
    if (this.stage === 'bolts') return 'Rapporte les BOULONS à BRICOLO-BOT';
    return null;
  }

  decorate(x) {
    Font.draw(x, 'LOCKS & BOULONS', 24, 4, { color: '#ff5fa2' });
    Font.draw(x, 'GARAGE REBELLE', 216, 4, { color: '#3ab7ff' });
    // Tool rack silhouettes
    for (let i = 0; i < 5; i++) {
      Gfx.rect(x, 308 + i * 11, 3, 2, 10, '#c0c8d0');
      Gfx.rect(x, 307 + i * 11, 2, 4, 3, '#c0c8d0');
    }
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
    for (let i = 0; i < this.padlocks; i++) drawPadlock(ctx, 173 + i * 13, 2);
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
    return this.tightenBolts(sp);
  }

  async tightenBolts(sp) {
    await UI.say(`On revisse tout ! Appuie sur ESPACE / A quand le curseur passe dans la zone VERTE. ${Game.express ? 'Deux' : 'Quatre'} fois de suite !`);
    await UI.open(new BoltGauge());
    this.stage = 'done';
    FX.flash('#39ff14', 0.3);
    SFX.pickup();
    await Game.wait(0.4);
    await UI.say('BZZZT ! Alignement chaotique-bienveillant restauré ! Place aux LOCKS. Pas les tiennes, elles sont parfaites. Les CADENAS !', sp);
    while (this.padlocks > 0) {
      this.padlocks--;
      SFX.bolt();
      FX.shake(2, 0.2);
      FX.sparks(179 + this.padlocks * 13, PLAY_Y + 9, 24);
      await Game.wait(0.35);
    }
    await UI.say('Prends cette 4e relique et va déboulonner le tyran !', sp);
    await UI.open(new RelicModal(4));
    // The bot rolls aside, away from the player, and the elevator opens
    const side = this.player.x < this.bot.x ? 2 : -2;
    for (let i = 0; i < 22; i++) { this.bot.x += side; await Game.wait(0.02); }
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
