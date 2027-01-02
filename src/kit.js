// Alat bantu: pembuat geometri (digabung jadi sedikit draw call), material, partikel.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
// Peredaman yang tidak bergantung pada frame rate.
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const dampAngle = (a, b, rate, dt) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-rate * dt));
};

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
export const MAT = {
  matte: std({ roughness: 0.82, metalness: 0 }),
  gloss: std({ roughness: 0.28, metalness: 0.05 }),
  metal: std({ roughness: 0.34, metalness: 0.55 }),
  glass: new THREE.MeshStandardMaterial({
    color: "#cfefff", transparent: true, opacity: 0.26, roughness: 0.08,
    metalness: 0.1, depthWrite: false,
  }),
};

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(),
  P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();

// Mengumpulkan bentuk berwarna lalu menggabungkannya per material.
export class Builder {
  constructor() { this.parts = {}; this.ox = 0; this.oz = 0; }
  at(x, z) { this.ox = x; this.oz = z; return this; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes))
      if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    const s = o.s || [1, 1, 1];
    M.compose(P.set(x + this.ox, y, z + this.oz), Q.setFromEuler(EU.set(...(o.rot || [0, 0, 0]))), S.set(...s));
    g.applyMatrix4(M);
    C.set(color);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    (this.parts[o.m || "matte"] ||= []).push(g);
    return this;
  }
  // y selalu sisi bawah untuk kotak & silinder
  box(w, h, d, x, y, z, color, o = {}) {
    const r = Math.min(o.r ?? 0.035, w / 2.01, h / 2.01, d / 2.01);
    return this.add(r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o);
  }
  cyl(rt, rb, h, x, y, z, color, o = {}) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 20), color, x, y + h / 2, z, o);
  }
  sph(r, x, y, z, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 18, o.seg2 || 12), color, x, y, z, o); }
  cap(r, l, x, y, z, color, o = {}) { return this.add(new THREE.CapsuleGeometry(r, l, 5, 12), color, x, y, z, o); }
  tor(r, t, x, y, z, color, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 8, 24, o.arc || Math.PI * 2), color, x, y, z, o); }
  geometry() { return mergeGeometries(Object.values(this.parts).flat()); }
  build(shadow = true) {
    const g = new THREE.Group();
    for (const [m, list] of Object.entries(this.parts)) {
      const mesh = new THREE.Mesh(mergeGeometries(list), MAT[m]);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}
export const make = (fn) => { const b = new Builder(); fn(b); return b.build(); };
export const geom = (fn) => { const b = new Builder(); fn(b); return b.geometry(); };

export function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.redraw = (d) => { d(g, w, h); t.needsUpdate = true; };
  return t;
}
export function plane(w, h, tex, o = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !!o.transparent, toneMapped: false }));
}
// Layar digital kecil (timbangan, oven); hanya digambar ulang jika teks berubah.
export function screen(w, h) {
  const tex = canvasTexture(128, 48, () => {}), m = plane(w, h, tex);
  let last;
  m.set = (text, color) => {
    if (last === text + color) return;
    last = text + color;
    tex.redraw((g) => {
      g.fillStyle = "#0b1220"; g.fillRect(0, 0, 128, 48);
      g.fillStyle = color; g.font = "bold 34px monospace"; g.textAlign = "center"; g.fillText(text, 64, 36);
    });
  };
  return m;
}

// Partikel bergaya kartun. Bentuk: gumpalan, bintang, hati, nada, daun.
const flat = (draw, depth = 0.25) => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -depth / 2); return g; };
const SHAPES = {
  puff: () => new THREE.IcosahedronGeometry(1, 1),
  star: () => flat((s) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = (i * Math.PI) / 5; s[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r); } }),
  heart: () => flat((s) => { s.moveTo(0, -1); s.bezierCurveTo(-1.5, 0.1, -0.9, 1.1, 0, 0.4); s.bezierCurveTo(0.9, 1.1, 1.5, 0.1, 0, -1); }),
  note: () => flat((s) => { s.moveTo(0.1, -0.6); s.lineTo(0.1, 1); s.lineTo(0.8, 0.7); s.lineTo(0.8, 0.35); s.lineTo(0.28, 0.55); s.lineTo(0.28, -0.65); s.absellipse(-0.1, -0.68, 0.4, 0.3, 0, -Math.PI * 1.9, true); }),
  leaf: () => flat((s) => { s.moveTo(0, -1); s.quadraticCurveTo(0.8, 0, 0, 1); s.quadraticCurveTo(-0.8, 0, 0, -1); }, 0.08),
};
export class Particles {
  constructor(scene) {
    this.sets = {};
    for (const [k, fn] of Object.entries(SHAPES)) {
      const max = k === "puff" ? 700 : 120;
      const mesh = new THREE.InstancedMesh(fn(), new THREE.MeshStandardMaterial({ roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.12 }), max);
      mesh.frustumCulled = false; mesh.count = 0; mesh.setColorAt(0, C.set("#fff")); scene.add(mesh);
      this.sets[k] = { mesh, max, list: [] };
    }
  }
  emit(x, y, z, color, o = {}) {
    const set = this.sets[o.k || "puff"]; if (set.list.length >= set.max) return;
    const j = o.spread ?? 0.1, v = o.v || [0, 0.5, 0], jv = o.jv ?? 0.25, r = () => Math.random() - 0.5;
    set.list.push({
      x: x + r() * j, y: y + r() * j * 0.5, z: z + r() * j,
      vx: v[0] + r() * jv, vy: v[1] + r() * jv, vz: v[2] + r() * jv,
      g: o.g || 0, life: 0, max: (o.life || 0.9) * (0.7 + Math.random() * 0.6), sway: o.sway || 0, ph: Math.random() * 6, spin: (o.spin || 0) * r() * 2, rot: r() * (o.spin ? 6 : 0.5),
      size: (o.size || 0.04) * (0.7 + Math.random() * 0.6), grow: o.grow || 0, floor: o.floor ?? 0.02, color,
    });
  }
  // ledakan kecil ke segala arah
  burst(x, y, z, colors, n, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = (o.speed || 1.4) * (0.5 + Math.random() * 0.7); this.emit(x, y, z, colors[i % colors.length], { g: 4, life: 1, size: 0.07, spin: 4, ...o, v: [Math.cos(a) * s, (o.up ?? 2.2) * (0.6 + Math.random() * 0.6), Math.sin(a) * s] }); } }
  update(dt, cam) {
    for (const [k, set] of Object.entries(this.sets)) {
      const { mesh } = set; let n = 0; if (!set.list.length && !mesh.count) continue;
      set.list = set.list.filter((p) => (p.life += dt) < p.max);
      for (const p of set.list) {
        p.vy -= p.g * dt; const sw = p.sway ? Math.sin(p.life * 3 + p.ph) * p.sway * dt : 0;
        p.x += p.vx * dt + sw; p.y += p.vy * dt; p.z += p.vz * dt + sw * 0.5;
        if (p.y < p.floor) { p.y = p.floor; p.vx *= 0.8; p.vz *= 0.8; p.vy = 0; }
        const u = p.life / p.max, s = p.size * (1 + p.grow * u) * smooth(u * 8) * (1 - smooth((u - 0.45) / 0.55));
        if (k === "puff") Q.identity(); else Q.copy(cam.quaternion).multiply(QZ.setFromAxisAngle(AZ, p.rot + p.spin * p.life));
        mesh.setMatrixAt(n, M.compose(P.set(p.x, p.y, p.z), Q, S.setScalar(Math.max(0.0001, s)))); mesh.setColorAt(n++, C.set(p.color));
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    }
  }
}
const QZ = new THREE.Quaternion(), AZ = new THREE.Vector3(0, 0, 1);

// Kain berlipit: rings = [y, jari-jari, kedalaman lipatan].
export function drape(rings, folds = 11, flatZ = 0.88) {
  const seg = 66, pos = [], idx = [], R = rings.length;
  for (const [y, r, f] of rings) for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, q = r + Math.sin(a * folds) * f; pos.push(Math.sin(a) * q, y + Math.cos(a * folds) * f * 0.25, Math.cos(a) * q * flatZ); }
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// Kumpulan objek seragam; set(i, skala) dengan animasi muncul yang memantul.
export class Pool {
  constructor(geo, mat, spots, parent) {
    this.mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.spots = spots; this.cur = spots.map(() => 0); this.vel = spots.map(() => 0);
    this.first = true;
    parent.add(this.mesh);
  }
  update(dt, target) {
    let any = false;
    Q.identity();
    dt = Math.min(dt, 0.05);
    for (let i = 0; i < this.spots.length; i++) {
      const t = typeof target === "function" ? target(i) : i < target ? 1 : 0;
      if (this.first) this.cur[i] = t;
      if (t === 0 && this.cur[i] < 0.02) { this.cur[i] = 0; this.vel[i] = 0; }
      else {
        this.vel[i] += ((t - this.cur[i]) * 190 - this.vel[i] * 17) * dt;
        this.cur[i] = Math.max(0, this.cur[i] + this.vel[i] * dt);
      }
      const p = this.spots[i], s = this.cur[i];
      if (s > 0) any = true;
      if (p[3]) Q.setFromAxisAngle(P.set(0, 1, 0), p[3]); else Q.identity();
      this.mesh.setMatrixAt(i, M.compose(P.set(p[0], p[1], p[2]), Q, S.setScalar(Math.max(s, 0.0001))));
    }
    this.first = false;
    this.mesh.visible = any;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Roti & donat
const crust = "#7a4515";
// 16 jenis roti, urutan sama dengan daftar ROTI di index.html.
const TOP = "#d9964a", DEEP = "#b8692b", SIDE = "#f0cf96", SEG = { seg: 20, seg2: 11 };
const kenong = (b, r) => { b.sph(r, 0, r * 0.45, 0, TOP, { s: [1, 0.72, 1], ...SEG }); b.sph(r * 0.3, 0, r * 1.08, 0, DEEP, { s: [1, 0.6, 1], ...SEG }); };
const sobek = (b, nx, nz, r, c = TOP) => { b.box(nx * r * 1.7, r * 0.7, nz * r * 1.7, 0, 0, 0, SIDE, { r: 0.015 }); for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) b.sph(r, (x - (nx - 1) / 2) * r * 1.65, r * 0.8, (z - (nz - 1) / 2) * r * 1.65, c, { s: [0.95, 0.75, 0.95], seg: 10, seg2: 7 }); };
const rotiO = (b, r) => { b.sph(r, 0, r * 0.42, 0, "#a8642f", { s: [1, 0.68, 1], ...SEG }); for (const q of [0.22, 0.46, 0.7]) b.tor(r * q, r * 0.05, 0, r * (0.42 + 0.68 * Math.sqrt(1 - q * q)), 0, "#6b3517", { rot: [Math.PI / 2, 0, 0] }); };
const roll = (b, r, l) => { b.cap(r, l, 0, r, 0, "#d9a05c", { rot: [0, 0, Math.PI / 2], ...SEG }); for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, a = i * 2.4, q = Math.sqrt((i + 1) / 35) * r * 0.9; b.box(r * 0.42, r * 0.13, r * 0.13, s * (l / 2 + Math.sqrt(r * r - q * q)), r + Math.sin(a) * q, Math.cos(a) * q, i % 3 ? "#9a5a26" : "#7a4218", { r: 0.002, rot: [a, i * 0.9, i * 0.5] }); } for (const x of [-0.3, 0, 0.3]) b.tor(r * 1.0, r * 0.035, x * l, r, 0, "#b3742f", { rot: [0, Math.PI / 2, 0] }); };
export const BREAD = [
  geom((b) => kenong(b, 0.1)),
  geom((b) => { b.box(0.19, 0.1, 0.19, 0, 0, 0, SIDE, { r: 0.03 }); b.box(0.185, 0.05, 0.185, 0, 0.07, 0, TOP, { r: 0.024 }); b.sph(0.035, 0, 0.12, 0, DEEP, { s: [1, 0.5, 1], ...SEG }); }),
  geom((b) => kenong(b, 0.125)),
  geom((b) => { b.sph(0.1, 0, 0.045, 0, TOP, { s: [1.35, 0.68, 0.8], ...SEG }); b.box(0.2, 0.02, 0.035, 0, 0.1, 0, "#fff7e0", { r: 0.008 }); for (let i = 0; i < 6; i++) b.sph(0.013, -0.085 + i * 0.034, 0.118, (i % 2 ? 1 : -1) * 0.012, ["#ef4444", "#22c55e", "#facc15"][i % 3], { seg: 6, seg2: 5 }); }),
  geom((b) => sobek(b, 3, 2, 0.05)),
  geom((b) => sobek(b, 2, 2, 0.062)),
  geom((b) => sobek(b, 3, 3, 0.055)),
  geom((b) => { sobek(b, 3, 2, 0.05); for (let x = -1; x <= 1; x++) for (const z of [-0.5, 0.5]) b.sph(0.034, x * 0.0825, 0.066, z * 0.0825, "#4a2410", { s: [1, 0.42, 1], seg: 10, seg2: 6 }); }),
  geom((b) => { b.box(0.2, 0.08, 0.17, 0, 0, 0, SIDE, { r: 0.03 }); b.box(0.195, 0.045, 0.165, 0, 0.055, 0, "#e0a14a", { r: 0.02 }); for (const o of [-0.055, 0, 0.055]) { b.box(0.185, 0.01, 0.012, 0, 0.097, o, DEEP, { r: 0.004 }); b.box(0.012, 0.01, 0.155, o * 1.15, 0.099, 0, DEEP, { r: 0.004 }); } }),
  geom((b) => { b.cap(0.055, 0.17, 0, 0.055, 0, TOP, { rot: [0, 0, Math.PI / 2], s: [1, 1, 1] }); for (const x of [-0.075, -0.025, 0.025, 0.075]) b.box(0.014, 0.014, 0.07, x, 0.104, 0, "#fbe3b4", { rot: [0, 0.5, 0], r: 0.005 }); }),
  geom((b) => rotiO(b, 0.072)),
  geom((b) => rotiO(b, 0.12)),
  geom((b) => { for (const [o, c] of [[0, TOP], [Math.PI, "#c47d36"]]) for (let i = 0; i < 9; i++) { const t = i / 8, a = t * Math.PI * 2 + o; b.sph(0.037, -0.11 + t * 0.22, 0.045 + Math.cos(a) * 0.018, Math.sin(a) * 0.035, c, { seg: 8, seg2: 6 }); } b.box(0.2, 0.008, 0.02, 0, 0.096, 0, "#fff7e0", { r: 0.003 }); }),
  geom((b) => { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.sph(0.044, -0.088 + i * 0.044, 0.042 + (i % 2) * 0.008, s * 0.03, i % 2 ? TOP : "#c9843a", { s: [1.25, 0.8, 0.75], rot: [0, s * 0.7, 0], seg: 9, seg2: 6 }); }),
  geom((b) => roll(b, 0.043, 0.1)),
  geom((b) => roll(b, 0.06, 0.15)),
];
export const BUN = geom((b) => b.sph(0.075, 0, 0.035, 0, "#fbe6bd", { s: [1, 0.72, 1], seg: 12, seg2: 8 }));
export const DONUTS = ["#5b2f14", "#f472b6", "#fde047", "#86efac"].map((c) =>
  geom((b) => { b.tor(0.06, 0.038, 0, 0.038, 0, "#d68a32", { rot: [Math.PI / 2, 0, 0] }); b.tor(0.06, 0.034, 0, 0.052, 0, c, { rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.9] }); }));
export const BOX = geom((b) => { b.box(0.3, 0.2, 0.24, 0, 0, 0, "#d6a15f", { r: 0.015 }); b.box(0.055, 0.204, 0.244, 0, 0, 0, "#f5deb3", { r: 0.01 }); b.box(0.09, 0.07, 0.01, 0.09, 0.07, 0.121, "#fff7ed", { r: 0.003 }); });
export const BAG = geom((b) => { b.box(0.17, 0.19, 0.12, 0, 0, 0, "#eaf5ff", { r: 0.05 }); b.cyl(0.06, 0.03, 0.05, 0, 0.18, 0, "#eaf5ff", { seg: 10 }); b.box(0.1, 0.07, 0.01, 0, 0.06, 0.058, "#3b82f6", { r: 0.004 }); });
export const SACK = geom((b) => {
  b.box(0.52, 0.2, 0.36, 0, 0, 0, "#f3dfb6", { r: 0.09 }); b.box(0.06, 0.16, 0.3, -0.25, 0.02, 0, "#e3c48c", { r: 0.03 }); b.box(0.06, 0.16, 0.3, 0.25, 0.02, 0, "#e3c48c", { r: 0.03 });
  b.box(0.26, 0.012, 0.2, 0, 0.194, 0, "#c96f2e", { r: 0.005 }); b.box(0.19, 0.012, 0.13, 0, 0.199, 0, "#fff3d6", { r: 0.005 });
});
// Bahan gudang, urutan sama dengan rak di game.
export const GOODS = {
  flour: SACK,
  butter: geom((b) => { b.box(0.42, 0.2, 0.34, 0, 0, 0, "#facc15", { r: 0.02 }); b.box(0.424, 0.07, 0.344, 0, 0.065, 0, "#fff7cc", { r: 0.02 }); }),
  gula: geom((b) => { b.box(0.42, 0.2, 0.34, 0, 0, 0, "#f8fafc", { r: 0.08 }); b.box(0.24, 0.012, 0.18, 0, 0.194, 0, "#ec4899", { r: 0.005 }); }),
  susu: geom((b) => { for (const x of [-0.11, 0.11]) for (const z of [-0.09, 0.09]) { b.cyl(0.085, 0.085, 0.19, x, 0, z, "#60a5fa", { seg: 14 }); b.cyl(0.088, 0.088, 0.06, x, 0.06, z, "#fff", { seg: 14 }); } }),
  ragi: geom((b) => { b.box(0.4, 0.2, 0.32, 0, 0, 0, "#dc2626", { r: 0.02 }); b.box(0.2, 0.012, 0.16, 0, 0.194, 0, "#fde68a", { r: 0.005 }); }),
  choco: geom((b) => { b.box(0.42, 0.2, 0.34, 0, 0, 0, "#5b2f14", { r: 0.02 }); b.box(0.424, 0.05, 0.344, 0, 0.075, 0, "#eab308", { r: 0.015 }); }),
  telur: geom((b) => { b.box(0.42, 0.07, 0.34, 0, 0, 0, "#9ca3af", { r: 0.02 }); for (let i = 0; i < 12; i++) b.sph(0.042, -0.14 + (i % 4) * 0.093, 0.1, -0.1 + Math.floor(i / 4) * 0.1, i % 3 ? "#e8b98a" : "#f3d3ae", { s: [1, 1.3, 1], seg: 8, seg2: 6 }); }),
  abon: geom((b) => { b.box(0.4, 0.2, 0.32, 0, 0, 0, "#a8622c", { r: 0.06 }); b.box(0.24, 0.012, 0.18, 0, 0.194, 0, "#fde68a", { r: 0.005 }); }),
};
export { crust };
