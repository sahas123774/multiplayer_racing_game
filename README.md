<div align="center">

# VelocityX 4.1 · World Tour

**3D arcade racing in the browser for up to eight drivers**

### [▶ Play VelocityX](https://velocityx-racing.onrender.com/)

[Quick start](#quick-start) · [Game modes](#game-modes) · [Controls](#controls) · [Multiplayer architecture](#multiplayer-architecture) · [Deployment](#deployment)

</div>

Race through Neon Harbor at midnight, chase your best lap in the mountains or host a three-round tournament with friends. VelocityX builds its roads and vehicles in Three.js and runs every race on a Node.js server. Drivers share the same race state even when their browsers render at different frame rates.

| 4 circuits | 5 cars | 8 modes | 6 career events |
| :---: | :---: | :---: | :---: |
| 24.445 km of road | 3 starters and 2 unlocks | Solo and multiplayer | From first finish to night race champion |

## Quick start

Use **Node.js 24**, npm and a browser with WebGL 2 and hardware acceleration. Run the commands from the repository root so npm installs both workspaces.

```sh
git clone --branch velocityx-4-1 https://github.com/sahas123774/multiplayer_racing_game.git
cd multiplayer_racing_game
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). For a first drive, choose **Time trial**, select **Sierra Pass** and press **Start race**. Local play works with SQLite when no `.env` file or MongoDB URI is present.

**Try multiplayer on one laptop**

1. Open the game in two tabs and choose different driver names.
2. In the first tab, select **Private room → Create room** and copy the six-character code.
3. In the second tab, select **Private room**, enter the code and click **Join room**.
4. Return to the host tab and click **Start race**.

For remote play, share the [live game](https://velocityx-racing.onrender.com/) and your room code. A localhost link points each player to their own computer.

## Game modes

| Mode | What to do |
| --- | --- |
| Career | Complete six events. A podium finish in *Dust to glory* unlocks the Cyclone S. Win *Midnight crown* to unlock the Zenith LM. |
| Solo race | Race four AI drivers over one or three laps. |
| Time trial | Race a ghost of your best recorded run with the same driver, car, circuit, lap count and weather. |
| Police chase | Finish a lap before two patrol cars fill your heat meter. Pull away to cool it down. |
| Free roam | Explore Sunset Keys and collect all 12 rings for 250 credits. |
| Quick match | Join a waiting driver or open a lobby that starts when a second driver arrives. |
| Private room | Invite up to seven friends, choose a circuit and start the race as host. |
| Tournament | Compete across three one-lap rounds. Total race time breaks points ties. |

### Circuits and garage

| Circuit | Distance | Setting |
| --- | ---: | --- |
| Sierra Pass | 5.107 km | Alpine roads at golden hour |
| Ember Ridge | 5.835 km | Desert highway at high noon |
| Frostline | 6.523 km | Mountain summit at blue hour |
| Neon Harbor | 6.980 km | Downtown streets at midnight |

Start with the **Vortex GT** for sharp steering, the **Phantom RS** for straight-line speed or the **Apex R** for acceleration. Spend credits on engine, launch, grip and nitro upgrades. Each has three levels. Multiplayer and time trials use stock specifications for the selected car.

Rain changes braking and grip. Drift to recharge nitro, then use it as you straighten out of a bend. Select **Lite** in the garage to reduce GPU load.

## Controls

| Action | Keyboard |
| --- | --- |
| Accelerate / brake and reverse | **W / S** or **↑ / ↓** |
| Steer | **A / D** or **← / →** |
| Nitro | **Shift** or **N** |
| Drift | **Space** or **X** |
| Reset car | **R** |
| Cycle chase, hood and rear cameras | **C** |
| Pause or resume single-player | **P** |
| Toggle fullscreen from the home screen | **F** |
| Leave fullscreen | **Esc** |

Fullscreen stays active when a race starts. Touch controls are available on mobile. Landscape orientation gives the widest view.

## Multiplayer architecture

```mermaid
flowchart LR
    A["React and Three.js"] -->|Driver inputs| B["Socket.IO"]
    B --> C["Node.js race simulation"]
    C -->|Race snapshots| B
    B -->|State updates| A
    C -->|Profiles and results| D[("MongoDB or local SQLite")]
```

**Who decides the result?** The browser sends steering, throttle, brake, drift and nitro inputs. The server advances vehicle physics in fixed 1/60-second steps, resolves collisions and records finish times. It targets 30 state broadcasts per second. The host controls race setup, and another driver inherits the room if the host leaves.

**How does steering stay responsive?** The browser uses the shared physics code to predict the local car's movement between updates. It estimates opponents' motion and blends small corrections. Prediction stops at 150 ms, and confirmed collisions take effect immediately. The multiplayer HUD shows round-trip latency.

**How are the roads built?** Each circuit is a closed Catmull–Rom curve sampled at roughly one-metre intervals. The simulation tracks distance along the road and lateral offset. Three.js converts those coordinates into 3D positions for cars and cameras.

| Source | Responsibility |
| --- | --- |
| [App.jsx](client/src/App.jsx) | React garage, lobby, controls, race HUD and results |
| [world.js](client/src/game/world.js) | Three.js scene, vehicles, terrain, cameras and effects |
| [sim.mjs](client/src/game/sim.mjs) | Shared circuit geometry, physics, collisions and AI |
| [network.mjs](client/src/game/network.mjs) | Client prediction and smoothing |
| [server/index.js](server/index.js) | Express hosting, Socket.IO events and race loop |
| [rooms.js](server/rooms.js) | Room membership, capacity and host transfer |
| [storage.js](server/storage.js) | MongoDB and SQLite storage adapters |

## Accounts and saved progress

Guests can race immediately. Sign in to keep credits, garage upgrades, career progress, XP and race results across sessions. Passwords are stored as salted scrypt hashes.

| Storage | Data |
| --- | --- |
| MongoDB · `vx_drivers` | Driver accounts, garage, XP, five latest results and personal bests for one-lap leaderboards |
| Local SQLite · `velocityx.sqlite` | Local accounts, garage and race records when running without MongoDB |
| Browser storage | Ghost replays, driver name and display preferences |
| Server memory | Active rooms, race state and guest progress |

### Connect MongoDB Atlas

1. Create a database user with read/write access to the `velocityx` database. Allow your development IP in Atlas.
2. Copy [the environment template](.env.example) to `.env` in the project root. In PowerShell, use `Copy-Item .env.example .env`.
3. Set `MONGO_URI` to the Node.js connection string from Atlas. Keep `MONGO_DB=velocityx` unless you want a different database.
4. Restart with `npm start` and check that the ready message includes `MongoDB`.

Keep credentials in the server environment. Never commit `.env` or put the connection string in a `VITE_` variable. Existing SQLite accounts stay in the local file when you switch databases. Back up that file before changing storage.

## Development and tests

| Command | Purpose |
| --- | --- |
| `npm start` | Run the Express and Socket.IO server on port 3000 by default |
| `npm run dev` | Start Vite in a second terminal for live frontend edits |
| `npm run build` | Build the React client into `client/dist` |
| `npm test` | Run the Node.js test suite |

Tests cover circuit completion, handling, collisions, multiplayer rooms, host transfer, tournaments, progression, ghost replays and network prediction. The optional MongoDB restart test runs when `VX_TEST_MONGO` points to a disposable local MongoDB instance. It creates and removes its own temporary database.

## Deployment

Deploy **one Node.js web service** from the repository root. Express serves the built client and Socket.IO shares the same origin. The server imports the simulation from the client workspace, so the build needs both directories.

| Render setting | Value |
| --- | --- |
| Branch | `velocityx-4-1` |
| Root directory | Leave blank |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/health` |
| Environment | `NODE_VERSION=24`, `NODE_ENV=production`, `MONGO_DB=velocityx` |
| Server secret | `MONGO_URI` |

Allow the service's outbound IP ranges in Atlas. Leave `VX_DESKTOP` and `VITE_SERVER_URL` unset for this setup. After deployment, open `/health` and check for `OK`, then test a private room from two devices.

**Operational limits.** Keep one server instance because rooms live in process memory. A restart ends active races. A disconnected driver must sign in again and rejoin a lobby. The eight-driver room limit has not been load-tested over the public internet.

---

Developed by **[Hanumantu Sahas](https://github.com/sahas123774)** · [Report an issue](https://github.com/sahas123774/multiplayer_racing_game/issues)
