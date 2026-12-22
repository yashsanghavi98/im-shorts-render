// The film kit: sets, vehicles and animals built as real paper models in plain three.js.
// 1 unit = 1 m, y up, the road runs away along −z, the camera looks down −z. Everything is card, folded card or rolled card:
//   card()  a cut outline with real thickness; the cut edge shows the board's core
//   stack() many cards laminated face to face, each a little smaller: a carved, rounded form with contour lines (the animals)
//   fold()  a scored box · roll() a low-sided tube · print() a drawing on a card
// All plain card shares ONE vertex-coloured material, so a street of thousands of pieces draws in a handful of calls.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// @ts-ignore
import ClipperLib from 'clipper-lib';

export type P2 = [number, number];
export type V3 = [number, number, number];
export const rng = (seed: number) => { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const h1 = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const vn = (x: number, seed = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (h1(i + seed * 57.31) * (1 - u) + h1(i + 1 + seed * 57.31) * u) * 2 - 1; };
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const rad = (d: number) => (d * Math.PI) / 180;

const LIN = new Map<string, THREE.Color>();
export const col = (c: string) => { let v = LIN.get(c); if (!v) { v = new THREE.Color(c); LIN.set(c, v); } return v; };
export const shade = (c: string, k: number) => { const x = new THREE.Color(c); const h = {h: 0, s: 0, l: 0}; x.getHSL(h, THREE.SRGBColorSpace); x.setHSL(h.h, h.s, clamp(h.l + k), THREE.SRGBColorSpace); return '#' + x.getHexString(); };
export const mixc = (a: string, b: string, t: number) => '#' + new THREE.Color(a).convertLinearToSRGB().lerp(new THREE.Color(b).convertLinearToSRGB(), t).convertSRGBToLinear().getHexString();
export const CUT = '#FFF1D6', CORE = '#FFF1D6', KRAFT = '#C9A578';

// ------------------------------------------------------------------ outlines
export const rect = (x: number, y: number, w: number, h: number): P2[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const ell = (cx: number, cy: number, rx: number, ry: number, n = 20): P2[] => Array.from({length: n}, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
export const rrect = (x: number, y: number, w: number, h: number, r: number, n = 4): P2[] => { const o: P2[] = []; ([[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]] as V3[]).forEach(([cx, cy, a0]) => { for (let i = 0; i <= n; i++) { const a = rad(a0 + (90 * i) / n); o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } }); return o; };
/** closed Catmull-Rom through the points */
export const curve = (p: P2[], k = 5): P2[] => { const n = p.length, o: P2[] = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n]]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)) as P2); } } return o; };
/** hand-cut: walk the outline in short steps with a slow wobble */
export const cut = (p: P2[], seed: number, amp: number, step: number): P2[] => {
  const o: P2[] = []; let s = 0;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step)); const nx = -(b[1] - a[1]) / (L || 1), ny = (b[0] - a[0]) / (L || 1);
    for (let j = 0; j < n; j++) { const t = j / n, w = amp * (0.7 * vn(s / step / 1.7, seed) + 0.5 * vn(s / step * 1.3, seed + 9)); o.push([a[0] + (b[0] - a[0]) * t + nx * w, a[1] + (b[1] - a[1]) * t + ny * w]); s += L / n; } });
  return o;
};
export const inset = (p: P2[], d: number): P2[][] => {
  if (Math.abs(d) < 1e-6) return [p];
  const K = 1e5, co = new ClipperLib.ClipperOffset(2, 0.002 * K); co.AddPath(p.map(([X, Y]) => ({X: Math.round(X * K), Y: Math.round(Y * K)})), ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  let q = p; void q; const area = p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
  if (area < 0) return inset([...p].reverse(), d);
  const out: any[] = []; co.Execute(out, -d * K); return out.map((r) => r.map((v: any) => [v.X / K, v.Y / K] as P2)).filter((r) => r.length > 2);
};
export const inside = (p: P2[], x: number, y: number) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };

// ------------------------------------------------------------------ geometry → coloured, non-indexed buffers
export type Geo = THREE.BufferGeometry;
const tint = (g: Geo, f: (n: THREE.Vector3, p: THREE.Vector3) => THREE.Color): Geo => {
  g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, c = new Float32Array(P.count * 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(), N = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); d.fromBufferAttribute(P, i + 2); n.copy(b).sub(a).cross(m.copy(d).sub(a)).normalize(); m.copy(a).add(b).add(d).multiplyScalar(1 / 3); const k = f(n, m); for (let j = 0; j < 3; j++) { c.set([k.r, k.g, k.b], (i + j) * 3); N.set([n.x, n.y, n.z], (i + j) * 3); } }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.count * 2), 2));
  return g;
};
export type CardO = {t?: number; edge?: string; back?: string; bevel?: number; holes?: P2[][]};
/** a card in the XY plane, front face at z = 0 looking +z, body behind it */
export const card = (pts: P2[], front: string, {t = 0.03, edge = CORE, back, bevel = 0, holes}: CardO = {}): Geo => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); if (holes) s.holes = holes.map((h) => new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, {depth: Math.max(1e-4, t - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1}); g.translate(0, 0, -t + bevel);
  const F = col(front), B = col(back ?? front), E = col(edge);
  return tint(g, (n) => (n.z > 0.9 ? F : n.z < -0.9 ? B : E));
};
/** laminated cards: layers across thickness 2T, each inset so the section is round. Returned centred on z = 0. */
export const stack = (pts: P2[], T: number, R: number, layers: number, front: string, edge = KRAFT, taper = 1): Geo => {
  const out: Geo[] = [], t = (2 * T) / layers;
  for (let i = 0; i < layers; i++) { const zc = -T + t * (i + 0.5), u = clamp(Math.abs(zc) / T) ** taper, d = R * (1 - Math.sqrt(Math.max(0, 1 - u * u)));
    inset(pts, d).forEach((q) => { const g = card(q, front, {t: t * 0.96, edge}); g.translate(0, 0, zc + t / 2); out.push(g); }); }
  return merge(out);
};
export const fold = (w: number, h: number, d: number, c: string, o: {top?: string; side?: string; b?: number; tw?: number; td?: number} = {}): Geo => {
  // origin at the bottom centre; tw/td scale the top face (a tapered box)
  const g = new THREE.BoxGeometry(w, h, d, 1, 1, 1); g.translate(0, h / 2, 0);
  if (o.tw !== undefined || o.td !== undefined) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > h / 2) { P.setX(i, P.getX(i) * (o.tw ?? 1)); P.setZ(i, P.getZ(i) * (o.td ?? 1)); } }
  const T = col(o.top ?? c), S = col(o.side ?? c), F = col(c), pick = (n: THREE.Vector3) => (n.y > 0.8 ? T : Math.abs(n.x) > 0.8 ? S : F), m = [w, h, d].sort((a, b) => a - b)[1]; if (m < 0.09) return tint(g, pick);
  // a box made of six glued faces: the board shows as a thin cream line along every edge
  const E = col(CUT), b = Math.min(0.02, m * 0.05), P = g.toNonIndexed(), base = tint(g, () => E), q = P.attributes.position, out: Geo[] = [base], v = (i: number) => new THREE.Vector3().fromBufferAttribute(q, i);
  for (let i = 0; i < q.count; i += 6) { const a = v(i), c1 = v(i + 1), c2 = v(i + 4), c3 = v(i + 2), n = c1.clone().sub(a).cross(c3.clone().sub(a)).normalize(), C = a.clone().add(c1).add(c2).add(c3).multiplyScalar(0.25), J = [a, c1, c2, c3].map((x) => { const e1 = c1.clone().sub(a), e2 = c3.clone().sub(a), L1 = e1.length(), L2 = e2.length(), r = x.clone().sub(C), s1 = Math.sign(r.dot(e1)), s2 = Math.sign(r.dot(e2)); return x.clone().addScaledVector(e1.normalize(), -s1 * Math.min(b, L1 * 0.2)).addScaledVector(e2.normalize(), -s2 * Math.min(b, L2 * 0.2)).addScaledVector(n, 0.004); }); const k = '#' + pick(n).getHexString(); out.push(quad(J[0].toArray() as V3, J[1].toArray() as V3, J[2].toArray() as V3, J[3].toArray() as V3, k)); }
  return merge(out);
};
/** a puppet limb: flat card strips, a split pin at every joint */
export const limb = (pts: V3[], r: number[], c: string): Geo => merge(pts.slice(1).flatMap((p, i) => { const A = new THREE.Vector3(...pts[i]), D = new THREE.Vector3(...p).sub(A), L = D.length(); D.normalize(); const Z = new THREE.Vector3(0, 0, 1).addScaledVector(D, -D.z); if (Z.lengthSq() < 0.02) Z.set(0, 1, 0).addScaledVector(D, -D.y); Z.normalize(); const X = new THREE.Vector3().crossVectors(D, Z), a = r[i], b = r[i + 1], n = 5, o: P2[] = []; for (let k = 0; k <= n; k++) { const q = Math.PI + (Math.PI * k) / n; o.push([Math.cos(q) * a, Math.sin(q) * a]); } for (let k = 0; k <= n; k++) { const q = (Math.PI * k) / n; o.push([Math.cos(q) * b, L + Math.sin(q) * b]); }
  const m = new THREE.Matrix4().makeBasis(X, D, Z).setPosition(A.clone().addScaledVector(Z, 0.02 + i * 0.022)), g = card(o, i % 2 ? c : shade(c, -0.03), {t: 0.03}); g.applyMatrix4(m); const pin = card(ell(0, 0, a * 0.3, a * 0.3, 8), '#E8B23A', {t: 0.012, edge: '#B8862A'}); pin.applyMatrix4(new THREE.Matrix4().makeBasis(X, D, Z).setPosition(A.clone().addScaledVector(Z, 0.034 + i * 0.022))); return i ? [g, pin] : [g]; }));
export const roll = (r: number, h: number, c: string, sides = 8, r2 = r, cap?: string): Geo => { const g = new THREE.CylinderGeometry(r2, r, h, sides, 1); g.translate(0, h / 2, 0); const C = col(c), K = col(cap ?? c); return tint(g, (n) => (Math.abs(n.y) > 0.9 ? K : C)); };
/** a rolled tube from a to b */
export const tube = (a: V3, b: V3, r: number, c: string, sides = 7, r2 = r): Geo => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B); const g = roll(r, L, c, sides, r2); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())); g.translate(...a); return g; };
/** a chain of tubes with ball joints */
export const bend = (pts: V3[], r: number[], c: string, sides = 7): Geo => merge(pts.slice(1).flatMap((p, i) => [tube(pts[i], p, r[i], c, sides, r[i + 1]), at(gem(r[i + 1] * 1.02, c), p)]));
export const gem = (r: number, c: string, d = 1): Geo => tint(new THREE.IcosahedronGeometry(r, d), () => col(c));
export const quad = (a: V3, b: V3, c: V3, d: V3, k: string): Geo => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3)); return tint(g, () => col(k)); };
/** place: translate, then rotate about its own origin (Euler, degrees, YXZ), scale */
export const at = (g: Geo, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: number | V3 = 1): Geo => { const S = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ')), S)); return g; };
export const merge = (g: Geo[]): Geo => mergeGeometries(g.filter(Boolean).map((x) => { x = x.index ? x.toNonIndexed() : x; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) x.deleteAttribute(k); return x; }), false)!;

// ------------------------------------------------------------------ materials
const fibre = () => {   // a tiling sheet of paper: pulp mottling, fibres, flecks. r = value, g/b = its slope
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, r = rng(77);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, N, N);
  const wrap = (f: (x: number, y: number) => void, x: number, y: number) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) f(x + dx, y + dy); };
  for (let i = 0; i < 900; i++) { const x = r() * N, y = r() * N, R = 6 + r() * 26, v = r() > 0.5 ? 255 : 0; wrap((X, Y) => { if (X < -R || Y < -R || X > N + R || Y > N + R) return; const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(${v},${v},${v},0.055)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); }, x, y); }
  g.lineCap = 'round';
  for (let i = 0; i < 2600; i++) { const x = r() * N, y = r() * N, a = r() * 6.28, L = 5 + r() * 22, b = (r() - 0.5) * 12, v = r() > 0.45 ? 255 : 0; g.lineWidth = 0.6 + r() * 0.9; g.strokeStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.16})`; wrap((X, Y) => { if (X < -40 || Y < -40 || X > N + 40 || Y > N + 40) return; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.cos(a) * L / 2 - Math.sin(a) * b, Y + Math.sin(a) * L / 2 + Math.cos(a) * b, X + Math.cos(a) * L, Y + Math.sin(a) * L); g.stroke(); }, x, y); }
  const d = g.getImageData(0, 0, N, N).data, o = new Uint8Array(N * N * 4), v = (x: number, y: number) => d[(((y + N) % N) * N + ((x + N) % N)) * 4];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; o[i] = v(x, y); o[i + 1] = clamp(128 + (v(x - 1, y) - v(x + 1, y)) * 1.4, 0, 255); o[i + 2] = clamp(128 + (v(x, y - 1) - v(x, y + 1)) * 1.4, 0, 255); o[i + 3] = 255; }
  const t = new THREE.DataTexture(o, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
let FIB: THREE.Texture | null = null;
/** the paper surface on any Lambert material: fibre in the value and in the normal, laid on by the object's own coordinates */
export const papered = <T extends THREE.Material>(m: T, k = 1): T => {
  FIB ??= fibre();
  m.onBeforeCompile = (s) => { s.uniforms.tFib = {value: FIB};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tFib;\nvec3 fibS(){ vec3 a = abs(vON); vec2 u = a.x > a.y && a.x > a.z ? vOP.zy : a.y > a.z ? vOP.xz : vOP.xy; vec3 f = texture2D(tFib, u * 1.55).rgb - .5; vec3 g = texture2D(tFib, u * .31 + .37).rgb - .5; return f + vec3(g.r * .9, g.gb * .25); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 fb = fibS(); diffuseColor.rgb *= 1. + fb.r * ${(0.62 * k).toFixed(3)};`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(fb.g, fb.b, 0.) * ${(0.8 * k).toFixed(3)});`); };
  m.customProgramCacheKey = () => 'papered' + k; return m;
};
export const M = {
  _p: null as THREE.Material | null, _g: new Map<string, THREE.Material>(),
  get paper() { return (this._p ??= papered(new THREE.MeshLambertMaterial({vertexColors: true}))); },
  /** card that shines (lit windows, bulbs, headlamps) */
  glow(c: string, k: number) { const id = c + k; let m = this._g.get(id); if (!m) { const q = new THREE.MeshLambertMaterial({color: '#000000', emissive: c, emissiveIntensity: k}); m = q; this._g.set(id, m); } return m; },
  print(t: THREE.Texture, o: {cutout?: boolean; glow?: number} = {}) { return papered(new THREE.MeshLambertMaterial({map: t, alphaTest: o.cutout ? 0.5 : 0, side: THREE.DoubleSide, ...(o.glow ? {emissive: '#ffffff', emissiveMap: t, emissiveIntensity: o.glow} : {})}), 0.6); },
  film(c: string, o: number) { return new THREE.MeshLambertMaterial({color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false}); },
};
export const mesh = (g: Geo, m: THREE.Material = M.paper, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };

/** distance in cut paper: every few metres back the sheets are printed in a paler, more violet ink, and the hues draw together */
const HAZE = [col('#8E6FB0'), col('#B07FB4'), col('#CF93B4'), col('#E6A9B0')];
export const dusk = (g: Geo, x: number, z: number) => { if (z > -13 && Math.abs(x) < 12) return g; const st = clamp(Math.floor((-z - 6) / 13), 0, 6), k = 0.10 + st * 0.115, H = HAZE[Math.min(3, Math.floor(st / 2))], C = g.attributes.color as THREE.BufferAttribute, sat = 0.74 - st * 0.05; for (let i = 0; i < C.count; i++) { let r = C.getX(i), a = C.getY(i), b = C.getZ(i); const l = r * 0.3 + a * 0.55 + b * 0.15; r = lerp(l, r, sat); a = lerp(l, a, sat); b = lerp(l, b, sat); C.setXYZ(i, lerp(r, H.r, k), lerp(a, H.g, k), lerp(b, H.b, k)); } return g; };
/** collects static pieces by material and hands back one mesh each */
export class Bin { m = new Map<THREE.Material, Geo[]>(); add(g: Geo, m: THREE.Material = M.paper) { const a = this.m.get(m); a ? a.push(g) : this.m.set(m, [g]); return this; } build(cast = true) { const G = new THREE.Group(), v = new THREE.Vector3(); this.m.forEach((g, m) => { if ((m as any).vertexColors) g.forEach((x) => { x.computeBoundingBox(); x.boundingBox!.getCenter(v); dusk(x, v.x, v.z); }); const near: Geo[] = [], far: Geo[] = []; g.forEach((x) => { x.computeBoundingBox(); x.boundingBox!.getCenter(v); (v.z < -58 ? far : near).push(x); }); if (near.length) G.add(mesh(merge(near), m, cast && !(m as any).transparent)); if (far.length) G.add(mesh(merge(far), m, false)); }); return G; } }

// ------------------------------------------------------------------ printing
export const canvasTex = (w: number, h: number, f: (g: CanvasRenderingContext2D, w: number, h: number) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** card whose front carries a texture mapped over [x0,y0,w,h]; returns the front face and the board as two geometries */
export const printed = (pts: P2[], box: [number, number, number, number], t = 0.03, edge = CORE, bevel = 0): {face: Geo; board: Geo} => {
  const s = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), 1), P = s.attributes.position, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) - box[0]) / box[2]; uv[i * 2 + 1] = (P.getY(i) - box[1]) / box[3]; }
  s.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); s.translate(0, 0, 0.0015); return {face: tint(s, () => col('#ffffff')), board: card(pts, edge, {t, edge, bevel})};
};
/** trace the outline of a picture's opaque part (marching round the alpha), in pixels, y down */
export const trace = (img: CanvasImageSource, w: number, h: number, step = 3): P2[] => {
  const c = document.createElement('canvas'), W = Math.ceil(w / step) + 4, H = Math.ceil(h / step) + 4; c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true})!; g.drawImage(img, 2, 2, w / step, h / step); const d = g.getImageData(0, 0, W, H).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 110;
  // Moore boundary from every start, keep the longest
  let best: P2[] = []; const seen = new Uint8Array(W * H), D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) if (on(x, y) && !on(x - 1, y) && !seen[y * W + x]) { const o: P2[] = []; let cx = x, cy = y, dir = 0, n = 0; do { seen[cy * W + cx] = 1; o.push([cx, cy]); let k = 0; for (; k < 8; k++) { const q = (dir + 6 + k) % 8; if (on(cx + D[q][0], cy + D[q][1])) { cx += D[q][0]; cy += D[q][1]; dir = q; break; } } if (k === 8) break; } while ((cx !== x || cy !== y) && ++n < 20000); if (o.length > best.length) best = o; }
  // smooth, then thin out
  const n = best.length, s: P2[] = best.map((_, i) => { let X = 0, Y = 0; for (let k = -2; k <= 2; k++) { const p = best[(i + k + n) % n]; X += p[0]; Y += p[1]; } return [X / 5, Y / 5]; });
  const keep = (a: number, b: number): number[] => { let m = 0, mi = -1; const A = s[a], B = s[b % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6; for (let i = a + 1; i < b; i++) { const q = Math.abs((B[0] - A[0]) * (A[1] - s[i][1]) - (A[0] - s[i][0]) * (B[1] - A[1])) / L; if (q > m) { m = q; mi = i; } } return m > 0.35 && mi > 0 ? [...keep(a, mi), ...keep(mi, b)] : [a]; };
  const half = Math.floor(n / 2); return [...keep(0, half), ...keep(half, n)].map((i) => [(s[i][0] - 1.5) * step, (s[i][1] - 1.5) * step]);
};
export const tint0 = (g: Geo, c: string) => { const k = col(c), a = g.attributes.color as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) a.setXYZ(i, k.r, k.g, k.b); return g; };
