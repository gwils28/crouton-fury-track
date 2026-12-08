# CROUTON : FURY TRACK - L'Évasion de la Citadelle

Mini-jeu rétro pixel art (style Game Boy Color / Pokémon 2G / Zelda) jouable dans le navigateur, créé comme cadeau de **Secret Santa**. Durée : 20 à 25 minutes pour une première partie, à jouer en famille sur la TV (via une tablette projetée).

> An 2084. Le tyran **Immortan Rouille** a enfermé **Crouton** dans les geôles de sa *Citadelle du Roulement Grippé*. Elle doit traverser 5 SAS, récupérer les **4 Reliques Magnétiques** et libérer le légendaire **Gantelet d'Attraction**.

**Jouer en ligne :** https://gwils28.github.io/crouton-fury-track/

## Lancer le jeu

- **En ligne** : ouvrir l'URL ci-dessus sur la tablette (Safari / Chrome), puis le bouton plein écran (ou "Ajouter à l'écran d'accueil" pour un vrai plein écran).
- **En local** : double-cliquer sur `index.html` suffit (aucune dépendance). Ou bien :
  ```bash
  python3 -m http.server 8000   # puis http://localhost:8000
  ```

Aucune installation, aucun fichier externe : graphismes, police, sons et musique sont générés par le code (Canvas + Web Audio API).

## Contrôles

| Action | Clavier | Manette | Tablette |
|---|---|---|---|
| Se déplacer | Flèches / ZQSD / WASD | Croix ou stick gauche | Croix virtuelle |
| Interagir / valider / attaquer | Espace ou Entrée | A | Bouton A ou toucher l'écran |
| Retour (digicode) | Retour arrière ou X | B | Bouton B |
| Pause (menu du Maître du Jeu) | Échap ou P | Start | Bouton II |
| Son on/off | M | | Bouton ♪ |
| Plein écran | F | | Bouton plein écran |

Les menus (devinette, digicode, combat) se touchent aussi directement à l'écran.

## Déroulé et mécanique "Écran + Réel"

| Étape | Contenu | Relique |
|---|---|---|
| Intro | 3 dialogues façon Pokémon | |
| SAS 1 : La Cellule de la Rouille | Crouton surprend les rebelles en pleine préparation d'une mutinerie et propose son aide. 3 devinettes : Molette ouvre la grille, Paillette la Cagole indique le coffre des patins (à atteindre en jouant à « 1, 2, 3, ROUILLE ! » avec un garde), Geiko Sumo ouvre la porte et promet l'aide des rebelles | 1/4 : mousquetons arc-en-ciel |
| SAS 2 : Le Couloir des War Boys | Infiltration (3 gardes et leurs lampes rouges) + digicode | 2/4 : mini lampe torche |
| SAS 3 : L'Arène du Roller Derby | 3 tours anti-horaires en moins de 30 s, huile, turbos, pneus géants qui tombent du ciel, un War Boy bloqueur au 2e tour et un deuxième au dernier. Au centre, dans sa salle de muscu, Mascu-Muscul soulève sa barre en lançant des phrases macho | 3/4 : billes d'acier |
| SAS 4 : L'Atelier des Locks & Boulons | Attraper les 4 boulons en fuite et les resserrer (jauge de timing) : Bricolo-Bot fait alors sauter les 3 cadenas de l'ascenseur | 4/4 : 4 boulons |
| SAS 5 : Le Trône | Combat au tour par tour contre Immortan Rouille | Gantelet |

À la fin de chacune des 4 premières salles, une modale **"COFFRE RÉEL DÉVERROUILLÉ !"** bloque le jeu : le Maître du Jeu remet la relique physique, puis on appuie sur Espace / A pour continuer. Au combat final, **l'APPEL DE LA MEUTE** demande à tout le salon de crier "CROUTON !" : les trois mécanos rebelles arrivent et portent le coup de grâce avec elle.

## Stage bonus : match de roller derby

Une fois l'aventure terminée (écran de victoire), un **match de roller derby contre l'ordinateur** se débloque. Le navigateur s'en souvient. On le lance depuis l'écran titre (« MATCH BONUS »), depuis l'écran de victoire ou depuis « Choisir une salle ».

- **4 personnages au choix**, les mêmes que dans l'aventure, chacun avec ses caractéristiques (vitesse, agilité, puissance) :
  - **Crouton** : équilibrée ;
  - **Paillette la Cagole** : lesbienne et cagole de Marseille, la plus rapide ;
  - **Molette** : le plus agile ;
  - **Geiko Sumo** : les hip checks les plus puissants.

  Les deux autres membres de l'équipe sont deux des autres personnages.
- **3 niveaux** de War Boys :
  - **Recrue** : pour apprendre ;
  - **Titulaire** : un match serré ;
  - **Légende** : vraiment coriace.
- **Règles simplifiées** : 1 jammeuse (étoile) et 2 bloqueuses par équipe, sens anti-horaire. Le premier passage à travers le pack ne rapporte rien, et la première jammeuse sortie devient **LEAD**. Ensuite, chaque tour pris à une bloqueuse adverse rapporte +1 point. Un match dure 3 jams de 45 s, avec un jam de prolongation en cas d'égalité.
- **Commandes** : croix pour patiner, **A / Espace** pour un hip check, **B / X** pour que la LEAD arrête le jam.

## Aide-mémoire du Maître du Jeu (spoilers)

- Devinettes SAS 1 : **un roulement à billes** (Molette), **un arc-en-ciel** (Paillette la Cagole), puis **un mousqueton** (Geiko Sumo).
- Relique 1 (réelle) : un lot de **mousquetons arc-en-ciel**, signe d'appartenance à la meute des mécanos rebelles queer.
- Relique 2 (réelle) : une **mini lampe torche**, à accrocher à un mousqueton. Pour la mise en scène : éteindre le salon et la remettre allumée.
- Relique 3 (réelle) : des **billes d'acier** de roulement (« J'en perds mes BILLES ! »). À garder hors de portée des jeunes enfants (risque d'étouffement), dans une petite fiole fermée par exemple. Jamais de billes aimantées.
- Relique 4 (réelle) : **4 boulons en acier** avec leurs écrous, les boulons de rechange de Bricolo-Bot, pour l'attaque LANCER DE BOULONS du combat final. À garder aussi hors de portée des jeunes enfants.
- Digicode SAS 2 : **17** (8 roues + 2 ans + 7 lettres). Des indices s'affichent après 2 puis 4 erreurs.
- Personne ne reste bloqué :
  - SAS 1 : après 3 fois repérée par le garde de la trappe, il s'endort.
  - SAS 2 : après 3 alertes les gardes deviennent moins vigilants, après 6 ils s'endorment.
  - SAS 3 : +5 secondes toutes les 2 tentatives ratées, et des bloqueurs un peu moins vifs à chaque raté ; relance immédiate avec Espace.
  - SAS 4 : les boulons en fuite ralentissent avec le temps ; la zone verte s'élargit et le curseur ralentit à chaque raté.
  - SAS 5 : le boss frappe fort et peut paralyser Crouton un tour (jamais deux fois de suite), mais elle ne peut pas tomber K.O. Quand elle a essayé ses 3 attaques au moins une fois (un point bleu clignote sur celles pas encore utilisées) et que le combat a assez duré, le tyran lance l'Apocalypse Rouillée : Crouton tombe à 1 PV, jamais à 0, et l'Appel de la Meute se débloque. Après le cri du salon, il y a d'abord un faux silence : c'est voulu !
- **Menu Pause** (Échap / Start / bouton II) : recommencer la salle, **choisir une salle**, couper le son ou la musique. Aussi accessible depuis l'écran titre (touche C ou texte en bas à droite) et l'écran de victoire.
- Accès direct à une scène par l'URL : `?scene=room3` (valeurs : `title`, `intro`, `room1` à `room5`, `battle`, `victory`, `derby`). `?scene=derby` ouvre le match bonus même s'il n'est pas encore débloqué.
- Pour re-verrouiller le bonus (avant de prêter la tablette), effacer les données du site dans le navigateur.

## Personnaliser

Tout se règle dans [`js/config.js`](js/config.js) : âge de la plus jeune recrue (donc le code), nombre de tours, temps limite et bonus de la course, pneus qui tombent (on/off), PV, volume. Les couleurs de Crouton (peau, dreads, maillot, patins) sont dans la palette `CROUTON_PAL` de [`js/sprites.js`](js/sprites.js).

## Structure du code

```
index.html          page, chargement des scripts, contrôles tactiles
style.css           mise à l'échelle pixel-perfect, croix et boutons tactiles
js/config.js        réglages du Maître du Jeu, constantes, utilitaires
js/font.js          police bitmap 5x7 avec accents français
js/audio.js         synthé 8-bit (bruitages) + séquenceur chiptune (musiques)
js/input.js         clavier, manette (Gamepad API), tactile
js/gfx.js           sprites depuis des matrices de pixels, particules, secousses, flashs
js/sprites.js       pixel art des personnages, objets, tuiles, boss procédural
js/ui.js            dialogues, choix multiples, modale relique, digicode, pause, HUD
js/world.js         héroïne, entités, salles en tuiles (collisions, interactions)
js/track.js         piste ovale de roller derby (géométrie, rails, décor), partagée par le SAS 3 et le bonus
js/scenes/*.js      titre + intro, SAS 1 à 5, combat, victoire, match bonus (derby.js)
js/main.js          machine à états, transitions, boucle de jeu
bump-version.sh     nouveau numéro de version des fichiers (cache des navigateurs)
```

**Avant chaque commit qui change le jeu**, lancer `./bump-version.sh` : les navigateurs rechargent alors tous les fichiers en même temps que la nouvelle page. La page elle-même peut rester en cache 10 minutes : ne rien pousser juste avant la partie.

Résolution interne 384x216 (16:9), mise à l'échelle avec `image-rendering: pixelated`.

---

*A tiny retro browser game made as a Secret Santa gift. Vanilla JavaScript, zero dependencies, everything (graphics, font, sound, music) is procedural.*
