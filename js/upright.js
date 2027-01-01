// js/upright.js — a collider's box standing on a line
/** An upright box's collider from (ax, az) to (bx, bz), `w` thick, solid from y0 to y1 */
export function upright([ax, az], [bx, bz], w, y0, y1) {
  const L = Math.hypot(bx - ax, bz - az) || 1, cs = (bx - ax) / L, sn = -(bz - az) / L, hx = L / 2, hz = w / 2, cx = (ax + bx) / 2, cz = (az + bz) / 2;
  const ex = Math.abs(cs) * hx + Math.abs(sn) * hz, ez = Math.abs(sn) * hx + Math.abs(cs) * hz;
  return { minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, baseY: y0, minY: y0, maxY: y1, obb: { cx, cz, hx, hz, cs, sn } };
}
