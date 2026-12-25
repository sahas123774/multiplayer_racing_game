// Use named keys first for navigation keys, including numpad arrows with Num Lock off.
export function raceKey(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  if (/^Arrow(Up|Down|Left|Right)$/.test(e.key)) return e.key;
  if (
    /^(Key[WASDCRNX]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Space)$/.test(
      e.code,
    )
  )
    return e.code;
  if (/^[wasdcrnx]$/i.test(e.key)) return "Key" + e.key.toUpperCase();
  return e.key === " " ? "Space" : e.key === "Shift" ? "ShiftLeft" : null;
}
export function commands(keys) {
  const has = (...list) =>
    list.some((k) => keys.has(k) || keys.has("touch:" + k));
  return {
    steer: +has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft"),
    gas: has("KeyW", "ArrowUp"),
    brake: has("KeyS", "ArrowDown"),
    boost: has("ShiftLeft", "ShiftRight", "KeyN"),
    drift: has("Space", "KeyX"),
    reset: has("KeyR"),
  };
}
