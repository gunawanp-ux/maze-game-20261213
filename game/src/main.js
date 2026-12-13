// Lantern Labyrinth — game state, movement, timing and the main loop.
// Carry your lantern through five fogbound depths: gather every moon-gem
// to wake the exit portal, then step through before the dark wins.
import { BOARD, MOVE_MS, levelSpec } from './config.js';
import { makeRng } from './random.js';
import { generateMaze, placeTreasures, bfs, pathTo, DIRS } from './world.js';
import { draw } from './render.js';
import { bindInput } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export const state = {
  mode: 'start',            // start | play | clear | win | pause
  seed: Number(params.get('seed')) || (Date.now() % 100000),
  level: 1, spec: null, cells: null, exit: null, gems: [],
  player: { x: 0, y: 0, px: 0, py: 0, fromX: 0, fromY: 0, moveT: 1, face: 1 },
  visited: new Set(), trail: [], path: [], particles: [], floaters: [],
  steps: 0, totalSteps: 0, gemsGot: 0, totalGems: 0,
  startedAt: 0, elapsed: 0, totalElapsed: 0, solution: 0,
  message: '', messageUntil: 0, shake: 0, muted: false, now: 0,
};

export function cellSize() {
  return Math.min(BOARD.w / state.spec.cols, BOARD.h / state.spec.rows);
}
export function boardOrigin() {
  const s = cellSize();
  return { x: BOARD.x + (BOARD.w - s * state.spec.cols) / 2, y: BOARD.y + (BOARD.h - s * state.spec.rows) / 2, s };
}

export function newLevel(level) {
  const rng = makeRng(state.seed * 7919 + level * 104729);
  state.level = level;
  state.spec = levelSpec(level);
  state.cells = generateMaze(rng, state.spec.cols, state.spec.rows);
  const placed = placeTreasures(rng, state.cells, state.spec.gems);
  state.exit = placed.exit;
  state.gems = placed.gems;
  state.solution = placed.solutionLength;
  state.player = { x: 0, y: 0, px: 0, py: 0, fromX: 0, fromY: 0, moveT: 1, face: 1 };
  state.visited = new Set(['0,0']);
  state.trail = [{ x: 0, y: 0 }];
  state.path = [];
  state.steps = 0;
  state.gemsGot = 0;
  state.elapsed = 0;
  state.startedAt = performance.now();
  say(level === 1 ? 'Find every moon-gem to wake the portal.' : state.spec.name + ' — the fog thickens…');
}

export function say(text, ms = 3400) {
  state.message = text;
  state.messageUntil = state.now + ms;
}

export function portalOpen() { return state.gemsGot >= state.gems.length; }

function arrive() {
  const p = state.player;
  state.visited.add(p.x + ',' + p.y);
  state.trail.push({ x: p.x, y: p.y });
  if (state.trail.length > 26) state.trail.shift();
  const gem = state.gems.find(g => !g.taken && g.x === p.x && g.y === p.y);
  if (gem) {
    gem.taken = true;
    state.gemsGot++;
    state.totalGems++;
    burst(p.x, p.y, '#67e8f9', 22);
    floater(p.x, p.y, portalOpen() ? 'Portal awake!' : 'Moon-gem ' + state.gemsGot + '/' + state.gems.length);
    blip(portalOpen() ? 880 : 660, 0.16, 'sine');
    if (portalOpen()) say('The portal hums awake — follow the violet glow!');
  }
  if (p.x === state.exit.x && p.y === state.exit.y) {
    if (portalOpen()) finishLevel();
    else { say('The portal sleeps. It wants ' + (state.gems.length - state.gemsGot) + ' more moon-gem(s).'); state.shake = 6; blip(140, 0.2, 'triangle'); }
  }
}

function finishLevel() {
  state.totalElapsed += state.elapsed;
  burst(state.exit.x, state.exit.y, '#a78bfa', 46);
  blip(523, 0.18, 'sine'); setTimeout(() => blip(784, 0.22, 'sine'), 130);
  state.mode = state.level >= 5 ? 'win' : 'clear';
  state.path = [];
}

export function tryStep(dx, dy) {
  if (state.mode !== 'play') return;
  const p = state.player;
  if (p.moveT < 1) return;
  const d = DIRS.find(o => o.dx === dx && o.dy === dy);
  if (state.cells[p.y][p.x].walls[d.wall]) { state.shake = Math.max(state.shake, 3); blip(90, 0.07, 'triangle'); return; }
  p.fromX = p.x; p.fromY = p.y;
  p.x += dx; p.y += dy;
  if (dx) p.face = dx;
  p.moveT = 0;
  state.steps++;
  state.totalSteps++;
  blip(220 + (state.steps % 5) * 18, 0.045, 'triangle', 0.05);
}

// Click-to-move: BFS route to the clicked cell, walked one cell at a time.
export function walkTo(tx, ty) {
  if (state.mode !== 'play') return;
  const p = state.player;
  const { parent } = bfs(state.cells, p.x, p.y);
  const path = pathTo(parent, p.x, p.y, tx, ty);
  if (path && path.length) { state.path = path; blip(440, 0.06, 'sine', 0.06); }
}

export function burst(cx, cy, color, n) {
  const { x, y, s } = boardOrigin();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 0.4 + Math.random() * 1.7;
    state.particles.push({
      x: x + (cx + 0.5) * s, y: y + (cy + 0.5) * s,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: 1, decay: 0.012 + Math.random() * 0.02, color, r: 1.6 + Math.random() * 2.6,
    });
  }
}

export function floater(cx, cy, text) {
  const { x, y, s } = boardOrigin();
  state.floaters.push({ x: x + (cx + 0.5) * s, y: y + cy * s, text, life: 1 });
}

let audio = null;
export function blip(freq, dur, type = 'sine', gain = 0.11) {
  if (state.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* sound is decoration */ }
}

export function startRun() {
  state.totalSteps = 0; state.totalGems = 0; state.totalElapsed = 0;
  newLevel(1);
  state.mode = 'play';
}
export function nextLevel() { newLevel(state.level + 1); state.mode = 'play'; }
export function startRunFrom(level) { newLevel(level); state.mode = 'play'; }

function tick(now) {
  state.now = now;
  const p = state.player;
  if (state.mode === 'play') {
    state.elapsed = (now - state.startedAt) / 1000;
    if (p.moveT < 1) {
      p.moveT = Math.min(1, p.moveT + 16.7 / MOVE_MS);
      const t = p.moveT, e = t * t * (3 - 2 * t);
      p.px = p.fromX + (p.x - p.fromX) * e;
      p.py = p.fromY + (p.y - p.fromY) * e;
      if (p.moveT >= 1) arrive();
    } else {
      p.px = p.x; p.py = p.y;
      if (state.path.length) {
        const [nx, ny] = state.path.shift();
        tryStep(nx - p.x, ny - p.y);
      }
    }
  }
  state.shake = Math.max(0, state.shake - 0.5);
  for (const pt of state.particles) { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.03; pt.life -= pt.decay; }
  state.particles = state.particles.filter(pt => pt.life > 0);
  for (const f of state.floaters) { f.y -= 0.55; f.life -= 0.011; }
  state.floaters = state.floaters.filter(f => f.life > 0);
  draw(ctx, state, now);
  requestAnimationFrame(tick);
}

newLevel(1);
bindInput(canvas, state, { tryStep, walkTo, startRun, startRunFrom, nextLevel, boardOrigin, say });
applyShot(params.get('shot'), state, { newLevel, startRun, burst });
requestAnimationFrame(tick);
