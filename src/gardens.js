// What stands on the lawns behind the houses (places from tools/gardens.py): sheds, greenhouses, washing, trampolines. All of it is made up;
// and since this is cow country, some of the washing has patches, some gnomes have horns, and one trampoline in eight is in use.
import { COL } from './kit.js';
const FELT = [.20, .21, .21], ZINC = [.60, .62, .63], NETBLUE = [.12, .30, .62], PINK = [.86, .58, .55], CLOTHS = [[.92, .92, .90], [.30, .45, .68], [.78, .28, .26], [.90, .78, .42], [.55, .68, .58], [.24, .24, .30]], CREO = [[.42, .29, .18], [.50, .47, .42], [.33, .42, .38], [.30, .22, .16]];
const roll = (k, i) => { const v = Math.sin(k.dice * 91.7 + i * 37.3) * 43758.5; return v - Math.floor(v); };
/** patches on an upright sheet, w across and h high, its middle at (u, y) */
const patches = (k, u, y, w, h, z, n) => { for (let i = 0; i < n; i++) { const a = u + (roll(k, i + 20) - .5) * w * .7, b = y + (roll(k, i + 30) - .5) * h * .7, r = Math.min(w, h) * (.12 + roll(k, i + 40) * .10), P = [[-1, -.5], [.1, -1], [1, -.2], [.6, .9], [-.6, .8]].map(([p, q]) => [a + p * r, b + q * r]); for (const s of [1, -1]) for (let j = 1; j < 4; j++) { const t = [P[0], P[j], P[j + 1]].map(p => [p[0], p[1], z + s * .012]); k.quad(...(s > 0 ? t : [t[0], t[2], t[1]]), null, COL.black); } } };
/** a small cow, its feet at y, facing +u; s is its size */
function cow(k, y, s, legs) {
  const b = (a, c, d, e, f, g, col) => k.box(a * s, c * s, y + d * s, y + e * s, f * s, g * s, col); b(-1, .85, .75, 1.5, -.36, .36, COL.white); b(-.55, .05, .95, 1.515, -.375, .375, COL.black); b(.45, .80, 1.05, 1.515, -.37, .20, COL.black);
  b(.80, 1.12, 1.25, 1.72, -.18, .18, COL.white); b(1.05, 1.52, 1.32, 1.70, -.17, .17, COL.black); b(1.46, 1.66, 1.30, 1.54, -.15, .15, PINK); for (const w of [-1, 1]) { b(1.08, 1.20, 1.55, 1.64, w * .32 - .13, w * .32 + .13, COL.black); b(1.14, 1.20, 1.70, 1.88, w * .14 - .03, w * .14 + .03, COL.pale); }
  b(-.75, -.40, .60, .78, -.17, .17, PINK); for (const [u, i] of [[-.85, -1], [.62, 1]]) for (const w of [-.24, .24]) k.beam([u * s, y + .80 * s, w * s], [(u + i * legs) * s, y + (legs ? .12 : 0) * s, w * 1.5 * s], .075 * s, COL.white); k.beam([-1 * s, y + 1.42 * s, 0], [(-1.15 - legs * .5) * s, y + (legs ? 1.75 : .75) * s, 0], .03 * s, COL.black);
}
const MAKE = {
  shed(k) {
    const L = 1.05 + roll(k, 1) * .45, W = .85 + roll(k, 2) * .25, h = 1.75, r = 2.2, c = CREO[Math.floor(roll(k, 3) * 4)], d = c.map(v => v * .72); k.box(-L, L, -.5, h, -W, W, c, 6);
    for (const u of [-L, L]) { const t = [[u, h, -W], [u, h, W], [u, r, 0]]; k.quad(...(u < 0 ? t : [t[1], t[0], t[2]]), null, c, 6); } for (const s of [1, -1]) { const a = [-L - .1, h - .07, s * (W + .12)], b = [L + .1, h - .07, s * (W + .12)], e = [L + .1, r + .02, 0], f = [-L - .1, r + .02, 0]; k.quad(...(s > 0 ? [a, b, e, f] : [b, a, f, e]), FELT); }
    k.box(-.38, .38, -.1, 1.68, W, W + .03, d, 6); k.box(.26, .31, .85, .95, W + .03, W + .06, COL.black); k.box(L, L + .03, .85, 1.4, -.35, .35, COL.white); k.box(L + .02, L + .04, .9, 1.35, -.3, .3, COL.glass, 3);
  },
  greenhouse(k) {
    const L = 1.25, W = .95, h = 1.4, r = 2.1, g = [.40, .50, .50]; k.box(-L, L, -.5, .12, -W, W, COL.grey, 1); for (const w of [-W, W]) k.box(-L, L, .12, h, w - .01, w + .01, g, 3); for (const u of [-L, L]) { k.box(u - .01, u + .01, .12, h, -W, W, g, 3); const t = [[u, h, -W], [u, h, W], [u, r, 0]]; k.quad(...(u < 0 ? t : [t[1], t[0], t[2]]), null, g, 3); }
    for (const s of [1, -1]) { const a = [-L, h, s * W], b = [L, h, s * W], e = [L, r, 0], f = [-L, r, 0]; k.quad(...(s > 0 ? [a, b, e, f] : [b, a, f, e]), g, 3); for (let i = 0; i <= 4; i++) { const u = -L + L * i / 2; k.beam([u, .12, s * (W + .01)], [u, h, s * (W + .01)], .018, COL.white); k.beam([u, h, s * (W + .01)], [u, r + .01, 0], .018, COL.white); } k.beam([-L, h, s * W], [L, h, s * W], .022, COL.white); } k.beam([-L, r, 0], [L, r, 0], .024, COL.white);
  },
  washing(k) {
    const D = 2.6 + roll(k, 1) * .8, H = 2.05; for (const u of [-D, D]) { k.cyl(u, 0, -.4, H + .06, .035, .03, 6, ZINC); k.beam([u, H, -.4], [u, H, .4], .02, ZINC); } const cowy = roll(k, 2) < .34;
    for (const w of [-.36, .36]) { k.beam([-D, H, w], [D, H - .02, w], .006, COL.pale); let u = -D + .35, i = w > 0 ? 3 : 9; while (u < D - .7) { const wide = .5 + roll(k, i) * 1.0, e = Math.min(u + wide, D - .25), long = .55 + roll(k, i + 50) * .75, sheet = cowy && w > 0 && i === 4, c = sheet ? COL.white : CLOTHS[Math.floor(roll(k, i + 70) * 6)], y1 = H - .02, y0 = y1 - (sheet ? 1.35 : long), lean = (roll(k, i + 90) - .5) * .16, A = [u, y0, w + lean], B = [e, y0, w + lean], C = [e, y1, w], F = [u, y1, w]; k.quad(A, B, C, F, c); k.quad([B[0], B[1], B[2] - .008], [A[0], A[1], A[2] - .008], [F[0], F[1], F[2] - .008], [C[0], C[1], C[2] - .008], c); if (sheet) patches(k, (u + e) / 2, (y0 + y1) / 2, e - u, 1.3, w + lean / 2 + (lean > 0 ? .05 : .05), 5); u = e + .12 + roll(k, i + 60) * .3; i++; } }
  },
  trampoline(k) {
    const r = 1.55, n = 12, y = .72; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, p = (t, q, h) => [Math.sin(t) * q, h, Math.cos(t) * q]; k.quad(p(a, r * .84, y), p(b, r * .84, y), [0, y - .02, 0], null, COL.black); k.quad(p(a, r, y + .03), p(b, r, y + .03), p(b, r * .84, y + .03), p(a, r * .84, y + .03), NETBLUE); k.quad(p(b, r, y - .06), p(b, r, y + .03), p(a, r, y + .03), p(a, r, y - .06), NETBLUE); k.beam(p(a, r, y + 1.75), p(b, r, y + 1.75), .014, COL.black); if (i % 2 === 0) { k.beam(p(a, r, -.2), p(a, r, y + 1.8), .025, NETBLUE); } }
    if (roll(k, 4) < .125) cow(k, y + .75, .62, .5);
  },
  birdbath(k) { k.cyl(0, 0, -.2, .08, .24, .2, 10, COL.grey, 1); k.cyl(0, 0, .08, .72, .09, .11, 10, COL.grey, 1); k.cyl(0, 0, .72, .84, .14, .32, 12, COL.grey, 1); k.at(k.X + k.c * 1.1, k.Y, k.Z - k.s * 1.1, 1.2); cow(k, 0, .32, 0); k.cyl(.36, 0, .54, .86, .10, .005, 8, COL.red); },   // the gnome
  goal(k) { const w = 1.5, h = 1.5; for (const u of [-w, w]) { k.beam([u, -.1, 0], [u, h, 0], .035, COL.white); k.beam([u, h, 0], [u, 0, -.8], .02, COL.white); } k.beam([-w, h, 0], [w, h, 0], .035, COL.white); k.beam([-w, .02, -.8], [w, .02, -.8], .02, COL.white); for (let i = 1; i < 10; i++) { const u = -w + w * 2 * i / 10; k.beam([u, h, 0], [u, 0, -.8], .006, COL.pale); } for (let i = 1; i < 6; i++) k.beam([-w, h - h * i / 6, -.8 * i / 6], [w, h - h * i / 6, -.8 * i / 6], .006, COL.pale); k.dome(.5, 1.6, .11, .11, 10, COL.white); }
};
export function lawns(list, places) { for (const [kind, x, z, h] of list) places.put(x, z, (k, H) => { k.at(x, H(x, z) - .03, z, h); MAKE[kind]?.(k); }); }
