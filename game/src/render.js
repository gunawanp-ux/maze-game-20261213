// All drawing: HUD, fog-lit maze, lantern, portal, minimap that fills
// as you explore, and the start / clear / win overlays.
import { VIEW, BOARD, PANEL, PALETTE, LANTERN_CELLS, FONT, SERIF } from './config.js';

const P = PALETTE;

export function originOf(state) {
  const s = Math.min(BOARD.w / state.spec.cols, BOARD.h / state.spec.rows);
  return { x: BOARD.x + (BOARD.w - s * state.spec.cols) / 2, y: BOARD.y + (BOARD.h - s * state.spec.rows) / 2, s };
}
export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color, align = 'left', font = FONT, weight = 600) {
  ctx.font = weight + ' ' + size + 'px ' + font;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function draw(ctx, state, now) {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  bg.addColorStop(0, '#0a1830'); bg.addColorStop(1, '#050a14');
  ctx.fillStyle = bg; ctx.fillRect(-10, -10, VIEW.w + 20, VIEW.h + 20);
  drawHud(ctx, state);
  drawMaze(ctx, state, now);
  drawPanel(ctx, state, now);
  if (state.mode === 'start') drawStart(ctx, state, now);
  if (state.mode === 'clear') drawClear(ctx, state);
  if (state.mode === 'win') drawWin(ctx, state);
  if (state.mode === 'pause') drawPause(ctx);
  ctx.restore();
}

function drawHud(ctx, state) {
  text(ctx, 'LANTERN LABYRINTH', 36, 33, 21, P.goldSoft, 'left', SERIF, 700);
  const items = [
    ['LEVEL', state.level + ' · ' + state.spec.name],
    ['TIME', fmtTime(state.elapsed)],
    ['STEPS', String(state.steps)],
    ['MOON-GEMS', state.gemsGot + ' / ' + state.gems.length],
    ['PORTAL', state.gemsGot >= state.gems.length ? 'AWAKE' : 'SLEEPING'],
  ];
  let x = 430;
  for (const [label, value] of items) {
    text(ctx, label, x, 20, 10, P.faint, 'left', FONT, 700);
    text(ctx, value, x, 42, 17, label === 'PORTAL' && value === 'AWAKE' ? P.portal : P.ink);
    x += label === 'LEVEL' ? 235 : 118;
  }
  ctx.strokeStyle = 'rgba(94,234,212,.18)'; ctx.beginPath();
  ctx.moveTo(36, 64); ctx.lineTo(VIEW.w - 36, 64); ctx.stroke();
}

function drawMaze(ctx, state, now) {
  const { x: ox, y: oy, s } = originOf(state);
  const { cols, rows } = state.spec;
  const W = cols * s, H = rows * s;
  // Frame + floor checker
  ctx.fillStyle = '#081527'; rr(ctx, ox - 10, oy - 10, W + 20, H + 20, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.25)'; ctx.stroke();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    ctx.fillStyle = (x + y) % 2 ? P.floor : P.floorAlt;
    ctx.fillRect(ox + x * s, oy + y * s, s, s);
  }
  // Explored tint + path trail
  for (const key of state.visited) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillStyle = 'rgba(45,212,191,.10)';
    ctx.fillRect(ox + x * s, oy + y * s, s, s);
  }
  ctx.strokeStyle = 'rgba(251,191,36,.35)'; ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.lineCap = 'round'; ctx.beginPath();
  state.trail.forEach((c, i) => {
    const px = ox + (c.x + 0.5) * s, py = oy + (c.y + 0.5) * s;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  });
  ctx.stroke();
  // Planned click-path dots
  ctx.fillStyle = 'rgba(253,230,138,.8)';
  for (const [x, y] of state.path) {
    ctx.beginPath(); ctx.arc(ox + (x + 0.5) * s, oy + (y + 0.5) * s, Math.max(2, s * 0.07), 0, 7); ctx.fill();
  }
  drawPortal(ctx, state, ox, oy, s, now);
  drawWalls(ctx, state, ox, oy, s);
  drawFog(ctx, state, ox, oy, s, now);
  // Moon-gems shine through the fog so the hunt always has a glimmer.
  for (const g of state.gems) if (!g.taken) drawGem(ctx, ox + (g.x + 0.5) * s, oy + (g.y + 0.5) * s, s, now + g.phase * 900);
  drawPlayer(ctx, state, ox, oy, s, now);
  // Particles + floaters above the fog
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life);
    text(ctx, f.text, f.x, f.y, 17, P.goldSoft, 'center', FONT, 700);
  }
  ctx.globalAlpha = 1;
  if (state.message && now < state.messageUntil && state.mode === 'play') {
    ctx.font = '600 15px ' + FONT;
    const w = ctx.measureText(state.message).width + 56;
    ctx.fillStyle = 'rgba(5,12,24,.82)'; rr(ctx, BOARD.x + (BOARD.w - w) / 2, BOARD.y + BOARD.h - 46, w, 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,.4)'; ctx.stroke();
    text(ctx, state.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 28, 15, P.goldSoft, 'center');
  }
}

function drawWalls(ctx, state, ox, oy, s) {
  const t = Math.max(3, s * 0.13);
  ctx.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass ? P.wallTop : P.wall;
    ctx.lineWidth = pass ? t * 0.45 : t;
    ctx.beginPath();
    for (let y = 0; y < state.spec.rows; y++) for (let x = 0; x < state.spec.cols; x++) {
      const c = state.cells[y][x], px = ox + x * s, py = oy + y * s;
      if (c.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
      if (c.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
      if (x === state.spec.cols - 1 && c.walls.e) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
      if (y === state.spec.rows - 1 && c.walls.s) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
    }
    ctx.stroke();
  }
}

function drawFog(ctx, state, ox, oy, s, now) {
  const p = state.player;
  const cx = ox + (p.px + 0.5) * s, cy = oy + (p.py + 0.5) * s;
  const flicker = 1 + Math.sin(now / 130) * 0.025 + Math.sin(now / 47) * 0.015;
  const r = LANTERN_CELLS * s * flicker;
  const g = ctx.createRadialGradient(cx, cy, s * 0.4, cx, cy, r);
  g.addColorStop(0, 'rgba(255,196,86,0.22)');
  g.addColorStop(0.45, 'rgba(4,10,22,0.02)');
  g.addColorStop(0.78, 'rgba(3,7,16,0.34)');
  g.addColorStop(1, 'rgba(2,5,12,0.58)');
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, state.spec.cols * s, state.spec.rows * s); ctx.clip();
  ctx.fillStyle = g; ctx.fillRect(ox, oy, state.spec.cols * s, state.spec.rows * s);
  // The portal's violet breath leaks through the fog once awake.
  if (state.gemsGot >= state.gems.length) {
    const ex = ox + (state.exit.x + 0.5) * s, ey = oy + (state.exit.y + 0.5) * s;
    const pulse = 0.16 + Math.sin(now / 300) * 0.06;
    const pg = ctx.createRadialGradient(ex, ey, 2, ex, ey, s * 2.2);
    pg.addColorStop(0, 'rgba(167,139,250,' + pulse + ')'); pg.addColorStop(1, 'rgba(167,139,250,0)');
    ctx.fillStyle = pg; ctx.fillRect(ex - s * 2.2, ey - s * 2.2, s * 4.4, s * 4.4);
  }
  ctx.restore();
}

function drawGem(ctx, cx, cy, s, t) {
  const bob = Math.sin(t / 420) * s * 0.05, r = s * 0.21;
  const glow = ctx.createRadialGradient(cx, cy + bob, 1, cx, cy + bob, s * 0.55);
  glow.addColorStop(0, 'rgba(103,232,249,.55)'); glow.addColorStop(1, 'rgba(103,232,249,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy + bob, s * 0.55, 0, 7); ctx.fill();
  ctx.fillStyle = P.gem;
  ctx.beginPath();
  ctx.moveTo(cx, cy + bob - r * 1.35); ctx.lineTo(cx + r, cy + bob);
  ctx.lineTo(cx, cy + bob + r * 1.35); ctx.lineTo(cx - r, cy + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + bob - r * 0.45, r * 0.22, 0, 7); ctx.fill();
}

function drawPortal(ctx, state, ox, oy, s, now) {
  const cx = ox + (state.exit.x + 0.5) * s, cy = oy + (state.exit.y + 0.5) * s;
  const open = state.gemsGot >= state.gems.length;
  const r = s * 0.34;
  ctx.save(); ctx.translate(cx, cy);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = open ? 'rgba(167,139,250,' + (0.9 - i * 0.25) + ')' : 'rgba(100,116,139,.55)';
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1 - i * 0.22), r * 1.25 * (1 - i * 0.22), 0,
      now / (open ? 500 : 4000) + i, now / (open ? 500 : 4000) + i + 4.4);
    ctx.stroke();
  }
  ctx.fillStyle = open ? 'rgba(196,181,253,.9)' : 'rgba(71,85,105,.8)';
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.32, r * 0.45, 0, 0, 7); ctx.fill();
  ctx.restore();
  text(ctx, open ? 'EXIT' : 'EXIT · ' + state.gemsGot + '/' + state.gems.length,
    cx, cy + s * 0.52, Math.max(10, s * 0.24), open ? P.portal : P.faint, 'center', FONT, 700);
}

function drawPlayer(ctx, state, ox, oy, s, now) {
  const p = state.player;
  const cx = ox + (p.px + 0.5) * s, cy = oy + (p.py + 0.5) * s;
  const bob = Math.sin(now / 180) * s * 0.03;
  // Lantern halo
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, s * 1.15);
  halo.addColorStop(0, 'rgba(251,191,36,.5)'); halo.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, s * 1.15, 0, 7); ctx.fill();
  // Cloaked keeper
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.34 + bob);
  ctx.quadraticCurveTo(cx + s * 0.3, cy - s * 0.05 + bob, cx + s * 0.24, cy + s * 0.36);
  ctx.lineTo(cx - s * 0.24, cy + s * 0.36);
  ctx.quadraticCurveTo(cx - s * 0.3, cy - s * 0.05 + bob, cx, cy - s * 0.34 + bob);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.17 + bob, s * 0.14, 0, 7); ctx.fill();
  ctx.fillStyle = '#134e4a';
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.22 + bob, s * 0.15, Math.PI, 0); ctx.fill();
  // Lantern in hand
  const lx = cx + p.face * s * 0.34, ly = cy + s * 0.08 + bob;
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2;
  ctx.strokeRect(lx - s * 0.09, ly - s * 0.12, s * 0.18, s * 0.24);
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.055 + Math.sin(now / 90) * 0.8, 0, 7); ctx.fill();
}

function drawPanel(ctx, state, now) {
  ctx.fillStyle = 'rgba(10,24,44,.78)'; rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.2)'; ctx.stroke();
  text(ctx, 'MAP OF THE DEPTH', PANEL.x + 22, PANEL.y + 30, 13, P.goldSoft, 'left', FONT, 700);
  text(ctx, 'fills as you walk', PANEL.x + PANEL.w - 22, PANEL.y + 30, 12, P.faint, 'right');
  drawMinimap(ctx, state, now);
  const explored = Math.round(100 * state.visited.size / (state.spec.cols * state.spec.rows));
  const rows = [
    ['Explored', explored + '%'],
    ['Shortest route', state.solution + ' steps'],
    ['Your steps', String(state.steps)],
    ['Gems this depth', state.gemsGot + ' / ' + state.gems.length],
    ['Run time', fmtTime(state.totalElapsed + state.elapsed)],
  ];
  let y = PANEL.y + 408;
  for (const [k, v] of rows) {
    text(ctx, k, PANEL.x + 22, y, 14, P.dim);
    text(ctx, v, PANEL.x + PANEL.w - 22, y, 15, P.ink, 'right');
    y += 30;
  }
  ctx.strokeStyle = 'rgba(94,234,212,.15)'; ctx.beginPath();
  ctx.moveTo(PANEL.x + 22, y + 2); ctx.lineTo(PANEL.x + PANEL.w - 22, y + 2); ctx.stroke();
  const help = ['WASD / arrows — walk', 'Click a cell — pathfind there', 'R — restart depth · P — pause', 'M — mute · Enter — begin'];
  help.forEach((line, i) => text(ctx, line, PANEL.x + 22, y + 30 + i * 24, 13.5, P.faint));
}

function drawMinimap(ctx, state, now) {
  const mx = PANEL.x + 22, my = PANEL.y + 52, mw = PANEL.w - 44, mh = 300;
  const s = Math.min(mw / state.spec.cols, mh / state.spec.rows);
  const ox = mx + (mw - s * state.spec.cols) / 2, oy = my + (mh - s * state.spec.rows) / 2;
  ctx.fillStyle = '#060f1e'; rr(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10); ctx.fill();
  for (let y = 0; y < state.spec.rows; y++) for (let x = 0; x < state.spec.cols; x++) {
    if (!state.visited.has(x + ',' + y)) continue;
    ctx.fillStyle = 'rgba(45,212,191,.28)';
    ctx.fillRect(ox + x * s, oy + y * s, s, s);
    const c = state.cells[y][x];
    ctx.strokeStyle = 'rgba(94,234,212,.75)'; ctx.lineWidth = 1.4; ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(ox + x * s, oy + y * s); ctx.lineTo(ox + (x + 1) * s, oy + y * s); }
    if (c.walls.w) { ctx.moveTo(ox + x * s, oy + y * s); ctx.lineTo(ox + x * s, oy + (y + 1) * s); }
    if (c.walls.e) { ctx.moveTo(ox + (x + 1) * s, oy + y * s); ctx.lineTo(ox + (x + 1) * s, oy + (y + 1) * s); }
    if (c.walls.s) { ctx.moveTo(ox + x * s, oy + (y + 1) * s); ctx.lineTo(ox + (x + 1) * s, oy + (y + 1) * s); }
    ctx.stroke();
  }
  for (const g of state.gems) {
    if (g.taken || !state.visited.has(g.x + ',' + g.y)) continue;
    ctx.fillStyle = P.gem;
    ctx.beginPath(); ctx.arc(ox + (g.x + 0.5) * s, oy + (g.y + 0.5) * s, 3, 0, 7); ctx.fill();
  }
  if (state.visited.has(state.exit.x + ',' + state.exit.y) || state.gemsGot >= state.gems.length) {
    ctx.fillStyle = P.portal;
    ctx.beginPath(); ctx.arc(ox + (state.exit.x + 0.5) * s, oy + (state.exit.y + 0.5) * s, 4 + Math.sin(now / 250), 0, 7); ctx.fill();
  }
  const p = state.player;
  ctx.fillStyle = P.gold;
  ctx.beginPath(); ctx.arc(ox + (p.px + 0.5) * s, oy + (p.py + 0.5) * s, 4.2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff7d6'; ctx.lineWidth = 1.6; ctx.stroke();
}

function overlay(ctx, title, lines, cta, accent = P.goldSoft) {
  ctx.fillStyle = 'rgba(3,7,15,.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 118 + lines.length * 30 + 74, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(9,22,42,.95)'; rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, title, VIEW.w / 2, y + 58, 40, accent, 'center', SERIF, 700);
  lines.forEach((line, i) => text(ctx, line, VIEW.w / 2, y + 112 + i * 30, 17, P.ink, 'center', FONT, 500));
  const bw = 300, bx = (VIEW.w - bw) / 2, by = y + h - 72;
  const grad = ctx.createLinearGradient(bx, by, bx, by + 46);
  grad.addColorStop(0, '#f59e0b'); grad.addColorStop(1, '#b45309');
  ctx.fillStyle = grad; rr(ctx, bx, by, bw, 46, 23); ctx.fill();
  text(ctx, cta, VIEW.w / 2, by + 24, 17, '#1c1005', 'center', FONT, 800);
}

function drawStart(ctx, state, now) {
  overlay(ctx, 'Lantern Labyrinth', [
    'Five fogbound depths. One small lantern.',
    'Gather every moon-gem to wake the violet portal,',
    'then step through — timed, counted, and mapped as you go.',
    '',
    'WASD / arrow keys to walk · click any cell to pathfind',
    'The map on the right fills in behind your light.',
  ], '▶  ENTER THE MAZE  (Enter)');
  drawGem(ctx, VIEW.w / 2 - 250, 196 + Math.sin(now / 400) * 5, 44, now);
  drawGem(ctx, VIEW.w / 2 + 250, 196 + Math.cos(now / 400) * 5, 44, now + 800);
}

function drawClear(ctx, state) {
  overlay(ctx, 'Depth ' + state.level + ' Cleared', [
    state.spec.name + ' — escaped in ' + fmtTime(state.elapsed) + ' with ' + state.steps + ' steps.',
    'Shortest route was ' + state.solution + ' steps. ' +
      (state.steps <= state.solution + 6 ? 'A lantern-keeper’s path!' : 'The fog kept some secrets.'),
    'Next: ' + (state.level + 1) + ' — larger, darker, more gems.',
  ], '▶  DESCEND  (Enter)', P.teal);
}

function drawWin(ctx, state) {
  overlay(ctx, 'You Escaped the Labyrinth', [
    'All five depths crossed by lantern light.',
    'Total time ' + fmtTime(state.totalElapsed) + ' · ' + state.totalSteps + ' steps · ' + state.totalGems + ' moon-gems',
    'The fog closes behind you. Dawn, at last.',
    '',
    'Keep descending into the Endless Dark, or start a fresh run.',
  ], '▶  ENDLESS DARK  (Enter)', P.portal);
}

function drawPause(ctx) {
  overlay(ctx, 'Paused', ['The lantern waits, patient as ever.'], '▶  RESUME  (P)', P.teal);
}
