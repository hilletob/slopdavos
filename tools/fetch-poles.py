#!/usr/bin/env python3
"""The laser points that are neither ground, plants nor houses (swissSURFACE3D, 2020, open data of swisstopo): masts, lamps, signs, cables, cars.

Reads the 1 km tiles as arguments (E-N, e.g. 2782-1186; tools/find-poles.mjs --tiles names them), three at a time; each (some 300 MB) is read as it comes and never
stored: only its unclassified points are kept, tools/data/cache/poles/<E>-<N>.npy, rows [E, N, height above sea level] (m,
float64). A tile that is there already is not fetched again. For tools/build-lamp-sites.mjs by way of tools/find-poles.mjs.
"""
import struct
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

OUT = Path(__file__).parent / 'data' / 'cache' / 'poles'
URL = 'https://data.geo.admin.ch/ch.swisstopo.swisssurface3d/swisssurface3d_2020_{t}/swisssurface3d_2020_{t}_2056_5728.las.zip'
UNCLASSIFIED, HEAD, BLOCK = 1, 227, 1_000_000


def read(f, n):
    parts, left = [], n
    while left:
        b = f.read(left)
        if not b:
            break
        parts.append(b)
        left -= len(b)
    return b''.join(parts)


def tile(t):
    path = OUT / f'{t}.npy'
    if path.exists():
        return f'{t}: there'
    curl = subprocess.Popen(['curl', '-sf', '--retry', '3', URL.format(t=t)], stdout=subprocess.PIPE)
    las = subprocess.Popen(['funzip'], stdin=curl.stdout, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    curl.stdout.close()
    f = las.stdout
    head = read(f, HEAD)
    if head[:4] != b'LASF':
        return f'{t}: no tile'
    offset, form, size, count = struct.unpack('<I', head[96:100])[0], head[104] & 0x3F, *struct.unpack('<HI', head[105:111])
    if form > 5:
        raise RuntimeError(f'{t}: point format {form}')
    scale, origin = np.array(struct.unpack('<3d', head[131:155])), np.array(struct.unpack('<3d', head[155:179]))
    read(f, offset - HEAD)
    kept, seen = [], 0
    while seen < count:
        b = read(f, size * min(BLOCK, count - seen))
        if len(b) < size:
            raise RuntimeError(f'{t}: cut off after {seen} of {count} points')
        a = np.frombuffer(b[:len(b) // size * size], np.uint8).reshape(-1, size)
        seen += len(a)
        a = a[(a[:, 15] & 31) == UNCLASSIFIED]
        kept.append(a[:, :12].copy().view('<i4') * scale + origin)
    np.save(path, np.concatenate(kept))
    return f'{t}: {sum(map(len, kept))} of {count} points'


OUT.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(3) as pool:
    for line in pool.map(tile, sys.argv[1:]):
        print('[poles]', line, flush=True)
