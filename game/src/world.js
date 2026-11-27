// The game's rules and state, with no drawing and no browser in it: the
// turkey, the chasing farmer (as a gap that shrinks when you stumble), the
// scrolling farmyard, its ovens, hay, fences, mud, falling and thrown
// carving knives, corn and feathers, score, distance, lives and levels.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import {
  CORN, FARMER, FEATHER, FIELD, GOAL_METRES, KNIFE, LEVEL, LIVES,
  METRES_PER_PIXEL, OBSTACLE, POOL_SIZE, SCROLL, THROWN, TURKEY,
} from './config.js';
import { range } from './random.js';

export const KIND_HAY = 0;
export const KIND_FENCE = 1;
export const KIND_MUD = 2;
export const KIND_OVEN = 3;
export const KIND_KNIFE = 4;
export const KIND_THROWN = 5;
export const KIND_CORN = 6;
export const KIND_FEATHER = 7;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_STUMBLE = 4;
export const EVENT_OVER = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_DASH = 32;
export const EVENT_FEATHER = 64;
export const EVENT_THROW = 128;

export const MAX_LIVES = 5;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 320, y: 480, width: TURKEY.width, height: TURKEY.height,
    invulnerable: 0, dashTime: 0, dashCooldown: 0, slowTime: 0, runPhase: 0,
  };
  const farmer = { gap: FARMER.startGap, windup: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false, kind: KIND_HAY, x: 0, y: 0, width: 0, height: 0,
      speed: 0, vy: 0, vx: 0, hit: false, timer: 0, seed: 0,
    });
  }
  const particles = [];
  for (let index = 0; index < 128; index += 1) {
    particles.push({
      active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, size: 3, color: '#ffffff',
    });
  }
  const state = {
    player, farmer, items, particles,
    score: 0, cornScore: 0, distance: 0, lives: LIVES, level: 1,
    elapsed: 0, scroll: SCROLL.base, overReason: null, escaped: false,
    knifeTimer: KNIFE.interval, cornTimer: CORN.interval,
    featherTimer: FEATHER.interval, obstacleTimer: OBSTACLE.interval,
    throwTimer: THROWN.interval, dustTimer: 0, smokeTimer: 0,
  };

  function reset() {
    player.x = 320;
    player.y = 480;
    player.invulnerable = 0;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.slowTime = 0;
    player.runPhase = 0;
    farmer.gap = FARMER.startGap;
    farmer.windup = 0;
    for (const item of items) item.active = false;
    for (const puff of particles) puff.active = false;
    state.score = 0;
    state.cornScore = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.scroll = SCROLL.base;
    state.overReason = null;
    state.escaped = false;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval;
    state.featherTimer = FEATHER.interval;
    state.obstacleTimer = OBSTACLE.interval;
    state.throwTimer = THROWN.interval;
    state.dustTimer = 0;
    state.smokeTimer = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function burst(x, y, kind, count, color, speed, size, life) {
    for (let n = 0; n < count; n += 1) {
      const puff = freeParticle();
      if (puff === null) return;
      const angle = random() * Math.PI * 2;
      const power = speed * (0.4 + random() * 0.8);
      puff.active = true;
      puff.kind = kind;
      puff.x = x;
      puff.y = y;
      puff.vx = Math.cos(angle) * power;
      puff.vy = Math.sin(angle) * power - speed * 0.3;
      puff.size = size * (0.6 + random() * 0.8);
      puff.maxLife = life * (0.6 + random() * 0.8);
      puff.life = puff.maxLife;
      puff.color = color;
    }
  }

  function spawnGroundObstacle() {
    const item = freeItem();
    if (item === null) return;
    const roll = random();
    item.active = true;
    item.hit = false;
    item.timer = 0;
    item.seed = random();
    item.x = FIELD.width + 60;
    if (roll < 0.36) {
      item.kind = KIND_HAY;
      item.width = OBSTACLE.hay.width;
      item.height = OBSTACLE.hay.height;
    } else if (roll < 0.60) {
      item.kind = KIND_FENCE;
      item.width = OBSTACLE.fence.width;
      item.height = OBSTACLE.fence.height;
    } else if (roll < 0.82) {
      item.kind = KIND_MUD;
      item.width = OBSTACLE.mud.width;
      item.height = OBSTACLE.mud.height;
    } else {
      item.kind = KIND_OVEN;
      item.width = OBSTACLE.oven.width;
      item.height = OBSTACLE.oven.height;
    }
    item.y = FIELD.groundY - item.height;
    item.speed = 0;
    item.vy = 0;
    item.vx = 0;
  }

  function spawnKnife() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_KNIFE;
    item.hit = false;
    item.timer = 0;
    item.seed = random();
    item.width = KNIFE.width;
    item.height = KNIFE.height;
    item.x = range(random, 120, FIELD.width - 120);
    item.y = -item.height - 10;
    item.speed = KNIFE.fallSpeed + KNIFE.fallSpeedPerLevel * (state.level - 1) + random() * 60;
    item.vy = 0;
    item.vx = 0;
  }

  function spawnCornCluster() {
    const count = 2 + Math.floor(random() * (CORN.cluster - 1));
    const baseY = range(random, 160, 560);
    for (let n = 0; n < count; n += 1) {
      const item = freeItem();
      if (item === null) return;
      item.active = true;
      item.kind = KIND_CORN;
      item.hit = false;
      item.timer = 0;
      item.seed = random();
      item.width = CORN.size;
      item.height = CORN.size;
      item.x = FIELD.width + 60 + n * 52;
      item.y = Math.min(600, Math.max(140, baseY + (random() - 0.5) * 90));
      item.speed = 0;
      item.vy = 0;
      item.vx = 0;
    }
  }

  function spawnFeather() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_FEATHER;
    item.hit = false;
    item.timer = 0;
    item.seed = random();
    item.width = FEATHER.size;
    item.height = FEATHER.size;
    item.x = FIELD.width + 60;
    item.y = range(random, 150, 500);
    item.speed = 0;
    item.vy = 0;
    item.vx = 0;
  }

  function spawnThrownKnife() {
    const item = freeItem();
    if (item === null) return;
    const fromX = Math.max(30, player.x - farmer.gap);
    item.active = true;
    item.kind = KIND_THROWN;
    item.hit = false;
    item.timer = 0;
    item.seed = random();
    item.width = THROWN.width;
    item.height = THROWN.height;
    item.x = fromX + FARMER.width;
    item.y = player.y - 30;
    item.vx = THROWN.speed;
    item.vy = 0;
    item.speed = 0;
  }

  function obstacleInterval() {
    return Math.max(OBSTACLE.minInterval, OBSTACLE.interval * OBSTACLE.intervalScale ** (state.level - 1));
  }

  function knifeInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * KNIFE.intervalScale ** (state.level - 1));
  }

  function hurt(reason) {
    state.lives -= 1;
    player.invulnerable = TURKEY.invulnerable;
    farmer.gap = Math.max(0, farmer.gap - FARMER.hitLoss);
    burst(player.x + player.width / 2, player.y + player.height / 2, 1, 14, '#f3e2c7', 170, 5, 0.7);
    if (state.lives <= 0) {
      state.overReason = reason;
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  /**
   * One fixed step. `move` is {x, y} in -1..1; `dash` asks for a dash burst.
   * With `harmless` set (the title screen's backdrop) things scroll and fall
   * but nothing touches the player and nothing scores.
   */
  function step(dt, move, dash, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));
    state.scroll = Math.min(SCROLL.max, SCROLL.base + SCROLL.perLevel * (state.level - 1));

    if (!harmless) {
      state.distance += state.scroll * METRES_PER_PIXEL * dt;
      if (state.distance >= GOAL_METRES) {
        state.distance = GOAL_METRES;
        state.escaped = true;
        return EVENT_ESCAPED;
      }
    }

    // Dash: a short burst of speed with its own cooldown.
    if (dash && player.dashCooldown <= 0 && player.dashTime <= 0) {
      player.dashTime = TURKEY.dashTime;
      player.dashCooldown = TURKEY.dashCooldown;
      events |= EVENT_DASH;
      burst(player.x, player.y + player.height / 2, 0, 8, '#d8c8b8', 120, 4, 0.4);
    }
    if (player.dashTime > 0) player.dashTime -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.slowTime > 0) player.slowTime -= dt;

    const speed = (player.dashTime > 0 ? TURKEY.dashSpeed : TURKEY.speed)
      * (player.slowTime > 0 ? 0.55 : 1);
    const length = Math.hypot(move.x, move.y);
    const nx = length > 1 ? move.x / length : move.x;
    const ny = length > 1 ? move.y / length : move.y;
    player.x = Math.min(TURKEY.maxX, Math.max(TURKEY.minX, player.x + nx * speed * dt));
    player.y = Math.min(TURKEY.maxY, Math.max(TURKEY.minY, player.y + ny * speed * dt));
    if (nx !== 0 || ny !== 0) player.runPhase += dt * (player.dashTime > 0 ? 22 : 13);

    // The farmer: he gains while you dawdle or move left, loses while you run.
    if (!harmless) {
      let regain = FARMER.regain;
      if (nx > 0) regain += FARMER.rightBonus;
      else if (nx < 0) regain -= FARMER.leftPenalty;
      farmer.gap = Math.min(FARMER.maxGap, Math.max(0, farmer.gap + regain * dt));
      if (farmer.gap <= 0) {
        state.overReason = 'farmer';
        return EVENT_OVER;
      }
    }

    // Spawning.
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnKnife();
      state.knifeTimer += knifeInterval();
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornCluster();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }
    state.featherTimer -= dt;
    if (state.featherTimer <= 0) {
      spawnFeather();
      state.featherTimer += FEATHER.interval;
    }
    state.obstacleTimer -= dt;
    if (state.obstacleTimer <= 0) {
      spawnGroundObstacle();
      state.obstacleTimer += obstacleInterval();
    }
    if (!harmless && state.level >= THROWN.minLevel) {
      if (farmer.windup > 0) {
        farmer.windup -= dt;
        if (farmer.windup <= 0) {
          spawnThrownKnife();
          state.throwTimer = THROWN.interval * (0.9 + random() * 0.3);
          events |= EVENT_THROW;
        }
      } else {
        state.throwTimer -= dt;
        if (state.throwTimer <= 0.5) farmer.windup = 0.5;
      }
    }

    // Running dust at the turkey's feet.
    state.dustTimer -= dt;
    if (state.dustTimer <= 0 && (nx !== 0 || ny !== 0) && player.y > FIELD.groundY - 130) {
      const puff = freeParticle();
      if (puff !== null) {
        puff.active = true;
        puff.kind = 0;
        puff.x = player.x + 8;
        puff.y = FIELD.groundY - 4;
        puff.vx = -40 - random() * 40;
        puff.vy = -25 - random() * 30;
        puff.size = 4 + random() * 3;
        puff.maxLife = 0.5;
        puff.life = 0.5;
        puff.color = '#c9a87e';
      }
      state.dustTimer = 0.12;
    }
    // Oven chimney smoke.
    state.smokeTimer -= dt;
    if (state.smokeTimer <= 0) {
      for (const item of items) {
        if (!item.active || item.kind !== KIND_OVEN) continue;
        const puff = freeParticle();
        if (puff === null) break;
        puff.active = true;
        puff.kind = 2;
        puff.x = item.x + item.width - 16;
        puff.y = item.y - 6;
        puff.vx = -12 - random() * 10;
        puff.vy = -46 - random() * 20;
        puff.size = 5 + random() * 4;
        puff.maxLife = 1.1;
        puff.life = 1.1;
        puff.color = '#8d8578';
        break;
      }
      state.smokeTimer = 0.4;
    }

    // Move and collide everything.
    let inMud = false;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        item.y += item.speed * dt;
        item.timer += dt;
        if (item.y > FIELD.groundY) {
          item.active = false;
          burst(item.x + item.width / 2, FIELD.groundY, 0, 5, '#b98a56', 90, 4, 0.35);
        }
      } else if (item.kind === KIND_THROWN) {
        item.x -= (item.vx + state.scroll * 0.4) * dt;
        item.y += item.vy * dt;
        item.timer += dt;
        if (item.x < -70 || item.y > FIELD.groundY + 30) item.active = false;
      } else {
        item.x -= state.scroll * dt;
        if (item.x < -160) {
          item.active = false;
          continue;
        }
      }
      if (harmless || !overlaps(item, player)) {
        if (item.kind === KIND_MUD && overlaps(item, player)) inMud = true;
        continue;
      }
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.cornScore += CORN.points;
        events |= EVENT_CORN;
        burst(item.x + item.width / 2, item.y + item.height / 2, 3, 8, '#ffd23e', 130, 4, 0.5);
      } else if (item.kind === KIND_FEATHER) {
        item.active = false;
        state.cornScore += FEATHER.points;
        state.lives = Math.min(MAX_LIVES, state.lives + 1);
        events |= EVENT_FEATHER;
        burst(item.x + item.width / 2, item.y + item.height / 2, 3, 12, '#f3e2c7', 150, 4, 0.6);
      } else if (item.kind === KIND_MUD) {
        inMud = true;
      } else if (item.kind === KIND_HAY || item.kind === KIND_FENCE) {
        if (!item.hit) {
          item.hit = true;
          farmer.gap = Math.max(0, farmer.gap - FARMER.stumbleLoss);
          player.slowTime = 0.5;
          player.x = Math.max(TURKEY.minX, player.x - 26);
          events |= EVENT_STUMBLE;
          burst(player.x + player.width / 2, player.y + player.height, 1, 10, '#e8b64c', 150, 5, 0.6);
          if (farmer.gap <= 0) {
            state.overReason = 'farmer';
            events |= EVENT_OVER;
          }
        }
      } else if ((item.kind === KIND_OVEN || item.kind === KIND_KNIFE || item.kind === KIND_THROWN)
        && player.invulnerable === 0) {
        item.active = false;
        events |= hurt(item.kind === KIND_OVEN ? 'oven' : 'knife');
        if (events & EVENT_OVER) break;
      }
    }
    if (inMud) {
      player.slowTime = Math.max(player.slowTime, 0.25);
      if (!harmless) {
        farmer.gap = Math.max(0, farmer.gap - FARMER.mudLoss * dt);
        if (farmer.gap <= 0) {
          state.overReason = 'farmer';
          events |= EVENT_OVER;
        }
      }
    }

    // Particles drift and fade.
    for (let index = 0; index < particles.length; index += 1) {
      const puff = particles[index];
      if (!puff.active) continue;
      puff.life -= dt;
      if (puff.life <= 0) {
        puff.active = false;
        continue;
      }
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      if (puff.kind === 1) puff.vy += 260 * dt;
      else if (puff.kind === 2) puff.vy -= 12 * dt;
      else puff.vy += 40 * dt;
    }

    state.score = Math.floor(state.distance) * 10 + state.cornScore;
    return events;
  }

  reset();
  return { state, reset, step };
}
