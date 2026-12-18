// Cogs & Cats — rendering. The 1280x720 table: three lanes down the middle, the
// opponent's hand face-down at the top, the player's fanned hand at the bottom, card
// faces with large readable cost/power numbers and a family mark that is colour AND
// shape. Also paints the title, win and loss screens and every live fx animation.
import { FIELD, FONT, PALETTE } from './config.js';
import { FAMILIES } from './cards.js';
import { LANES, SCREEN_LOSS, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './rules.js';
import { createHud } from './hud.js';

const LANE = { width: 300, height: 300, gap: 40 };
const CARD = { width: 96, height: 132 };

export function createRenderer(canvas) {
  const g = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const hud = createHud(g, text);

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, colour, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    g.font = fonts.get(key);
    g.fillStyle = colour;
    g.textAlign = align;
    g.fillText(value, x, y);
  }

  /** Roundrect helper (path only; the caller fills or strokes). */
  function rrect(x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /** The family mark: colour AND a distinct shape, so cards read without any words. */
  function familyMark(family, x, y, size) {
    const fam = FAMILIES[family];
    g.fillStyle = fam.dark;
    if (fam.mark === 'triangle') {
      g.beginPath(); g.moveTo(x, y - size); g.lineTo(x + size, y + size * 0.7); g.lineTo(x - size, y + size * 0.7); g.closePath(); g.fill();
    } else if (fam.mark === 'gear') {
      g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
      g.fillStyle = fam.colour;
      g.beginPath(); g.arc(x, y, size * 0.45, 0, Math.PI * 2); g.fill();
      g.fillStyle = fam.dark;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath(); g.arc(x + Math.cos(a) * size, y + Math.sin(a) * size, size * 0.22, 0, Math.PI * 2); g.fill();
      }
    } else if (fam.mark === 'square') {
      g.fillRect(x - size, y - size, size * 2, size * 2);
      g.fillStyle = fam.colour;
      g.fillRect(x - size * 0.4, y - size * 0.4, size * 0.8, size * 0.8);
    } else { // crescent
      g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
      g.fillStyle = fam.colour;
      g.beginPath(); g.arc(x + size * 0.45, y - size * 0.2, size * 0.75, 0, Math.PI * 2); g.fill();
    }
  }

  /** One card face. Large cost badge (hexagon, top-left), power number (right), name, mark. */
  function cardFace(card, x, y, w, h, faceDown = false) {
    const fam = FAMILIES[card.family];
    rrect(x, y, w, h, 10);
    g.fillStyle = faceDown ? '#232838' : '#f4f1ea';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = faceDown ? '#3a4258' : fam.colour;
    g.stroke();
    if (faceDown) {
      familyMark('spark', x + w / 2, y + h * 0.42, 16);
      text('?', x + w / 2, y + h * 0.88, 30, '#4a5470', 'center');
      return;
    }
    // Family banner stripe along the top.
    rrect(x + 4, y + 4, w - 8, 20, 6);
    g.fillStyle = fam.colour; g.fill();
    familyMark(card.family, x + 16, y + 14, 7);
    // Cost badge: a hexagon, top-left, big number.
    g.fillStyle = '#2b2f3e';
    g.beginPath();
    const cx = x + 22, cy = y + 48, r = 16;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      g[i === 0 ? 'moveTo' : 'lineTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath(); g.fill();
    text(String(card.cost), cx, cy + 7, 20, '#ffe27a', 'center', 'bold');
    if (!card.shield) {
      text(String(card.power), x + w - 12, y + h * 0.62, 40, '#22252f', 'right', 'bold');
      text('PWR', x + w - 12, y + h * 0.62 + 22, 12, '#8a8578', 'right');
    } else {
      // Shield cards: a shield shape instead of power.
      g.fillStyle = fam.dark;
      g.beginPath();
      g.moveTo(x + w / 2, y + 36);
      g.lineTo(x + w / 2 + 24, y + 50);
      g.lineTo(x + w / 2, y + 86);
      g.lineTo(x + w / 2 - 24, y + 50);
      g.closePath(); g.fill();
      text('BLOCK', x + w / 2, y + h - 12, 13, '#22252f', 'center', 'bold');
    }
    text(card.name, x + w / 2 + 8, y + h - 14, 13, '#22252f', 'center', 'bold');
  }

  function laneX(lane) {
    const total = LANES * LANE.width + (LANES - 1) * LANE.gap;
    return (FIELD.width - total) / 2 + lane * (LANE.width + LANE.gap);
  }

  /** The table: lanes with each side's played cards and their totals. */
  function drawTable(state) {
    g.fillStyle = '#1d4034';
    g.fillRect(0, 0, FIELD.width, FIELD.height);
    g.fillStyle = '#173629';
    g.fillRect(0, FIELD.height / 2 - 4, FIELD.width, 8);
    for (let lane = 0; lane < LANES; lane += 1) {
      const x = laneX(lane);
      rrect(x, 120, LANE.width, LANE.height, 14);
      g.fillStyle = state.sealed[lane] ? '#3d3d46' : '#20493b';
      g.fill();
      g.strokeStyle = state.lastWinner === lane ? '#ffd97a' : '#2f5c4b';
      g.lineWidth = state.lastWinner === lane ? 5 : 2;
      g.stroke();
      text(`Lane ${lane + 1}`, x + LANE.width / 2, 142, 16, '#9fc4ae', 'center');
      if (state.sealed[lane]) text('SEALED', x + LANE.width / 2, 412, 18, '#b9b9c9', 'center', 'bold');
      drawLaneSide(state.lanes[lane].opponent, x, 150);
      drawLaneSide(state.lanes[lane].player, x, 262);
      text(`${sideTotal(state.lanes[lane].opponent)}`, x + 10, 260, 22, '#ff9d7a', 'left', 'bold');
      text(`${sideTotal(state.lanes[lane].player)}`, x + 10, 416, 22, '#7fe0ff', 'left', 'bold');
    }
  }

  function sideTotal(plays) {
    return plays.reduce((sum, p) => sum + p.card.power, 0);
  }

  function drawLaneSide(plays, x, y) {
    const w = 74, h = 100;
    for (let i = 0; i < plays.length; i += 1) {
      cardFace(plays[i].card, x + 12 + i * (w + 8), y, w, h, false);
    }
  }

  function drawHands(state, selected) {
    // The opponent's face-down hand, fanned along the top.
    const foe = state.opponent.hand;
    for (let i = 0; i < foe.length; i += 1) {
      const w = 70, h = 96;
      const x = FIELD.width / 2 - (foe.length * (w + 8)) / 2 + i * (w + 8);
      cardFace(foe[i], x, 14, w, h, true);
    }
    // The player's fanned hand at the bottom, the selected one lifted.
    const hand = state.player.hand;
    const w = CARD.width, h = CARD.height;
    for (let i = 0; i < hand.length; i += 1) {
      const spread = Math.min(110, 560 / Math.max(1, hand.length));
      const x = FIELD.width / 2 - (hand.length * spread) / 2 + i * spread - w / 2 + spread / 2;
      const lift = selected === i ? -46 : 0;
      const tilt = (i - (hand.length - 1) / 2) * 2.5;
      g.save();
      g.translate(x + w / 2, 708 + lift);
      g.rotate((tilt * Math.PI) / 180);
      g.shadowColor = 'rgba(0,0,0,0.5)';
      g.shadowBlur = selected === i ? 18 : 6;
      cardFace(hand[i], -w / 2, -h, w, h, false);
      g.restore();
      if (selected === i) text('▶ click a lane', x + w / 2, 708 - h - 60, 18, '#ffd97a', 'center', 'bold');
    }
  }

  function drawFx(fx) {
    if (!fx) return;
    for (const e of fx.live) {
      const p = e.t / e.dur;
      if (e.kind === 'flare') {
        g.globalAlpha = 1 - p;
        text(e.text, e.x, e.y - p * 40, 30, '#ffd97a', 'center', 'bold');
        g.globalAlpha = 1;
      } else if (e.kind === 'confetti') {
        g.save();
        g.translate(e.x, e.y + e.vy * e.t);
        g.rotate(e.rot + e.vr * e.t);
        g.fillStyle = e.colour;
        g.fillRect(-6, -3, 12, 6);
        g.restore();
      }
    }
  }

  function drawPanel(title, lines, prompt) { drawPanelAt(title, lines, prompt, (FIELD.height - (130 + lines.length * 38 + 90)) / 2); }

  function drawPanelAt(title, lines, prompt, y) {
    const width = 760, top = 130, line = 38, bottom = 90;
    const height = top + lines.length * line + bottom;
    const x = (FIELD.width - width) / 2;
    rrect(x, y, width, height, 18);
    g.fillStyle = '#252b38'; g.fill();
    g.strokeStyle = '#3a4258'; g.lineWidth = 3; g.stroke();
    text(title, FIELD.width / 2, y + 88, 52, '#ffd97a', 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) text(lines[i], FIELD.width / 2, y + top + 16 + i * line, 21, '#cfd6e4', 'center');
    text(prompt, FIELD.width / 2, y + height - 40, 22, '#7fe0ff', 'center', 'bold');
  }

  /** Two big fanned gadget cards behind the title, at a given centre y. */
  function titleCards(cy) {
    const demo = [
      { id: 'coil', name: 'Tesla Coil', family: 'spark', cost: 5, power: 8, shield: false },
      { id: 'crane', name: 'Gear Crane', family: 'cog', cost: 6, power: 9, shield: false },
    ];
    g.save(); g.translate(FIELD.width / 2, cy); g.rotate(-0.12);
    cardFace(demo[0], -CARD.width - 14, -CARD.height / 2, CARD.width, CARD.height);
    g.restore();
    g.save(); g.translate(FIELD.width / 2, cy); g.rotate(0.12);
    cardFace(demo[1], 14, -CARD.height / 2, CARD.width, CARD.height);
    g.restore();
  }

  /** Paint one frame. `selected` is the hand index the player has lifted (or -1). */
  function draw(state, selected, fx) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PALETTE.backdrop;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    if (state.screen === SCREEN_TITLE) {
      drawTable(state);
      g.fillStyle = 'rgba(12,14,20,0.85)';
      g.fillRect(0, 0, FIELD.width, FIELD.height);
      text('COGS & CATS', FIELD.width / 2, 108, 72, '#ffd97a', 'center', 'bold');
      text('Two rival repair-shop cats. Three lanes. Five points takes the match.', FIELD.width / 2, 152, 21, '#cfd6e4', 'center');
      drawPanelAt('HOW TO DUEL', [
        'Rusty plays first, face up — read him, then answer.',
        'Play up to 2 cards a turn. Energy grows +1 each round.',
        'Same family in a lane: +2 combo. A shield seals a lane.',
        'Win a lane (higher power) to score. First to 5 wins.',
      ], 'Press SPACE or click to duel', 178);
      titleCards(600);
      return;
    }
    if (state.screen === SCREEN_WIN || state.screen === SCREEN_LOSS) {
      drawTable(state);
      drawHands(state, -1);
      const won = state.screen === SCREEN_WIN;
      g.fillStyle = 'rgba(12,14,20,0.78)';
      g.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel(won ? 'MITTENS WINS!' : 'RUSTY WINS...', [
        `Final score  ${state.player.points} — ${state.opponent.points}`,
        won ? 'The shop stays open. Purr-fect work.' : 'Rusty sweeps the floor with you. Rematch?',
      ], 'Press SPACE for a rematch');
      if (won) drawFx(fx);
      return;
    }
    drawTable(state);
    hud.catStrip(state.opponent, 24, 74, false);
    hud.catStrip(state.player, 24, 448, true);
    hud.banner(state, 486, FIELD.width);
    drawHands(state, selected);
    drawFx(fx);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, laneX, text };
}
