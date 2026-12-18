// Cogs & Cats — the HUD: energy gauges, the score paws, the turn banner and the round
// counter, drawn over the table. Everything reads at thumbnail size: numbers large,
// colours loud, the score shown as filled paw points.
import { MAX_ENERGY, TARGET_POINTS } from './rules.js';

export function createHud(font, text) {
  /** The top banner: whose move it is. */
  function banner(state, y, width) {
    text(state.banner, width / 2, y, 26, '#ffd97a', 'center');
    text(`Round ${state.turn}`, width / 2, y + 32, 18, '#8b93a3', 'center');
  }

  /** One cat's strip: name, energy pips, score paws. */
  function catStrip(side, x, y, isPlayer) {
    text(side.name, x, y, 24, isPlayer ? '#7fe0ff' : '#ff9d7a', 'left');
    text(`Energy ${side.energy}/${MAX_ENERGY}`, x, y + 28, 18, '#cfd6e4', 'left');
    // Energy pips: diamonds (shape, not just colour), filled = unspent energy.
    for (let i = 0; i < MAX_ENERGY; i += 1) {
      const filled = i < side.energy;
      const px = x + 150 + i * 16;
      // diamond pips (shape, not just colour)
      font.fillStyle = filled ? (isPlayer ? '#7fe0ff' : '#ff9d7a') : '#2a3040';
      font.beginPath();
      font.moveTo(px, y - 2); font.lineTo(px + 6, y + 6); font.lineTo(px, y + 14); font.lineTo(px - 6, y + 6);
      font.closePath(); font.fill();
    }
    // Score: paw points out of 5.
    const pawX = x + 470;
    text(`${side.points}`, pawX - 26, y + 8, 30, '#ffd97a', 'right');
    for (let i = 0; i < TARGET_POINTS; i += 1) {
      const filled = i < side.points;
      const px = pawX + i * 26;
      drawPaw(font, px, y + 6, filled ? (isPlayer ? '#7fe0ff' : '#ff9d7a') : '#2a3040');
    }
  }

  return { banner, catStrip };
}

/** A little paw print: one big pad + three toes (a shape, so score reads without colour). */
function drawPaw(g, x, y, colour) {
  g.fillStyle = colour;
  g.beginPath(); g.ellipse(x, y + 6, 8, 6, 0, 0, Math.PI * 2); g.fill();
  for (let i = -1; i <= 1; i += 1) {
    g.beginPath(); g.arc(x + i * 7, y - 4, 3.2, 0, Math.PI * 2); g.fill();
  }
}
