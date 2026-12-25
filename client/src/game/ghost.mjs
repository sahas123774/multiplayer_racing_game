// Local-only replay. Samples never enter the authoritative race or leaderboard.
export function replay(key, storage) {
  let saved = false,
    previous = null,
    live = [],
    cursor = 0,
    split = 0;
  try {
    const data = JSON.parse(storage.getItem(key));
    if (
      data?.samples?.length > 2 &&
      data.ms > 0 &&
      data.samples.every(
        (row) =>
          Array.isArray(row) && row.length === 4 && row.every(Number.isFinite),
      )
    )
      previous = data;
  } catch {}
  return {
    record(p, t) {
      if (!p || t < 0 || p.time) return;
      if (!live.length || t - live.at(-1)[0] >= 0.09)
        live.push([
          +t.toFixed(3),
          +p.d.toFixed(2),
          +p.x.toFixed(2),
          +p.a.toFixed(3),
        ]);
    },
    save(p) {
      if (
        saved ||
        !p?.time ||
        live.length < 3 ||
        (previous && p.time >= previous.ms)
      )
        return false;
      try {
        live.push([p.time / 1000, p.d, p.x, p.a]);
        storage.setItem(key, JSON.stringify({ ms: p.time, samples: live }));
        saved = true;
        return true;
      } catch {
        return false;
      }
    },
    sample(t, me) {
      if (!previous || t < 0 || t * 1000 >= previous.ms) return null;
      const list = previous.samples;
      while (cursor + 2 < list.length && list[cursor + 1][0] < t) cursor++;
      const a = list[cursor],
        b = list[cursor + 1];
      const u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
      const at = (i) => a[i] + (b[i] - a[i]) * u;
      return {
        ...me,
        id: "local-ghost",
        ghost: true,
        d: at(1),
        x: at(2),
        a: at(3),
        boost: false,
        paint: 1,
        drift: false,
      };
    },
    delta(t, d) {
      if (!previous || d <= 0) return null;
      const list = previous.samples;
      while (split + 2 < list.length && list[split + 1][1] < d) split++;
      const a = list[split],
        b = list[split + 1];
      return (
        t -
        a[0] -
        (b[0] - a[0]) *
          Math.max(0, Math.min(1, (d - a[1]) / (b[1] - a[1] || 1)))
      );
    },
    best: previous?.ms,
  };
}
