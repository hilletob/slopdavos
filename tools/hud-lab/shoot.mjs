// tools/hud-lab/shoot.mjs
// The lab's displays as pictures and as a table, in the user's running Ardia browser (background tabs of its own; `ardia`
// CLI). A phone is emulated as one, with its touch screen and safe area. No town and no GPU: a display takes seconds.
//
//   python3 tools/serve.py 8780
//   node tools/hud-lab/shoot.mjs [--port 8780] [--only id,id,mode:car] [--devices iphone,quer,se,desktop] [--lang de,en]
//                                [--play 6] [--step 1] [--at intro] [--bg winter] [--out dir] [--no-shots] [--units]
import { execFile } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { findings } from './check.mjs';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split(/\s*--/).filter(Boolean).map((a) => { const [k, ...v] = a.split(/\s+/); return [k, v.join(' ') || true]; }));
const DEVICES = {
  iphone: { width: 390, height: 844, touch: true, safe: { top: 47, right: 0, bottom: 34, left: 0 } },
  quer: { width: 844, height: 390, touch: true, safe: { top: 0, right: 47, bottom: 21, left: 47 } },
  se: { width: 375, height: 667, touch: true, safe: { top: 0, right: 0, bottom: 0, left: 0 } },
  desktop: { width: 1440, height: 900, touch: false, safe: { top: 0, right: 0, bottom: 0, left: 0 } }
};
const PORT = args.port || 8780, OUT = args.out || join(tmpdir(), 'hud-lab');
const devices = String(args.devices || 'iphone,desktop').split(','), langs = String(args.lang || 'de').split(',');
mkdirSync(OUT, { recursive: true });
let list = args.only ? String(args.only).split(',') : null;
if (!list) {
  const { MISSIONS } = await import('../../js/missions-data.js');
  list = [...['person', 'car', 'cyclist', 'snowcat', 'helicopter'].map((m) => `mode:${m}`), ...MISSIONS.map((m) => m.id)];
}
const jobs = [];
for (const lang of langs) for (const device of devices) for (const id of list) {
  const d = DEVICES[device], q = new URLSearchParams({ hudlab: '', lang, touch: d.touch ? 1 : 0, bg: args.bg || 'winter' });
  if (id.startsWith('mode:')) q.set('mode', id.slice(5)); else { q.set('mission', id); q.set('play', args.play ?? 6); if (args.step) q.set('step', args.step); if (args.at) q.set('at', args.at); }
  jobs.push({ id, device, lang, d, url: `http://127.0.0.1:${PORT}/play.html?${q}` });
}
// (runs in Ardia's script: three tabs share the jobs of one call)
/* global withTab, sleep, __hudLab */
const SCRIPT = async (jobs, shots, base) => {
  const rows = [];
  const lane = async () => withTab(`${base}robots.txt`, async (p) => {
    for (let job; (job = jobs.shift());) {
      const { id, device, lang, d, url } = job, row = { id, device, lang };
      try {
        await p.cdp('Emulation.setDeviceMetricsOverride', { width: d.width, height: d.height, deviceScaleFactor: d.touch ? 2 : 1, mobile: d.touch });
        await p.cdp('Emulation.setTouchEmulationEnabled', { enabled: d.touch, maxTouchPoints: 5 });
        await p.cdp('Emulation.setSafeAreaInsetsOverride', { insets: d.safe });
        await p.goto(url);
        for (let i = 0; i < 150 && !(await p.evaluate(() => !!globalThis.__hudLab?.ready)); i++) await sleep(200);
        Object.assign(row, await p.evaluate((s) => (globalThis.__hudLab ? __hudLab.report([s.top, s.right, s.bottom, s.left]) : { failed: 'the stage did not open' }), d.safe));
        if (shots) row.shot = (await p.screenshot({ scale: 1 })).path;
      } catch (error) { row.failed = String(error.message || error).split('\n')[0]; }
      rows.push(row);
    }
  });
  await Promise.all([lane(), lane(), lane()]);
  return rows;
};
const run = promisify(execFile), rows = [];
while (jobs.length) {
  const part = jobs.splice(0, 24);
  const code = `return JSON.stringify(await (${SCRIPT})(${JSON.stringify(part)}, ${!args['no-shots']}, 'http://127.0.0.1:${PORT}/'))`;
  let stdout = '';
  for (let turn = 1; !stdout; turn++) {
    // (a tab let go in the middle of it: the part once more)
    try { ({ stdout } = await run('ardia', ['browse', 'script', '--close', '--timeout', '9m', '--max-output', '4000000', '-e', code], { maxBuffer: 1 << 28 })); } catch (error) { if (turn > 2) throw new Error(String(error.stderr || error.message).slice(0, 400), { cause: error }); }
  }
  const text = stdout.slice(stdout.indexOf('['), stdout.lastIndexOf(']') + 1);
  for (const row of JSON.parse(text)) {
    if (row.shot) { const to = join(OUT, `${row.id.replace(':', '-')}.${row.device}.${row.lang}.png`); copyFileSync(row.shot, to); row.shot = to; }
    rows.push(row);
    const f = row.failed ? [`FAILED ${row.failed}`] : findings(row);
    console.log(`${row.id} · ${row.device} · ${row.lang} · ${row.phase ?? ''}${row.step != null ? ` ${row.step}` : ''} · covers ${Math.round((row.covered || 0) * 100)} % · centre ${Math.round((row.centre || 0) * 100)} % · top ${row.topEnd ?? '?'}${f.length ? `\n    ${f.join('\n    ')}` : ' · ok'}`);
    if (args.units) console.log(`    ${row.units?.join('\n    ')}`);
  }
}
writeFileSync(join(OUT, 'report.json'), JSON.stringify(rows, null, 1));
console.log(`\n${rows.length} looked at, ${rows.filter((r) => r.failed || findings(r).length).length} with findings · ${OUT}`);
