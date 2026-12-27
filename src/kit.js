// The building kit: paints, stones and simple shapes that landmarks, signs and pubs are put together from.
import { THREE } from './gl.js';
export const COL = { stone: [.80, .72, .56], pale: [.90, .86, .74], grey: [.62, .61, .58], brick: [.56, .27, .19], blue: [.33, .34, .38], slate: [.42, .41, .42], black: [.05, .05, .055], white: [.93, .92, .88], red: [.72, .06, .05], gold: [.86, .62, .18], glass: [.10, .13, .16], wood: [.36, .25, .15], oak: [.47, .39, .29], tar: [.30, .30, .31], ballast: [.42, .37, .32], green: [.10, .27, .16], yew: [.20, .30, .13], cheese: [.93, .70, .22], steel: [.58, .60, .62] };

/** builds shapes in a frame of their own: u to the left, y up, w forward */
export class Kit {
  p = []; n = []; t = []; f = [];
  at(x, y, z, h = 0) { this.X = x; this.Y = y; this.Z = z; this.c = Math.cos(h); this.s = Math.sin(h); this.dice = Math.abs(Math.sin(x * 12.9 + z * 78.2)); return this; }
  P(q) { return [this.X + q[0] * this.c + q[2] * this.s, this.Y + q[1], this.Z - q[0] * this.s + q[2] * this.c]; }
  raw(a, b, c, d, col, k, uv) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1;
    for (const i of d ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { this.p.push(...[a, b, c, d][i]); this.n.push(m[0] / l, m[1] / l, m[2] / l); this.t.push(...col); this.f.push(...uv[i], k, this.dice); }
  }
  /** four corners, anticlockwise from outside; texture in metres unless given */
  quad(a, b, c, d, col, k = 0, uv) { const L = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (!uv) { const w = L(a, b), h = d ? L(a, d) : L(a, c), y = Math.abs(a[1] - (d || c)[1]) > .3 ? a[1] + 50 : 0; uv = [[0, y], [w, y], [d ? w : w / 2, y + h], [0, y + h]]; } this.raw(this.P(a), this.P(b), this.P(c), d && this.P(d), col, k, uv); return this; }
  box(u0, u1, y0, y1, w0, w1, col, k = 0) {
    this.quad([u1, y0, w1], [u0, y0, w1], [u0, y1, w1], [u1, y1, w1], col, k); this.quad([u0, y0, w0], [u1, y0, w0], [u1, y1, w0], [u0, y1, w0], col, k); this.quad([u0, y0, w1], [u0, y0, w0], [u0, y1, w0], [u0, y1, w1], col, k); this.quad([u1, y0, w0], [u1, y0, w1], [u1, y1, w1], [u1, y1, w0], col, k); this.quad([u0, y1, w0], [u1, y1, w0], [u1, y1, w1], [u0, y1, w1], col, k); if (y0 > .05) this.quad([u0, y0, w1], [u1, y0, w1], [u1, y0, w0], [u0, y0, w0], col, k); return this;
  }
  /** a tapering post with n sides; r1 = 0 makes a point */
  cyl(u, w, y0, y1, r0, r1, n, col, k = 0, turn = 0, lid = true) { const q = (i, r) => [u + Math.sin((i + turn) / n * 6.28319) * r, w + Math.cos((i + turn) / n * 6.28319) * r]; for (let i = 0; i < n; i++) { const a = q(i, r0), b = q(i + 1, r0), c = q(i + 1, r1), d = q(i, r1); this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], ...(r1 > 0 ? [[d[0], y1, d[1]], [c[0], y1, c[1]]] : [[u, y1, w], null]), col, k); if (r1 > 0 && lid) this.quad([d[0], y1, d[1]], [u, y1, w], [c[0], y1, c[1]], null, col, k); } return this; }
  /** a square beam from a to b */
  beam(a, b, r, col, k = 0) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, h = Math.hypot(d[0], d[2]), s = h > .01 ? [d[2] / h * r, 0, -d[0] / h * r] : [r, 0, 0], t = [(d[1] * s[2] - d[2] * s[1]) / l, (d[2] * s[0] - d[0] * s[2]) / l, (d[0] * s[1] - d[1] * s[0]) / l], c = (p, i) => { const e = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return [0, 1, 2].map(j => p[j] + s[j] * e[0] + t[j] * e[1]); }; for (let i = 0; i < 4; i++) this.quad(c(a, i), c(a, i + 1), c(b, i + 1), c(b, i), col, k); return this; }
  dome(u, w, y, r, n, col, k = 0, up = 1) { for (let j = 0; j < 4; j++) { const a0 = j / 4 * 1.5708, a1 = (j + 1) / 4 * 1.5708; this.cyl(u, w, y + Math.sin(a0) * r * up, y + Math.sin(a1) * r * up, Math.cos(a0) * r, j === 3 ? 0 : Math.cos(a1) * r, n, col, k, 0, false); } return this; }
  /** a round disc facing forward */
  disc(u, y, w, r, col, k, n = 16) { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; this.quad([u, y, w], [u + Math.sin(b) * r, y + Math.cos(b) * r, w], [u + Math.sin(a) * r, y + Math.cos(a) * r, w], null, col, k, [[0, 0], [Math.sin(b), Math.cos(b)], [Math.sin(a), Math.cos(a)]]); } return this; }
  /** lettering from the sheet of signs, readable from in front (w positive), or from both sides */
  sign(u0, u1, y0, y1, w, r, both) { const [a, b, c, d] = r; this.quad([u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w], COL.white, 7, [[a, d], [c, d], [c, b], [a, b]].map(q => q)); if (both) this.quad([u1, y0, w - both], [u0, y0, w - both], [u0, y1, w - both], [u1, y1, w - both], COL.white, 7, [[a, d], [c, d], [c, b], [a, b]]); return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('tint', F(this.t, 3)); g.setAttribute('face', F(this.f, 4)); if (this.p.length) g.computeBoundingSphere(); return g; }
}
