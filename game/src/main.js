// Aurora Courier — a ring-running flight game in three routes.
// Chase view over dawn valley, neon coast and aurora peaks: thread the
// golden rings, mind the towers and balloons, land before dark.
// ?shot=play|coast|aurora|title renders fixed showcase states for screenshots.

import { W, H, ROUTES, newFlight, stepFlight } from './world.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { makeInput } from './input.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
let flight = newFlight(0);
let lastState = flight.state, lastRings = 0, lastHull = 100;

function startRoute(index, keepTotal) {
  const total = keepTotal ? flight.totalScore : 0;
  flight = newFlight(index);
  flight.totalScore = total;
  flight.state = 'fly';
  lastState = 'fly'; lastRings = 0; lastHull = 100;
}

function onAction(action) {
  sfx.unlockAudio();
  if (action === 'mute') { sfx.toggleMute(); return; }
  if (action === 'pause') {
    if (flight.state === 'fly') flight.state = 'pause';
    else if (flight.state === 'pause') flight.state = 'fly';
    return;
  }
  if (action === 'confirm') {
    if (flight.state === 'title') startRoute(0, false);
    else if (flight.state === 'routeClear') startRoute(flight.routeIndex + 1, true);
    else if (flight.state === 'champion') startRoute(0, false);
    else if (flight.state === 'gameOver') startRoute(flight.routeIndex, flight.routeIndex > 0);
  }
}
const input = makeInput(canvas, onAction);

// Showcase states: real game states posed mid-flight for the screenshots.
function applyShot(name) {
  const poses = {
    play:   { route: 0, z: 2350, x: 0.18, y: 0.52, score: 850, rings: 3, combo: 3, time: 58 },
    coast:  { route: 1, z: 3650, x: -0.30, y: 0.38, score: 1625, rings: 5, combo: 4, time: 49 },
    aurora: { route: 2, z: 4100, x: 0.34, y: 0.62, score: 2475, rings: 7, combo: 5, time: 44 },
    title:  { route: 0, z: 1500, x: 0, y: 0.45, score: 0, rings: 0, combo: 0, time: 75 },
  };
  const pose = poses[name];
  if (!pose) return false;
  flight = newFlight(pose.route);
  flight.z = pose.z; flight.x = pose.x; flight.y = pose.y;
  flight.vx = pose.x > 0 ? -0.35 : 0.35; flight.bank = pose.x > 0 ? 0.30 : -0.30;
  flight.score = pose.score; flight.combo = pose.combo; flight.bestCombo = pose.combo;
  flight.timeLeft = pose.time; flight.speed = name === 'title' ? 150 : 205; flight.heading = 42 + pose.x * 38;
  flight.altitude = Math.round(320 + pose.y * 2600);
  flight.route.rings.forEach((ring, i) => { if (i < pose.rings) { ring.taken = true; flight.ringsHit++; } });
  flight.state = name === 'title' ? 'title' : 'fly';
  flight.message = name === 'title' ? '' : 'Dead centre! +200';
  flight.messageT = name === 'title' ? 0 : 2;
  for (let i = 0; i < 40; i++) flight.trail.push({ x: pose.x + Math.sin(i * 0.3) * 0.05, y: pose.y, z: pose.z - i * 26 });
  return true;
}
const shot = new URLSearchParams(location.search).get('shot');
const posed = shot ? applyShot(shot) : false;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!posed) {
    stepFlight(flight, input.poll(), dt);
    if (flight.state === 'title') { // gentle idle drift behind the title
      flight.z += dt * 190; flight.x = Math.sin(t * 0.35) * 0.22;
      flight.y = 0.45 + Math.sin(t * 0.5) * 0.07; flight.bank = -Math.cos(t * 0.35) * 0.16;
      if (flight.z > 5200) flight.z = 600;
    }
    if (flight.ringsHit > lastRings) { sfx.ringChime(flight.combo); lastRings = flight.ringsHit; }
    if (flight.hull < lastHull) { sfx.crashSound(); lastHull = flight.hull; }
    if (flight.state !== lastState) {
      if (flight.state === 'routeClear' || flight.state === 'champion') sfx.fanfare();
      if (flight.state === 'gameOver') sfx.failSound();
      lastState = flight.state;
    }
    sfx.engineSound(flight.speed, flight.state === 'fly');
  }
  drawScene(ctx, flight, posed ? 12.5 : t);
  drawHud(ctx, flight, posed ? 12.5 : t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local playtests; harmless in the shipped game.
window.__aurora = { get flight() { return flight; }, startRoute, ROUTES, W, H };
