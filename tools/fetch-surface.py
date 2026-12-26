#!/usr/bin/env python3
"""The surface model's heights (swissSURFACE3D raster, 0.5 m, 2020, open data of swisstopo) under and round Davos' houses.

Reads boxes from stdin (JSON [[x0, z0, x1, z1], ...] in the world frame, js/davos-frame.js), fetches the 1 km tiles they
touch, three at a time, and keeps of each only the cells in the boxes: tools/data/cache/surface/<E>-<N>.u16.gz, 2000 x 2000
little-endian uint16, north-west cell first, 5 cm steps above sea level, 0 where nothing is kept (a few hundred kB a tile
instead of some ten MB). A tile whose kept boxes cover the asked ones is not fetched again. For
tools/measure-house-heights.mjs, which calls it.
"""
import gzip
import io
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).parent / 'data' / 'cache' / 'surface'
URL = ('https://data.geo.admin.ch/ch.swisstopo.swisssurface3d-raster/swisssurface3d-raster_{y}_{e}-{n}/'
       'swisssurface3d-raster_{y}_{e}-{n}_0.5_2056_5728.tif')
E0, N0 = 2782500, 1185500


def fetch(e, n):
    for year in (2020, 2019, 2021, 2022):
        try:
            with urllib.request.urlopen(URL.format(y=year, e=e, n=n), timeout=120) as r:
                return np.array(Image.open(io.BytesIO(r.read())))
        except urllib.error.HTTPError as err:
            if err.code != 404:
                raise
    raise RuntimeError(f'no surface tile {e}-{n}')


def tile(job):
    (e, n), boxes = job
    want = np.zeros((2000, 2000), bool)
    for x0, z0, x1, z1 in boxes:
        c0, c1 = int((E0 + x0 - e * 1000) * 2), int((E0 + x1 - e * 1000) * 2) + 1
        r0, r1 = int(((n + 1) * 1000 - (N0 - z0)) * 2), int(((n + 1) * 1000 - (N0 - z1)) * 2) + 1
        want[max(r0, 0):max(r1, 0), max(c0, 0):max(c1, 0)] = True
    path = OUT / f'{e}-{n}.u16.gz'
    if path.exists():
        have = np.frombuffer(gzip.decompress(path.read_bytes()), '<u2').reshape(2000, 2000)
        if not (want & (have == 0)).any():
            return 0
        want |= have > 0
    a = fetch(e, n)
    if a.shape != (2000, 2000):
        raise RuntimeError(f'{e}-{n}: {a.shape}')
    # (1: asked for, but no height there)
    v = np.where(a > 300, np.round(a * 20), 1).astype('<u2')
    path.write_bytes(gzip.compress(np.where(want, v, 0).astype('<u2').tobytes(), 6))
    return 1


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = {}
    for box in json.load(sys.stdin):
        x0, z0, x1, z1 = box
        for e in range(int((E0 + x0) // 1000), int((E0 + x1) // 1000) + 1):
            for n in range(int((N0 - z1) // 1000), int((N0 - z0) // 1000) + 1):
                jobs.setdefault((e, n), []).append(box)
    with ThreadPoolExecutor(3) as pool:
        got = sum(pool.map(tile, jobs.items()))
    print(f'{len(jobs)} surface tiles, {got} fetched', file=sys.stderr)


main()
