import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import {
  base,
  reward,
  buy,
  unlocked,
  rainAt,
  tour,
  scoreRound,
} from "../client/src/game/series.mjs";
import { tokens, freeStep, openStreet } from "../client/src/game/district.mjs";
import { cars, grid, step, track, bot } from "../client/src/game/sim.mjs";
test("credits, unlocks and failed career objectives", () => {
  const g = base();
  assert(buy(g, 0));
  assert.equal(g.credits, 0);
  assert(!buy(g, 1));
  assert(!buy(g, 4));
  reward(g, 0, 1, 110000);
  assert.equal(g.stage, 1);
  reward(g, 1, 4, 114000);
  assert.equal(g.stage, 1);
  reward(g, 1, 3, 114000);
  assert(unlocked(3, g.stage));
  reward(g, 2, 1, 201000);
  assert.equal(g.stage, 2);
  for (let i = 2; i < 6; i++) reward(g, i, 1, 120000);
  assert.equal(g.stage, 6);
  assert(unlocked(4, g.stage));
});
test("free roam grid, all pickups, drift and reset", () => {
  const p = {
    ...grid([{ car: 0 }])[0],
    mods: base().parts,
    z: 0,
    slip: 0,
    collected: 0,
  };
  assert(!openStreet(240, 240));
  assert(!openStreet(900, 0));
  for (const [x, z] of tokens) {
    assert(openStreet(x, z));
    p.x = x;
    p.z = z;
    freeStep(p, {}, cars[0], 1 / 60, 0);
  }
  assert.equal(p.collected, 4095);
  freeStep(p, { reset: true }, cars[0], 1 / 60, 0);
  assert.equal(p.x, 0);
  assert.equal(p.z, 0);
  for (let i = 0; i < 120; i++) freeStep(p, { gas: true }, cars[0], 1 / 60, 0);
  freeStep(p, { steer: 1, drift: true }, cars[0], 1 / 60, 1);
  assert(p.a > 0 && p.drift && p.slip > 0);
});
test("wet career courses are navigable with a stock vehicle", () => {
  for (const e of tour) {
    const tr = track(e.map),
      [p] = grid([{ car: 0 }]);
    let frame = 0;
    for (; frame < 12000 && p.d < tr.length; frame++)
      step(p, bot(p, tr, 6), tr, 1 / 60, rainAt(e.weather, frame / 60));
    assert(p.d >= tr.length, e.name);
  }
});
test("cup breaks points ties on total elapsed time", () => {
  const cup = {
    round: 0,
    table: ["a", "b"].map((id) => ({ id, pts: 0, total: 0, finishes: 0 })),
  };
  scoreRound(cup, [
    { id: "a", time: 100 },
    { id: "b", time: 101 },
  ]);
  scoreRound(cup, [
    { id: "b", time: 92 },
    { id: "a", time: 102 },
  ]);
  assert.equal(cup.table[0].id, "b");
});
// Move competitors to the last metre inside the test process only. The normal
// server loop still handles finishes, payouts, subsequent rounds and persistence.
test(
  "six career events, saved account, locked vehicles and two-client cup",
  { timeout: 20000 },
  async (ctx) => {
    const child = spawn(
      process.execPath,
      [
        "-e",
        `
 const {rooms}=require('./server/rooms')
 require('./server/index')
 process.on('message',()=>{
 for(const r of rooms.values())if(r.gameStarted){
 r.elapsed=110
 r.racers.forEach((p,i)=>{if(!p.ai){p.d=r.track.length-.15-i*2;p.v=50}})
 }
 })
 `,
      ],
      {
        env: {
          ...process.env,
          MONGO_URI: "",
          STORAGE: "sqlite",
          NODE_ENV: "test",
          PORT: "3119",
          DB_PATH: ":memory:",
        },
        stdio: ["ignore", "pipe", "pipe", "ipc"],
      },
    );
    ctx.after(() => child.kill());
    await once(child.stdout, "data");
    const [a, b] = [1, 2].map(() => io("http://localhost:3119"));
    ctx.after(() => {
      a.close();
      b.close();
    });
    await Promise.all([once(a, "connect"), once(b, "connect")]);
    const user = { name: "Racer", password: "testing123" };
    a.emit("account", { ...user, register: true });
    await once(a, "signed-in");
    const opts = {
      car: 0,
      paint: 0,
      map: 3,
      mode: "career",
      username: "Driver",
    };
    a.emit("create-room", { ...opts, car: 4 });
    assert.match((await once(a, "room-error"))[0], /unlock/);
    a.emit("upgrade", 0);
    assert.equal((await once(a, "garage"))[0].parts[0], 1);
    for (const e of tour) {
      a.emit("create-room", opts);
      const [room] = await once(a, "room-updated");
      assert.equal(room.map, e.map);
      assert.equal(room.event, e.event);
      child.send("finish");
      const [results] = await once(a, "race-finished");
      assert(results[0].cleared);
      a.emit("leave-room");
    }
    a.emit("logout");
    await once(a, "signed-in");
    a.emit("account", user);
    await once(a, "signed-in");
    a.emit("stats", 3);
    assert.equal((await once(a, "garage"))[0].stage, 6);
    a.emit("create-room", { ...opts, mode: "cup", car: 4 });
    const [room] = await once(a, "room-updated");
    assert.deepEqual(room.players[0].mods, [0, 0, 0, 0]);
    b.emit("join-room", { ...opts, roomCode: room.roomCode });
    await Promise.all([once(a, "room-updated"), once(b, "room-updated")]);
    for (let i = 0; i < 3; i++) {
      a.emit("start-race");
      const [race] = await once(a, "room-updated");
      assert.equal(race.map, (3 + i) % 4);
      child.send("finish");
      const [done] = await once(a, "room-updated");
      assert.equal(done.cup.round, i + 1);
      assert.equal(done.cup.table[0].pts, 15 * (i + 1));
    }
  },
);
import { replay } from "../client/src/game/ghost.mjs";
test("ghost replay stores only a faster finish and interpolates positions", () => {
  const storage = {
    getItem(k) {
      return this[k];
    },
    setItem(k, v) {
      this[k] = v;
    },
  };
  const g = replay("trial", storage);
  for (let i = 0; i < 5; i++) g.record({ d: i * 10, x: i, a: 0 }, i);
  assert(g.save({ d: 50, x: 5, a: 0, time: 5000 }));
  const loaded = replay("trial", storage);
  assert.equal(loaded.sample(2.5, {}).d, 25);
  assert.equal(loaded.delta(3, 25), 0.5);
  assert.equal(loaded.sample(6, {}), null);
  for (let i = 0; i < 5; i++) loaded.record({ d: i * 8, x: i, a: 0 }, i);
  assert.equal(loaded.save({ time: 6000 }), false);
  assert.equal(replay("trial", storage).best, 5000);
});
