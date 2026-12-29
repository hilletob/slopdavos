// js/person-clips.js
// Motion-captured clips for the people (assets/models/person-clips.bin, tools/build-person-clips.mjs: Microsoft
// Rocketbox animations, MIT, retargeted to the 15 bones of js/pedestrians.js), played by PersonRig.setClips while a
// person stands. The gait also samples the walk, jog and sprint by foot phase.

let library = null;
// Shared by the studio and the game. Stay procedural while loading or with an older clip file.
export let gaitCycles = null;

/**
 * The clips, once (a promise): { byName: Map, idle(female), street(female), talk(female), listen(female) } — the sets are the same
 * arrays every call (PersonRig.setClips compares them)
 */
export function loadPersonClips() {
  library ??= fetch(new URL('../assets/models/person-clips.bin', import.meta.url).href)
    .then((r) => {
      if (!r.ok) throw new Error(`[person-clips] ${r.status}`);
      return r.arrayBuffer();
    })
    .then((buf) => {
      const len = new DataView(buf).getUint32(0, true);
      const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
      const start = Math.ceil((4 + len) / 4) * 4;
      const stride = header.bones * 4 + 3;
      const byName = new Map();
      for (const c of header.clips) {
        byName.set(c.name, {
          name: c.name,
          fps: c.fps || header.fps,
          frames: c.frames,
          duration: (c.frames - 1) / (c.fps || header.fps),
          data: new Int16Array(buf, start + c.offset * 2, c.frames * stride)
        });
      }
      const set = (...names) => names.map((n) => byName.get(n)).filter(Boolean);
      const cycles = ['m', 'f'].map((sex) => set(`${sex}_walk_neutral`, `${sex}_run_neutral`, `${sex}_run_fast_01`));
      if (cycles.every((group) => group.length === 3)) gaitCycles = cycles;
      const sets = {
        idle: [set('m_idle_neutral_03', 'm_idle_look_around_03', 'm_idle_scratch_head_02', 'm_idle_breathe_03'),
          set('f_idle_neutral_02', 'f_idle_look_around_01', 'f_idle_touch_hair_01', 'f_idle_breathe_02')],
        // (whoever waits or stands about with nothing in their hands: a hand on the hip, a leg shaken out, looking round)
        street: [set('m_idle_neutral_03', 'm_idle_look_around_03', 'm_idle_waiting_01', 'm_idle_waiting_02', 'm_idle_nervous_03', 'm_idle_shake_leg_01', 'm_idle_breathe_03', 'm_idle_scratch_head_02'),
          set('f_idle_neutral_02', 'f_idle_look_around_01', 'f_idle_waiting_01', 'f_idle_neutral_06', 'f_idle_neutral_09', 'f_idle_move_leg_01', 'f_idle_breathe_02', 'f_idle_touch_hair_01')],
        talk: [set('m_gestic_talk_neutral_03', 'm_gestic_talk_relaxed_01', 'm_gestic_talk_excited_01'), set('f_gestic_talk_neutral_02', 'f_gestic_talk_relaxed_01', 'f_gestic_talk_excited_01')],
        listen: [set('m_gestic_listen_neutral_02', 'm_gestic_listen_relaxed_01', 'm_gestic_laugh_low'), set('f_gestic_listen_neutral_03', 'f_gestic_listen_relaxed_01', 'f_gestic_laugh_low')]
      };
      return {
        byName,
        idle: (female) => sets.idle[female ? 1 : 0],
        street: (female) => sets.street[female ? 1 : 0],
        talk: (female) => sets.talk[female ? 1 : 0],
        listen: (female) => sets.listen[female ? 1 : 0]
      };
    });
  return library;
}
