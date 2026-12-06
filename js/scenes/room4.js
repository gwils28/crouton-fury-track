/* SAS 4 : L'Atelier Clandestin des Locks & Boulons (timing gauge, 4 bolts). */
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

class Room4 extends TopDownRoom {
  constructor() {
    super('SAS 4 : L\'ATELIER DES LOCKS & BOULONS', [
      '###########EE###########',
      '#ww........,,.......wwB#',
      '#..........,,..........#',
      '#B.........,,.........B#',
      '#..........,,..........#',
      '#w.........,,.........w#',
      '#w.........,,.........w#',
      '#..........,,..........#',
      '#..........,,..........#',
      '#B.........,,.........B#',
      '###########dd###########',
    ]);
    this.hud = true;
    this.player = new Player(192, 150, true);
    this.player.dir = 'up';
    this.fixed = false;
    this.elevOpen = 0; // 0..1 animation
    this.bot = new Entity({
      x: 192, y: 44, hw: 8, hh: 5, range: 24, promptY: 30,
      render: (ctx, e) => {
        Gfx.shadow(ctx, e.x, e.y, 16, 4);
        const spr = this.fixed ? Sprites.botFixed : Sprites.botBroken;
        const shake = !this.fixed && Math.floor(e.t * 8) % 7 === 0 ? 1 : 0;
        ctx.drawImage(spr, Math.round(e.x - 8 + shake), Math.round(e.y - 20));
        if (!this.fixed && Math.random() < 0.05) FX.add({ x: e.x + rand(-4, 4), y: e.y + PLAY_Y - 22, vy: -15, life: 0.9, size: 2, color: '#666' });
        if (!this.fixed && Math.random() < 0.03) FX.sparks(e.x + rand(-6, 6), e.y + PLAY_Y - 10, 4);
      },
      bubble: true, bubbleY: 34,
      interact: () => this.talkBot(),
    });
    this.entities.push(this.bot);
    this.exit = { x: 176, y: 0, w: 32, h: 20, active: false, once: true, fn: () => this.leave() };
    this.triggers.push(this.exit);
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.6);
      await UI.say("L'Atelier Clandestin des Locks & Boulons. Un vieux BRICOLO-BOT en panne bloque l'ascenseur de la salle du trône.");
    });
  }

  decorate(x) {
    Font.draw(x, 'LOCKS & BOULONS', 24, 4, { color: '#3ab7ff' });
    Font.draw(x, 'ASCENSEUR', 216, 4, { color: '#ffe14d' });
    // Tool rack silhouettes
    for (let i = 0; i < 5; i++) {
      Gfx.rect(x, 300 + i * 12, 3, 2, 10, '#c0c8d0');
      Gfx.rect(x, 299 + i * 12, 2, 4, 3, '#c0c8d0');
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

  async talkBot() {
    const sp = { speaker: 'BRICOLO-BOT' };
    if (this.fixed) {
      await UI.say('BIP BOUP ! L\'ascenseur est ouvert. Va déboulonner le tyran !', sp);
      return;
    }
    this.bot.bubble = false;
    await UI.say(['BZZ... krrr... b-b-boulons... desserrés... sys-tème... en... vrac...', '(Il faut resserrer ses 4 boulons principaux pour le redémarrer !)'], sp);
    await UI.say('Appuie sur ESPACE / A quand le curseur passe dans la zone VERTE. Quatre fois de suite !');
    await UI.open(new BoltGauge());
    this.fixed = true;
    FX.flash('#39ff14', 0.3);
    SFX.pickup();
    await Game.wait(0.4);
    await UI.say(['BZZZT ! Alignement chaotique-bienveillant restauré !', 'Prends cette 4e relique et va déboulonner le tyran !'], sp);
    await UI.open(new RelicModal(4));
    // The bot rolls aside and the elevator opens
    for (let i = 0; i < 20; i++) { this.bot.x -= 2; await Game.wait(0.02); }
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
