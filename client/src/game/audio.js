// Gear thresholds in m/s. The gearbox only affects sound and the display.
const limits = [0, 14, 26, 39, 54, 70, 98];
export function gearFor(v) {
  if (v < -0.1) return "R";
  return Math.min(6, limits.findLastIndex((limit) => v >= limit) + 1 || 1);
}
let siren,
  ctx,
  impactGain,
  master,
  engine,
  load,
  intake,
  air,
  wind,
  enabled = false,
  previous = 1;
function gain(dest, value = 0) {
  const node = ctx.createGain();
  node.gain.value = value;
  node.connect(dest);
  return node;
}
function play(buffer, dest, loop = true) {
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.loop = loop;
  node.connect(dest);
  node.start();
  return node;
}
function smooth(param, value, t = 0.06) {
  param.setTargetAtTime(value, ctx.currentTime, t);
}
const clips = {};
async function sample(name, url) {
  const response = await fetch("/sounds/" + url);
  clips[name] = await ctx.decodeAudioData(await response.arrayBuffer());
}
export const motor = {
  unlock() {
    if (!window.AudioContext) return;
    if (!ctx) {
      ctx = new AudioContext();
      const compressor = ctx.createDynamicsCompressor();
      compressor.connect(ctx.destination);
      compressor.threshold.value = -10;
      master = gain(compressor);
      impactGain = gain(master, 0.25);
      load = gain(master);
      intake = ctx.createBiquadFilter();
      intake.type = "lowpass";
      intake.frequency.value = 900;
      intake.connect(load);
      // Filtered air rush follows vehicle speed and boost pressure.
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const wave = noise.getChannelData(0);
      for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
      air = gain(master);
      wind = ctx.createBiquadFilter();
      wind.type = "bandpass";
      wind.Q.value = 0.68;
      wind.connect(air);
      play(noise, wind);
      sample("engine", "motor.wav")
        .then(() => {
          engine = play(clips.engine, intake);
          engine.playbackRate.value = 0.58;
        })
        .catch(console.warn);
      siren = gain(master);
      sample("patrol", "patrol.wav")
        .then(() => play(clips.patrol, siren))
        .catch(console.warn);
      sample("hit", "collision.mp3").catch(console.warn);
    }
    ctx.resume().catch(console.warn);
  },
  enable(value) {
    enabled = value;
    if (!value) previous = 1;
    if (!ctx) return;
    if (!value) smooth(siren.gain, 0);
    smooth(master.gain, value ? 0.82 : 0, 0.025);
    if (value) ctx.resume().catch(console.warn);
    else
      setTimeout(() => {
        if (!enabled) ctx.suspend().catch(console.warn);
      }, 180);
  },
  update(p, controls, impact, wet = 0) {
    if (!enabled || !ctx) return;
    smooth(siren.gain, p.gap === undefined ? 0 : 0.46 / (1 + p.gap / 21), 0.2);
    const v = Math.abs(p.v),
      gear = gearFor(p.v),
      i = gear === "R" ? 1 : gear;
    const gas = controls.gas || p.boost;
    const rev = Math.min(
      1,
      Math.max(0, (v - limits[i - 1]) / (limits[i] - limits[i - 1])),
    );
    const pitch =
      (i === 1 ? 0.58 : 1.32) +
      rev * (i === 1 ? 1.38 : 0.68) +
      (gas ? 0.12 : 0) +
      (p.drift ? 0.14 : 0);
    if (engine) smooth(engine.playbackRate, pitch * (1 + p.car * 0.04), 0.07);
    smooth(intake.frequency, gas ? 2000 + rev * 3400 : 650 + v * 9);
    if (gear !== previous) {
      load.gain.cancelScheduledValues(ctx.currentTime);
      load.gain.setTargetAtTime(0.09, ctx.currentTime, 0.012);
      previous = gear;
    }
    load.gain.setTargetAtTime(
      gas ? 0.68 : 0.24 + v * 0.001,
      ctx.currentTime + 0.035,
      0.045,
    );
    smooth(wind.frequency, p.boost ? 1600 : 320 + v * 5);
    smooth(
      air.gain,
      (p.boost ? 0.11 : 0) + wet * 0.042 + v * 0.00065 + (p.drift ? 0.065 : 0),
    );
    if (impact && clips.hit) play(clips.hit, impactGain, false);
  },
};
