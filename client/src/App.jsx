import { project } from "./game/network.mjs";
import { replay } from "./game/ghost.mjs";
import { Workshop, Series, DistrictMap } from "./Series";
import { tour, base, unlocked } from "./game/series.mjs";
import { roam } from "./game/roam";
import {
  Compass,
  Medal,
  Crown,
  Pause,
  Play,
  CloudRain,
  Sun,
  CloudSun,
  Maximize,
  Minimize,
  Settings2,
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Flag,
  Users,
  Timer,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
  Camera,
  Globe,
  Gamepad2,
  LogOut,
  Flame,
  Siren,
} from "lucide-react";
import { socket as s } from "./services/socket";
import { maps, cars, paints, track, grid } from "./game/sim.mjs";
import { world } from "./game/world";
const clock = (ms) =>
  ms
    ? Math.floor(ms / 60000) +
      ":" +
      ((ms % 60000) / 1000).toFixed(2).padStart(5, "0")
    : "—";
const modes = [
  ["career", "Career", Medal],
  ["roam", "Free roam", Compass],
  ["solo", "Solo race", Flag],
  ["trial", "Time trial", Timer],
  ["quick", "Quick match", Globe],
  ["private", "Private room", Users],
  ["chase", "Police chase", Siren],
  ["cup", "Tournament", Crown],
];
function Circuit({ id, ps = [] }) {
  const t = track(id),
    pts = [];
  for (let d = 0; d < t.length; d += 24) pts.push(t.point(d));
  const xs = pts.map((p) => p.x),
    zs = pts.map((p) => p.z),
    x = Math.min(...xs),
    z = Math.min(...zs);
  return (
    <svg
      className="map"
      viewBox={[
        x - 100,
        z - 100,
        Math.max(...xs) - x + 200,
        Math.max(...zs) - z + 200,
      ].join(" ")}
    >
      <polygon
        points={pts.map((p) => p.x + "," + p.z).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="39"
        strokeLinejoin="round"
      />
      {ps.map((p) => {
        let v = t.point(p.d);
        return (
          <circle
            key={p.id}
            cx={v.x}
            cy={v.z}
            r={p.id === s.id ? 82 : 54}
            stroke="#111"
            strokeWidth="14"
            fill={
              p.police
                ? p.unit === 1
                  ? "#ff3063"
                  : "#43c7ff"
                : p.id === s.id
                  ? "#dcff39"
                  : paints[p.paint]
            }
          />
        );
      })}
    </svg>
  );
}
function Preview({ id, paint, car, high, free }) {
  const ref = useRef(),
    viewer = useRef();
  useEffect(() => {
    viewer.current = free
      ? roam(ref.current, high, true)
      : world(ref.current, id, true, high);
    return () => viewer.current.dispose();
  }, [id, high, free]);
  useEffect(() => {
    const w = viewer.current,
      p = grid([{ id: "demo", paint, car }])[0];
    p.d = 82;
    p.x = 1.8;
    p.z = 0;
    const draw = () => w.draw([p], p, 0, 0.016, 0, 0);
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [id, paint, car, high, free]);
  return <canvas ref={ref} />;
}
import { raceKey, commands } from "./game/controls.mjs";
import { motor, gearFor } from "./game/audio.js";
function HomeScreenToggle({ onError }) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      onError(
        "Fullscreen unavailable in this browser. Try F11 on your laptop.",
      );
    }
  }
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    const key = (e) => {
      if (
        e.code === "KeyF" &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey &&
        !e.target.closest("input,textarea,[contenteditable]")
      ) {
        e.preventDefault();
        toggle();
      }
    };
    document.addEventListener("fullscreenchange", update);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const label = full ? "Exit fullscreen (F)" : "Fullscreen (F)";
  return (
    <button
      title={label}
      aria-label={label}
      aria-pressed={full}
      onClick={toggle}
    >
      {full ? <Minimize /> : <Maximize />}
    </button>
  );
}
function Race({ room, leave, sound, toggle }) {
  const [ghost] = useState(() =>
    room.mode === "trial"
      ? replay(
          "vx4:" +
            JSON.stringify([
              room.players[0].account || "guest",
              room.map,
              room.laps,
              room.weather,
              room.players[0].car,
            ]),
          localStorage,
        )
      : null,
  );
  const free = room.mode === "roam";
  const canPause = !["private", "quick", "cup"].includes(room.mode);
  const [buttons, showButtons] = useState(
    () => localStorage.vxButtons === "yes",
  );
  const ref = useRef(),
    keys = useRef(new Set()),
    camera = useRef(0),
    [state, set] = useState(null);
  function input(k, down) {
    const a = keys.current;
    if (down) a.add(k);
    else a.delete(k);
    s.emit("player-input", commands(a));
  }
  function cycle() {
    camera.current = (camera.current + 1) % 3;
  }
  useEffect(() => {
    const w = free
      ? roam(ref.current, localStorage.vxGraphics !== "lite")
      : world(ref.current, room.map, false, localStorage.vxGraphics !== "lite");
    let live,
      target,
      raf,
      last = performance.now(),
      shown = [],
      hit = false;
    const down = (e) => {
      if (e.code === "KeyP" && canPause && !e.repeat) {
        s.emit("pause");
        return;
      }
      const k = raceKey(e);
      if (!k) return;
      e.preventDefault();
      if (k === "KeyC") {
        if (!e.repeat) cycle();
        return;
      }
      if (!keys.current.has(k)) input(k, true);
    };
    const up = (e) => {
      const k = raceKey({ key: e.key, code: e.code });
      if (k) {
        e.preventDefault();
        if (keys.current.has(k)) input(k, false);
      }
    };
    const blur = () => {
      keys.current.clear();
      input("", false);
    };
    let received = 0,
      ping = 0,
      hud = -Infinity;
    const road = track(room.map);
    function measure() {
      const sent = performance.now();
      s.timeout(1800).emit("latency", (err) => {
        if (err) return;
        const sample = Math.round(performance.now() - sent);
        ping = ping ? Math.round(0.7 * ping + 0.3 * sample) : sample;
      });
    }
    if (!canPause) measure();
    const timer = canPause ? null : setInterval(measure, 3000);
    const receive = (data) => {
      received = performance.now();
      live = data;
      target = data.players;
      if (ghost) {
        const mine = target.find((p) => p.id === s.id);
        if (mine?.time) ghost.save(mine);
        ghost.record(mine, data.elapsed);
        data.delta = ghost.delta(data.elapsed, mine?.d || 0);
      }
      if (canPause || received - hud >= 60) {
        hud = received;
        set({ ...data, ping });
      }
    };
    const saveReplay = (results) =>
      ghost?.save(results.find((p) => p.id === s.id));
    s.on("race-finished", saveReplay);
    s.on("race-state", receive);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    function frame(now) {
      const dt = Math.min(0.15, (now - last) / 1000);
      last = now;
      if (target) {
        const controls = commands(keys.current);
        shown = target.map((p) => {
          let old = shown.find((o) => o.id === p.id),
            q = { ...p };
          if (!canPause && live.elapsed >= 0)
            return project(
              p,
              old,
              p.id === s.id,
              controls,
              road,
              live.wet,
              (now - received) / 1000,
              ping,
              dt,
            );
          if (old)
            for (const k of free ? ["x", "d", "z", "a"] : ["x", "d", "a"])
              q[k] = old[k] + (p[k] - old[k]) * (1 - Math.exp(-dt * 22));
          return q;
        });
        const me = shown.find((p) => p.id === s.id);
        if (me) {
          const rival = ghost?.sample(live.elapsed, me);
          w.draw(
            rival ? [...shown, rival] : shown,
            me,
            camera.current,
            live.paused ? 0 : dt,
            live.elapsed,
            live.wet,
          );
          motor.update(me, commands(keys.current), me.hit && !hit, live.wet);
          hit = !!me.hit;
        }
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(raf);
      w.dispose();
      s.off("race-state", receive);
      s.off("race-finished", saveReplay);
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      keys.current.clear();
    };
  }, [room.map]);
  useEffect(() => {
    motor.enable(sound && !state?.paused);
  }, [sound, state?.paused]);
  const ps = state?.players || [],
    me = ps.find((p) => p.id === s.id),
    t = track(room.map);
  const rank =
    [...ps]
      .sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || b.d - a.d)
      .findIndex((p) => p.id === s.id) + 1;
  const curve = me ? t.frame(me.d + Math.max(50, me.v * 1.65)).k : 0;
  return (
    <main>
      <canvas ref={ref} />
      {me && (
        <>
          <div className={"fx " + (me.boost ? "boost" : "")} />
          <div className="racebar">
            {free ? (
              <section className="heat">
                <b>Sunset Keys</b>{" "}
                {me.collected === 4095
                  ? "ALL RINGS · +250 CR"
                  : me.collected.toString(2).split("1").length -
                    1 +
                    " / 12 RINGS"}
                　{(me.d / 1000).toFixed(2)} KM
              </section>
            ) : room.event === "chase" ? (
              <section className="heat">
                <div>
                  HEAT {me.level || 1} · {Math.ceil(me.gap)} M　
                  <b>{Math.round(me.heat)}%</b>
                </div>
                <meter min="0" max="100" value={me.heat} />
                <div>{Math.ceil(Math.max(0, t.length - me.d))} M TO ESCAPE</div>
              </section>
            ) : (
              <section>
                <b>
                  {rank} / {ps.length}
                </b>{" "}
                POS　
                <b>
                  {Math.min(
                    room.laps,
                    1 + Math.floor(Math.max(0, me.d) / t.length),
                  )}{" "}
                  / {room.laps}
                </b>{" "}
                LAP　{clock(Math.max(0, state.elapsed) * 1000)}
                {!canPause && state.ping > 0 && (
                  <small className="ping"> · {state.ping} ms</small>
                )}
              </section>
            )}
            {canPause && (
              <button
                title="Pause or resume (P)"
                onClick={() => s.emit("pause")}
              >
                {state.paused ? <Play /> : <Pause />}
              </button>
            )}
            <button
              className="padSwitch"
              title="Show driving buttons"
              aria-pressed={buttons}
              onClick={() => {
                localStorage.vxButtons = buttons ? "no" : "yes";
                showButtons(!buttons);
              }}
            >
              <Gamepad2 />
            </button>
            <button title="Toggle engine sound" onClick={toggle}>
              {sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button title="Switch camera" onClick={cycle}>
              <Camera />
            </button>
            <button title="Leave race" onClick={leave}>
              <X />
            </button>
          </div>
          {ghost && (
            <div className="ghostinfo">
              {ghost.best ? "PB  " + clock(ghost.best) : "SET YOUR FIRST TIME"}
              {state.delta != null && (
                <span
                  style={{ color: state.delta > 0 ? "#ff8792" : "#a2ff5b" }}
                >
                  　{state.delta > 0 ? "+" : ""}
                  {state.delta.toFixed(2)} s
                </span>
              )}
            </div>
          )}
          {!free && ps.length > 1 && room.event !== "chase" && (
            <div className="order">
              {[...ps]
                .sort(
                  (a, b) =>
                    (a.time || Infinity) - (b.time || Infinity) || b.d - a.d,
                )
                .map((p, i) => (
                  <div
                    key={p.id}
                    style={{ color: p.id === s.id ? "#deff53" : "white" }}
                  >
                    {i + 1}　{p.username} {p.time ? "✓" : ""}
                  </div>
                ))}
            </div>
          )}
          <div className="radar">
            {free ? <DistrictMap p={me} /> : <Circuit id={room.map} ps={ps} />}
          </div>
          {room.event === "chase" && (
            <>
              {localStorage.vxGraphics !== "lite" && <div className="rear" />}{" "}
              {me.heat > 40 && (
                <div className="danger">
                  PULL AWAY · {Math.floor(me.heat)}% CAPTURE
                </div>
              )}
            </>
          )}
          {state.paused && (
            <button className="resume" onClick={() => s.emit("pause")}>
              <Play /> Resume drive
            </button>
          )}
          {state.elapsed < 0 && (
            <div className="intro">
              {maps[room.map].name}　/　
              {room.mode === "career"
                ? tour[room.stage].goal
                : room.mode === "cup"
                  ? "Round " + (room.cup.round + 1) + " of 3"
                  : room.weather}
            </div>
          )}
          <div className="count" hidden={state.paused || free}>
            {me.time
              ? "FINISHED"
              : state.elapsed < 0
                ? Math.ceil(-state.elapsed)
                : state.elapsed < 1
                  ? "GO!"
                  : Math.abs(curve) > 0.005
                    ? curve > 0
                      ? "❯❯"
                      : "❮❮"
                    : ""}
          </div>
          <div className="speed">
            <small className="gear">GEAR {gearFor(me.v)}</small>
            <strong>{Math.round(Math.abs(me.v) * 3.6)}</strong> KM/H
            <div>
              <Flame size={16} /> NITRO　{Math.round(me.n)}%
            </div>
            <i style={{ width: me.n + "%" }} />
          </div>
          <div className="tips" hidden={buttons}>
            WASD / ↑↓←→　 DRIVE　　 SPACE / X　 DRIFT　　 SHIFT / N　 NITRO　　
            C　 CAMERA　　 R　 RESET
          </div>
          <div className={"touch " + (buttons ? "visible" : "")}>
            {[
              ["KeyA", "◀"],
              ["KeyD", "▶"],
              ["Space", "DRIFT"],
              ["ShiftLeft", "N₂O"],
              ["KeyS", "▼"],
              ["KeyW", "▲"],
            ].map(([k, v]) => (
              <button
                key={k}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  input("touch:" + k, true);
                }}
                onLostPointerCapture={() => input("touch:" + k, false)}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
export default function App() {
  const [high, setHigh] = useState(localStorage.vxGraphics !== "lite");
  const [room, setRoom] = useState(null),
    [results, finish] = useState(null),
    [online, connect] = useState(s.connected),
    [msg, message] = useState(""),
    [panel, open] = useState(""),
    [account, sign] = useState(null),
    [stats, update] = useState({ top: [], history: [] });
  const [garage, setGarage] = useState(base);
  const [weather, weatherSet] = useState(localStorage.vxWeather || "dynamic");
  const [map, setMap] = useState(3),
    [paint, color] = useState(0),
    [car, choose] = useState(0),
    [mode, select] = useState("chase"),
    [laps, lap] = useState(1),
    [name, driver] = useState(localStorage.driver || "Driver"),
    [code, join] = useState(""),
    [sound, mute] = useState(localStorage.vxSound !== "off");
  const stage = tour[Math.min(tour.length - 1, garage.stage)],
    career = mode === "career",
    free = mode === "roam",
    invite = mode === "private" || mode === "cup";
  const id = room?.map ?? (career ? stage.map : free ? 1 : map),
    isHost = room?.host === s.id;
  useEffect(() => {
    connect(s.connected);
    const events = {
      connect_error: () =>
        message(
          "Cannot reach the game server. Check that npm start is running.",
        ),
      connect: () => connect(true),
      disconnect: () => {
        connect(false);
        setRoom(null);
        finish(null);
        sign(null);
        message("Connection lost. Rejoin after reconnecting.");
      },
      "room-updated": (r) => {
        setRoom(r);
        if (r.phase !== "results") finish(null);
        else if (r.results) finish(r.results);
        open("");
      },
      "room-error": message,
      "race-finished": finish,
      "signed-in": (a) => {
        sign(a);
        open("");
      },
      stats: update,
      garage: setGarage,
    };
    for (const [k, v] of Object.entries(events)) s.on(k, v);
    return () => {
      for (const [k, v] of Object.entries(events)) s.off(k, v);
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const timer = setTimeout(() => message(""), 3800);
    return () => clearTimeout(timer);
  }, [msg]);
  useEffect(() => {
    if (online) s.emit("stats", id);
  }, [id, online, account, results, panel]);
  const racing = room?.phase === "race" && !results;
  useEffect(() => {
    motor.enable(sound && racing);
    return () => motor.enable(false);
  }, [sound, racing]);
  function leave() {
    s.emit("leave-room");
    setRoom(null);
    finish(null);
  }
  function enter(joining) {
    localStorage.driver = name;
    if (sound) {
      motor.unlock();
    }
    s.emit(joining ? "join-room" : "create-room", {
      weather,
      username: name.trim() || "Driver",
      roomCode: code,
      mode,
      map,
      car,
      paint,
      laps,
    });
  }
  const mine = results?.find((p) => p.id === s.id);
  function change(delta) {
    const next = (id + delta + maps.length) % maps.length;
    if (room) s.emit("select-map", next);
    else setMap(next);
  }
  const toggle = () => {
    if (!sound) motor.unlock();
    localStorage.vxSound = sound ? "off" : "on";
    mute(!sound);
  };
  if (racing)
    return <Race room={room} leave={leave} sound={sound} toggle={toggle} />;
  return (
    <main>
      <Preview
        free={free}
        key={id + "-" + high + "-" + free}
        high={high}
        id={id}
        paint={paint}
        car={car}
      />
      <div className="shade" />
      <header>
        <div className="logo">
          <em>///</em> VELOCITY<span>X</span>
        </div>
        <small className="status">
          {online ? "●　ONLINE" : "○　CONNECTING"}
        </small>
        {!room && (
          <button
            className="weather"
            title="Change weather"
            disabled={career}
            onClick={() => {
              const next =
                weather === "dynamic"
                  ? "rain"
                  : weather === "rain"
                    ? "clear"
                    : "dynamic";
              weatherSet(next);
              localStorage.vxWeather = next;
            }}
          >
            {(career ? stage.weather : weather) === "rain" ? (
              <CloudRain />
            ) : (career ? stage.weather : weather) === "clear" ? (
              <Sun />
            ) : (
              <CloudSun />
            )}
            <i>{career ? stage.weather : weather}</i>
          </button>
        )}
        <button
          className="quality"
          title="Change graphics quality"
          onClick={() => {
            localStorage.vxGraphics = high ? "lite" : "high";
            setHigh(!high);
          }}
        >
          {high ? "High" : "Lite"}
        </button>
        {!room && !panel && <HomeScreenToggle onError={message} />}
        <button title="Sound" onClick={toggle}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        {!free && (
          <button title="Leaderboard" onClick={() => open("Leaderboard")}>
            <Trophy />
          </button>
        )}
        {!room && (
          <button onClick={() => open("Driver profile")}>
            <User />
            {account || "Sign in"}
          </button>
        )}
      </header>
      <article>
        {!room ? (
          <>
            <label>VELOCITY X　/　SEASON 04</label>
            <h1>
              {free ? (
                <>
                  Free <span>roam.</span>
                </>
              ) : career ? (
                <>
                  World <span>tour.</span>
                </>
              ) : mode === "cup" ? (
                <>
                  Grand <span>cup.</span>
                </>
              ) : id === 3 ? (
                <>
                  Night <span>run.</span>
                </>
              ) : (
                <>
                  Race <span>day.</span>
                </>
              )}
            </h1>
            <div className="modes">
              {modes.map(([key, title, Icon]) => (
                <button
                  key={key}
                  className={mode === key ? "active" : ""}
                  onClick={() => select(key)}
                >
                  <Icon size={19} />
                  {title}
                </button>
              ))}
            </div>
            {career && (
              <button className="mission" onClick={() => open("Career events")}>
                <div>
                  <span>
                    {garage.stage === 6
                      ? "Champion"
                      : garage.stage + 1 + " / 6"}
                    　{stage.name}
                  </span>
                  <div className="sub">{stage.goal}</div>
                </div>
                <ChevronRight />
              </button>
            )}
            {!career && !free && (
              <div className="row">
                <input
                  aria-label="Driver name"
                  maxLength={16}
                  placeholder="Driver name"
                  value={account || name}
                  disabled={!!account}
                  onChange={(e) => driver(e.target.value)}
                />
                <button
                  disabled={mode === "chase" || mode === "cup"}
                  onClick={() => lap(laps === 1 ? 3 : 1)}
                >
                  {mode === "cup"
                    ? "3 ROUNDS"
                    : mode === "chase"
                      ? "1 LAP"
                      : laps === 1
                        ? "1 LAP"
                        : "3 LAPS"}
                </button>
              </div>
            )}
            {invite && (
              <div className="row">
                <input
                  placeholder="Room code"
                  value={code}
                  maxLength={6}
                  onChange={(e) => join(e.target.value)}
                />
                <button onClick={() => enter(true)} disabled={!online}>
                  Join room
                </button>
              </div>
            )}
            <button
              className="cta"
              disabled={!online || !unlocked(car, garage.stage)}
              onClick={() => enter(false)}
            >
              {!unlocked(car, garage.stage)
                ? "Locked · Event " + (car === 3 ? 2 : 6)
                : free
                  ? "Explore city"
                  : career
                    ? garage.stage === 6
                      ? "Replay finale"
                      : "Start event"
                    : mode === "cup"
                      ? "Create cup"
                      : mode === "chase"
                        ? "Start chase"
                        : mode === "private"
                          ? "Create room"
                          : mode === "quick"
                            ? "Find race"
                            : "Start race"}
              <ArrowRight />
            </button>
            <div className="actions">
              <button className="help" onClick={() => open("Controls")}>
                <Gamepad2 /> Controls
              </button>
              <button className="help" onClick={() => open("Workshop")}>
                <Settings2 /> Tune · {garage.credits} CR
              </button>
            </div>
          </>
        ) : (
          <>
            <label>
              {results
                ? room.cup
                  ? "CUP · ROUND " + room.cup.round + " / 3"
                  : "FINAL STANDINGS"
                : room.mode === "quick"
                  ? "MATCHMAKING"
                  : "ROOM CODE"}
            </label>
            <h2>
              {results
                ? room.cup
                  ? room.cup.round === 3
                    ? "Cup champion"
                    : "Cup standings"
                  : room.mode === "career"
                    ? mine?.cleared
                      ? "Event cleared"
                      : mine?.time &&
                          garage.stage === 6 &&
                          mine?.id === results[0]?.id
                        ? "Champion"
                        : "Try again"
                    : room.event === "chase"
                      ? results[0].busted
                        ? "Busted"
                        : results[0].time
                          ? "Escaped!"
                          : "Time up"
                      : "Race results"
                : room.roomCode}
            </h2>
            {room.event === "chase" && results && (
              <p>
                {results[0].time
                  ? "You made it past both patrols."
                  : Math.max(0, Math.floor(results[0].d)) +
                    " m covered. Get more than 18 m ahead to cool down."}
              </p>
            )}
            {mine?.earned > 0 && (
              <label>
                +{mine.earned} CR{" "}
                {mine.cleared && tour[room.stage]?.prize
                  ? " · Unlocked " + cars[tour[room.stage].prize].name
                  : ""}
              </label>
            )}
            {room.mode === "career" && results && (
              <p>{tour[room.stage].goal}</p>
            )}
            {room.mode === "cup" && !results && (
              <p>Share this code for three one-lap races. Most points wins.</p>
            )}
            {(results && room.cup
              ? room.cup.table
              : results || room.players
            ).map((p, i) => (
              <div className="entry" key={p.id}>
                <span style={{ color: paints[p.paint] }}>{i + 1}　</span>
                {p.username}
                {s.id === p.id ? " (you)" : ""}
                <small>
                  {results && room.cup
                    ? p.pts + " PTS"
                    : results
                      ? clock(p.time)
                      : room.host === p.id
                        ? "HOST"
                        : "READY"}
                </small>
              </div>
            ))}
            {isHost && (results || room.mode !== "quick") ? (
              <button
                className="cta"
                onClick={() =>
                  room.mode === "career" && mine?.cleared
                    ? leave()
                    : s.emit("start-race")
                }
              >
                {results
                  ? room.mode === "career" && mine?.cleared
                    ? garage.stage === 6
                      ? "Finish tour"
                      : "Next event"
                    : room.cup && room.cup.round < 3
                      ? "Next round"
                      : "Rematch"
                  : "Start race"}{" "}
                <ArrowRight />
              </button>
            ) : (
              <p>Waiting for {isHost ? "a driver" : "the host"}…</p>
            )}
            <button className="help" onClick={leave}>
              <LogOut size={16} /> Back to garage
            </button>
          </>
        )}
      </article>
      {!room && (
        <aside>
          <label>
            GARAGE　/　{car + 1} OF {cars.length}
          </label>
          <div className="row">
            <button
              aria-label="Previous car"
              onClick={() => choose((car + cars.length - 1) % cars.length)}
            >
              <ChevronLeft />
            </button>
            <b>{cars[car].name}</b>
            <button
              aria-label="Next car"
              onClick={() => choose((car + 1) % cars.length)}
            >
              <ChevronRight />
            </button>
          </div>
          <small>
            {Math.round(
              (cars[car].max +
                (free || career || mode === "chase" || mode === "solo"
                  ? garage.parts[0] * 2
                  : 0)) *
                3.6,
            )}{" "}
            KM/H　 /　 {["AGILE", "SPEED", "LAUNCH", "SPORT", "HYPER"][car]}
          </small>
          <div className="paints">
            {paints.map((c, i) => (
              <button
                aria-label={"Paint " + (i + 1)}
                key={c}
                style={{ background: c }}
                className={paint === i ? "chosen" : ""}
                onClick={() => color(i)}
              />
            ))}
          </div>
        </aside>
      )}
      <footer>
        {free && !room ? <Compass size={42} /> : <Circuit id={id} />}
        <div>
          <label>
            {free && !room ? "OPEN DISTRICT" : "CIRCUIT　0" + (id + 1)}
          </label>
          <h3>{free && !room ? "Sunset Keys" : maps[id].name}</h3>
          <small>
            {free && !room
              ? "12 rings　/　No timer"
              : (track(id).length / 1000).toFixed(2) +
                " KM　 /　 " +
                maps[id].region}
          </small>
        </div>
        {!career && !free && !room?.cup && (!room || isHost) && (
          <>
            <button aria-label="Previous track" onClick={() => change(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next track" onClick={() => change(1)}>
              <ChevronRight />
            </button>
          </>
        )}
      </footer>
      {panel && (
        <div className="overlay">
          <section className="modal">
            <button style={{ float: "right" }} onClick={() => open("")}>
              <X />
            </button>
            <h3>{panel}</h3>
            {panel === "Workshop" ? (
              <Workshop garage={garage} account={account} />
            ) : panel === "Career events" ? (
              <Series stage={garage.stage} />
            ) : panel === "Controls" ? (
              <p>
                <b>Police chase</b>　 Finish one lap before capture reaches
                100%. Within 11 m, patrols build heat. Open an 18 m gap to lose
                it fast.
                <br />
                Time trial　 Beat your ghost on the same browser, car, track,
                lap count and weather.
                <br />
                P　 Pause single player · F　 Fullscreen on home screen
                <br />
                Free roam　 Find 12 rings in Sunset Keys. R resets to the plaza.
                <br />
                W / ↑　 Accelerate
                <br />S / ↓　 Brake or reverse
                <br />A D / ← →　 Steer
                <br />
                Space or X + steer　 Drift to charge nitro
                <br />
                Shift or N　 Boost while moving
                <br />
                C　 Chase, hood or rear camera
                <br />
                R　 Return to the road centre
                <br />
                Gamepad icon　 Show driving buttons
              </p>
            ) : panel === "Leaderboard" ? (
              <>
                <p>{maps[id].name} · Best single laps</p>
                {!stats.top.length &&
                  "Sign in and finish a one-lap race to set a time."}
                {stats.top.map((r, i) => (
                  <div key={i} className="entry">
                    {i + 1}　{r.name}
                    <small>{clock(r.ms)}</small>
                  </div>
                ))}
              </>
            ) : account ? (
              <>
                <p>
                  {account}　/　{stats.xp} XP
                </p>
                Recent finishes
                {stats.history.map((r, i) => (
                  <div className="entry" key={i}>
                    {maps[r.map].name} × {r.laps}
                    <small>{clock(r.ms)}</small>
                  </div>
                ))}
                <button onClick={() => s.emit("logout")}>Sign out</button>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  s.emit("account", {
                    ...Object.fromEntries(new FormData(e.target)),
                    register: e.nativeEvent.submitter.value === "new",
                  });
                }}
              >
                <p>
                  Sign in before playing to save career progress, unlocks and
                  credits. Guest rewards are temporary.
                </p>
                <input
                  required
                  name="name"
                  placeholder="Driver name"
                  minLength="3"
                  maxLength="16"
                />
                <input
                  required
                  name="password"
                  type="password"
                  placeholder="Password · 8+ characters"
                  minLength="8"
                />
                <div className="row">
                  <button>Sign in</button>
                  <button value="new">Register</button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      {msg && <div role="alert">{msg}</div>}
    </main>
  );
}
