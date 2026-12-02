// Drawing only: the race state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The island, the sea and the circuit are drawn from the track's own samples, so
// what you see is the road the cars drive. Canvas text for the HUD and the panels.

import { BOOST_PADS, FIELD, FONT, LAPS, PALETTE, TRACK } from './config.js';
import { sampleAt, SAMPLE_COUNT } from './track.js';
import { kmh } from './physics.js';
import { PHASE_COUNTDOWN, PHASE_DONE, PHASE_RACE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MINIMAP = { x: 24, y: 560, w: 190, h: 132 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

function formatMs(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function placeWord(place) {
  return place === 1 ? '1st' : place === 2 ? '2nd' : place === 3 ? '3rd' : `${place}th`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const lapLabel = cachedLabel('LAP ');
  const speedLabel = cachedLabel('');
  const posLabel = cachedLabel('P');
  const timeLabel = cachedLabel('');

  // The circuit's centreline as a path, plus the two edge lines offset by half the road.
  const centrePath = new Path2D();
  const leftEdge = new Path2D();
  const rightEdge = new Path2D();
  const half = TRACK.halfWidth;
  for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
    const s = sampleAt(i);
    const nx = -s.ty;
    const ny = s.tx;
    if (i === 0) {
      centrePath.moveTo(s.x, s.y);
      leftEdge.moveTo(s.x + nx * half, s.y + ny * half);
      rightEdge.moveTo(s.x - nx * half, s.y - ny * half);
    } else {
      centrePath.lineTo(s.x, s.y);
      leftEdge.lineTo(s.x + nx * half, s.y + ny * half);
      rightEdge.lineTo(s.x - nx * half, s.y - ny * half);
    }
  }
  centrePath.closePath();
  leftEdge.closePath();
  rightEdge.closePath();

  // Palm spots and wave rings, placed once so the island never changes between frames.
  const palms = [];
  const palmSpots = [[330, 330], [900, 300], [700, 470], [480, 430], [950, 480], [380, 250], [820, 230], [560, 300]];
  for (const [x, y] of palmSpots) palms.push({ x, y, lean: (x * 7 + y * 13) % 10 / 10 - 0.5 });
  const waves = [];
  for (let i = 0; i < 26; i += 1) {
    waves.push({ x: 40 + ((i * 173) % 1200), y: 40 + ((i * 97) % 640), r: 14 + (i % 5) * 6, phase: i * 0.7 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawSeaAndIsland() {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, '#1a4a72');
    sky.addColorStop(0.55, PALETTE.sea);
    sky.addColorStop(1, PALETTE.seaDeep);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Wave rings drifting on the water.
    context.strokeStyle = 'rgba(180, 220, 245, 0.16)';
    context.lineWidth = 2;
    for (const w of waves) {
      context.beginPath();
      context.arc(w.x, w.y, w.r, w.phase, w.phase + Math.PI * 1.2);
      context.stroke();
    }
    // The island: sand ring, then grass, so the circuit sits on a beach island.
    context.fillStyle = PALETTE.sand;
    context.beginPath();
    context.ellipse(640, 380, 600, 330, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.grass;
    context.beginPath();
    context.ellipse(640, 380, 545, 285, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.grassDark;
    context.beginPath();
    context.ellipse(640, 380, 470, 225, 0, 0, Math.PI * 2);
    context.fill();
    // The lagoon by the lighthouse.
    context.fillStyle = '#2f7ea8';
    context.beginPath();
    context.ellipse(640, 380, 120, 74, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawLighthouse() {
    const x = 640;
    const y = 380;
    // Shadow, tower stripes, gallery and the lamp that throws a beam across the infield.
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    context.beginPath();
    context.ellipse(x + 8, y + 22, 26, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f4f6f8';
    context.fillRect(x - 11, y - 34, 22, 56);
    context.fillStyle = '#e5484d';
    context.fillRect(x - 11, y - 20, 22, 10);
    context.fillRect(x - 11, y + 2, 22, 10);
    context.fillStyle = '#22303f';
    context.fillRect(x - 14, y - 42, 28, 10);
    context.fillStyle = '#ffd166';
    context.fillRect(x - 8, y - 40, 16, 7);
    context.fillStyle = 'rgba(255, 209, 102, 0.18)';
    context.beginPath();
    context.moveTo(x, y - 36);
    context.lineTo(x + 210, y - 90);
    context.lineTo(x + 210, y + 18);
    context.closePath();
    context.fill();
  }

  function drawPalms() {
    for (const p of palms) {
      context.strokeStyle = '#7a5230';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(p.x + p.lean * 14, p.y - 16);
      context.stroke();
      context.fillStyle = '#3f8f37';
      for (let f = 0; f < 5; f += 1) {
        const a = -Math.PI / 2 + (f - 2) * 0.5;
        context.beginPath();
        context.ellipse(p.x + p.lean * 14 + Math.cos(a) * 9, p.y - 16 + Math.sin(a) * 7, 10, 4, a, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawTrack() {
    // Dark border, then asphalt, then the white edges and a dashed centre line.
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.strokeStyle = '#23272f';
    context.lineWidth = TRACK.halfWidth * 2 + 10;
    context.stroke(centrePath);
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = TRACK.halfWidth * 2;
    context.stroke(centrePath);
    context.strokeStyle = PALETTE.asphaltEdge;
    context.lineWidth = 3;
    context.stroke(leftEdge);
    context.stroke(rightEdge);
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.setLineDash([26, 30]);
    context.stroke(centrePath);
    context.setLineDash([]);
    // Red and white kerbs on the outside of the tight corners.
    const corners = [[0.16, 0.24], [0.42, 0.50], [0.66, 0.74], [0.86, 0.94]];
    for (const [from, to] of corners) {
      const a = Math.floor(from * SAMPLE_COUNT);
      const b = Math.floor(to * SAMPLE_COUNT);
      for (let i = a; i < b; i += 6) {
        const s = sampleAt(i);
        const nx = -s.ty;
        const ny = s.tx;
        const red = Math.floor(i / 6) % 2 === 0;
        context.fillStyle = red ? PALETTE.kerbRed : PALETTE.kerbWhite;
        context.save();
        context.translate(s.x + nx * (half - 2), s.y + ny * (half - 2));
        context.rotate(s.angle);
        context.fillRect(-4, -7, 8, 14);
        context.restore();
      }
    }
    // Boost pads: three glowing chevrons across the road.
    for (const pad of BOOST_PADS) {
      const s = sampleAt(Math.floor(pad.at * SAMPLE_COUNT));
      context.save();
      context.translate(s.x, s.y);
      context.rotate(s.angle);
      context.fillStyle = 'rgba(23, 194, 184, 0.85)';
      for (let c = -1; c <= 1; c += 1) {
        context.beginPath();
        context.moveTo(c * 16 - 8, -26);
        context.lineTo(c * 16 + 8, 0);
        context.lineTo(c * 16 - 8, 26);
        context.lineTo(c * 16 - 2, 26);
        context.lineTo(c * 16 + 14, 0);
        context.lineTo(c * 16 - 2, -26);
        context.closePath();
        context.fill();
      }
      context.restore();
    }
    // The finish line: a checkered band across the road at sample 0.
    const start = sampleAt(0);
    context.save();
    context.translate(start.x, start.y);
    context.rotate(start.angle);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        context.fillStyle = (row + col) % 2 === 0 ? '#101418' : '#f4f6f8';
        context.fillRect(-14 + row * 14, -half + col * (half * 2 / 8), 14, half * 2 / 8);
      }
    }
    context.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles.pool) {
      if (!p.active) continue;
      const fade = p.life / p.max;
      if (p.kind === 0) {
        context.fillStyle = PALETTE.tyre.replace('0.45', String(0.45 * fade));
        context.save();
        context.translate(p.x, p.y);
        context.rotate(p.angle);
        context.fillRect(-6, -2.5, 12, 5);
        context.restore();
      } else {
        context.fillStyle = PALETTE.dust.replace('0.55', String(0.55 * fade));
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1.6 - fade * 0.6), 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawCar(car) {
    const { x, y, angle, def, offTrack } = car;
    context.save();
    context.translate(x, y);
    // Soft shadow under the car, stretched along its heading.
    context.fillStyle = 'rgba(0, 0, 0, 0.3)';
    context.beginPath();
    context.ellipse(2, 3, 22, 12, angle, 0, Math.PI * 2);
    context.fill();
    context.rotate(angle);
    const L = 38;
    const W = 20;
    // Wheels.
    context.fillStyle = '#14181d';
    context.fillRect(-13, -W / 2 - 2, 9, 4);
    context.fillRect(4, -W / 2 - 2, 9, 4);
    context.fillRect(-13, W / 2 - 2, 9, 4);
    context.fillRect(4, W / 2 - 2, 9, 4);
    // Body, one silhouette per car.
    context.fillStyle = def.color;
    context.strokeStyle = def.dark;
    context.lineWidth = 1.5;
    context.beginPath();
    if (def.body === 'coupe') {
      context.moveTo(L / 2, 0);
      context.lineTo(L / 2 - 6, -W / 2);
      context.lineTo(-L / 2 + 8, -W / 2);
      context.lineTo(-L / 2, -W / 2 + 4);
      context.lineTo(-L / 2, W / 2 - 4);
      context.lineTo(-L / 2 + 8, W / 2);
      context.lineTo(L / 2 - 6, W / 2);
    } else if (def.body === 'hatch') {
      context.moveTo(L / 2 - 4, -W / 2);
      context.lineTo(-L / 2 + 2, -W / 2);
      context.lineTo(-L / 2, -W / 2 + 5);
      context.lineTo(-L / 2, W / 2 - 5);
      context.lineTo(-L / 2 + 2, W / 2);
      context.lineTo(L / 2 - 4, W / 2);
      context.lineTo(L / 2, 0);
    } else if (def.body === 'longtail') {
      context.moveTo(L / 2 + 4, 0);
      context.lineTo(L / 2 - 10, -W / 2 + 2);
      context.lineTo(-L / 2 + 4, -W / 2);
      context.lineTo(-L / 2, 0);
      context.lineTo(-L / 2 + 4, W / 2);
      context.lineTo(L / 2 - 10, W / 2 - 2);
    } else {
      // Open-wheel: a narrow spine with the wheels out in the open.
      context.moveTo(L / 2, -4);
      context.lineTo(-L / 2 + 6, -4);
      context.lineTo(-L / 2, 0);
      context.lineTo(-L / 2 + 6, 4);
      context.lineTo(L / 2, 4);
    }
    context.closePath();
    context.fill();
    context.stroke();
    // Windshield and cabin.
    context.fillStyle = 'rgba(16, 24, 34, 0.85)';
    if (def.body === 'openwheel') {
      context.beginPath();
      context.arc(2, 0, 5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.moveTo(6, -6);
      context.lineTo(-4, -6);
      context.lineTo(-7, 6);
      context.lineTo(6, 6);
      context.closePath();
      context.fill();
    }
    // Nose stripe, so the front reads at a glance.
    context.fillStyle = 'rgba(255, 255, 255, 0.75)';
    context.fillRect(L / 2 - 7, -2, 5, 4);
    context.restore();
    if (offTrack) {
      context.fillStyle = 'rgba(232, 201, 138, 0.85)';
      context.font = `700 11px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('OFF TRACK', x, y - 20);
    }
  }

  function drawHud(state) {
    const player = state.cars[0];
    const lap = Math.min(state.playerLap, LAPS);
    // Top-left: lap and position on the first row, race time on the second.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(16, 14, 218, 74, 10);
    context.fill();
    text(lapLabel(`${lap}/${LAPS}`), 30, 46, 30, PALETTE.text, 'left', true);
    text(posLabel(`${state.playerPosition}/4`), 220, 46, 26, PALETTE.gold, 'right', true);
    text(`TIME ${formatMs(state.elapsedMs)}`, 30, 74, 13, PALETTE.muted, 'left', false);
    text('POSITION', 220, 74, 12, PALETTE.muted, 'right', true);
    // Top-right: the speed readout.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(FIELD.width - 216, 14, 200, 74, 10);
    context.fill();
    text(speedLabel(String(kmh(state.phase === PHASE_DONE ? 0 : player.speed))), FIELD.width - 36, 58, 46, PALETTE.text, 'right', true);
    text('km/h', FIELD.width - 36, 76, 13, PALETTE.muted, 'right', true);
    text(state.playerBestLapMs ? `BEST ${formatMs(state.playerBestLapMs)}` : state.lastLapMs ? `LAST ${formatMs(state.lastLapMs)}` : 'BEST --:--.---', FIELD.width - 200, 32, 12, PALETTE.muted, 'left', false);
    // Countdown lights, centred over the road.
    if (state.phase === PHASE_COUNTDOWN) {
      const cy = 96;
      for (let i = 0; i < 3; i += 1) {
        const lit = i < state.lights;
        context.fillStyle = lit ? '#ff3b30' : 'rgba(255, 255, 255, 0.18)';
        context.beginPath();
        context.arc(FIELD.width / 2 - 44 + i * 44, cy, 17, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        context.lineWidth = 2;
        context.stroke();
      }
    }
    if (state.goFlash > 0) {
      context.globalAlpha = state.goFlash;
      text('GO!', FIELD.width / 2, 150, 64, '#7CFC66', 'center', true);
      context.globalAlpha = 1;
    }
    // Minimap, bottom-left: the whole circuit with a dot per car.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(MINIMAP.x - 8, MINIMAP.y - 8, MINIMAP.w + 16, MINIMAP.h + 16, 10);
    context.fill();
    const sx = MINIMAP.w / FIELD.width;
    const sy = MINIMAP.h / FIELD.height;
    context.save();
    context.translate(MINIMAP.x, MINIMAP.y);
    context.scale(sx, sy);
    context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    context.lineWidth = 5;
    context.stroke(centrePath);
    for (const car of state.cars) {
      context.fillStyle = car.def.color;
      context.beginPath();
      context.arc(car.x, car.y, 14, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#0d1b2e';
      context.lineWidth = 3;
      context.stroke();
    }
    context.restore();
    // Controls hint, bottom-right.
    text('Arrows / WASD drive · SPACE drift · P pause · R restart', FIELD.width - 20, FIELD.height - 18, 13, PALETTE.muted, 'right', false);
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 36;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 16, 28, 0.88)';
    context.beginPath();
    context.roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.gold;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 36, 20, PALETTE.muted, 'center', false);
    }
    text(prompt, FIELD.width / 2, y + height - 30, 20, PALETTE.gold, 'center', true);
  }

  /** Paint one frame: the island, the road, the cars, then the HUD or a panel. */
  function draw(state, screen, bestMs) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSeaAndIsland();
    drawTrack();
    drawLighthouse();
    drawPalms();
    drawParticles(state);
    for (const car of state.cars) drawCar(car);
    if (screen === SCREEN_TITLE) {
      drawPanel(
        'LIGHTHOUSE LOOP',
        ['A sunset grand prix around the lighthouse island.', 'Three laps. Four cars. One checkered line.', bestMs ? `Best race ${formatMs(bestMs)}` : 'No race yet — set the first time.'],
        'Press SPACE or click to race',
        PALETTE.gold,
      );
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The island waits for you.'], 'Press P to keep racing', PALETTE.text);
    } else if (screen === SCREEN_OVER && state.results) {
      const r = state.results;
      const lines = [
        `Total time ${formatMs(r.totalMs)}   ·   Best lap ${formatMs(r.bestLapMs)}`,
        ...r.order.map((c, i) => `${i + 1}. ${c.name}  ${c.finished ? formatMs(c.totalMs) : 'still racing'}`),
      ];
      drawPanel(
        r.place === 1 ? 'YOU WIN THE LOOP!' : `You finish ${placeWord(r.place)}`,
        lines,
        'Press SPACE to race again',
        r.place === 1 ? PALETTE.gold : PALETTE.text,
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
