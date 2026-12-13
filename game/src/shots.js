// Deterministic screenshot scenes: ?shot=start|play|end&seed=N stages a
// real game state (same code paths as play) so captures are honest renders.
import { bfs, pathTo } from './world.js';

export function applyShot(shot, state, api) {
  if (!shot) return;
  if (shot === 'start') {
    state.mode = 'start';
    // Pre-walk a little so the title sits over a living, lit maze.
    walkRoute(state, 18);
    state.path = [];
    return;
  }
  if (shot === 'clear') {
    api.startRun();
    api.newLevel(2);
    for (const g of state.gems) g.taken = true;
    state.gemsGot = state.gems.length;
    const { parent } = bfs(state.cells, 0, 0);
    for (const [x, y] of pathTo(parent, 0, 0, state.exit.x, state.exit.y) || []) {
      state.visited.add(x + ',' + y);
      state.trail.push({ x, y });
    }
    state.player.x = state.exit.x; state.player.y = state.exit.y;
    state.player.px = state.exit.x; state.player.py = state.exit.y;
    state.elapsed = 97; state.steps = state.solution + 4;
    state.mode = 'clear';
    api.burst(state.exit.x, state.exit.y, '#a78bfa', 36);
    return;
  }
  if (shot === 'play') {
    api.startRun();
    state.level = 3;
    api.newLevel(3);
    state.mode = 'play';
    // Collect two gems for real, then head toward the third.
    collectGems(state, 2);
    walkRoute(state, 9);
    state.elapsed = 83;
    state.startedAt = performance.now() - 83000;
    state.steps += 47; state.totalSteps += 47;
    state.message = 'Two moon-gems lit. The portal still sleeps…';
    state.messageUntil = performance.now() + 60000;
    api.burst(state.player.x, state.player.y, '#fbbf24', 14);
    return;
  }
  if (shot === 'end') {
    api.startRun();
    api.newLevel(5);
    for (const g of state.gems) g.taken = true;
    state.gemsGot = state.gems.length;
    state.totalGems = 25;
    state.totalSteps = 612;
    state.totalElapsed = 754;
    state.elapsed = 196;
    state.steps = 148;
    // Mark the whole winning route explored so the map tells the story.
    const { parent } = bfs(state.cells, 0, 0);
    for (const [x, y] of pathTo(parent, 0, 0, state.exit.x, state.exit.y) || []) {
      state.visited.add(x + ',' + y);
      state.trail.push({ x, y });
    }
    collectGems(state, 0);
    state.player.x = state.exit.x; state.player.y = state.exit.y;
    state.player.px = state.exit.x; state.player.py = state.exit.y;
    state.visited.add(state.exit.x + ',' + state.exit.y);
    state.mode = 'win';
    api.burst(state.exit.x, state.exit.y, '#a78bfa', 40);
  }
}

// Walk the BFS route toward the farthest reachable cell, marking visited.
function walkRoute(state, steps) {
  const { dist, parent } = bfs(state.cells, state.player.x, state.player.y);
  let target = [0, 0], best = -1;
  for (let y = 0; y < state.spec.rows; y++) for (let x = 0; x < state.spec.cols; x++) {
    if (dist[y][x] > best && dist[y][x] <= steps + 14) { best = dist[y][x]; target = [x, y]; }
  }
  const path = pathTo(parent, state.player.x, state.player.y, target[0], target[1]) || [];
  for (const [x, y] of path.slice(0, steps)) {
    state.player.x = x; state.player.y = y;
    state.player.px = x; state.player.py = y;
    state.visited.add(x + ',' + y);
    state.trail.push({ x, y });
  }
  state.path = path.slice(steps, steps + 6);
}

function collectGems(state, count) {
  for (let i = 0; i < count && i < state.gems.length; i++) {
    const gem = state.gems[i];
    const { parent } = bfs(state.cells, state.player.x, state.player.y);
    const path = pathTo(parent, state.player.x, state.player.y, gem.x, gem.y) || [];
    for (const [x, y] of path) {
      state.player.x = x; state.player.y = y;
      state.player.px = x; state.player.py = y;
      state.visited.add(x + ',' + y);
      state.trail.push({ x, y });
    }
    gem.taken = true;
    state.gemsGot++;
    state.totalGems++;
  }
}
