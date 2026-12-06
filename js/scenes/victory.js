/* Final victory screen: confetti, fanfare, the real-life gauntlet handover. */
class VictoryScene {
  constructor() {
    this.t = 0;
    this.hud = false;
    this.sel = 0;
    this.pausable = true;
  }
  enter() {
    Game.relics = 4;
    // Finishing the story unlocks the bonus derby match (remembered by the browser)
    if (Bonus.unlock()) {
      setTimeout(() => {
        if (Game.scene !== this) return;
        SFX.relic();
        FX.showBanner('★ STAGE BONUS DÉBLOQUÉ ! ★', { scale: 2, rainbow: true, life: 3, y: 92, sub: 'Un match de roller derby t\'attend !' });
      }, 2600);
    }
    SFX.fanfare();
    setTimeout(() => { if (Game.scene === this) Audio8.music.play('victory'); }, 2300);
    FX.flash('#fff', 0.6);
  }
  help() { return Input.touchMode ? 'Touche un bouton en bas de l\'écran' : '◀ ▶ : choisir   ESPACE : valider'; }
  buttons() {
    return [
      { label: 'Rejouer', x: 40, y: 186, w: 70, h: 13, fn: () => { Game.relics = 0; Game.goto('title'); } },
      { label: '★ Match bonus', x: 118, y: 186, w: 100, h: 13, fn: () => Game.goto('derby') },
      { label: 'Choisir une salle', x: 226, y: 186, w: 116, h: 13, fn: () => { const m = new PauseMenu(); m.mode = 'rooms'; UI.open(m); } },
    ];
  }
  update(dt, blocked) {
    this.t += dt;
    if (Math.random() < 0.5) FX.confetti(1);
    if (Math.random() < 0.04) {
      const x = rand(40, W - 40);
      const y = rand(20, 80);
      SFX.sparkle();
      FX.burst(x, y, 30, RAINBOW, { speed: 90, g: 60 });
    }
    if (blocked || this.t < 2) return;
    const bs = this.buttons();
    if (Input.pressed('left')) { this.sel = (this.sel + bs.length - 1) % bs.length; SFX.select(); }
    if (Input.pressed('right')) { this.sel = (this.sel + 1) % bs.length; SFX.select(); }
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      if (Input.tapIn(b.x, b.y - 2, b.w, b.h + 2)) { this.sel = i; SFX.confirm(); return b.fn(); }
    }
    if (Input.pressed('a')) { SFX.confirm(); bs[this.sel].fn(); }
  }
  draw(ctx) {
    const t = this.t;
    // Radiant rainbow background
    Gfx.rect(ctx, 0, 0, W, H, '#140a24');
    ctx.save();
    ctx.translate(W / 2, 96);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : RAINBOW[i % 6] + '22';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(300, -40 + Math.sin(t) * 10);
      ctx.lineTo(300, 40 - Math.sin(t) * 10);
      ctx.fill();
    }
    ctx.restore();
    Font.draw(ctx, 'VICTOIRE !', W / 2, 8, { align: 'center', scale: 4, rainbow: true, shadow: '#000', wave: 2 });
    Font.draw(ctx, 'LA CITADELLE EST LIBÉRÉE !', W / 2, 42, { align: 'center', scale: 2, color: '#ffe14d', shadow: '#b0142a' });
    // Gauntlet + orbiting relics + Crouton
    const gy = 64 + Math.round(Math.sin(t * 2) * 2);
    ctx.drawImage(Sprites.gauntlet, W / 2 - 24, gy, 48, 54);
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + (i * Math.PI) / 2;
      ctx.drawImage(Sprites.relic, Math.round(W / 2 - 6 + Math.cos(a) * 44), Math.round(gy + 22 + Math.sin(a) * 16));
    }
    const jump = Math.abs(Math.sin(t * 5)) * 6;
    ctx.drawImage(Sprites.crouton.skate.down[0], 90, 72 - jump, 32, 40);
    // Allies celebrating: the three rebel mechanics and the repaired Bricolo-Bot
    ctx.drawImage(Sprites.chunli[Math.floor(t * 4) % 2], 10, 70 - Math.abs(Math.sin(t * 5 + 2)) * 5, 40, 42);
    ctx.drawImage(Sprites.paillette[Math.floor(t * 4) % 2], 54, 66 - Math.abs(Math.sin(t * 5 + 0.8)) * 6, 32, 46);
    ctx.drawImage(Sprites.mechanic[Math.floor(t * 4) % 2], W - 136, 66 - Math.abs(Math.sin(t * 5 + 1.5)) * 6, 32, 46);
    ctx.drawImage(Sprites.botFixed, W - 100, 72 - Math.abs(Math.sin(t * 5 + 3)) * 4, 32, 40);
    // Final text
    const lines = [
      ['Crouton a vaincu Immortan Rouille et récupéré le légendaire', '#ffffff'],
      ['GANTELET MAGNÉTIQUE DES TERRES DÉSOLÉES !', 'rainbow'],
      ['Maître du Jeu, remets-lui l\'artefact final... et approche', '#ffffff'],
      ['tes 4 Reliques de ton poignet pour activer le pouvoir !', '#ffffff'],
    ];
    lines.forEach(([l, c], i) => {
      if (t < 0.6 + i * 0.5) return;
      Font.draw(ctx, l, W / 2, 128 + i * 13, { align: 'center', color: c === 'rainbow' ? '#fff' : c, rainbow: c === 'rainbow', shadow: '#000' });
    });
    if (t >= 2) {
      this.buttons().forEach((b, i) => {
        const on = i === this.sel;
        Gfx.rect(ctx, b.x, b.y - 2, b.w, b.h + 2, on ? '#ffe14d' : '#3b3355');
        Font.draw(ctx, b.label, b.x + b.w / 2, b.y + 1, { align: 'center', color: on ? '#120e1c' : '#c8c0e0' });
      });
    }
  }
}
