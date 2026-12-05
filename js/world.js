/*
 * Top-down world: the player (Crouton), generic entities and the tile-map
 * room base class shared by rooms 1, 2, 4 and 5.
 * Coordinates are room-local (0..384 x 0..176); the room is drawn at y = PLAY_Y.
 */

class Player {
  constructor(x, y, skates = false) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.dir = 'down';
    this.skates = skates;
    this.anim = 0;
    this.trailT = 0;
    this.stepT = 0;
    this.boost = 0; // seconds of rainbow boost left
    this.slow = 0; // seconds of oil slowdown left
    this.visible = true;
    this.hue = 0;
  }
  get maxSpeed() {
    let s = this.skates ? 100 : 46;
    if (this.boost > 0) s *= 1.6;
    if (this.slow > 0) s *= 0.45;
    return s;
  }
  get speed() { return Math.hypot(this.vx, this.vy); }

  update(dt, room, control) {
    const d = control ? Input.dir() : { x: 0, y: 0 };
    this.boost = Math.max(0, this.boost - dt);
    this.slow = Math.max(0, this.slow - dt);
    const max = this.maxSpeed;
    if (!this.skates) {
      this.vx = d.x * max;
      this.vy = d.y * max;
    } else {
      // Skating: smooth acceleration and a long glide when releasing the stick.
      const k = d.x || d.y ? 7 : 1.8;
      const f = Math.min(1, k * dt);
      this.vx += (d.x * max - this.vx) * f;
      this.vy += (d.y * max - this.vy) * f;
      if (Math.abs(this.vx) < 2 && !d.x) this.vx = 0;
      if (Math.abs(this.vy) < 2 && !d.y) this.vy = 0;
    }
    if (d.x || d.y) {
      if (Math.abs(d.x) > Math.abs(d.y) + 0.01) this.dir = d.x > 0 ? 'right' : 'left';
      else this.dir = d.y > 0 ? 'down' : 'up';
    }
    room.moveEntity(this, this.vx * dt, this.vy * dt);

    const sp = this.speed;
    if (sp > 5) {
      this.anim += dt * (this.skates ? 5 : 8);
      this.stepT -= dt;
      if (this.stepT <= 0) {
        if (this.skates) { SFX.glide(); this.stepT = 0.32; } else { SFX.step(); this.stepT = 0.28; }
      }
    } else {
      this.anim = 0;
    }
    // Rainbow trail behind the skates
    if (this.skates && sp > 30) {
      this.trailT -= dt;
      while (this.trailT <= 0) {
        this.trailT += this.boost > 0 ? 0.012 : 0.025;
        this.hue = (this.hue + 1) % RAINBOW.length;
        FX.add({
          x: this.x + rand(-3, 3), y: this.y + PLAY_Y - 1 + rand(-1, 1),
          vx: -this.vx * 0.15 + rand(-6, 6), vy: -this.vy * 0.15 + rand(-6, 2),
          life: this.boost > 0 ? 0.7 : 0.45, size: this.boost > 0 ? 2 : 1, color: RAINBOW[this.hue],
        });
      }
    }
  }

  frame() {
    const set = this.skates ? Sprites.crouton.skate : Sprites.crouton.walk;
    const frames = set[this.dir];
    return frames[this.speed > 5 ? Math.floor(this.anim) % 4 : 0];
  }

  draw(ctx) {
    if (!this.visible) return;
    Gfx.shadow(ctx, this.x, this.y, 11, 4);
    ctx.drawImage(this.frame(), Math.round(this.x - 8), Math.round(this.y - 20));
  }
}

/** Generic entity with a solid footprint and an optional interaction. */
class Entity {
  constructor(opts) {
    Object.assign(this, { x: 0, y: 0, hw: 6, hh: 4, solid: true, range: 20, bubble: false, t: 0 }, opts);
  }
  update(dt) { this.t += dt; if (this.onUpdate) this.onUpdate(dt); }
  draw(ctx) {
    if (this.render) return this.render(ctx, this);
    const spr = Array.isArray(this.sprite) ? this.sprite[Math.floor(this.t * 2) % this.sprite.length] : this.sprite;
    if (!spr) return;
    Gfx.shadow(ctx, this.x, this.y, 12, 4);
    ctx.drawImage(spr, Math.round(this.x - spr.width / 2), Math.round(this.y - spr.height));
  }
  drawBubble(ctx) {
    if (!this.bubble) return;
    const by = Math.round(this.y - (this.bubbleY || 30) + Math.sin(this.t * 5) * 1.5);
    Gfx.rect(ctx, this.x - 5, by, 11, 11, '#120e1c');
    Gfx.rect(ctx, this.x - 4, by + 1, 9, 9, '#ffffff');
    Gfx.rect(ctx, this.x - 1, by + 11, 3, 2, '#120e1c');
    Font.draw(ctx, '!', this.x - 2, by + 2, { color: '#e0242c' });
  }
}

const SOLID = new Set(['#', '=', '|', 'C', 'B', 'D', 'd', 'T', 'w', 'b', 'P', 'E', ' ']);

class TopDownRoom {
  constructor(title, map) {
    this.title = title;
    this.map = map.map((r) => [...r]);
    this.rows = this.map.length;
    this.cols = this.map[0].length;
    this.entities = [];
    this.triggers = [];
    this.player = null;
    this.t = 0;
    this.control = true;
    this.dirty = true;
    this.layer = Gfx.canvas(this.cols * TILE, this.rows * TILE);
  }

  // ---- Map helpers ----
  tile(c, r) {
    if (r < 0 || c < 0 || r >= this.rows || c >= this.cols) return '#';
    return this.map[r][c];
  }
  setTile(c, r, ch) { this.map[r][c] = ch; this.dirty = true; }
  solidAt(px, py) { return SOLID.has(this.tile(Math.floor(px / TILE), Math.floor(py / TILE))); }
  static center(c, r) { return { x: c * TILE + 8, y: r * TILE + 12 }; }

  blocked(x0, y0, x1, y1, self) {
    // The footprint is small (10x4), so corners + middle points are enough.
    for (const x of [x0, (x0 + x1) / 2, x1]) {
      for (const y of [y0, y1]) if (this.solidAt(x, y)) return true;
    }
    for (const e of this.entities) {
      if (!e.solid || e === self) continue;
      if (x1 > e.x - e.hw && x0 < e.x + e.hw && y1 > e.y - e.hh && y0 < e.y + e.hh) return true;
    }
    return false;
  }

  moveEntity(e, dx, dy) {
    const HW = 5;
    const HH = 4;
    if (dx) {
      const nx = e.x + dx;
      if (!this.blocked(nx - HW, e.y - HH, nx + HW, e.y, e)) e.x = nx;
      else { if (e.skates && Math.abs(e.vx) > 60) SFX.bonk(); e.vx = 0; }
    }
    if (dy) {
      const ny = e.y + dy;
      if (!this.blocked(e.x - HW, ny - HH, e.x + HW, ny, e)) e.y = ny;
      else { if (e.skates && Math.abs(e.vy) > 60) SFX.bonk(); e.vy = 0; }
    }
  }

  // ---- Scripting ----
  async run(fn) {
    if (this.busy) return;
    this.busy = true;
    this.control = false;
    try { await fn(); } finally { this.busy = false; this.control = true; }
  }

  interactable() {
    const p = this.player;
    const fx = { left: -1, right: 1 }[p.dir] || 0;
    const fy = { up: -1, down: 1 }[p.dir] || 0;
    const px = p.x + fx * 7;
    const py = p.y - 4 + fy * 7;
    let best = null;
    let bd = 1e9;
    this.entities.forEach((e) => {
      if (!e.interact || e.disabled) return;
      const d = Math.hypot((e.ix ?? e.x) - px, (e.iy ?? e.y - 4) - py);
      if (d < e.range && d < bd) { best = e; bd = d; }
    });
    return best;
  }

  // ---- Loop ----
  update(dt, blocked) {
    this.t += dt;
    this.entities.forEach((e) => e.update(dt));
    const canControl = !blocked && this.control;
    if (this.player) this.player.update(dt, this, canControl);
    if (!canControl || !this.player) return;
    const target = this.interactable();
    if (target && Input.pressed('a')) {
      Input.consume('a');
      this.run(() => target.interact());
      return;
    }
    for (const tr of this.triggers) {
      if (!tr.active) continue;
      const p = this.player;
      if (p.x > tr.x && p.x < tr.x + tr.w && p.y > tr.y && p.y < tr.y + tr.h) {
        if (tr.once) tr.active = false;
        this.run(() => tr.fn());
        return;
      }
    }
  }

  renderLayer() {
    const x = this.layer.getContext('2d');
    x.clearRect(0, 0, this.layer.width, this.layer.height);
    const wallish = (ch) => ch === '#';
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.map[r][c];
        const px = c * TILE;
        const py = r * TILE;
        const v = (c * 7 + r * 13 + ((c * r) % 5)) % 4;
        const floor = this.floorTile ? this.floorTile(c, r, v) : Tiles.floor(v);
        switch (ch) {
          case '#':
            x.drawImage(r < this.rows - 1 && !wallish(this.map[r + 1][c]) ? Tiles.wallFace(v) : Tiles.wallTop(v), px, py);
            break;
          case ',': x.drawImage(Tiles.grate(), px, py); break;
          case '=': case '|': x.drawImage(Tiles.bars(), px, py); break;
          case 'C': x.drawImage(floor, px, py); x.drawImage(Tiles.crate(), px, py); break;
          case 'B': x.drawImage(floor, px, py); x.drawImage(Tiles.barrel(), px, py); break;
          case 'D': case 'd': x.drawImage(Tiles.door(false), px, py); break;
          case 'o': x.drawImage(Tiles.door(true), px, py); break;
          case 'T': x.drawImage(floor, px, py); x.drawImage(Tiles.terminal(), px, py); break;
          case '_': x.drawImage(Tiles.carpet(), px, py); break;
          case 'w': x.drawImage(floor, px, py); x.drawImage(Tiles.bench(), px, py); break;
          case 'b': x.drawImage(floor, px, py); x.drawImage(Tiles.bed(), px, py); break;
          case 'P': x.drawImage(floor, px, py); x.drawImage(Tiles.pillar(), px, py); break;
          case ' ': x.fillStyle = '#000'; x.fillRect(px, py, TILE, TILE); break;
          default: x.drawImage(floor, px, py);
        }
      }
    }
    if (this.decorate) this.decorate(x);
    this.dirty = false;
  }

  draw(ctx) {
    if (this.dirty) this.renderLayer();
    ctx.save();
    ctx.translate(0, PLAY_Y);
    ctx.drawImage(this.layer, 0, 0);
    this.drawGround && this.drawGround(ctx);
    // Toxic barrels glow
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      if (this.map[r][c] === 'B' && Math.sin(this.t * 3 + c + r) > 0.3) Gfx.rect(ctx, c * TILE + 5, r * TILE + 2, 5, 1, '#d4ffb0');
    }
    const list = this.entities.concat(this.player ? [this.player] : []);
    list.sort((a, b) => a.y - b.y).forEach((e) => e.draw(ctx));
    this.entities.forEach((e) => e.drawBubble && e.drawBubble(ctx));
    this.drawAbove && this.drawAbove(ctx);
    // Interaction prompt
    if (this.player && this.control && !UI.active) {
      const e = this.interactable();
      if (e) {
        const label = Input.device === 'keyboard' ? 'ESPACE' : 'A';
        const w = Font.width(label) + 6;
        const bx = Math.round((e.ix ?? e.x) - w / 2);
        const by = Math.round((e.iy ?? e.y) - (e.promptY || 34) + Math.sin(this.t * 6));
        Gfx.rect(ctx, bx, by, w, 11, '#120e1c');
        Gfx.rect(ctx, bx + 1, by + 1, w - 2, 9, '#ffe14d');
        Font.draw(ctx, label, bx + 3, by + 2, { color: '#120e1c' });
      }
    }
    ctx.restore();
  }
}
