// Photographs: the world holds still, the camera moves freely round the cow. And a card to share at the end of a ride.
import { THREE, clamp } from './gl.js';
export class Photo {
  constructor(cam, ground) { this.cam = cam; this.ground = ground; this.on = false; this.o = { a: .6, e: .16, d: 5, fov: 40, x: 0 }; }
  /** start from where the camera is */
  open(ride) { const c = this.cam.position, dx = c.x - ride.x, dz = c.z - ride.z; this.at = [ride.x, ride.y + 1, ride.z]; this.o = { a: Math.atan2(dx, dz) + .5, e: .14, d: clamp(Math.hypot(dx, dz), 3.4, 8), fov: 42, x: 0 }; this.g = { ...this.o }; this.on = true; }
  turn(dx, dy) { this.g.a -= dx * .0065; this.g.e = clamp(this.g.e + dy * .005, -.12, 1.25); }
  zoom(k) { this.g.d = clamp(this.g.d * k, 1.6, 42); }
  place(dt) { const o = this.o, g = this.g, f = 1 - Math.exp(-dt * 11); for (const k in o) o[k] += (g[k] - o[k]) * f; const c = this.cam, [x, y, z] = this.at, h = Math.cos(o.e) * o.d; c.position.set(x + Math.sin(o.a) * h, y + Math.sin(o.e) * o.d, z + Math.cos(o.a) * h); c.position.y = Math.max(c.position.y, this.ground(c.position.x, c.position.z) + .22); c.up.set(0, 1, 0); c.lookAt(x, y + (innerWidth < innerHeight ? -.1 : 0), z); if (Math.abs(c.fov - o.fov) > .02) { c.fov = o.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
}
/** the picture on a canvas, cut to a shape, with a caption; with a ride's numbers it becomes the card for the end */
export function card(src, { w, h, title, line, stats, map }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k, F = (n, s) => { g.font = `${n} ${s}px ui-rounded,"SF Pro Rounded","Segoe UI Variable Display","Segoe UI",Roboto,system-ui,sans-serif`; }, u = Math.min(w, h) / 1080; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) * .42, sw, sh, 0, 0, w, h);
  const deep = stats ? .56 : .24, q = g.createLinearGradient(0, h * (1 - deep), 0, h); q.addColorStop(0, 'rgba(14,20,14,0)'); q.addColorStop(stats ? .45 : 1, stats ? 'rgba(14,20,14,.62)' : 'rgba(14,20,14,.66)'); if (stats) q.addColorStop(1, 'rgba(14,20,14,.86)'); g.fillStyle = q; g.fillRect(0, h * (1 - deep), w, h * deep); g.fillStyle = '#f8f4ea'; g.textBaseline = 'alphabetic'; const m = 56 * u; let y = h - m;
  if (stats) { const n = stats.length, cw = (w - 2 * m) / Math.min(n, 4); stats.slice(0, 4).forEach(([a, b], i) => { F(800, 52 * u); g.fillText(b, m + i * cw, y - 34 * u); F(600, 26 * u); g.globalAlpha = .82; g.fillText(a, m + i * cw, y); g.globalAlpha = 1; }); y -= 132 * u; }
  if (map) { const s = 200 * u, x0 = w - m - s, y0 = y - s + 26 * u; g.save(); g.translate(x0, y0); g.scale(s / 100, s / 100); g.lineJoin = g.lineCap = 'round'; for (const [lw, col] of [[8, 'rgba(14,20,14,.5)'], [4.4, '#ffcf33']]) { g.beginPath(); for (let i = 0; i < map.length; i += 2) g.lineTo(map[i], map[i + 1]); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); } g.restore(); }
  F(600, 30 * u); g.globalAlpha = .9; g.fillText(line, m, y, w - 2 * m - (map ? 230 * u : 0)); g.globalAlpha = 1; F(800, (stats ? 76 : 48) * u); const words = title.split(' '), rows = ['']; const wide = w - 2 * m - (map ? 230 * u : 0); for (const t of words) { const n = (rows[rows.length - 1] + ' ' + t).trim(); if (g.measureText(n).width > wide && rows[rows.length - 1]) rows.push(t); else rows[rows.length - 1] = n; } y -= 46 * u; for (const r of rows.reverse()) { g.fillText(r, m, y, wide); y -= 78 * u; }
  return c;
}
/** hand a picture to the phone's own share menu, or save it. Returns 'shared', 'saved' or 'left' */
export async function send(canvas, name) { const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', .92)), file = new File([blob], name, { type: 'image/jpeg' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'left'; } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); return 'saved'; }
