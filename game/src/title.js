// Cogs & Cats — the title, win and loss screens: what each one does when confirmed,
// and the win flourish. The renderer paints them; this module owns the transitions
// so the main loop stays a thin scheduler.
import { SCREEN_LOSS, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './rules.js';
import { SOUND } from './fx.js';

export function createScreens(game, fx) {
  /** React to a confirm press on a non-play screen. */
  function confirm() {
    const screen = game.state.screen;
    if (screen === SCREEN_TITLE) {
      game.reset();
      fx.clear();
      SOUND.deal();
      return true;
    }
    if (screen === SCREEN_WIN || screen === SCREEN_LOSS) {
      game.reset();
      fx.clear();
      SOUND.deal();
      return true;
    }
    return false;
  }

  /** The win flourish: confetti. Called once when a win is detected. */
  function celebrate() {
    if (game.state.screen === SCREEN_WIN) fx.confetti(1280, 720);
    else if (game.state.screen === SCREEN_LOSS) SOUND.loss();
  }

  return { confirm, celebrate };
}
