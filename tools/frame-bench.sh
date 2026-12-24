#!/bin/bash
# tools/frame-bench.sh — how long a frame takes, in the user's running Ardia browser (a background tab of its own;
# `ardia` CLI): for each variant of ?qset= switches the game is loaded afresh and measured at a street of Davos Platz,
# above the Platz and in Dorf.
#   free     ms from frame to frame as the game runs (mean / 95th percentile; a 120 Hz screen allows no less than 8.3)
#   js, gpu  ms of JavaScript and from the submit to the GPU's answer, one frame at a time
# usage: npm run serve -- (or any port), then  tools/frame-bench.sh mobile|desktop [port] ['' 'framesInFlight:1' ...]
# SPOTS=street limits the places; ROOTS=1 lists the draws by system; HIDE=1 is not supported on purpose: hide by ?qset=skip:
mode=${1:-mobile}; port=${2:-8765}; shift 2 2>/dev/null || shift $#
[ $# -eq 0 ] && set -- ''
variants=$(printf '%s\n' "$@" | node -e 'console.log(JSON.stringify(require("fs").readFileSync(0,"utf8").replace(/\n$/,"").split("\n")))')
[ "$mode" = mobile ] && size='{ width: 844, height: 390 }' || size='{ width: 1728, height: 1000 }'
ardia browse script --close --timeout 9m --max-output 60000 <<EOF
const wanted = '${SPOTS:-street,platz,dorf}'.split(','), listRoots = ${ROOTS:-0}, base = 'http://127.0.0.1:$port/';
const spots = { street: null, platz: [-300, 8, 200, -544, 20, 456], dorf: [700, 20, -1350, 560, 80, -1560] };
const p = await openTab(base + 'robots.txt'); await p.cdp('Emulation.setDeviceMetricsOverride', { ...$size, deviceScaleFactor: 1, mobile: false });
const lines = [];
for (const q of $variants) {
  // (a guest's five minutes start again: the game stops after them, js/guest-gate.js)
  await p.evaluate(() => { for (const [k, v] of Object.entries({ 'start-choice': 'guest', 'guest-ms': '0', language: 'de' })) localStorage.setItem('slopdavos-' + k, v); });
  await p.goto(base + 'play.html?quality=$mode' + (q ? '&qset=' + q : ''));
  const t0 = Date.now(); let ready = false;
  while (!ready && Date.now() - t0 < 120000) { await sleep(1000); ready = await p.evaluate(() => !!globalThis.__slopdavos?.ready); }
  if (!ready) { lines.push((q || 'as is') + ': did not start: ' + await p.evaluate(() => document.getElementById('loading-status')?.textContent + ' ' + (localStorage.getItem('slopdavos-frame-error') || ''))); continue; }
  lines.push('== ' + (q || 'as is') + ', loaded in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  for (const name of wanted) {
    const v = spots[name];
    await p.evaluate((v) => { __slopdavos.time('midday'); if (v) __slopdavos.teleportXZ(v[0], v[2], 0); else { __slopdavos.teleportXZ(-300, 200, 0); __slopdavos.camera('chase'); } }, v);
    await sleep(2500); if (v) await p.evaluate((v) => { __slopdavos.setCamera(...v); }, v);
    await sleep(14000);
    lines.push(name.padEnd(7) + await p.evaluate(async (listRoots) => {
      const d = __slopdavos, R = d.renderer, Q = R.backend.device.queue, raf = () => new Promise(requestAnimationFrame), loop = R.getAnimationLoop();
      if (!loop) return 'the game has stopped';
      const at = (a, f) => a.length ? +[...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)].toFixed(1) : -1;
      let submits = 0; const submit = Q.submit; Q.submit = function (c) { submits++; return submit.call(this, c); };
      const run = async (serial, ms) => {
        const js = [], gpu = [], when = [], draws = [], tris = []; let busy = false;
        R.setAnimationLoop((t) => {
          if (serial && busy) return;
          const a = performance.now(), s0 = submits; loop(t); if (submits === s0) return;
          const b = performance.now(); busy = true; js.push(b - a); when.push(a); draws.push(R.info.render.drawCalls); tris.push(R.info.render.triangles);
          Q.onSubmittedWorkDone().then(() => { gpu.push(performance.now() - b); busy = false; });
        });
        const t = performance.now(); while (performance.now() - t < ms) await raf();
        R.setAnimationLoop(loop); await raf();
        return { js, gpu, draws, tris, gaps: when.slice(1).map((x, i) => x - when[i]), mean: (when.at(-1) - when[0]) / (when.length - 1) };
      };
      const free = await run(false, 4000), one = await run(true, 2500);
      let roots = '';
      if (listRoots) {
        const draw = R.renderObject, by = new Map(), s0 = submits;
        R.renderObject = function (o, ...a) { let x = o; while (x.parent && x.parent !== d.scene) x = x.parent; const g = o.geometry, k = (x.name || o.name || x.type) + (o.name && o.name !== x.name ? ' > ' + o.name.replace(/-?\d+/g, '#') : ''), e = by.get(k) || [0, 0]; e[0]++; e[1] += Math.min(g.index ? g.index.count : g.attributes.position?.count || 0, g.drawRange.count) / 3 * (o.isInstancedMesh ? o.count : 1); by.set(k, e); return draw.call(this, o, ...a); };
        const f = []; const inner = R.getAnimationLoop(); R.setAnimationLoop((t) => { const s = submits; inner(t); if (submits > s) f.push(1); });
        const t = performance.now(); while (performance.now() - t < 1500) await raf(); R.setAnimationLoop(inner); R.renderObject = draw;
        roots = '\n' + [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, 30).map(([k, e]) => '    ' + (e[0] / f.length).toFixed(0) + ' draws ' + (e[1] / f.length / 1000).toFixed(0) + 'k  ' + k).join('\n');
      }
      Q.submit = submit;
      const s = d.staticDraws?.info(), r = d.relief?.info();
      return 'free ' + free.mean.toFixed(1) + ' / ' + at(free.gaps, 0.95) + '  js ' + at(one.js, 0.5) + '  gpu ' + at(one.gpu, 0.5) + '  draws ' + at(one.draws, 0.5) + (s ? ' + ' + s.replayed + ' recorded' : '') + '  tris ' + (at(one.tris, 0.5) / 1e6).toFixed(2) + 'M' + (r ? '  behind the relief ' + r.behind + '/' + r.watched : '') + roots;
    }, listRoots));
  }
}
return lines.join('\n');
EOF
