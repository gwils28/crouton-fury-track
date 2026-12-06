/*
 * SAS 1 : La Cellule de la Rouille.
 * Crouton overhears the rebel mechanics, offers her help, then three riddles drive the story:
 * Molette (gate), Paillette (skates, after a "red light, green light" sneak), Chun-Li (exit door).
 */
class Room1 extends TopDownRoom {
  constructor() {
    super('SAS 1 : LA CELLULE DE LA ROUILLE', [
      '########################',
      '#bb...|...............B#',
      '#.....=................#',
      '#.....=................#',
      '#.....|.....CC.........#',
      '#######................d',
      '#ww....................#',
      '#......................#',
      '#B....................,#',
      '#B,,................,,,#',
      '########################',
    ]);
    this.hud = true;
    this.player = new Player(48, 60, false);
    this.player.dir = 'down';
    this.stage = 'cell'; // cell -> paillette -> sneak -> chunli -> done
    this.watch = { t: 0, caught: 0, asleep: false }; // War Boy behind the hatch

    // Spot at the bars from which Crouton can listen
    this.bars = new Entity({
      x: 104, y: 58, solid: false, bubble: true, bubbleY: 34, promptY: 30, range: 26,
      render: () => {},
      interact: () => this.eavesdrop(),
    });
    // The three rebels, plotting around the table
    this.molette = new Entity({ x: 178, y: 82, sprite: Sprites.mechanic, range: 22, interact: () => this.talkMolette() });
    this.paillette = new Entity({ x: 240, y: 82, sprite: Sprites.paillette, range: 22, interact: () => this.talkPaillette() });
    this.chunli = new Entity({ x: 208, y: 62, sprite: Sprites.chunli, hw: 9, range: 24, interact: () => this.talkChunli() });
    // Chest at the top of the room, holding the quad skates
    this.chest = new Entity({
      x: 320, y: 34, hw: 9, hh: 6, range: 22, promptY: 30, bubbleY: 32,
      render: (ctx, e) => this.drawChest(ctx, e),
      interact: () => this.openChest(),
      onUpdate: () => {
        if (this.stage === 'sneak' && Math.random() < 0.15) {
          FX.add({ x: this.chest.x + rand(-10, 10), y: this.chest.y + PLAY_Y - rand(4, 18), vy: -12, life: 0.5, color: pick(RAINBOW) });
        }
      },
    });
    this.entities.push(this.bars, this.molette, this.paillette, this.chunli, this.chest);

    this.exit = { x: 362, y: 76, w: 30, h: 24, active: false, once: true, fn: () => this.leave() };
    this.triggers.push(this.exit);
  }

  enter() {
    Audio8.music.play('level');
    this.run(async () => {
      await Game.wait(0.7);
      await UI.say([
        'CROUTON se réveille dans une cellule minuscule. Ça sent la rouille... et le patriarcat.',
        "De l'autre côté de la grille, des voix chuchotent. Approche-toi pour écouter !",
      ]);
    });
  }

  help() {
    return {
      cell: 'Approche-toi de la GRILLE pour écouter',
      paillette: 'Parle à PAILLETTE, près de la table',
      sneak: this.watch.asleep ? 'Le garde dort : va ouvrir le COFFRE, en haut à droite' : 'Va au COFFRE ! Quand le garde REGARDE, ne bouge plus !',
      chunli: 'Parle à CHUN-LI, devant la porte de sortie',
    }[this.stage];
  }

  decorate(x) {
    Font.draw(x, 'CELLULE 12', 20, 4, { color: '#ff5fa2' });
    Font.draw(x, 'ROULE OU CRÈVE', 120, 4, { color: '#9b5cff' });
    Font.draw(x, 'SORTIE ▼', 326, 4, { color: '#ffe14d' });
    // Tally marks of the prisoner
    for (let i = 0; i < 4; i++) Gfx.rect(x, 22 + i * 3, 84, 1, 7, '#9a8fc0');
    Gfx.rect(x, 20, 88, 12, 1, '#9a8fc0');
    // Mutiny plan spread on the table
    Gfx.rect(x, 194, 65, 28, 11, '#e8dcc0');
    Gfx.rect(x, 197, 67, 8, 6, '#3ab7ff');
    Gfx.rect(x, 208, 70, 8, 1, '#e0242c');
    Gfx.rect(x, 216, 68, 3, 5, '#e0242c');
  }

  // ---- "1, 2, 3, ROUILLE !" : the War Boy peeks through a hatch in the wall ----
  get watching() { return this.stage === 'sneak' && !this.watch.asleep && this.watch.t >= 2.6; }

  update(dt, blocked) {
    super.update(dt, blocked);
    if (this.stage !== 'sneak' || this.watch.asleep || blocked || !this.control) return;
    const w = this.watch;
    const before = w.t;
    w.t += dt;
    for (const s of [0.5, 1.1, 1.7]) if (before < s && w.t >= s) SFX.beep(false);
    if (before < 2.2 && w.t >= 2.2) SFX.alert();
    if (w.t > 4) { w.t = 0; return; }
    // Short grace period after the eyes open
    if (w.t > 2.75 && this.player.speed > 5) this.run(() => this.caught());
  }

  async caught() {
    const w = this.watch;
    w.caught++;
    this.player.vx = this.player.vy = 0;
    SFX.error();
    FX.shake(3, 0.3);
    await UI.say('HÉ ! Y A UN TRUC QUI BOUGE, LÀ !', { speaker: 'WAR BOY' });
    await UI.say(pick([
      "Mais non, chef ! C'est juste... une serpillière à roulettes. Nouveau modèle.",
      "Ça ? C'est un courant d'air, chef. Un courant d'air avec des locks.",
      'Vous travaillez trop, chef. Buvez un peu d\'huile, ça va passer.',
    ]), { speaker: 'PAILLETTE' });
    this.player.x = 196;
    this.player.y = 112;
    w.t = 0;
    if (w.caught >= 3) {
      w.asleep = true;
      await UI.say('Le War Boy hausse les épaules, bâille... et s\'endort contre la trappe. La voie est libre !');
    }
  }

  drawGround(ctx) {
    // Hatch in the top wall
    const x = 232;
    Gfx.rect(ctx, x, 2, 26, 12, '#141218');
    if (this.stage !== 'sneak') {
      Gfx.rect(ctx, x + 2, 4, 22, 8, '#5a6074');
      Gfx.rect(ctx, x + 2, 7, 22, 1, '#3c4152');
      return;
    }
    Gfx.rect(ctx, x + 2, 4, 22, 8, this.watching ? '#5a1010' : '#0a0810');
    Gfx.rect(ctx, x + 6, 4, 14, 8, '#ece6da');
    const eye = this.watching ? '#ff2a2a' : '#8a8478';
    [8, 15].forEach((ex) => Gfx.rect(ctx, x + ex, this.watching ? 6 : 8, 3, this.watching ? 4 : 1, eye));
  }

  drawAbove(ctx) {
    if (this.exit.active && Math.floor(this.t * 3) % 2 === 0) Font.draw(ctx, '→', 352, 84, { color: '#ffe14d', scale: 2 });
    if (this.stage !== 'sneak') return;
    const t = this.watch.t;
    let txt = t < 0.5 ? '' : t < 1.1 ? '1...' : t < 1.7 ? '2...' : t < 2.2 ? '3...' : 'ROUILLE !';
    if (this.watch.asleep) txt = 'Zzz...';
    Font.draw(ctx, txt, 245, 20, { align: 'center', scale: 2, color: t >= 2.2 ? '#ff3b3b' : '#ffe14d', shadow: '#000' });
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
    const lock = this.stage === 'sneak' ? RAINBOW[Math.floor(e.t * 8) % 6] : '#c0c8d0';
    Gfx.rect(ctx, x + 8, y + 5, 4, 5, '#141218');
    Gfx.rect(ctx, x + 9, y + 6, 2, 3, lock);
  }

  // ---- Scripting helpers ----
  /** Dialogue line with a bubble over the character who talks. */
  async line(who, speaker, text) {
    who.bubble = true;
    await UI.say(text, { speaker });
    who.bubble = false;
  }

  async walk(e, x, y, time = 0.8) {
    const from = { x: e.x, y: e.y };
    for (let i = 1; i <= 20; i++) {
      e.x = lerp(from.x, x, i / 20);
      e.y = lerp(from.y, y, i / 20);
      await Game.wait(time / 20);
    }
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

  // ---- Story ----
  async eavesdrop() {
    this.bars.bubble = false;
    this.bars.disabled = true;
    this.player.dir = 'right';
    await this.line(this.chunli, 'CHUN-LI', 'La MUTINERIE, c\'est aujourd\'hui. Tout le monde connaît son poste ?');
    await this.line(this.paillette, 'PAILLETTE', "Les outils sont prêts, les banderoles aussi. Mais qui va affronter IMMORTAN ROUILLE ? Moi, j'ai les ongles qui sèchent.");
    await this.line(this.molette, 'MOLETTE', "Il nous faudrait quelqu'un de rapide. De costaud. Et d'un peu inconscient.");
    await this.line(this.chunli, 'CHUN-LI', 'Une JAMMEUSE, quoi. Mais où en trouver une dans ce trou à rats ?');
    const c = await UI.choose("CROUTON n'a pas perdu une miette de la conversation. Comment attirer leur attention ?", [
      'Psst ! Une jammeuse, ça vous irait ?',
      'Tousser très, très fort',
      'Chanter la Carmagnole',
    ]);
    const reply = [
      "Chut ! Les murs ont des oreilles ! ...Et visiblement, des locks.",
      "À tes souhaits ! ...Attends. Depuis quand la cellule 12 est occupée ?!",
      "Cette voix... On dirait une courroie qui lâche. Mais le choix de la chanson me plaît !",
    ][c];
    await this.line(this.molette, 'MOLETTE', reply);
    await UI.say("Toi, avec la crête rose ! Ouvre-moi cette grille, et je vous aide à renverser le tyran.", { speaker: 'CROUTON' });
    SFX.step();
    await this.walk(this.molette, 124, 60);
    const sp = { speaker: 'MOLETTE' };
    await UI.say(["Moi, c'est MOLETTE. La crête rose, c'est pour l'aérodynamisme.", "Ton offre me plaît. Mais si tu étais une espionne ? Une vraie jammeuse saura répondre à ça..."], sp);
    await this.riddle(
      "Je n'ai pas de jambes, pourtant je roule à toute allure sur le track. Je suis petit, rond, plein de billes, et sans moi tes patins restent figés. Qui suis-je ?",
      ['Un roulement à billes', 'Un pneu de tracteur', 'Un croûton rassis'], 0,
      {
        1: 'Un pneu de tracteur ?! Sur un track de derby ? Tu vas te faire pénaliser... Réessaie !',
        2: "Un croûton rassis ?! Hé ! La seule Crouton ici, c'est TOI. Et tu n'es pas rassise. Réessaie !",
      }, sp
    );
    await UI.say('EXACT ! Un roulement à billes ! Une espionne aurait dit "pneu". Recule, j\'ouvre !', sp);
    await this.openGate();
    await this.line(this.chunli, 'CHUN-LI', "Bienvenue dans la mutinerie. Je vais surveiller la porte.");
    await this.walk(this.chunli, 342, 98, 1);
    await UI.say('Va voir PAILLETTE. Une jammeuse sans patins, c\'est comme une clé sans boulon !', sp);
    this.stage = 'paillette';
    this.paillette.bubble = true;
  }

  async openGate() {
    await this.walk(this.molette, 136, 84, 0.4);
    SFX.door();
    FX.shake(3, 0.5);
    for (let r = 2; r <= 3; r++) {
      this.setTile(6, r, '.');
      FX.burst(6 * TILE + 8, r * TILE + PLAY_Y + 8, 10, ['#8d8794', '#6d6a78', '#b0acbc'], { speed: 60 });
      await Game.wait(0.15);
    }
  }

  async talkMolette() {
    const text = {
      paillette: 'PAILLETTE est près de la table. Rien ne brille ici sans qu\'elle le sache !',
      sneak: 'Le garde compte jusqu\'à trois, puis il regarde. Quand il regarde, tu es une statue !',
      chunli: 'CHUN-LI t\'attend devant la porte. Il a l\'air sévère, mais il tricote.',
      done: 'Fonce, camarade ! Et que la glisse soit avec toi !',
    }[this.stage];
    if (text) await UI.say(text, { speaker: 'MOLETTE' });
  }

  async talkPaillette() {
    const sp = { speaker: 'PAILLETTE' };
    if (this.stage === 'sneak') return UI.say('Le coffre est plus haut, contre le mur. Avance quand le garde compte, et fige-toi quand il regarde !', sp);
    if (this.stage !== 'paillette') return UI.say('Ils te vont à ravir ! Le tyran va en perdre ses boulons.', sp);
    this.paillette.bubble = false;
    await UI.say(["Salut, beauté ! Moi, c'est PAILLETTE. Alors, c'est toi qui vas faire tomber le vieux grincheux ?", "Tes patins ? Je les ai piqués aux War Boys. Réponds à ma devinette et je te dis où ils sont !"], sp);
    await this.riddle(
      "J'ai six couleurs et je ne range personne dans une case. On me brandit aux marches des fiertés, et après la pluie, je relie le ciel à la terre. Qui suis-je ?",
      ["Une flaque d'huile", 'Un feu tricolore', 'Un arc-en-ciel'], 2,
      {
        0: "Une flaque d'huile ?! Elle a des reflets irisés, je te l'accorde... mais non ! Réessaie !",
        1: "Un feu tricolore ? Trois couleurs, c'est la moitié du compte, chérie ! Réessaie !",
      }, sp
    );
    for (let i = 0; i < 4; i++) FX.confetti(6);
    SFX.sparkle();
    await UI.say(["OUI ! L'ARC-EN-CIEL !", 'Tes PATINS QUAD sont dans le COFFRE, plus haut dans la pièce. Je les ai même fait briller !'], sp);
    // The patrol: red light, green light up to the chest
    this.stage = 'sneak';
    this.chest.bubble = true;
    SFX.alert();
    FX.shake(2, 0.3);
    await this.line(this.chunli, 'CHUN-LI', 'PATROUILLE ! Un War Boy ouvre la trappe ! Tout le monde fait semblant de travailler !');
    await UI.say('Il compte toujours à voix haute : 1, 2, 3, ROUILLE ! Avance quand il compte. Quand il REGARDE, ne bouge plus !', sp);
    this.watch.t = 0;
  }

  async openChest() {
    if (this.player.skates) return UI.say('Le coffre est vide. Il reste juste un peu de paillettes au fond.');
    if (this.stage !== 'sneak') {
      SFX.cancel();
      return UI.say("Un coffre fermé par un cadenas... couvert de paillettes. Tiens, tiens. À qui peut-il bien être ?");
    }
    this.chest.bubble = false;
    this.stage = 'chunli';
    this.player.skates = true;
    SFX.door();
    FX.burst(this.chest.x, this.chest.y + PLAY_Y - 10, 40, RAINBOW, { speed: 120 });
    await Game.wait(0.5);
    await UI.open(new SkatesModal());
    this.chunli.bubble = true;
    await UI.say('La trappe se referme, la patrouille est partie. Devant la porte de sortie, CHUN-LI te fait signe.');
  }

  async talkChunli() {
    const sp = { speaker: 'CHUN-LI' };
    if (this.stage === 'done') return UI.say("N'oublie pas : au moment le plus critique, CRIE. On viendra.", sp);
    if (this.stage !== 'chunli') return UI.say("Derrière cette porte, sans patins, tu ne tiendras pas dix secondes. Va d'abord les récupérer !", sp);
    this.chunli.bubble = false;
    await UI.say(["CHUN-LI. Ce prénom, je l'ai choisi moi-même : celui de la plus belle paire de cuisses du jeu vidéo.", 'Dernière devinette. Retiens bien la réponse : un jour, elle te sauvera la vie.'], sp);
    await this.riddle(
      "Je sors de ta bouche, mais je ne suis pas un mot. On ne me voit pas, mais on m'entend de très loin. Et plus on est nombreux, plus je suis fort. Qui suis-je ?",
      ['Un secret', 'Un chewing-gum', 'Un cri'], 2,
      {
        0: "Un secret, ça ne s'entend pas de loin. Sauf avec PAILLETTE. Réessaie !",
        1: "Un chewing-gum, ça se voit. Surtout sous ma semelle. Réessaie !",
      }, sp
    );
    await UI.say(['UN CRI ! Seul, il se perd. Tous ensemble, il fait trembler les murs.', "Je t'ouvre la porte. Et je te fais une promesse..."], sp);
    SFX.door();
    FX.shake(3, 0.4);
    this.setTile(23, 5, 'o');
    FX.burst(23 * TILE + 8, 5 * TILE + PLAY_Y + 8, 24, RAINBOW, { speed: 80 });
    // Step aside, away from the player
    await this.walk(this.chunli, 342, this.player.y > this.chunli.y ? 66 : 130, 0.4);
    await UI.say('Au moment le plus critique de ton aventure, nous, les MÉCANOS REBELLES QUEER, on sera là pour te soutenir. Tu auras juste à CRIER.', sp);
    await UI.open(new RelicModal(1));
    this.stage = 'done';
    this.exit.active = true;
    FX.showBanner('La sortie est à droite →', { scale: 1, life: 2.2, y: 60 });
  }

  async leave() {
    SFX.confirm();
    Game.goto('room2');
  }
}
