/** Four slightly different motors, made by the browser: no sound file. `set` takes how hard they work, 0 to 1. */
export function hum() {
  const ctx = new AudioContext();
  const out = ctx.createGain();
  const soft = ctx.createBiquadFilter();
  out.gain.value = 0;
  soft.type = 'lowpass';
  soft.frequency.value = 900;
  soft.connect(out).connect(ctx.destination);
  const motors = [1, 1.013, 0.988, 1.021].map((k) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.connect(soft);
    o.start();
    return { o, k };
  });
  return {
    set(effort: number) {
      const t = ctx.currentTime;
      motors.forEach(({ o, k }) => o.frequency.setTargetAtTime((70 + effort * 150) * k, t, 0.08));
      soft.frequency.setTargetAtTime(500 + effort * 1300, t, 0.1);
      out.gain.setTargetAtTime(0.012 + effort * 0.03, t, 0.1);
    },
    /** Radio beacon: higher the closer. */
    beep(signal: number) {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 620 + signal * 700;
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.13);
    },
    stop: () => void ctx.close(),
  };
}
