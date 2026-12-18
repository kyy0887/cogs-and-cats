// Cogs & Cats — boot and the one loop. The game moves between four screens: title,
// play, win and loss. Input is read every frame; fx advance with real time. The rules
// module owns all state; this file only schedules, reacts and repaints.
//
// ?seed=N fixes the deal. ?shot=title|play|combo|win|loss (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot — so the same seed always gives the same frame.
import { FIELD } from './config.js';
import { createRandom } from './random.js';
import { createGame, LANES, PHASE_REVEAL, PHASE_RESOLVE, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, SCREEN_LOSS, MAX_PLAY_PER_TURN } from './rules.js';
import { ACTION_CONFIRM, ACTION_LEFT, ACTION_NEXT, ACTION_RIGHT, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createFx } from './fx.js';
import { createScreens } from './title.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const fx = createFx();
const screens = createScreens(game, fx);

let selected = -1; // the hand index the player lifted

function announce(message) { status.textContent = message; }

/** The player's autopilot for the screenshot scenes: greedy lane targeting. */
function autopilot(strong) {
  const state = game.state;
  if (state.phase !== PHASE_REVEAL || state.turnPlays >= MAX_PLAY_PER_TURN) return;
  let bestIndex = -1, bestLane = -1, bestGain = -Infinity;
  for (let i = 0; i < state.player.hand.length; i += 1) {
    const card = state.player.hand[i];
    if (card.cost > state.player.energy) continue;
    for (let lane = 0; lane < LANES; lane += 1) {
      const mine = state.lanes[lane].player.reduce((s, p) => s + p.card.power, 0);
      const theirs = state.lanes[lane].opponent.reduce((s, p) => s + p.card.power, 0);
      const gain = strong ? (card.power - Math.max(0, theirs - mine)) : (card.power - 100);
      if (gain > bestGain) { bestGain = gain; bestIndex = i; bestLane = lane; }
    }
  }
  if (strong && bestIndex >= 0) game.playCard(bestIndex, bestLane);
  // A weak autopilot passes: it never plays, so Rusty takes lane after lane.
}

/** One player action per call, then the round resolves; used by the shot stager. */
function advanceRound(strong) {
  autopilot(strong);
  if (game.state.phase === PHASE_REVEAL) game.pass(); // nothing affordable: resolve now
  if (game.state.phase === PHASE_RESOLVE) game.nextRound();
}

function stageShot(name) {
  game.state.screen = SCREEN_TITLE;
  if (name !== 'title') game.reset();
  if (name === 'play') {
    for (let i = 0; i < 3; i += 1) advanceRound(true);
    selected = -1;
    fx.clear();
  } else if (name === 'combo') {
    for (let i = 0; i < 4; i += 1) advanceRound(true);
    fx.comboFlare(renderer.laneX(1) + 150, 250, '+2 COMBO');
  } else if (name === 'win' || name === 'loss') {
    for (let i = 0; i < 60 && !game.state.over; i += 1) advanceRound(name === 'win');
    screens.celebrate();
    if (name === 'win') { for (const e of fx.live) e.t = e.dur * 0.45; } // mid-burst confetti
  }
}

function runGame() {
  const input = createInput(canvas);

  function handleActions() {
    const state = game.state;
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) screens.confirm();
    if (state.screen !== SCREEN_PLAY) return;
    if (state.phase === PHASE_RESOLVE && actions & ACTION_NEXT) game.nextRound();
    else if (state.phase === PHASE_REVEAL && actions & ACTION_NEXT) {
      // N during your move: pass — resolve the lanes now.
      if (game.pass()) selected = -1;
    }
    // Keyboard hand selection.
    if (actions & ACTION_LEFT) { selected = Math.max(0, selected < 0 ? state.player.hand.length - 1 : selected - 1); }
    if (actions & ACTION_RIGHT) { selected = Math.min(state.player.hand.length - 1, selected + 1); }
    // Pointer: pick a hand card by x, then a lane.
    const px = input.takeHandPointer();
    if (px >= 0 && state.phase === PHASE_REVEAL) {
      const hand = state.player.hand;
      const spread = Math.min(110, 560 / Math.max(1, hand.length));
      const firstCentre = FIELD.width / 2 - (hand.length * spread) / 2 + spread / 2;
      selected = Math.max(0, Math.min(hand.length - 1, Math.round((px - firstCentre) / spread)));
    }
    const lane = input.takeLane();
    if (lane >= 0 && selected >= 0 && state.phase === PHASE_REVEAL) {
      const card = state.player.hand[selected];
      if (game.playCard(selected, lane)) {
        fx.slideCard({ x: 0, y: 0 }, { x: renderer.laneX(lane), y: 0 }, () => {});
        announce(`${card.name} into lane ${lane + 1}.`);
        selected = -1;
        if (state.phase === PHASE_RESOLVE) {
          const scored = state.lastWinner;
          if (scored !== null) fx.scorePop(renderer.laneX(scored) + 150, 250, 'POINT!');
          announce('Lanes scored. Press N for the next round.');
        }
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    fx.update(Math.min((now - (frame.last ?? now)) / 1000, 0.1));
    frame.last = now;
    handleActions();
    // On a win/loss trigger (a second play that resolves the match) celebrate once.
    if (game.state.over && !frame.celebrated) {
      frame.celebrated = true;
      screens.celebrate();
    }
    if (!game.state.over) frame.celebrated = false;
    renderer.draw(game.state, selected, fx);
  }
  frame.last = 0;

  game.state.screen = SCREEN_TITLE;
  announce('Cogs & Cats. Press Space or click to duel.');
  requestAnimationFrame(frame);
}

if (shot) {
  stageShot(shot);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, -1, fx);
    painted += 1;
    if (painted < 2) setTimeout(paint, 50);
    else window.__shotReady = true;
  }
  setTimeout(paint, 50);
} else {
  runGame();
}
