import React from "react";
import { tour, parts, cost } from "./game/series.mjs";
import { tokens } from "./game/district.mjs";
import { maps, cars } from "./game/sim.mjs";
import { socket } from "./services/socket";
export function DistrictMap({ p }) {
  return (
    <svg viewBox="-870 -870 1740 1740" className="map district">
      <rect
        x="-860"
        y="-860"
        width="1720"
        height="1720"
        rx="90"
        fill="#071220c9"
      />
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          stroke="#909bb0"
          strokeWidth="12"
          d={`M${i * 160 - 800} -800v1600 M-800 ${i * 160 - 800}h1600`}
        />
      ))}
      {tokens.map(
        ([x, z], i) =>
          !(p.collected & (1 << i)) && (
            <circle key={i} cx={x} cy={z} r="35" fill="#e3ff29" />
          ),
      )}
      <path
        d="M0 -89L-57 55L0 32L57 55Z"
        fill="white"
        stroke="#ff4c21"
        strokeWidth="14"
        transform={`translate(${p.x},${p.z}) rotate(${(p.a * 180) / Math.PI})`}
      />
    </svg>
  );
}
export function Workshop({ garage, account }) {
  return (
    <div className="workshop">
      <label>{garage.credits} credits available</label>
      <p>
        Upgrades apply to your whole garage in career, solo, chase and free
        roam. Time trials and multiplayer use stock cars.
      </p>
      {parts.map(({ name, detail }, i) => {
        const n = garage.parts[i];
        return (
          <div key={i} className="entry">
            <div>
              {name}　<span>{n}/3</span>
              <div className="sub">{detail}</div>
            </div>
            <button
              disabled={n === 3 || cost(n) > garage.credits}
              onClick={() => socket.emit("upgrade", i)}
            >
              {n === 3 ? "Max" : "+ " + cost(n) + " CR"}
            </button>
          </div>
        );
      })}
      <p>
        {account
          ? "Your upgrades are saved to your profile."
          : "Guest progress lasts until you disconnect. Sign in before racing to save it."}
      </p>
    </div>
  );
}
export function Series({ stage }) {
  return (
    <div className="workshop">
      <label>{stage}/6 events cleared</label>
      {tour.map((e, i) => (
        <div key={i} className="entry">
          <span>{i < stage ? "✓" : i + 1}</span>
          <div>
            <b>{e.name}</b>
            <div className="sub">
              {maps[e.map].name} · {e.goal}
            </div>
            {e.prize && <span>Unlock {cars[e.prize].name}</span>}
          </div>
          <small>{i === stage ? "Next" : i > stage ? "Locked" : "Done"}</small>
        </div>
      ))}
      <p>
        Finish an event to earn credits. Each new career victory adds a 200
        credit bonus.
      </p>
    </div>
  );
}
