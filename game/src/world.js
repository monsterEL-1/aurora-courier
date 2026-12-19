// Aurora Courier world model: three ring-running routes over recognisable
// terrain (dawn valley, neon coast, aurora peaks), deterministic scenery,
// target rings, hazards and the flight state the renderer and HUD read.

export const W = 1280, H = 800, HORIZON = 330;

export const ROUTES = [
  {
    name: 'Route 1 · Dawn Valley', rings: 10, time: 75,
    sky: ['#2e6fb8', '#7ec3ef', '#f6d9a8'], sun: '#fff3c4', sunX: 0.78, sunY: 0.16,
    far: '#5d86b8', mid: '#3f7d63', groundA: '#4c9a5f', groundB: '#3d8a52',
    field: ['#7fbf5a', '#d9b95c', '#5da86b', '#a8c256'], water: '#3f9fd8',
    town: '#e8dcc4', roof: '#b85c48', fog: 'rgba(246,217,168,',
  },
  {
    name: 'Route 2 · Neon Coast', rings: 12, time: 80,
    sky: ['#2a2356', '#7a3d7e', '#f08a4b'], sun: '#ffb37a', sunX: 0.22, sunY: 0.30,
    far: '#4a3a6e', mid: '#2e4a5e', groundA: '#2f6e5e', groundB: '#285e52',
    field: ['#3d8a6b', '#c98a4b', '#357a63', '#8a6b9e'], water: '#2a7ab8',
    town: '#f2e2c8', roof: '#8a3d5e', fog: 'rgba(240,138,75,',
  },
  {
    name: 'Route 3 · Aurora Peaks', rings: 14, time: 85,
    sky: ['#050d24', '#0d2a4a', '#14506e'], sun: '#eaf6ff', sunX: 0.84, sunY: 0.12,
    far: '#274a72', mid: '#1d3d33', groundA: '#dfeaf2', groundB: '#c4d8e6',
    field: ['#eef6fb', '#bcd6e8', '#dcecf5', '#a8c8de'], water: '#1d5e8a',
    town: '#ffe9b8', roof: '#5e3d3d', fog: 'rgba(20,80,110,',
  },
];

// Small deterministic PRNG so every route's scenery is stable between runs.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeRoute(index) {
  const def = ROUTES[index], rand = rng(1234 + index * 777);
  const rings = [];
  let x = 0, y = 0.45;
  for (let i = 0; i < def.rings; i++) {
    x = clamp(x + (rand() - 0.5) * 1.15, -0.82, 0.82);
    y = clamp(y + (rand() - 0.5) * 0.55, 0.14, 0.82);
    rings.push({ z: 900 + i * 850, x, y, r: 0.30 - index * 0.02, taken: false, missed: false });
  }
  const hazards = [];
  for (let i = 0; i < 16 + index * 6; i++) {
    hazards.push({
      kind: ['tower', 'balloon', 'bird'][i % 3],
      z: 700 + rand() * (def.rings * 850),
      x: (rand() - 0.5) * 2.1, y: 0.12 + rand() * 0.8,
      h: 0.35 + rand() * 0.5, phase: rand() * 6.28, hit: false,
    });
  }
  const clouds = Array.from({ length: 26 }, () => ({
    x: rand() * 1.6 - 0.3, y: 0.04 + rand() * 0.30, s: 0.5 + rand() * 1.3, v: 2 + rand() * 5,
  }));
  const stars = Array.from({ length: 140 }, () => ({ x: rand(), y: rand() * 0.42, r: rand() * 1.6 + 0.4 }));
  return { def, rings, hazards, clouds, stars, length: 900 + def.rings * 850 + 700 };
}

export function newFlight(routeIndex) {
  return {
    routeIndex, route: makeRoute(routeIndex),
    z: 0, x: 0, y: 0.45, vx: 0, vy: 0, bank: 0, pitch: 0,
    speed: 150, heading: 42, altitude: 1450,
    score: 0, combo: 0, bestCombo: 0, ringsHit: 0, hull: 100,
    timeLeft: ROUTES[routeIndex].time, state: 'title', // title|fly|pause|routeClear|gameOver|champion
    flash: 0, shake: 0, message: '', messageT: 0, elapsed: 0, prop: 0,
    trail: [], particles: [], totalScore: 0,
  };
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Project a world point (x: -1..1 across, y: 0 ground..1 high, dz ahead)
// to screen space with a simple chase-camera perspective.
export function project(x, y, dz, cam) {
  const scale = 620 / Math.max(60, dz);
  return {
    sx: W / 2 + (x - cam.x * 0.55) * 560 * scale,
    sy: HORIZON + (0.46 - y - (cam.y - 0.45) * 0.5) * 560 * scale + dz * 0.012,
    scale,
  };
}

export function stepFlight(f, input, dt) {
  if (f.state !== 'fly') return;
  f.elapsed += dt; f.prop += dt * (30 + f.speed * 0.12);
  const boost = input.boost ? 1.45 : input.brake ? 0.62 : 1;
  f.speed = lerp(f.speed, 165 * boost, dt * 1.6);
  const steerX = input.x, steerY = input.y;
  f.vx = lerp(f.vx, steerX * 0.85, dt * 3.2);
  f.vy = lerp(f.vy, steerY * 0.62, dt * 3.2);
  f.x = clamp(f.x + f.vx * dt, -1.05, 1.05);
  f.y = clamp(f.y + f.vy * dt, 0.05, 0.95);
  f.bank = lerp(f.bank, -f.vx * 0.85, dt * 5);
  f.pitch = lerp(f.pitch, f.vy * 0.5, dt * 5);
  f.heading = (42 + f.x * 38 + f.elapsed * 0.4 + 360) % 360;
  f.altitude = Math.round(320 + f.y * 2600);
  const prevZ = f.z;
  f.z += f.speed * dt * 2.6;
  f.timeLeft -= dt;
  f.flash = Math.max(0, f.flash - dt * 2.2);
  f.shake = Math.max(0, f.shake - dt * 2.6);
  f.messageT = Math.max(0, f.messageT - dt);

  for (const ring of f.route.rings) {
    if (ring.taken || ring.missed || prevZ >= ring.z || f.z < ring.z) continue;
    const dx = f.x - ring.x, dy = (f.y - ring.y) * 1.25;
    if (Math.hypot(dx, dy) < ring.r) {
      ring.taken = true; f.ringsHit++; f.combo++; f.bestCombo = Math.max(f.bestCombo, f.combo);
      const pts = 100 + f.combo * 25 + (Math.hypot(dx, dy) < ring.r * 0.38 ? 75 : 0);
      f.score += pts; f.flash = 1;
      say(f, Math.hypot(dx, dy) < ring.r * 0.38 ? `Dead centre! +${pts}` : `Ring ${f.ringsHit}/${f.route.rings.length}  +${pts}`);
      burst(f, ring.x, ring.y, '#ffd94d');
      f.timeLeft += 2;
    } else {
      ring.missed = true; f.combo = 0; say(f, 'Ring missed — combo lost');
    }
  }
  for (const hz of f.route.hazards) {
    if (hz.hit || prevZ >= hz.z || f.z < hz.z) continue;
    const topY = hz.kind === 'tower' ? hz.h : hz.y;
    const hit = Math.abs(f.x - hz.x) < 0.13 && (hz.kind === 'tower' ? f.y < topY : Math.abs(f.y - hz.y) < 0.14);
    if (hit) {
      hz.hit = true; f.hull -= hz.kind === 'tower' ? 26 : 14; f.combo = 0; f.shake = 1;
      say(f, hz.kind === 'tower' ? 'Clipped a tower! Hull damaged' : 'Collision! Hull damaged');
      burst(f, f.x, f.y, '#ff7a5c');
    }
  }
  f.trail.push({ x: f.x, y: f.y, z: f.z });
  if (f.trail.length > 46) f.trail.shift();
  for (const p of f.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  f.particles = f.particles.filter(p => p.life > 0);

  if (f.hull <= 0) { f.state = 'gameOver'; say(f, 'Hull gone — the courier goes down gently'); }
  else if (f.timeLeft <= 0) { f.state = 'gameOver'; say(f, 'Out of daylight — route failed'); }
  else if (f.z >= f.route.length) {
    f.score += Math.round(f.timeLeft) * 10 + f.hull * 2;
    f.totalScore += f.score;
    f.state = f.routeIndex >= ROUTES.length - 1 ? 'champion' : 'routeClear';
  }
}

export function say(f, text) { f.message = text; f.messageT = 2.4; }

function burst(f, x, y, color) {
  const rand = rng((f.z | 0) + 99);
  for (let i = 0; i < 26; i++) {
    const a = rand() * 6.28, sp = 0.1 + rand() * 0.35;
    f.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7 + rand() * 0.5, color });
  }
}
