/*
 * Graphics helpers: sprite building from pixel maps, procedural tiles,
 * particles, screen shake, flashes and banners.
 */
const Gfx = (() => {
  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return c;
  }

  /** Build a canvas from rows of palette characters ('.' = transparent). */
  function fromMap(rows, palette) {
    const h = rows.length;
    const w = Math.max(...rows.map((r) => r.length));
    const c = canvas(w, h);
    const x = c.getContext('2d');
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) {
        const col = palette[row[i]];
        if (col) {
          x.fillStyle = col;
          x.fillRect(i, y, 1, 1);
        }
      }
    });
    return c;
  }

  /** Mirror 8-char half rows into 16-char symmetric rows. */
  function mirrorHalf(rows) {
    return rows.map((r) => r + [...r].reverse().join(''));
  }

  /** Apply single-pixel patches [[x, y, char], ...] to string rows. */
  function patch(rows, patches) {
    const out = rows.map((r) => [...r]);
    patches.forEach(([x, y, ch]) => { if (out[y]) out[y][x] = ch; });
    return out.map((r) => r.join(''));
  }

  /** Shift a column range up by one pixel from row `from` (walk animation). */
  function liftCols(rows, c0, c1, from) {
    const src = rows.map((r) => [...r]);
    const out = rows.map((r) => [...r]);
    const last = out.length - 1;
    for (let x = c0; x <= c1; x++) {
      for (let y = from; y <= last; y++) {
        const v = src[y][x];
        // keep the pixel above the lifted segment if the segment has a hole there
        out[y - 1][x] = v !== '.' ? v : y === from ? src[y - 1][x] : '.';
      }
      out[last][x] = '.';
    }
    return out.map((r) => r.join(''));
  }

  function flipH(src) {
    const c = canvas(src.width, src.height);
    const x = c.getContext('2d');
    x.translate(src.width, 0);
    x.scale(-1, 1);
    x.drawImage(src, 0, 0);
    return c;
  }

  /** White silhouette of a sprite (hit flash). */
  function silhouette(src, color = '#fff') {
    const c = canvas(src.width, src.height);
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** Pokémon-style window: dark outline, light border, panel. */
  function panel(ctx, x, y, w, h, opts = {}) {
    const bg = opts.bg || '#fbf7ef';
    const border = opts.border || '#3b3355';
    rect(ctx, x, y, w, h, '#120e1c');
    rect(ctx, x + 1, y + 1, w - 2, h - 2, border);
    rect(ctx, x + 3, y + 3, w - 6, h - 6, opts.inner || '#9a8fc0');
    rect(ctx, x + 4, y + 4, w - 8, h - 8, bg);
  }

  function shadow(ctx, x, y, w = 10, h = 3) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(Math.round(x), Math.round(y), w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return { canvas, fromMap, mirrorHalf, patch, liftCols, flipH, silhouette, rect, panel, shadow };
})();

/* ------------------------------------------------------------------ */
/* Effects: particles, shake, flash, floating texts and banners        */
/* ------------------------------------------------------------------ */
const FX = {
  parts: [],
  texts: [],
  shakeT: 0,
  shakeAmp: 0,
  flashT: 0,
  flashMax: 0,
  flashColor: '#fff',
  banner: null,

  reset() {
    this.parts = [];
    this.texts = [];
    this.shakeT = 0;
    this.flashT = 0;
    this.banner = null;
  },
  /** Particle in screen coordinates. */
  add(p) {
    this.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 0.6, size: 1, drag: 0 }, p, { t: 0 }));
  },
  burst(x, y, n, colors, opts = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(opts.minSpeed || 20, opts.speed || 90);
      this.add({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - (opts.up || 0),
        g: opts.g === undefined ? 120 : opts.g,
        life: rand(0.35, opts.life || 0.9),
        size: opts.size || (Math.random() < 0.3 ? 2 : 1),
        color: Array.isArray(colors) ? pick(colors) : colors,
        drag: opts.drag || 0,
      });
    }
  },
  sparks(x, y, n = 18) {
    this.burst(x, y, n, ['#fff6a0', '#ffd23f', '#ff9f1c', '#ffffff'], { speed: 140, g: 260, life: 0.6 });
  },
  confetti(n = 6) {
    for (let i = 0; i < n; i++) {
      this.add({
        x: rand(0, W), y: -4, vx: rand(-20, 20), vy: rand(30, 70), g: 20, life: 6,
        size: 2, color: pick(RAINBOW), confetti: true, ph: rand(0, 6),
      });
    }
  },
  shake(amp = 3, time = 0.3) {
    this.shakeAmp = Math.max(this.shakeAmp * (this.shakeT > 0 ? 1 : 0), amp);
    this.shakeT = Math.max(this.shakeT, time);
  },
  flash(color = '#fff', time = 0.25) {
    this.flashColor = color;
    this.flashT = this.flashMax = time;
  },
  floatText(text, x, y, opts = {}) {
    this.texts.push({ text, x, y, t: 0, life: opts.life || 1.1, color: opts.color || '#fff', scale: opts.scale || 1, rainbow: opts.rainbow });
  },
  /** Big centered message; life in seconds. */
  showBanner(text, opts = {}) {
    this.banner = { text, t: 0, life: opts.life || 1.5, color: opts.color || '#fff', bg: opts.bg || 'rgba(20,10,30,0.85)', scale: opts.scale || 2, rainbow: opts.rainbow, sub: opts.sub, y: opts.y || 90 };
  },
  update(dt) {
    this.parts.forEach((p) => {
      p.t += dt;
      p.vy += p.g * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.confetti) p.x += Math.sin(p.t * 5 + p.ph) * 0.6;
    });
    this.parts = this.parts.filter((p) => p.t < p.life && p.y < H + 10);
    this.texts.forEach((t) => (t.t += dt));
    this.texts = this.texts.filter((t) => t.t < t.life);
    if (this.shakeT > 0) this.shakeT -= dt;
    if (this.flashT > 0) this.flashT -= dt;
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.life) this.banner = null;
    }
  },
  shakeOffset() {
    if (this.shakeT <= 0) return [0, 0];
    const a = this.shakeAmp * Math.min(1, this.shakeT * 4);
    return [Math.round(rand(-a, a)), Math.round(rand(-a, a))];
  },
  drawParticles(ctx) {
    this.parts.forEach((p) => {
      const fade = p.t / p.life;
      if (fade > 0.8 && Math.floor(p.t * 30) % 2) return;
      ctx.fillStyle = p.color;
      const s = p.confetti ? (Math.sin(p.t * 8 + p.ph) > 0 ? 2 : 1) : p.size;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), s, p.confetti ? 2 : p.size);
    });
    this.texts.forEach((t) => {
      const y = t.y - t.t * 22;
      if (t.t > t.life * 0.75 && Math.floor(t.t * 20) % 2) return;
      Font.draw(ctx, t.text, t.x, Math.round(y), { align: 'center', color: t.color, scale: t.scale, shadow: '#000', rainbow: t.rainbow });
    });
  },
  drawOverlay(ctx) {
    if (this.banner) {
      const b = this.banner;
      const k = Math.min(1, b.t * 6, (b.life - b.t) * 6);
      const lines = b.text.split('\n');
      const lh = 11 * b.scale;
      const h = lines.length * lh + 3 * b.scale + (b.sub ? 16 : 0);
      ctx.globalAlpha = Math.max(0, k);
      Gfx.rect(ctx, 0, b.y - h / 2 - 4, W, h + 8, b.bg);
      lines.forEach((l, i) => Font.draw(ctx, l, W / 2, b.y - h / 2 + 2 + i * lh, { align: 'center', scale: b.scale, color: b.color, shadow: '#000', rainbow: b.rainbow }));
      if (b.sub) Font.draw(ctx, b.sub, W / 2, b.y + h / 2 - 10, { align: 'center', color: '#fff', shadow: '#000' });
      ctx.globalAlpha = 1;
    }
    if (this.flashT > 0) {
      ctx.globalAlpha = Math.max(0, this.flashT / this.flashMax);
      Gfx.rect(ctx, 0, 0, W, H, this.flashColor);
      ctx.globalAlpha = 1;
    }
  },
};
