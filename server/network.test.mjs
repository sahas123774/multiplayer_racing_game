import { test } from "node:test";
import assert from "node:assert/strict";
import { project } from "../client/src/game/network.mjs";
import { grid, track } from "../client/src/game/sim.mjs";
test("local steering before server response, bounded extrapolation, authoritative impacts", () => {
  const [p] = grid([{ car: 0 }]);
  p.v = 38;
  const run = (age, mine = true) =>
    project(
      p,
      null,
      mine,
      { steer: 1, gas: true },
      track(0),
      0,
      age,
      110,
      1 / 60,
    );
  assert(run(0.03).a > run(0.03, false).a);
  assert.equal(p.a, 0);
  assert.deepEqual(run(1), run(10));
  assert(run(0.05, false).d > 0);
  p.hit = 0.3;
  assert.deepEqual(run(0.03), p);
  p.hit = 0;
  p.time = 50000;
  assert.deepEqual(run(0.03), p);
});
