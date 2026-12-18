// Cogs & Cats — keyboard and pointer input. One-shot presses (confirm, next round,
// hand selection with A/D or arrows) queue as bit flags; the pointer picks a hand
// card by its fanned position and a lane by click. Between-frame presses are never
// lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_NEXT = 2;
export const ACTION_LEFT = 4;
export const ACTION_RIGHT = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const NEXT = new Set(['KeyN', 'KeyE']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(target) {
  let actions = 0;
  let pointerLane = -1; // lane clicked since the last take
  let pointerHand = -1; // hand card clicked since the last take

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (NEXT.has(event.code)) { if (!event.repeat) actions |= ACTION_NEXT; }
    else if (LEFT.has(event.code)) { if (!event.repeat) actions |= ACTION_LEFT; }
    else if (RIGHT.has(event.code)) { if (!event.repeat) actions |= ACTION_RIGHT; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => { actions = 0; });

  /** Map a click on the scaled canvas back to the 1280x720 logical point. */
  function toLogical(event) {
    const rect = target.getBoundingClientRect();
    const scale = Math.min(rect.width / 1280, rect.height / 720);
    return {
      x: (event.clientX - rect.left - (rect.width - 1280 * scale) / 2) / scale,
      y: (event.clientY - rect.top - (rect.height - 720 * scale) / 2) / scale,
    };
  }

  target.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    if (p.y < 540 && p.y > 120) {
      pointerLane = Math.floor((p.x - 90) / 340);
      if (pointerLane < 0 || pointerLane > 2) pointerLane = -1;
    } else if (p.y >= 540) {
      pointerHand = 0; // the loop resolves the fanned hand index from the x
      target.__pointerX = p.x;
    } else {
      actions |= ACTION_CONFIRM;
    }
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeLane() {
      const lane = pointerLane;
      pointerLane = -1;
      return lane;
    },
    takeHandPointer() {
      const x = target.__pointerX ?? -1;
      target.__pointerX = undefined;
      return pointerHand >= 0 ? x : -1;
    },
    clearHandPointer() { pointerHand = -1; },
  };
}
