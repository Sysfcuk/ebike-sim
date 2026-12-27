// Where the buildings made one by one stand (inns.js builds them). Frame: x, z, turn and ground height; u to the right, w towards the viewer.
// zones: the simple blocks from the map whose middle lies in one of these are left out, for the building itself takes their place.
const P = Math.PI;
export const SITES = {
  'Star Inn': { clear: [-8, 8, -23, 8], x: 691.6, z: 347.05, h: .594, y: 138.8, zones: [[-7.5, 7.5, -22.5, 1.5]], own: true },
  'The Woolpack': { clear: [-10, 10.5, -8.5, 9.5], x: 3842.1, z: -26.5, h: .688, y: 114.8, zones: [[-10, 10, -7, 6]] },
  'Butchers Arms': { clear: [-13, 13, -7.5, 11], x: 5760.6, z: -3164.1, h: 0, y: 147.2, zones: [[-12.5, 12.5, -7, 7]] },
  'The Fountain Inn': { clear: [-10, 11, -6.5, 13], x: 2272, z: 1670.2, h: .38, y: 59.9, zones: [[-9, 9, -5.5, 5]] },
  'Falcon Inn': { clear: [-7, 7, -5, 10], x: 3262, z: -2439, h: .842, y: 144.8, zones: [[-4, 4, -4, 4]] },
  'Black Horse Inn': { clear: [-10.5, 10.5, -11, 9.5], x: 6260, z: -5714.5, h: -1.111, y: 173.2, zones: [[-9, 9, -8.5, 8.5]] },
  'Royal William': { clear: [-18, 18, -19, 16], x: 4491.2, z: -5414.9, h: .794, y: 215.6, zones: [[-16, 16, -13, 13]] },
  rooms: { clear: [-13, 13, -13.5, 20], x: 1755.7, z: 2110.9, h: .566 - P / 2, y: 61.7, zones: [[-8, 8, -8, 8]] },
  clock: { clear: [-5, 5, -5, 5], x: 1735.66, z: 2152.48, h: -.497, y: 61.6, zones: [[-3, 3, -3, 3]] },
  mill: { clear: [-14, 12, -13, 76], x: -379.4, z: 2658.7, h: -.367, y: 31.7, zones: [[-13, 17, -26, 62]] },
};
for (const s of Object.values(SITES)) { s.c = Math.cos(s.h); s.s = Math.sin(s.h); }
/** no trees or bushes in here: buildings with their forecourts, and churches (Places adds them) */
export const CLEAR = Object.values(SITES).map(o => ({ x: o.x, z: o.z, c: o.c, s: o.s, r: o.clear }));
export function clear(t) { const near = CLEAR.filter(q => q.x > t.x - 80 && q.x < t.x + 336 && q.z > t.z - 80 && q.z < t.z + 336); if (!near.length) return; for (const n of ['trees', 'bushes']) { const a = t[n], out = []; for (let i = 0; i < a.length; i += 6) { const x = t.x + a[i] / 200, z = t.z + a[i + 1] / 200; if (!near.some(q => { const dx = x - q.x, dz = z - q.z, u = dx * q.c - dz * q.s, w = dx * q.s + dz * q.c; return u > q.r[0] && u < q.r[1] && w > q.r[2] && w < q.r[3]; })) for (let k = 0; k < 6; k++) out.push(a[i + k]); } if (out.length < a.length) t[n] = new Uint16Array(out); } }
/** does a building of its own stand here in place of the map's block? */
export function remade(x, z) { for (const o of Object.values(SITES)) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > 70 || Math.abs(dz) > 70) continue; const u = dx * o.c - dz * o.s, w = dx * o.s + dz * o.c; for (const [a, b, c, d] of o.zones) if (u > a && u < b && w > c && w < d) return true; } return false; }
/** what is painted along the walls */
export const BOARDS = { 'Star Inn': 'THE STAR INN', 'The Woolpack': 'THE WOOLPACK', 'Butchers Arms': 'BUTCHERS ARMS', 'The Fountain Inn': 'FOUNTAIN INN', 'Falcon Inn': 'THE FALCON', 'Black Horse Inn': 'BLACK HORSE', 'Royal William': 'ROYAL WILLIAM', rooms: 'SUBSCRIPTION ROOMS' };
