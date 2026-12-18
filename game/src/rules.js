// Cogs & Cats — the rules. No drawing, no browser: a turn-based 3-lane duel between
// two rival repair-shop cats. Each round:
//   1. the opponent (Rusty) plays its card(s) — they land REVEALED on the table,
//      so every choice the player makes is a readable, counterable decision;
//   2. the player (Mittens) plays up to 2 cards from a 5-card hand, paying energy;
//   3. lanes resolve: the higher power sum wins the lane and scores a point
//      (same-family cards in a lane give a +2 combo bonus per extra card of a family;
//      a shield card seals its lane: neither cat scores it);
//   4. first cat to 5 lane points wins the match.
// Energy: each cat gains +1 at the start of its turn, capped at 10.
import { buildDeck, lanePower, comboBonus } from './cards.js';

export const LANES = 3;
export const TARGET_POINTS = 5;
export const HAND_SIZE = 5;
export const MAX_ENERGY = 10;
export const MAX_PLAY_PER_TURN = 2;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSS = 'loss';

export const PHASE_REVEAL = 'reveal'; // opponent's cards just landed: player's move
export const PHASE_RESOLVE = 'resolve'; // lanes are scoring
export const PHASE_OPPONENT = 'opponent'; // opponent is about to play (staged for fx)

export function createGame(random) {
  const state = {
    screen: SCREEN_TITLE,
    turn: 1,
    player: { name: 'Mittens', hand: [], deck: [], energy: 3, points: 0 },
    opponent: { name: 'Rusty', hand: [], deck: [], energy: 3, points: 0 },
    lanes: [ { player: [], opponent: [] }, { player: [], opponent: [] }, { player: [], opponent: [] } ],
    phase: PHASE_REVEAL,
    banner: '',
    lastWinner: null, // lane index that scored last, for fx
    turnPlays: 0,
    sealed: [false, false, false], // shielded lanes this round
    over: false,
  };

  function reset() {
    state.player.deck = buildDeck(random);
    state.opponent.deck = buildDeck(random);
    for (const who of ['player', 'opponent']) {
      const cat = state[who];
      cat.energy = 3;
      cat.points = 0;
      cat.hand = cat.deck.splice(0, HAND_SIZE);
    }
    state.lanes = [ { player: [], opponent: [] }, { player: [], opponent: [] }, { player: [], opponent: [] } ];
    state.turn = 1;
    state.phase = PHASE_REVEAL;
    state.banner = 'Rusty moved first. Your turn!';
    state.lastWinner = null;
    state.turnPlays = 0;
    state.sealed = [false, false, false];
    state.over = false;
    state.screen = SCREEN_PLAY;
    opponentPlay();
  }

  /** Can the player play this hand card right now? */
  function canPlay(card) {
    return state.phase === PHASE_REVEAL && state.turnPlays < MAX_PLAY_PER_TURN
      && state.player.energy >= card.cost && !state.over;
  }

  /** The player lays a card into a lane. Returns false when the move is illegal. */
  function playCard(handIndex, lane) {
    if (!state.player.hand[handIndex] || lane < 0 || lane >= LANES) return false;
    const card = state.player.hand[handIndex];
    if (!canPlay(card)) return false;
    state.player.hand.splice(handIndex, 1);
    state.player.energy -= card.cost;
    state.lanes[lane].player.push({ card, owner: 'player' });
    if (card.shield) state.sealed[lane] = true;
    state.turnPlays += 1;
    if (state.turnPlays >= MAX_PLAY_PER_TURN || state.player.hand.length === 0 || state.player.energy <= 0) {
      resolveLanes();
    }
    return true;
  }

  /** Draw back up to the hand size, then start the next round with the opponent playing. */
  function nextRound() {
    if (state.over) return;
    state.turn += 1;
    state.turnPlays = 0;
    state.sealed = [false, false, false];
    for (const who of ['player', 'opponent']) {
      const cat = state[who];
      cat.energy = Math.min(MAX_ENERGY, cat.energy + 1);
      while (cat.hand.length < HAND_SIZE && cat.deck.length > 0) cat.hand.push(cat.deck.shift());
    }
    state.phase = PHASE_OPPONENT;
    state.banner = 'Rusty is scheming...';
    opponentPlay();
  }

  /** The player passes (no more plays this round): lanes resolve at once. */
  function pass() {
    if (state.phase !== PHASE_REVEAL || state.over) return false;
    resolveLanes();
    return true;
  }

  /** The opponent plays its cards, face up: one into its strongest threatened lane,
      then a second (if it can) either to combine there or to counter the player's lead. */
  function opponentPlay() {
    const foe = state.opponent;
    const playable = foe.hand
      .map((card, index) => ({ card, index }))
      .filter((it) => it.card.cost <= foe.energy)
      .sort((a, b) => (b.card.power + (b.card.shield ? 3 : 0)) - (a.card.power + (a.card.shield ? 3 : 0)));
    if (playable.length === 0) {
      state.phase = PHASE_REVEAL;
      state.banner = 'Rusty passes. Your turn!';
      return;
    }
    // Threat of each lane for the opponent: where it is closest to taking a point.
    let bestLane = 0;
    let bestScore = -Infinity;
    for (let lane = 0; lane < LANES; lane += 1) {
      const side = state.lanes[lane].opponent;
      const yours = lanePower(state.lanes[lane].player);
      const mine = lanePower(side);
      const score = (mine - yours) + (side.length > 0 ? 1 : 0);
      if (score > bestScore) { bestScore = score; bestLane = lane; }
    }
    const pick = playable[0];
    foe.hand.splice(pick.index, 1);
    foe.energy -= pick.card.cost;
    state.lanes[bestLane].opponent.push({ card: pick.card, owner: 'opponent' });
    // A second play: combine with a same-family card already down, if affordable.
    if (playable.length > 1 && foe.energy > 0 && foe.hand.length > 0) {
      const combo = foe.hand
        .map((card, index) => ({ card, index }))
        .filter((it) => it.card.cost <= foe.energy
          && it.card.family === state.lanes[bestLane].opponent[0].card.family);
      const extra = combo[0] ?? (foe.hand.map((card, index) => ({ card, index }))
        .filter((it) => it.card.cost <= foe.energy)[0] ?? null);
      if (extra) {
        foe.hand.splice(extra.index, 1);
        foe.energy -= extra.card.cost;
        state.lanes[bestLane].opponent.push({ card: extra.card, owner: 'opponent' });
      }
    }
    state.phase = PHASE_REVEAL;
    state.banner = 'Rusty played. Match it or take another lane!';
  }

  /** Score every lane: the higher power sum takes the lane (a shield seals it). */
  function resolveLanes() {
    state.phase = PHASE_RESOLVE;
    state.lastWinner = null;
    for (let lane = 0; lane < LANES; lane += 1) {
      if (state.sealed[lane]) continue; // shield: nobody scores here
      const mine = lanePower(state.lanes[lane].player);
      const theirs = lanePower(state.lanes[lane].opponent);
      if (mine > theirs) { state.player.points += 1; state.lastWinner = lane; }
      else if (theirs > mine) { state.opponent.points += 1; state.lastWinner = lane; }
      // A tie scores nobody: the lane's cards cancel out.
    }
    if (state.player.points >= TARGET_POINTS) {
      state.over = true;
      state.screen = SCREEN_WIN;
    } else if (state.opponent.points >= TARGET_POINTS) {
      state.over = true;
      state.screen = SCREEN_LOSS;
    }
    if (!state.over) {
      state.banner = 'Lanes scored. On to the next round!';
      // Lane clear happens visually after the score flash; the caller calls nextRound().
    }
  }

  return { state, reset, playCard, pass, nextRound, canPlay, comboBonus };
}
