// Cogs & Cats — the deck. Every gadget card two rival repair-shop cats can play:
// a cost in energy, a power number, and a family. A family is told apart by colour AND
// shape on the card face (never text alone), and same-family cards in one lane combine.
//
// Families:
//   spark  — amber, triangle mark. Fast, cheap zappers.
//   cog    — steel blue, gear/circle mark. Heavy lifters, expensive.
//   bot    — green, square mark. Balanced, and they sacrifice energy for shields.
//   whisker — pink, crescent mark. Tricky: low power but combo-hungry.

export const FAMILIES = {
  spark:   { colour: '#f2b23c', dark: '#8a5a10', mark: 'triangle' },
  cog:     { colour: '#5aa7e8', dark: '#1d4f78', mark: 'gear' },
  bot:     { colour: '#57c46b', dark: '#1e5c2c', mark: 'square' },
  whisker: { colour: '#ef7fb2', dark: '#7d2c52', mark: 'crescent' },
};

/** A card: id, name, family, cost (energy), power, and `shield` for the blocker type. */
function card(id, name, family, cost, power, shield = false) {
  return { id, name, family, cost, power, shield };
}

/** The 14-card gadget pool. Copies of these form both cats' draw piles. */
export const CARD_POOL = [
  card('zap',      'Static Zap',    'spark',   1, 2),
  card('taser',    'Fur Taser',     'spark',   3, 5),
  card('coil',     'Tesla Coil',    'spark',   5, 8),
  card('wrench',   'Big Wrench',    'cog',     2, 3),
  card('press',    'Hydro Press',   'cog',     4, 6),
  card('crane',    'Gear Crane',    'cog',     6, 9),
  card('drone',    'Wrench Drone',  'bot',     2, 3, false),
  card('shield',   'Scrap Shield',  'bot',     2, 0, true),
  card('bulwark',  'Junk Bulwark',  'bot',     4, 1, true),
  card('paw',      'Sneaky Paw',    'whisker', 1, 1),
  card('purr',     'Purr Cannon',   'whisker', 3, 4),
  card('yarn',     'Yarn Bomb',     'whisker', 4, 4),
  card('tail',     'Twin Tails',    'whisker', 2, 2),
  card('magnet',   'Magnet Paws',   'cog',     3, 4),
];

const POOL_BY_ID = new Map(CARD_POOL.map((c) => [c.id, c]));

export const DECK_LIST = [
  'zap', 'zap', 'tail', 'wrench', 'paw', 'purr', 'magnet',
  'taser', 'drone', 'yarn', 'coil', 'press', 'shield', 'bulwark', 'crane',
];

/** Build one cat's shuffled draw pile from a seeded random. */
export function buildDeck(random) {
  const ids = DECK_LIST.slice();
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.map((id) => POOL_BY_ID.get(id));
}

/** +2 per same-family card beyond the first in a lane. */
export function comboBonus(plays) {
  if (plays.length < 2) return 0;
  const byFamily = new Map();
  for (const play of plays) byFamily.set(play.card.family, (byFamily.get(play.card.family) ?? 0) + 1);
  let bonus = 0;
  for (const count of byFamily.values()) bonus += (count - 1) * 2;
  return bonus;
}

/** Power sum of a lane's plays, with the combo bonus folded in. */
export function lanePower(plays) {
  const base = plays.reduce((sum, play) => sum + play.card.power, 0);
  return base + comboBonus(plays);
}
