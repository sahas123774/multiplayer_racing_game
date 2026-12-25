import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { io } from "socket.io-client";
import storage from "./storage.js";
const uri = process.env.VX_TEST_MONGO;
test(
  "MongoDB registration, restart, purchases, history, best time and case-insensitive login",
  { skip: !uri, timeout: 25000 },
  async (ctx) => {
    const database = "vx_test_" + randomUUID().replaceAll("-", "");
    let server, socket;
    async function stop() {
      socket?.close();
      if (server?.exitCode === null && !server.killed) {
        server.kill();
        await once(server, "exit");
      }
    }
    ctx.after(async () => {
      await stop();
      const client = new MongoClient(uri);
      try {
        await client.db(database).dropDatabase();
      } finally {
        await client.close();
      }
    });
    async function boot(register) {
      server = spawn(process.execPath, ["server/index.js"], {
        env: {
          ...process.env,
          MONGO_URI: uri,
          MONGO_DB: database,
          PORT: "3123",
          VX_DESKTOP: "0",
        },
      });
      assert.match(String((await once(server.stdout, "data"))[0]), /MongoDB/);
      socket = io("http://127.0.0.1:3123", { transports: ["websocket"] });
      await once(socket, "connect");
      socket.emit("account", {
        name: register ? "Racer" : "racer",
        password: "testing-123",
        register,
      });
      assert.equal((await once(socket, "signed-in"))[0], "Racer");
    }
    await boot(true);
    socket.emit("upgrade", 0);
    assert.equal((await once(socket, "garage"))[0].credits, 0);
    socket.emit("stats", 0);
    await once(socket, "stats");
    await stop();
    const db = await storage.mongo(uri, database);
    try {
      const g = (await db.find("racer")).garage;
      assert.equal(g.parts[0], 1);
      for (const ms of [82000, 95000, 93000, 95000, 97000, 98000])
        await db.save("Racer", g, {
          map: 0,
          laps: 1,
          ms,
          won: 1,
          name: "Racer",
        });
    } finally {
      await db.close();
    }
    await boot(false);
    socket.emit("stats", 0);
    const [stats] = await once(socket, "stats");
    assert.equal(stats.xp, 600);
    assert.equal(stats.history.length, 5);
    assert.equal(stats.top[0].ms, 82000);
  },
);
