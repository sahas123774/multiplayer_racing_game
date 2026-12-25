# VelocityX 4.1 • World Tour

## Connect your MongoDB Atlas database

Use Node.js 24. Open the extracted folder containing package.json and server in VS Code. Copy .env.example to .env at this level. Set MONGO_URI to your MongoDB driver connection string. Use a database user that can read and write the velocityx database and allow your current IP in Atlas. Keep MONGO_DB=velocityx or change it to your dedicated database name. Never put the URI in client code, a VITE_ variable, chat or Git. The .env file is ignored.

Run these commands from the project root in PowerShell.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Look for MongoDB on the ready line. Open http://127.0.0.1:3000 and register a driver. After signing in, buy an upgrade, stop the server and sign in again after restarting it. The vx_drivers collection stores salted password hashes, garage and career progression, XP, the five latest results and best one-lap times. Rooms are in memory. Ghosts and display preferences stay in your browser. Existing SQLite accounts remain separate. Only one active connection per account is supported.

## Play on Windows

Double-click Play-VelocityX.cmd. When .env is present the launcher runs the source server and installs dependencies on first use. Without .env or MONGO_URI the downloaded build can run offline with SQLite. An invalid MongoDB connection stops startup. Ctrl+C stops the server. Use npm.cmd run build after changing client code.

## First drive

- Start with Police chase at Neon Harbor. Watch for the helicopter and its moving searchlight. It is a visual cue. The two road patrols determine capture.
- Select **Career** and open the event card to see all six goals. The tour includes an alpine run, desert podium, wet time challenge, police escape, top-two race and a final win. Completing events 2 and 6 unlocks Cyclone S and Zenith LM. The three original cars remain available.
- Open **Tune** to spend credits. The starting balance is 100. A first-place finish earns 120 credits, another finish earns 65, and each first career clearance adds 200. Engine, Launch, Grip and Nitro upgrades have three levels each. They apply to the whole garage in career, solo, chase and free roam. Time trials and multiplayer use stock specifications. Guests lose upgrades and credits on disconnect.
- **Free roam** opens Sunset Keys. Turn at intersections or practise drifts in the central plaza. Use the mini-map to find 12 floating rings for 250 credits once per completed drive. There is no lap timer. R resets to the plaza and keeps collected rings. Exit with the X button. This is a single-player district with fixed building lots and an outer boundary.
- **Time trial** saves the fastest run on this browser for each profile, car, track, lap count and weather combination. Repeat the setup to race a translucent ghost. Green means ahead and red means behind. Browser storage must be available. Ghosts have no collisions.
- **Tournament** creates a private cup for 2–8 players. Invite friends with the room code, then the host starts each round. The three one-lap races rotate from the selected circuit. Places score 15, 12, 10, 8, 6, 4, 2 and 1 points. A non-finish scores zero. Ties favour more finishes, then lower total time. The room must stay connected between rounds.
- The weather button cycles Dynamic, Rain and Clear. Rain affects braking and handling. Career events choose weather automatically. Use **Lite** if you see low frame rates. The helicopter and patrol cars include flashing lights.
- P pauses single-player driving, F toggles fullscreen from the home screen only, Esc exits fullscreen and C switches cameras. Hold Shift or N for nitro. Steer with WASD or arrows and hold Space or X to drift. The countdown uses a moving camera unless your browser prefers reduced motion.

## Hosting and editing

The Windows launcher binds to the local computer. Two tabs can join a local test room. For friends on other devices, host the full project on a WebSocket-capable Node service or use the source server on your trusted network. Do not share your local loopback URL with remote players.

The prebuilt client is in client/dist and the bundled server is runtime/velocity.cjs. The normal source workflow below uses server/index.js and rebuilds the web client. Use it for development after editing source files. The prebuilt server will not pick up your source edits automatically.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
```

For editing, keep npm start running and run npm run dev in a second terminal. Open http://localhost:5173. Restart the server after editing shared physics. Rebuild for port 3000. Run npm test at the project root for the simulation and socket tests.

## Neon Harbor and Police Chase

The garage opens on Neon Harbor, a 6.98 km downtown street circuit. Select Solo race, Time trial, Quick match or Private room for normal racing on this track. The circuit arrows also let you select any of the original three courses.

Police Chase is a single-player mode on all four tracks. Two patrol cars try to catch you in one lap. The upper-left display shows pursuit level, nearest patrol distance, capture percentage and remaining distance. The patrol speed limit rises at one-third and two-thirds of the lap. If a patrol is closer than 11 metres, the meter fills fastest while you are moving slowly. Open a gap of more than 18 metres to cool it quickly. At 100% you are caught. Cross the line first to escape and earn a recorded finish if signed in. Rematch resets both patrols and the meter.

On High with at least 900 × 510 browser pixels, a live rear camera shows the patrols. Use C to switch views on smaller displays or in Lite. The game includes moving lights, flashing patrol lights and proximity-based siren audio. Use the speaker button to mute.

### Profile backups

Extract this version into a separate folder. To keep local profiles, stop the old server, back up its velocityx.sqlite file and copy it into the new project root before the first launch. This applies only to local SQLite mode. For a custom DB_PATH keep using the same path after taking a backup. Never run both versions against that file at the same time.

## How to race

Click High in the header to switch to Lite for lower GPU load. High adds dynamic shadows, reflections, more detailed trees and trackside fixtures. Quality and sound preferences are saved in the browser. Both presets use the same physics.

- Solo race puts you against four AI drivers. Time trial gives you a clear road. Choose one or three laps.
- Private room lets a host share a six-character code with up to seven other drivers. Try a second browser tab, enter a different driver name, choose Private room and join with the code. The host starts the race.
- Quick match pairs two waiting drivers. The first driver's track and lap settings apply.
- Choose a car and colour in the garage. Vortex GT has the most responsive steering, Phantom RS has the highest top speed and Apex R accelerates fastest.
- Tap A/D or the left/right arrows to steer, W/up to accelerate, S/down to brake and reverse. Ease off before a bend. Hold Space or X and steer above 54 km/h to drift. Drift to refill nitro. Hold Shift or N while moving to boost, release to recharge. C cycles chase, hood and rear views. R resets you to the centre at the current distance. Touch buttons appear on phones. Click the gamepad icon in the race to show clickable buttons on a laptop. Landscape works best.
- Sound starts enabled. Use the speaker button to mute it. The new engine loop changes pitch and tone with throttle, speed and six simulated gears. Wind, drift, nitro and impacts are mixed separately. The minimap highlights your position in lime. Yellow arrows warn of bends. A race times out after ten minutes per lap. Unfinished drivers have a dash for their time.
- Sign in before racing to save results. Registered drivers get 100 XP for a win or 40 for another finish. Leaderboards use the best one-lap finish per driver per circuit. Signing in lasts for the current socket connection. Guest races are temporary.

## New modules

- client/src/game/series.mjs and server/index.js handle rewards, garage purchases, weather and cup scoring.
- client/src/game/district.mjs and roam.js define Sunset Keys physics and rendering.
- client/src/game/effects.js draws rainfall, the helicopter and its searchlight. ghost.mjs records local replays.
- server/series.test.mjs checks progression, scoring, free driving and ghost playback. The socket integration test moves cars near the finish inside its test process to check all six event transitions and three cup rounds quickly.

## Project layout

- client/src/game/sim.mjs contains the closed 3D curves, arc-length sampling, vehicle physics, AI and collisions used by Node and the browser.
- client/src/game/world.js creates the Three.js road, cars, terrain, cameras, exhaust and drift effects.
- client/src/App.jsx and index.css handle the garage, lobby, controls, HUD and results. The collision effect comes from the original project. The new engine loop is an original generated sound effect.
- client/src/game/city.js builds the skyline, neon signs and overpasses. server/chase.js calculates patrol movement, capture and cooldown.
- server/rooms.js retains the room map and host transfer. server/index.js runs the race at 60 simulated steps per second and sends 30 updates per second. Positions and finish times are calculated on the server.
- The root package-lock.json covers both npm workspaces. The server imports the shared simulation, so deploy the whole repository from the root.

## Hosting and limits

Deploy the repository root to one Node 24 web service with WebSockets and HTTPS. Build with npm ci && npm run build and use npm start. Set MONGO_URI as a server secret, MONGO_DB=velocityx and NODE_ENV=production. Allow the host outbound IP addresses in Atlas. Leave VX_DESKTOP and VITE_SERVER_URL unset for the single service. Check /health after launch. Keep one instance because rooms are in memory. Select a region close to your players.

Multiplayer uses WebSocket first with polling fallback. The HUD shows round-trip latency in milliseconds. Local steering prediction and remote smoothing are visual only. The server decides collisions, lap times and rewards. For optional database integration tests supply VX_TEST_MONGO only on a disposable local MongoDB server. The test creates and removes a temporary database.

For separate hosting, set VITE_SERVER_URL to the backend origin at frontend build time and CLIENT_ORIGIN to the exact frontend origin on the backend. Do not reuse the old Phaser server. Never commit passwords or database files.

This is an arcade build with original procedural meshes. Steering, road grade, traction and wall contact use track coordinates. Suspension, airborne jumps and spectator mode are not implemented. A lost connection removes the driver from the room. The profile system is intended for testing with friends. Before public competition add account recovery, stronger abuse controls and persistent sessions. Performance depends on the GPU. This version has not been load-tested on an eight-player internet connection.
