/* SAS 5 : Le Trône d'Immortan Rouille (approach, then the boss battle scene). */
class Room5 extends TopDownRoom {
  constructor() {
    super('SAS 5 : LE TRÔNE D\'IMMORTAN ROUILLE', [
      '########################',
      '#B........____........B#',
      '#....P....____....P....#',
      '#.........____.........#',
      '#.........____.........#',
      '#....P....____....P....#',
      '#.........____.........#',
      '#.........____.........#',
      '#....P....____....P....#',
      '#B........____........B#',
      '###########dd###########',
    ]);
    this.hud = true;
    this.player = new Player(192, 152, true);
    this.player.dir = 'up';
    this.boss = new Entity({
      x: 192, y: 62, hw: 30, hh: 8,
      render: (ctx, e) => {
        // Scrap throne
        Gfx.rect(ctx, e.x - 44, e.y - 70, 88, 70, '#120e1c');
        Gfx.rect(ctx, e.x - 42, e.y - 68, 84, 66, '#4a2a1a');
        for (let i = 0; i < 7; i++) Gfx.rect(ctx, e.x - 40 + i * 12, e.y - 76 + (i % 2) * 4, 6, 10, '#7a4a2a');
        Gfx.rect(ctx, e.x - 42, e.y - 68, 84, 2, '#9a5a32');
        const bob = Math.round(Math.sin(e.t * 2) * 1);
        ctx.drawImage(Sprites.boss, e.x - 32, e.y - 64 + bob);
        const glow = Math.sin(e.t * 5) > 0 ? '#ff2a2a' : '#ff8080';
        Sprites.boss.eyes.forEach(([ex, ey]) => Gfx.rect(ctx, e.x - 32 + ex, e.y - 64 + bob + ey, 2, 2, glow));
      },
    });
    this.entities.push(this.boss);
    this.triggers.push({ x: 120, y: 0, w: 144, h: 112, active: true, once: true, fn: () => this.confront() });
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.6);
      await UI.say("Le Trône d'Immortan Rouille. L'air grince. Le sol grince. Même le silence grince.");
    });
  }

  decorate(x) {
    Font.draw(x, '★ GLOIRE AU', 30, 4, { color: '#d4a017' });
    Font.draw(x, 'ROULEMENT GRIPPÉ ★', 250, 4, { color: '#d4a017' });
  }

  drawGround(ctx) {
    // Fire barrels flames
    [[1, 1], [22, 1], [1, 9], [22, 9]].forEach(([c, r]) => {
      for (let i = 0; i < 3; i++) {
        const h = 3 + Math.abs(Math.sin(this.t * 9 + i + c)) * 4;
        Gfx.rect(ctx, c * TILE + 5 + i * 2, r * TILE + 2 - h, 2, h, i === 1 ? '#ffe14d' : '#ff6b3d');
      }
    });
  }

  async confront() {
    SFX.bigHit();
    FX.shake(5, 0.6);
    await Game.wait(0.5);
    const boss = { speaker: 'IMMORTAN ROUILLE' };
    const hero = { speaker: 'CROUTON' };
    await UI.say(['QUI OSE ROULER SUR MON TAPIS ?! Il est rouge du sang de mes ennemis ! ...Bon, et de la rouille. Surtout de la rouille.'], boss);
    await UI.say('Immortan Rouille. Ton règne grince. Je viens te déboulonner.', hero);
    await UI.say(["Me déboulonner ? MOI ? J'ai écrasé des armées, petite. J'ai fait taire des villes entières.", 'Toi, tu es seule. Et les gens seuls, ça finit toujours à genoux.'], boss);
    await UI.say('À genoux ? Ça tombe bien, j\'ai mes genouillères.', hero);
    await UI.say('...Je vais fondre tes jolis patins. Et j\'en ferai un CENDRIER !!', boss);
    Audio8.music.stop();
    for (let i = 0; i < 4; i++) {
      FX.flash(i % 2 ? '#000' : '#fff', 0.15);
      SFX.beep(i === 3);
      await Game.wait(0.18);
    }
    Game.goto('battle');
  }
}
