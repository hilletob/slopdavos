// js/audio-horns.js
// The horns: recordings from freesound.org, all released into the public domain (CC0), cut in assets/sounds/horns/ to the
// attack, a stretch that can go round without a seam, and right behind it the end of the blast with its echo. The
// player's horn goes round as long as the key is held; the traffic's for as long as a driver leans on it.
// Which: the VW's is a Beetle's of 1974, the train's an SBB Re 420's whistle, the lorry's its own air horn. How the
// Parsennbahn's really sounds is not known: it has an air horn that echoes.

/** loop: s; from its end on the release is recorded; level; from: the recording's number, author and title at freesound.org */
export const HORNS = {
  t3: { loop: [0.145, 0.20859], level: 1, from: [734253, 'yfjesse', 'Car Horn (1974 Volkswagen Bug)'] },
  'car-1': { loop: [0.1385, 0.48344], level: 0.9, from: [436589, 'Julien_Matthey', 'Car Short Mini Countryman'] },
  'car-2': { loop: [0.1125, 0.16969], level: 0.9, from: [461679, '15HPanska_Ruttner_Jan', '05 Horn'] },
  quad: { loop: [0.2325, 0.40472], level: 0.9, from: [32095, 'jbum', 'jsyd_vw_horn'] },
  truck: { loop: [0.2395, 0.30962], level: 1.15, from: [174819, 'goose278', 'air horn close and loud'] },
  bus: { loop: [0.2435, 0.84625], level: 1, from: [451697, 'kyles', 'school bus truck int horn honk'] },
  train: { loop: [0.7905, 1.17544], level: 1, from: [20065, 'euroblues', 'Trainwhistle SBB Re 420'] },
  funicular: { loop: [0.1265, 0.86609], level: 1.1, from: [68999, 'guitarguy1985', 'airhorn-short'] }
};
const URL_BASE = new URL('../assets/sounds/horns/', import.meta.url);

/** Fetches and decodes them into `horns` (id → AudioBuffer); one that fails stays silent */
export async function loadHorns(context, horns) {
  await Promise.all(Object.keys(HORNS).map(async (id) => {
    try {
      const response = await fetch(new URL(`${id}.wav`, URL_BASE));
      if (response.ok) horns.set(id, await context.decodeAudioData(await response.arrayBuffer()));
    } catch { /* no horn, then */ }
  }));
}

/** Which horn a vehicle has, by its engine (js/audio-engines.js); `seed` 0–1: which of the cars' */
export const hornOf = (engine, seed = 0) => ({ t3: 't3', bus: 'bus', truck: 'truck', snowcat: 'truck', quad: 'quad', rhb: 'train' }[engine] || (seed < 0.5 ? 'car-1' : 'car-2'));

/** A horn that sounds until stop(), or for `seconds`: { stop(), dispose(), endTime }, null while it is not loaded */
export function hornVoice(context, horns, id, output, { level = 0.5, seconds = null, pitch = 1, when = 0 } = {}) {
  const buffer = horns.get(id), H = HORNS[id];
  if (!buffer) return null;
  const now = Math.max(context.currentTime, when), blast = context.createBufferSource(), a = context.createGain(), end = context.createBufferSource(), b = context.createGain();
  blast.buffer = end.buffer = buffer; blast.playbackRate.value = end.playbackRate.value = pitch;
  blast.loop = true; blast.loopStart = H.loop[0]; blast.loopEnd = H.loop[1];
  a.gain.value = level * H.level; b.gain.value = 0;
  blast.connect(a).connect(output); end.connect(b).connect(output);
  blast.start(now);
  const v = {
    endTime: Infinity, disposed: false,
    stop(at = context.currentTime) {
      if (v.endTime < Infinity) return;
      const t = Math.max(at, now + 0.12), tail = (buffer.duration - H.loop[1]) / pitch; // (a tap is a short toot, not a click)
      a.gain.setValueAtTime(level * H.level, t); a.gain.linearRampToValueAtTime(0, t + 0.02); blast.stop(t + 0.03);
      b.gain.setValueAtTime(0, t); b.gain.linearRampToValueAtTime(level * H.level, t + 0.02); end.start(t, H.loop[1]);
      v.endTime = t + tail;
    },
    dispose() {
      if (v.disposed) return;
      v.disposed = true; v.endTime = Math.min(v.endTime, context.currentTime);
      for (const s of [blast, end]) { try { s.stop(); } catch { /* never started */ } }
      for (const n of [blast, a, end, b]) n.disconnect();
    }
  };
  if (seconds) v.stop(now + seconds);
  return v;
}
