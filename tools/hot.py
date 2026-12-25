# tools/hot.py — which modules of js/ the running game can take anew after an edit (tools/serve.py asks, tools/dev-hot.mjs
# does it). The browser keeps a module by its address, so an edited one is loaded again as x.js?hot=<version>, and with it
# everything that imports it, up to a ROOT: a list the game looks into each time it starts a mission or puts up an event,
# where the new parts take the old ones' place. What the game built once from main.js (the terrain, the streets, the
# traffic, the controllers) cannot be exchanged: that needs a reload.
import os
import re
import threading
import time

# The features and the run of a mission, the missions' definitions, the events' sets
ROOTS = {'missions.js', 'missions-data.js', 'event-sets.js'}
# Read by tools/dev-hot.mjs as a text, never loaded a second time (it watches the page)
TEXTS = {'i18n.js'}
# Used by the missions and by the town as well, with nothing of its own that the game set up: the missions get the new
# one, the town keeps the old one until a reload (the answer's `old` says who)
SHARED = re.compile(r'^(missions-|mission-(people|cars|windows)\.)')
COLD = {'missions-manager.js', 'missions-world.js', 'missions-progress.js'}
ENTRIES = ('start.js', 'main.js')

STATIC = re.compile(r'''^[ \t]*(?:import|export)\b[^'";]*?['"]\./([\w.-]+\.js)['"]''', re.M)
ANY = re.compile(r'''((?:\bfrom|\bimport)\s*\(?\s*)(['"])\./([\w.-]+\.js)\2''')


class Hot:
    def __init__(self, folder):
        self.js, self.css = os.path.join(folder, 'js'), os.path.join(folder, 'css')
        self.lock = threading.Lock()
        self.parsed = {}  # name → (mtime, its imports)
        self.pages = {}  # page → { name: version }
        self.plans = {}  # version → the page's { name: version } as of then
        self.version = 0

    def changes(self, since):
        """The files edited after `since` (ms), and the time until which that is known"""
        now = time.time() * 1000
        files = []
        for folder, kind in ((self.js, '.js'), (self.css, '.css')):
            if not os.path.isdir(folder):
                continue
            for e in os.scandir(folder):
                if e.name.endswith(kind) and e.stat().st_mtime * 1000 > since:
                    files.append(e.name)
        return {'now': now, 'files': sorted(files)}

    def read(self, name):
        with open(os.path.join(self.js, name), encoding='utf-8') as f:
            return f.read()

    def imports(self):
        out = {}
        for e in os.scandir(self.js):
            if not e.name.endswith('.js'):
                continue
            stamp = e.stat().st_mtime_ns
            if self.parsed.get(e.name, (None,))[0] != stamp:
                self.parsed[e.name] = (stamp, set(STATIC.findall(self.read(e.name))))
            out[e.name] = self.parsed[e.name][1]
        return out

    @staticmethod
    def closure(changed, imports):
        """{ again: the modules to load again, old: who keeps an old copy, reload: the edits only a reload brings }"""
        users = {}
        for name, used in imports.items():
            for u in used:
                users.setdefault(u, set()).add(name)
        # what main.js itself holds: reached from it without going through a root
        held, todo = set(), [e for e in ENTRIES if e in imports]
        while todo:
            x = todo.pop()
            if x not in held:
                held.add(x)
                todo += [u for u in imports.get(x, ()) if u not in ROOTS]
        fixed = lambda x: x in COLD or x in TEXTS or (x in held and not SHARED.match(x))
        again, old, reload = set(), set(), set()
        for name in changed:
            if name in TEXTS:
                continue
            if name not in ROOTS and fixed(name):
                reload.add(name)
                continue
            seen, keep, todo, landed = {name}, set(), [name], name in ROOTS
            while todo:
                x = todo.pop()
                if x in ROOTS:
                    landed = True
                    continue  # (who uses a root looks into the list the page updates)
                for u in users.get(x, ()):
                    if u not in ROOTS and fixed(u):
                        keep.add(u)
                    elif u not in seen:
                        seen.add(u)
                        todo.append(u)
            if landed:
                again |= seen
                old |= keep
            elif keep or name in held:
                reload.add(name)
            # (else: nothing of the game has loaded it, or only on demand)
        return {'again': sorted(again), 'old': sorted(old), 'reload': sorted(reload)}

    def plan(self, page, files):
        with self.lock:
            files = [f for f in files if f.endswith('.js')]
            imports = self.imports()
            plan = self.closure([f for f in files if f in imports], imports)
            self.version += 1
            # (the clock in it: a version is never used twice in one page, not even by a server started anew)
            version = f'{int(time.time())}-{self.version}'
            known = dict(self.pages.get(page, {}))
            for name in plan['again']:
                known[name] = version
            self.pages[page] = self.plans[version] = known
            return {**plan, 'version': version, 'texts': [f for f in files if f in TEXTS], 'roots': [r for r in plan['again'] if r in ROOTS]}

    def source(self, name, version):
        """The module as version `version` of the page sees it"""
        known = self.plans.get(version)
        if known is None or not re.fullmatch(r'[\w.-]+\.js', name) or not os.path.isfile(os.path.join(self.js, name)):
            return None
        return ANY.sub(lambda m: f'{m[1]}{m[2]}./{m[3]}?hot={known[m[3]]}{m[2]}' if m[3] in known else m[0], self.read(name))
