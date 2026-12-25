import { CatmullRomCurve3, Vector3 } from "three";
export const maps = [
  {
    name: "Sierra Pass",
    region: "Alpine • Golden hour",
    points: [
      [0, 0, 0],
      [0, 5, -380],
      [160, 19, -690],
      [525, 35, -780],
      [775, 55, -1020],
      [1040, 61, -935],
      [945, 48, -660],
      [640, 36, -500],
      [730, 22, -290],
      [1140, 10, -180],
      [1220, 0, 125],
      [950, -5, 345],
      [675, 7, 290],
      [450, 18, 450],
      [100, 7, 385],
    ],
  },
  {
    name: "Ember Ridge",
    region: "Desert • High noon",
    points: [
      [0, 0, 0],
      [0, 0, -500],
      [-290, 15, -860],
      [-145, 30, -1030],
      [225, 33, -785],
      [490, 20, -830],
      [824, 5, -1170],
      [1090, 0, -1000],
      [1180, 5, -350],
      [950, 12, -210],
      [625, 19, -420],
      [415, 16, -320],
      [500, 5, 135],
      [180, 0, 450],
      [0, 0, 325],
    ],
  },
  {
    name: "Frostline",
    region: "Summit • Blue hour",
    points: [
      [0, 0, 0],
      [0, 20, -410],
      [410, 50, -610],
      [500, 56, -830],
      [120, 30, -1130],
      [230, 25, -1420],
      [890, 14, -1150],
      [1250, 0, -1290],
      [1470, 30, -960],
      [1050, 50, -720],
      [865, 45, -350],
      [1130, 25, 0],
      [960, 10, 220],
      [475, 2, 120],
      [115, 0, 385],
    ],
  },
  {
    name: "Neon Harbor",
    region: "Downtown • Midnight",
    points: [
      [0, 0, 0],
      [0, 0, -425],
      [150, 3, -692],
      [530, 7, -754],
      [692, 11, -1100],
      [944, 14, -1260],
      [1300, 9, -1130],
      [1410, 2, -720],
      [1120, 0, -480],
      [740, 0, -430],
      [637, 4, -185],
      [835, 10, -34],
      [1360, 14, 5],
      [1570, 9, 350],
      [1290, 0, 590],
      [845, 0, 496],
      [512, 2, 280],
      [190, 0, 373],
      [0, 0, 246],
    ],
  },
];
export const cars = [
  { name: "Vortex GT", max: 70, acc: 14, turn: 1.14 },
  { name: "Phantom RS", max: 78, acc: 12, turn: 0.97 },
  { name: "Apex R", max: 74, acc: 16, turn: 1.02 },
  { name: "Cyclone S", max: 80, acc: 15, turn: 1.1 },
  { name: "Zenith LM", max: 86, acc: 16, turn: 1.09 },
];
export const paints = [
  "#ff4621",
  "#17cbff",
  "#d7fa30",
  "#f5f6ff",
  "#ab69ff",
  "#ff297b",
];
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const cache = [];
export function track(id) {
  if (cache[id]) return cache[id];
  const curve = new CatmullRomCurve3(
    maps[id].points.map((p) => new Vector3(...p)),
    true,
  );
  curve.arcLengthDivisions = 4096;
  const length = Math.round(curve.getLength()),
    samples = curve.getSpacedPoints(length);
  const at = (d) => samples[((d % length) + length) % length];
  const frames = samples.slice(0, length).map((p, i) => {
    const t = at(i + 1)
        .clone()
        .sub(at(i - 1))
        .normalize(),
      r = new Vector3(-t.z, 0, t.x).normalize();
    return { p, t, r };
  });
  for (let i = 0; i < length; i++)
    frames[i].k = frames[(i + 1) % length].t.dot(frames[i].r);
  function frame(d) {
    return frames[((Math.floor(d) % length) + length) % length];
  }
  function point(d, x = 0, h = 0) {
    const { p, r } = frame(d);
    return p
      .clone()
      .lerp(frame(d + 1).p, d - Math.floor(d))
      .addScaledVector(r, x)
      .add(new Vector3(0, h, 0));
  }
  return (cache[id] = { length, point, frame });
}
export function grid(players) {
  return players.map((p, i) => ({
    ...p,
    d: -7 * Math.floor(i / 2),
    x: i % 2 ? 3 : -3,
    v: 0,
    a: 0,
    n: 90,
    boost: false,
    drift: false,
    hit: 0,
    time: 0,
  }));
}
export function bot(p, tr, i) {
  let k = 0;
  for (let j = 0; j < 130; j += 5)
    k = Math.max(k, Math.abs(tr.frame(p.d + j).k));
  let target = Math.min(52 + i * 2, Math.sqrt(30 / (k + 0.0001)));
  const desired = clamp(((i % 2 ? 3 : -3) - p.x) * 0.085, -0.38, 0.38);
  return {
    gas: p.v < target,
    brake: p.v > target + 3,
    steer: clamp(
      (desired - p.a) * 5 + (tr.frame(p.d + 6).k * p.v) / 0.7,
      -1,
      1,
    ),
    boost: k < 0.002 && p.v < 49,
  };
}
// Road-relative coordinates in metres. Heading error accumulates if the driver ignores a bend.
export function step(p, u, tr, dt, wet = 0) {
  const [engine, launch, grip, nitro] = p.mods || [0, 0, 0, 0];
  if (p.time) return;
  const c = cars[p.car],
    k = tr.frame(p.d).k;
  if (u.reset) {
    p.v = 0;
    p.a = 0;
    p.x = 0;
  }
  p.hit = Math.max(0, p.hit - dt);
  p.drift = !!u.drift && p.v > 15 && !!u.steer;
  p.boost = !!u.boost && p.n > 0.5 && p.v > 6 && !u.brake && !p.drift;
  p.n = clamp(
    p.n +
      dt *
        (p.boost ? -27 * (1 - 0.08 * nitro) : p.drift ? 21 : u.boost ? 0 : 3),
    0,
    100,
  );
  const max = c.max + engine * 2 + (p.boost ? 24 : 0);
  let accel =
    (u.gas ? c.acc + 0.9 * launch : 0) +
    (p.boost ? 20 : 0) -
    (u.brake ? (p.v > 0 ? 32 - 5 * wet : 7) : 0);
  if (Math.abs(p.x) > 8.6) accel -= p.v * 0.45;
  if (p.drift) accel -= 10;
  p.v = clamp(
    p.v + dt * (accel - p.v * 0.055 - (p.v > max ? 29 : 0)),
    -10,
    max + Math.max(0, p.v - max),
  );
  if (!u.gas && !u.brake)
    p.v = Math.sign(p.v) * Math.max(0, Math.abs(p.v) - dt * 3);
  const advance = (p.v * Math.cos(p.a)) / (1 - p.x * k);
  const yaw =
    (u.steer || 0) *
    c.turn *
    (1 + 0.04 * grip) *
    (1 - 0.06 * wet) *
    clamp(p.v / 12, -1, 1) *
    (p.drift ? 1.6 : 1) *
    Math.min(1, 43 / Math.abs(p.v || 1));
  p.a = clamp(
    p.a + dt * (yaw - advance * k - p.a * (p.drift ? 0.6 : 2.05 - 0.23 * wet)),
    -1.12,
    1.12,
  );
  p.d = Math.max(-60, p.d + advance * dt);
  p.x += Math.sin(p.a) * p.v * dt;
  if (Math.abs(p.x) > 10) {
    p.x = Math.sign(p.x) * 9.94;
    if (!p.hit) p.v *= 0.65;
    p.hit = 0.32;
    p.a = -Math.sign(p.x * p.v) * 0.08;
  }
}
export function collide(ps, tr) {
  for (let i = 0; i < ps.length; i++)
    for (let b of ps.slice(i + 1)) {
      const a = ps[i],
        delta = a.d - b.d,
        along = delta - Math.round(delta / tr.length) * tr.length;
      if (
        a.time ||
        b.time ||
        Math.abs(along) >= 4.4 ||
        Math.abs(a.x - b.x) >= 2.1
      )
        continue;
      const sign = a.x > b.x ? 1 : -1,
        dx = (2.12 - Math.abs(a.x - b.x)) / 2;
      a.x = clamp(a.x + sign * dx, -10, 10);
      b.x = clamp(b.x - sign * dx, -10, 10);
      if (!a.hit && !b.hit) {
        let avg = (a.v + b.v) * 0.46;
        a.v = avg;
        b.v = avg;
      }
      a.hit = b.hit = 0.22;
    }
}
