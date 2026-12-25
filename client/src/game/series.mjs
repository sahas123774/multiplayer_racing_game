export const tour = [
  {
    name: "First ascent",
    map: 0,
    event: "trial",
    goal: "Finish the alpine circuit",
    weather: "clear",
  },
  {
    name: "Dust to glory",
    map: 1,
    event: "solo",
    goal: "Finish in the top three",
    place: 3,
    weather: "dynamic",
    prize: 3,
  },
  {
    name: "Cold front",
    map: 2,
    event: "trial",
    goal: "Beat 3 min 20 sec in the rain",
    ms: 200000,
    weather: "rain",
  },
  {
    name: "Hot pursuit",
    map: 3,
    event: "chase",
    goal: "Escape both police units",
    weather: "dynamic",
  },
  {
    name: "Summit duel",
    map: 0,
    event: "solo",
    goal: "Finish in the top two",
    place: 2,
    weather: "rain",
  },
  {
    name: "Midnight crown",
    map: 3,
    event: "solo",
    goal: "Win the night race",
    place: 1,
    weather: "dynamic",
    prize: 4,
  },
];
export const parts = [
  { name: "Engine", detail: "+7.2 km/h per level" },
  { name: "Launch", detail: "+0.9 m/s² per level" },
  { name: "Grip", detail: "+4% steering per level" },
  { name: "Nitro", detail: "8% lower consumption per level" },
];
export const cost = (n) => 100 * (n + 1);
export const unlocked = (car, stage) => car < 3 || stage >= (car === 3 ? 2 : 6);
export const base = () => ({ credits: 100, stage: 0, parts: [0, 0, 0, 0] });
export function reward(profile, stage, position, time) {
  if (!time) return 0;
  let credits = position === 1 ? 120 : 65;
  const event = tour[stage];
  if (
    event &&
    profile.stage === stage &&
    position <= (event.place || 8) &&
    time <= (event.ms || Infinity)
  ) {
    profile.stage++;
    credits += 200;
  }
  profile.credits += credits;
  return credits;
}
export function buy(profile, i) {
  if (!Number.isInteger(i) || !parts[i]) return false;
  const n = profile.parts[i];
  if (n >= 3 || profile.credits < cost(n)) return false;
  profile.credits -= cost(n);
  profile.parts[i]++;
  return true;
}
export function rainAt(weather, seconds) {
  if (weather === "rain") return 1;
  if (weather !== "dynamic") return 0;
  return Math.min(1, Math.max(0, 0.48 + 0.8 * Math.sin(seconds * 0.088 - 0.7)));
}
export function scoreRound(cup, order) {
  const scores = [15, 12, 10, 8, 6, 4, 2, 1];
  order.forEach((p, i) => {
    const entry = cup.table.find((e) => e.id === p.id);
    if (!entry || !p.time) return;
    entry.pts += scores[i];
    entry.total += p.time;
    entry.finishes++;
  });
  cup.table.sort(
    (a, b) => b.pts - a.pts || b.finishes - a.finishes || a.total - b.total,
  );
  cup.round++;
  return cup;
}
