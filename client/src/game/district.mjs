// Free driving uses independent Cartesian coordinates. Building lots are shared with the renderer.
export const block = 160,
  edge = 816;
export const tokens = [
  [-4, -4],
  [1, -4],
  [4, -3],
  [3, 1],
  [5, 5],
  [0, 3],
  [-4, 4],
  [-3, 0],
  [0, -1],
  [2, -2],
  [-1, 5],
  [-5, -2],
].map(([x, z]) => [block * x, block * z]);
export function openStreet(x, z) {
  const dx = Math.abs(x - block * Math.round(x / block)),
    dz = Math.abs(z - block * Math.round(z / block));
  return (
    Math.abs(x) < edge &&
    Math.abs(z) < edge &&
    (dx <= 17 || dz <= 17 || Math.max(Math.abs(x), Math.abs(z)) <= 160)
  );
}
export function freeStep(p, u, c, dt, wet) {
  if (u.reset) {
    Object.assign(p, { x: 0, z: 0, a: 0, v: 0, slip: 0 });
    return;
  }
  const [engine, launch, grip, nitro] = p.mods;
  p.hit = Math.max(0, p.hit - dt);
  p.drift = !!u.drift && p.v > 8 && !!u.steer;
  p.boost = !!u.boost && p.n > 1 && p.v > 4 && !u.brake;
  p.n = Math.min(
    100,
    Math.max(
      0,
      p.n + dt * (p.boost ? -26 * (1 - nitro * 0.08) : p.drift ? 22 : 4),
    ),
  );
  const force =
    (u.gas ? c.acc + launch * 0.9 : 0) -
    (u.brake ? (p.v > 0 ? 32 : 8) : 0) +
    (p.boost ? 18 : 0) -
    Math.sign(p.v) * (p.drift ? 12 : 2);
  p.v = Math.min(
    c.max + 2 * engine + (p.boost ? 22 : 0),
    Math.max(-14, p.v + (force - p.v * 0.065) * dt),
  );
  if (Math.abs(p.v) < 0.08 && !u.gas && !u.brake) p.v = 0;
  const spin = (u.steer || 0) * Math.min(1, Math.abs(p.v) / 7) * Math.sign(p.v);
  p.a +=
    spin *
    dt *
    (1.58 - 0.009 * Math.abs(p.v)) *
    c.turn *
    (1 + grip * 0.04) *
    (p.drift ? 1.64 : 1);
  p.slip += ((p.drift ? 0.58 : wet * 0.08) * spin - p.slip) * dt * 5;
  const dx = Math.sin(p.a - p.slip) * p.v * dt,
    dz = -Math.cos(p.a - p.slip) * p.v * dt;
  if (openStreet(p.x + dx, p.z + dz)) {
    p.x += dx;
    p.z += dz;
    p.d += Math.abs(p.v) * dt;
  } else {
    p.v = -p.v * 0.23;
    p.hit = 0.25;
  }
  tokens.forEach(([x, z], i) => {
    if (Math.hypot(x - p.x, z - p.z) < 10) p.collected |= 1 << i;
  });
}
