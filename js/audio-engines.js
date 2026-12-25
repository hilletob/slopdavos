// js/audio-engines.js
// The engines' sound, computed: every firing of a cylinder is a pressure pulse with the hiss behind it, running through
// an exhaust of its own length (the comb of its echoes), a silencer and the bodywork; that, for three speeds of the
// engine and sixteen turns each, makes the loops js/audio-synthesis.js plays faster and slower and fades into each
// other. What makes an engine: how many cylinders, how far each stands from the silencer (the boxer of the VW T3 has
// two long and two short ways, hence its burble), petrol or diesel (the knock), one lung or six.
// Half the sample rate is enough (nothing of it above 10 kHz) and half the memory.

/**
 * cylinders; ways: ms from each cylinder to the silencer; uneven: how much the firings differ; pulse: ms a pulse lasts;
 * pipe: ms there and back in the exhaust, its echo; short: the same of the part before the silencer; muffle: Hz;
 * edge: how much of the sharp pulse gets past the silencer; body: [Hz, dB]; knock: the diesel's; hiss: air behind the pulse. rpm: [idle, most]; ratios: rpm per m/s in each gear;
 * shift: [rpm coasting, more at full throttle], s the clutch is down; intake: Hz of the growl under load; level: of the whole
 */
export const ENGINES = {
  t3: { cylinders: 4, ways: [0, 2.6, 0.5, 3.3], uneven: 0.2, pulse: 2.6, pipe: [15.5, -0.5], short: [4.6, 0.32], muffle: 950, body: [105, 7], knock: 0, hiss: 0.3, tick: 0.5, rpm: [850, 5200], ratios: [440, 265, 180, 128, 100], shift: [2300, 2100], clutch: 0.3, intake: 330, level: 1.08, seed: 0x7433 },
  hatch: { cylinders: 4, ways: [0, 0.4, 0.4, 0], uneven: 0.08, pulse: 1.7, pipe: [12.5, -0.42], short: [3.4, 0.25], muffle: 1050, body: [145, 5], knock: 0, hiss: 0.22, tick: 0.3, rpm: [780, 6000], ratios: [520, 320, 225, 168, 128], shift: [2300, 2500], clutch: 0.2, intake: 460, level: 0.92, seed: 0x6861 },
  sedan: { cylinders: 4, ways: [0, 0.5, 0.5, 0], uneven: 0.1, pulse: 2.3, pipe: [17, -0.4], short: [4.2, 0.24], muffle: 950, edge: 0.2, body: [130, 5], knock: 0.42, hiss: 0.25, tick: 0.2, rpm: [800, 4400], ratios: [430, 250, 165, 118, 90], shift: [1700, 1700], clutch: 0.12, intake: 300, turbo: 0.35, level: 0.95, seed: 0x7365 },
  suv: { cylinders: 6, ways: [0, 0.9, 0.3, 1.2, 0.5, 1.5], uneven: 0.09, pulse: 2.2, pipe: [18.5, -0.44], short: [4.8, 0.28], muffle: 900, body: [84, 7], knock: 0, hiss: 0.26, tick: 0.2, rpm: [700, 5600], ratios: [440, 270, 185, 135, 104], shift: [2000, 2600], clutch: 0.12, intake: 360, level: 1, seed: 0x7375 },
  bus: { cylinders: 6, ways: [0, 0.6, 1.2, 1.2, 0.6, 0], uneven: 0.1, pulse: 3.6, pipe: [24, -0.42], short: [7.2, 0.3], muffle: 1000, edge: 0.4, body: [170, 5], knock: 0.6, hiss: 0.34, tick: 0.1, rpm: [600, 2300], ratios: [320, 205, 145, 108, 82], shift: [1350, 750], clutch: 0.18, intake: 210, turbo: 1, level: 1.12, seed: 0x6275 },
  truck: { cylinders: 4, ways: [0, 0.8, 0.8, 0], uneven: 0.14, pulse: 3.4, pipe: [20, -0.46], short: [6.1, 0.32], muffle: 1150, edge: 0.45, body: [190, 5], knock: 0.75, hiss: 0.36, tick: 0.1, rpm: [650, 2600], ratios: [360, 225, 150, 108, 84], shift: [1500, 850], clutch: 0.42, intake: 240, turbo: 0.8, level: 1.1, seed: 0x7472 },
  quad: { cylinders: 1, ways: [0], uneven: 0.13, pulse: 3.1, pipe: [9.2, -0.5], short: [2.7, 0.34], muffle: 2200, edge: 0.4, body: [240, 6], knock: 0, hiss: 0.42, tick: 0.7, rpm: [1350, 7600], ratios: [520, 430, 380, 340, 310], shift: [4200, 2600], clutch: 0.1, intake: 420, level: 0.95, seed: 0x7175 }
};
ENGINES.snowcat = { ...ENGINES.bus, body: [150, 6], knock: 0.7, seed: 0x736e };

export const CYCLES = 16; // turns of the cam in a loop
const TAU = Math.PI * 2;
function sequence(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
/** The three speeds of the engine the loops are made for: a little over idling, the middle, near the top */
export const bankSpeeds = (E) => [E.rpm[0] * 1.15, Math.sqrt(E.rpm[0] * 1.15 * E.rpm[1] * 0.86), E.rpm[1] * 0.86];

/** A two-pole filter over a loop: run round twice, so that its end runs into its beginning */
function ringFilter(data, rate, type, f, q, db = 0) {
  const w = TAU * Math.min(f, rate * 0.45) / rate, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = 10 ** (db / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'peak') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a1 = -2 * c; a2 = 1 - a / A; }
  else if (type === 'band') { b0 = a; b1 = 0; b2 = -a; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  else { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + a; a1 = -2 * c; a2 = 1 - a; }
  const out = new Float32Array(data.length), n = data.length;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const x = data[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y;
  }
  return out;
}
/** The echo in a pipe, `ms` there and back, `r` of it left (minus: the open end turns it over) and duller every time */
function ringPipe(data, rate, ms, r, dull) {
  const n = data.length, y = Float32Array.from(data), d = Math.max(1, Math.round(ms / 1000 * rate)), k = 1 - Math.exp(-TAU * dull / rate);
  let low = 0; // (carried over the seam)
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) { low += (y[(i - d + n * 8) % n] - low) * k; y[i] = data[i] + r * low; }
  }
  return y;
}
function level(data, rms, ceiling = 0.95) {
  let mean = 0, energy = 0, peak = 0;
  for (const v of data) mean += v;
  mean /= data.length;
  for (let i = 0; i < data.length; i++) { data[i] -= mean; energy += data[i] ** 2; peak = Math.max(peak, Math.abs(data[i])); }
  const k = Math.min(rms / Math.max(1e-6, Math.sqrt(energy / data.length)), ceiling / Math.max(1e-6, peak));
  for (let i = 0; i < data.length; i++) data[i] *= k;
  return data;
}

/** One loop at `rpm`: { exhaust, works } (Float32Array): what comes out at the back, and the clatter of the engine itself */
export function engineLoop(E, rpm, rate) {
  const n = Math.round(CYCLES * 120 / rpm * rate), gas = new Float32Array(n), works = new Float32Array(n), interval = n / (CYCLES * E.cylinders);
  const who = sequence(E.seed), rand = sequence(E.seed ^ 0x65786861), slow = Math.min(1, E.rpm[0] * 1.15 / rpm);
  const strong = E.ways.map(() => 1 + (who() - 0.5) * 2 * E.uneven), rise = 0.0004 * rate, fall = E.pulse / 1000 * rate, long = Math.round(fall * 7), hit = Math.round(0.006 * rate);
  for (let f = 0; f < CYCLES * E.cylinders; f++) {
    const c = f % E.cylinders;
    // (idling no two firings are alike; at speed they even out)
    const power = strong[c] * (1 + (who() - 0.5) * (0.12 + 0.3 * slow)), at = (f + (who() - 0.5) * 0.05 * slow) * interval, start = Math.round(at + E.ways[c] / 1000 * rate);
    let air = 0;
    for (let i = 0; i < long; i++) {
      const up = 1 - Math.exp(-i / rise), t = i / fall;
      air += (rand() * 2 - 1 - air) * 0.45;
      gas[(start + i + n) % n] += power * up * ((1 - t * 0.62) * Math.exp(-t) + air * E.hiss * Math.exp(-t * 0.55));
    }
    // the knock of the burning diesel, and the valves a little later
    const knock = E.knock * (0.55 + who() * 0.9), tick = E.tick * (0.5 + who() * 0.7), late = Math.round(at + interval * 0.46);
    for (let i = 0; i < hit; i++) {
      const s = i / rate, w = rand() * 2 - 1;
      works[(Math.round(at) + i + n) % n] += knock * (w * Math.exp(-s / 0.0009) + 0.8 * Math.sin(TAU * 1750 * s) * Math.exp(-s / 0.0014) + 0.45 * Math.sin(TAU * 3150 * s) * Math.exp(-s / 0.0009));
      works[(late + i + n) % n] += tick * (w * 0.7 + Math.sin(TAU * 4100 * s) * 0.5) * Math.exp(-s / 0.0005);
    }
  }
  let y = ringPipe(gas, rate, E.short[0], E.short[1], 2600);
  y = ringPipe(y, rate, E.pipe[0], E.pipe[1], 900);
  y = ringFilter(y, rate, 'peak', E.body[0], 1.1, E.body[1]);
  // (the lowest of a big diesel is only a rumble no small loudspeaker gives back: the ear hears it in the overtones)
  if (E.edge) { let low = 0; const k = 1 - Math.exp(-TAU * 70 / rate); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { low += (y[i] - low) * k; if (pass) y[i] -= low * 0.75; } }
  // (the silencer lets the edge of the pulses through, much quieter)
  const dull = ringFilter(y, rate, 'low', E.muffle, 0.7);
  for (let i = 0; i < n; i++) y[i] = dull[i] + (E.edge ?? 0.12) * y[i];
  return { exhaust: level(y, 0.24), works: level(works, 0.14, 0.9) };
}

/** An engine's loops as audio buffers: { spec, speeds, exhaust: [3 buffers], works } */
export function engineBuffers(context, id) {
  const E = ENGINES[id], rate = Math.max(22050, Math.round(context.sampleRate / 2)), speeds = bankSpeeds(E);
  const buffer = (data) => { const b = context.createBuffer(1, data.length, rate); b.getChannelData(0).set(data); return b; };
  const loops = speeds.map((rpm) => engineLoop(E, rpm, rate));
  return { spec: E, speeds, exhaust: loops.map((l) => buffer(l.exhaust)), works: buffer(loops[0].works) };
}

/** How loud each of the three loops is at `rpm` (equal power between two neighbours) */
export function bankLevels(speeds, rpm, out = [0, 0, 0]) {
  const [a, b, c] = speeds, part = (lo, hi) => { const k = Math.min(1, Math.max(0, Math.log(rpm / lo) / Math.log(hi / lo))); return k * k * (3 - 2 * k) * Math.PI / 2; };
  const low = part(a, b), high = part(b, c);
  out[0] = Math.cos(low); out[1] = Math.sin(low) * Math.cos(high); out[2] = Math.sin(high);
  return out;
}

/** What a vehicle of the traffic has under its bonnet */
export const engineOf = (v) => (v.bus ? 'bus' : v.bodyType === 'truck' ? 'truck' : v.isElectric ? 'electric' : v.bodyType === 't3' ? 't3' : v.isSUV ? 'suv' : v.bodyType === 'hatch' ? 'hatch' : 'sedan');
/** ... and what the player drives: `body` as js/gta-takeover.js has it (null: the VW T3) */
export const engineOfBody = (body, electric = false) => (electric ? 'electric' : !body ? 't3' : body.kind === 'bus' ? 'bus' : body.kind === 'quad' ? 'quad' : body.kind === 'plough' ? 'truck' : body.v ? engineOf({ ...body.v, bodyType: body.bodyType || body.v.bodyType }) : engineOf({ bodyType: body.bodyType, isSUV: body.bodyType === 'suv' }));
