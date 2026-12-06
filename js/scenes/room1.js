/* SAS 1 : La Cellule de la Rouille (three rebel mechanics, three riddles: gate, skates, exit door). */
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
    this.gateOpen = false;
    this.chestUnlocked = false; // Paillette's riddle solved
    this.solved = false; // Chun-Li's riddle solved

    // First mechanic, behind the gate
    this.mechanic = new Entity({
      x: 216, y: 92, sprite: Sprites.mechanic, bubble: true, hw: 6, hh: 4,
      ix: 200, iy: 86, range: 22, promptY: 26,
      interact: () => this.talkMechanic(),
    });
    // Paillette knows where the skates are hidden
    this.paillette = new Entity({
      x: 272, y: 108, sprite: Sprites.paillette, hw: 6, hh: 4, range: 22,
      interact: () => this.talkPaillette(),
    });
    // Chest at the top of the room, holding the quad skates
    this.chest = new Entity({
      x: 296, y: 34, hw: 9, hh: 6, range: 22, promptY: 30, bubbleY: 32,
      render: (ctx, e) => this.drawChest(ctx, e),
      interact: () => this.openChest(),
      onUpdate: () => {
        if (this.chestUnlocked && !this.player.skates && Math.random() < 0.15) {
          FX.add({ x: this.chest.x + rand(-10, 10), y: this.chest.y + PLAY_Y - rand(4, 18), vy: -12, life: 0.5, color: pick(RAINBOW) });
        }
      },
    });
    // Chun-Li guards the exit door
    this.chunli = new Entity({
      x: 342, y: 98, sprite: Sprites.chunli, hw: 9, hh: 4, range: 24,
      interact: () => this.talkChunli(),
    });
    this.entities.push(this.mechanic, this.paillette, this.chest, this.chunli);

    this.exit = { x: 362, y: 78, w: 30, h: 20, active: false, once: true, fn: () => this.leave() };
    this.triggers.push(this.exit);
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.7);
      await UI.say([
        'CROUTON se réveille dans une cellule humide. Ça sent la rouille... et le patriarcat.',
        "Plus de patins, et une grille fermée... Mais derrière les barreaux, quelqu'un te fait signe !",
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
    if (!this.gateOpen) return 'Parle au MÉCANO REBELLE, derrière la grille';
    if (!this.chestUnlocked) return 'Parle à PAILLETTE, au milieu de la pièce';
    if (!this.player.skates) return 'Ouvre le COFFRE, en haut de la pièce';
    if (!this.solved) return 'Parle à CHUN-LI, devant la porte de sortie';
    return null;
  }

  drawChest(ctx, e) {
    const x = e.x - 10;
    const y = e.y - 14;
    Gfx.shadow(ctx, e.x, e.y, 22, 4);
    Gfx.rect(ctx, x, y, 20, 15, '#141218');
    Gfx.rect(ctx, x + 1, y + 6, 18, 8, '#8a4a2a');
    Gfx.rect(ctx, x + 3, y + 6, 2, 8, '#d4a017');
    Gfx.rect(ctx, x + 15, y + 6, 2, 8, '#d4a017');
    if (this.player.skates) {
      // Open: lid tipped back, dark inside
      Gfx.rect(ctx, x, y - 5, 20, 6, '#141218');
      Gfx.rect(ctx, x + 1, y - 4, 18, 4, '#6b3820');
      Gfx.rect(ctx, x + 1, y + 1, 18, 5, '#2a1a1a');
      return;
    }
    Gfx.rect(ctx, x + 1, y + 1, 18, 4, '#b5652a');
    Gfx.rect(ctx, x + 1, y + 1, 18, 1, '#d8955a');
    const lock = this.chestUnlocked ? RAINBOW[Math.floor(e.t * 8) % 6] : '#c0c8d0';
    Gfx.rect(ctx, x + 8, y + 5, 4, 5, '#141218');
    Gfx.rect(ctx, x + 9, y + 6, 2, 3, lock);
  }

  /** Ask a riddle until the right option is picked; replies[i] answers a wrong option i. */
  async riddle(question, options, answer, replies, sp) {
    for (;;) {
      const c = await UI.choose(question, options, sp);
      if (c === answer) break;
      SFX.error();
      FX.shake(2, 0.2);
      await UI.say(replies[c], sp);
    }
    SFX.confirm();
  }

  async talkMechanic() {
    const sp = { speaker: 'MÉCANO REBELLE' };
    if (this.gateOpen) {
      let line = 'Va voir PAILLETTE, au milieu de la pièce. Elle sait où sont cachés tes patins !';
      if (this.chestUnlocked) line = "Tes patins sont dans le coffre, en haut. Et CHUN-LI t'attend devant la porte !";
      if (this.solved) line = 'Fonce, camarade ! La sortie est à droite. Et que la glisse soit avec toi !';
      await UI.say(line, sp);
      return;
    }
    this.mechanic.bubble = false;
    await UI.say(["Hé, toi ! Même sans patins, t'as la dégaine d'une vraie jammeuse.", "Je t'ouvre la grille si tu résous ma devinette..."], sp);
    await this.riddle(
      "Je n'ai pas de jambes, pourtant je roule à toute allure sur le track. Je suis petit, rond, plein de billes, et sans moi tes patins restent figés. Qui suis-je ?",
      ['Un roulement à billes', 'Un pneu de tracteur', 'Un croûton rassis'], 0,
      {
        1: 'Un pneu de tracteur ?! Sur un track de derby ? Tu vas te faire pénaliser... Réessaie !',
        2: "Un croûton rassis ?! Hé ! La seule Crouton ici, c'est TOI. Et tu n'es pas rassise. Réessaie !",
      }, sp
    );
    await UI.say("EXACT ! Un roulement à billes ! Tu es des nôtres. Je t'ouvre la grille !", sp);
    await this.openGate();
    this.gateOpen = true;
    this.paillette.bubble = true;
    await UI.say("Pour tes patins, demande à ma camarade PAILLETTE. Rien ne brille ici sans qu'elle le sache !", sp);
  }

  async talkPaillette() {
    const sp = { speaker: 'PAILLETTE' };
    if (this.chestUnlocked) {
      await UI.say(this.player.skates ? 'Ils te vont à ravir ! File voir CHUN-LI, devant la porte.' : 'Le coffre est plus haut dans la pièce, contre le mur. Va chercher tes patins !', sp);
      return;
    }
    this.paillette.bubble = false;
    await UI.say(["Salut, beauté ! Moi, c'est PAILLETTE. Clé de douze, eye-liner, et jamais l'un sans l'autre.", "Tes patins ? Je les ai mis à l'abri des War Boys. Réponds à ma devinette et je te dis où !"], sp);
    await this.riddle(
      "J'ai six couleurs et je ne range personne dans une case. On me brandit aux marches des fiertés, et après la pluie, je relie le ciel à la terre. Qui suis-je ?",
      ["Une flaque d'huile", 'Un feu tricolore', 'Un arc-en-ciel'], 2,
      {
        0: "Une flaque d'huile ?! Elle a des reflets irisés, je te l'accorde... mais non ! Réessaie !",
        1: "Un feu tricolore ? Trois couleurs, c'est la moitié du compte, chérie ! Réessaie !",
      }, sp
    );
    for (let i = 0; i < 4; i++) FX.confetti(6);
    this.chestUnlocked = true;
    this.chest.bubble = true;
    SFX.sparkle();
    await UI.say(["OUI ! L'ARC-EN-CIEL !", 'Va voir dans le COFFRE, plus haut dans la pièce : tes PATINS QUAD sont dedans. Je les ai même fait briller !'], sp);
  }

  async openChest() {
    if (this.player.skates) {
      await UI.say('Le coffre est vide. Il reste juste un peu de paillettes au fond.');
      return;
    }
    if (!this.chestUnlocked) {
      SFX.cancel();
      await UI.say("Un coffre fermé par un cadenas... couvert de paillettes. Tiens, tiens. À qui peut-il bien être ?");
      return;
    }
    this.chest.bubble = false;
    this.player.skates = true;
    SFX.door();
    SFX.pickup();
    SFX.sparkle();
    FX.burst(this.chest.x, this.chest.y + PLAY_Y - 10, 40, RAINBOW, { speed: 120 });
    FX.flash('#fff', 0.2);
    FX.showBanner('PATINS QUAD ÉQUIPÉS !', { rainbow: true, life: 1.6 });
    await Game.wait(0.8);
    this.chunli.bubble = true;
    await UI.say(['Tu chausses tes PATINS QUAD ! Vitesse x2 ! La glisse est de retour !', 'Devant la porte de sortie, un grand costaud te regarde en souriant...']);
  }

  async talkChunli() {
    const sp = { speaker: 'CHUN-LI' };
    if (this.solved) {
      await UI.say("N'oublie pas : au moment le plus critique, APPELLE. On viendra.", sp);
      return;
    }
    if (!this.player.skates) {
      await UI.say("Doucement, championne. Moi, c'est CHUN-LI. Derrière cette porte, sans patins, tu ne tiendras pas dix secondes. Va les récupérer !", sp);
      return;
    }
    this.chunli.bubble = false;
    await UI.say(["Moi, c'est CHUN-LI. Ce prénom, je l'ai choisi moi-même : celui de la plus belle paire de cuisses du jeu vidéo.", 'Personne ne passe cette porte sans répondre à ma devinette.'], sp);
    await this.riddle(
      "Seule, on te bouscule. Avec moi, épaule contre épaule, plus rien ne passe. Sur le track je protège ma jammeuse, dans la rue je fais trembler les tyrans. Qui suis-je ?",
      ['La queue à la boulangerie', 'Une meute soudée', 'Un mur en béton'], 1,
      {
        0: "La queue à la boulangerie ?! Pour un croûton, c'est tentant... mais non. Réessaie !",
        2: "Le béton, ça se fissure. Cherche quelque chose de vivant, avec du coeur dedans. Réessaie !",
      }, sp
    );
    await UI.say(["UNE MEUTE SOUDÉE. Voilà. C'est tout ce que le tyran ne comprendra jamais.", "Je t'ouvre la porte. Et je te fais une promesse..."], sp);
    SFX.door();
    FX.shake(3, 0.4);
    this.setTile(23, 5, 'o');
    FX.burst(23 * TILE + 8, 5 * TILE + PLAY_Y + 8, 24, RAINBOW, { speed: 80 });
    // Step aside, away from the player
    const dy = this.player.y > this.chunli.y ? -2 : 2;
    for (let i = 0; i < 16; i++) { this.chunli.y += dy; await Game.wait(0.02); }
    await UI.say('Au moment le plus critique de ton aventure, nous, les MÉCANOS REBELLES QUEER, on sera là pour te soutenir. Tu auras juste à APPELER.', sp);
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
    // The mechanic steps aside
    this.mechanic.y = 60;
    this.mechanic.x = 232;
    Object.assign(this.mechanic, { ix: undefined, iy: undefined, promptY: 34 });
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
