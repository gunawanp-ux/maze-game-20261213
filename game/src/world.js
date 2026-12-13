// Maze generation (recursive backtracker + a few braided loops),
// BFS pathfinding for click-to-move, and gem / exit placement.
import { shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

export function generateMaze(rng, cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    cells.push(row);
  }
  // Carve a perfect maze with an explicit stack.
  const stack = [cells[0][0]];
  cells[0][0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const next = shuffle(rng, DIRS.slice())
      .map(d => ({ d, c: cells[cur.y + d.dy] && cells[cur.y + d.dy][cur.x + d.dx] }))
      .filter(o => o.c && !o.c.seen);
    if (!next.length) { stack.pop(); continue; }
    const { d, c } = next[0];
    cur.walls[d.wall] = false;
    c.walls[d.opp] = false;
    c.seen = true;
    stack.push(c);
  }
  // Braid: knock out ~9% of remaining inner walls so routes can loop.
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (rng() > 0.09) continue;
    const d = DIRS[Math.floor(rng() * 4)];
    const n = cells[y + d.dy] && cells[y + d.dy][x + d.dx];
    if (n) { cells[y][x].walls[d.wall] = false; n.walls[d.opp] = false; }
  }
  for (const row of cells) for (const c of row) c.seen = false;
  return cells;
}

// Breadth-first distances / parents from a start cell.
export function bfs(cells, sx, sy) {
  const rows = cells.length, cols = cells[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const parent = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const queue = [[sx, sy]];
  dist[sy][sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const d of DIRS) {
      if (cells[y][x].walls[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (dist[ny][nx] !== -1) continue;
      dist[ny][nx] = dist[y][x] + 1;
      parent[ny][nx] = [x, y];
      queue.push([nx, ny]);
    }
  }
  return { dist, parent };
}

export function pathTo(parent, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const path = [];
  let cur = [tx, ty];
  while (cur && !(cur[0] === sx && cur[1] === sy)) {
    path.push(cur);
    cur = parent[cur[1]][cur[0]];
  }
  return cur ? path.reverse() : null;
}

// Exit goes to the farthest cell from the start; gems spread over far cells.
export function placeTreasures(rng, cells, gemCount) {
  const rows = cells.length, cols = cells[0].length;
  const { dist } = bfs(cells, 0, 0);
  let exit = { x: cols - 1, y: rows - 1 }, best = -1;
  const far = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (dist[y][x] > best) { best = dist[y][x]; exit = { x, y }; }
    if (dist[y][x] >= Math.floor(best * 0.35) && !(x === 0 && y === 0)) far.push({ x, y, d: dist[y][x] });
  }
  shuffle(rng, far);
  const gems = [];
  for (const c of far) {
    if (gems.length >= gemCount) break;
    if (c.x === exit.x && c.y === exit.y) continue;
    if (gems.some(g => Math.abs(g.x - c.x) + Math.abs(g.y - c.y) < 4)) continue;
    gems.push({ x: c.x, y: c.y, taken: false, phase: rng() * Math.PI * 2 });
  }
  return { exit, gems, solutionLength: best };
}
