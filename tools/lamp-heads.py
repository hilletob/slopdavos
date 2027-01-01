#!/usr/bin/env python3
"""tools/lamp-heads.py: how far the head of a street lamp reaches out from its mast, out of the same laser points as tools/find-poles.mjs
(swissSURFACE3D, tools/fetch-poles.py), into tools/data/cache/lamp_heads.json: [{ x, z, r (m) }], only where the mast shows as one thin
line and its head in two points or more. On the main streets the heads hang 2.1 m out (the middle of 68), in the quarters 0.6 m (77).
For tools/build-lamp-sites.mjs. usage: python3 tools/lamp-heads.py"""
import json, os, subprocess
import numpy as np

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'cache')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
E0, N0 = 2782500, 1185500  # js/davos-frame.js
sites = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', """
const { LAMP_SITES } = await import('./js/lamp-sites-data.js'), { loadModel, model } = await import('./tools/terrain-file.mjs');
const xs = LAMP_SITES.map((l) => l[0]), zs = LAMP_SITES.map((l) => l[1]), pad = 5;
await loadModel(Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad);
process.stdout.write(JSON.stringify(LAMP_SITES.filter((l) => l[5]).map((l) => [l[0], l[1], l[5] / 10, model(l[0], l[1])])));"""], cwd=ROOT))
tiles, out = {}, []
for x, z, tall, ground in sites:
    key = (int((x + E0) // 1000), int((N0 - z) // 1000))
    if key not in tiles:
        f = os.path.join(CACHE, 'poles', '%d-%d.npy' % key)
        p = np.load(f) if os.path.exists(f) else np.zeros((0, 3))
        p = p[np.argsort(p[:, 0])]
        tiles[key] = (p[:, 0] - E0, N0 - p[:, 1], p[:, 2])
    if ground is None:
        continue
    X, Z, Y = tiles[key]
    a, b = np.searchsorted(X, [x - 4, x + 4])
    dx, dz, y = X[a:b] - x, Z[a:b] - z, Y[a:b] - 1558 - ground
    near = (np.hypot(dx, dz) < 4) & (y > 2) & (y < 14)
    dx, dz, y = dx[near], dz[near], y[near]
    if len(y) < 4 or abs(y.max() - tall) > 1.5:
        continue
    mast, head = (y < y.max() - 2) & (np.hypot(dx, dz) < 1.6), y > y.max() - 1.4
    if mast.sum() < 2 or head.sum() < 2:
        continue
    cx, cz = np.median(dx[mast]), np.median(dz[mast])
    if np.hypot(dx[mast] - cx, dz[mast] - cz).max() > 0.6:
        continue
    out.append({'x': x, 'z': z, 'r': round(float(np.hypot(dx[head] - cx, dz[head] - cz).max()), 2)})
json.dump(out, open(os.path.join(CACHE, 'lamp_heads.json'), 'w'))
print('[lamp-heads]', len(out), 'heads of', len(sites), 'lamps')
