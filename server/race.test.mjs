import { test } from "node:test";
import assert from "node:assert/strict";
import {
  grid,
  step,
  bot,
  track,
  collide,
  maps,
} from "../client/src/game/sim.mjs";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { once } from "node:events";
for (let i = 0; i < maps.length; i++)
  test(maps[i].name + " is closed and drivable", () => {
    const t = track(i),
      p = grid([{ car: 0 }])[0];
    assert(t.length > 5000);
    assert(t.point(0).equals(t.point(t.length)));
    for (let j = 0; j < 60 * 180 && p.d < t.length; j++)
      step(p, bot(p, t, 1), t, 1 / 60);
    assert(p.d >= t.length);
  });
test("boost, drift, collision and reset", () => {
  const t = track(0),
    [a, b] = grid([{ car: 0 }, { car: 1 }]);
  a.v = 44;
  step(a, { gas: true, boost: true }, t, 1 / 60);
  assert(a.v > 44 && a.n < 90);
  step(a, { drift: true, steer: 1 }, t, 1 / 60);
  assert(a.drift);
  b.x = a.x;
  collide([a, b], t);
  assert(a.hit && b.hit);
  step(a, { reset: true }, t, 1 / 60);
  assert.equal(a.v, 0);
});
test(
  "register, host, join, enforce host selection, drive and transfer host",
  { timeout: 12500 },
  async (ctx) => {
    const server = spawn(process.execPath, ["server/index.js"], {
      env: {
        ...process.env,
        MONGO_URI: "",
        STORAGE: "sqlite",
        NODE_ENV: "test",
        PORT: "3108",
        DB_PATH: ":memory:",
      },
    });
    ctx.after(() => server.kill());
    await once(server.stdout, "data");
    const [a, b] = [1, 2].map(() => io("http://localhost:3108"));
    ctx.after(() => {
      a.close();
      b.close();
    });
    await Promise.all([once(a, "connect"), once(b, "connect")]);
    const opts = {
      username: "test",
      mode: "private",
      paint: 1,
      car: 0,
      map: 0,
    };
    a.emit("account", {
      register: true,
      name: "pilot",
      password: "example123",
    });
    assert.equal((await once(a, "signed-in"))[0], "pilot");
    a.emit("create-room", opts);
    const [{ roomCode }] = await once(a, "room-updated");
    b.emit("join-room", { ...opts, roomCode });
    assert.equal((await once(b, "room-updated"))[0].players.length, 2);
    b.emit("select-map", 2);
    a.emit("select-map", 3);
    assert.equal((await once(b, "room-updated"))[0].map, 3);
    a.emit("start-race");
    await once(b, "race-state");
    a.emit("player-input", { gas: true });
    let snapshot;
    do {
      [snapshot] = await once(b, "race-state");
    } while (snapshot.elapsed < 0.5);
    assert(snapshot.players[0].d > 0);
    assert.equal(snapshot.players[1].v, 0);
    a.close();
    assert.equal((await once(b, "room-updated"))[0].host, b.id);
  },
);

import { raceKey, commands } from "../client/src/game/controls.mjs";
import { gearFor } from "../client/src/game/audio.js";
test("laptop arrows, numpad and alternate shortcuts match WASD", () => {
  for (const [a, b] of [
    ["ArrowUp", "KeyW"],
    ["ArrowDown", "KeyS"],
    ["ArrowLeft", "KeyA"],
    ["ArrowRight", "KeyD"],
    ["KeyN", "ShiftRight"],
    ["KeyX", "Space"],
  ]) {
    assert.deepEqual(
      commands(new Set([raceKey({ code: a })])),
      commands(new Set([b])),
    );
  }
  assert.equal(raceKey({ key: "ArrowUp", code: "Numpad8" }), "ArrowUp");
  assert.equal(raceKey({ key: "ArrowLeft", altKey: true }), null);
  const multi = commands(new Set(["ArrowUp", "touch:KeyA", "KeyN"]));
  assert(multi.gas && multi.steer === -1 && multi.boost);
  assert.equal(commands(new Set()).gas, false);
});
test("gear display covers reverse and six forward gears", () => {
  assert.deepEqual([-1, 0, 14, 26, 39, 54, 70, 102].map(gearFor), [
    "R",
    1,
    2,
    3,
    4,
    5,
    6,
    6,
  ]);
});

import { patrols, pursue } from "./chase.js";
test("capture, cooldown and reset on rematch", () => {
  const tr = track(3),
    [p] = grid([{ car: 0 }]),
    ps = [p, ...patrols(p)];
  for (let i = 0; i < 720; i++) {
    pursue(ps, tr, 1 / 60, i / 60);
    collide(ps, tr);
  }
  assert.equal(p.busted, true);
  assert.equal(p.heat, 100);
  const [next] = grid([{ car: 0 }]),
    units = patrols(next);
  assert.equal(next.heat, 0);
  next.heat = 60;
  next.d = 400;
  pursue([next, ...units], tr, 1 / 60, 10);
  assert(next.heat < 60);
});
test("all three cars can escape both patrols on every circuit", () => {
  for (let car = 0; car < 3; car++)
    for (let j = 0; j < maps.length; j++) {
      const tr = track(j),
        [p] = grid([{ car }]),
        ps = [p, ...patrols(p)];
      for (let i = 0; i < 60 * 200 && p.d < tr.length && !p.busted; i++) {
        step(p, bot(p, tr, 7), tr, 1 / 60);
        pursue(ps, tr, 1 / 60, i / 60);
        collide(ps, tr);
      }
      assert(p.d >= tr.length && !p.busted, maps[j].name + " car " + car);
      assert.equal(p.level, 3);
    }
});
