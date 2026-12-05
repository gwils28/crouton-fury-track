/* SAS 1 : La Cellule de la Rouille (tutorial + riddle). */
class Room1 extends TopDownRoom {
  constructor() {
    super('SAS 1 : LA CELLULE DE LA ROUILLE', [
      '########################',
      '#bb.........|.........B#',
      '#...........|..........#',
      '#...........|..........#',
      '#...........=..........#',
      '#...........=..........d',
      '#...........=..........#',
      '#...........|..........#',
      '#B..........|.........,#',
      '#B,,........|........,,#',
      '########################',
    ]);
    this.hud = true;
    this.player = new Player(72, 60, false);
    this.player.dir = 'down';
    this.solved = false;

    // Glowing quad skates on the floor
    this.skates = new Entity({
      x: 136, y: 124, solid: false,
      render: (ctx, e) => {
        const by = Math.round(Math.sin(e.t * 4) * 2);
        Gfx.shadow(ctx, e.x, e.y, 12, 3);
        ctx.drawImage(Sprites.skates, e.x - 7, e.y - 14 + by);
        if (Math.floor(e.t * 6) % 3 === 0) Gfx.rect(ctx, e.x - 6 + ((e.t * 40) % 14), e.y - 14 + by, 1, 1, '#fff');
      },
      onUpdate: () => {
        if (Math.random() < 0.15) FX.add({ x: this.skates.x + rand(-8, 8), y: this.skates.y + PLAY_Y - rand(4, 16), vy: -12, life: 0.5, color: pick(RAINBOW) });
      },
    });
    // Rebel mechanic behind the gate
    this.mechanic = new Entity({
      x: 216, y: 92, sprite: Sprites.mechanic, bubble: true, hw: 6, hh: 4,
      ix: 200, iy: 86, range: 22, promptY: 26,
      interact: () => this.talkMechanic(),
    });
    this.entities.push(this.skates, this.mechanic);

    this.triggers.push({
      x: 124, y: 112, w: 24, h: 18, active: true, once: true,
      fn: () => this.pickSkates(),
    });
    this.exit = { x: 362, y: 78, w: 30, h: 20, active: false, once: true, fn: () => this.leave() };
    this.triggers.push(this.exit);
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.7);
      await UI.say([
        'CROUTON se réveille dans une cellule humide. Ça sent la rouille... et le patriarcat.',
        "D'abord, retrouver tes PATINS QUAD ! Ils brillent quelque part dans la cellule.",
      ]);
    });
  }

  decorate(x) {
    Font.draw(x, 'ROULE OU CRÈVE', 24, 4, { color: '#ff5fa2' });
    Font.draw(x, '♥', 120, 4, { color: '#ff3b3b' });
    Font.draw(x, 'SORTIE →', 300, 4, { color: '#ffe14d' });
    // Tally marks of the prisoner
    for (let i = 0; i < 6; i++) Gfx.rect(x, 140 + i * 3, 3, 1, 7, '#9a8fc0');
    Gfx.rect(x, 138, 7, 18, 1, '#9a8fc0');
  }

  help() {
    if (!this.player.skates) return 'Trouve tes PATINS QUAD : marche sur l\'objet brillant !';
    return null;
  }

  async pickSkates() {
    this.entities = this.entities.filter((e) => e !== this.skates);
    this.player.skates = true;
    SFX.pickup();
    SFX.sparkle();
    FX.burst(this.player.x, this.player.y + PLAY_Y - 10, 40, RAINBOW, { speed: 120 });
    FX.flash('#fff', 0.2);
    FX.showBanner('PATINS QUAD ÉQUIPÉS !', { rainbow: true, life: 1.6 });
    await Game.wait(0.8);
    await UI.say(['Tu chausses tes PATINS QUAD ! Vitesse x2 ! La glisse est de retour !', 'Le MÉCANO REBELLE près de la grille a l\'air de vouloir te parler...']);
  }

  async talkMechanic() {
    const sp = { speaker: 'MÉCANO REBELLE' };
    if (this.solved) {
      await UI.say('Fonce, camarade ! La sortie est à droite. Et que la glisse soit avec toi !', sp);
      return;
    }
    if (!this.player.skates) {
      await UI.say("Psst ! Pas de patins, pas de discussion. Chausse-les d'abord, ils brillent au fond de ta cellule !", sp);
      return;
    }
    this.mechanic.bubble = false;
    await UI.say(["Hé, toi ! T'as la dégaine d'une vraie jammeuse.", "Je t'ouvre la grille si tu résous ma devinette..."], sp);
    const options = ['Un roulement à billes', 'Un pneu de tracteur', 'Un croûton rassis'];
    for (;;) {
      const c = await UI.choose(
        "Je n'ai pas de jambes, pourtant je roule à toute allure sur le track. Je suis petit, rond, plein de billes, et sans moi tes patins restent figés. Qui suis-je ?",
        options, sp
      );
      if (c === 0) break;
      SFX.error();
      FX.shake(2, 0.2);
      if (c === 1) await UI.say('Un pneu de tracteur ?! Sur un track de derby ? Tu vas te faire pénaliser... Réessaie !', sp);
      else await UI.say("Un croûton rassis ?! Hé ! La seule Crouton ici, c'est TOI. Et tu n'es pas rassise. Réessaie !", sp);
    }
    SFX.confirm();
    await UI.say(['EXACT ! Un roulement à billes ! Tu es des nôtres.', "Je t'ouvre la grille. Fonce !"], sp);
    await this.openGate();
    await UI.open(new RelicModal(1));
    this.solved = true;
    this.exit.active = true;
    FX.showBanner('La sortie est à droite →', { scale: 1, life: 2.2, y: 60 });
  }

  async openGate() {
    SFX.door();
    FX.shake(3, 0.5);
    for (let r = 4; r <= 6; r++) {
      this.setTile(12, r, '.');
      FX.burst(12 * TILE + 8, r * TILE + PLAY_Y + 8, 10, ['#8d8794', '#6d6a78', '#b0acbc'], { speed: 60 });
      await Game.wait(0.15);
    }
    this.setTile(23, 5, 'o');
    // The mechanic steps aside
    this.mechanic.y = 60;
    this.mechanic.x = 232;
    await Game.wait(0.3);
  }

  drawAbove(ctx) {
    if (this.exit.active && Math.floor(this.t * 3) % 2 === 0) Font.draw(ctx, '→', 352, 84, { color: '#ffe14d', scale: 2 });
  }

  async leave() {
    SFX.confirm();
    Game.goto('room2');
  }
}
