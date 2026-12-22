// The herd. Each cow is carved out of laminated card: the side drawing cut ~15 times, every layer a little smaller towards the flank, so
// she is round and shows the board's edges like contour lines. Head, ears, horns, legs, tail and bell are separate pieces on joints.
// Gait: a real four-beat walk. A foot on the ground does not move; the body travels over it.
import * as THREE from 'three';
import {P2, V3, card, fold, stack, curve, cut, roll, gem, at, merge, mesh, bend, tube, M, papered, canvasTex, rng, vn, clamp, lerp, smooth, rad, KRAFT, shade, ell, Geo, tint0, h1} from './kit';
const K = 0.004;   // drawing unit → metres
const S = (p: P2[]): P2[] => p.map(([x, y]) => [x * K, y * K]);
const BODY: P2[] = [[-178, 196], [-172, 226], [-146, 247], [-104, 246], [-56, 238], [-8, 240], [30, 258], [52, 292], [72, 320], [94, 318], [108, 292], [128, 276], [156, 280], [184, 288], [206, 276], [214, 250], [200, 222], [184, 196], [176, 168], [160, 142], [126, 122], [70, 112], [10, 108], [-44, 114], [-88, 130], [-120, 138], [-150, 146], [-174, 166]];
const DEWLAP: P2[] = [[196, 226], [210, 200], [204, 168], [186, 138], [160, 112], [132, 104], [118, 122], [150, 150], [170, 190]];
const HEAD: P2[] = [[-20, 14], [-6, 32], [18, 38], [40, 28], [62, 6], [86, -22], [104, -40], [108, -58], [98, -72], [76, -72], [54, -60], [30, -50], [4, -44], [-16, -30], [-26, -8]];
const MUZ: P2[] = [[80, -20], [100, -34], [112, -48], [112, -64], [100, -76], [80, -76], [68, -62], [70, -40]];
const JAW: P2[] = [[20, -40], [54, -56], [78, -70], [92, -78], [80, -86], [54, -80], [26, -62]];
const EAR: P2[] = [[0, -5], [18, -17], [44, -21], [66, -12], [74, 0], [62, 10], [40, 15], [16, 12], [0, 6]];
export type Coat = {base: string; patch?: string; face?: string; spots?: number; horn?: string; garland?: boolean; s?: number; calf?: boolean; bell?: boolean; seed: number; tilt?: number};
const coatTex = (c: Coat, box: [number, number, number, number], kind: 'body' | 'head' | 'leg') => canvasTex(1024, Math.round(1024 * box[3] / box[2]), (g, w, h) => {
  const r = rng(c.seed * 31 + (kind === 'head' ? 5 : kind === 'leg' ? 9 : 1)), X = (x: number) => ((x * K - box[0]) / box[2]) * w, Y = (y: number) => h - ((y * K - box[1]) / box[3]) * h, u = (w * K) / box[2];
  g.fillStyle = c.base; g.fillRect(0, 0, w, h);
  const blob = (x: number, y: number, rx: number, ry: number, f: string) => { const n = 9, p = curve(Array.from({length: n}, (_, i) => { const a = (i / n) * 6.283, k = 0.72 + r() * 0.5; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k] as P2; }), 8); g.fillStyle = f; g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(X(a), Y(b)) : g.moveTo(X(a), Y(b)))); g.closePath(); g.fill(); };
  if (kind === 'body') { if (c.patch) { const n = c.spots ?? 4; const at0: P2[] = [[-120, 214], [-30, 176], [76, 296], [96, 176], [-160, 160], [176, 252], [20, 232]]; for (let i = 0; i < n; i++) blob(at0[i][0] + (r() - 0.5) * 26, at0[i][1] + (r() - 0.5) * 18, 34 + r() * 26, 24 + r() * 16, c.patch); }
    // hand-brushed: a warm back, a cooler belly, a few dry strokes along the ribs
    let q = g.createLinearGradient(0, Y(330), 0, Y(100)); q.addColorStop(0, 'rgba(255,240,214,.20)'); q.addColorStop(0.55, 'rgba(255,240,214,0)'); q.addColorStop(1, 'rgba(96,60,84,.30)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = -70 + i * 15; g.strokeStyle = `rgba(90,60,50,${0.05 + r() * 0.05})`; g.lineWidth = 3 * u * (0.5 + r()); g.beginPath(); g.moveTo(X(x), Y(222 - r() * 14)); g.quadraticCurveTo(X(x - 9), Y(180), X(x + 2), Y(146 + r() * 12)); g.stroke(); } }
  if (kind === 'head') { if (c.face) { blob(14, 6, 30, 30, c.face); } const q = g.createLinearGradient(X(30), 0, X(110), 0); q.addColorStop(0, 'rgba(70,46,52,0)'); q.addColorStop(1, 'rgba(70,46,52,.28)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, a = kind === 'head' ? -0.7 : 0.1 + (r() - 0.5) * 0.5, L = (8 + r() * 22) * u; g.strokeStyle = r() > 0.5 ? 'rgba(255,248,232,.10)' : 'rgba(70,44,44,.06)'; g.lineWidth = u * (1 + r() * 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
});
/** a laminated piece wearing a picture on every flat face (side projection), kraft on the cut edges */
const lam = (pts: P2[], T: number, R: number, n: number, tex: THREE.Texture, box: [number, number, number, number], edge: string, taper = 1) => {
  const g = stack(pts, T, R, n, '#ffffff', '#000000', taper), P = g.attributes.position, C = g.attributes.color as THREE.BufferAttribute, uv = g.attributes.uv as THREE.BufferAttribute; const E: number[] = [], F: number[] = [];
  for (let i = 0; i < P.count; i += 3) (C.getX(i) > 0.5 ? F : E).push(i);
  for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) - box[0]) / box[2], (P.getY(i) - box[1]) / box[3]);
  const pick = (ids: number[]) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k], s = a.itemSize, d = new Float32Array(ids.length * 3 * s); ids.forEach((id, q) => { for (let j = 0; j < 3 * s; j++) d[q * 3 * s + j] = (a.array as Float32Array)[id * s + j]; }); o.setAttribute(k, new THREE.BufferAttribute(d, s)); } return o; };
  const G = new THREE.Group(), e = pick(E); tint0(e, edge); G.add(mesh(pick(F), M.print(tex)), mesh(e)); return G;
};
const boxOf = (p: P2[]): [number, number, number, number] => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]), a = Math.min(...x) - 0.01, b = Math.min(...y) - 0.01; return [a, b, Math.max(...x) + 0.01 - a, Math.max(...y) + 0.01 - b]; };

export type CowPose = {x: number; z: number; dist: number; speed: number; yaw?: number; headYaw?: number; headPitch?: number; chew?: number; blink?: number; earFlick?: number; tail?: number; t: number};
export class Cow {
  g = new THREE.Group(); trunk = new THREE.Group(); neck = new THREE.Group(); jaw = new THREE.Group(); ears: THREE.Group[] = []; lids: THREE.Object3D[] = []; legs: {hip: THREE.Group; knee: THREE.Group; fet: THREE.Group; x: number; y: number; z: number; l1: number; l2: number; ph: number; front: boolean}[] = []; tails: THREE.Group[] = []; mala = new THREE.Group(); bell = new THREE.Group(); s: number;
  constructor(public c: Coat) {
    const s = (this.s = c.s ?? 1), edge = mixEdge(c.base), sd = c.seed; this.g.add(this.trunk);
    // trunk
    const bp = cut(S(curve(BODY, 5)), sd, 0.004, 0.045), bb = boxOf(bp), bt = coatTex(c, bb, 'body');
    this.trunk.add(lam(bp, 0.255, 0.235, c.calf ? 11 : 15, bt, bb, edge, 1.02));
    const dw = cut(S(curve(DEWLAP, 4)), sd + 2, 0.004, 0.04), tan = shade(c.base, -0.07); this.trunk.add(mesh(merge([0, 1, 2].map((i) => at(card(dw, tan, {t: 0.022, edge}), [0, 0, 0.036 - i * 0.026])))));
    if (!c.calf) this.trunk.add(mesh(at(stack(S(ell(-84, 124, 34, 22, 16)), 0.075, 0.05, 5, '#E9AFA0', '#C98A7C'), [0, 0, 0])));
    // legs: two bones and a hoof, each a small laminate
    const L = shade(c.base, -0.03), Ld = shade(c.base, -0.1), hoof = '#3B2E33';
    const defs: [number, number, number, boolean, number][] = [[-122, 168, 0.115, false, 0], [122, 156, 0.105, true, 0.25], [-122, 168, -0.115, false, 0.5], [122, 156, -0.105, true, 0.75]];
    defs.forEach(([x, y, z, front, ph], i) => {
      const l1 = front ? 72 : 80, l2 = y - l1 - 10, hip = new THREE.Group(), knee = new THREE.Group(), fet = new THREE.Group(); hip.position.set(x * K, y * K, z); this.trunk.add(hip); hip.add(knee); knee.position.y = -l1 * K; knee.add(fet); fet.position.y = -l2 * K;
      const up: P2[] = front ? [[-24, 18], [22, 20], [21, -10], [14, -44], [12, -l1 - 6], [-11, -l1 - 6], [-14, -44], [-22, -8]] : [[-34, 26], [32, 24], [34, -8], [20, -44], [10, -l1 - 6], [-14, -l1 - 6], [-22, -46], [-36, -8]];
      const lo: P2[] = [[-11, 9], [11, 9], [8.5, -14], [8, -l2 + 14], [12, -l2 + 2], [12, -l2 - 3], [-11, -l2 - 3], [-10, -l2 + 4], [-7, -l2 + 16], [-8.5, -14]];
      hip.add(mesh(stack(cut(S(curve(up, 3)), sd + i * 7, 0.0025, 0.04), front ? 0.05 : 0.062, 0.03, 5, L, edge)));
      knee.add(mesh(stack(cut(S(curve(lo, 2)), sd + i * 7 + 3, 0.002, 0.04), 0.034, 0.016, 3, i > 1 ? Ld : L, edge)));
      fet.add(mesh(merge([at(fold(0.092, 0.05, 0.078, hoof, {tw: 0.82, td: 0.85}), [0.008, -0.052, 0])])));
      this.legs.push({hip, knee, fet, x: x * K, y: y * K, z, l1: l1 * K, l2: l2 * K, ph, front});
    });
    // tail: four links and a brush
    let par: THREE.Object3D = this.trunk; const tl = [0.15, 0.15, 0.14, 0.1]; tl.forEach((l, i) => { const q = new THREE.Group(); q.position.set(i ? 0 : -174 * K, i ? -tl[i - 1] : 226 * K, 0); par.add(q); q.add(mesh(at(roll(0.017 - i * 0.003, l, Ld, 6, 0.02 - i * 0.003), [0, -l, 0]))); if (i === 3) q.add(mesh(at(stack(cut(S(curve([[-7, 6], [7, 6], [13, -18], [6, -46], [0, -54], [-7, -44], [-12, -16]], 3)), sd, 0.003, 0.02), 0.04, 0.026, 5, '#3F3036', '#7A5F62'), [0, -l, 0]))); this.tails.push(q); par = q; });
    // head
    this.neck.position.set(196 * K, 262 * K, 0); this.trunk.add(this.neck);
    const hp = cut(S(curve(HEAD, 5)), sd + 4, 0.003, 0.03), hb = boxOf(hp), ht = coatTex(c, hb, 'head'); this.neck.add(lam(hp, 0.105, 0.062, 9, ht, hb, edge, 1.3));
    const pink = c.base < '#A' ? '#C98E86' : '#EDB3A6'; this.neck.add(mesh(at(stack(cut(S(curve(MUZ, 4)), sd + 5, 0.002, 0.03), 0.085, 0.045, 7, pink, shade(pink, -0.14)), [0.004, 0, 0])));
    for (const d of [1, -1]) this.neck.add(mesh(at(gem(0.012, '#5A3036', 1), [104 * K, -46 * K, d * 0.055], [0, 0, 0], [1.2, 0.8, 0.7])));
    this.jaw.add(mesh(at(stack(cut(S(curve(JAW, 3)), sd + 6, 0.002, 0.03), 0.06, 0.03, 5, shade(pink, -0.03), shade(pink, -0.16)), [-20 * K, 40 * K, 0]))); this.jaw.position.set(20 * K, -40 * K, 0); this.neck.add(this.jaw);
    for (const d of [1, -1]) {
      // eye: a dark almond, a highlight, a lash card that drops for the blink
      const eg = new THREE.Group(); eg.position.set(46 * K, 4 * K, d * 0.1); eg.rotation.order = 'YXZ'; eg.rotation.set(rad(-24), rad(d > 0 ? 30 : 150), 0); eg.scale.setScalar(1.3);
      eg.add(mesh(at(card(ell(0, 0, 0.05, 0.038, 14), mixEdge(c.base) === '#C79F72' ? '#FFF8EC' : '#E9CDB0', {t: 0.03, edge: '#C9A98A'}), [0, 0, 0.012]))); this.neck.add(eg);
      eg.add(mesh(at(gem(0.034, '#1B1218', 2), [0, 0, 0.01], [0, 0, 0], [1.16, 0.95, 0.62])), mesh(at(gem(0.0095, '#FFFFFF', 1), [0.011, 0.013, 0.029])));
      const lid = mesh(merge([at(card(S(curve([[-11, 0], [-8, 8], [0, 11.5], [9, 8.5], [12, 0], [0, 3.4]], 4)), shade(c.face ?? c.base, -0.08), {t: 0.012, edge: '#6B4B4B'}), [0, 0, 0.034]), at(card(S([[-13, -1], [-10, 2.4], [0, 5], [11, 3.4], [15, -1], [11, 1], [0, 2.6], [-9, 0.6]]), '#2A1A20', {t: 0.006, edge: '#2A1A20'}), [0, 0.0, 0.04])])); lid.position.y = 0.004; eg.add(lid); this.lids.push(lid);
      const ear = new THREE.Group(); ear.position.set(-6 * K, 8 * K, d * 0.085); this.neck.add(ear); const ep = cut(S(curve(EAR, 4)), sd + 7, 0.002, 0.03);
      const leaf = merge([card(ep, shade(c.base, -0.05), {t: 0.02, edge}), at(card(S(curve([[10, -2], [26, -10], [46, -13], [62, -4], [46, 6], [24, 7]], 3)), '#E7A596', {t: 0.008, edge: '#D08C7E'}), [0, 0, 0.009])]); const em = mesh(leaf); em.rotation.order = 'YXZ'; em.rotation.set(rad(-12), rad(d > 0 ? -78 : -102 + 180 - 180), rad(-16)); if (d < 0) { em.rotation.y = rad(78); } ear.add(em); this.ears.push(ear);
      const hc = c.horn ?? '#E6D3A4', n = 6, hs: V3[] = Array.from({length: n + 1}, (_, i) => { const u = i / n; return [(-2 - 16 * u + 26 * u * u) * K, (26 + 84 * u) * K, d * (0.05 + 0.13 * Math.sin(u * 2.3))]; });
      if (!c.calf) this.neck.add(mesh(merge(hs.slice(1).map((p, i) => tube(hs[i], p, lerp(0.027, 0.006, i / n), i >= n - 2 ? (c.garland ? '#E8722A' : '#5B4A45') : hc, 8, lerp(0.027, 0.006, (i + 1) / n))))));
      else this.neck.add(mesh(at(gem(0.016, hc, 1), [4 * K, 36 * K, d * 0.05])));
    }
    // a tuft on the poll
    this.neck.add(mesh(merge([0, 1, 2, 3, 4].map((k) => at(card(S([[-6, -4], [5, -4], [8, 10], [2, 18], [-3, 9]]), shade(c.face ?? c.base, -0.12), {t: 0.01}), [(8 + k * 2) * K, 34 * K, (k - 2) * 0.022], [0, 80 + k * 5, -30 + k * 4])))));
    // garland: stacked marigold rounds on a ring round the neck; a brass bell on a cord
    if (c.garland) { const gm: Geo[] = [], N = 38; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, y = Math.cos(a), z = Math.sin(a), f = i % 4 === 0 ? '#D93A2B' : i % 2 ? '#F9AE1E' : '#F27A1A'; const p = new THREE.Vector3((143 - y * 14) * K, (200 + y * 88) * K, Math.sign(z) * Math.abs(z) ** 0.62 * (0.292 - 0.03 * y)), out = new THREE.Vector3(0.25, y * 0.9, z).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out); for (let k = 0; k < 4; k++) { const w = 0.043 - k * 0.0095, g = card(curve(Array.from({length: 14}, (_, m) => { const b = (m / 14) * 6.283, R = w * (m % 2 ? 1 : 0.78); return [Math.cos(b) * R, Math.sin(b) * R] as P2; }), 2), shade(f, k % 2 ? 0.05 : -0.02), {t: 0.012, edge: shade(f, -0.08)}); g.rotateZ(k * 0.5 + i); g.applyQuaternion(q); g.translate(p.x + out.x * 0.012 * k, p.y + out.y * 0.012 * k, p.z + out.z * 0.012 * k); gm.push(g); } } this.mala.position.set(150 * K, 290 * K, 0); const mg = merge(gm); mg.translate(-150 * K, -290 * K, 0); this.mala.add(mesh(mg)); this.trunk.add(this.mala); }
    if (c.bell === true) { this.trunk.add(mesh(bend([[174 * K, 222 * K, 0.1], [186 * K, 190 * K, 0.075], [184 * K, 170 * K, 0], [186 * K, 190 * K, -0.075], [174 * K, 222 * K, -0.1]], [0.009, 0.009, 0.009, 0.009, 0.009], '#8E2F2A', 5))); this.bell.position.set(185 * K, 170 * K, 0); this.bell.add(mesh(merge([at(roll(0.045, 0.075, '#E0A22E', 9, 0.026, '#B87A1C'), [0, -0.085, 0]), at(roll(0.05, 0.012, '#F3C355', 9), [0, -0.095, 0]), at(gem(0.013, '#7A4E16', 0), [0, -0.1, 0])]))); this.trunk.add(this.bell); }
    this.g.scale.set(-s, s, s);   // she is drawn facing right and walks left
  }
  pose(p: CowPose) {
    const st = 1.02, D = 0.66, a = (D * st) / 2, sc = this.s, go = clamp(p.speed / 0.22), d = p.dist / sc / st;
    this.g.position.set(p.x, 0, p.z); this.g.rotation.y = p.yaw ?? 0;
    const tr = clamp((p.speed - 0.5) / 0.4), bob = go * (0.02 + 0.03 * tr) * Math.cos(d * 4 * Math.PI + 0.6), roll_ = go * 0.045 * Math.sin(d * 2 * Math.PI + 0.4) + 0.008 * vn(p.t * 0.5, this.c.seed);
    this.trunk.position.y = -0.008 + bob; this.trunk.rotation.set(roll_, go * 0.02 * Math.sin(d * 2 * Math.PI + 1.7), go * (0.02 + 0.03 * tr) * Math.sin(d * 4 * Math.PI)); this.mala.rotation.set(-1.3 * roll_, 0, 0.09 * go * Math.sin(d * 4 * Math.PI - 0.9));
    for (const l of this.legs) {
      let u = (d + l.ph) % 1; if (u < 0) u += 1; let fx: number, fy = 0, tilt = 0;
      if (u < D) fx = a - 2 * a * (u / D); else { const w = (u - D) / (1 - D), e = w * w * (3 - 2 * w); fx = -a + 2 * a * e; fy = Math.sin(Math.PI * w) ** 1.2 * 0.085; tilt = -Math.sin(Math.PI * w) * 0.8 + (w > 0.8 ? (w - 0.8) * 1.4 : 0); }
      // standing still: a lifted hoof is put down where it is, and lifts again when she walks on
      const set = clamp(p.speed / 0.09); fy *= set; tilt *= set;
      // two-bone solve in the leg's own plane, corrected for the body's lift so the hoof stays down
      const dx = fx, dy = -(l.y + this.trunk.position.y + l.x * this.trunk.rotation.z - l.z * this.trunk.rotation.x) + 0.052 + fy, L = Math.min(Math.hypot(dx, dy), (l.l1 + l.l2) * 0.9995), base = Math.atan2(dx, -dy), A = Math.acos(clamp((l.l1 ** 2 + L * L - l.l2 ** 2) / (2 * l.l1 * L), -1, 1)), B = Math.acos(clamp((l.l1 ** 2 + l.l2 ** 2 - L * L) / (2 * l.l1 * l.l2), -1, 1)), sg = l.front ? 1 : -1;
      l.hip.rotation.z = base + sg * A; l.knee.rotation.z = -sg * (Math.PI - B); l.fet.rotation.z = -(l.hip.rotation.z + l.knee.rotation.z) + tilt;
    }
    this.neck.rotation.order = 'YXZ'; this.neck.rotation.set(0.05 * vn(p.t * 0.4, this.c.seed + 3), p.headYaw ?? 0, (p.headPitch ?? 0) + go * 0.095 * Math.sin(d * 4 * Math.PI + 2.2));
    const c = p.chew ?? 0, ct = p.t * 7.4; this.jaw.rotation.z = 0.05 - c * (0.05 + 0.06 * Math.sin(ct)); this.jaw.position.z = c * 0.014 * Math.cos(ct);
    this.lids.forEach((l) => { l.scale.y = 1 + 0 * (p.blink ?? 0); l.position.y = 0.003 - (p.blink ?? 0) * 0.024; });
    this.ears.forEach((e, i) => { const f = (p.earFlick ?? 0) * (i ? 1 : 0.6); e.position.x = -6 * K + 0.05 * clamp(Math.abs(p.headYaw ?? 0) / 0.6); e.position.z = (i ? -1 : 1) * (0.085 + 0.03 * clamp(Math.abs(p.headYaw ?? 0) / 0.6)); e.rotation.set((i ? 1 : -1) * (0.1 * vn(p.t * 0.9, this.c.seed + i * 5) + f * 0.55), (i ? 0 : 1) * 0.85 * clamp(-(p.headYaw ?? 0) / 0.6), 0.12 * vn(p.t * 0.7, this.c.seed + 8 + i)); });
    this.tails.forEach((q, i) => { const w = Math.sin(p.t * 2.1 + this.c.seed - i * 0.75), sw = 0.10 + 0.22 * clamp(vn(p.t * 0.33, this.c.seed + 21) + 0.3); q.rotation.set(sw * w * (1 + i * 0.35), 0, (i ? 0.03 : -0.16) + 0.05 * Math.sin(p.t * 1.3 + i + this.c.seed)); });
    this.bell.rotation.set(0.25 * Math.sin(p.t * 5.2 + this.c.seed) * (0.25 + go), 0, 0.3 * go * Math.sin(d * 4 * Math.PI + 1));
  }
}
const mixEdge = (b: string) => { const h = {h: 0, s: 0, l: 0}; new THREE.Color(b).getHSL(h, THREE.SRGBColorSpace); return h.l > 0.6 ? '#C79F72' : h.l > 0.3 ? shade(b, 0.14) : '#8A6A58'; };
/** a cattle egret, folded out of white card */
export class Egret { g = new THREE.Group(); hd = new THREE.Group(); constructor() { const w = '#FBF8F0', e = '#D9CDB8'; this.g.add(mesh(merge([stack(S(curve([[-32, 1], [-14, 12], [8, 15], [20, 7], [12, -6], [-8, -8]], 4)), 0.036, 0.028, 6, w, e), ...[-1, 1].map((d) => at(card(S(curve([[-40, -7], [-16, 9], [6, 11], [12, 3], [-6, -4]], 3)), '#EFE6D6', {t: 0.01, edge: '#BBAA90'}), [0, 0, d > 0 ? 0.044 : -0.036])), ...[-1, 1].map((d) => tube([0, -0.02, d * 0.014], [0.004, -0.105, d * 0.016], 0.004, '#E2A23A', 5))]))); this.hd.position.set(0.06, 0.035, 0); this.hd.add(mesh(merge([bend([[0, 0, 0], [0.018, 0.012, 0], [0.028, 0.03, 0], [0.026, 0.048, 0], [0.016, 0.064, 0], [0.011, 0.08, 0], [0.015, 0.097, 0], [0.027, 0.113, 0]], [0.017, 0.015, 0.013, 0.012, 0.011, 0.011, 0.011, 0.013], w, 7), at(gem(0.021, w, 1), [0.036, 0.122, 0], [0, 0, 0], [1.2, 0.9, 0.85]), at(roll(0.008, 0.052, '#F0A52A', 5, 0.001), [0.052, 0.12, 0], [0, 0, -100]), at(gem(0.0045, '#1B1218', 0), [0.045, 0.128, 0.016]), at(gem(0.0045, '#1B1218', 0), [0.045, 0.128, -0.016]), at(gem(0.013, '#EBC08A', 0), [0.028, 0.137, 0])]))); this.g.add(this.hd); } }
export {h1, smooth, papered};
