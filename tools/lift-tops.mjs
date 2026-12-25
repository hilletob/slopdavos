// tools/lift-tops.mjs — where the chair lifts and the T-bars let go of their riders, and what stands round about, from the
// lifts as the game builds them (tools/build-lift-exits.mjs, tests/lift-exits.test.mjs)
export async function liftTops() {
  // (the lifts' signs are drawn into canvases: nobody looks at them here)
  const none = new Proxy(() => none, { get: (t, k) => (k === 'width' ? 10 : k === Symbol.toPrimitive ? () => 0 : none), set: () => true });
  globalThis.document ??= { createElement: () => ({ getContext: () => none }) };
  const THREE = await import('three/webgpu');
  const { LIFT_CONTROLS, buildBergbahnen, CHAIRLIFT_TERMINAL_BUILDINGS } = await import('../js/bergbahnen.js');
  const { BERGBAHNEN } = await import('../js/bergbahnen-data.js'), { DAVOS_DATA } = await import('../js/davos-geodata.js');
  const { groundHeight } = await import('../js/terrain.js'), { inFlatRing } = await import('../js/ring.js');
  const { colliders } = buildBergbahnen(new THREE.Scene()), covers = new Set(CHAIRLIFT_TERMINAL_BUILDINGS.map((b) => b.id)), tops = [];
  for (const r of BERGBAHNEN.ropeways) {
    const at = LIFT_CONTROLS.get(r.id)?.letGo;
    if (at) tops.push({ id: r.id, name: r.name, at });
  }
  const near = (x, z, m) => tops.some(({ at }) => Math.hypot(at.x - x, at.z - z) < m);
  const houses = DAVOS_DATA.buildings.filter((b) => !covers.has(b.id) && near(b.ring[0], b.ring[1], 220)), posts = BERGBAHNEN.ropeways.flatMap((r) => r.supports).filter((s) => near(s.x, s.z, 200)), walls = colliders.filter((c) => c.obb && near(c.obb.cx, c.obb.cz, 200));
  const wall = (ring, x, z) => {
    let m = Infinity;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const dx = ring[i] - ring[j], dz = ring[i + 1] - ring[j + 1], t = Math.max(0, Math.min(1, ((x - ring[j]) * dx + (z - ring[j + 1]) * dz) / (dx * dx + dz * dz || 1)));
      m = Math.min(m, Math.hypot(ring[j] + dx * t - x, ring[j + 1] + dz * t - z));
    }
    return m;
  };
  /** Nothing stands within `margin` m of (x, z) */
  const free = (x, z, margin = 1) => !posts.some((p) => Math.hypot(p.x - x, p.z - z) < 0.6 + margin)
    && !walls.some(({ obb: { cx, cz, hx, hz, cs, sn } }) => { const dx = x - cx, dz = z - cz; return Math.abs(dx * cs + dz * sn) < hx + margin && Math.abs(-dx * sn + dz * cs) < hz + margin; })
    && !houses.some((b) => Math.hypot(b.ring[0] - x, b.ring[1] - z) < 120 && (inFlatRing(b.ring, x, z) || wall(b.ring, x, z) < margin));
  return { tops, free, height: groundHeight };
}
