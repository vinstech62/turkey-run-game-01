// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. A sunset
// farmyard in parallax — sky, sun, clouds, hills, a barn, fences and the
// dirt yard — with a hand-drawn turkey, a chasing farmer, ovens, knives,
// corn and feathers. Text that holds a number is rebuilt only when the
// number changes, so a frame allocates almost nothing.
import {
  FARMER, FIELD, FONT, GOAL_METRES, PALETTE, TURKEY,
} from './config.js';
import {
  KIND_CORN, KIND_FEATHER, KIND_FENCE, KIND_HAY, KIND_KNIFE, KIND_MUD,
  KIND_OVEN, KIND_THROWN, MAX_LIVES,
} from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 640, top: 140, line: 34, bottom: 76 };

function mulberry(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

const OVER_REASONS = {
  farmer: 'The farmer grabbed you by the tail feathers.',
  oven: 'You flew straight into the hot oven.',
  knife: 'A carving knife found you mid-flight.',
};

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const levelLabel = cachedLabel('LEVEL ');
  const finalLabel = cachedLabel('SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const metresLabel = cachedLabel('');

  // Fixed scenery, seeded once: clouds, far trees, grass tufts.
  const scenery = mulberry(20261127);
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({
      x: scenery() * FIELD.width, y: 40 + scenery() * 150,
      w: 120 + scenery() * 130, s: 0.4 + scenery() * 0.8,
    });
  }
  const tufts = [];
  for (let i = 0; i < 26; i += 1) {
    tufts.push({ x: scenery() * FIELD.width, y: FIELD.groundY + 8 + scenery() * 60, h: 8 + scenery() * 10 });
  }
  const birds = [];
  for (let i = 0; i < 4; i += 1) {
    birds.push({ x: scenery() * FIELD.width, y: 90 + scenery() * 120, s: 0.5 + scenery() * 0.7 });
  }

  let skyGradient = null;
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGradient.addColorStop(0, PALETTE.skyTop);
    skyGradient.addColorStop(0.55, PALETTE.skyMid);
    skyGradient.addColorStop(1, PALETTE.skyLow);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawSky(state) {
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low sun with a warm halo.
    const sunX = 1050;
    const sunY = 210;
    context.globalAlpha = 0.28;
    ellipse(sunX, sunY, 92, 92, PALETTE.sun);
    context.globalAlpha = 1;
    ellipse(sunX, sunY, 52, 52, PALETTE.sun);
    // Clouds drift slowly with the run.
    const drift = state.elapsed * 9;
    for (const cloud of clouds) {
      const cx = (((cloud.x + drift * cloud.s) % (FIELD.width + 260)) + FIELD.width + 260) % (FIELD.width + 260) - 130;
      context.globalAlpha = 0.85;
      ellipse(cx, cloud.y, cloud.w / 2, 20, PALETTE.cloud);
      ellipse(cx - cloud.w / 4, cloud.y + 8, cloud.w / 4, 15, PALETTE.cloud);
      ellipse(cx + cloud.w / 4, cloud.y + 8, cloud.w / 4, 15, PALETTE.cloud);
      context.globalAlpha = 1;
    }
    // Distant birds.
    context.strokeStyle = 'rgba(40, 20, 40, 0.7)';
    context.lineWidth = 2;
    for (const bird of birds) {
      const bx = (((bird.x + state.elapsed * 22 * bird.s) % (FIELD.width + 80)) + FIELD.width + 80) % (FIELD.width + 80) - 40;
      const flap = Math.sin(state.elapsed * 6 + bird.x) * 4;
      context.beginPath();
      context.moveTo(bx - 10, bird.y);
      context.quadraticCurveTo(bx - 4, bird.y - 6 - flap, bx, bird.y);
      context.quadraticCurveTo(bx + 4, bird.y - 6 - flap, bx + 10, bird.y);
      context.stroke();
    }
    // Far and near hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 470);
    context.quadraticCurveTo(320, 380, 640, 460);
    context.quadraticCurveTo(960, 540, 1280, 440);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, 520);
    context.quadraticCurveTo(420, 460, 820, 520);
    context.quadraticCurveTo(1080, 560, 1280, 510);
    context.lineTo(1280, FIELD.groundY);
    context.lineTo(0, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawBarn(scrollPx) {
    // One barn per 1600 px of midground travel.
    const spacing = 1600;
    const offset = (scrollPx * 0.5) % spacing;
    for (let base = -offset; base < FIELD.width + spacing; base += spacing) {
      const bx = base + 240;
      const by = FIELD.groundY;
      context.fillStyle = PALETTE.barn;
      context.fillRect(bx, by - 150, 210, 150);
      context.fillStyle = PALETTE.barnRoof;
      context.beginPath();
      context.moveTo(bx - 12, by - 150);
      context.lineTo(bx + 105, by - 205);
      context.lineTo(bx + 222, by - 150);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.barnTrim;
      context.lineWidth = 5;
      context.strokeRect(bx + 78, by - 92, 54, 92);
      context.beginPath();
      context.moveTo(bx + 78, by - 92);
      context.lineTo(bx + 132, by);
      context.moveTo(bx + 132, by - 92);
      context.lineTo(bx + 78, by);
      context.stroke();
      context.fillStyle = PALETTE.barnTrim;
      context.fillRect(bx + 18, by - 128, 34, 30);
      context.fillRect(bx + 158, by - 128, 34, 30);
    }
    // A lone tree between barns.
    const treeX = ((-offset * 0.7 + 900) % spacing + spacing) % spacing - 100;
    context.fillStyle = '#4a2f22';
    context.fillRect(treeX - 6, FIELD.groundY - 120, 12, 120);
    ellipse(treeX, FIELD.groundY - 140, 52, 46, '#4d7a3d');
    ellipse(treeX - 34, FIELD.groundY - 118, 34, 28, '#5d8f47');
    ellipse(treeX + 34, FIELD.groundY - 118, 34, 28, '#557f3f');
  }

  function drawGround(scrollPx) {
    context.fillStyle = PALETTE.dirt;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    // The worn path the turkey runs on.
    context.fillStyle = PALETTE.path;
    context.fillRect(0, FIELD.groundY + 18, FIELD.width, 44);
    // Fence along the back of the yard.
    context.fillStyle = PALETTE.fence;
    const spacing = 110;
    const offset = (scrollPx * 0.6) % spacing;
    for (let x = -offset; x < FIELD.width + spacing; x += spacing) {
      context.fillRect(x, FIELD.groundY - 44, 10, 44);
    }
    context.fillRect(0, FIELD.groundY - 40, FIELD.width, 7);
    context.fillRect(0, FIELD.groundY - 22, FIELD.width, 7);
    // Grass tufts scrolling with the yard.
    for (const tuft of tufts) {
      const tx = (((tuft.x - scrollPx) % FIELD.width) + FIELD.width) % FIELD.width;
      context.strokeStyle = PALETTE.grass;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(tx, tuft.y);
      context.lineTo(tx - 4, tuft.y - tuft.h);
      context.moveTo(tx + 3, tuft.y);
      context.lineTo(tx + 5, tuft.y - tuft.h - 2);
      context.stroke();
    }
  }

  function drawHay(item) {
    context.fillStyle = '#c9a227';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#8a6d1f';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2 - 8, item.height / 2 - 6, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(item.x + 10, item.y + item.height / 2);
    context.lineTo(item.x + item.width - 10, item.y + item.height / 2);
    context.stroke();
  }

  function drawFence(item) {
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, item.y, 8, item.height);
    context.fillRect(item.x + item.width - 8, item.y, 8, item.height);
    context.fillRect(item.x, item.y + 12, item.width, 8);
    context.fillRect(item.x, item.y + item.height - 20, item.width, 8);
  }

  function drawMud(item) {
    context.fillStyle = '#5e3d24';
    context.beginPath();
    context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#7a5230';
    context.beginPath();
    context.ellipse(item.x + item.width / 2 - 18, item.y + item.height / 2, 12, 5, 0, 0, Math.PI * 2);
    context.ellipse(item.x + item.width / 2 + 22, item.y + item.height / 2 + 2, 9, 4, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawOven(item, elapsed) {
    const flicker = 0.75 + Math.sin(elapsed * 11 + item.seed * 20) * 0.25;
    context.globalAlpha = 0.22 * flicker;
    ellipse(item.x + item.width / 2, item.y + item.height / 2, 78, 66, PALETTE.fire);
    context.globalAlpha = 1;
    context.fillStyle = PALETTE.ovenBrick;
    context.fillRect(item.x, item.y, item.width, item.height);
    context.strokeStyle = PALETTE.ovenDark;
    context.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      context.beginPath();
      context.moveTo(item.x, item.y + 22 + row * 24);
      context.lineTo(item.x + item.width, item.y + 22 + row * 24);
      context.stroke();
    }
    // Chimney.
    context.fillStyle = PALETTE.ovenDark;
    context.fillRect(item.x + item.width - 26, item.y - 26, 20, 26);
    // Fire mouth.
    context.fillStyle = '#2a1210';
    context.beginPath();
    context.arc(item.x + item.width / 2, item.y + item.height - 26, 26, Math.PI, 0);
    context.fill();
    context.fillStyle = PALETTE.fire;
    context.beginPath();
    context.moveTo(item.x + item.width / 2 - 18, item.y + item.height - 26);
    context.quadraticCurveTo(item.x + item.width / 2, item.y + item.height - 26 - 30 * flicker, item.x + item.width / 2 + 18, item.y + item.height - 26);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.moveTo(item.x + item.width / 2 - 10, item.y + item.height - 26);
    context.quadraticCurveTo(item.x + item.width / 2, item.y + item.height - 26 - 18 * flicker, item.x + item.width / 2 + 10, item.y + item.height - 26);
    context.closePath();
    context.fill();
    // Heat shimmer lines above the mouth.
    context.strokeStyle = 'rgba(255, 210, 62, 0.7)';
    context.lineWidth = 2;
    for (let wave = 0; wave < 3; wave += 1) {
      const wx = item.x + 24 + wave * 26;
      context.beginPath();
      context.moveTo(wx, item.y - 8);
      context.quadraticCurveTo(wx + 5, item.y - 20 - Math.sin(elapsed * 7 + wave) * 4, wx, item.y - 32);
      context.stroke();
    }
  }

  function drawKnife(item) {
    // Telegraph: where it will land, and a shadow that grows as it falls.
    const progress = Math.min(1, Math.max(0, item.y / FIELD.groundY));
    context.strokeStyle = `rgba(255, 83, 70, ${0.35 + 0.45 * progress})`;
    context.lineWidth = 2;
    context.setLineDash([6, 5]);
    context.beginPath();
    context.ellipse(item.x + item.width / 2, FIELD.groundY + 4, 26, 7, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    const spin = Math.sin(item.timer * 9) * 0.16;
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(spin);
    context.fillStyle = PALETTE.handle;
    context.fillRect(-5, -item.height / 2, 10, 16);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-item.width / 2, -item.height / 2 + 16);
    context.lineTo(item.width / 2, -item.height / 2 + 16);
    context.lineTo(0, item.height / 2);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeEdge;
    context.beginPath();
    context.moveTo(-item.width / 2, -item.height / 2 + 16);
    context.lineTo(0, item.height / 2);
    context.lineTo(0, -item.height / 2 + 16);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawThrownKnife(item) {
    context.save();
    context.translate(item.x + item.width / 2, item.y + item.height / 2);
    context.rotate(Math.sin(item.timer * 14) * 0.35);
    context.fillStyle = PALETTE.handle;
    context.fillRect(item.width / 2 - 12, -5, 12, 10);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-item.width / 2, -6);
    context.lineTo(item.width / 2 - 12, -6);
    context.lineTo(item.width / 2 - 12, 6);
    context.lineTo(-item.width / 2, 6);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-item.width / 2, -6);
    context.lineTo(-item.width / 2 - 12, 0);
    context.lineTo(-item.width / 2, 6);
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCorn(item, elapsed) {
    const bob = Math.sin(elapsed * 3 + item.seed * 12) * 3;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + bob;
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 12, cy + 8);
    context.lineTo(cx - 20, cy + 20);
    context.lineTo(cx - 4, cy + 14);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(cx + 12, cy + 8);
    context.lineTo(cx + 20, cy + 20);
    context.lineTo(cx + 4, cy + 14);
    context.closePath();
    context.fill();
    ellipse(cx, cy, 11, 15, PALETTE.corn);
    context.fillStyle = '#d9a92f';
    for (let row = -1; row <= 1; row += 1) {
      for (let col = -1; col <= 1; col += 1) {
        context.fillRect(cx + col * 5 - 1, cy + row * 7 - 1, 2, 2);
      }
    }
    const twinkle = (Math.sin(elapsed * 5 + item.seed * 30) + 1) / 2;
    context.globalAlpha = 0.5 + 0.5 * twinkle;
    context.strokeStyle = '#fff8d0';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(cx - 16, cy - 12);
    context.lineTo(cx - 10, cy - 12);
    context.moveTo(cx - 13, cy - 15);
    context.lineTo(cx - 13, cy - 9);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawFeather(item, elapsed) {
    const bob = Math.sin(elapsed * 2.4 + item.seed * 12) * 5;
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + bob;
    context.save();
    context.translate(cx, cy);
    context.rotate(Math.sin(elapsed * 1.8 + item.seed * 9) * 0.35);
    ellipse(0, 0, 8, 16, PALETTE.feather);
    context.strokeStyle = '#c9b48a';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, -15);
    context.lineTo(0, 17);
    context.stroke();
    context.restore();
    const twinkle = (Math.sin(elapsed * 5 + item.seed * 30) + 1) / 2;
    context.globalAlpha = 0.4 + 0.6 * twinkle;
    ellipse(cx, cy - 4, 14, 14, 'rgba(255, 210, 62, 0.35)');
    context.globalAlpha = 1;
  }

  function drawTurkey(player, elapsed) {
    const cx = player.x + player.width / 2;
    const feet = player.y + player.height;
    const air = Math.max(0, FIELD.groundY - feet);
    const legSwing = Math.sin(player.runPhase * 2) * (air > 40 ? 3 : 9);
    const stretch = player.dashTime > 0 ? 1.12 : 1;
    context.save();
    context.translate(cx, player.y + player.height / 2);
    context.scale(stretch, 1 / Math.sqrt(stretch));
    context.translate(-cx, -(player.y + player.height / 2));
    // Tail fan: five feathers fanning behind, with eye spots.
    for (let i = -2; i <= 2; i += 1) {
      const angle = -Math.PI / 2 + i * 0.42;
      const tx = cx - 26 + Math.cos(angle) * 30;
      const ty = feet - 26 + Math.sin(angle) * 30;
      context.save();
      context.translate(tx, ty);
      context.rotate(angle + Math.PI / 2);
      ellipse(0, 0, 11, 24, PALETTE.tail[(i + 2) % 3]);
      ellipse(0, -12, 4, 6, PALETTE.tail[(i + 3) % 3]);
      context.restore();
    }
    // Legs: two strokes swinging with the run.
    context.strokeStyle = '#e8a33c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 8, feet - 8);
    context.lineTo(cx - 8 + legSwing, feet + 2);
    context.moveTo(cx + 8, feet - 8);
    context.lineTo(cx + 8 - legSwing, feet + 2);
    context.stroke();
    // Body.
    ellipse(cx, feet - 22, 30, 24, PALETTE.turkey);
    ellipse(cx - 6, feet - 30, 18, 13, PALETTE.turkeyDark);
    // Wing, flapping with the run; raised while dashing.
    const flap = Math.sin(player.runPhase * 2.4) * (player.dashTime > 0 ? 14 : 6);
    context.save();
    context.translate(cx - 4, feet - 24);
    context.rotate(-0.3 - flap * 0.03);
    ellipse(0, 0, 20, 11, '#7a4a26');
    context.restore();
    // Head, beak, wattle, eye.
    ellipse(cx + 24, feet - 50, 13, 12, PALETTE.head);
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(cx + 34, feet - 52);
    context.lineTo(cx + 48, feet - 47);
    context.lineTo(cx + 34, feet - 44);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    context.beginPath();
    context.ellipse(cx + 30, feet - 38, 4, 7, 0.2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1c1410';
    context.beginPath();
    context.arc(cx + 28, feet - 53, 2.6, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // Dash motion lines.
    if (player.dashTime > 0) {
      context.strokeStyle = 'rgba(255, 243, 224, 0.75)';
      context.lineWidth = 3;
      for (let line = 0; line < 3; line += 1) {
        const ly = player.y + 12 + line * 16;
        context.beginPath();
        context.moveTo(player.x - 12 - line * 8, ly);
        context.lineTo(player.x - 42 - line * 8, ly);
        context.stroke();
      }
    }
  }

  function drawFarmer(state, elapsed) {
    const player = state.player;
    const fx = player.x - state.farmer.gap - FARMER.width;
    if (fx < -FARMER.width - 10) return;
    const feet = FIELD.groundY;
    const lunge = state.farmer.gap < FARMER.warnGap;
    const swing = Math.sin(elapsed * 13) * 10;
    const lean = lunge ? 0.18 : 0.08;
    context.save();
    context.translate(fx + FARMER.width / 2, feet);
    context.rotate(lean);
    context.translate(-(fx + FARMER.width / 2), -feet);
    // Legs in overalls, pumping.
    context.strokeStyle = PALETTE.farmerOveralls;
    context.lineWidth = 9;
    context.beginPath();
    context.moveTo(fx + 30, feet - 46);
    context.lineTo(fx + 30 + swing, feet);
    context.moveTo(fx + 48, feet - 46);
    context.lineTo(fx + 48 - swing, feet);
    context.stroke();
    // Torso: red shirt under blue overalls.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(fx + 20, feet - 88, 38, 46);
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(fx + 24, feet - 88, 30, 40);
    context.fillStyle = '#d9a92f';
    context.fillRect(fx + 34, feet - 84, 6, 6);
    context.fillRect(fx + 44, feet - 84, 6, 6);
    // Arms: one pumping, one holding the pitchfork (raised while winding up).
    context.strokeStyle = PALETTE.farmerShirt;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(fx + 52, feet - 76);
    context.lineTo(fx + 66, feet - 58 - swing * 0.5);
    context.stroke();
    const armUp = state.farmer.windup > 0;
    context.beginPath();
    context.moveTo(fx + 24, feet - 76);
    context.lineTo(armUp ? fx + 6 : fx + 12, armUp ? feet - 104 : feet - 62);
    context.stroke();
    // Pitchfork.
    context.strokeStyle = '#8d8578';
    context.lineWidth = 3;
    const px = armUp ? fx + 2 : fx + 8;
    const py = armUp ? feet - 108 : feet - 66;
    context.beginPath();
    context.moveTo(px, py);
    context.lineTo(px + (armUp ? -8 : 10), py - (armUp ? 34 : 40));
    context.stroke();
    context.beginPath();
    context.moveTo(px + (armUp ? -8 : 10) - 5, py - (armUp ? 34 : 40));
    context.lineTo(px + (armUp ? -8 : 10), py - (armUp ? 46 : 52));
    context.lineTo(px + (armUp ? -8 : 10) + 5, py - (armUp ? 34 : 40));
    context.stroke();
    // Head with straw hat and angry brows.
    ellipse(fx + 38, feet - 100, 14, 13, PALETTE.farmerSkin);
    context.fillStyle = PALETTE.farmerHat;
    context.beginPath();
    context.ellipse(fx + 38, feet - 110, 22, 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(fx + 26, feet - 124, 24, 14);
    context.strokeStyle = '#1c1410';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(fx + 42, feet - 104);
    context.lineTo(fx + 48, feet - 101);
    context.moveTo(fx + 32, feet - 104);
    context.lineTo(fx + 26, feet - 101);
    context.stroke();
    context.restore();
    // Dust at his heels.
    context.globalAlpha = 0.5;
    ellipse(fx + 10, feet - 2, 12 + Math.sin(elapsed * 9) * 3, 5, '#c9a87e');
    context.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const puff of state.particles) {
      if (!puff.active) continue;
      const alpha = Math.max(0, puff.life / puff.maxLife);
      context.globalAlpha = alpha * (puff.kind === 2 ? 0.55 : 0.9);
      if (puff.kind === 1) {
        context.save();
        context.translate(puff.x, puff.y);
        context.rotate(puff.life * 6);
        ellipse(0, 0, puff.size, puff.size / 2, puff.color);
        context.restore();
      } else {
        ellipse(puff.x, puff.y, puff.size * (1 + (1 - alpha) * 0.8), puff.size * 0.8, puff.color);
      }
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(24, 16, 32, 0.55)';
    context.fillRect(0, 0, FIELD.width, 58);
    text(scoreLabel(state.score), 22, 36, 26, PALETTE.text, 'left', 'middle');
    text(levelLabel(state.level), 22, 50, 15, PALETTE.muted, 'left', 'middle');
    // Distance progress: turkey to fence.
    const barX = 400;
    const barW = 480;
    const barY = 22;
    const progress = Math.min(1, state.distance / GOAL_METRES);
    const remaining = Math.max(0, Math.ceil(GOAL_METRES - state.distance));
    context.fillStyle = 'rgba(255, 243, 224, 0.25)';
    context.fillRect(barX, barY, barW, 14);
    context.fillStyle = PALETTE.accent;
    context.fillRect(barX, barY, barW * progress, 14);
    context.fillStyle = PALETTE.text;
    context.beginPath();
    context.moveTo(barX + barW + 14, barY - 4);
    context.lineTo(barX + barW + 14, barY + 18);
    context.moveTo(barX + barW + 14, barY - 4);
    context.lineTo(barX + barW + 26, barY + 2);
    context.lineTo(barX + barW + 14, barY + 8);
    context.fill();
    text(`${metresLabel(remaining)} m to the fence`, barX + barW / 2, barY + 32, 15, PALETTE.text, 'center', 'middle');
    // Lives as hearts, dash meter beneath.
    const heartGap = 30;
    const firstHeart = FIELD.width - 24 - MAX_LIVES * heartGap;
    for (let life = 0; life < MAX_LIVES; life += 1) {
      const hx = firstHeart + life * heartGap + 12;
      const hy = 20;
      context.fillStyle = life < state.lives ? PALETTE.heart : 'rgba(255, 243, 224, 0.22)';
      context.beginPath();
      context.arc(hx - 5, hy - 2, 6, 0, Math.PI * 2);
      context.arc(hx + 5, hy - 2, 6, 0, Math.PI * 2);
      context.moveTo(hx - 10, hy);
      context.lineTo(hx, hy + 11);
      context.lineTo(hx + 10, hy);
      context.fill();
    }
    const dashReady = Math.max(0, 1 - state.player.dashCooldown / TURKEY.dashCooldown);
    context.fillStyle = PALETTE.dashEmpty;
    context.fillRect(firstHeart, 36, MAX_LIVES * heartGap - 6, 8);
    context.fillStyle = PALETTE.dashFull;
    context.fillRect(firstHeart, 36, (MAX_LIVES * heartGap - 6) * dashReady, 8);
    text('DASH', firstHeart + (MAX_LIVES * heartGap - 6) / 2, 52, 11, PALETTE.muted, 'center', 'middle');
    // Farmer warning.
    if (state.farmer.gap < FARMER.warnGap && state.farmer.gap > 0) {
      const blink = Math.floor(state.elapsed * 4) % 2 === 0;
      if (blink) text('⚠ THE FARMER IS CLOSE — RUN! ⚠', FIELD.width / 2, 84, 24, PALETTE.danger, 'center', 'middle');
      context.strokeStyle = `rgba(255, 83, 70, ${0.35 + 0.25 * Math.sin(state.elapsed * 6)})`;
      context.lineWidth = 10;
      context.strokeRect(5, 5, FIELD.width - 10, FIELD.height - 10);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.accent, 'center');
  }

  /** Paint one frame: the yard, then the HUD or a panel for the screen. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const scrollPx = state.distance * 42;

    drawSky(state);
    drawBarn(scrollPx);
    drawGround(scrollPx);

    for (const item of state.items) {
      if (!item.active) continue;
      if (item.kind === KIND_HAY) drawHay(item);
      else if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_MUD) drawMud(item);
      else if (item.kind === KIND_OVEN) drawOven(item, state.elapsed);
      else if (item.kind === KIND_KNIFE) drawKnife(item);
      else if (item.kind === KIND_THROWN) drawThrownKnife(item);
      else if (item.kind === KIND_CORN) drawCorn(item, state.elapsed);
      else if (item.kind === KIND_FEATHER) drawFeather(item, state.elapsed);
    }
    drawParticles(state);
    drawFarmer(state, state.elapsed);
    // Blink while invulnerable after a hit.
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.elapsed);
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('TURKEY RUN', [
        'Thanksgiving is coming — and you are the dinner.',
        'Outrun the farmer, dodge the oven and the carving knives,',
        'grab the corn and reach the fence 600 m away.',
        'Move: arrows / WASD or mouse · Dash: Space',
        'Pause: P · Mute: M',
        bestLabel(best),
      ], 'Press Space or click to run');
      return;
    }
    drawHud(state);
    if (muted) text('MUTED', FIELD.width - 24, FIELD.height - 20, 14, PALETTE.muted, 'right', 'middle');
    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The farmer waits. The oven stays hot.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      drawPanel('CAUGHT FOR DINNER!', [
        OVER_REASONS[state.overReason] ?? 'The farm got you in the end.',
        finalLabel(state.score),
        bestLabel(best),
      ], 'Press Space or click to try again');
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel('ESCAPED! FREE AT LAST!', [
        'You made it past the fence —',
        'no Thanksgiving dinner for you.',
        `You ran ${GOAL_METRES} m to freedom.`,
        finalLabel(state.score),
        bestLabel(best),
      ], 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Canvas pixels (CSS) back into playfield coordinates. */
    toLogical(px, py) {
      const ratio = window.devicePixelRatio || 1;
      return {
        x: (px * ratio - view.x) / view.scale,
        y: (py * ratio - view.y) / view.scale,
      };
    },
  };
}
