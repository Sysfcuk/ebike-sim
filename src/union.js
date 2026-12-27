// Houses are boxes with roofs, and a building is often several of them pushed into each other. Here the faces are cut so that
// only the outside of the whole is left: nothing inside a neighbour, and never two faces in one plane (those flicker).
// No drawing in here. A plane is [nx, ny, nz, d]; inside means n.p <= d. A corner is [x, y, z, along, up].
const SKIN = .03, SAME = .10;

export class Solid {
  /** as Build.house: turned by a, L along the ridge, W across */
  constructor(x, z, a, L, W, base, eave, ridge, roof) {
    Object.assign(this, { x, z, L, W, eave, ridge, r: Math.hypot(L, W) / 2 }); const c = Math.cos(a), d = Math.sin(a), hl = L / 2, hw = W / 2, rise = ridge - eave, wall = (u, v, e) => [u * c - v * d, 0, u * d + v * c, u * (x * c + z * d) + v * (z * c - x * d) + e]; this.wall = wall;
    this.corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, v]) => [x + u * hl * c - v * hw * d, z + u * hl * d + v * hw * c]); this.sides = [wall(1, 0, hl), wall(-1, 0, hl), wall(0, 1, hw), wall(0, -1, hw)]; this.tops = [[0, -1, 0, 1.2 - base]]; this.slabs = [];   // the first is its foot, 1.2 m in the ground
    if (roof === 0 || rise < .4) { const t = [0, 1, 0, eave + .12]; this.tops.push(t); this.slabs.push([t, [...this.sides]]); return; }
    const slope = (q, k, at, y) => { const l = Math.hypot(1, k); return [q[0] * k / l, 1 / l, q[2] * k / l, (y + k * at + k * (q[3] - at)) / l]; }, k = rise / hw, o = .32;   // through height y at distance at from the middle
    for (const s of [1, -1]) { const q = wall(0, s, hw), t = slope(q, k, hw, eave + .05); this.tops.push(t); this.slabs.push([t, [wall(1, 0, hl + (roof === 3 ? o : .12)), wall(-1, 0, hl + (roof === 3 ? o : .12)), wall(0, s, hw + o), wall(0, -s, 0)]]); }
    if (roof === 3) { const hip = Math.min(hw, hl - .2), ye = eave - o * k + .05, kh = (ridge + .05 - ye) / (hip + o); for (const s of [1, -1]) { const q = wall(s, 0, hl), l = Math.hypot(1, kh); this.tops.push([q[0] * kh / l, 1 / l, q[2] * kh / l, (ye + kh * (q[3] + o)) / l]); } }
  }
  /** do the two stand in each other, or closer than .4 m? */
  meets(b) { if (Math.hypot(this.x - b.x, this.z - b.z) > this.r + b.r + .5) return false; const apart = (a, b) => a.sides.some(q => b.corners.every(([x, z]) => x * q[0] + z * q[2] > q[3] + .4)); return !apart(this, b) && !apart(b, this); }
  /** the higher one is the main house; the order is the same whichever tile asks */
  over(b) { const d = this.ridge - b.ridge || this.L * this.W - b.L * b.W || Math.round((this.x - b.x) * 100) || this.z - b.z; return d > 0; }
}
const dist = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] - q[3];
/** [the part inside, the part outside], either may be missing */
export function split(poly, q, m = 0) {
  const D = poly.map(p => dist(p, q) - m); if (D.every(d => d <= 1e-4)) return [poly, null]; if (D.every(d => d >= -1e-4)) return [null, poly]; const A = [], B = [];
  for (let i = 0; i < poly.length; i++) { const p = poly[i], e = poly[(i + 1) % poly.length], a = D[i], b = D[(i + 1) % poly.length]; if (a <= 0) A.push(p); if (a >= 0) B.push(p); if (a < 0 && b > 0 || a > 0 && b < 0) { const t = a / (a - b), c = p.map((v, k) => v + (e[k] - v) * t); A.push(c); B.push(c); } } return [A.length > 2 ? A : null, B.length > 2 ? B : null];
}
const minus = (list, planes) => { const out = []; for (const poly of list) { let rest = poly; const bits = []; for (const [q, m] of planes) { const [i, o] = split(rest, q, m); if (o) bits.push(o); rest = i; if (!rest) break; } if (rest) out.push(...bits); else out.push(poly); } return out; };
/** a face (corners, its normal) of house a, without what its neighbours cover */
export function trim(poly, n, a, near) {
  let list = [poly]; for (const b of near) {
    if ([...b.sides, ...b.tops].some(q => poly.every(p => dist(p, q) > .5))) continue;
    const first = b.over(a), same = q => q[0] * n[0] + q[1] * n[1] + q[2] * n[2] > .995;
    list = minus(list, [...b.sides, ...b.tops].map(q => [q, same(q) ? first ? SAME : -SAME - .02 : -SKIN]));
    if (first && n[1] > .05) for (const [t, edge] of b.slabs) if (same(t)) list = minus(list, [...edge.map(q => [q, 0]), [t, SAME], [[-t[0], -t[1], -t[2], -t[3]], SAME]]); if (!list.length) break; }
  return list;
}
