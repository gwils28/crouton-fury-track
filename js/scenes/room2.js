/* SAS 2 : Le Couloir des War Boys (stealth + digicode). */

class Guard extends Entity {
  constructor(room, points, phase = 0) {
    super({ x: points[0].x, y: points[0].y, hw: 6, hh: 4, solid: false });
    this.room = room;
    this.points = points;
    this.target = 1;
    this.angle = Math.atan2(points[1].y - points[0].y, points[1].x - points[0].x);
    this.wait = phase;
    this.looks = [];
    this.speed = 40;
    this.anim = 0;
    this.alert = 0;
  }
  get sight() { return [64, 46, 0][this.room.sleepy]; }
  get eye() { return { x: this.x, y: this.y - 10 }; }

  update(dt) {
    this.t += dt;
    this.alert = Math.max(0, this.alert - dt);
    if (this.room.sleepy >= 2 || this.room.frozen) return;
    const spd = this.speed * (this.room.sleepy ? 0.75 : 1);
    if (this.wait > 0) {
      this.wait -= dt;
      // Look around while waiting
      if (this.looks.length) {
        const target = this.looks[0].a;
        this.angle = turn(this.angle, target, dt * 4);
        this.looks[0].t -= dt;
        if (this.looks[0].t <= 0) this.looks.shift();
      }
      return;
    }
    const p = this.points[this.target];
    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) {
      this.target = (this.target + 1) % this.points.length;
      this.looks = [{ a: 0, t: 0.8 }, { a: Math.PI, t: 0.8 }];
      this.wait = 1.8;
      return;
    }
    this.angle = turn(this.angle, Math.atan2(dy, dx), dt * 6);
    const step = Math.min(d, spd * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.anim += dt * 6;
  }
  dirName() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    if (Math.abs(c) > Math.abs(s)) return c > 0 ? 'right' : 'left';
    return s > 0 ? 'down' : 'up';
  }
  /** Rays of the vision cone, stopped by walls and crates. */
  conePoints() {
    const e = this.eye;
    const pts = [e];
    const half = 0.5;
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = this.angle - half + (2 * half * i) / n;
      let r = 0;
      while (r < this.sight) {
        const px = e.x + Math.cos(a) * r;
        const py = e.y + Math.sin(a) * r;
        if (this.room.solidAt(px, py)) break;
        r += 3;
      }
      pts.push({ x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r });
    }
    return pts;
  }
  sees(px, py) {
    if (this.room.sleepy >= 2) return false;
    const e = this.eye;
    const dx = px - e.x;
    const dy = py - e.y;
    const d = Math.hypot(dx, dy);
    if (d > this.sight) return false;
    let da = Math.atan2(dy, dx) - this.angle;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) > 0.5) return false;
    for (let r = 0; r < d; r += 3) {
      if (this.room.solidAt(e.x + (dx / d) * r, e.y + (dy / d) * r)) return false;
    }
    return true;
  }
  draw(ctx) {
    const moving = this.wait <= 0 && this.room.sleepy < 2 && !this.room.frozen;
    const frames = Sprites.guard[this.dirName()];
    Gfx.shadow(ctx, this.x, this.y, 11, 4);
    ctx.drawImage(frames[moving ? Math.floor(this.anim) % 4 : 0], Math.round(this.x - 8), Math.round(this.y - 20));
    if (this.alert > 0) {
      Font.draw(ctx, '!', this.x, this.y - 32, { align: 'center', scale: 2, color: '#ff3b3b', shadow: '#000' });
    }
    if (this.room.sleepy >= 2) {
      const z = (this.t * 0.7) % 1;
      Font.draw(ctx, 'z', this.x + 4 + z * 6, this.y - 24 - z * 10, { color: '#9be7ff' });
      Font.draw(ctx, 'Z', this.x + 8 + ((z + 0.5) % 1) * 6, this.y - 28 - ((z + 0.5) % 1) * 10, { color: '#9be7ff' });
    }
  }
}

/** Rotate angle a toward b by at most `max` radians. */
function turn(a, b, max) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + clamp(d, -max, max);
}

class Room2 extends TopDownRoom {
  constructor() {
    super('SAS 2 : LE COULOIR DES WAR BOYS', [
      '########################',
      '#B....................B#',
      '#.........C.......C....#',
      '#.....C.......C........#',
      '#.........C...........T#',
      'd......................D',
      '#.........C............#',
      '#.....C.......C........#',
      '#.........C.......C....#',
      '#B....................B#',
      '########################',
    ]);
    this.hud = true;
    this.start = { x: 24, y: 92 };
    this.player = new Player(this.start.x, this.start.y, true);
    this.player.dir = 'right';
    this.sleepy = 0;
    this.catches = 0;
    this.solved = false;
    this.frozen = false;

    const c = (col, row) => ({ x: col * TILE + 8, y: row * TILE + 12 });
    this.guards = [
      new Guard(this, [c(8, 1), c(8, 9)], 0.2),
      new Guard(this, [c(12, 9), c(12, 1)], 2.6),
      new Guard(this, [c(16, 9), c(16, 1)], 1.4),
    ];
    this.entities.push(...this.guards);

    this.terminal = new Entity({
      x: 360, y: 76, solid: false, ix: 360, iy: 74, range: 22, promptY: 30,
      render: () => {},
      interact: () => this.useTerminal(),
    });
    this.entities.push(this.terminal);
    this.exit = { x: 366, y: 80, w: 30, h: 18, active: false, once: true, fn: () => Game.goto('room3') };
    this.triggers.push(this.exit);
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      this.frozen = true;
      await Game.wait(0.6);
      await UI.say([
        'Le Couloir des War Boys. Trois gardes patrouillent... Évite la LUMIÈRE ROUGE de leurs LAMPES !',
        'Cache-toi derrière les caisses. Le TERMINAL au fond du couloir ouvre la porte.',
      ]);
      this.frozen = false;
    });
  }

  decorate(x) {
    Font.draw(x, 'V8 ! V8 ! V8 !', 40, 4, { color: '#ff9f1c' });
    Font.draw(x, 'WAR BOYS ONLY', 230, 4, { color: '#ff3b3b' });
  }

  drawGround(ctx) {
    // Vision cones
    this.guards.forEach((g) => {
      if (this.sleepy >= 2) return;
      const pts = g.conePoints();
      ctx.fillStyle = g.alert > 0 ? 'rgba(255,20,20,0.5)' : 'rgba(255,40,40,0.24)';
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,90,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    // Terminal screen glow
    if (!this.solved && Math.floor(this.t * 2) % 2) Gfx.rect(ctx, 356, 67, 6, 1, '#d4ffb0');
  }

  update(dt, blocked) {
    super.update(dt, blocked);
    if (blocked || !this.control || this.frozen) return;
    const p = this.player;
    for (const g of this.guards) {
      if (g.sees(p.x, p.y - 6) || g.sees(p.x, p.y - 14)) {
        g.alert = 1.5;
        this.run(() => this.caught());
        return;
      }
    }
  }

  async caught() {
    this.frozen = true;
    this.catches++;
    SFX.alert();
    FX.flash('#ff0000', 0.35);
    FX.shake(3, 0.4);
    const subs = ['Retour au début du couloir !', 'Les War Boys te ramènent au départ !', 'Repli stratégique...'];
    FX.showBanner('UNE PATINEUSE QUEER\nEN LIBERTÉ ! ALERTE !', { scale: 2, color: '#ff3b3b', sub: pick(subs), life: 1.5, y: 80 });
    await Game.wait(1.4);
    const p = this.player;
    p.x = this.start.x;
    p.y = this.start.y;
    p.vx = p.vy = 0;
    p.dir = 'right';
    FX.burst(p.x, p.y + PLAY_Y - 8, 20, RAINBOW);
    this.frozen = false;
    if (this.catches === 3 && this.sleepy < 1) {
      this.sleepy = 1;
      await UI.say('Les War Boys bâillent... À force de crier, leur vigilance baisse ! (lampes moins puissantes)');
    } else if (this.catches === 6 && this.sleepy < 2) {
      this.sleepy = 2;
      await UI.say('Les War Boys se sont endormis debout. Zzz... Faufile-toi jusqu\'au terminal !');
    }
  }

  async useTerminal() {
    if (this.solved) return;
    this.frozen = true;
    const ok = await UI.open(
      new Keypad(
        [
          'Additionne la puissance de la meute pour ouvrir la porte :',
          '• Nombre de roues sur une paire de patins quad (les 2 pieds !)',
          '• Âge de la plus jeune recrue présente dans le salon',
          '• Nombre de lettres de ton glorieux nom : C-R-O-U-T-O-N',
        ],
        CONFIG.digicodeAnswer
      )
    );
    if (!ok) { this.frozen = false; return; }
    this.solved = true;
    SFX.door();
    FX.shake(3, 0.5);
    this.setTile(23, 5, 'o');
    FX.burst(23 * TILE + 8, 5 * TILE + PLAY_Y + 8, 20, ['#ffd23f', '#5a6074'], { speed: 70 });
    this.sleepy = 2; // the red lights go out: guards stop chasing once the door is open
    await UI.say('ACCÈS AUTORISÉ. Bienvenue, Meute. Les lampes rouges s\'éteignent. Il en reste une, par terre...');
    await UI.say("Ils me traquaient avec leur lumière. Maintenant, c'est moi qui éclaire.", { speaker: 'CROUTON' });
    await UI.open(new RelicModal(2));
    this.exit.active = true;
    this.frozen = false;
  }

  drawAbove(ctx) {
    if (this.exit.active && Math.floor(this.t * 3) % 2 === 0) Font.draw(ctx, '→', 352, 64, { color: '#ffe14d', scale: 2 });
  }
}
