// The offline camera: every frame is the average of many cheap passes. In each pass the sun moves a little inside its disc, one lamp of
// the sky dome is picked, the eye moves a little across the lens, and the pixel grid shifts. Averaged, that is what real light does:
// shadows sharp at the contact and soft further out, daylight pooling into open faces and dying in the corners, a real depth of field,
// clean edges. The same pattern of passes is used for every frame, so nothing flickers.
import * as THREE from 'three';
export type Shot = {pos: THREE.Vector3; look: THREE.Vector3; fov: number; focus: number; lens: number; roll?: number};
export type Sky = {sunDir: THREE.Vector3; sun: THREE.Color; sunK: number; sunR: number; dome: (d: THREE.Vector3) => THREE.Color; domeK: number; centre: THREE.Vector3; span: number; domeSpan: number};
const vdc = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const clampN = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const QV = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Lens {
  gl: THREE.WebGLRenderer; cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.12, 420); sunL = new THREE.DirectionalLight(); domeL = new THREE.DirectionalLight();
  one: THREE.WebGLRenderTarget; dep: THREE.WebGLRenderTarget; sum2: THREE.WebGLRenderTarget; fill: THREE.ShaderMaterial; sum: THREE.WebGLRenderTarget; b1: THREE.WebGLRenderTarget; b2: THREE.WebGLRenderTarget; q: THREE.Mesh; qs = new THREE.Scene(); oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  flat = new THREE.MeshBasicMaterial({side: THREE.DoubleSide}); add: THREE.ShaderMaterial; blur: THREE.ShaderMaterial; fin: THREE.ShaderMaterial;
  constructor(public W: number, public H: number, canvas: HTMLCanvasElement, public scene: THREE.Scene, public sky: Sky) {
    this.gl = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}); this.gl.setPixelRatio(1); this.gl.setSize(W, H, false);
    this.gl.toneMapping = THREE.NoToneMapping; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.autoClear = true;
    const rt = (w: number, h: number, type: THREE.TextureDataType, depth: boolean) => new THREE.WebGLRenderTarget(w, h, {type, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter});
    this.one = rt(W, H, THREE.HalfFloatType, true); this.dep = rt(W, H, THREE.HalfFloatType, true); this.dep.depthTexture = new THREE.DepthTexture(W, H); this.dep.depthTexture.type = THREE.UnsignedIntType; this.sum2 = rt(W, H, THREE.HalfFloatType, false); this.sum = rt(W, H, THREE.FloatType, false); this.sum.texture.minFilter = this.sum.texture.magFilter = THREE.NearestFilter; this.b1 = rt(W >> 2, H >> 2, THREE.HalfFloatType, false); this.b2 = rt(W >> 2, H >> 2, THREE.HalfFloatType, false);
    for (const [l, s, n] of [[this.sunL, sky.span, 4096], [this.domeL, sky.domeSpan, 1024]] as const) { l.castShadow = true; l.shadow.mapSize.set(n, n); const c = l.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 260; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 1; scene.add(l, l.target); }
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.qs.add(this.q);
    const sm = (f: string, u: any, o: any = {}) => new THREE.ShaderMaterial({vertexShader: QV, fragmentShader: 'varying vec2 v; ' + f, uniforms: u, depthTest: false, depthWrite: false, ...o});
    this.add = sm('uniform sampler2D t; uniform float k; void main(){ vec3 c = min(texture2D(t, v).rgb, vec3(9.)); gl_FragColor = vec4(c * k, 1.); }', {t: {value: null}, k: {value: 1}}, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true});
    this.blur = sm('uniform sampler2D t; uniform vec2 d; uniform float cutoff; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -9; i <= 9; i++) { float g = exp(-float(i * i) / 32.); vec3 c = texture2D(t, v + d * float(i)).rgb; if (cutoff > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cutoff, cutoff * 2.2, l); } s += c * g; w += g; } gl_FragColor = vec4(s / w, 1.); }', {t: {value: null}, d: {value: new THREE.Vector2()}, cutoff: {value: 0}});
    // the lens is sampled at N points; between them a blurred highlight would show as a scatter of dots. Close the gaps: a small disc, a third
    // of the blur's own width, gathered only from things that are themselves out of focus.
    this.fill = sm(`uniform sampler2D t; uniform sampler2D d; uniform vec2 px; uniform float A, foc, gap; const float n = .12, f = 420.;
      float z(vec2 u){ float q = texture2D(d, u).x * 2. - 1.; return 2. * n * f / (f + n - q * (f - n)); } float coc(float Z){ return min(abs(A * (Z - foc) / Z), 70.); }
      void main(){ float c0 = coc(z(v)); float mx = c0; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; mx = max(mx, coc(z(v + vec2(cos(a), sin(a)) * px * 14.)) - 6.); } float R = mx * gap; vec3 s = texture2D(t, v).rgb; float w = 1.; if (R > .5) for (int i = 1; i <= 36; i++) { float r = sqrt(float(i) / 36.) * R, a = float(i) * 2.39996; vec2 u = v + vec2(cos(a), sin(a)) * r * px; float c = coc(z(u)) * gap; float k = smoothstep(r - 1.2, r + .6, max(c, .0)) ; s += texture2D(t, u).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.); }`, {t: {value: null}, d: {value: null}, px: {value: new THREE.Vector2(1 / W, 1 / H)}, A: {value: 0}, foc: {value: 1}, gap: {value: 0.33}});
    // the print: a soft shoulder per channel around a warm-cool split, bloom, a slight falloff, fine grain
    this.fin = sm(`uniform sampler2D t; uniform sampler2D b; uniform float seed; uniform float expo; uniform vec2 res;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453); }
      vec3 sh(vec3 x){ x = max(x, 0.); return x * (1. + x / 5.5) / (1. + x * .72); }
      void main(){ vec3 c = texture2D(t, v).rgb * expo + texture2D(b, v).rgb * .20; vec2 p = v - .5; c *= 1. - dot(p, p) * .42;
        c = sh(c * 1.32); float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, 1.16), 0.);
        c = mix(c * vec3(.965, .97, 1.06), c * vec3(1.035, 1.0, .955), smoothstep(.02, .5, l));
        vec3 s = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); s = mix(s, s * s * (3. - 2. * s), .22);
        s += (h(floor(v * res)) - .5) * .016; gl_FragColor = vec4(s, 1.); }`, {t: {value: null}, b: {value: null}, seed: {value: 0}, expo: {value: 1}, res: {value: new THREE.Vector2(W, H)}});
  }
  quad(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.q.material = m; this.gl.setRenderTarget(to); this.gl.render(this.qs, this.oc); }
  early = true; lay = new THREE.MeshBasicMaterial({side: THREE.DoubleSide, colorWrite: false});
  twice(cam: THREE.Camera) { const gl = this.gl, S = this.scene, hid: THREE.Object3D[] = []; S.traverse((o: any) => { if (o.isMesh && o.visible && (o.material.transparent || o.material.alphaTest)) { o.visible = false; hid.push(o); } }); const u = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; S.overrideMaterial = this.lay; gl.render(S, cam); S.overrideMaterial = null; hid.forEach((o) => (o.visible = true)); gl.shadowMap.autoUpdate = u; gl.autoClear = false; gl.render(S, cam); gl.autoClear = true; }
  render(s: Shot, N: number, frame: number, expo = 1, before?: (i: number) => void) {
    const {gl, cam, sky, W, H} = this; cam.fov = s.fov; cam.aspect = W / H; const f = s.pos.clone(), dir = s.look.clone().sub(s.pos).normalize(), right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, dir);
    const R = s.lens;   // the lens radius in metres: a miniature's lens is huge against the set
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(s.pos, s.look, new THREE.Vector3(0, 1, 0)));
    gl.setRenderTarget(this.sum); gl.setClearColor(0, 1); gl.clear(); gl.autoClear = true;
    const sr = new THREE.Vector3().crossVectors(sky.sunDir, new THREE.Vector3(0, 1, 0)).normalize(), su = new THREE.Vector3().crossVectors(sr, sky.sunDir);
    const E = H / 2 / Math.tan((s.fov * Math.PI) / 360);
    for (let i = 0; i < N; i++) {
      before?.(i);
      // sun
      const a = 6.2832 * vdc(i + 1, 3), r = Math.sqrt((i + 0.5) / N) * sky.sunR, d = sky.sunDir.clone().addScaledVector(sr, Math.cos(a) * r).addScaledVector(su, Math.sin(a) * r).normalize();
      this.sunL.position.copy(sky.centre).addScaledVector(d, 120); this.sunL.target.position.copy(sky.centre); this.sunL.color.copy(sky.sun); this.sunL.intensity = sky.sunK;
      // one lamp of the sky, chosen by its share of the light on a level surface
      const u = (i + 0.5) / N, ph = 6.2832 * vdc(i + 1, 2), ct = Math.sqrt(1 - u * 0.93), st = Math.sqrt(1 - ct * ct), e = new THREE.Vector3(Math.cos(ph) * st, ct, Math.sin(ph) * st);
      this.domeL.position.copy(sky.centre).addScaledVector(e, 120); this.domeL.target.position.copy(sky.centre); this.domeL.color.copy(sky.dome(e)); this.domeL.intensity = sky.domeK / Math.max(ct, 0.3);
      // eye on the lens, picture plane sheared so the focus distance stays put, sub-pixel shift
      const b = 6.2832 * vdc(i + 1, 5), lr = Math.sqrt(vdc(i + 1, 7)) * R, lx = Math.cos(b) * lr, ly = Math.sin(b) * lr;
      cam.position.copy(f).addScaledVector(right, lx).addScaledVector(up, ly); cam.quaternion.copy(q); if (s.roll) cam.rotateZ(s.roll);
      cam.setViewOffset(W, H, (vdc(i + 1, 2) - 0.5) - (lx / s.focus) * E, (vdc(i + 1, 3) - 0.5) + (ly / s.focus) * E, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      gl.setRenderTarget(this.one); gl.setClearColor(0, 1); if (this.early) this.twice(cam); else gl.render(this.scene, cam);
      this.add.uniforms.t.value = this.one.texture; this.add.uniforms.k.value = 1 / N; gl.autoClear = false; this.quad(this.add, this.sum); gl.autoClear = true; if (i % 2) { const c = gl.getContext(), px = new Float32Array(4); c.readPixels(0, 0, 1, 1, c.RGBA, c.FLOAT, px); if (c.isContextLost()) throw new Error('context lost'); }
    }
    // one still pass from the middle of the lens for its depths
    cam.position.copy(f); cam.quaternion.copy(q); if (s.roll) cam.rotateZ(s.roll); cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const ov = this.scene.overrideMaterial, sh = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; const gls: THREE.Object3D[] = []; this.scene.traverse((o: any) => { if (o.isMesh && o.visible && o.material.transparent) { o.visible = false; gls.push(o); } }); this.scene.overrideMaterial = this.flat; gl.setRenderTarget(this.dep); gl.render(this.scene, cam); this.scene.overrideMaterial = ov; gl.shadowMap.autoUpdate = sh; gls.forEach((o) => (o.visible = true));
    const Fu = this.fill.uniforms; Fu.t.value = this.sum.texture; Fu.d.value = this.dep.depthTexture; Fu.A.value = (R / s.focus) * E; Fu.foc.value = s.focus; Fu.gap.value = clampN(2.1 / Math.sqrt(N), 0.18, 0.6); this.quad(this.fill, this.sum2);
    const B = this.blur.uniforms; B.t.value = this.sum2.texture; B.d.value.set(1.6 / (W >> 2), 0); B.cutoff.value = 1.25; this.quad(this.blur, this.b1); B.t.value = this.b1.texture; B.d.value.set(0, 1.6 / (H >> 2)); B.cutoff.value = 0; this.quad(this.blur, this.b2);
    const U = this.fin.uniforms; U.t.value = this.sum2.texture; U.b.value = this.b2.texture; U.seed.value = (frame % 97) * 1.7; U.expo.value = expo; this.quad(this.fin, null);
  }
}
