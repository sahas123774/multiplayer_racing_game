import { step } from "./sim.mjs";
// Render only. Never feed predicted positions back into the server.
export function project(p, old, mine, controls, track, wet, age, ping, dt) {
  const q = { ...p };
  if (p.time || (controls.reset && mine)) return q;
  // Bound extrapolation on stalled connections and immediately accept collisions.
  const ahead = Math.min(0.15, Math.max(0, age) + Math.min(0.09, ping / 2000));
  if (!p.hit) {
    if (mine) {
      let remaining = ahead;
      while (remaining > 0) {
        const h = Math.min(remaining, 1 / 60);
        step(q, controls, track, h, wet);
        remaining -= h;
      }
    } else {
      q.d += Math.cos(p.a) * p.v * ahead;
      q.x = Math.max(-10, Math.min(10, p.x + Math.sin(p.a) * p.v * ahead));
    }
  }
  if (!old || p.hit || Math.abs(q.d - old.d) > 12 || Math.abs(q.x - old.x) > 4)
    return q;
  const blend = 1 - Math.exp(-dt * (mine ? 32 : 18));
  // Move through the frame first, then smooth the remaining network correction.
  const move = age < 0.15 ? Math.min(0.05, dt) * old.v : 0;
  const d = old.d + Math.cos(old.a) * move,
    x = old.x + Math.sin(old.a) * move;
  q.d = d + (q.d - d) * blend;
  q.x = x + (q.x - x) * blend;
  q.a = old.a + (q.a - old.a) * blend;
  return q;
}
