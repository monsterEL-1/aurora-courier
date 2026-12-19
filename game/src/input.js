// Aurora Courier input: keyboard (arrows/WASD, Shift boost, Space brake),
// mouse steering and touch drag, unified into one steer vector per frame.

import { clamp } from './world.js';

export function makeInput(canvas, onAction) {
  const keys = new Set();
  const input = { x: 0, y: 0, boost: false, brake: false };
  let pointer = null;

  addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.toLowerCase());
    if (e.key === 'Enter') onAction('confirm');
    if (e.key.toLowerCase() === 'p') onAction('pause');
    if (e.key.toLowerCase() === 'm') onAction('mute');
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

  const setPointer = e => {
    const r = canvas.getBoundingClientRect();
    pointer = {
      x: clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
      y: clamp(1 - ((e.clientY - r.top) / r.height) * 2, -1, 1),
    };
  };
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) setPointer(e); });
  canvas.addEventListener('pointerdown', e => { setPointer(e); onAction('confirm'); });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') pointer = null; });
  canvas.addEventListener('pointerleave', () => { pointer = null; });

  input.poll = () => {
    let x = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
    let y = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
    if (pointer && x === 0 && y === 0) { x = pointer.x * 1.15; y = pointer.y * 0.95; }
    input.x = clamp(x, -1, 1); input.y = clamp(y, -1, 1);
    input.boost = keys.has('shift');
    input.brake = keys.has(' ');
    return input;
  };
  return input;
}
