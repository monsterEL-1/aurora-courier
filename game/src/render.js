// Aurora Courier renderer: chase view over layered terrain — sky, sun or
// moon, aurora, parallax ranges, perspective fields and river, a runway,
// towns, clouds, target rings, hazards, contrails and the courier plane.

import { W, H, HORIZON, clamp, lerp, project, rng } from './world.js';

export function drawScene(ctx, f, t) {
  const def = f.route.def;
  const shakeX = f.shake ? (Math.sin(t * 70) * 7 * f.shake) : 0;
  const shakeY = f.shake ? (Math.cos(t * 63) * 5 * f.shake) : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, f, t);
  drawRanges(ctx, f);
  drawGround(ctx, f);
  drawRunway(ctx, f);
  drawClouds(ctx, f, t, false);
  drawWorldObjects(ctx, f, t);
  drawTrail(ctx, f);
  drawPlane(ctx, f, t);
  drawClouds(ctx, f, t, true);
  drawParticles(ctx, f);
  ctx.restore();
  if (f.flash > 0) {
    ctx.fillStyle = `rgba(255,217,77,${0.16 * f.flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  const vig = ctx.createRadialGradient(W/2, H/2, H*0.42, W/2, H/2, H*0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(4,10,24,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

function drawSky(ctx, f, t) {
  const def = f.route.def, night = f.routeIndex === 2;
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, def.sky[0]); g.addColorStop(0.62, def.sky[1]); g.addColorStop(1, def.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 70);
  if (night) {
    for (const s of f.route.stars) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.4 + s.x * 20));
      ctx.fillStyle = '#eaf6ff'; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      for (let x = 0; x <= W; x += 32) {
        const y = 58 + band * 34 + Math.sin(x * 0.006 + t * 0.5 + band * 1.7) * 26 + Math.sin(x * 0.017 - t * 0.3) * 9;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      for (let x = W; x >= 0; x -= 32) {
        const y = 118 + band * 34 + Math.sin(x * 0.006 + t * 0.5 + band * 1.7) * 26;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      const ag = ctx.createLinearGradient(0, 30, 0, 190);
      ag.addColorStop(0, band ? 'rgba(80,255,190,0.13)' : 'rgba(80,255,190,0.34)');
      ag.addColorStop(1, 'rgba(120,90,255,0)');
      ctx.fillStyle = ag; ctx.fill();
    }
  }
  const sx = def.sunX * W - f.x * 26, sy = def.sunY * H;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, night ? 90 : 190);
  glow.addColorStop(0, def.sun); glow.addColorStop(0.18, def.sun + 'cc'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, night ? 90 : 190, 0, 6.29); ctx.fill();
  ctx.fillStyle = def.sun; ctx.beginPath(); ctx.arc(sx, sy, night ? 27 : 38, 0, 6.29); ctx.fill();
  if (night) { ctx.fillStyle = def.sky[0]; ctx.beginPath(); ctx.arc(sx + 13, sy - 7, 23, 0, 6.29); ctx.fill(); }
}

function rangePath(ctx, f, baseY, amp, seed, color, drift) {
  const rand = rng(seed), pts = [];
  for (let i = 0; i <= 24; i++) pts.push(0.25 + rand() * 0.95);
  ctx.beginPath(); ctx.moveTo(-40, HORIZON + 8);
  for (let i = 0; i <= 24; i++) {
    const x = -40 + (W + 80) * i / 24 - ((f.z * drift) % 56);
    ctx.lineTo(x, baseY - pts[i] * amp);
    if (i < 24) ctx.lineTo(x + (W + 80) / 48, baseY - Math.min(pts[i], pts[i + 1]) * amp * 0.45);
  }
  ctx.lineTo(W + 40, HORIZON + 8); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  return pts;
}

function drawRanges(ctx, f) {
  const def = f.route.def, night = f.routeIndex === 2;
  rangePath(ctx, f, HORIZON + 4, 128, 41 + f.routeIndex, def.far, 0.004);
  const pts = rangePath(ctx, f, HORIZON + 10, 82, 97 + f.routeIndex, def.mid, 0.010);
  if (night || f.routeIndex === 0) { // snow caps catch the light
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i <= 24; i += 2) {
      const x = -40 + (W + 80) * i / 24 - ((f.z * 0.010) % 56);
      const y = HORIZON + 10 - pts[i] * 82;
      ctx.beginPath(); ctx.moveTo(x - 13, y + 15); ctx.lineTo(x, y); ctx.lineTo(x + 13, y + 15);
      ctx.lineTo(x + 4, y + 10); ctx.lineTo(x, y + 15); ctx.lineTo(x - 5, y + 9); ctx.closePath(); ctx.fill();
    }
  }
}

function drawGround(ctx, f) {
  const def = f.route.def, cam = f;
  ctx.fillStyle = def.groundB; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // Perspective field strips rushing beneath the plane.
  const seg = 420, startSeg = Math.floor(f.z / seg);
  for (let i = 14; i >= 0; i--) {
    const z0 = (startSeg + i) * seg, z1 = z0 + seg;
    const rand = rng(z0 / seg * 31 + f.routeIndex * 101);
    for (let lane = -3; lane < 3; lane++) {
      const a = project(lane * 0.62, 0, z0 - f.z + 130, cam);
      const b = project((lane + 1) * 0.62, 0, z0 - f.z + 130, cam);
      const c = project((lane + 1) * 0.62, 0, z1 - f.z + 130, cam);
      const d = project(lane * 0.62, 0, z1 - f.z + 130, cam);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy);
      ctx.closePath();
      ctx.fillStyle = (lane + i) % 4 === 0 ? def.field[(rand() * 4) | 0]
        : ((lane + i) % 2 ? def.groundA : def.groundB);
      ctx.fill();
    }
    // River winding through the fields.
    const rx0 = Math.sin(z0 * 0.0016) * 0.85, rx1 = Math.sin(z1 * 0.0016) * 0.85;
    const p0 = project(rx0 - 0.07, 0, z0 - f.z + 130, cam), p1 = project(rx0 + 0.07, 0, z0 - f.z + 130, cam);
    const p2 = project(rx1 + 0.07, 0, z1 - f.z + 130, cam), p3 = project(rx1 - 0.07, 0, z1 - f.z + 130, cam);
    ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath(); ctx.fillStyle = def.water; ctx.fill();
    // Tree dots and town blocks per segment.
    for (let k = 0; k < 7; k++) {
      const tx = (rand() - 0.5) * 3.4, tz = z0 + rand() * seg;
      const p = project(tx, 0, tz - f.z + 130, cam);
      if (p.sy > H + 30) continue;
      const s = Math.max(1.5, 15 * p.scale);
      ctx.fillStyle = f.routeIndex === 2 ? '#2a5e4a' : '#2c6e3e';
      ctx.beginPath(); ctx.arc(p.sx, p.sy - s * 0.7, s * 0.55, 0, 6.29); ctx.fill();
      ctx.fillRect(p.sx - s * 0.07, p.sy - s * 0.7, s * 0.14, s * 0.7);
    }
    if (i % 3 === 1) {
      const bx = (rand() > 0.5 ? 1 : -1) * (1.25 + rand() * 0.5);
      for (let k = 0; k < 5; k++) {
        const p = project(bx + (rand() - 0.5) * 0.3, 0, z0 + rand() * seg - f.z + 130, cam);
        const s = Math.max(2, 26 * p.scale);
        ctx.fillStyle = def.town; ctx.fillRect(p.sx - s / 2, p.sy - s * 0.62, s, s * 0.62);
        ctx.fillStyle = def.roof;
        ctx.beginPath(); ctx.moveTo(p.sx - s * 0.58, p.sy - s * 0.62); ctx.lineTo(p.sx, p.sy - s * 0.95);
        ctx.lineTo(p.sx + s * 0.58, p.sy - s * 0.62); ctx.closePath(); ctx.fill();
        if (f.routeIndex > 0) { ctx.fillStyle = '#ffd94d'; ctx.fillRect(p.sx - s * 0.22, p.sy - s * 0.42, s * 0.13, s * 0.16); ctx.fillRect(p.sx + s * 0.1, p.sy - s * 0.42, s * 0.13, s * 0.16); }
      }
    }
    const fogA = clamp(i / 16, 0, 0.55);
    ctx.fillStyle = def.fog + fogA + ')';
    const top = project(0, 0, z1 - f.z + 130, cam).sy;
    const bot = project(0, 0, z0 - f.z + 130, cam).sy;
    ctx.fillRect(0, Math.min(top, bot), W, Math.abs(bot - top) + 2);
  }
}

function drawRunway(ctx, f) {
  // The home runway behind at takeoff, and the destination strip at route end.
  for (const rz of [0, f.route.length + 260]) {
    const dz = rz - f.z;
    if (dz < -500 || dz > 5200) continue;
    const a = project(-0.20, 0, dz + 130, f), b = project(0.20, 0, dz + 130, f);
    const c = project(0.20, 0, dz + 1150, f), d = project(-0.20, 0, dz + 1150, f);
    ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy);
    ctx.closePath(); ctx.fillStyle = '#39424e'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, 3 * a.scale); ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const p0 = project(0, 0, dz + 190 + i * 140, f), p1 = project(0, 0, dz + 260 + i * 140, f);
      ctx.beginPath(); ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, 7 * p0.scale); ctx.stroke();
    }
    for (const side of [-0.24, 0.24]) for (let i = 0; i < 8; i++) {
      const p = project(side, 0, dz + 160 + i * 140, f);
      ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(1.2, 4.5 * p.scale), 0, 6.29); ctx.fill();
    }
  }
}

function drawClouds(ctx, f, t, front) {
  ctx.fillStyle = f.routeIndex === 2 ? 'rgba(190,215,240,0.22)' : front ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.88)';
  f.route.clouds.forEach((c, i) => {
    if ((i % 3 === 0) !== front) return;
    const x = (((c.x + t * c.v * 0.0012 - f.x * 0.05) % 1.7) + 1.7) % 1.7 - 0.35;
    const y = c.y * H + (front ? 150 : 0), s = c.s * (front ? 54 : 52);
    ctx.beginPath();
    ctx.ellipse(x * W, y, s, s * 0.34, 0, 0, 6.29);
    ctx.ellipse(x * W - s * 0.55, y + s * 0.10, s * 0.62, s * 0.26, 0, 0, 6.29);
    ctx.ellipse(x * W + s * 0.58, y + s * 0.08, s * 0.68, s * 0.28, 0, 0, 6.29);
    ctx.ellipse(x * W + s * 0.1, y - s * 0.24, s * 0.55, s * 0.30, 0, 0, 6.29);
    ctx.fill();
  });
}

function drawWorldObjects(ctx, f, t) {
  const items = [];
  for (const ring of f.route.rings) if (!ring.taken) items.push({ kind: 'ring', z: ring.z, o: ring });
  for (const hz of f.route.hazards) items.push({ kind: hz.kind, z: hz.z, o: hz });
  items.sort((a, b) => b.z - a.z);
  const next = f.route.rings.find(r => !r.taken && !r.missed);
  for (const it of items) {
    const dz = it.z - f.z;
    if (dz < -120 || dz > 5600) continue;
    if (it.kind === 'ring') drawRing(ctx, f, it.o, dz, it.o === next, t);
    else if (it.kind === 'tower') drawTower(ctx, f, it.o, dz, t);
    else if (it.kind === 'balloon') drawBalloon(ctx, f, it.o, dz, t);
    else drawBirds(ctx, f, it.o, dz, t);
  }
}

function drawRing(ctx, f, ring, dz, isNext, t) {
  const p = project(ring.x, ring.y, dz + 130, f);
  const r = Math.max(3, ring.r * 560 * p.scale);
  const pulse = isNext ? 1 + Math.sin(t * 5) * 0.045 : 1;
  ctx.save();
  ctx.globalAlpha = ring.missed ? 0.28 : clamp(1.25 - dz / 5200, 0.25, 1);
  ctx.shadowColor = isNext ? '#ffd94d' : '#7ee8fa'; ctx.shadowBlur = isNext ? 26 : 10;
  ctx.lineWidth = Math.max(2, r * 0.10);
  ctx.strokeStyle = ring.missed ? '#8a97a5' : isNext ? '#ffd94d' : '#57d7f2';
  ctx.beginPath(); ctx.arc(p.sx, p.sy, r * pulse, 0, 6.29); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, r * 0.035); ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(p.sx, p.sy, r * pulse * 0.90, 0, 6.29); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 + t * (isNext ? 0.9 : 0.25);
    ctx.fillStyle = isNext ? '#fff3b0' : '#c8f4ff';
    ctx.beginPath(); ctx.arc(p.sx + Math.cos(a) * r * pulse, p.sy + Math.sin(a) * r * pulse, Math.max(1.4, r * 0.045), 0, 6.29); ctx.fill();
  }
  if (isNext && dz > 240) { // guide chevrons point the way in
    ctx.fillStyle = 'rgba(255,217,77,0.9)';
    const bob = Math.sin(t * 6) * 4;
    ctx.beginPath(); ctx.moveTo(p.sx, p.sy - r - 26 + bob); ctx.lineTo(p.sx - 13, p.sy - r - 44 + bob);
    ctx.lineTo(p.sx + 13, p.sy - r - 44 + bob); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawTower(ctx, f, hz, dz, t) {
  const base = project(hz.x, 0, dz + 130, f), top = project(hz.x, hz.h, dz + 130, f);
  const w = Math.max(2, 22 * base.scale);
  ctx.fillStyle = '#5e6b7a'; ctx.fillRect(base.sx - w / 2, top.sy, w, base.sy - top.sy);
  ctx.fillStyle = '#48545f'; ctx.fillRect(base.sx - w / 2, top.sy, w * 0.36, base.sy - top.sy);
  ctx.fillStyle = '#ffd94d';
  for (let i = 1; i < 6; i++) ctx.fillRect(base.sx - w * 0.3, lerp(top.sy, base.sy, i / 6), w * 0.6, Math.max(1, w * 0.09));
  ctx.strokeStyle = '#39424e'; ctx.lineWidth = Math.max(1, 3 * base.scale);
  ctx.beginPath(); ctx.moveTo(base.sx, top.sy); ctx.lineTo(base.sx, top.sy - 30 * base.scale); ctx.stroke();
  if (Math.sin(t * 4 + hz.phase) > 0) {
    ctx.fillStyle = '#ff4d4d'; ctx.shadowColor = '#ff4d4d'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(base.sx, top.sy - 32 * base.scale, Math.max(1.6, 4.5 * base.scale), 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawBalloon(ctx, f, hz, dz, t) {
  const bobY = hz.y + Math.sin(t * 1.3 + hz.phase) * 0.02;
  const p = project(hz.x, bobY, dz + 130, f);
  const r = Math.max(3, 62 * p.scale);
  const stripes = ['#e84d6e', '#ffd94d', '#3fa7d6', '#7bc96f'];
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = stripes[i];
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * (1 - i * 0.24), r * 1.12, 0, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60,40,20,0.8)'; ctx.lineWidth = Math.max(1, r * 0.03);
  ctx.beginPath(); ctx.moveTo(p.sx - r * 0.4, p.sy + r * 0.95); ctx.lineTo(p.sx - r * 0.22, p.sy + r * 1.45);
  ctx.moveTo(p.sx + r * 0.4, p.sy + r * 0.95); ctx.lineTo(p.sx + r * 0.22, p.sy + r * 1.45); ctx.stroke();
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(p.sx - r * 0.26, p.sy + r * 1.45, r * 0.52, r * 0.4);
}

function drawBirds(ctx, f, hz, dz, t) {
  ctx.strokeStyle = f.routeIndex === 2 ? '#cfe6f7' : '#24384a';
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const p = project(hz.x + (i % 3 - 1) * 0.09, hz.y + Math.floor(i / 3) * 0.05, dz + 130 + i * 26, f);
    const s = Math.max(2, 20 * p.scale), flap = Math.sin(t * 9 + hz.phase + i) * s * 0.5;
    ctx.beginPath();
    ctx.moveTo(p.sx - s, p.sy - flap); ctx.quadraticCurveTo(p.sx - s * 0.4, p.sy + s * 0.25, p.sx, p.sy);
    ctx.quadraticCurveTo(p.sx + s * 0.4, p.sy + s * 0.25, p.sx + s, p.sy - flap);
    ctx.stroke();
  }
}

function drawTrail(ctx, f) {
  if (f.trail.length < 2) return;
  for (const side of [-0.085, 0.085]) {
    ctx.beginPath();
    let started = false;
    for (const pt of f.trail) {
      const dz = f.z - pt.z;
      const p = project(pt.x + side, pt.y - 0.015, 130 - dz * 0.55, f);
      const sx = clamp(p.sx, -60, W + 60), sy = clamp(p.sy, 0, H + 40);
      started ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); started = true;
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  }
}

export function drawPlane(ctx, f, t) {
  const px = W / 2 + f.x * 120, py = 588 - (f.y - 0.45) * 300 + Math.sin(t * 2.1) * 3;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(f.bank);
  ctx.scale(1, 1 - Math.abs(f.pitch) * 0.22);
  // soft shadow blob far below
  ctx.fillStyle = 'rgba(10,30,20,0.20)';
  ctx.beginPath(); ctx.ellipse(-f.x * 60, 168, 92, 15, 0, 0, 6.29); ctx.fill();
  // tail
  ctx.fillStyle = '#d63d4e';
  ctx.beginPath(); ctx.moveTo(-14, 26); ctx.lineTo(-72, 58); ctx.lineTo(-58, 66); ctx.lineTo(-8, 44); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, 26); ctx.lineTo(72, 58); ctx.lineTo(58, 66); ctx.lineTo(8, 44); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(0, -34); ctx.lineTo(13, 30); ctx.lineTo(-13, 30); ctx.closePath();
  ctx.fillStyle = '#e84d5e'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillText('★', 0, 8);
  // wings with red tips and roundels
  const wing = ctx.createLinearGradient(-196, 0, 196, 0);
  wing.addColorStop(0, '#d63d4e'); wing.addColorStop(0.14, '#f4f7fa'); wing.addColorStop(0.5, '#dfe9f2');
  wing.addColorStop(0.86, '#f4f7fa'); wing.addColorStop(1, '#d63d4e');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-196, 34); ctx.quadraticCurveTo(-120, 2, -26, -4); ctx.lineTo(26, -4);
  ctx.quadraticCurveTo(120, 2, 196, 34); ctx.quadraticCurveTo(120, 44, 26, 34);
  ctx.lineTo(-26, 34); ctx.quadraticCurveTo(-120, 44, -196, 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,70,100,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (const sx of [-138, 138]) {
    ctx.fillStyle = '#2e6fb8'; ctx.beginPath(); ctx.arc(sx, 24, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, 24, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d63d4e'; ctx.beginPath(); ctx.arc(sx, 24, 4, 0, 6.29); ctx.fill();
  }
  // fuselage, seen from chase view: nose ahead, canopy glass, stripe
  const body = ctx.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#b9c9d8'); body.addColorStop(0.5, '#ffffff'); body.addColorStop(1, '#a9bccd');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -86); ctx.quadraticCurveTo(27, -52, 29, 6); ctx.quadraticCurveTo(27, 48, 12, 62);
  ctx.lineTo(-12, 62); ctx.quadraticCurveTo(-27, 48, -29, 6); ctx.quadraticCurveTo(-27, -52, 0, -86);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d63d4e'; ctx.fillRect(-29, 18, 58, 9);
  const glass = ctx.createLinearGradient(0, -52, 0, 8);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(0.55, '#3d8fc9'); glass.addColorStop(1, '#1d4e79');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -20, 17, 34, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6, -36, 5, 15, -0.35, 0, 6.29); ctx.fill();
  // spinning prop disc at the nose
  ctx.save(); ctx.translate(0, -88); ctx.scale(1, 0.30);
  ctx.fillStyle = 'rgba(30,40,55,0.16)'; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.29); ctx.fill();
  ctx.rotate(f.prop);
  ctx.fillStyle = 'rgba(30,40,55,0.55)';
  ctx.beginPath(); ctx.ellipse(0, -30, 6, 30, 0, 0, 6.29); ctx.ellipse(0, 30, 6, 30, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#39424e'; ctx.beginPath(); ctx.arc(0, -88, 7, 0, 6.29); ctx.fill();
  // nav lights
  const blink = Math.sin(t * 6) > 0.4;
  ctx.fillStyle = '#ff4d4d'; ctx.shadowColor = '#ff4d4d'; ctx.shadowBlur = blink ? 16 : 4;
  ctx.beginPath(); ctx.arc(-196, 34, 4.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#4dff88'; ctx.shadowColor = '#4dff88';
  ctx.beginPath(); ctx.arc(196, 34, 4.5, 0, 6.29); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawParticles(ctx, f) {
  for (const p of f.particles) {
    const s = project(p.x, p.y, 150, f);
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(s.sx, s.sy, 4.5, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
