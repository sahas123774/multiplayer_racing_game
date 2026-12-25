const { base } = require("../client/src/game/series.mjs");
async function mongo(uri, database = "velocityx") {
  const { MongoClient } = require("mongodb");
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 9000,
    maxPoolSize: 10,
  });
  const drivers = client.db(database).collection("vx_drivers");
  try {
    await client.connect();
    for (let map = 0; map < 4; map++)
      await drivers.createIndex({ ["best." + map]: 1 }, { sparse: true });
  } catch (e) {
    await client.close();
    throw e;
  }
  return {
    kind: "MongoDB",
    close: () => client.close(),
    async find(name) {
      const user = await drivers.findOne({ _id: name.toLowerCase() });
      if (user) user.hash = Buffer.from(user.hash, "hex");
      return user;
    },
    async register(name, salt, hash) {
      try {
        await drivers.insertOne({
          _id: name.toLowerCase(),
          name,
          salt,
          hash: hash.toString("hex"),
          garage: base(),
          history: [],
          xp: 0,
        });
        return true;
      } catch (e) {
        if (e.code === 11000) return false;
        throw e;
      }
    },
    async save(name, garage, run) {
      const update = { $set: { garage } };
      if (run) {
        update.$inc = { xp: run.won ? 100 : 40 };
        update.$push = { history: { $each: [run], $position: 0, $slice: 5 } };
        if (run.laps === 1) update.$min = { ["best." + run.map]: run.ms };
      }
      const result = await drivers.updateOne(
        { _id: name.toLowerCase() },
        update,
      );
      if (!result.matchedCount) throw Error("Missing driver");
    },
    async stats(name, map) {
      const field = "best." + map;
      const [rows, user] = await Promise.all([
        drivers
          .find(
            { [field]: { $exists: true } },
            { projection: { name: 1, [field]: 1 } },
          )
          .sort({ [field]: 1 })
          .limit(10)
          .toArray(),
        name
          ? drivers.findOne(
              { _id: name.toLowerCase() },
              { projection: { history: 1, xp: 1 } },
            )
          : null,
      ]);
      return {
        xp: user?.xp || 0,
        history: user?.history || [],
        top: rows.map((p) => ({ name: p.name, ms: p.best[map] })),
      };
    },
  };
}
function sqlite() {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(process.env.DB_PATH || "velocityx.sqlite");
  db.exec(
    "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY COLLATE NOCASE,salt TEXT,hash BLOB,xp INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS runs(name TEXT,map INTEGER,laps INTEGER,ms INTEGER,won INTEGER); CREATE TABLE IF NOT EXISTS garage(name TEXT PRIMARY KEY COLLATE NOCASE, data TEXT NOT NULL)",
  );
  return {
    kind: "SQLite",
    close: () => db.close(),
    find(name) {
      const user = db.prepare("SELECT * FROM users WHERE name=?").get(name);
      if (user)
        user.garage =
          JSON.parse(
            db.prepare("SELECT data FROM garage WHERE name=?").get(name)
              ?.data || "null",
          ) || base();
      return user;
    },
    register(name, salt, hash) {
      return db
        .prepare("INSERT OR IGNORE INTO users(name,salt,hash) VALUES(?,?,?)")
        .run(name, salt, hash).changes;
    },
    save(name, garage, run) {
      db.prepare("INSERT OR REPLACE INTO garage VALUES (?,?)").run(
        name,
        JSON.stringify(garage),
      );
      if (run) {
        db.prepare("INSERT INTO runs VALUES(?,?,?,?,?)").run(
          name,
          run.map,
          run.laps,
          run.ms,
          run.won,
        );
        db.prepare("UPDATE users SET xp=xp+? WHERE name=?").run(
          run.won ? 100 : 40,
          name,
        );
      }
    },
    stats(name, map) {
      return {
        top: db
          .prepare(
            "SELECT name,min(ms) ms FROM runs WHERE map=? AND laps=1 GROUP BY name ORDER BY ms LIMIT 10",
          )
          .all(map),
        xp: name
          ? db.prepare("SELECT xp FROM users WHERE name=?").get(name).xp
          : 0,
        history: name
          ? db
              .prepare(
                "SELECT * FROM runs WHERE name=? ORDER BY rowid DESC LIMIT 5",
              )
              .all(name)
          : [],
      };
    },
  };
}
exports.mongo = mongo;
exports.open = async () => {
  if (process.env.MONGO_URI)
    return mongo(process.env.MONGO_URI, process.env.MONGO_DB || "velocityx");
  if (
    process.env.NODE_ENV === "production" ||
    (require("node:fs").existsSync(".env") && process.env.STORAGE !== "sqlite")
  )
    throw Error("Missing MONGO_URI");
  return sqlite();
};
