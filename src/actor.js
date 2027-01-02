// Karakter chibi: kerangka prosedural dengan IK dua tulang untuk lengan & kaki.
// Setiap gerakan hanya menentukan target pose; peredaman membuat semua perpindahan halus.
import * as THREE from "three";
import { Builder, MAT, make, clamp, lerp, smooth, damp, dampAngle, BREAD, BUN, BOX, BAG, drape } from "./kit.js";

const SKIN = "#ffd3ae", DARK = "#3b2116";
const STAFF = [
  { hair: "#5b3018", shirt: "#60a5fa", apron: "#fff7ed", style: 0 },
  { hair: "#2b1b17", shirt: "#f472b6", apron: "#fef3c7", style: 1 },
  { hair: "#1f2937", shirt: "#4ade80", apron: "#ffffff", style: 0 },
  { hair: "#7c2d12", shirt: "#c084fc", apron: "#ffe4e6", style: 2 },
];
const SPECIAL = {
  7: { shirt: "#ef4444", apron: "#fff1f2", hat: "visor" },
  8: { shirt: "#14b8a6", apron: "#fbcfe8" },
  10: { shirt: "#f97316", apron: "#fde047", hat: "cap" },
};
const SHIRTS = ["#ef4444", "#8b5cf6", "#f59e0b", "#0ea5e9", "#10b981", "#ec4899"],
  HAIRS = ["#3b2314", "#111827", "#a16207", "#7f1d1d"];
const FEMALE = ["Sari", "Dewi", "Rina", "Lina"];
const SCALE = 1.22;

const ARM = 0.18, LEG = 0.165;
const DOWN = new THREE.Vector3(0, -1, 0);
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(),
  qq = new THREE.Quaternion(), ee = new THREE.Euler(), mm = new THREE.Matrix4();

function limb(rt, rb, c1, c2, end) {
  const upper = make((b) => b.cap(rt, ARM - rt * 0.6, 0, -ARM / 2, 0, c1));
  const lower = make((b) => { b.cap(rb, ARM - rb * 0.6, 0, -ARM / 2, 0, c2); end?.(b); });
  return { upper, lower };
}
function bone(mesh, a, b) {
  v4.subVectors(b, a); const l = v4.length() || 1e-4;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(DOWN, v4.divideScalar(l));
  mesh.scale.y = l / ARM;
}
// Dua tulang: cari posisi siku/lutut menuju arah "pole".
function ik(a, t, len, pole, part) {
  v1.subVectors(t, a); let d = v1.length();
  const max = len * 2.3;
  if (d > max) { v1.multiplyScalar(max / d); d = max; t = v3.copy(a).add(v1); } else t = v3.copy(t);
  v1.divideScalar(d || 1);
  const h = Math.sqrt(Math.max(0, len * len - (d * d) / 4));
  pole.addScaledVector(v1, -pole.dot(v1)).normalize();
  const mid = v2.copy(a).addScaledVector(v1, d / 2).addScaledVector(pole, h).clone();
  bone(part.upper, a, mid); bone(part.lower, mid, t);
}

// ---- benda yang dipegang ----
const tray = (b) => { b.box(0.5, 0.025, 0.3, 0, 0, 0, "#64748b", { m: "metal", r: 0.01 }); b.box(0.5, 0.045, 0.02, 0, 0, 0.14, "#475569", { m: "metal", r: 0.008 }); b.box(0.5, 0.045, 0.02, 0, 0, -0.14, "#475569", { m: "metal", r: 0.008 }); };
const withItems = (fn, geo, n) => { const g = make(fn); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, MAT.matte); m.position.set(-0.16 + (i % 3) * 0.16, 0.025, i < 3 ? -0.065 : 0.07); m.castShadow = true; g.add(m); } return g; };
const PROPS = {
  flour: () => make((b) => { b.cyl(0.15, 0.1, 0.13, 0, -0.06, 0, "#cbd5e1", { m: "metal" }); b.sph(0.135, 0, 0.065, 0, "#fffaf0", { s: [1, 0.5, 1] }); }),
  bucket: () => make((b) => { b.cyl(0.14, 0.11, 0.2, 0, -0.1, 0, "#3b82f6", { m: "gloss" }); b.cyl(0.125, 0.125, 0.01, 0, 0.095, 0, "#bfe3ff", { m: "gloss" }); b.tor(0.135, 0.01, 0, 0.1, 0, "#e2e8f0", { arc: Math.PI }); }),
  butter: () => make((b) => { b.box(0.22, 0.11, 0.13, 0, -0.05, 0, "#facc15"); b.box(0.09, 0.115, 0.135, -0.07, -0.05, 0, "#fff7cc"); }),
  choco: () => make((b) => { b.box(0.24, 0.06, 0.16, 0, -0.03, 0, "#5b2f14", { m: "gloss" }); for (const x of [-0.07, 0, 0.07]) for (const z of [-0.035, 0.035]) b.box(0.055, 0.02, 0.055, x, 0.025, z, "#74401f", { r: 0.01 }); }),
  dough: () => make((b) => b.sph(0.18, 0, 0, 0, "#fbe6bd", { s: [1, 0.72, 0.9] })),
  telur: () => make((b) => { b.box(0.24, 0.04, 0.17, 0, -0.04, 0, "#9ca3af", { r: 0.01 }); for (let i = 0; i < 6; i++) b.sph(0.035, -0.075 + (i % 3) * 0.075, 0.02, -0.04 + Math.floor(i / 3) * 0.08, "#e8b98a", { s: [1, 1.3, 1] }); }),
  trayRaw: () => withItems(tray, BUN, 6),
  trayBaked: () => withItems(tray, BREAD[3], 6),
  box: () => { const m = new THREE.Mesh(BOX, MAT.matte); m.castShadow = true; m.position.y = -0.1; return m; },
  bag: () => { const m = new THREE.Mesh(BAG, MAT.matte); m.castShadow = true; m.position.y = -0.08; return m; },
  bread: () => make((b) => { b.box(0.2, 0.2, 0.12, 0, -0.11, 0, "#f3c98b", { r: 0.02 }); b.cap(0.035, 0.18, -0.03, 0.13, 0, "#d68a32", { rot: [0, 0, 0.2] }); b.cap(0.035, 0.16, 0.05, 0.12, 0, "#c9843a", { rot: [0, 0, -0.2] }); }),
  rack: () => { const g = make((b) => rackFrame(b)); for (let t = 0; t < 6; t++) for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(BUN, MAT.matte); m.position.set(-0.2 + i * 0.13, 0.2 + t * 0.15, 0); g.add(m); } return g; },
  scoop: () => make((b) => { b.cyl(0.05, 0.07, 0.12, 0, -0.06, 0.07, "#e2e8f0", { m: "metal", rot: [Math.PI / 2, 0, 0] }); b.cyl(0.014, 0.014, 0.13, 0, -0.06, -0.05, "#8b5a34", { rot: [Math.PI / 2, 0, 0], seg: 8 }); }),
  brush: () => make((b) => { b.box(0.12, 0.04, 0.05, 0, -0.07, 0.06, "#fde68a", { r: 0.01 }); b.cyl(0.014, 0.014, 0.17, 0, -0.08, -0.03, "#b45309", { rot: [Math.PI / 2, 0, 0], seg: 8 }); }),
  skimmer: () => make((b) => { b.cyl(0.08, 0.08, 0.015, 0, -0.12, 0.2, "#cbd5e1", { m: "metal" }); b.cyl(0.012, 0.012, 0.3, 0, -0.14, 0.05, "#64748b", { m: "metal", rot: [1.25, 0, 0], seg: 8 }); }),
  shaker: () => make((b) => { b.cyl(0.04, 0.045, 0.1, 0, -0.05, 0.04, "#f472b6", { m: "gloss" }); b.sph(0.04, 0, -0.05, 0.04, "#fff"); }),
  broom: () => make((b) => { b.cyl(0.014, 0.014, 0.75, 0, -0.35, 0, "#b45309", { seg: 8 }); b.cyl(0.05, 0.12, 0.17, 0, -0.5, 0, "#eab308", { seg: 10 }); b.cyl(0.055, 0.055, 0.03, 0, -0.35, 0, "#dc2626", { seg: 10 }); }),
  clipboard: () => make((b) => { b.box(0.2, 0.015, 0.26, 0, 0, 0, "#b45309", { r: 0.006 }); b.box(0.17, 0.012, 0.22, 0, 0.01, 0, "#ffffff", { r: 0.004 }); b.box(0.07, 0.02, 0.03, 0, 0.015, -0.11, "#64748b", { m: "metal", r: 0.006 }); }),
  spoon: () => make((b) => { b.sph(0.026, 0, 0, 0.07, "#e2e8f0", { m: "metal", s: [1, 0.5, 1.2] }); b.cyl(0.008, 0.008, 0.1, 0, -0.05, 0.02, "#cbd5e1", { m: "metal", rot: [Math.PI / 2, 0, 0], seg: 6 }); }),
  phone: () => make((b) => { b.box(0.07, 0.13, 0.014, 0, -0.06, 0, "#111827", { r: 0.006 }); b.box(0.058, 0.1, 0.004, 0, -0.045, -0.008, "#7dd3fc", { r: 0.001 }); }),
  koper: () => make((b) => { b.box(0.26, 0.18, 0.08, 0, -0.24, 0, "#5b3018", { m: "gloss" }); b.box(0.264, 0.02, 0.084, 0, -0.17, 0, "#eab308", { r: 0.005 }); b.tor(0.035, 0.01, 0, -0.055, 0, "#3b2314", { arc: Math.PI }); }),
};
export function rackFrame(b, x = 0, z = 0) {
  for (const a of [-0.3, 0.3]) for (const c of [-0.17, 0.17]) { b.cyl(0.016, 0.016, 1.08, x + a, 0.08, z + c, "#94a3b8", { m: "metal", seg: 8 }); b.sph(0.045, x + a, 0.045, z + c, "#1f2937", { seg: 10 }); }
  for (let t = 0; t < 6; t++) b.box(0.58, 0.018, 0.34, x, 0.18 + t * 0.15, z, "#64748b", { m: "metal", r: 0.006 });
  b.box(0.64, 0.025, 0.38, x, 1.15, z, "#94a3b8", { m: "metal", r: 0.01 });
}
// Alat satu tangan dipasang di tangan kanan, selebihnya di antara dua tangan.
const ONE_HAND = new Set(["scoop", "brush", "skimmer", "shaker", "spoon", "phone", "koper"]);

const KEYS = ["hx", "hy", "hz", "lean", "roll", "twist", "np", "ny", "lx", "ly", "lz", "rx", "ry", "rz", "alx", "aly", "alz", "arx", "ary", "arz", "tilt", "sq"];
const FEET = new Set(["alx", "aly", "alz", "arx", "ary", "arz"]);
const rest = () => ({
  hx: 0, hy: 0.31, hz: 0, lean: 0, roll: 0, twist: 0, np: 0, ny: 0,
  lx: -0.23, ly: 0.34, lz: 0.04, rx: 0.23, ry: 0.34, rz: 0.04,
  alx: -0.085, aly: 0, alz: 0, arx: 0.085, ary: 0, arz: 0, tilt: 0, sq: 0,
});
const DIR = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
const STILL = new Set(["idle", "walk", "pray", "sleep", "toilet", "eat", "wait"]);

export class Actor {
  constructor(w, kind = "customer") {
    const look = w.look || 0, name = w.name || "";
    this.kind = kind;
    this.female = kind === "staff" ? FEMALE.includes(name) : look % 2 === 1;
    const st = kind === "staff" ? { hat: "chef", ...STAFF[look % 4], ...(SPECIAL[w.id] || {}) }
      : kind === "driver" ? { hair: "#1f2937", shirt: "#2563eb", hat: "cap2", style: 0 }
      : kind === "sales" ? { hair: "#111827", shirt: "#334155", style: 0, tie: true, beard: true }
      : { hair: HAIRS[look % 4], shirt: SHIRTS[look % 6], style: this.female ? 1 + (look % 3 ? 1 : 0) : 0 };
    this.st = st;
    this.seed = ((look * 2.399 + (Number(w.id) || 0) * 1.7) % 6.28);
    this.root = new THREE.Group();
    this.root.scale.setScalar(SCALE);
    this.hips = new THREE.Group(); this.torso = new THREE.Group(); this.head = new THREE.Group();
    this.hips.add(this.torso); this.torso.add(this.head); this.root.add(this.hips);
    this.head.position.y = 0.55;

    this.work = make((b) => {
      b.cap(0.155, 0.13, 0, 0.16, 0, st.shirt, { s: [1.05, 1, 0.9] });
      b.cyl(0.15, 0.155, 0.1, 0, -0.03, 0, kind === "staff" ? "#475569" : "#374151", { s: [1.05, 1, 0.9] });
      if (st.apron) {
        b.cap(0.14, 0.09, 0, 0.125, 0.055, st.apron, { s: [0.88, 1.02, 0.86] });
        b.box(0.11, 0.055, 0.02, 0, 0.06, 0.173, "#f59e0b", { r: 0.008 });
        b.box(0.3, 0.025, 0.28, 0, 0.1, -0.003, st.apron, { r: 0.01 });
      }
      if (st.tie) { b.box(0.1, 0.16, 0.02, 0, 0.14, 0.135, "#fff"); b.box(0.035, 0.14, 0.02, 0, 0.13, 0.148, "#dc2626"); }
    });
    this.torso.add(this.work);

    this.head.add(make((b) => {
      b.sph(0.27, 0, 0, 0, SKIN, { seg: 28, seg2: 20 });
      for (const s of [-1, 1]) b.sph(0.042, s * 0.165, -0.085, 0.2, "#ff9f9f", { s: [1, 0.62, 0.35], rot: [0, s * 0.65, 0] });
      if (st.beard) b.sph(0.14, 0, -0.17, 0.11, st.hair, { s: [1.15, 0.7, 1] });
    }));
    // rambut & telinga terpisah supaya bisa disembunyikan total di balik mukena
    this.hair = make((b) => {
      b.sph(0.285, 0, 0.04, -0.035, st.hair, { seg: 28, seg2: 20 });
      for (const s of [-1, 1]) b.sph(0.05, s * 0.268, -0.03, 0.02, SKIN, { s: [0.6, 1, 0.8] });
      if (st.style === 1) for (const s of [-1, 1]) { b.sph(0.1, s * 0.27, -0.03, -0.09, st.hair); b.sph(0.035, s * 0.235, 0.04, -0.075, "#f43f5e"); }
      if (st.style === 2) b.box(0.48, 0.4, 0.2, 0, -0.32, -0.12, st.hair, { r: 0.09 });
    });
    this.head.add(this.hair);
    this.eyes = make((b) => { for (const s of [-1, 1]) { b.sph(0.036, s * 0.095, -0.015, 0.25, DARK, { s: [1, 1.42, 0.5], m: "gloss" }); b.sph(0.012, s * 0.095 + 0.012, 0.012, 0.268, "#ffffff"); } });
    this.shut = make((b) => { for (const s of [-1, 1]) b.tor(0.034, 0.009, s * 0.095, -0.005, 0.25, DARK, { arc: Math.PI, rot: [0, 0, Math.PI] }); });
    this.mouth = make((b) => b.sph(0.03, 0, 0, 0, "#9f1239", { s: [1, 0.55, 0.4] }));
    this.mouth.position.set(0, -0.1, 0.246);
    this.head.add(this.eyes, this.shut, this.mouth);

    this.hat = make((b) => {
      if (st.hat === "chef") {
        b.cyl(0.19, 0.185, 0.13, 0, 0.19, -0.03, "#ffffff", { seg: 24 });
        for (let i = 0; i < 6; i++) b.sph(0.105, Math.cos(i * 1.047) * 0.125, 0.36, Math.sin(i * 1.047) * 0.125 - 0.03, "#ffffff");
        b.sph(0.15, 0, 0.41, -0.03, "#ffffff");
      } else if (st.hat === "visor") { b.cyl(0.262, 0.27, 0.06, 0, 0.11, -0.03, "#dc2626", { seg: 28 }); b.cyl(0.2, 0.2, 0.02, 0, 0.115, 0.17, "#b91c1c", { s: [1, 1, 0.85] }); }
      else if (st.hat) { const c = st.hat === "cap" ? "#facc15" : "#1d4ed8"; b.sph(0.29, 0, 0.085, -0.035, c, { s: [1, 0.85, 1] }); b.cyl(0.2, 0.2, 0.025, 0, 0.13, 0.18, c, { s: [1, 1, 0.85] }); }
      else b.sph(0.001, 0, 0, 0, st.hair);
    });
    this.head.add(this.hat);

    const sleeve = (b) => b.sph(0.056, 0, -ARM, 0, SKIN);
    this.armL = limb(0.055, 0.046, st.shirt, SKIN, sleeve); this.armR = limb(0.055, 0.046, st.shirt, SKIN, sleeve);
    const shoe = (b) => b.sph(0.07, 0, -ARM + 0.005, 0.03, "#3f2a20", { s: [0.95, 0.7, 1.35] });
    this.legL = limb(0.062, 0.055, "#475569", "#475569"); this.legR = limb(0.062, 0.055, "#475569", "#475569");
    this.footL = make((b) => { b.at(0, 0); b.sph(0.07, 0, 0.045, 0.03, "#3f2a20", { s: [0.95, 0.66, 1.4] }); });
    this.footR = this.footL.clone();
    for (const l of [this.armL, this.armR, this.legL, this.legR]) this.root.add(l.upper, l.lower);
    this.root.add(this.footL, this.footR);
    if (kind === "staff") this.buildWorship();

    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), new THREE.MeshBasicMaterial({ color: "#2a140a", transparent: true, opacity: 0.22, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.012; this.root.add(this.blob);

    this.hand = new THREE.Group(); this.root.add(this.hand);
    this.props = {}; this.prop = null; this.pop = 1;
    this.p = rest(); this.pos = new THREE.Vector3(); this.y = 0; this.yaw = 0; this.started = false;
    this.phase = 0; this.speed = 0; this.work01 = 0; this.time = this.seed * 3; this.bounce = 0; this.born = 0;
  }
  // Busana sholat: baju koko & peci, atau mukena.
  buildWorship() {
    const white = "#fbfaf6", lace = "#e9b8c6", F = this.female;
    this.koko = make((b) => {
      if (F) {
        // atasan mukena: jatuh lebar dari leher sampai bawah pinggul, tepi berenda
        b.add(drape([[0.43, 0.1, 0], [0.38, 0.17, 0], [0.3, 0.235, 0.003], [0.16, 0.285, 0.009], [0.0, 0.325, 0.016], [-0.12, 0.35, 0.022], [-0.125, 0.3, 0.015], [-0.1, 0.02, 0]]), white);
        b.add(drape([[-0.085, 0.346, 0.021], [-0.1, 0.354, 0.022], [-0.125, 0.358, 0.023]]), lace); b.add(drape([[-0.055, 0.342, 0.019], [-0.065, 0.346, 0.02]]), lace);
      } else { b.cap(0.16, 0.16, 0, 0.14, 0, "#9ad3b4", { s: [1.06, 1.05, 0.92] }); b.box(0.03, 0.2, 0.02, 0, 0.1, 0.143, "#f5d78a", { r: 0.008 }); }
    });
    this.torso.add(this.koko);
    this.veil = make((b) => {
      if (F) {
        // kerudung: menutup kepala, hanya wajah yang terbuka
        b.sph(0.318, 0, 0.012, -0.066, white, { seg: 36, seg2: 26 });
        b.tor(0.196, 0.017, 0, 0.0, 0.186, white, { s: [1, 1.03, 0.9] }); b.tor(0.18, 0.007, 0, 0.0, 0.2, lace, { s: [1, 1.03, 0.9] });
        b.add(drape([[0.02, 0.3, 0], [-0.12, 0.305, 0], [-0.22, 0.285, 0.004], [-0.32, 0.3, 0.009], [-0.4, 0.315, 0.013]], 9, 0.84), white, 0, 0, -0.055, {});
      } else b.cyl(0.225, 0.262, 0.23, 0, 0.12, -0.035, "#1c1917", { seg: 28 });
    });
    this.head.add(this.veil);
    this.skirt = make((b) => { if (F) { b.add(drape([[0.34, 0.2, 0], [0.22, 0.25, 0.008], [0.08, 0.28, 0.018], [0, 0.295, 0.024]], 13, 0.92), white); b.add(drape([[0.035, 0.291, 0.021], [0.02, 0.297, 0.023], [0.004, 0.3, 0.024]], 13, 0.92), lace); } else b.cyl(0.19, 0.25, 0.3, 0, 0, 0, "#3f6b57", { seg: 24 }); });
    this.root.add(this.skirt);
    this.sleeves = [this.armL, this.armR].flatMap((l) => { const c = F ? white : "#9ad3b4", up = make((b) => b.cap(0.066, ARM - 0.03, 0, -ARM / 2, 0, c)), lo = make((b) => { b.cyl(0.066, F ? 0.083 : 0.07, 0.15, 0, -0.145, 0, c); if (F) b.cyl(0.085, 0.086, 0.014, 0, -0.147, 0, lace); }); l.upper.add(up); l.lower.add(lo); return [up, lo]; });
  }
  hold(name) {
    if (this.prop === name) return;
    if (this.prop) this.props[this.prop].visible = false;
    this.prop = name; this.pop = 0;
    if (name) {
      if (!this.props[name]) this.hand.add((this.props[name] = PROPS[name]()));
      this.props[name].visible = true;
    }
  }
  snap(x, z) { this.pos.set(x, 0, z); this.started = true; }

  // Target pose untuk gerakan saat ini. Ruang lokal, +z = depan.
  pose(w, ctx) {
    const p = rest(), T = this.time, a = ctx.anim, t = w.t || 0, dur = w.cur?.dur || 1, label = w.label || "";
    let prop = w.carry && PROPS[w.carry] ? w.carry : null, still = false;
    const both = (y, z, x = 0.1) => { p.lx = -x; p.rx = x; p.ly = p.ry = y; p.lz = p.rz = z; };
    const s = Math.sin, c = Math.cos;
    const breathe = s(T * 2.2 + this.seed);
    p.hy += breathe * 0.004; p.ly += breathe * 0.008; p.ry += breathe * 0.008;

    const carryPose = () => {
      if (prop === "rack") { both(0.58, 0.33, 0.17); p.lean = 0.2; }
      else if (prop === "trayRaw" || prop === "trayBaked") both(0.5, 0.27, 0.22);
      else if (prop === "box") both(0.48, 0.27, 0.17);
      else if (prop === "bread" || prop === "bag") both(0.48, 0.25, 0.1);
      else if (prop === "dough") { both(0.45, 0.25, 0.15); p.lean = -0.05; }
      else both(0.48, 0.27, 0.13);
      if (prop !== "rack") p.lean -= 0.04;
    };

    if (a === "walk") {
      const amp = clamp(this.speed / 1.6, 0, 1), f = this.phase, run = clamp((this.speed - 2.6) / 2, 0, 1);
      const foot = (ph) => {
        const u = ((ph / (Math.PI * 2)) % 1 + 1) % 1, st = 0.13 + run * 0.06;
        return u < 0.5 ? [lerp(st, -st, u * 2), 0] : [lerp(-st, st, smooth((u - 0.5) * 2)), s((u - 0.5) * 2 * Math.PI) * (0.075 + run * 0.05)];
      };
      const L = foot(f), R = foot(f + Math.PI);
      p.alz = L[0] * amp; p.aly = L[1] * amp; p.arz = R[0] * amp; p.ary = R[1] * amp;
      p.hy += (-0.012 + Math.abs(s(f)) * 0.03) * amp; p.roll = c(f) * 0.055 * amp; p.hx = c(f) * 0.012 * amp;
      p.lean = 0.07 + run * 0.14; p.twist = s(f + 1.57) * 0.13 * amp; p.np = -0.04;
      if (prop) { carryPose(); p.ly += Math.abs(s(f)) * 0.015; p.ry += Math.abs(s(f)) * 0.015; p.twist *= 0.3; }
      else {
        const sw = c(f) * 0.15 * amp;
        p.lz = 0.05 - sw; p.rz = 0.05 + sw; p.ly = 0.35 + Math.max(0, -sw) * 0.5 + run * 0.06; p.ry = 0.35 + Math.max(0, sw) * 0.5 + run * 0.06;
        p.lx = -0.21; p.rx = 0.21;
      }
    } else if (a === "sleep") {
      p.ly = p.ry = 0.42; p.lz = p.rz = 0.14; p.lx = -0.06; p.rx = 0.06; p.hy += breathe * 0.012; still = true;
    } else if (a === "toilet" || ctx.sit) {
      p.hy = 0.3; p.hz = -0.08; p.alz = p.arz = 0.2; p.lx = -0.11; p.rx = 0.11; p.ly = p.ry = 0.37; p.lz = p.rz = 0.16;
      p.ny = s(T * 0.6 + this.seed) * 0.35; p.lean = 0.05;
      if (a === "eat") {
        const u = (T * 0.9) % 1, k = smooth(u < 0.5 ? u * 2 : 2 - u * 2);
        p.lean = 0.14 - k * 0.06; p.np = 0.25 - k * 0.2; p.ny = 0; prop = "spoon";
        p.rx = lerp(0.1, 0.05, k); p.ry = lerp(0.5, 0.77, k); p.rz = lerp(0.34, 0.27, k); p.lx = -0.14; p.ly = 0.5; p.lz = 0.28;
      } else if (prop) both(0.46, 0.24, 0.1);
      else if (w.carry == null && w.bubbleT > 2 && ctx.customer) { p.ry = 0.86 + s(T * 9) * 0.03; p.rx = 0.3 + s(T * 9) * 0.05; p.rz = 0.08; }
    } else if (a === "pray") {
      const u = t / 1.5, i = Math.floor(u) % 4; prop = null; p.np = 0.22;
      if (i === 0) { const f = this.female ? 0.11 : 0; p.lx = 0.05; p.rx = -0.03; p.ly = 0.5 + f * 0.5; p.ry = 0.52 + f * 0.5; p.lz = 0.17 + f; p.rz = 0.19 + f; }
      else if (i === 1) { p.lean = 1.35; p.hz = -0.09; p.ly = p.ry = 0.2; p.lx = -0.1; p.rx = 0.1; p.lz = p.rz = 0.05; p.np = -0.15; }
      else if (i === 2) { p.hy = 0.2; p.hz = -0.16; p.lean = 1.72; p.np = -0.1; both(0.05, 0.28, 0.2); p.alz = p.arz = -0.27; p.aly = p.ary = 0.02; }
      else { p.hy = 0.15; p.hz = -0.05; p.lean = 0.02; p.alz = p.arz = -0.13; both(this.female ? 0.25 : 0.2, this.female ? 0.29 : 0.15, 0.1); p.np = 0.3; }
    } else if (label === "Bersih-bersih" && a === "scoop") {
      prop = "broom"; const k = s(T * 4.2); p.lean = 0.16; p.twist = k * 0.35; p.ny = -k * 0.15;
      p.lx = k * 0.12 - 0.04; p.rx = k * 0.12 + 0.05; p.ly = 0.66; p.ry = 0.5; p.lz = 0.25; p.rz = 0.3; p.tilt = 0.25; still = true;
    } else if (/^Cek|Tanda tangan/.test(label) && a !== "walk") {
      prop = "clipboard"; p.lx = -0.06; p.ly = 0.5; p.lz = 0.25; p.rx = 0.03 + s(T * 11) * 0.03; p.ry = 0.545; p.rz = 0.25 + s(T * 7) * 0.02;
      p.tilt = -0.5; const up = (T * 0.45) % 1 > 0.6; p.np = up ? -0.18 : 0.32; p.ny = up ? s(T * 1.4) * 0.5 : 0; still = true;
    } else if (label === "Poles loyang") {
      prop = "brush"; p.lean = 0.24; p.np = 0.15; p.rx = 0.02 + c(T * 7) * 0.1; p.rz = 0.34 + s(T * 7) * 0.05; p.ry = 0.62; p.lx = -0.17; p.ly = 0.56; p.lz = 0.32; p.twist = c(T * 7) * 0.08;
    } else if (label === "Menggoreng donat") {
      prop = "skimmer"; p.lean = 0.18; p.np = 0.2; p.rx = 0.06 + s(T * 3.4) * 0.1; p.ry = 0.68 + Math.max(0, s(T * 1.7)) * 0.1; p.rz = 0.32; p.lx = -0.22; p.ly = 0.4; p.lz = 0.08;
    } else if (label === "Memberi topping") {
      prop = "shaker"; p.lean = 0.2; p.np = 0.22; p.rx = s(T * 1.4) * 0.16; p.ry = 0.72 + s(T * 16) * 0.035; p.rz = 0.32; p.lx = -0.15; p.ly = 0.55; p.lz = 0.3;
    } else if (a === "knead" || label === "Membentuk donat") {
      // Dorong–lipat bergantian dengan berat badan ikut maju.
      const k = s(T * 6.2), m = s(T * 6.2 + 0.9); prop = null;
      p.lean = 0.3 + k * 0.09; p.hz = k * 0.025; p.hy -= Math.max(0, k) * 0.02; p.np = 0.12;
      p.lx = -0.085 - Math.max(0, m) * 0.03; p.rx = 0.085 + Math.max(0, m) * 0.03;
      p.ly = 0.565 - k * 0.03; p.ry = 0.565 - m * 0.03; p.lz = 0.33 + k * 0.07; p.rz = 0.33 + m * 0.07; p.twist = c(T * 6.2) * 0.07;
    } else if (a === "scoop") {
      const k = s(T * 5), q = c(T * 5); prop = label.startsWith("Masuk kantong") ? "bag" : "scoop";
      p.lean = 0.26 - q * 0.07; p.np = 0.18; p.rx = 0.07 + q * 0.05; p.ry = 0.58 + k * 0.1; p.rz = 0.33 + q * 0.06; p.lx = -0.15; p.ly = 0.52; p.lz = 0.3; p.twist = q * 0.08;
    } else if (a === "weigh") {
      prop = null; p.lean = 0.17; p.np = 0.3; p.ny = s(T * 1.2) * 0.08; p.rx = 0.05; p.ry = 0.74 + s(T * 9) * 0.022; p.rz = 0.32; p.lx = -0.15; p.ly = 0.56; p.lz = 0.3;
    } else if (a.startsWith("pour")) {
      prop = a === "pourWater" ? "bucket" : w.carry && PROPS[w.carry] ? w.carry : a === "pourFlour" ? "flour" : "butter";
      const k = smooth(t / 0.8) * (1 - smooth((t - dur + 0.45) / 0.45)), sh = t > 0.9 ? s(T * 13) * 0.012 : 0;
      p.lean = 0.1 + k * 0.05; both(0.5 + k * 0.28 + sh, 0.27 + k * 0.1, 0.13); p.tilt = k * 1.75; p.np = k * 0.1; p.hy += k * 0.015; p.aly = p.ary = 0;
    } else if (a === "fillWater") {
      prop = "bucket"; both(0.6 + s(T * 5) * 0.006, 0.34, 0.14); p.lean = 0.14 + (t / dur) * 0.05; p.np = 0.22;
    } else if (a === "takeButter") {
      const k = smooth(t / dur * 1.4); p.ry = lerp(0.55, 0.78, k) + s(T * 6) * 0.02; p.rx = 0.07; p.rz = 0.24 + k * 0.14; p.lean = 0.16; p.lx = -0.2; p.ly = 0.6; p.lz = 0.2; p.ny = s(T * 3) * 0.2;
    } else if (a === "lift") {
      // Jongkok mengambil, lalu berdiri.
      const u = clamp(t / dur), k = s(u * Math.PI); p.hy -= k * 0.1; p.hz = -k * 0.05; p.lean = 0.14 + k * 0.38; both(lerp(0.58, 0.5, u) - k * 0.1, 0.33, 0.15); p.np = k * 0.1;
      if (w.carry) { /* tetap memegang barang lama */ }
    } else if (a === "operate") {
      p.ry = 0.72 + s(T * 9) * 0.02; p.rx = 0.16; p.rz = 0.32 + s(T * 9) * 0.03; p.lx = -0.14; p.ly = 0.5; p.lz = 0.24; p.lean = 0.14; p.ny = 0.2;
    } else if (a === "oven") {
      const k = s(clamp((t / dur * 2) % 1) * Math.PI); both(0.5 - k * 0.04, 0.24 + k * 0.17, 0.17); p.lean = 0.2 + k * 0.26; p.hy -= k * 0.05; p.hz = -k * 0.03; p.np = 0.05;
      if (!prop) p.ny = s(T * 2) * 0.1;
    } else if (a === "pack") {
      const k = s(T * 7); prop = null; p.lean = 0.2; p.np = 0.24; p.lx = -0.09 - k * 0.06; p.rx = 0.09 + k * 0.06; p.ly = 0.6 + Math.max(0, c(T * 7)) * 0.07; p.ry = 0.6 + Math.max(0, -c(T * 7)) * 0.07; p.lz = 0.33 + k * 0.03; p.rz = 0.33 - k * 0.03; p.twist = k * 0.06;
    } else if (a === "stock") {
      const k = s(clamp(t / dur) * Math.PI); both(0.5 + k * 0.17, 0.26 + k * 0.13, prop === "bag" ? 0.1 : 0.17); p.lean = 0.06 + k * 0.16; p.hy += k * 0.02; p.tilt = 0;
    } else if (a === "wash" || a === "wudhu") {
      const k = s(T * 9); prop = null; p.lean = 0.24; p.np = 0.25; p.lx = -0.035 + k * 0.02; p.rx = 0.035 - k * 0.02; p.ly = 0.58 + k * 0.02; p.ry = 0.6 - k * 0.02; p.lz = 0.33; p.rz = 0.34;
      if (a === "wudhu") { const i = Math.floor(t / 1) % 4; if (i === 1) { both(0.84 + k * 0.03, 0.27, 0.09); p.lean = 0.12; } else if (i === 2) { p.lx = 0.1; p.ly = 0.56 + k * 0.05; p.lz = 0.26; p.rx = 0.16; p.ry = 0.6; p.rz = 0.25; } else if (i === 3) { p.lean = 0.75; p.hy -= 0.05; p.lx = -0.07; p.rx = 0.09; p.ly = p.ry = 0.16 + k * 0.03; p.lz = p.rz = 0.18; } }
    } else if (prop) { carryPose(); p.ny = s(T * 0.8 + this.seed) * 0.2; }
    else if (ctx.music) {
      const k = s(T * 7.5), up = Math.floor(T / 3.3) % 2;
      p.hx = k * 0.045; p.roll = -k * 0.11; p.hy += Math.abs(c(T * 7.5)) * 0.03 - 0.02; p.twist = k * 0.25; p.np = s(T * 15) * 0.07;
      if (up) { p.ly = 0.72 + k * 0.13; p.ry = 0.72 - k * 0.13; p.lx = -0.27; p.rx = 0.27; p.lz = p.rz = 0.1; } else { p.lz = 0.16 + k * 0.1; p.rz = 0.16 - k * 0.1; p.ly = p.ry = 0.46; p.lx = -0.2; p.rx = 0.2; }
    } else if (ctx.wave) { p.rx = 0.3 + s(T * 11) * 0.06; p.ry = 0.88; p.rz = 0.09; p.roll = -0.05; p.ny = 0; p.np = -0.12; }
    else if (ctx.talk) { const k = s(T * 6); p.ry = 0.52 + k * 0.05; p.rx = 0.19; p.rz = 0.2; p.ly = 0.47 - k * 0.04; p.lx = -0.17; p.lz = 0.18; p.np = s(T * 5) * 0.07; }
    else {
      // Santai: pindah tumpuan kaki, sesekali melihat sekitar atau meregangkan badan.
      const m = (T * 0.11 + this.seed) % 1; p.hx = s(T * 0.7 + this.seed) * 0.016; p.roll = -p.hx * 1.4; p.ny = s(T * 0.55 + this.seed * 2) * 0.42; p.np = s(T * 0.4) * 0.05;
      if (m > 0.9) { const k = s((m - 0.9) * 10 * Math.PI); p.ly = lerp(p.ly, 1.0, k); p.ry = lerp(p.ry, 1.0, k); p.lx = lerp(p.lx, -0.2, k); p.rx = lerp(p.rx, 0.2, k); p.lean = -0.13 * k; p.ny *= 1 - k; }
      else if (m > 0.55 && m < 0.75) { p.lx = -0.17; p.rx = 0.17; p.ly = p.ry = 0.36; p.lz = p.rz = -0.06; }
    }
    if (ctx.prop) prop = ctx.prop;
    if (ctx.prop === "koper") { p.lx = -0.24; p.ly = 0.32; }
    if (ctx.prop === "phone") { p.rx = 0.06; p.ry = 0.58; p.rz = 0.24; p.np = 0.3; }
    return { p, prop, forward: STILL.has(a) || still || ctx.sit || ctx.stay ? 0 : 0.24 };
  }

  // tx,tz: posisi simulasi (ubin). Mengembalikan posisi kaki sebenarnya.
  update(w, dt, ctx) {
    this.time += dt; this.born += dt;
    if (!this.started) this.snap(ctx.x, ctx.z);
    const ox = this.pos.x, oz = this.pos.z;
    if (Math.hypot(ctx.x - ox, ctx.z - oz) > 4) this.pos.set(ctx.x, 0, ctx.z);
    const r = ctx.anim === "walk" ? 13 : 9;
    const { p, prop, forward } = this.pose(w, ctx);
    const face = ctx.face ?? DIR[w.dir] ?? 0;
    this.work01 = damp(this.work01, forward, 8, dt);
    this.pos.x = damp(this.pos.x, ctx.x + (forward ? Math.sin(face) * forward : 0), r, dt);
    this.pos.z = damp(this.pos.z, ctx.z + (forward ? Math.cos(face) * forward : 0), r, dt);
    this.y = damp(this.y, ctx.y || 0, 10, dt);
    const dx = this.pos.x - ox, dz = this.pos.z - oz, d = Math.hypot(dx, dz);
    if (dt > 0 && d < 3) {
      this.speed = damp(this.speed, d / dt, 12, dt);
      this.phase += d * 6.6 / (1 + clamp(this.speed - 2.6, 0, 3) * 0.22);
    }
    const moving = ctx.anim === "walk" && d / Math.max(dt, 1e-4) > 0.3;
    this.yaw = dampAngle(this.yaw, moving ? Math.atan2(dx, dz) : ctx.anim === "walk" ? this.yaw : face, 11, dt);

    const q = this.p, first = this.born <= dt;
    for (const k of KEYS) q[k] = first ? p[k] : damp(q[k], p[k], FEET.has(k) ? (ctx.anim === "walk" ? 45 : 12) : ctx.anim === "walk" ? 20 : 13, dt);
    this.hold(prop);

    // tubuh
    this.root.position.set(this.pos.x, this.y, this.pos.z);
    this.root.rotation.set(0, this.yaw, 0);
    const grow = ctx.scale ?? smooth(this.born * 4);
    this.root.scale.setScalar(SCALE * Math.max(0.001, grow));
    this.hips.position.set(q.hx, q.hy, q.hz);
    this.torso.rotation.set(q.lean, q.twist, q.roll);
    const sq = Math.sin(this.time * 2.2 + this.seed) * 0.012;
    this.torso.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    this.head.rotation.set(q.np - q.lean * 0.55, q.ny - q.twist * 0.7, -q.roll * 0.8);
    this.hat.rotation.z = damp(this.hat.rotation.z, clamp(-q.roll * 1.6 + (ctx.anim === "walk" ? Math.sin(this.phase) * 0.05 : 0), -0.25, 0.25), 9, dt);

    // wajah
    const a = ctx.anim, pi = a === "pray" ? Math.floor((w.t || 0) / 1.5) % 4 : -1;
    const shut = a === "sleep" || a === "toilet" || pi > 0 || (this.time * 0.9 + this.seed) % 3.3 < 0.12 || (ctx.happy && !w.cur?.walk);
    this.shut.visible = shut; this.eyes.visible = !shut;
    const talk = w.bubbleT > 0 && w.bubble && a !== "sleep" && a !== "pray";
    const open = a === "eat" ? 0.5 + Math.abs(Math.sin(this.time * 8)) : talk ? 0.45 + Math.abs(Math.sin(this.time * 11)) * 1.1 : 0.35;
    this.mouth.scale.set(talk ? 0.9 : 1, damp(this.mouth.scale.y, open, 25, dt), 1);

    // IK (di ruang root)
    const shoulder = (sx, out) => {
      qq.setFromEuler(ee.set(q.lean, q.twist, q.roll));
      return out.set(sx * 0.165, 0.24, 0).applyQuaternion(qq).add(this.hips.position);
    };
    const A = this._a || (this._a = new THREE.Vector3()), B = this._b || (this._b = new THREE.Vector3()), K = this._k || (this._k = new THREE.Vector3());
    ik(shoulder(-1, A), B.set(q.lx, q.ly, q.lz), ARM, K.set(-0.7, -0.6, -0.45), this.armL);
    ik(shoulder(1, A), B.set(q.rx, q.ry, q.rz), ARM, K.set(0.7, -0.6, -0.45), this.armR);
    ik(A.set(q.hx - 0.08, q.hy - 0.01, q.hz), B.set(q.alx, q.aly + 0.05, q.alz), LEG, K.set(-0.15, 0.25, 1), this.legL);
    ik(A.set(q.hx + 0.08, q.hy - 0.01, q.hz), B.set(q.arx, q.ary + 0.05, q.arz), LEG, K.set(0.15, 0.25, 1), this.legR);
    this.footL.position.set(q.alx, q.aly, q.alz); this.footR.position.set(q.arx, q.ary, q.arz);
    this.footL.rotation.x = q.aly * 3.2; this.footR.rotation.x = q.ary * 3.2;

    // barang
    this.pop = damp(this.pop, 1, 14, dt);
    if (this.prop) {
      const one = ONE_HAND.has(this.prop);
      if (this.prop === "rack") { this.hand.position.set(0, 0, 0.6); this.hand.rotation.set(0, 0, 0); }
      else if (this.prop === "koper") { this.hand.position.set(q.lx, q.ly, q.lz); this.hand.rotation.set(0, Math.PI / 2, 0); }
      else if (one) { this.hand.position.set(q.rx, q.ry + 0.05, q.rz + 0.03); this.hand.rotation.set(q.tilt, 0, 0); }
      else if (this.prop === "clipboard") { this.hand.position.set(q.lx + 0.05, q.ly + 0.03, q.lz + 0.03); this.hand.rotation.set(-q.tilt, 0, 0); }
      else { this.hand.position.set((q.lx + q.rx) / 2, (q.ly + q.ry) / 2 + 0.05, (q.lz + q.rz) / 2 + 0.05); this.hand.rotation.set(q.tilt, 0, q.roll * 0.5 + (this.prop === "broom" ? (q.lx - q.rx) * 2 + 0.35 : 0)); }
      this.hand.scale.setScalar(Math.max(0.01, this.pop + Math.sin(this.pop * Math.PI) * 0.18));
    }

    if (this.koko) {
      const on = !!w.islami || a === "pray";
      this.koko.visible = this.veil.visible = this.skirt.visible = on; for (const m of this.sleeves) m.visible = on;
      this.hair.visible = !(on && this.female); this.work.visible = !on; this.hat.visible = !on && !["wudhu", "wash", "toilet", "sleep"].includes(a);
      if (on) { const h = clamp(q.hy / 0.31, 0.35, 1); this.skirt.position.set(q.hx, 0.03, q.hz * 0.6); this.skirt.scale.set(1 + (1 - h) * 0.35, h, 1 + (1 - h) * 0.7); }
    }
    if (a === "sleep") {
      // Berbaring: kepala di sisi kiri sofa.
      this.root.rotation.set(0, 0, 0); mm.makeRotationFromEuler(ee.set(-Math.PI / 2, 0, Math.PI / 2, "YXZ"));
      this.root.quaternion.setFromRotationMatrix(mm); ee.order = "XYZ";
      this.root.position.y = 0.5; this.root.position.x += 0.75;
    }
    this.blob.visible = a !== "sleep";
    return this.pos;
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o.isMesh && !SHARED.has(o.geometry)) o.geometry.dispose(); });
    this.blob.material.dispose();
  }
}
const SHARED = new Set([...BREAD, BUN, BOX, BAG]);
