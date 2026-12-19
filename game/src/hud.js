// Aurora Courier cockpit HUD: compass strip, speed and altitude tapes,
// artificial horizon, route progress, score, hull and time — plus the
// title, pause, route-clear and game-over panels.

import { W, H, ROUTES, clamp } from './world.js';

const INK = '#eaf6ff', DIM = 'rgba(190,220,245,0.75)', GOLD = '#ffd94d';

export function drawHud(ctx, f, t) {
  drawCompass(ctx, f);
  drawTape(ctx, 54, 'SPEED', Math.round(f.speed * 1.94), 'kt', f.speed / 260);
  drawTape(ctx, W - 54, 'ALTITUDE', f.altitude, 'ft', f.y);
  drawHorizonBall(ctx, f);
  drawTopBar(ctx, f);
  drawRouteProgress(ctx, f);
  if (f.messageT > 0 && f.state === 'fly') {
    ctx.globalAlpha = clamp(f.messageT, 0, 1);
    ctx.font = 'bold 30px Trebuchet MS'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,18,36,0.55)';
    const w = ctx.measureText(f.message).width + 44;
    roundRect(ctx, W/2 - w/2, 118, w, 48, 24); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillText(f.message, W/2, 151);
    ctx.globalAlpha = 1;
  }
  if (f.state !== 'fly') drawPanel(ctx, f, t);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawCompass(ctx, f) {
  const cx = W / 2, y = 44, w = 430;
  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, cx - w/2, y - 24, w, 46, 12); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(cx - w/2 + 6, y - 24, w - 12, 46); ctx.clip();
  ctx.font = 'bold 17px Trebuchet MS'; ctx.textAlign = 'center';
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let d = -90; d <= 90; d += 15) {
    const heading = ((Math.round(f.heading / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (heading - f.heading + (heading - f.heading > 180 ? -360 : heading - f.heading < -180 ? 360 : 0)) * 2.2;
    ctx.fillStyle = names[heading] ? INK : DIM;
    ctx.fillText(names[heading] || String(heading).padStart(3, '0'), x, y + 2);
    ctx.fillRect(x - 1, y + 9, 2, names[heading] ? 9 : 5);
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(cx, y + 26); ctx.lineTo(cx - 8, y + 38); ctx.lineTo(cx + 8, y + 38); ctx.closePath(); ctx.fill();
  ctx.font = 'bold 15px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, cx - 52, y + 40, 104, 26, 9); ctx.fill(); ctx.fillStyle = GOLD;
  ctx.fillText(`HDG ${String(Math.round(f.heading)).padStart(3, '0')}°`, cx, y + 58);
}

function drawTape(ctx, x, label, value, unit, frac) {
  const y0 = 210, y1 = 560;
  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, x - 42, y0 - 58, 84, y1 - y0 + 116, 14); ctx.fill();
  ctx.font = 'bold 13px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = DIM;
  ctx.fillText(label, x, y0 - 34);
  ctx.font = 'bold 30px Trebuchet MS'; ctx.fillStyle = INK;
  ctx.fillText(String(value), x, y0 - 2);
  ctx.font = '13px Trebuchet MS'; ctx.fillStyle = DIM; ctx.fillText(unit, x, y0 + 18);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(ctx, x - 9, y0 + 34, 18, y1 - y0 - 60, 9); ctx.fill();
  const fh = (y1 - y0 - 60) * clamp(frac, 0, 1);
  const g = ctx.createLinearGradient(0, y1 - 26 - fh, 0, y1 - 26);
  g.addColorStop(0, GOLD); g.addColorStop(1, '#57d7f2');
  ctx.fillStyle = g; roundRect(ctx, x - 9, y1 - 26 - fh, 18, fh, 9); ctx.fill();
  for (let i = 0; i <= 5; i++) {
    const y = y0 + 34 + (y1 - y0 - 60) * i / 5;
    ctx.fillStyle = DIM; ctx.fillRect(x - 24, y, 9, 2); ctx.fillRect(x + 15, y, 9, 2);
  }
}

function drawHorizonBall(ctx, f) {
  const cx = 118, cy = 688, r = 58;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(f.bank * 0.9); ctx.translate(0, f.pitch * 46);
  ctx.fillStyle = '#3d8fc9'; ctx.fillRect(-r - 8, -r - 46, 2*r + 16, r + 46);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-r - 8, 0, 2*r + 16, r + 46);
  ctx.fillStyle = '#fff'; ctx.fillRect(-r - 8, -1.5, 2*r + 16, 3);
  for (const dy of [-28, -14, 14, 28]) ctx.fillRect(-16, dy, 32, 2);
  ctx.restore();
  ctx.strokeStyle = 'rgba(234,246,255,0.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 34, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 34, cy); ctx.stroke();
  ctx.font = 'bold 12px Trebuchet MS'; ctx.textAlign = 'center'; ctx.fillStyle = DIM;
  ctx.fillText('ATTITUDE', cx, cy + r + 18);
}

function drawTopBar(ctx, f) {
  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, 24, 20, 330, 92, 14); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Trebuchet MS'; ctx.fillStyle = GOLD;
  ctx.fillText(f.route.def.name.toUpperCase(), 42, 46);
  ctx.font = 'bold 34px Trebuchet MS'; ctx.fillStyle = INK;
  ctx.fillText(String(f.score + f.totalScore).padStart(6, '0'), 42, 84);
  ctx.font = 'bold 15px Trebuchet MS'; ctx.fillStyle = DIM;
  ctx.fillText(`RINGS ${f.ringsHit}/${f.route.rings.length}`, 196, 84);
  if (f.combo > 1) { ctx.fillStyle = GOLD; ctx.fillText(`COMBO ×${f.combo}`, 196, 60); }

  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, W - 354, 20, 330, 92, 14); ctx.fill();
  const low = f.timeLeft < 12 && f.state === 'fly';
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px Trebuchet MS'; ctx.fillStyle = DIM; ctx.fillText('DAYLIGHT LEFT', W - 42, 46);
  ctx.font = 'bold 34px Trebuchet MS'; ctx.fillStyle = low ? '#ff7a5c' : INK;
  ctx.fillText(`${Math.max(0, Math.ceil(f.timeLeft))}s`, W - 42, 84);
  ctx.textAlign = 'left'; ctx.font = 'bold 14px Trebuchet MS'; ctx.fillStyle = DIM;
  ctx.fillText('HULL', W - 336, 84);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; roundRect(ctx, W - 336, 56, 128, 12, 6); ctx.fill();
  ctx.fillStyle = f.hull > 45 ? '#4dff88' : f.hull > 22 ? GOLD : '#ff4d4d';
  roundRect(ctx, W - 336, 56, 128 * clamp(f.hull / 100, 0, 1), 12, 6); ctx.fill();
}

function drawRouteProgress(ctx, f) {
  const x0 = 330, x1 = W - 330, y = H - 34;
  ctx.fillStyle = 'rgba(6,18,36,0.52)'; roundRect(ctx, x0 - 18, y - 24, x1 - x0 + 36, 44, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(234,246,255,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([2, 7]);
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
  for (const ring of f.route.rings) {
    const x = x0 + (x1 - x0) * ring.z / f.route.length;
    ctx.strokeStyle = ring.taken ? GOLD : ring.missed ? '#8a97a5' : '#57d7f2'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.29); ctx.stroke();
  }
  const px = x0 + (x1 - x0) * clamp(f.z / f.route.length, 0, 1);
  ctx.fillStyle = '#fff'; ctx.font = '16px Trebuchet MS'; ctx.textAlign = 'center';
  ctx.fillText('✈', px, y + 6);
  ctx.font = 'bold 11px Trebuchet MS'; ctx.fillStyle = DIM;
  ctx.fillText('RUNWAY', x0, y - 12); ctx.fillText('DESTINATION', x1, y - 12);
}

function drawPanel(ctx, f, t) {
  ctx.fillStyle = 'rgba(5,12,28,0.42)'; ctx.fillRect(0, 0, W, H);
  const w = 640, h = f.state === 'title' ? 430 : 360, x = W/2 - w/2, y = H/2 - h/2 - 16;
  ctx.fillStyle = 'rgba(8,22,44,0.88)'; roundRect(ctx, x, y, w, h, 24); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.65)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 24); ctx.stroke();
  ctx.textAlign = 'center';
  if (f.state === 'title') {
    ctx.font = 'bold 64px Trebuchet MS'; ctx.fillStyle = INK;
    ctx.fillText('AURORA COURIER', W/2, y + 92);
    ctx.font = 'italic 21px Trebuchet MS'; ctx.fillStyle = GOLD;
    ctx.fillText('Thread the rings. Beat the daylight. Land the mail.', W/2, y + 130);
    ctx.font = '18px Trebuchet MS'; ctx.fillStyle = INK;
    const lines = [
      'Fly 3 routes — Dawn Valley, Neon Coast, Aurora Peaks.',
      'Golden ring is next: dead-centre hits pay bonus, combos multiply.',
      'Dodge towers, balloons and bird flocks — hull is precious.',
      '',
      '← → ↑ ↓ or WASD steer · Shift boost · Space brake',
      'Mouse / touch drag banks the plane · P pause · M mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, W/2, y + 182 + i * 31));
    blinkPrompt(ctx, 'PRESS ENTER OR CLICK TO TAKE OFF', y + h - 42, t);
  } else if (f.state === 'pause') {
    panelTitle(ctx, 'PAUSED', y);
    ctx.font = '19px Trebuchet MS'; ctx.fillStyle = INK;
    ctx.fillText('The courier circles, waiting for you.', W/2, y + 160);
    blinkPrompt(ctx, 'PRESS P TO RESUME', y + h - 52, t);
  } else if (f.state === 'routeClear') {
    panelTitle(ctx, 'ROUTE DELIVERED!', y);
    stats(ctx, f, y);
    blinkPrompt(ctx, `PRESS ENTER — ${ROUTES[f.routeIndex + 1].name.toUpperCase()}`, y + h - 52, t);
  } else if (f.state === 'champion') {
    panelTitle(ctx, '★ AURORA COURIER ★', y);
    ctx.font = '19px Trebuchet MS'; ctx.fillStyle = GOLD;
    ctx.fillText('All three routes delivered under the northern lights.', W/2, y + 128);
    stats(ctx, f, y + 26);
    blinkPrompt(ctx, 'PRESS ENTER TO FLY AGAIN', y + h - 52, t);
  } else {
    panelTitle(ctx, 'ROUTE FAILED', y);
    ctx.font = '19px Trebuchet MS'; ctx.fillStyle = INK;
    ctx.fillText(f.message || 'The mail did not get through this time.', W/2, y + 128);
    stats(ctx, f, y + 26);
    blinkPrompt(ctx, 'PRESS ENTER TO RETRY THE ROUTE', y + h - 52, t);
  }
}

function panelTitle(ctx, text, y) {
  ctx.font = 'bold 52px Trebuchet MS'; ctx.fillStyle = INK; ctx.fillText(text, W/2, y + 86);
}

function stats(ctx, f, y) {
  ctx.font = 'bold 21px Trebuchet MS'; ctx.fillStyle = INK;
  const rows = [
    `Rings threaded   ${f.ringsHit} / ${f.route.rings.length}`,
    `Best combo       ×${Math.max(1, f.bestCombo)}`,
    `Hull remaining   ${Math.max(0, Math.round(f.hull))}%`,
    `Score            ${f.totalScore || f.score}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, W/2, y + 178 + i * 36));
}

function blinkPrompt(ctx, text, y, t) {
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 4);
  ctx.font = 'bold 21px Trebuchet MS'; ctx.fillStyle = GOLD;
  ctx.fillText(text, W/2, y);
  ctx.globalAlpha = 1;
}
