/*
 * Pixel art definitions: characters, items, tiles and the boss.
 * Characters are 16x20 maps; symmetric front/back views are written as
 * 8-char halves and mirrored. Edit the palettes to customise colours.
 */
const Sprites = (() => {
  const R = RAINBOW;

  // ---------------- CROUTON ----------------
  const CROUTON_PAL = {
    d: '#2e1a10', D: '#8a5a34', b: '#ff5fa2', s: '#d39a6a', S: '#a86b45', e: '#1a1020', m: '#8a2a3a',
    j: '#8a3ffc', J: '#b685ff', p: '#26263a', g: '#15151f', f: '#6b4a3a', W: '#f4f4f4', w: '#ffdd33', k: '#2a2a2a',
    1: R[0], 2: R[1], 3: R[2], 4: R[3], 5: R[4], 6: R[5],
  };
  const LEGS = ['...ppppp', '....ggg.', '....sss.', '....sss.', '...ffff.', '...ffff.'];
  const crFront = Gfx.mirrorHalf([
    '....dddd', '...dDdDd', '..dDdDdD', '.dDdssss', '.dDdsess', '.dDdssss', '.dbdsssm', 'dDdD.sss',
    'dDdbjjSS', 'dbdjjjjj', 'b.bsjJjj', '...sjjjj', '...sjjjj', '...s3456', ...LEGS,
  ]);
  const crBack = Gfx.mirrorHalf([
    '....dddd', '...dDdDd', '..dDdDdD', '.dDdDdDd', '.dDdDdDd', '.dDdDdDd', '.dbdDdDd', 'dDdDdDdD',
    'dDdDdDdD', 'dbdDjDbD', 'b.bsjbjj', '...sjjjj', '...sjjjj', '...s3456', ...LEGS,
  ]);
  const crSide = [
    '.....dddddd.....', '....dDdDdDdd....', '...dDdddddddd...', '...dDdDddsss....', '..dDdDdDsses....',
    '..dDdDdDsssss...', '.dDdbdDdsssm....', '.dDdDdD.sss.....', '.dbdDdjjSSjj....', '.dDdDdjjjjjj....',
    '.b.bjjjssjjj....', '....jjjssjjj....', '....jjjssjjj....', '....234ss56.....', '.....pppppp.....',
    '.....ggg.ggg....', '.....sss.sss....', '.....sss.sss....', '.....ffff.ffff..', '.....ffff.ffff..',
  ];

  /** Turn shoes into quad skates: white boots + wheels. */
  function toSkates(rows, boot = 'W', wheel = 'w', axle = 'k') {
    const out = rows.map((r) => [...r]);
    const n = out.length;
    out[n - 2] = out[n - 2].map((c) => (c === 'f' ? boot : c));
    const last = out[n - 1];
    for (let x = 0; x < last.length; x++) {
      if (last[x] !== 'f') continue;
      const startRun = x === 0 || last[x - 1] !== 'f';
      const endRun = x === last.length - 1 || last[x + 1] !== 'f';
      last[x] = startRun || endRun ? wheel : axle;
    }
    return out.map((r) => r.join(''));
  }

  /** Build 4 walk frames: base, left leg up, base, right leg up. */
  function walkFrames(rows, legA, legB, pal) {
    const f0 = Gfx.fromMap(rows, pal);
    const f1 = Gfx.fromMap(Gfx.liftCols(rows, legA[0], legA[1], rows.length - 5), pal);
    const f3 = Gfx.fromMap(Gfx.liftCols(rows, legB[0], legB[1], rows.length - 5), pal);
    return [f0, f1, f0, f3];
  }

  function character(front, back, side, pal, frontLegs = [[3, 6], [9, 12]], sideLegs = [[5, 8], [10, 13]]) {
    const right = walkFrames(side, sideLegs[0], sideLegs[1], pal);
    return {
      down: walkFrames(front, frontLegs[0], frontLegs[1], pal),
      up: walkFrames(back, frontLegs[0], frontLegs[1], pal),
      right,
      left: right.map(Gfx.flipH),
    };
  }

  const crouton = {
    walk: character(crFront, crBack, crSide, CROUTON_PAL),
    skate: character(toSkates(crFront), toSkates(crBack), toSkates(crSide), CROUTON_PAL),
  };

  // ---------------- WAR BOY guard ----------------
  const GUARD_PAL = { w: '#ece6da', W: '#bdb5a6', k: '#111111', r: '#ff2a2a', b: '#6b4a2a', p: '#3d3428', f: '#241c16' };
  const GLEGS = ['....pppp', '....ppp.', '....ppp.', '....ppp.', '...ffff.', '...ffff.'];
  const gFront = Gfx.mirrorHalf([
    '........', '.....www', '....wwww', '....wwww', '....wkrw', '....wwww', '....Wwkk', '.....WWw',
    '...wwwww', '..wwwwww', '..wwWwWw', '..w.wwww', '..w.wwWw', '..w.bbbb', ...GLEGS,
  ]);
  const gBack = Gfx.mirrorHalf([
    '........', '.....www', '....wwww', '....wwww', '....wwww', '....wWww', '....Wwww', '.....WWw',
    '...wwwww', '..wwwwww', '..wwWwWw', '..w.wwww', '..w.wwWw', '..w.bbbb', ...GLEGS,
  ]);
  const gSide = [
    '................', '......wwww......', '.....wwwwww.....', '.....wwwwww.....', '.....wwwkrk.....',
    '.....wwwwwww....', '.....Wwwwkk.....', '......WWww......', '......wwwww.....', '.....wwwwwww....',
    '.....wwwWwww....', '.....wwwwWww....', '.....wwwwWww....', '.....bbbbwbb....', '.....pppppp.....',
    '.....ppp.ppp....', '.....ppp.ppp....', '.....ppp.ppp....', '.....ffff.ffff..', '.....ffff.ffff..',
  ];
  const guard = character(gFront, gBack, gSide, GUARD_PAL);

  // ---------------- Bonus derby skaters ----------------
  // The rebels are added below, next to their artwork; War Boys get red wheels.
  const derby = {
    crouton: crouton.skate,
    warboy: character(toSkates(gFront, 'W', 'r'), toSkates(gBack, 'W', 'r'), toSkates(gSide, 'W', 'r'), GUARD_PAL),
  };

  // ---------------- MECANOS REBELLES ----------------
  // As tall as Crouton (20 px from the ground to the skull); mohawks stick out above.
  // Each rebel has a 2-frame front view (rooms) and a back view on skates (final battle).
  const MECH_PAL = { m: '#ff4fa3', s: '#8d5a3b', S: '#6b4029', k: '#222222', g: '#3ab7ff', e: '#111111', r: '#3a1010', t: '#2c2c2c', o: '#e67e22', O: '#b85f12', f: '#3a2a20', z: '#c0c8d0', W: '#f4f4f4', w: '#ffdd33' };
  const MECH_BODY = [
    '...ttott', '..stoooo', '..sooOoo', '..soooOo', '..sooooo', '..sooooo', '...ooooo', '....ooo.',
    '....ooo.', '....ooo.', '....ooo.', '....ooo.', '...ffff.', '...ffff.',
  ];
  const WRENCH = [[14, 9, 'z'], [15, 9, 'z'], [14, 10, 'z'], [14, 11, 'z'], [14, 12, 'z'], [13, 13, 'z'], [15, 13, 'z']];
  /** Breathing animation: the second frame stretches the body by one pixel (doubles row `at`). */
  const idle = (rows, pal, at = 14) => [
    Gfx.fromMap(['.'.repeat(rows[0].length), ...rows], pal),
    Gfx.fromMap([...rows.slice(0, at + 1), ...rows.slice(at)], pal),
  ];
  const skateBack = (rows, pal, boot) => Gfx.fromMap(toSkates(rows, boot), pal);

  // The first mechanic (pink mohawk, orange overalls)
  const mechRows = Gfx.patch(
    Gfx.mirrorHalf(['.......m', '......mm', '....ssmm', '....kggk', '....sess', '....ssss', '....Sssr', '.....SSs', ...MECH_BODY]),
    WRENCH
  );
  const mechanic = idle(mechRows, MECH_PAL);
  const mechBackRows = Gfx.mirrorHalf(['.......m', '......mm', '....ssmm', '....kkkk', '....ssmm', '....sssm', '....Ssss', '.....SSs', ...MECH_BODY]);
  const mechanicBack = skateBack(mechBackRows, MECH_PAL);

  // Paillette la Cagole, lesbian cagole from Marseille (rainbow mohawk, low-cut white top, pride sash, red lipstick,
  // very short pink miniskirt, bright red stilettos; red boots when she skates)
  const PAILLETTE_PAL = { ...MECH_PAL, s: '#e8b08a', S: '#c08a66', g: '#ffe14d', r: '#ff1a2e', o: '#ffffff', O: '#cfc6e0', t: '#ffffff', q: '#ff2e93', Q: '#b8126a', H: '#ff1a2e', 1: R[0], 2: R[1], 3: R[2], 4: R[3], 5: R[4], 6: R[5] };
  const mohawk = [[7, 0, '1'], [8, 0, '1'], [6, 1, '2'], [7, 1, '2'], [8, 1, '2'], [9, 1, '2'], [6, 2, '3'], [7, 2, '3'], [8, 2, '3'], [9, 2, '3']];
  // From the waist down: miniskirt, bare legs, feet (f: turned into skates)
  const skirtHalf = ['..sqqqqq', '..qqQqqQ', '.....ss.', '.....ss.', '.....ss.', '.....ss.', '.....ss.', '....fff.', '....fff.'];
  const withSkirt = (rows) => [...rows.slice(0, 13), ...Gfx.mirrorHalf(skirtHalf)];
  const pailletteRows = Gfx.patch(withSkirt(mechRows), [
    ...WRENCH,
    // Neckline
    ...[5, 6, 7, 8, 9, 10].map((x) => [x, 8, 's']), ...[6, 7, 8, 9].map((x) => [x, 9, 's']), [7, 10, 'S'], [8, 10, 'S'], [10, 10, 'o'], [9, 11, 'o'],
    ...mohawk,
    [4, 10, '1'], [5, 10, '2'], [6, 11, '3'], [7, 11, '4'], [8, 12, '5'], [9, 12, '6'],
  ]);
  const pailletteHeels = [...pailletteRows.slice(0, -2), ...Gfx.mirrorHalf(['....HHH.', '....H.H.'])];
  const paillette = idle(pailletteHeels, PAILLETTE_PAL, 9);
  const pailletteBackRows = Gfx.patch(withSkirt(mechBackRows), [...mohawk, [6, 4, '4'], [7, 4, '4'], [8, 4, '4'], [9, 4, '4'], [7, 5, '5'], [8, 5, '5']]);
  const pailletteBack = skateBack(pailletteBackRows, PAILLETTE_PAL, 'H');

  // Geiko Sumo (20 px wide: big build, beard, two covered buns, blue and gold overalls, flag patch)
  const GEIKO_PAL = {
    h: '#1c1826', H: '#3a3040', B: '#f4f4f4', b: '#c8c0d8', s: '#dba878', S: '#b07f55', e: '#111111', r: '#8a3a3a',
    u: '#2a58c8', U: '#1c3c90', y: '#ffd23f', f: '#3a2a20', W: '#f4f4f4', w: '#ffdd33', k: '#222222', 1: '#5bcefa', 2: '#f5a9b8', 3: '#ffffff',
  };
  const GEIKO_LEGS = ['...uuuuuuu', '...uuuuuu.', '...uuuuuu.', '...uuuuuu.', '...fffff..', '...fffff..'];
  const geikoRows = Gfx.patch(
    Gfx.mirrorHalf([
      '....BB.hhh', '...BBbhhhh', '....bhhhhh', '.....hhsss', '.....hsess', '.....ssess', '.....Hssss', '.....HHHHr',
      '...uuyyHHH', '..uuuuuyyy', '.suuuuuuuu', '.ssuuuuuuu', '.ssuuuuuuu', '.ssyyyyyyy', ...GEIKO_LEGS,
    ]),
    [[12, 8, '1'], [13, 8, '1'], [14, 8, '1'], [12, 9, '2'], [13, 9, '2'], [14, 9, '2'], [12, 10, '3'], [13, 10, '3'], [14, 10, '3'],
      [12, 11, '2'], [13, 11, '2'], [14, 11, '2'], [12, 12, '1'], [13, 12, '1'], [14, 12, '1']]
  );
  const geiko = idle(geikoRows, GEIKO_PAL);
  const geikoBackRows = Gfx.mirrorHalf([
    '....BB.hhh', '...BBbhhhh', '....bhhhhh', '.....hhhhh', '.....hhhhh', '.....shhhh', '.....sssss', '......SSSS',
    '...uuyyyyy', '..uuuuuuuu', '.suuuuuUuu', '.ssuuuuuUu', '.ssuuuuuuU', '.ssyyyyyyy', ...GEIKO_LEGS,
  ]);
  const geikoBack = skateBack(geikoBackRows, GEIKO_PAL);

  // Side views (facing right) and the full skating sets for the bonus match
  const mechSide = [
    '......mmmm......', '.....mmmmm......', '.....smmmss.....', '.....kkkkgg.....', '.....sssses.....', '.....sssssss....',
    '.....Ssssrr.....', '......SSss......', '.....ttoott.....', '.....oossoo.....', '.....oossoo.....', '.....oossoo.....',
    '.....oossoo.....', '.....oossoo.....', '.....oooooo.....', '.....ooo.ooo....', '.....ooo.ooo....', '.....ooo.ooo....',
    '.....ooo.ooo....', '.....ooo.ooo....', '.....ffff.ffff..', '.....ffff.ffff..',
  ];
  const pailletteSide = Gfx.patch(
    ['......1111......', '.....22222......', '.....s333ss.....', ...mechSide.slice(3, 13),
      '.....qqssqq.....', '....qqQqqQqq....', ...Array(5).fill('.....ss..ss.....'), ...mechSide.slice(20)],
    [[9, 8, 's'], [10, 8, 's'], [10, 9, 's'], [5, 10, '1'], [6, 10, '2'], [9, 11, '3'], [9, 12, '4'], [10, 12, '5']]
  );
  const geikoSide = Gfx.patch(
    [
      '.....BB.hhhhh.......', '....BBBhhhhhhh......', '.....bhhhhhhhh......', '......hhhhhsss......', '......hhhhsses......', '......hhhsssess.....',
      '......shhsssss......', '......SHHHHHrr......', '.....uuyyHHHH.......', '....uuuuuyyyuu......', '....uuussuuuuuu.....', '....uuussuuuuuuu....',
      '....uuussuuuuuuu....', '....yyyssyyyyyy.....', '....uuuuuuuuuu......', '....uuuuu.uuuu......', '....uuuuu.uuuu......', '....uuuuu.uuuu......',
      '....fffff.fffff.....', '....fffff.fffff.....',
    ],
    ['1', '2', '3', '2', '1'].flatMap((c, i) => [[11, 9 + i, c], [12, 9 + i, c]])
  );
  const rebelSkater = (front, back, side, pal, ...legs) => character(toSkates(front), toSkates(back), toSkates(side), pal, ...legs);
  const SIDE_LEGS = [[5, 8], [9, 13]];
  derby.molette = rebelSkater(mechRows, mechBackRows, mechSide, MECH_PAL, [[3, 6], [9, 12]], SIDE_LEGS);
  derby.paillette = character(...[pailletteRows, pailletteBackRows, pailletteSide].map((r) => toSkates(r, 'H')), PAILLETTE_PAL, [[3, 6], [9, 12]], SIDE_LEGS);
  derby.geiko = rebelSkater(geikoRows, geikoBackRows, geikoSide, GEIKO_PAL, [[3, 8], [11, 16]], [[4, 8], [9, 14]]);

  // ---------------- MASCU-MUSCUL ----------------
  const MAX_PAL = { k: '#1a1a1a', H: '#8c8c9c', s: '#e0a07a', e: '#111111', M: '#2a1a10', R: '#b02020', b: '#2a1a1a', G: '#d4a017', p: '#30303a', f: '#1a1410', y: '#ffe14d' };
  // No arms here: SAS 3 draws them, they follow his barbell
  const maxRows = Gfx.patch(
    Gfx.mirrorHalf([
      '....k..k', '....kkkk', '...kHHHH', '...kHHHH', '....sess', '....ssss', '...MMMMM', '.k.M.sss',
      '.RRRRRss', '.RRRRRbb', '...bbbbb', '...bbbbb', '...bbbbb', '...GGGGG', '...ppppp', '...ppp..',
      '...ppp..', '...ppp..', '..ffff..', '..ffff..',
    ]),
    [[4, 3, 'k'], [5, 3, 'k'], [10, 3, 'k'], [11, 3, 'k'], [7, 13, 'y'], [8, 13, 'y']]
  );
  const lieutenant = Gfx.fromMap(maxRows, MAX_PAL);

  // ---------------- BRICOLO-BOT ----------------
  const botRows = Gfx.patch(
    Gfx.mirrorHalf([
      '.......y', '.......A', '...kkkkk', '...kaaaa', '...kasss', '...kases', '...kasss', '...kaaar',
      '....kAAA', '..kkaaaa', '.kaaayaa', '.kaArAaa', '.kaaaaaa', '.kAaaaaa', '..kAAAAA', '...kkk..',
      '..kAAAk.', '..kAkAk.', '..kAAAk.', '..kkkkk.',
    ]),
    [[7, 12, 'y'], [8, 12, 'y']]
  );
  const BOT_PAL = { y: '#d4a017', A: '#4d5656', k: '#1e2426', a: '#8a979a', s: '#0b1a0b', r: '#a0522d' };
  const botBroken = Gfx.fromMap(botRows, { ...BOT_PAL, e: '#992222', y: '#6b6b6b' });
  const botFixed = Gfx.fromMap(Gfx.patch(botRows, [[6, 6, 'e'], [7, 6, 'e'], [8, 6, 'e'], [9, 6, 'e'], [6, 5, 's'], [9, 5, 's'], [5, 5, 'e'], [10, 5, 'e']]), { ...BOT_PAL, e: '#39ff14' });

  // ---------------- Items & icons ----------------
  const RELIC_ROWS = [
    'kkkk....kkkk', 'kSSk....kSSk', 'kSSk....kSSk', 'khRk....kRRk', 'khRk....kRRk', 'khRk....kRRk',
    'khRk....kRRk', 'khRRkkkkRRRk', '.khRRRRRRRk.', '..kRRRRRRk..', '...kkkkkk...',
  ];
  const relic = Gfx.fromMap(RELIC_ROWS, { k: '#1a0a10', S: '#e8e8f0', R: '#e0242c', h: '#ff7a80' });
  const relicOff = Gfx.fromMap(RELIC_ROWS, { k: '#151320', S: '#4a4760', R: '#35324a', h: '#3f3c55' });

  // Relic 1 in real life: a set of rainbow carabiners
  const carabiner = Gfx.fromMap(
    [
      '...kkkkkk...', '..k111111k..', '..k1kkkk1k..', '..k2k..kSk..', '..k2k..kSk..', '..k3k..kSk..',
      '..k4k..kSk..', '..k4k..kSk..', '..k5kkkk5k..', '..k666666k..', '...kkkkkk...',
    ],
    { k: '#1a0a10', S: '#e8e8f0', 1: R[0], 2: R[1], 3: R[2], 4: R[3], 5: R[4], 6: R[5] }
  );

  // Relic 2 in real life: a mini torch
  const torch = Gfx.fromMap(
    [
      '.y...yy...y.', '..y..yy..y..', '............', '..kkkkkkkk..', '..kYYYYYYk..', '..kSSSSSSk..',
      '...kPPPPk...', '...kPrrPk...', '...kPPPPk...', '...kPPPPk...', '...kkkkkk...',
    ],
    { k: '#1a0a10', y: '#ffe14d', Y: '#fff6b0', S: '#e8e8f0', P: '#9b5cff', r: '#ff5fa2' }
  );

  // Relic 3 in real life: steel bearing balls
  const balls = Gfx.fromMap(
    [
      '............', '....kkkk....', '...khhSSk...', '...khSSsk...', '...kSSssk...', '.kkkkkkkkkk.',
      'khhSSkkhhSSk', 'khSSskkhSSsk', 'kSSsskkSSssk', '.kkkk..kkkk.', '............',
    ],
    { k: '#1a0a10', h: '#ffffff', S: '#b8c0d0', s: '#78809a' }
  );

  // Relic 4 in real life: the four bolts
  const bolt = Gfx.fromMap(
    [
      '..kkkkkkkk..', '.khyykyyyYk.', '.khyykyyyYk.', '.kyyykyyYYk.', '..kkkkkkkk..', '....khSk....',
      '....kssk....', '....khSk....', '....kssk....', '....khSk....', '.....kk.....',
    ],
    { k: '#1a0a10', h: '#fff6b0', y: '#ffd23f', Y: '#d4a017', S: '#b8c0d0', s: '#78809a' }
  );

  const skates = Gfx.fromMap(
    [
      '..kkkk........', '..kWWk........', '..kWbk........', '..kWWkkkk.....', '..kWWWbWWkk...',
      '..kWWWWWWWWk..', '..kPPPPPPPPk..', '..kwwk.kwwk...', '..kwwk.kwwk...', '...kk...kk....',
    ],
    { k: '#1a1020', W: '#f4f4f4', b: '#ff5fa2', P: '#9b5cff', w: '#ffdd33' }
  );

  const nut = Gfx.fromMap(
    ['..kkk..', '.kyyyk.', 'kyykyyk', 'kykkkyk', 'kyykyyk', '.kyyyk.', '..kkk..'],
    { k: '#2a2010', y: '#d4a017' }
  );
  const nutLoose = Gfx.fromMap(
    ['..kkk..', '.kyyyk.', 'kyykyyk', 'kykkkyk', 'kyykyyk', '.kyyyk.', '..kkk..'],
    { k: '#1a1a1a', y: '#6b6b6b' }
  );

  const lightning = Gfx.fromMap(
    ['...kkkk.', '..k111k.', '..k11k..', '.k222k..', '.k2222kk', 'k333333k', 'kk4444k.', '..k44k..', '..k5k...', '.k55k...', '.k6k....', '.kk.....'],
    { k: '#1a1020', 1: R[0], 2: R[1], 3: R[2], 4: R[3], 5: R[4], 6: R[5] }
  );

  // ---------------- Procedural: boss Immortan Rouille ----------------
  function makeBoss() {
    const S = 64;
    const c = Gfx.canvas(S, S);
    const x = c.getContext('2d');
    const rng = seeded(2084);
    const rust = ['#5a2a14', '#7a3a1a', '#9a4a20', '#b5652a', '#c9803a', '#6b3b2b', '#4a3a3a', '#8a5a3a'];
    const px = (i, j, col) => { x.fillStyle = col; x.fillRect(i, j, 1, 1); };
    // Junk heap
    for (let i = 2; i < 62; i++) {
      const u = (i - 32) / 30;
      const top = Math.round(63 - 40 * Math.pow(Math.max(0, 1 - u * u), 0.7) + Math.sin(i * 1.7) * 2 + rng() * 2);
      for (let j = top; j < S; j++) {
        const n = rng();
        let col = rust[Math.floor(n * rust.length)];
        if (j === top) col = '#d8955a';
        if (n > 0.96) col = '#e0a060';
        px(i, j, col);
      }
    }
    // Tire
    x.fillStyle = '#1c1c1c'; x.beginPath(); x.arc(13, 52, 8, 0, 7); x.fill();
    x.fillStyle = '#555'; x.beginPath(); x.arc(13, 52, 4, 0, 7); x.fill();
    x.fillStyle = '#9a9a9a'; x.fillRect(12, 51, 2, 2);
    // Gear
    x.fillStyle = '#7d7d86';
    for (let a = 0; a < 8; a++) x.fillRect(Math.round(49 + Math.cos(a * 0.785) * 7) - 1, Math.round(47 + Math.sin(a * 0.785) * 7) - 1, 3, 3);
    x.beginPath(); x.arc(49, 47, 6, 0, 7); x.fill();
    x.fillStyle = '#3a3a40'; x.beginPath(); x.arc(49, 47, 2, 0, 7); x.fill();
    // Hubcap and pipes
    x.fillStyle = '#c8c8d0'; x.beginPath(); x.arc(36, 57, 4, 0, 7); x.fill();
    x.fillStyle = '#8a8a96'; x.fillRect(35, 56, 2, 2);
    x.fillStyle = '#6a6a74'; x.fillRect(4, 38, 14, 3); x.fillRect(46, 34, 14, 3);
    // Exhaust pipes (chrome)
    [[10, 16], [50, 16]].forEach(([ex, ey]) => {
      x.fillStyle = '#b8bcc8'; x.fillRect(ex, ey, 4, 20);
      x.fillStyle = '#e8ecf4'; x.fillRect(ex, ey, 1, 20);
      x.fillStyle = '#2a2a2a'; x.fillRect(ex, ey, 4, 2);
    });
    // Torso plate
    x.fillStyle = '#6b3b2b'; x.fillRect(18, 28, 28, 16);
    x.fillStyle = '#8a4a2a'; x.fillRect(19, 29, 26, 1);
    for (let i = 20; i < 45; i += 6) { x.fillStyle = '#c9803a'; x.fillRect(i, 31, 1, 1); x.fillRect(i, 41, 1, 1); }
    // Face mask (skull grill)
    x.fillStyle = '#e8dcc0'; x.fillRect(23, 17, 18, 14);
    x.fillStyle = '#c8b898'; x.fillRect(23, 29, 18, 2);
    x.fillStyle = '#1a1010'; x.fillRect(25, 21, 5, 4); x.fillRect(34, 21, 5, 4);
    for (let i = 25; i < 40; i += 2) { x.fillStyle = '#2a1a1a'; x.fillRect(i, 26, 1, 4); }
    // Breathing tubes
    x.fillStyle = '#2a2a2a'; x.fillRect(21, 26, 2, 10); x.fillRect(41, 26, 2, 10);
    x.fillStyle = '#4a4a4a'; x.fillRect(21, 28, 2, 1); x.fillRect(41, 28, 2, 1); x.fillRect(21, 32, 2, 1); x.fillRect(41, 32, 2, 1);
    // Crown
    x.fillStyle = '#c99a1a'; x.fillRect(22, 11, 20, 6);
    x.fillStyle = '#ffd23f'; x.fillRect(22, 11, 20, 4);
    [22, 27, 31, 36, 40].forEach((sx, i) => {
      const h = i === 2 ? 7 : 5;
      x.fillStyle = '#ffd23f'; x.fillRect(sx, 11 - h, 2, h);
      x.fillStyle = '#fff3a0'; x.fillRect(sx, 11 - h, 1, 1);
    });
    x.fillStyle = '#e0242c'; x.fillRect(31, 12, 2, 2);
    x.fillStyle = '#3ab7ff'; x.fillRect(25, 12, 2, 2); x.fillRect(37, 12, 2, 2);
    // Dark outline pass
    const img = x.getImageData(0, 0, S, S);
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const op = (i, j) => i >= 0 && j >= 0 && i < S && j < S && d[(j * S + i) * 4 + 3] > 0;
    for (let j = 0; j < S; j++) {
      for (let i = 0; i < S; i++) {
        if (op(i, j)) continue;
        if (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1)) {
          const k = (j * S + i) * 4;
          out[k] = 26; out[k + 1] = 14; out[k + 2] = 10; out[k + 3] = 255;
        }
      }
    }
    img.data.set(out);
    x.putImageData(img, 0, 0);
    c.eyes = [[27, 23], [36, 23]];
    return c;
  }
  const boss = makeBoss();

  // ---------------- Procedural: magnetic gauntlet ----------------
  function makeGauntlet() {
    const c = Gfx.canvas(32, 36);
    const x = c.getContext('2d');
    const r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    // Fingers
    [[7, 2, 14], [12, 0, 16], [17, 1, 15], [22, 4, 12]].forEach(([fx, fy, h]) => {
      r(fx - 1, fy - 1, 6, h + 2, '#10101a');
      r(fx, fy, 4, h, '#6d7489');
      r(fx, fy, 1, h, '#aab2c8');
      r(fx, fy + 5, 4, 1, '#3c4152');
    });
    // Thumb
    r(1, 14, 8, 6, '#10101a'); r(2, 15, 7, 4, '#6d7489'); r(2, 15, 7, 1, '#aab2c8');
    // Palm
    r(5, 12, 23, 14, '#10101a'); r(6, 13, 21, 12, '#5a6074'); r(6, 13, 21, 2, '#8a92a8');
    // Magnet studs (the 4 relics)
    RAINBOW.slice(0, 4).forEach((col, i) => { r(8 + i * 5, 17, 4, 4, '#10101a'); r(9 + i * 5, 18, 2, 2, col); });
    // Cuff
    r(4, 25, 25, 10, '#10101a'); r(5, 26, 23, 8, '#9b5cff'); r(5, 26, 23, 2, '#c6a0ff');
    for (let i = 0; i < 6; i++) r(6 + i * 4, 30, 2, 2, RAINBOW[i]);
    return c;
  }
  const gauntlet = makeGauntlet();

  return { crouton, guard, derby, mechanic, mechanicBack, paillette, pailletteBack, geiko, geikoBack, lieutenant, botBroken, botFixed, relic, relicOff, carabiner, torch, balls, bolt, skates, nut, nutLoose, lightning, boss, gauntlet };
})();

/* ------------------------------------------------------------------ */
/* Procedural 16x16 tiles                                              */
/* ------------------------------------------------------------------ */
const Tiles = (() => {
  const cache = {};
  function make(key, fn) {
    if (cache[key]) return cache[key];
    const c = Gfx.canvas(TILE, TILE);
    fn(c.getContext('2d'), seeded(key.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)));
    cache[key] = c;
    return c;
  }
  const r = (x, a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };

  function floor(x, rng, rusty) {
    r(x, 0, 0, 16, 16, '#4b4650');
    for (let i = 0; i < 26; i++) r(x, Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, rng() < 0.5 ? '#433e48' : '#55505b');
    const n = rusty ? 14 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.floor(rng() * 15);
      const b = Math.floor(rng() * 15);
      r(x, a, b, 1 + Math.floor(rng() * 2), 1, pick2(rng, ['#7a4a2a', '#8a5a32', '#6a3a20']));
    }
    r(x, 0, 0, 16, 1, '#5d5864'); r(x, 0, 0, 1, 16, '#5d5864');
    r(x, 0, 15, 16, 1, '#35313a'); r(x, 15, 0, 1, 16, '#35313a');
    [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([a, b]) => { r(x, a, b, 1, 1, '#8d8794'); r(x, a, b + 1, 1, 1, '#2c2930'); });
  }
  function pick2(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  const T = {
    floor: (v) => make('floor' + v, (x, rng) => floor(x, rng, v === 3)),
    grate: () => make('grate', (x) => {
      r(x, 0, 0, 16, 16, '#1d1b22');
      for (let i = 1; i < 16; i += 3) r(x, 0, i, 16, 1, '#4a4652');
      for (let i = 1; i < 16; i += 5) r(x, i, 0, 1, 16, '#3a3742');
      r(x, 0, 0, 16, 1, '#5d5864'); r(x, 0, 15, 16, 1, '#141218');
    }),
    wallTop: (v) => make('wallTop' + v, (x, rng) => {
      r(x, 0, 0, 16, 16, '#231f2c');
      for (let i = 0; i < 10; i++) r(x, Math.floor(rng() * 16), Math.floor(rng() * 16), 2, 1, '#2c2738');
      r(x, 0, 0, 16, 1, '#1a1720');
    }),
    wallFace: (v) => make('wallFace' + v, (x, rng) => {
      r(x, 0, 0, 16, 16, '#3d3848');
      r(x, 0, 0, 16, 2, '#5a5468');
      r(x, 0, 2, 16, 1, '#2a2632');
      r(x, 7, 3, 1, 12, '#2f2b38');
      r(x, 8, 3, 1, 12, '#4a4558');
      [[2, 4], [13, 4], [2, 12], [13, 12]].forEach(([a, b]) => r(x, a, b, 1, 1, '#8d8794'));
      if (v % 2 === 0) { const a = 2 + Math.floor(rng() * 12); r(x, a, 3, 1, 4 + Math.floor(rng() * 6), '#7a4a2a'); }
      r(x, 0, 14, 16, 2, '#1c1a22');
    }),
    bars: () => make('bars', (x, rng) => {
      floor(x, rng, false);
      r(x, 0, 1, 16, 2, '#55526a'); r(x, 0, 12, 16, 2, '#55526a');
      [1, 5, 9, 13].forEach((b) => { r(x, b, 0, 2, 16, '#6d6a78'); r(x, b, 0, 1, 16, '#b0acbc'); r(x, b + 2, 2, 1, 14, 'rgba(0,0,0,0.35)'); });
    }),
    crate: () => make('crate', (x) => {
      r(x, 0, 0, 16, 16, '#141218');
      r(x, 1, 1, 14, 5, '#8b99a1'); r(x, 1, 6, 14, 9, '#5d6b73');
      r(x, 2, 7, 12, 1, '#3e4a50'); r(x, 2, 13, 12, 1, '#3e4a50');
      for (let i = 0; i < 6; i++) { r(x, 3 + i * 2, 8 + i, 2, 1, '#3e4a50'); r(x, 11 - i * 2, 8 + i, 2, 1, '#3e4a50'); }
      r(x, 1, 1, 14, 1, '#b5c3cb');
      r(x, 1, 14, 2, 1, '#8a5a32'); r(x, 13, 6, 2, 2, '#8a5a32');
    }),
    barrel: () => make('barrel', (x) => {
      r(x, 2, 2, 12, 14, '#141218');
      r(x, 3, 4, 10, 11, '#c9a227'); r(x, 3, 4, 2, 11, '#e8c447');
      r(x, 3, 7, 10, 1, '#6b5410'); r(x, 3, 12, 10, 1, '#6b5410');
      r(x, 3, 2, 10, 3, '#3a3a20'); r(x, 4, 2, 8, 2, '#7dff3a'); r(x, 5, 2, 3, 1, '#d4ffb0');
      r(x, 7, 9, 2, 2, '#141218'); r(x, 6, 8, 1, 1, '#141218'); r(x, 9, 8, 1, 1, '#141218');
    }),
    door: (open) => make('door' + open, (x, rng) => {
      if (open) { floor(x, rng, false); r(x, 0, 0, 16, 3, '#141218'); return; }
      r(x, 0, 0, 16, 16, '#141218');
      for (let i = -16; i < 16; i += 4) for (let j = 0; j < 16; j++) { const a = i + j; if (a >= 0 && a < 16) r(x, a, j, 2, 1, '#ffd23f'); }
      r(x, 2, 2, 12, 12, '#5a6074'); r(x, 2, 2, 12, 1, '#8a92a8'); r(x, 7, 2, 2, 12, '#3c4152');
    }),
    terminal: () => make('terminal', (x) => {
      r(x, 1, 0, 14, 16, '#141218');
      r(x, 2, 1, 12, 14, '#2d3436'); r(x, 3, 2, 10, 7, '#0b2a12');
      r(x, 4, 3, 6, 1, '#39ff14'); r(x, 4, 5, 4, 1, '#39ff14'); r(x, 4, 7, 7, 1, '#1f8a10');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) r(x, 4 + i * 3, 10 + j * 2, 2, 1, '#9aa4a8');
    }),
    carpet: () => make('carpet', (x, rng) => {
      r(x, 0, 0, 16, 16, '#7a1426');
      for (let i = 0; i < 10; i++) r(x, Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, '#8a1c2b');
      r(x, 1, 0, 1, 16, '#d4a017'); r(x, 14, 0, 1, 16, '#d4a017');
    }),
    bench: () => make('bench', (x) => {
      r(x, 0, 2, 16, 14, '#141218');
      r(x, 1, 3, 14, 6, '#7a5a3a'); r(x, 1, 3, 14, 1, '#9a7a5a'); r(x, 1, 9, 14, 5, '#4a3a2a');
      r(x, 3, 4, 5, 1, '#c0c8d0'); r(x, 9, 5, 1, 3, '#c0c8d0'); r(x, 11, 4, 2, 2, '#d4a017');
    }),
    bed: () => make('bed', (x) => {
      r(x, 0, 1, 16, 15, '#141218');
      r(x, 1, 2, 14, 13, '#5a6a7a'); r(x, 1, 2, 14, 4, '#c8c0b0'); r(x, 4, 9, 6, 3, '#4a5a6a'); r(x, 9, 6, 3, 2, '#7a6a4a');
    }),
    pillar: () => make('pillar', (x) => {
      r(x, 3, 0, 10, 16, '#141218'); r(x, 4, 0, 8, 16, '#5a5468'); r(x, 4, 0, 2, 16, '#7a7488'); r(x, 10, 0, 2, 16, '#3d3848');
      r(x, 3, 3, 10, 2, '#7a4a2a'); r(x, 3, 11, 10, 2, '#7a4a2a');
    }),
  };
  return T;
})();
