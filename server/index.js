const { freeStep } = require("../client/src/game/district.mjs");
const {
  tour,
  base,
  buy,
  reward,
  unlocked,
  scoreRound,
  rainAt,
} = require("../client/src/game/series.mjs");
const { patrols, pursue } = require("./chase");
const { Server } = require("socket.io"),
  express = require("express"),
  http = require("node:http");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
if (require("node:fs").existsSync(".env")) process.loadEnvFile(".env");
const storage = require("./storage");
let db;
const sessions = new Map(),
  writes = new Map();

const { rooms, createRoom, joinRoom, removePlayer } = require("./rooms");
const {
  grid,
  step,
  track,
  collide,
  bot,
  maps,
  cars,
  paints,
} = require("../client/src/game/sim.mjs");
function profile(s) {
  return s.data.account ? s.data.garage : (s.data.guest ??= base());
}
function save(s, g, run) {
  const name = s.data.account;
  if (name) {
    const snapshot = structuredClone(g),
      key = name.toLowerCase();
    const pending = Promise.resolve(writes.get(key))
      .then(() => db.save(name, snapshot, run))
      .catch(() => {
        console.error("Progress write failed");
        s.emit(
          "room-error",
          "Progress could not be saved. Check the database connection.",
        );
      })
      .finally(() => {
        if (writes.get(key) === pending) writes.delete(key);
      });
    writes.set(key, pending);
  }
  s.emit("garage", g);
}
const app = express(),
  server = http.createServer(app);
app.use(
  express.static(require("node:path").resolve(__dirname, "../client/dist")),
);
app.get("/health", (_, res) => res.send("OK"));
const io = new Server(server, {
  serveClient: false,
  maxHttpBufferSize: 8192,
  cors: {
    origin: (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(","),
  },
});
function view(r) {
  return {
    roomCode: r.roomCode,
    host: r.host,
    players: r.players,
    map: r.selectedMap,
    mode: r.mode,
    event: r.event,
    stage: r.stage,
    weather: r.weather,
    cup: r.cup,
    laps: r.laps,
    phase: r.phase,
    results: r.phase === "results" ? r.results : undefined,
  };
}
function send(r) {
  io.to(r.roomCode).emit("room-updated", view(r));
}
function finish(r) {
  r.phase = "results";
  r.gameStarted = false;
  r.gameFinished = true;
  const order = r.racers
    .filter((p) => !p.police)
    .slice()
    .sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || b.d - a.d);
  order.forEach((p, i) => {
    const socket = io.sockets.sockets.get(p.id);
    if (!p.time || !socket || p.ai) return;
    const g = profile(socket),
      old = g.stage;
    p.earned = reward(g, r.stage, i + 1, p.time);
    p.cleared = old !== g.stage;
    save(socket, g, {
      name: p.account,
      map: r.selectedMap,
      laps: r.laps,
      ms: p.time,
      won: +(i === 0),
    });
  });
  if (r.cup) scoreRound(r.cup, order);
  r.results = order;
  send(r);
  io.to(r.roomCode).emit("race-finished", order);
}
function start(r) {
  if (r.gameStarted || r.players.length < 1) return;
  if (r.cup?.round === 3) r.cup = null;
  if (r.mode === "cup") {
    if (!r.cup)
      r.cup = {
        round: 0,
        first: r.selectedMap,
        table: r.players.map(({ id, username }) => ({
          id,
          username,
          pts: 0,
          total: 0,
          finishes: 0,
        })),
      };
    r.selectedMap = (r.cup.first + r.cup.round) % maps.length;
  }
  const drivers = r.players.slice();
  if (r.event === "solo")
    for (let i = 0; i < 4; i++)
      drivers.push({
        id: "bot" + i,
        ai: true,
        username: ["Kai", "Noor", "Milo", "Zoe"][i],
        paint: i + 1,
        car: i % 3,
      });
  r.racers = grid(drivers);
  if (r.event === "chase") r.racers.push(...patrols(r.racers[0]));
  if (r.mode === "roam")
    Object.assign(r.racers[0], { x: 0, z: 0, slip: 0, collected: 0 });
  r.paused = false;
  r.gameStarted = true;
  r.phase = "race";
  r.gameFinished = false;
  r.inputs = new Map();
  r.track = track(r.selectedMap);
  r.elapsed = r.mode === "roam" ? 0 : -3;
  r.limit = 600 * r.laps;
  send(r);
}
const attempts = new Map();
setInterval(() => attempts.clear(), 60000).unref();
io.on("connection", (s) => {
  const room = () => rooms.get(s.data.code);
  const error = (m) => s.emit("room-error", m);
  s.on("account", async (data) => {
    if (room() || s.data.busy || s.data.account) return;
    const ip = s.handshake.address;
    if ((attempts.get(ip) || 0) >= 15) return error("Try again in one minute.");
    attempts.set(ip, (attempts.get(ip) || 0) + 1);
    const { name, password, register } = data || {};
    if (
      !/^[a-zA-Z0-9_]{3,16}$/.test(String(name || "")) ||
      typeof name !== "string" ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 100
    )
      return error(
        "Use 3–16 letters, digits or underscores and an 8–100 character password.",
      );
    s.data.busy = true;
    const key = name.toLowerCase();
    try {
      await writes.get(key);
      const user = await db.find(name);
      const salt = user?.salt || randomBytes(16).toString("hex");
      const hash = await require("node:util").promisify(scrypt)(
        password,
        salt,
        64,
      );
      if (!s.connected || room()) return;
      if (register) {
        if (!(await db.register(name, salt, hash)))
          return error("Driver name taken.");
      } else if (!user || !timingSafeEqual(hash, user.hash))
        return error("Incorrect name or password.");
      if (!s.connected) return;
      if (sessions.has(key)) return error("This driver is already signed in.");
      sessions.set(key, s.id);
      s.data.account = user?.name || name;
      s.data.garage = user?.garage || base();
      s.emit("signed-in", s.data.account);
    } catch {
      error("Sign-in failed. Check database connectivity.");
    } finally {
      s.data.busy = false;
    }
  });
  function release() {
    if (s.data.account) sessions.delete(s.data.account.toLowerCase());
    s.data.account = null;
    s.data.garage = null;
  }
  s.on("disconnect", release);
  s.on("logout", () => {
    if (!room()) {
      release();
      s.emit("signed-in", null);
    }
  });
  s.on("upgrade", (i) => {
    if (room()) return;
    const g = profile(s);
    if (!buy(g, i))
      return error("Upgrade unavailable or insufficient credits.");
    save(s, g);
  });
  s.on("pause", () => {
    const r = room();
    if (
      r?.gameStarted &&
      ["solo", "trial", "career", "chase", "roam"].includes(r.mode)
    )
      r.paused = !r.paused;
  });
  let request = 0;
  s.on("stats", async (id) => {
    if (!Number.isInteger(id) || !maps[id]) return;
    const name = s.data.account,
      token = ++request;
    s.emit("garage", profile(s));
    try {
      if (name) await writes.get(name.toLowerCase());
      const stats = await db.stats(name, id);
      if (request === token && name === s.data.account) s.emit("stats", stats);
    } catch {
      error("Stats unavailable. Try again.");
    }
  });
  s.on("latency", (ack) => {
    if (typeof ack === "function") ack();
  });
  function enter(data, join) {
    if (room() || s.data.busy || !data) return;
    const { mode, map, car, paint, laps } = data;
    const username =
      s.data.account ||
      String(data.username || "")
        .trim()
        .slice(0, 16);
    if (!username) return error("Enter a driver name.");
    if (
      !Number.isInteger(car) ||
      !cars[car] ||
      !Number.isInteger(paint) ||
      !paints[paint] ||
      !Number.isInteger(map) ||
      !maps[map]
    )
      return error("Invalid selection.");
    const g = profile(s);
    if (!unlocked(car, g.stage))
      return error("Finish the required career events to unlock this car.");
    let code = String(data.roomCode || "")
        .trim()
        .toUpperCase(),
      r;
    if (mode === "quick" && !join) {
      r = [...rooms.values()].find(
        (x) =>
          x.mode === "quick" && x.phase === "lobby" && x.players.length < 8,
      );
      if (r) {
        code = r.roomCode;
        join = true;
      }
    }
    if (join) {
      if (rooms.get(code)?.phase !== "lobby")
        return error("Check the room code or wait for a lobby.");
      const result = joinRoom(code, s.id, username);
      if (result.error) return error(result.error);
      r = result.room;
    } else {
      if (
        ![
          "chase",
          "solo",
          "trial",
          "private",
          "quick",
          "cup",
          "roam",
          "career",
        ].includes(mode)
      )
        return;
      r = createRoom(s.id, username);
      r.mode = mode;
      r.selectedMap = map;
      r.laps =
        ["solo", "private", "trial", "quick"].includes(mode) && laps === 3
          ? 3
          : 1;
      r.event = mode;
      r.weather = ["clear", "dynamic", "rain"].includes(data.weather)
        ? data.weather
        : "clear";
      if (mode === "career") {
        r.stage = Math.min(g.stage, tour.length - 1);
        const stage = tour[r.stage];
        r.selectedMap = stage.map;
        r.event = stage.event;
        r.weather = stage.weather;
      }
      r.phase = "lobby";
    }
    Object.assign(r.players.at(-1), {
      paint,
      car,
      account: s.data.account || null,
      mods: ["private", "cup", "quick", "trial"].includes(r.mode)
        ? [0, 0, 0, 0]
        : [...g.parts],
    });
    s.data.code = r.roomCode;
    s.join(r.roomCode);
    if (
      ["career", "roam", "chase", "solo", "trial"].includes(r.mode) ||
      (r.mode === "quick" && r.players.length >= 2)
    )
      start(r);
    else send(r);
  }
  s.on("create-room", (d) => enter(d, false));
  s.on("join-room", (d) => enter(d, true));
  s.on("start-race", () => {
    const r = room();
    if (r?.host === s.id) {
      if (r.players.length < 2 && ["cup", "private", "quick"].includes(r.mode))
        return error("Waiting for another driver.");
      start(r);
    }
  });
  s.on("select-map", (id) => {
    const r = room();
    if (
      r?.host === s.id &&
      r.mode !== "career" &&
      !r.cup &&
      !r.gameStarted &&
      Number.isInteger(id) &&
      maps[id]
    ) {
      r.selectedMap = id;
      send(r);
    }
  });
  s.on("player-input", (u) => {
    const r = room();
    if (!r?.gameStarted || !u) return;
    r.inputs.set(s.id, {
      gas: !!u.gas,
      brake: !!u.brake,
      steer: Math.sign(Number(u.steer)) || 0,
      boost: !!u.boost,
      drift: !!u.drift,
      reset: !!u.reset,
    });
  });
  function leave() {
    const code = s.data.code;
    if (!code) return;
    s.leave(code);
    s.data.code = null;
    const r = removePlayer(code, s.id);
    if (!r) return;
    if (r.racers) r.racers = r.racers.filter((p) => p.id !== s.id);
    if (!r.gameStarted && r.players.length < 2) {
      r.phase = "lobby";
      r.cup = null;
      r.gameFinished = false;
    }
    send(r);
  }
  s.on("disconnect", leave);
  s.on("leave-room", leave);
});
setInterval(() => {
  for (const r of rooms.values()) {
    if (!r.gameStarted) continue;
    const ps = r.racers,
      t = r.track;
    const wet = rainAt(r.weather, r.elapsed);
    for (let j = 0; j < 2 && !r.paused; j++) {
      r.elapsed += 1 / 60;
      if (r.elapsed < 0) continue;
      if (r.mode === "roam") {
        const p = ps[0];
        freeStep(p, r.inputs.get(p.id) || {}, cars[p.car], 1 / 60, wet);
        if (p.collected === 4095 && !p.paid) {
          const driver = io.sockets.sockets.get(p.id);
          if (driver) {
            const g = profile(driver);
            g.credits += 250;
            save(driver, g);
            p.paid = true;
          }
        }
        continue;
      }
      ps.forEach((p, i) => {
        if (p.police) return;
        step(p, p.ai ? bot(p, t, i) : r.inputs.get(p.id) || {}, t, 1 / 60, wet);
        if (!p.time && p.d >= t.length * r.laps) {
          p.time = Math.round(r.elapsed * 1000);
          p.v = 0;
          p.boost = false;
        }
      });
      if (r.event === "chase") {
        if (!ps[0].time) pursue(ps, t, 1 / 60, r.elapsed);
        if (ps[0].busted || ps[0].time) break;
      }
      collide(ps, t);
    }
    io.to(r.roomCode).volatile.emit("race-state", {
      players: ps,
      elapsed: r.elapsed,
      paused: r.paused,
      wet,
    });
    if (r.mode === "roam") continue;
    if (ps[0]?.busted || ps.every((p) => p.ai || p.time) || r.elapsed > r.limit)
      finish(r);
  }
}, 1000 / 30);
const desktop = process.env.VX_DESKTOP === "1";
storage
  .open()
  .then((store) => {
    db = store;
    server.listen(
      Number(process.env.PORT || 3000),
      desktop ? "127.0.0.1" : undefined,
      () => {
        const url = "http://127.0.0.1:" + server.address().port;
        console.log(
          "VelocityX ready at " +
            (process.env.RENDER_EXTERNAL_URL || url) +
            " | " +
            db.kind,
        );
        if (desktop && process.platform === "win32") {
          const opener = require("node:child_process").spawn(
            "explorer.exe",
            [url],
            { stdio: "ignore" },
          );
          opener.on("error", () =>
            console.log("Open " + url + " in your browser."),
          );
          opener.unref();
        }
      },
    );
  })
  .catch(() => {
    console.error(
      "Database unavailable. Check MONGO_URI, database permissions and Atlas network access. No fallback was used.",
    );
    process.exit(1);
  });
