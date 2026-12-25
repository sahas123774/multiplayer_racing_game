// Patrol cars pursue a moving target along the same road as the player.
// A lead allows the patrol to accelerate. Closing speed is capped to avoid warping.
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
function patrols(driver) {
  driver.heat = 0;
  driver.gap = 26;
  return [1, 2].map((unit, i) => ({
    ...driver,
    id: "patrol" + unit,
    username: "Unit 0" + unit,
    account: null,
    ai: true,
    police: true,
    unit,
    car: 1,
    paint: 3,
    d: -26 - i * 19,
    x: i ? -4 : 4,
  }));
}
function pursue(ps, tr, dt, elapsed) {
  const [driver, ...cars] = ps;
  const level =
    1 + Math.min(2, Math.floor((Math.max(0, driver.d) * 3) / tr.length));
  driver.level = level;
  for (const cop of cars) {
    const gap = driver.d - cop.d;
    const offset = cop.unit === 1 ? 4.8 : 9;
    const target = clamp(
      driver.v + (gap - offset) * 0.53,
      -9,
      51 +
        level * 3 +
        (cop.unit === 1 ? 2 : 0) +
        clamp((gap - 35) * 0.32, 0, 29),
    );
    cop.v += clamp(target - cop.v, -34 * dt, (12 + level) * dt);
    cop.d += cop.v * dt;
    const lane = clamp(
      driver.x + (cop.unit === 1 ? 0 : driver.x > 0 ? -3.8 : 3.8),
      -9,
      9,
    );
    const side = clamp((lane - cop.x) * 1.45, -6, 6);
    cop.x += side * dt;
    cop.a = Math.atan2(side, Math.max(12, cop.v));
  }
  driver.gap = Math.min(
    ...cars.map((c) => Math.hypot(driver.d - c.d, driver.x - c.x)),
  );
  const near = driver.gap < 11;
  if (elapsed > 2)
    driver.heat = clamp(
      driver.heat +
        dt *
          (near
            ? driver.v < 12
              ? 27
              : driver.v < 40
                ? 11
                : 4
            : driver.gap > 18
              ? -12
              : -3),
      0,
      100,
    );
  if (driver.heat >= 100) driver.busted = true;
}
module.exports = { patrols, pursue };
