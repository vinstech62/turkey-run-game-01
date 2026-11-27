// The screenshot scenes behind ?shot=start|play|end|escape. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot — chase the nearest corn, keep clear of
// knives, ovens and ground clutter, run right when the farmer closes in —
// so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { FARMER, FIELD, GOAL_METRES, STEP } from './config.js';
import {
  EVENT_ESCAPED, EVENT_OVER, KIND_CORN, KIND_FENCE, KIND_HAY, KIND_KNIFE,
  KIND_MUD, KIND_OVEN, KIND_THROWN,
} from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const ESCAPE_SECONDS = 30;
/** How far ahead, in seconds, the autopilot reacts: the play scene's pilot
 * looks well ahead and keeps all its lives; the end scene's looks only a
 * moment ahead, so it is caught out once the knives speed up, as a hurried
 * player is. */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;

/** Steer away from a falling knife whose landing zone covers the turkey. */
function knifeSteer(state, horizon) {
  const player = state.player;
  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  let dx = 0;
  let dy = 0;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.kind === KIND_KNIFE) {
      const reach = horizon >= 0.5 ? 95 : 45;
      if (Math.abs(item.x + item.width / 2 - cx) < reach && item.y + item.height > player.y - 60) {
        dx += cx < item.x + item.width / 2 ? -1 : 1;
      }
    } else if (item.kind === KIND_THROWN) {
      if (item.x > player.x && item.x - player.x < 520 && Math.abs(item.y + item.height / 2 - cy) < 60) {
        dy += cy < item.y + item.height / 2 ? -1 : 1;
      }
    }
  }
  return { x: dx, y: dy };
}

/** Steer around ground clutter and ovens blocking the way ahead. Ovens are
 * tall and lethal, so they get a much longer look-ahead than hay or mud. */
function groundSteer(state) {
  const player = state.player;
  const cy = player.y + player.height / 2;
  let dy = 0;
  for (const item of state.items) {
    if (!item.active) continue;
    if (item.kind !== KIND_HAY && item.kind !== KIND_FENCE && item.kind !== KIND_MUD && item.kind !== KIND_OVEN) continue;
    const lookAhead = item.kind === KIND_OVEN ? 300 : 160;
    const ahead = item.x < player.x + player.width + lookAhead && item.x + item.width > player.x - 30;
    if (!ahead) continue;
    const itemCy = item.y + item.height / 2;
    if (Math.abs(itemCy - cy) < 120) {
      // Fly over it: ovens, hay and fences are all cleared from above.
      dy += cy > itemCy - 40 ? -1 : 1;
    }
  }
  return dy;
}

function autopilot(state, horizon) {
  const player = state.player;
  const steer = knifeSteer(state, horizon);
  let dx = steer.x;
  let dy = steer.y;
  dy += groundSteer(state);

  // Chase the nearest corn when nothing is threatening.
  if (dx === 0 && dy === 0) {
    let corn = null;
    let best = Infinity;
    for (const item of state.items) {
      if (!item.active || item.kind !== KIND_CORN) continue;
      const d = Math.hypot(item.x - player.x, item.y - player.y);
      if (d < best) {
        best = d;
        corn = item;
      }
    }
    if (corn !== null) {
      dx += corn.x > player.x + 12 ? 0.8 : corn.x < player.x - 12 ? -0.8 : 0;
      dy += corn.y > player.y + 12 ? 0.8 : corn.y < player.y - 12 ? -0.8 : 0;
    } else {
      // No corn in sight: drift right and hold the middle of the yard.
      dx += 0.4;
      dy += player.y + player.height / 2 > FIELD.height / 2 ? -0.5 : 0.5;
    }
  }

  // The farmer: run right when he closes in, dash when he is on your tail.
  // And don't hug the right edge: drift back toward the middle of the yard.
  let dash = false;
  if (state.farmer.gap < FARMER.warnGap + 45) {
    dx = Math.max(dx, 0.9);
    if (state.farmer.gap < 100 && player.dashCooldown <= 0) dash = true;
  } else if (player.x > 950) {
    dx -= 0.7;
  }
  const quantize = (v) => (v > 0.2 ? 1 : v < -0.2 ? -1 : 0);
  return { x: quantize(Math.max(-1, Math.min(1, dx))), y: quantize(Math.max(-1, Math.min(1, dy))), dash };
}

/**
 * Set `world` to the named scene (start, play, end or escape; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'end' && name !== 'escape') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'escape') {
    // Start a real run a short sprint from the fence, then run it out.
    state.distance = GOAL_METRES - 55;
    for (let index = 0; index < ESCAPE_SECONDS / STEP; index += 1) {
      const move = autopilot(state, HORIZON_PLAY);
      const events = world.step(STEP, move, move.dash, false);
      if (events & EVENT_ESCAPED) break;
      if (events & EVENT_OVER) break;
    }
    return { screen: state.escaped ? SCREEN_ESCAPED : SCREEN_PLAY, best: state.score };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(state, horizon);
    const events = world.step(STEP, move, name === 'end' ? false : move.dash, false);
    if (events & (EVENT_OVER | EVENT_ESCAPED)) break;
  }
  const over = state.lives === 0 || state.overReason !== null;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
}
