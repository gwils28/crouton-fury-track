/*
 * Roller derby oval track shared by SAS 3 and the bonus match.
 * Room-local coordinates (drawn at y = PLAY_Y). Counter-clockwise on screen
 * means the parametric angle decreases, so "progress" is the negated, unwrapped angle.
 */
const TRACK = {
  c: { x: 192, y: 88 },
  outer: { rx: 182, ry: 86 },
  inner: { rx: 106, ry: 34 },
  mid: { rx: 144, ry: 58 }, // reference ellipse for angles and lanes

  /** Normalised ellipse radius of a point. */
  k(x, y, e) {
    return Math.hypot((x - this.c.x) / e.rx, (y - this.c.y) / e.ry);
  },
  angleOf(x, y) {
    return Math.atan2((y - this.c.y) / this.mid.ry, (x - this.c.x) / this.mid.rx);
  },
  /** Lane of a point: 1 on the middle line, about 0.85 inside, 1.15 outside. */
  laneOf(x, y) {
    return this.k(x, y, this.mid);
  },
  /** Point at a given progress (radians, counter-clockwise) and lane. */
  posAt(prog, lane = 1) {
    const a = -prog;
    return { x: this.c.x + Math.cos(a) * this.mid.rx * lane, y: this.c.y + Math.sin(a) * this.mid.ry * lane };
  },

  /** Keep a skater (x, y, vx, vy) between the inner and outer rails. */
  confine(p) {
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
        if (Math.abs(vn) > 70 && !p.quiet) { SFX.bonk(); FX.shake(1, 0.1); }
        p.vx -= vn * nx * 1.3;
        p.vy -= vn * ny * 1.3;
      }
    };
    fix({ rx: this.outer.rx - 6, ry: this.outer.ry - 6 }, true);
    fix({ rx: this.inner.rx + 5, ry: this.inner.ry + 5 }, false);
  },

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
  },

  /** Arena floor, cheering crowd, track surface, infield (rainbow logo unless `infield` draws something else), jammer line and arrows. */
  draw(ctx, t, crowd, cheer = 1, infield = null) {
    const { x: cx, y: cy } = this.c;
    Gfx.rect(ctx, 0, 0, W, PLAY_H, '#231a2e');
    for (let y = 0; y < PLAY_H; y += 8) Gfx.rect(ctx, 0, y, W, 1, '#2a2036');
    crowd.forEach((s) => {
      const b = Math.round(Math.abs(Math.sin(t * 4 * cheer + s.ph)) * 2);
      Gfx.rect(ctx, s.x, s.y - b, 3, 4, s.col);
      Gfx.rect(ctx, s.x + 0.5, s.y - 3 - b, 2, 2, '#d39a6a');
      if (cheer > 1 && Math.sin(t * 8 + s.ph) > 0.6) Gfx.rect(ctx, s.x - 1, s.y - 5 - b, 1, 2, '#d39a6a');
    });
    const ell = (e, fill, stroke, lw = 1) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, e.rx, e.ry, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };
    const o = this.outer;
    const n = this.inner;
    ell({ rx: o.rx + 3, ry: o.ry + 3 }, '#ffe14d');
    ell(o, '#5a5560');
    ell({ rx: o.rx - 2, ry: o.ry - 2 }, '#6d6874');
    ell({ rx: (o.rx + n.rx) / 2, ry: (o.ry + n.ry) / 2 }, null, 'rgba(255,255,255,0.12)');
    ell({ rx: n.rx + 2, ry: n.ry + 2 }, '#ff3b3b');
    ell(n, '#2a1d3a');
    // Infield decor: rainbow arc logo by default
    if (infield) infield(ctx, cx, cy);
    else RAINBOW.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 22, 40 - i * 3, 22 - i * 3, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    });
    // Start / finish line (jammer line) at the bottom straight
    for (let i = 0; i < 26; i++) {
      const yy = cy + n.ry + 4 + i * 2;
      if (yy > cy + o.ry - 2) break;
      Gfx.rect(ctx, 160, yy, 2, 2, i % 2 ? '#fff' : '#111');
      Gfx.rect(ctx, 162, yy, 2, 2, i % 2 ? '#111' : '#fff');
    }
    // Direction arrows
    [[cx + 144, cy, '▲'], [cx - 144, cy, '▼'], [cx, cy - 60, '◀'], [cx + 40, cy + 60, '▶']].forEach(([ax, ay, g]) => {
      Font.draw(ctx, g, ax, ay - 3, { align: 'center', color: 'rgba(255,255,255,0.35)' });
    });
  },
};
