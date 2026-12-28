import { ENGINES, bankLevels, engineBuffers } from './audio-engines.js';

// Shared procedural audio and continuously running, mono vehicle voices. Spatial placement and overall mixing
// belong to the caller; every source and processing node created by a voice is released by dispose().

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Movement and tone controls only need one value per audio block. Set every parameter on these nodes:
// even an unused a-rate parameter can make the browser recalculate spatial/filter math for every sample.
// Oscillator modulation and gain envelopes keep their default audio rate.
export function setControlRate(...parameters) {
  for (const parameter of parameters) {
    if (parameter?.automationRate !== undefined) parameter.automationRate = 'k-rate';
  }
}

function randomSequence(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function normalizeLoop(buffer, rms, ceiling = 0.9) {
  const data = buffer.getChannelData(0);
  let mean = 0;
  for (let i = 0; i < data.length; i++) mean += data[i];
  mean /= data.length;
  let energy = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] -= mean;
    energy += data[i] * data[i];
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const scale = Math.min(ceiling / Math.max(peak, 0.0001), rms / Math.max(Math.sqrt(energy / data.length), 0.0001));
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return buffer;
}

function rotorBuffers(context) {
  const rate = context.sampleRate;
  const revolutions = 16, blades = 4, revolutionsPerSecond = 5.2;
  const length = Math.round(rate * revolutions / revolutionsPerSecond);
  const rotor = context.createBuffer(1, length, rate);
  const envelope = context.createBuffer(1, length, rate);
  const data = rotor.getChannelData(0), modulation = envelope.getChannelData(0);
  const random = randomSequence(0x726f746f);
  const strengths = [1, 0.73, 0.96, 0.76];
  const interval = length / (revolutions * blades);
  for (let blade = 0; blade < revolutions * blades; blade++) {
    let index = Math.round((blade + (random() - 0.5) * 0.012) * interval);
    index = (index + length) % length;
    const strength = strengths[blade % blades] * (0.94 + random() * 0.12);
    let turbulence = 0;
    for (let i = 0; i < rate * 0.085; i++) {
      const t = i / rate;
      turbulence += (random() * 2 - 1 - turbulence) * 0.24;
      const attack = 1 - Math.exp(-t / 0.0003);
      const pressure = (1 - t / 0.0032) * Math.exp(-t / 0.0032);
      const body = Math.sin(t * 2 * Math.PI * 52) * Math.exp(-t / 0.021) * 0.32;
      // A compact pressure pulse and low body give each blade weight; most wash is a separate modulated layer.
      const slapTime = t - 0.005;
      const slap = slapTime > 0 ? (1 - slapTime / 0.0008) * Math.exp(-slapTime / 0.0008) * 0.24 : 0;
      const wash = attack * Math.exp(-t / 0.016);
      data[index] += strength * (pressure * attack + body + slap + turbulence * wash * 0.42);
      modulation[index] += strength * wash;
      if (++index === length) index = 0;
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, modulation[i]);
  for (let i = 0; i < length; i++) modulation[i] /= peak;
  return { rotor: normalizeLoop(rotor, 0.29), envelope };
}

function turbineBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.round(rate * 2), rate);
  const data = buffer.getChannelData(0), random = randomSequence(0x74757262);
  let lowNoise = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const white = random() * 2 - 1;
    lowNoise += (white - lowNoise) * 0.18;
    // Two close turbine tones beat gently above the gearbox. Integer cycles and periodic phase modulation
    // wrap continuously; baking them once avoids a stack of oscillators for every helicopter voice.
    const flutter = Math.sin(2 * Math.PI * 23 * t) * 0.12;
    data[i] = Math.sin(2 * Math.PI * 1580 * t + flutter) * 0.30
      + Math.sin(2 * Math.PI * 1593 * t - flutter) * 0.24
      + Math.sin(2 * Math.PI * 3160 * t + flutter * 2) * 0.12
      + Math.sin(2 * Math.PI * 790 * t) * 0.08 + (white - lowNoise) * 0.25;
  }
  return normalizeLoop(buffer, 0.22, 0.8);
}

function ratchetBuffer(context) {
  const rate = context.sampleRate;
  const length = Math.round(rate * 2);
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const random = randomSequence(0x7061776c);
  const teeth = 120; // Reference: sixty pawl contacts per second.
  for (let tooth = 0; tooth < teeth; tooth++) {
    let index = Math.round((tooth + (random() - 0.5) * 0.06) / teeth * length);
    index = (index + length) % length;
    const strength = (tooth % 3 ? 0.78 : 1) * (0.92 + random() * 0.16);
    for (let i = 0; i < rate * 0.004; i++) {
      const t = i / rate;
      // Let the hub filter provide the resonance: faster clicks should not become a high-pitched whine.
      const impact = Math.exp(-t / 0.00025) - 0.25 * Math.exp(-t / 0.001);
      const click = impact + (random() * 2 - 1) * Math.exp(-t / 0.0007) * 0.7;
      data[index] += click * strength * (1 - Math.exp(-t / 0.00008));
      if (++index === length) index = 0;
    }
  }
  return normalizeLoop(buffer, 0.15, 0.85);
}

function chainBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate, rate); // One crank revolution at 60 rpm.
  const data = buffer.getChannelData(0);
  const random = randomSequence(0x63686169);
  const teeth = 48;
  for (let tooth = 0; tooth < teeth; tooth++) {
    // Alternating links, with two gentle, slightly unequal power strokes per crank revolution.
    const phase = tooth / teeth * Math.PI * 2;
    const effort = 0.72 - Math.cos(phase * 2) * 0.18 + Math.sin(phase) * 0.06;
    const strength = effort * (tooth % 2 ? 0.88 : 1) * (0.92 + random() * 0.16);
    let index = Math.round(tooth / teeth * data.length);
    let previous = 0;
    for (let i = 0; i < rate * 0.012; i++) {
      const t = i / rate;
      const noise = random() * 2 - 1;
      const friction = noise - previous * 0.65;
      previous = noise;
      data[index] += friction * strength * (1 - Math.exp(-t / 0.0003)) * Math.exp(-t / 0.0024);
      if (++index === data.length) index = 0;
    }
  }
  return normalizeLoop(buffer, 0.16, 0.8);
}

// The European two-tone horn ("Tatü-Tata"): the pitch alternates between two tones a fourth apart, holding each
// for half a cycle. A square wave with Lanczos-smoothed harmonics (no Gibbs overshoot) steps the pitch.
function twoToneWave(context) {
  const N = 31, real = new Float32Array(N + 1), imaginary = new Float32Array(N + 1);
  for (let k = 1; k <= N; k += 2) {
    const sigma = Math.sin(Math.PI * k / (N + 1)) / (Math.PI * k / (N + 1));
    imaginary[k] = (4 / (Math.PI * k)) * sigma;
  }
  return context.createPeriodicWave(real, imaginary);
}

function sirenSweepWave(context) {
  const real = new Float32Array(25), imaginary = new Float32Array(25);
  // Electronic wail/yelp circuits use a nearly triangular control voltage, with softened turning points.
  for (let harmonic = 1; harmonic < real.length; harmonic++) {
    for (let i = 0; i < 512; i++) {
      const phase = i / 512;
      const ramp = phase < 0.46 ? phase / 0.46 : (1 - phase) / 0.54;
      const triangle = 2 * ramp - 1;
      const value = triangle * 0.88 + Math.sin(triangle * Math.PI / 2) * 0.12;
      real[harmonic] += value * Math.cos(2 * Math.PI * harmonic * phase) / 256;
      imaginary[harmonic] += value * Math.sin(2 * Math.PI * harmonic * phase) / 256;
    }
  }
  return context.createPeriodicWave(real, imaginary);
}

/** An engine's loops (js/audio-engines.js), made when they are first needed: 5 to 15 ms each */
export function engineSound(context, resources, id) {
  if (!resources.engines.has(id)) resources.engines.set(id, engineBuffers(context, id));
  return resources.engines.get(id);
}
// (the harder it pulls, the more the peaks of the pulses are pressed flat: overtones that a louder loop alone has not)
let pressCurve = null;
function press() {
  if (!pressCurve) { pressCurve = new Float32Array(257); for (let i = 0; i < 257; i++) pressCurve[i] = Math.tanh((i / 128 - 1) * 1.6); }
  return pressCurve;
}

export function createSynthResources(context) {
  const sampleRate = context.sampleRate;
  const noise = context.createBuffer(1, Math.round(sampleRate * 2), sampleRate);
  const samples = noise.getChannelData(0);
  const random = randomSequence(0x6e796361);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;

  // Warm each filter with one complete cycle before writing. Its state then wraps with the buffer, so the loop
  // boundary is an ordinary noise sample transition rather than a restart of the filter or an amplitude fade.
  const coefficient = Math.exp(-2 * Math.PI * 7000 / sampleRate);
  for (let pass = 0; pass < 2; pass++) {
    let previous = 0;
    for (let i = 0; i < samples.length; i++) previous += (samples[i] - previous) * (1 - coefficient);
    for (let i = 0; i < samples.length; i++) {
      previous += (samples[i] - previous) * (1 - coefficient);
      samples[i] = previous;
    }
  }
  let mean = 0;
  for (let i = 0; i < samples.length; i++) mean += samples[i];
  mean /= samples.length;
  let peak = 0;
  let energy = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] -= mean;
    peak = Math.max(peak, Math.abs(samples[i]));
    energy += samples[i] * samples[i];
  }
  const scale = Math.min(0.95 / peak, 0.30 / Math.sqrt(energy / samples.length));
  for (let i = 0; i < samples.length; i++) samples[i] *= scale;

  const impulse = context.createBuffer(2, Math.round(sampleRate * 0.7), sampleRate);
  const reflections = [0.017, 0.034, 0.061, 0.097, 0.153, 0.231];
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    const rand = randomSequence(0x626c6f63 + channel * 7919);
    let filtered = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sampleRate;
      filtered += (rand() * 2 - 1 - filtered) * 0.35;
      const fadeIn = clamp((t - 0.012) / 0.035, 0, 1);
      const fadeOut = Math.min(1, (data.length - 1 - i) / (sampleRate * 0.04));
      data[i] = filtered * Math.exp(-t / 0.13) * fadeIn * fadeOut * 0.012;
    }
    for (let tap = 0; tap < reflections.length; tap++) {
      const start = Math.round((reflections[tap] + channel * (tap % 2 ? -0.0011 : 0.0017)) * sampleRate);
      const width = Math.round(sampleRate * (0.0008 + tap * 0.0002));
      const amplitude = 0.30 * Math.exp(-tap * 0.48);
      for (let i = 0; i < width; i++) {
        data[start + i] += (rand() * 2 - 1) * Math.sin(Math.PI * i / width) * amplitude;
      }
    }
  }

  const wave = (harmonics) => context.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics));
  const helicopter = rotorBuffers(context);
  return {
    noise,
    impulse,
    engines: new Map(), // (id → its loops: engineSound)
    rotor: helicopter.rotor,
    rotorEnvelope: helicopter.envelope,
    turbine: turbineBuffer(context),
    ratchet: ratchetBuffer(context),
    chain: chainBuffer(context),
    sirenWave: wave([0, 1, 0.13, 0.29, 0.055, 0.11, 0.025, 0.045, 0.012, 0.018]),
    sirenSweep: sirenSweepWave(context),
    sirenTwoTone: twoToneWave(context),
    voiceSerial: 0
  };
}

// Keep only meaningful target changes. Replacing future events bounds the scheduling horizon; setTargetAtTime
// starts from the value reached by the preceding ramp, including when an update interrupts that ramp.
// Bring a future target forward even if its value is unchanged (for example, when a shift is interrupted).
function smoothParameter(parameter, timeConstant = 0.07, epsilon = 0.0001, snapInitial = false) {
  let target = NaN, scheduledTime = -Infinity;
  return (value, now, smoothing = timeConstant) => {
    if (Math.abs(value - target) < epsilon && now >= scheduledTime) return;
    parameter.cancelScheduledValues(now);
    if (snapInitial && Number.isNaN(target)) parameter.setValueAtTime(value, now);
    else parameter.setTargetAtTime(value, now, smoothing);
    target = value;
    scheduledTime = now;
  };
}

export function createMotorVoice(context, resources, kind, output) {
  if (!ENGINES[kind] && !['electric', 'helicopter', 'cyclist', 'siren'].includes(kind)) {
    throw new RangeError(`Unknown motor voice: ${kind}`);
  }
  const nodes = [];
  const sources = [];
  const serial = resources.voiceSerial = (resources.voiceSerial || 0) + 1;
  let disposed = false, revs = 0, left = 1;
  let lastSeed = NaN;
  let variation = 0.5;
  const own = (node) => { nodes.push(node); return node; };
  const gain = (value = 0) => {
    const node = own(context.createGain());
    node.gain.value = value;
    return node;
  };
  const filter = (type, frequency, q = 0.7) => {
    const node = own(context.createBiquadFilter());
    setControlRate(node.frequency, node.detune, node.Q, node.gain);
    node.type = type;
    node.frequency.value = Math.min(frequency, context.sampleRate * 0.45);
    node.Q.value = q;
    return node;
  };
  const oscillator = (type, frequency) => {
    const node = own(context.createOscillator());
    if (typeof type === 'string') node.type = type;
    else node.setPeriodicWave(type);
    node.frequency.value = frequency;
    sources.push(node);
    return node;
  };
  const loop = (buffer = resources.noise) => {
    const node = own(context.createBufferSource());
    node.buffer = buffer;
    node.loop = true;
    sources.push(node);
    return node;
  };
  const mix = gain();
  mix.channelCount = 1;
  mix.channelCountMode = 'explicit';
  mix.connect(output);
  let render;

  if (ENGINES[kind]) {
    // The snow groomer: a diesel through a hydrostatic drive, so its revs follow the throttle (and the grade), not the
    // track speed, and it never shifts
    const snowcat = kind === 'snowcat', sound = engineSound(context, resources, kind), E = sound.spec, [idle, most] = E.rpm;
    let gear = 0, rpm = idle, throttle = 0, previousTime = -1, gearLock = 0, shiftUntil = 0, wobble = serial * 1.7;
    const heavy = E.knock > 0.5, drive = gain(0.5), shaper = own(context.createWaveShaper()), exhaustFilter = filter('lowpass', 500, 0.65), exhaustGain = gain();
    shaper.curve = press();
    const banks = sound.exhaust.map((b) => { const source = loop(b), g = gain(); source.connect(g).connect(drive); return { rate: smoothParameter(source.playbackRate, 0.03, 0.0004, true), level: smoothParameter(g.gain, 0.06, 0.0005, true) }; });
    drive.connect(shaper).connect(exhaustFilter).connect(exhaustGain).connect(mix);
    // the growl of the air going in, with the throttle open
    const intakeFilter = filter('bandpass', E.intake, 1.1), intakeGain = gain();
    shaper.connect(intakeFilter).connect(intakeGain).connect(mix);
    const works = loop(sound.works), worksFilter = filter('bandpass', heavy ? 1900 : 2300, 0.4), worksGain = gain();
    works.connect(worksFilter).connect(worksGain).connect(mix);
    const road = loop(), roadHighpass = filter('highpass', 120, 0.5), roadLowpass = filter('lowpass', 1400, 0.5), roadGain = gain();
    road.connect(roadHighpass).connect(roadLowpass).connect(roadGain).connect(mix);
    let turboPitch = null, turboLevel = null;
    if (E.turbo) { const whistle = oscillator('sine', 2500), g = gain(); whistle.connect(g).connect(mix); turboPitch = smoothParameter(whistle.frequency, 0.35, 2); turboLevel = smoothParameter(g.gain, 0.3, 0.00005); }
    const driveLevel = smoothParameter(drive.gain, 0.06, 0.002), worksRate = smoothParameter(works.playbackRate, 0.03, 0.0005, true), worksLevel = smoothParameter(worksGain.gain, 0.09);
    const exhaustCutoff = smoothParameter(exhaustFilter.frequency, 0.06, 1), exhaustLevel = smoothParameter(exhaustGain.gain, 0.05), intakeLevel = smoothParameter(intakeGain.gain, 0.05);
    const roadLevel = smoothParameter(roadGain.gain, 0.18), roadFrequency = smoothParameter(roadLowpass.frequency, 0.18, 1), noiseRate = smoothParameter(road.playbackRate, 0.12, 0.001);
    const mixOf = [0, 0, 0], ratios = E.ratios;
    render = (speed, load, doppler, now) => {
      const first = previousTime < 0, dt = first ? 0.1 : clamp(now - previousTime, 0, 0.5);
      previousTime = now;
      throttle = first ? load : throttle + (load - throttle) * (1 - Math.exp(-dt / (load > throttle ? 0.1 : 0.22)));
      const shiftRPM = E.shift[0] + throttle * E.shift[1];
      let shifted = 0;
      if (snowcat) gear = 0;
      else if (speed < 0.6) { gear = 0; gearLock = shiftUntil = 0; } // (a fresh launch starts in first at once, even after a hard stop from top gear)
      else if (first) { while (gear < ratios.length - 1 && speed * ratios[gear] > shiftRPM) gear++; }
      else if (now >= gearLock) {
        const was = gear, wheel = speed * ratios[gear];
        if (gear < ratios.length - 1 && wheel > shiftRPM) gear++;
        else if (gear > 0 && speed * ratios[gear - 1] < shiftRPM * 0.82 && (wheel < idle * 1.65 || (throttle > 0.65 && wheel < shiftRPM * 0.55))) gear--;
        if (gear !== was) { shifted = gear - was; gearLock = now + 0.45 + E.clutch * 1.4; shiftUntil = now + E.clutch; }
      }
      // Coupled to the wheels, slipping clutch or converter as it pulls away; coasting it brakes and does not fall to idling
      const slip = throttle * (most - idle) * 0.3 * Math.max(0.1, 1 - speed / 14), coupled = Math.max(idle, speed * ratios[gear]) + slip;
      const target = snowcat ? clamp(idle + 180 + throttle * 1350 + speed * 45, idle, most) : clamp(coupled, idle, most);
      rpm = first ? target : rpm + (target - rpm) * (1 - Math.exp(-dt / (now < shiftUntil ? 0.1 : target > rpm ? 0.1 : 0.12)));
      // (never quite steady, least of all idling)
      wobble += dt;
      const calm = idle / rpm, hunt = 1 + (0.013 * Math.sin(wobble * 2.3) + 0.009 * Math.sin(wobble * 5.9 + 1)) * calm;
      const turning = rpm * hunt * (0.98 + variation * 0.04) * doppler, effort = Math.min(1, throttle + speed * 0.004), rolling = Math.min(1.35, speed / 28), high = clamp((rpm - idle) / (most - idle), 0, 1);
      revs = high;
      bankLevels(sound.speeds, rpm, mixOf);
      banks.forEach((b, i) => { b.rate(turning / sound.speeds[i], now); b.level(mixOf[i], now); });
      worksRate(turning / sound.speeds[0], now);
      const open = (pull, at, soft) => {
        driveLevel(0.42 + pull * 0.95 + high * 0.15, at, soft);
        exhaustCutoff((E.muffle * 0.75 + rpm * (heavy ? 0.3 : 0.2) + pull * E.muffle * 1.7) * doppler, at, soft);
        exhaustLevel(E.level * (0.2 + 0.03 * high), at, soft);
        intakeLevel(E.level * pull * pull * (0.06 + 0.16 * high), at, soft);
      };
      // (the clutch: off the throttle at once and back on when the gear is in, both on the audio's clock)
      if (shifted) open(Math.min(effort, 0.05), now, 0.02);
      open(effort, Math.max(now, shiftUntil), now < shiftUntil ? 0.06 : undefined);
      worksLevel(E.level * (heavy ? 0.13 + effort * 0.12 : 0.028 + effort * 0.03 + high * 0.03), now);
      turboPitch?.((1900 + 5200 * high * (0.55 + 0.45 * throttle)) * doppler, now);
      turboLevel?.(E.turbo * 0.007 * high * (0.2 + 0.8 * throttle), now);
      // the tyres: with the speed, not with the throttle
      roadLevel(Math.pow(rolling, 1.25) * (heavy ? 0.16 : 0.11), now);
      roadFrequency((900 + Math.min(1, rolling) * 1000) * doppler, now);
      noiseRate(doppler * (0.96 + variation * 0.08), now);
    };
  } else if (kind === 'electric') {
    // A van without an engine (js/kia-pv5.js): the tyres, and the motor's thin whine rising with the speed, a little
    // stronger under load; standing it is silent
    const road = loop(), roadHighpass = filter('highpass', 120, 0.5), roadLowpass = filter('lowpass', 1400, 0.5), roadGain = gain();
    road.connect(roadHighpass).connect(roadLowpass).connect(roadGain).connect(mix);
    const whine = oscillator('sine', 200), over = oscillator('sine', 400), overGain = gain(0.35), whineGain = gain();
    whine.connect(whineGain);
    over.connect(overGain).connect(whineGain);
    whineGain.connect(mix);
    const roadLevel = smoothParameter(roadGain.gain, 0.18), roadFrequency = smoothParameter(roadLowpass.frequency, 0.18, 1), noiseRate = smoothParameter(road.playbackRate, 0.12, 0.001);
    const pitch = smoothParameter(whine.frequency, 0.08, 0.5), overPitch = smoothParameter(over.frequency, 0.08, 0.5), whineLevel = smoothParameter(whineGain.gain, 0.09);
    render = (speed, load, doppler, now) => {
      const rolling = Math.min(1.35, speed / 28), moving = Math.min(1, speed / 1.5), hz = (180 + speed * 46) * (0.98 + variation * 0.04) * doppler;
      pitch(hz, now);
      overPitch(hz * 2.51, now);
      whineLevel(moving * (0.006 + load * 0.02) * (1 - 0.5 * Math.min(1, speed / 30)), now);
      roadLevel(Math.pow(rolling, 1.25) * 0.11 + moving * 0.004, now);
      roadFrequency((900 + Math.min(1, rolling) * 1000) * doppler, now);
      noiseRate(doppler * (0.96 + variation * 0.08), now);
    };
  } else if (kind === 'helicopter') {
    const rotor = loop(resources.rotor);
    const rotorFilter = filter('lowpass', 1500, 0.5);
    const rotorGain = gain();
    rotor.connect(rotorFilter).connect(rotorGain).connect(mix);
    const air = loop();
    const washFilter = filter('lowpass', 1400, 0.5);
    const washGain = gain();
    air.connect(washFilter).connect(washGain).connect(mix);
    const bladeEnvelope = loop(resources.rotorEnvelope);
    const bladeDepth = gain();
    bladeEnvelope.connect(bladeDepth).connect(washGain.gain);
    const turbine = loop(resources.turbine);
    const turbineFilter = filter('bandpass', 2400, 0.55);
    const turbineGain = gain();
    turbine.connect(turbineFilter).connect(turbineGain).connect(mix);
    const rotorRate = smoothParameter(rotor.playbackRate, 0.30, 0.0004, true);
    const envelopeRate = smoothParameter(bladeEnvelope.playbackRate, 0.30, 0.0004, true);
    const rotorLevel = smoothParameter(rotorGain.gain, 0.22);
    const rotorCutoff = smoothParameter(rotorFilter.frequency, 0.22, 1);
    const washLevel = smoothParameter(washGain.gain, 0.22);
    const bladeLevel = smoothParameter(bladeDepth.gain, 0.22);
    const washCutoff = smoothParameter(washFilter.frequency, 0.25, 1);
    const turbineFrequency = smoothParameter(turbineFilter.frequency, 0.25, 1);
    const turbineLevel = smoothParameter(turbineGain.gain, 0.22);
    const turbineRate = smoothParameter(turbine.playbackRate, 0.4, 0.0005, true);
    const noiseRate = smoothParameter(air.playbackRate, 0.15, 0.001);
    render = (speed, load, doppler, now, verticalSpeed) => {
      const flight = Math.min(1, speed / 40);
      const descent = clamp(-verticalSpeed / 10, 0, 1) * Math.min(1, speed / 10) * (1 - flight * 0.6);
      // A governed rotor changes speed very little: collective/forward flight primarily strengthen the blade slap
      // and turbulent wash. The pressure loop and its noise envelope share the same phase and playback rate.
      const rate = (0.994 + variation * 0.012 - load * 0.012 + flight * 0.004) * doppler;
      rotorRate(rate, now);
      envelopeRate(rate, now);
      rotorLevel(0.32 + load * 0.18 + descent * 0.12 + flight * 0.025, now);
      rotorCutoff((1150 + load * 700 + descent * 1800) * doppler, now);
      washLevel(0.022 + load * 0.025, now);
      bladeLevel(0.18 + load * 0.25 + descent * 0.25, now);
      washCutoff((800 + load * 650 + flight * 900) * doppler, now);
      turbineFrequency((2000 + load * 900) * doppler, now);
      turbineLevel(0.055 + load * 0.055, now);
      turbineRate((0.92 + load * 0.16) * doppler, now);
      noiseRate(doppler, now);
    };
  } else if (kind === 'cyclist') {
    const road = loop();
    const tireHighpass = filter('highpass', 110, 0.6);
    const tireFilter = filter('lowpass', 1400, 0.65);
    const tireGain = gain();
    road.connect(tireHighpass).connect(tireFilter).connect(tireGain).connect(mix);
    const ratchet = loop(resources.ratchet);
    const ratchetFilter = filter('bandpass', 2600, 1);
    const ratchetGain = gain();
    ratchet.connect(ratchetFilter).connect(ratchetGain).connect(mix);
    const chain = loop(resources.chain);
    const chainFilter = filter('bandpass', 1900, 0.65);
    const chainGain = gain();
    chain.connect(chainFilter).connect(chainGain).connect(mix);
    const tireLevel = smoothParameter(tireGain.gain, 0.15);
    const tireFrequency = smoothParameter(tireFilter.frequency, 0.15, 1);
    const ratchetLevel = smoothParameter(ratchetGain.gain, 0.035);
    const ratchetRate = smoothParameter(ratchet.playbackRate, 0.05, 0.001, true);
    const ratchetFrequency = smoothParameter(ratchetFilter.frequency, 0.15, 1);
    const chainLevel = smoothParameter(chainGain.gain, 0.05);
    const chainRate = smoothParameter(chain.playbackRate, 0.05, 0.001, true);
    const chainFrequency = smoothParameter(chainFilter.frequency, 0.15, 1);
    const noiseRate = smoothParameter(road.playbackRate, 0.12, 0.001);
    render = (speed, load, doppler, now) => {
      const movement = Math.min(1.25, speed / 12);
      const rolling = Math.min(1, speed / 2);
      const pedaling = load > 0 ? 1 : 0;
      tireLevel(Math.pow(movement, 1.35) * 0.05, now);
      tireFrequency((650 + Math.min(1, movement) * 850) * doppler, now);
      // Even light pedaling engages the freewheel. Coasting clicks stand out above the quieter loaded chain.
      ratchetLevel(rolling * (1 - pedaling) * 0.38, now);
      ratchetRate(Math.max(0.01, speed * 24 / (2 * Math.PI * 0.35 * 60)) * doppler, now);
      ratchetFrequency(2600 * (0.97 + variation * 0.06) * doppler, now);
      chainLevel(rolling * pedaling * (0.02 + Math.sqrt(load) * 0.04), now);
      // Match the controller's 35 cm wheels and 3.2 wheel revolutions per crank revolution.
      chainRate(Math.max(0.01, speed / (2 * Math.PI * 0.35 * 3.2)) * doppler, now);
      chainFrequency((1700 + load * 600) * doppler, now);
      noiseRate((0.9 + Math.min(1, movement) * 0.2) * doppler, now);
    };
  } else {
    // Swiss / European emergency vehicles: the two-tone horn (Wechselklang), about 440 and 587 Hz (a¹–d², a fourth),
    // 0.65 s each; a horn-like reed timbre (the siren wave through a horn body resonance)
    const LOW = 440, HIGH = 587, CYCLE = 1.3;
    const siren = oscillator(resources.sirenWave, (LOW + HIGH) / 2);
    const highpass = filter('highpass', 260, 0.7);
    const hornBody = filter('peaking', 1250, 1.2);
    hornBody.gain.value = 4.5;
    const hornFilter = filter('lowpass', 3600, 0.65);
    const sirenGain = gain();
    siren.connect(highpass).connect(hornBody).connect(hornFilter).connect(sirenGain).connect(mix);
    const step = oscillator(resources.sirenTwoTone, 1 / CYCLE);
    const stepDepth = gain();
    step.connect(stepDepth).connect(siren.frequency);
    const sirenFrequency = smoothParameter(siren.frequency, 0.09, 0.1);
    const stepFrequency = smoothParameter(step.frequency, 0.035, 0.002, true);
    const stepRange = smoothParameter(stepDepth.gain, 0.09, 0.1);
    const sirenLevel = smoothParameter(sirenGain.gain, 0.10);
    const sirenCutoff = smoothParameter(hornFilter.frequency, 0.12, 1);
    const hornFrequency = smoothParameter(hornBody.frequency, 0.12, 1);
    render = (speed, load, doppler, now) => {
      // Doppler shifts both tones and the cadence; units differ slightly from car to car
      const pitch = (0.985 + variation * 0.03) * doppler;
      sirenFrequency((LOW + HIGH) / 2 * pitch, now);
      stepRange((HIGH - LOW) / 2 * pitch, now);
      stepFrequency((0.96 + variation * 0.08) / CYCLE * doppler, now);
      sirenLevel(0.1, now);
      sirenCutoff(3600 * doppler, now);
      hornFrequency(1250 * doppler, now);
    };
  }

  function update({ speed = 0, load = 0, doppler = 1, seed = 0, verticalSpeed = 0 } = {}, now = context.currentTime) {
    if (disposed) return;
    const safeSeed = Number.isFinite(seed) ? seed : 0;
    if (safeSeed !== lastSeed) {
      const hash = Math.sin((safeSeed % 1048576) * 12.9898 + 78.233) * 43758.5453;
      variation = hash - Math.floor(hash);
      lastSeed = safeSeed;
    }
    const time = Math.max(context.currentTime, Number.isFinite(now) ? now : context.currentTime);
    render(
      Number.isFinite(speed) ? Math.min(Math.abs(speed), 100) : 0,
      Number.isFinite(load) ? clamp(load, 0, 1) : 0,
      Number.isFinite(doppler) ? clamp(doppler, 0.5, 2) : 1,
      time,
      Number.isFinite(verticalSpeed) ? clamp(verticalSpeed, -30, 30) : 0
    );
  }

  const startTime = context.currentTime;
  mix.gain.setTargetAtTime(1, startTime, 0.04);
  for (const source of sources) {
    if (source.buffer) source.start(startTime, ((serial * 0.61803398875) % 1) * source.buffer.duration);
    else source.start(startTime);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const source of sources) source.stop();
    for (const node of nodes) node.disconnect();
  }

  /** How much of it is left beside a recording (js/audio-effects.js recordingOf) */
  function duck(share, now = context.currentTime) {
    if (disposed || Math.abs(share - left) < 0.01) return;
    left = share;
    mix.gain.cancelScheduledValues(now);
    mix.gain.setTargetAtTime(share, now, 0.12);
  }

  /** `high`: how fast the engine turns, 0 idling .. 1 at the top */
  return { update, dispose, duck, get high() { return revs; } };
}
