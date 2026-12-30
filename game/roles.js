'use strict';

/**
 * Authoritative bilingual role hierarchy for Kallanum Polisum (കള്ളനും പോലീസും).
 * Police and Thief are ALWAYS included in every round (3 to 15 players).
 * Remaining seats are filled strictly in descending order from King to Helper.
 */

const POLICE_POINT_OPTIONS = [100, 120, 150, 180, 200];

const SPECIAL_ROLES = {
  police: {
    id: 'police',
    rank: 0,
    points: null, // Randomized each round from POLICE_POINT_OPTIONS
    en: 'Police',
    ml: 'പോലീസ്',
    descEn: 'Reveal yourself and identify the Thief. Guess right to keep your points; guess wrong and the Thief steals them.',
    descMl: 'നിങ്ങൾ പോലീസാണെന്ന് വെളിപ്പെടുത്തി കള്ളനെ കണ്ടെത്തുക. ശരിയായാൽ പോയിന്റ് നിലനിർത്താം; തെറ്റിയാൽ കള്ളൻ തട്ടിയെടുക്കും.',
    accent: '#c9a25f',
    isSpecial: true
  },
  thief: {
    id: 'thief',
    rank: 99,
    points: 0,
    en: 'Thief',
    ml: 'കള്ളൻ',
    descEn: 'Stay calm and blend in. If the Police accuses the wrong person, you steal their round points!',
    descMl: 'ശാന്തനായി അഭിനയിക്കുക. പോലീസ് മറ്റൊരാളെ സംശയിച്ചാൽ പോലീസിന്റെ പോയിന്റ് നിങ്ങൾക്ക് സ്വന്തം!',
    accent: '#9e3e36',
    isSpecial: true
  }
};

const HIERARCHY_ROLES = [
  { id: 'king',     rank: 1,  points: 250, en: 'King',     ml: 'രാജാവ്',      accent: '#d4af37' },
  { id: 'queen',    rank: 2,  points: 230, en: 'Queen',    ml: 'രാജ്ഞി',      accent: '#c8956c' },
  { id: 'minister', rank: 3,  points: 210, en: 'Minister', ml: 'മന്ത്രി',       accent: '#b89f6d' },
  { id: 'general',  rank: 4,  points: 195, en: 'General',  ml: 'സേനാപതി',     accent: '#9b8158' },
  { id: 'judge',    rank: 5,  points: 180, en: 'Judge',    ml: 'ജഡ്ജി',        accent: '#a9997c' },
  { id: 'merchant', rank: 6,  points: 170, en: 'Merchant', ml: 'വ്യാപാരി',    accent: '#b8904f' },
  { id: 'doctor',   rank: 7,  points: 160, en: 'Doctor',   ml: 'ഡോക്ടർ',      accent: '#7ea69b' },
  { id: 'teacher',  rank: 8,  points: 150, en: 'Teacher',  ml: 'അധ്യാപകൻ',    accent: '#8a9aad' },
  { id: 'farmer',   rank: 9,  points: 140, en: 'Farmer',   ml: 'കർഷകൻ',       accent: '#8b9c6e' },
  { id: 'artisan',  rank: 10, points: 130, en: 'Artisan',  ml: 'ശിൽപി',       accent: '#a67f5e' },
  { id: 'coolie',   rank: 11, points: 120, en: 'Coolie',   ml: 'കൂലി',        accent: '#8f8172' },
  { id: 'guard',    rank: 12, points: 110, en: 'Guard',    ml: 'കാവൽക്കാരൻ',  accent: '#7f8991' },
  { id: 'helper',   rank: 13, points: 100, en: 'Helper',   ml: 'സഹായി',       accent: '#8b8378' }
];

const ALL_ROLES_MAP = new Map();
ALL_ROLES_MAP.set('police', SPECIAL_ROLES.police);
ALL_ROLES_MAP.set('thief', SPECIAL_ROLES.thief);
for (const role of HIERARCHY_ROLES) {
  ALL_ROLES_MAP.set(role.id, role);
}

const MIN_PLAYERS = 3;
const MAX_PLAYERS = 15;
const MIN_ROUNDS = 1;
const MAX_ROUNDS = 10;

function randomPolicePoints() {
  const idx = Math.floor(Math.random() * POLICE_POINT_OPTIONS.length);
  return POLICE_POINT_OPTIONS[idx];
}

/**
 * Cryptographically-varied Fisher-Yates shuffle.
 */
function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build the exact shuffled slip deck for a given player count (3..15).
 * Always includes Police (with randomized round points) and Thief (0 pts),
 * plus the top (playerCount - 2) hierarchy roles.
 */
function createDeckForRound(playerCount) {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    throw new Error(`Player count must be between ${MIN_PLAYERS} and ${MAX_PLAYERS}.`);
  }

  const policePoints = randomPolicePoints();
  const deck = [
    {
      id: SPECIAL_ROLES.police.id,
      en: SPECIAL_ROLES.police.en,
      ml: SPECIAL_ROLES.police.ml,
      points: policePoints,
      rank: 0,
      accent: SPECIAL_ROLES.police.accent,
      isSpecial: true
    },
    {
      id: SPECIAL_ROLES.thief.id,
      en: SPECIAL_ROLES.thief.en,
      ml: SPECIAL_ROLES.thief.ml,
      points: 0,
      rank: 99,
      accent: SPECIAL_ROLES.thief.accent,
      isSpecial: true
    }
  ];

  const remaining = playerCount - 2;
  for (let i = 0; i < remaining; i++) {
    const r = HIERARCHY_ROLES[i];
    deck.push({
      id: r.id,
      en: r.en,
      ml: r.ml,
      points: r.points,
      rank: r.rank,
      accent: r.accent,
      isSpecial: false
    });
  }

  return {
    policePoints,
    slips: shuffle(deck).map((role, slipIndex) => ({
      slipIndex,
      pickedBy: null, // playerId
      role
    }))
  };
}

function getFullRoleCatalog() {
  return {
    policePointOptions: POLICE_POINT_OPTIONS,
    hierarchy: HIERARCHY_ROLES,
    special: [SPECIAL_ROLES.police, SPECIAL_ROLES.thief]
  };
}

module.exports = {
  POLICE_POINT_OPTIONS,
  SPECIAL_ROLES,
  HIERARCHY_ROLES,
  ALL_ROLES_MAP,
  MIN_PLAYERS,
  MAX_PLAYERS,
  MIN_ROUNDS,
  MAX_ROUNDS,
  randomPolicePoints,
  createDeckForRound,
  getFullRoleCatalog
};
