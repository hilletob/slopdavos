#!/usr/bin/env python3
"""The sources of the people (tools/build-character.mjs) into tools/data/cache/makehuman: only the files that are needed.

  python3 -I tools/character/fetch.py

MakeHuman's own repository (base mesh, targets, rigs; CC0) and two of its asset packs (CC0): clothes, hair, eyes, teeth and
skins, whose zip is read in ranges and not downloaded whole (267 MB), and the expressions. What is there already stays."""
import io, json, os, re, time, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'cache', 'makehuman')
TREE = 'https://api.github.com/repos/makehumancommunity/makehuman/git/trees/a8bc2d54ff0ac92e78ff71431b1023eda42bf482?recursive=1'
RAW = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/'
FILES = 'https://files.makehumancommunity.org/'
SYSTEM = FILES + 'asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
WANTED = r'(3dobjs/base\.obj|rigs/default.*\.(mhskel|mhw)|modifiers/modeling_modifiers\.json|eyes/(low-poly|materials)/)'
TARGETS = r'(armslegs|cheek|chin|ears|eyebrows|eyes|forehead|head|hip|mouth|neck|nose|stomach|torso|buttocks|breast/(?=.*averagemuscle-averageweight.*averagecup-averagefirmness)|macrodetails/(?!.*baby))'


def get(url, headers=None):
    for k in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=headers or {}), timeout=30).read()
        except OSError:
            if k == 3: raise
            time.sleep(1 + k)


def put(name, data):
    path = os.path.normpath(os.path.join(OUT, name))
    if not path.startswith(os.path.normpath(OUT) + os.sep): raise ValueError(name)  # (a name in a zip that points elsewhere)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(data)


class Ranges(io.RawIOBase):
    """A file on a server, read where it is looked at"""
    def __init__(self, url):
        self.url, self.pos = url, 0
        self.size = int(urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=30).headers['content-length'])
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, to, whence=0):
        self.pos = (0, self.pos, self.size)[whence] + to
        return self.pos
    def readinto(self, b):
        n = min(len(b), self.size - self.pos)
        if n <= 0: return 0
        d = get(self.url, {'Range': f'bytes={self.pos}-{self.pos + n - 1}'})
        b[:len(d)] = d
        self.pos += len(d)
        return len(d)


def have(name, size): return os.path.exists(os.path.join(OUT, name)) and os.path.getsize(os.path.join(OUT, name)) == size


def repository():
    todo = []
    for x in json.loads(get(TREE))['tree']:
        if x['type'] != 'blob' or not x['path'].startswith('makehuman/data/'): continue
        name = x['path'][len('makehuman/data/'):]
        if (re.match(WANTED, name) or (name.endswith('.target') and re.match('targets/' + TARGETS, name))) and not have(name, x['size']): todo.append((x['path'], name))
    with ThreadPoolExecutor(6) as pool: list(pool.map(lambda t: put(t[1], get(RAW + urllib.parse.quote(t[0]))), todo))
    print('repository:', len(todo), 'files')


def pack(url, only, rename=lambda n: n):
    n = 0
    with zipfile.ZipFile(io.BufferedReader(Ranges(url), 1 << 20)) as z:
        for i in z.infolist():
            if i.is_dir() or not re.search(only, i.filename) or have(rename(i.filename), i.file_size): continue
            put(rename(i.filename), z.read(i))
            n += 1
    print(url.rsplit('/', 1)[1] + ':', n, 'files')


if __name__ == '__main__':
    repository()
    pack(SYSTEM, r'^(packs|hair|clothes|eyes|eyebrows|eyelashes|teeth|skins)/')
    pack(FILES + 'functional/faceunits01.zip', r'\.(target|json)$')
