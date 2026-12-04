// Seeded galaxy generation for Vela Drift: planets, stations, hazards,
// nebulae and the surface sites waiting on each world. Everything here is
// derived from one integer seed so a chart can be replayed exactly.

export const WORLD = { width: 5600, height: 3800 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PLANET_NAMES = [
  'Ondine', 'Karath', 'Vespera', 'Thalune', 'Mirelle', 'Ostara', 'Brinefall',
  'Cindervale', 'Auralis', 'Pellucid', 'Gloamreach', 'Saffron Deep', 'Ithaca Minor',
  'Velvetine', 'Rookhaven', 'Nacre', 'Tessellate', 'Hollowmere',
];

const PLANET_KINDS = [
  { kind: 'ocean world', palette: ['#7fd4ff', '#1c6fb8', '#0a2e5c'], ground: ['#155e7a', '#0b3550'], accent: '#bff1ff' },
  { kind: 'ember desert', palette: ['#ffd29a', '#e07b39', '#7a2d12'], ground: ['#8a4a22', '#4d2410'], accent: '#ffe3ae' },
  { kind: 'violet giant', palette: ['#e3c2ff', '#8a5fd6', '#37205e'], ground: ['#4b3577', '#241640'], accent: '#f0dcff' },
  { kind: 'verdant world', palette: ['#c8f7b0', '#4da653', '#173d24'], ground: ['#2e6b3a', '#14301c'], accent: '#e2ffc8' },
  { kind: 'rose ice', palette: ['#ffe0ec', '#e58bb4', '#6e2b4c'], ground: ['#8a4a68', '#472336'], accent: '#fff0f6' },
  { kind: 'amber ringworld', palette: ['#ffe9b0', '#d9a441', '#6b4510'], ground: ['#8a6428', '#45300f'], accent: '#fff3cf' },
  { kind: 'teal abyss', palette: ['#a8fff0', '#1f9e8f', '#07332f'], ground: ['#14655a', '#072e2a'], accent: '#d2fff6' },
  { kind: 'crimson storm', palette: ['#ffb3a0', '#c7432e', '#57160d'], ground: ['#7a2f1e', '#3d1409'], accent: '#ffd9cc' },
];

const WONDERS = [
  'the Singing Reef', 'a glass forest', 'the Upside-Down Sea', 'a choir of geysers',
  'the Mirror Crater', 'a floating archipelago', 'the Lantern Deep', 'a fossil sky-whale',
  'the Clockwork Dunes', 'a river of light',
];

const SITE_KINDS = [
  { kind: 'crystal spire', reward: 'minerals' },
  { kind: 'ancient ruin', reward: 'science' },
  { kind: 'geyser field', reward: 'oxygen' },
  { kind: 'fossil bed', reward: 'science' },
  { kind: 'ice spring', reward: 'fuel' },
  { kind: 'signal wreck', reward: 'minerals' },
];

export function makeSurfaceSites(planet) {
  const rand = mulberry32(planet.seed ^ 0x9e3779b9);
  const sites = [];
  const count = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const spec = SITE_KINDS[Math.floor(rand() * SITE_KINDS.length)];
    sites.push({
      id: `${planet.name}-site-${i}`,
      kind: spec.kind,
      reward: spec.reward,
      x: 220 + rand() * 1560,
      y: 200 + rand() * 1000,
      r: 26 + rand() * 16,
      found: false,
      seed: Math.floor(rand() * 1e9),
    });
  }
  const samples = [];
  for (let i = 0; i < 9; i++) {
    samples.push({
      id: `${planet.name}-sample-${i}`,
      x: 140 + rand() * 1720,
      y: 140 + rand() * 1120,
      taken: false,
      seed: Math.floor(rand() * 1e9),
    });
  }
  const craters = [];
  for (let i = 0; i < 14; i++) {
    craters.push({ x: rand() * 2000, y: rand() * 1400, r: 40 + rand() * 130 });
  }
  const rocks = [];
  for (let i = 0; i < 70; i++) {
    rocks.push({ x: rand() * 2000, y: rand() * 1400, r: 4 + rand() * 16, seed: Math.floor(rand() * 1e9) });
  }
  return { sites, samples, craters, rocks, width: 2000, height: 1400 };
}

export function generateGalaxy(seed) {
  const rand = mulberry32(seed);
  const home = { x: 620, y: 1900, name: 'Home Beacon' };
  const planets = [];
  const names = [...PLANET_NAMES];
  // Shuffle names deterministically, then place worlds with breathing room.
  for (let i = names.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [names[i], names[j]] = [names[j], names[i]];
  }
  let attempts = 0;
  while (planets.length < 15 && attempts < 4000) {
    attempts++;
    const x = 420 + rand() * (WORLD.width - 840);
    const y = 380 + rand() * (WORLD.height - 760);
    if (Math.hypot(x - home.x, y - home.y) < 620) continue;
    if (planets.some((p) => Math.hypot(p.x - x, p.y - y) < 640)) continue;
    const spec = PLANET_KINDS[planets.length % PLANET_KINDS.length];
    const planet = {
      id: planets.length,
      name: names[planets.length],
      kind: spec.kind,
      palette: spec.palette,
      ground: spec.ground,
      accent: spec.accent,
      x, y,
      r: 62 + rand() * 78,
      ring: rand() < 0.34,
      bands: 3 + Math.floor(rand() * 4),
      seed: Math.floor(rand() * 1e9),
      spin: rand() * Math.PI * 2,
      discovered: false,
      scanned: false,
      landed: false,
      wonder: null,
      wonderCharted: false,
    };
    planet.surface = makeSurfaceSites(planet);
    planets.push(planet);
  }
  // Ten worlds hide a wonder; the chart needs five of them.
  const shuffled = [...planets].sort((a, b) => ((a.seed ^ seed) % 97) - ((b.seed ^ seed) % 97));
  shuffled.slice(0, 10).forEach((planet, i) => { planet.wonder = WONDERS[i % WONDERS.length]; });

  const stations = [
    { name: 'Lantern Dock', x: 1850, y: 1050 },
    { name: 'Farthing Relay', x: 3600, y: 2700 },
    { name: 'Quiet Harbor', x: 4700, y: 900 },
  ].map((s, i) => ({ ...s, id: i, discovered: false }));

  const asteroids = [];
  for (let i = 0; i < 110; i++) {
    asteroids.push({
      x: 200 + rand() * (WORLD.width - 400),
      y: 200 + rand() * (WORLD.height - 400),
      r: 14 + rand() * 34,
      vx: (rand() - 0.5) * 14,
      vy: (rand() - 0.5) * 14,
      spin: rand() * Math.PI * 2,
      seed: Math.floor(rand() * 1e9),
    });
  }
  const nebulae = [];
  const nebulaColors = ['#3b2a7a', '#0e4d64', '#5e2149', '#14402e', '#4a2c10'];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 520 + rand() * 760,
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return { seed, home, planets, stations, asteroids, nebulae };
}

export function nearestPlanet(galaxy, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of galaxy.planets) {
    const d = Math.hypot(planet.x - x, planet.y - y) - planet.r;
    if (d < bestDist) { bestDist = d; best = planet; }
  }
  return { planet: best, distance: bestDist };
}

export function nearestStation(galaxy, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const station of galaxy.stations) {
    const d = Math.hypot(station.x - x, station.y - y);
    if (d < bestDist) { bestDist = d; best = station; }
  }
  return { station: best, distance: bestDist };
}
