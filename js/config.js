/*
 * CROUTON : FURY TRACK - global configuration.
 * Game Master: tweak the values below to personalise the game.
 */
const CONFIG = {
  heroName: 'CROUTON',

  // Room 2 digicode: wheels on a pair of quad skates + youngest recruit age + letters in the hero name.
  wheelsPerPair: 8,
  youngestRecruitAge: 2,

  // Room 3 derby race.
  derbyLaps: 2,
  derbyTimeLimit: 25, // seconds
  derbyBonusTime: 10, // seconds added after every 2 failed attempts (indulgence)

  // Room 5 boss battle.
  bossMaxHp: 1000,
  heroMaxHp: 100,
  ultimateUnlockTurn: 2, // number of turns before "APPEL DE LA MEUTE" is available (0 = immediately)

  // Audio defaults.
  masterVolume: 0.6,
  musicEnabled: true,
};
CONFIG.digicodeAnswer = CONFIG.wheelsPerPair + CONFIG.youngestRecruitAge + CONFIG.heroName.length;

// Logical resolution (16:9) and layout constants.
const W = 384;
const H = 216;
const TILE = 16;
const PLAY_Y = 18; // top of the play area (below the HUD)
const PLAY_H = 176; // 11 tiles
const HELP_Y = 202; // help bar
const RAINBOW = ['#ff3b3b', '#ff9f1c', '#ffe14d', '#3ddc84', '#3ab7ff', '#9b5cff'];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Small deterministic PRNG (mulberry32) for procedural textures. */
function seeded(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
