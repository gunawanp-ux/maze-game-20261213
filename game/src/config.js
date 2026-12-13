// Lantern Labyrinth — shared constants: layout, palette, level table.
export const VIEW = { w: 1280, h: 800 };
export const HUD_H = 64;
export const BOARD = { x: 36, y: 84, w: 856, h: 680 };
export const PANEL = { x: 916, y: 84, w: 328, h: 680 };

export const PALETTE = {
  ink: '#e8f4f1', dim: '#8fb3ad', faint: '#55706b',
  deep: '#071221', floor: '#0e2138', floorAlt: '#10263f',
  wall: '#256b7d', wallTop: '#3aa3b5', wallEdge: '#5eead4',
  gold: '#fbbf24', goldSoft: '#fde68a', teal: '#2dd4bf',
  gem: '#67e8f9', portal: '#a78bfa', danger: '#fb7185',
};

// Five hand-tuned depths; after the fifth the labyrinth keeps growing.
export const LEVELS = [
  { cols: 15, rows: 11, gems: 3, name: 'The Threshold' },
  { cols: 17, rows: 13, gems: 4, name: 'Drowned Halls' },
  { cols: 19, rows: 13, gems: 5, name: 'The Ember Vault' },
  { cols: 21, rows: 15, gems: 6, name: 'Fogbound Deep' },
  { cols: 23, rows: 15, gems: 7, name: 'Heart of the Maze' },
];

export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const extra = level - LEVELS.length;
  return { cols: 23 + extra * 2, rows: 15 + extra, gems: 7 + extra, name: 'The Endless Dark ' + extra };
}

export const MOVE_MS = 130;        // glide time per cell
export const LANTERN_CELLS = 3.9;  // lantern light radius, in cells
export const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const SERIF = 'Georgia, "Times New Roman", serif';
