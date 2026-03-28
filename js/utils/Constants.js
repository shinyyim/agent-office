// ── Colors ──
export const COLORS = {
  paper: 0xf0eee8,
  metal: 0xb8b8b8,
  metalDark: 0x888888,
  wood: 0xc8a882,
  woodLight: 0xdec4a0,
  woodDark: 0x8a7050,
  glass: 0xc8dce8,
  fabric: 0xc0c0c0,
  screenGlow: 0xd0dce8,
  concrete: 0xd0ccc5,
  leafGreen: 0x6b9e5a,
  leafDark: 0x4a7a3a,
  trunk: 0x8a7050,
  rugWarm: 0xd4a874,
  rugCool: 0x8a9eb8,
  bookRed: 0xc45a4a,
  bookBlue: 0x5a7a9a,
  bookGreen: 0x6a8a5a,
  bookYellow: 0xd4b85a,
  cushionTeal: 0x5a9a8a,
  cushionOrange: 0xd48a5a,
  stairTread: 0xe0ddd8,
  stairSide: 0xc8c4be,
};

// ── Zone definitions (floating platforms) ──
export const ZONES = [
  {
    id: 'workspace-a',
    name: 'Engineering',
    topColor: 0x8bbde0,
    sideColor: 0x4a7ea8,
    sideDark: 0x3a6888,
    position: [0, 2.0, 0],
    size: [12, 9],
    agents: ['ben', 'frank'],
  },
  {
    id: 'conference',
    name: 'Meeting Room',
    topColor: 0x9ad4b8,
    sideColor: 0x5a987a,
    sideDark: 0x4a8068,
    position: [-7, 3.5, -5.5],
    size: [9, 7],
    agents: [],
  },
  {
    id: 'workspace-b',
    name: 'Design Studio',
    topColor: 0xf0dca0,
    sideColor: 0xc4a45a,
    sideDark: 0xa88e48,
    position: [5, 3.2, -5.5],
    size: [9, 7],
    agents: ['aria', 'elena'],
  },
  {
    id: 'lounge',
    name: 'Lounge',
    topColor: 0xb0b0d8,
    sideColor: 0x6a6a98,
    sideDark: 0x585888,
    position: [8, 2.7, 4],
    size: [9, 7],
    agents: [],
  },
  {
    id: 'research',
    name: 'Research Lab',
    topColor: 0xd4c0a8,
    sideColor: 0x988068,
    sideDark: 0x806850,
    position: [-2, 4.5, -11],
    size: [9, 7],
    agents: ['dave', 'clara'],
  },
];

// ── Agent definitions ──
export const AGENTS = [
  { id: 'aria',  name: 'Aria',  role: 'Design Lead',    color: 0xd4654a, zone: 'workspace-b', animal: 'fox' },
  { id: 'ben',   name: 'Ben',   role: 'Engineer',        color: 0x4a8a6e, zone: 'workspace-a', animal: 'bear' },
  { id: 'clara', name: 'Clara', role: 'Project Manager', color: 0x6b7b8d, zone: 'research',    animal: 'cat' },
  { id: 'dave',  name: 'Dave',  role: 'Researcher',      color: 0x9b8a5e, zone: 'research',    animal: 'owl' },
  { id: 'elena', name: 'Elena', role: 'UX Designer',     color: 0x8b5b7b, zone: 'workspace-b', animal: 'rabbit' },
  { id: 'frank', name: 'Frank', role: 'Brand Designer',   color: 0x4b7b7b, zone: 'workspace-a', animal: 'chameleon' },
];

// ── Camera ──
export const CAMERA = {
  zoom: 14,
  zoomMin: 6,
  zoomMax: 30,
};

// ── Agent movement ──
export const MOVEMENT = {
  walkSpeed: 2.0,
  arrivalThreshold: 0.3,
};
