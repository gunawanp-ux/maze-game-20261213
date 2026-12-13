// Keyboard + mouse: WASD/arrows walk cell to cell (hold to keep walking),
// clicking a maze cell pathfinds there, Enter advances screens.
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
};

export function bindInput(canvas, state, api) {
  const held = new Set();
  let repeatTimer = null;

  function advance() {
    if (state.mode === 'start') api.startRun();
    else if (state.mode === 'clear' || state.mode === 'win') api.nextLevel();
    else if (state.mode === 'pause') state.mode = 'play';
  }

  window.addEventListener('keydown', (e) => {
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      if (state.mode !== 'play') return;
      state.path = [];
      const [dx, dy] = KEY_DIRS[e.code];
      held.add(e.code);
      api.tryStep(dx, dy);
      clearInterval(repeatTimer);
      repeatTimer = setInterval(() => {
        if (held.has(e.code) && state.mode === 'play') api.tryStep(dx, dy);
      }, 55);
    } else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); advance(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.mode === 'play') state.mode = 'pause';
      else if (state.mode === 'pause') state.mode = 'play';
    } else if (e.code === 'KeyR' && (state.mode === 'play' || state.mode === 'pause')) {
      state.mode = 'play';
      api.say('The depth reshapes itself…');
      // Restart the same depth with a fresh seed twist.
      state.seed += 1;
      const level = state.level;
      state.totalSteps -= state.steps;
      api.startRunFrom(level);
    } else if (e.code === 'KeyM') {
      state.muted = !state.muted;
      api.say(state.muted ? 'Sound off.' : 'Sound on.');
    }
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (!held.size) clearInterval(repeatTimer);
  });

  canvas.addEventListener('click', (e) => {
    if (state.mode !== 'play') { advance(); return; }
    const rect = canvas.getBoundingClientRect();
    const px = (e.clientX - rect.left) * (canvas.width / rect.width);
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const { x, y, s } = api.boardOrigin();
    const cx = Math.floor((px - x) / s), cy = Math.floor((py - y) / s);
    if (cx >= 0 && cy >= 0 && cx < state.spec.cols && cy < state.spec.rows) api.walkTo(cx, cy);
  });
}
