// Pabrik Roti Chibi – tampilan 3D (Three.js).
// Modul ini hanya menggambar; aturan permainan tetap berada di index.html.
import * as THREE from "three";
import { MapControls } from "three/addons/controls/MapControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Actor } from "./actor.js";
import { buildWorld, updateWorld } from "./world.js";
import { Particles, clamp, lerp, damp, smooth } from "./kit.js";

const CSS = `
.p3-layer{position:absolute;inset:0;overflow:hidden;pointer-events:none;font:800 12px/1.15 ui-rounded,'Trebuchet MS',sans-serif;color:#431407}
.p3-tag{position:absolute;left:0;top:0;will-change:transform;display:flex;flex-direction:column;align-items:center;gap:3px}
.p3-tag>*{transform:translateY(-100%)}
.p3-bub{position:relative;background:#fff;border:2px solid #78350f;border-radius:13px;padding:4px 9px;width:max-content;max-width:190px;text-align:center;line-height:1.25;transform-origin:50% 100%;animation:p3pop .32s cubic-bezier(.3,1.7,.5,1)}
.p3-bub:after{content:"";position:absolute;left:50%;bottom:-6px;width:8px;height:8px;background:#fff;border:solid #78350f;border-width:0 2px 2px 0;transform:translateX(-50%) rotate(45deg)}
.p3-bar{width:38px;height:7px;border-radius:5px;background:#fff;border:1.5px solid #44403c;overflow:hidden}
.p3-bar i{display:block;height:100%;background:#22c55e;transform-origin:0 50%}
.p3-chip{background:rgba(67,20,7,.86);color:#fff7ed;border-radius:9px;padding:3px 8px;white-space:nowrap;text-align:center}
.p3-chip .p3-bar{width:100%;min-width:44px;height:5px;margin-top:3px;border:0;background:#ffffff40}.p3-chip .p3-bar i{background:#fbbf24}
.p3-money{font-size:16px;color:#15803d;-webkit-text-stroke:4px #fff;paint-order:stroke fill;white-space:nowrap}
.p3-small{font-size:10px}.p3-small .p3-bub{padding:2px 6px}
@keyframes p3pop{from{transform:translateY(-100%) scale(.3);opacity:0}}
@media (prefers-reduced-motion:reduce){.p3-bub{animation:none}}`;

// Warna cahaya sepanjang hari: [jam, matahari, kuat, langit, tanah, kuat ambien, latar]
const SKY = [
  [6, "#ffd2a8", 2.2, "#f1ecf2", "#a3927e", 1.15, "#ffd9b0"],
  [8.5, "#fff0d6", 2.7, "#e6f3ff", "#ab9b87", 1.3, "#bfe6fb"],
  [12, "#fffaf0", 3.0, "#eef7ff", "#b0a08c", 1.35, "#a8ddfa"],
  [15.5, "#fff0cf", 2.7, "#e8f2ff", "#ae9c86", 1.25, "#b4e0f6"],
  [17.6, "#ff9f5a", 2.1, "#ffd6b8", "#a67a5c", 1.05, "#ffc491"],
  [18.8, "#8f9cf0", 0.95, "#a9b2ee", "#76607a", 0.95, "#5a5c96"],
  [20, "#9db4ff", 0.85, "#8d9be0", "#6b587a", 0.9, "#262c56"],
  [24, "#9db4ff", 0.8, "#8492d8", "#62507a", 0.85, "#1b2147"],
];

let support;
export function ok() {
  if (support === undefined) {
    try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); support = !!g; g?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { support = false; }
  }
  return support;
}

export { sound } from "./sound.js";

export function create(cfg) {
  const { canvas } = cfg, host = canvas.parentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#a8ddfa"); scene.fog = new THREE.Fog("#a8ddfa", 70, 130);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; pm.dispose();

  const sun = new THREE.DirectionalLight("#fff", 2.6), amb = new THREE.HemisphereLight("#fff", "#b99a76", 1.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 5, far: 90 });
  sun.target.position.set(15, 0, 16); scene.add(sun, sun.target, amb);
  const bulbs = [[13.5, 7], [13, 20], [25.5, 21], [25, 8]].map(([x, z]) => { const l = new THREE.PointLight("#ffc98a", 0, 15, 1.3); l.position.set(x, 4.2, z); scene.add(l); return l; });

  const world = buildWorld(scene, cfg), fx = new Particles(scene);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: "#f59e0b" })); ring.rotation.x = Math.PI / 2; ring.visible = false; scene.add(ring);

  // ---- kamera ----
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 260), ctl = new MapControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.09, minDistance: 7, maxPolarAngle: 1.2, minPolarAngle: 0.25, minAzimuthAngle: -0.9, maxAzimuthAngle: 0.9, zoomToCursor: true, screenSpacePanning: false });
  let cinema = false, goal = null, follow = null, size = [0, 0], donut = null, zoom = 1;
  const PITCH = 0.74;
  const shot = (level) => {
    const v = Math.tan((cam.fov * Math.PI) / 360), a = cam.aspect, H = donut ? 36 : 30, tall = a < 0.95;
    const fit = (w, d) => Math.max(w / 2 / (v * a), (d * Math.cos(PITCH)) / 2 / v) + d * 0.24;
    const all = { t: [15, 0, H / 2 + 0.3], d: fit(31, H * 0.93) }, main = { t: [14.2, 0, 9.6], d: fit(16.5, 15) }, near = { t: [12.5, 0, 9], d: fit(10, 9) };
    return (tall ? [main, near, all] : [all, main, near])[level];
  };
  const fly = (s, sec = 1.1) => { goal = { ...s, k: 0, sec: calm ? 0.01 : sec, t0: ctl.target.clone(), o0: cam.position.clone().sub(ctl.target), pitch: PITCH }; };
  const aim = (s, pitch = PITCH) => { ctl.target.set(...s.t); cam.position.set(s.t[0], Math.cos(pitch) * s.d, s.t[2] + Math.sin(pitch) * s.d); };
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === size[0] && h === size[1])) return;
    const first = !size[0], re = Math.abs(w / h - size[0] / size[1]) > 0.25; size = [w, h]; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (first) { const s = shot(0); aim({ ...s, d: s.d * (calm ? 1 : 1.5) }, calm ? PITCH : 0.35); fly(s, 1.8); } else if (re && !follow) fly(shot(zoom - 1), 0.6);
  };
  const full = Math.min(3, devicePixelRatio || 1), least = Math.min(full, 1.5); let ratio = full, thrift = false; renderer.setPixelRatio(ratio);
  const ro = new ResizeObserver(resize); ro.observe(host);

  let downAt = null, moved = false;
  const pd = (e) => { if (e.isPrimary) { downAt = [e.clientX, e.clientY]; moved = false; } else moved = true; }, mv = (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 7) { moved = true; follow = null; goal = null; } }, pu = () => { downAt = null; }, wh = () => { goal = null; };
  canvas.addEventListener("pointerdown", pd); canvas.addEventListener("pointermove", mv); addEventListener("pointerup", pu); canvas.addEventListener("wheel", wh, { passive: true });

  // ---- label DOM ----
  if (!document.getElementById("p3-css")) { const st = document.createElement("style"); st.id = "p3-css"; st.textContent = CSS; document.head.append(st); }
  host.style.position = "relative"; const layer = document.createElement("div"); layer.className = "p3-layer"; host.append(layer);
  const el = (c, p, t = "div") => { const e = document.createElement(t); e.className = c; p.append(e); return e; };
  const tags = new Map(), pv = new THREE.Vector3(); let stamp = 0;
  const project = (x, y, z) => { pv.set(x, y, z).project(cam); return [(pv.x * 0.5 + 0.5) * size[0], (-pv.y * 0.5 + 0.5) * size[1], pv.z]; };
  const tag = (key, x, y, z, fill) => {
    const [sx, sy, sz] = project(x, y, z); if (sz > 1 || sx < -60 || sy < -30 || sx > size[0] + 60 || sy > size[1] + 80) return;
    let t = tags.get(key); if (!t) { t = { root: el("p3-tag", layer) }; tags.set(key, t); }
    t.seen = stamp; fill(t); const w = (t.w = t.fresh ? t.root.offsetWidth : t.w || t.root.offsetWidth); t.fresh = false;
    const X = clamp(sx - w / 2, 3, Math.max(3, size[0] - w - 3)); t.root.style.transform = `translate3d(${X.toFixed(1)}px,${Math.max(30, sy).toFixed(1)}px,0)`; t.root.style.zIndex = Math.round(sy);
  };
  const setText = (t, e, s) => { if (e.textContent !== s) { e.textContent = s; t.fresh = true; } };
  const machine = (key, on, x, y, z, text, prog) => { if (on) tag("m-" + key, x, y, z, (t) => { if (!t.chip) { t.chip = el("p3-chip", t.root); t.txt = el("", t.chip, "span"); if (prog !== undefined) t.bar = el("", el("p3-bar", t.chip), "i"); t.fresh = true; } setText(t, t.txt, text()); if (t.bar) t.bar.style.transform = `scaleX(${clamp(prog)})`; }); };

  // ---- karakter ----
  const actors = new Map(), ghosts = [], floaters = new WeakMap(); let fid = 0, last = null;
  const toX = (px) => px / 40, toZ = (py) => (py - 56) / 40;
  const actorFor = (key, w, kind) => { let a = actors.get(key); if (!a) { a = new Actor(w, kind); a.key = key; a.entry = 0; scene.add(a.root); actors.set(key, a); } return a; };
  const TALK = /Menanyakan nama|Mencatat pesanan|Menyerahkan pesanan/;

  const setup = (w, sel, guest) => {
    let x = toX(w.px), z = toZ(w.py), anim = w.cur?.walk ? "walk" : w.anim === "walk" ? "idle" : w.anim; const c = { customer: guest, music: cfg.music.on };
    if (anim === "walk" && !w.path.length) anim = "idle";
    const label = w.label || "";
    if (w.sitting && !w.cur?.walk) { x = 22.66; c.sit = true; c.face = Math.PI / 2; c.y = 0.13; }
    if (anim === "toilet") { x = 27.5; z = 1.72; c.face = 0; c.y = 0.07; }
    if (anim === "eat") { const up = w.py / 40 - 1.4 > 20; z = up ? 20.45 : 18.55; c.sit = true; c.face = up ? Math.PI : 0; c.y = 0.06; }
    if (anim === "sleep") { x = 8.5; z = 21.42; }
    // badan sedikit menyerong supaya gerakan tangan terlihat dari kamera
    if (w.dir === "up" && !/^(walk|idle|pour|operate|oven|lift|pray)/.test(anim)) c.face = Math.PI - (anim === "knead" ? 0.95 : 0.62);
    if (anim === "wudhu") c.face = Math.PI;
    if (TALK.test(label) && !w.cur?.walk) { c.face = -Math.PI / 2; c.talk = w.bubbleT > 0; }
    if (label === "Lapor stok" && !w.cur?.walk) c.talk = true;
    if (guest && w.carry && !w.cur?.walk) c.happy = true;
    if (!guest && sel && anim === "idle" && !w.cur) { c.wave = w.bubbleT > 0; c.face = 0; }
    return Object.assign(c, { x, z, anim });
  };
  const driver = { look: 2, anim: "idle", label: "", t: 0, bubbleT: 0, dir: "up" }, seller = { look: 1, anim: "idle", label: "", t: 0, bubbleT: 0, dir: "down" };

  const pourFx = (a, w, dt) => {
    const t = w.t || 0, d = w.cur?.dur || 1, X = a.pos.x, Z = a.pos.z, f = [Math.sin(a.yaw), Math.cos(a.yaw)], at = (r, y, c, o) => fx.emit(X + f[0] * r, y, Z + f[1] * r, c, o), ch = (r) => Math.random() < r * dt;
    if (w.anim.startsWith("pour") && t > 0.7 && t < d - 0.4) {
      if (w.anim === "pourWater") { if (ch(70)) at(0.72, 0.98, "#7cc8ff", { spread: 0.05, v: [0, -0.5, 0], jv: 0.12, g: 6, size: 0.04, life: 0.34, floor: 0.55 }); }
      else if (w.carry === "butter" || w.carry === "choco") { if (ch(7)) at(0.72, 0.98, w.carry === "choco" ? "#5b2f14" : "#facc15", { spread: 0.05, v: [0, -0.3, 0], jv: 0.1, g: 6, size: 0.06, life: 0.4, floor: 0.55 }); }
      else { if (ch(70)) at(0.72, 0.98, "#fffaf0", { spread: 0.07, v: [0, -0.4, 0], jv: 0.15, g: 4, size: 0.045, life: 0.4, floor: 0.55 }); if (ch(9)) at(0.75, 0.8, "#fffdf8", { spread: 0.35, v: [0, 0.3, 0], size: 0.045, grow: 0.7, life: 0.7 }); }
    }
    if (w.anim === "scoop" && !/^Cek|Tanda|donat|topping|Poles/.test(w.label || "") && ch(5)) at(0.5, 0.75, w.label === "Bersih-bersih" ? "#d6c4a4" : "#fffaf0", { spread: 0.2, v: [0, 0.3, 0], size: 0.035, life: 0.7 });
    if (w.label === "Memberi topping" && ch(20)) at(0.5, 0.85, ["#f472b6", "#fde047", "#86efac"][Math.floor(Math.random() * 3)], { spread: 0.1, v: [0, -0.2, 0], g: 4, size: 0.02, life: 0.35, floor: 0.66 });
    if ((w.anim === "wash" || w.anim === "wudhu") && ch(12)) at(0.48, 0.66, "#a5dcff", { spread: 0.14, v: [0, 0.35, 0], g: 3, size: 0.025, life: 0.5 });
    if (w.anim === "fillWater" && ch(12)) at(0.5, 0.75, "#a5dcff", { spread: 0.14, v: [0, 0.4, 0], g: 3, size: 0.025, life: 0.45 });
    if (w.carry === "trayBaked" && ch(6)) at(0.35, 0.95, "#ffffff", { spread: 0.35, v: [0, 0.5, 0], size: 0.05, grow: 1.2, life: 0.9 });
  };

  const light = (clock) => {
    const h = clock / 60; let i = 0; while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], k = clamp((h - a[0]) / (b[0] - a[0])), mix = (o, n) => o.set(a[n]).lerp(C2.set(b[n]), k);
    mix(sun.color, 1); sun.intensity = lerp(a[2], b[2], k); mix(amb.color, 3); mix(amb.groundColor, 4); amb.intensity = lerp(a[5], b[5], k); mix(scene.background, 6); scene.fog.color.copy(scene.background);
    const day = clamp((h - 6) / 12.4), az = lerp(-1.05, 1.05, day), up = h > 18.7 ? 0.9 : 0.45 + Math.sin(day * Math.PI) * 0.75;
    sun.position.set(15 - Math.sin(h > 18.7 ? -0.5 : az) * 32, 12 + up * 22, 16 + 17);
    const n = smooth((h - 17.2) / 1.6); bulbs.forEach((l) => (l.intensity = n * 26)); world.lampMat.emissiveIntensity = n * 2.4; world.pane.emissive.set("#9fdcff").lerp(C2.set("#3d4a8a"), n); scene.environmentIntensity = 0.3 - n * 0.14;
  };
  const C2 = new THREE.Color();
  let cur = null, slow = 0, frames = 0, seenSel = null;

  function frame(s, dt, speed, selected) {
    cur = s;
    const now = performance.now(), real = last ? Math.min(0.25, (now - last) / 1000) : 0.016; last = now; dt = Math.min(dt, 0.4); stamp++;
    // bila perangkat kewalahan: hemat bayangan dulu, baru resolusi (tidak pernah sampai buram)
    if (!document.hidden && ++frames > 90) { slow = damp(slow, real, 1.2, real); if (slow > 0.034 && (!thrift || ratio > least)) { if (!thrift) { thrift = true; sun.shadow.autoUpdate = false; } else { ratio = Math.max(least, ratio - 0.35); renderer.setPixelRatio(ratio); } frames = 30; slow = 0.016; } }
    if (thrift && stamp % 3 === 0) sun.shadow.needsUpdate = true;
    const d = cfg.day();
    if (donut !== !!s.donutOpen) { const c = donut !== null; donut = !!s.donutOpen; if (c && zoom === 1 && !follow) fly(shot(0)); }

    const live = new Set(), feet = [], workers = s.workers.filter((w) => !w.away), people = [];
    for (const w of workers) people.push(["w" + w.id, w, "staff"]); for (const w of s.customers) people.push(["c" + w.id, w, "customer"]);
    const list = people.map(([key, w, kind]) => {
      const fresh = !actors.has(key), a = actorFor(key, w, kind), c = setup(w, selected === w.id, kind === "customer"); live.add(key);
      if (fresh && c.x > 28.9 && s.time > 1) a.entry = 2.6;
      if (a.entry > 0) { a.entry = Math.max(0, a.entry - dt * 1.1); c.x += a.entry; c.anim = "walk"; if (fresh) a.snap(c.x, c.z); }
      return { a, w, c, kind, key };
    });
    // jaga jarak supaya karakter tidak saling menembus
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const p = list[i], q = list[j]; if ([p, q].some((o) => ["sleep", "toilet", "pray", "eat"].includes(o.c.anim) || o.c.sit)) continue; const dx = p.c.x - q.c.x, dz = p.c.z - q.c.z, r = Math.hypot(dx, dz); if (r < 0.62) { const push = (0.62 - r) / 2, nx = r > 0.02 ? dx / r : 1, nz = r > 0.02 ? dz / r : 0; p.c.x += nx * push; p.c.z += nz * push; q.c.x -= nx * push; q.c.z -= nz * push; } }
    const fa = (o) => { o.a.update(o.w, dt, o.c); feet.push(o.a.pos); };
    const ch = (r) => Math.random() < r * dt;
    for (const o of list) { const { a, w, c } = o, X = a.pos.x, Z = a.pos.z;
      if (c.anim === "walk" && a.speed > 1 && ch(w.carry === "rack" ? 9 : 4)) fx.emit(X, 0.04, Z, "#e8dcc4", { spread: 0.2, v: [0, 0.18, 0], size: 0.04, grow: 1, life: 0.5 });
      if (w.tired > 75 && o.kind === "staff" && w.anim !== "sleep" && ch(1.3)) fx.emit(X + 0.2, 1.7, Z, "#7cc8ff", { v: [0.4, 0.7, 0], g: 4, size: 0.035, life: 0.6 });
      if (c.happy && ch(5)) fx.emit(X, 1.85, Z, Math.random() < 0.6 ? "#f43f5e" : "#f9a8d4", { k: "heart", spread: 0.5, v: [0, 0.8, 0], sway: 0.5, size: 0.1, life: 1.2 });
      if (w.anim === "knead" && ch(9)) fx.emit(X + Math.sin(a.yaw) * 0.5, 0.74, Z + Math.cos(a.yaw) * 0.5, "#fffaf0", { spread: 0.45, v: [0, 0.5, 0], jv: 0.7, g: 1.2, size: 0.035, life: 0.7 });
      if (w.anim === "pack" && ch(4)) fx.emit(X, 0.9, Z + 0.5, "#fde68a", { k: "star", spread: 0.8, v: [0, 0.6, 0], size: 0.06, life: 0.8 });
      if (w.label === "Poles loyang" && ch(5)) fx.emit(X + Math.sin(a.yaw) * 0.5, 0.8, Z + Math.cos(a.yaw) * 0.5, "#fffbe0", { k: "star", spread: 0.4, v: [0, 0.35, 0], size: 0.06, life: 0.6 });
      if (w.anim === "eat" && ch(4)) fx.emit(X, 0.85, Z + (c.face ? -0.45 : 0.45), "#ffffff", { spread: 0.2, v: [0, 0.4, 0], size: 0.035, grow: 1.2, life: 0.9 });
      if (w.label === "Bersih-bersih" && ch(10)) fx.emit(X + Math.sin(a.yaw) * 0.4, 0.06, Z + Math.cos(a.yaw) * 0.4, "#d9cbb0", { spread: 0.4, v: [0, 0.3, 0], size: 0.05, grow: 1, life: 0.7 });
      fa(o); if (!o.w.cur?.walk && o.kind === "staff") pourFx(o.a, o.w, dt); else if (o.w.carry === "trayBaked") pourFx(o.a, { ...o.w, anim: "walk" }, dt); }

    // sopir truk & sales
    if (s.truck.phase === "wait" || (s.truck.phase === "out" && s.truck.t > 2.9)) {
      const m = s.truck.phase === "wait" ? clamp(s.truck.t / 3) : clamp((s.truck.t - 2.9) / 1.1), path = [[3.9, 21.6], [3.9, 17.2], [3.1, 16.45]], u = smooth(m) * 2, i = Math.min(1, Math.floor(u)), f = u - i, mov = m > 0 && m < 1;
      const a = actorFor("driver", driver, "driver"), chk = workers.find((w) => w.id === 10)?.cur?.label === "Cek barang datang"; live.add("driver"); driver.dir = "up"; driver.carry = s.truck.phase === "wait" && !chk ? "box" : null; driver.bubbleT = 0;
      fa({ a, w: driver, c: { x: lerp(path[i][0], path[i + 1][0], f), z: lerp(path[i][1], path[i + 1][1], f), anim: mov ? "walk" : "idle", prop: chk && !mov ? "phone" : undefined } });
    }
    if (s.sales) { const a = actorFor("sales", seller, "sales"); live.add("sales"); fa({ a, w: seller, c: { x: 0.6, z: 16.7, anim: "idle", wave: (a.time % 5) < 2.4, prop: "koper", scale: smooth(a.born * 3) } }); }

    for (const [key, a] of actors) if (!live.has(key)) { actors.delete(key); a.fade = 1; a.goX = a.pos.x > 27.5 ? 34.5 : null; ghosts.push(a); }
    for (let i = ghosts.length; i--;) { const a = ghosts[i], w = (a.gw ||= { anim: "walk", dir: "right", carry: a.prop && a.goX ? a.prop : null, t: 0, label: "", look: 0, bubbleT: 0, cur: { walk: true } }); if (a.goX) { a.gx = Math.min(a.goX, (a.gx ?? a.pos.x) + dt * 1.9); if (a.gx >= a.goX) a.fade -= dt * 4; } else a.fade -= dt * 4; a.update(w, dt, { x: a.gx ?? a.pos.x, z: a.pos.z, anim: a.goX ? "walk" : "idle", scale: Math.max(0, a.fade) }); feet.push(a.pos); if (a.fade <= 0) { a.dispose(); ghosts.splice(i, 1); } }

    light(d.clock);
    updateWorld(world, s, dt, { fx, workers, feet, clock: d.clock, orders: d.orders, music: cfg.music.on });
    fx.update(dt, cam);

    // kamera
    const sel = list.find((o) => o.kind === "staff" && o.w.id === selected);
    if (selected !== seenSel) { seenSel = selected; follow = sel ? sel.a : null; goal = null; }
    if (follow) { const a = follow, k = 1 - Math.exp(-4 * real), ox = ctl.target.x, oz = ctl.target.z; ctl.target.x = lerp(ox, a.pos.x, k); ctl.target.z = lerp(oz, a.pos.z + 0.3, k); cam.position.x += ctl.target.x - ox; cam.position.z += ctl.target.z - oz; const dist = cam.position.distanceTo(ctl.target); if (dist > 15) cam.position.sub(ctl.target).multiplyScalar(damp(dist, 15, 3, real) / dist).add(ctl.target); if (!actors.has(a.key)) follow = null; }
    else if (goal) { const g = goal; g.k = Math.min(1, g.k + real / g.sec); const e = smooth(g.k), sp = (g.s0 ||= new THREE.Spherical().setFromVector3(g.o0)); ctl.target.lerpVectors(g.t0, pv.set(...g.t), e); cam.position.setFromSphericalCoords(lerp(sp.radius, g.d, e), lerp(sp.phi, g.pitch, e), sp.theta * (1 - e)).add(ctl.target); if (g.k >= 1) goal = null; }
    if (cinema && size[0]) { const a = calm ? 0.35 : Math.sin(now / 9000) * 0.5, D = shot(cam.aspect < 0.95 ? 2 : 0).d * 0.62; ctl.target.set(15, 0, 12); cam.position.set(15 + Math.sin(a) * D * 0.8, D * 0.6, 12 + Math.cos(a) * D * 0.8); }
    if (size[0]) ctl.maxDistance = shot(cam.aspect < 0.95 ? 2 : 0).d * 1.6;
    ctl.target.x = clamp(ctl.target.x, 0, 30); ctl.target.z = clamp(ctl.target.z, 0, donut ? 36 : 31); ctl.target.y = 0; ctl.update();
    ring.visible = !!sel; if (sel) { ring.position.set(sel.a.pos.x, 0.05, sel.a.pos.z); ring.scale.setScalar(1 + Math.sin(now / 160) * 0.07); }
    { const r = cam.position.distanceTo(ctl.target); scene.fog.near = r + 45; scene.fog.far = r + 130; }
    renderer.render(scene, cam);

    // label
    const far = cam.position.distanceTo(ctl.target) * 30 / Math.max(1, size[1]) > 1.9; layer.classList.toggle("p3-small", size[0] < 600);
    updateLabels(s, machine);
    for (const o of [...list]) {
      const { a, w } = o, dur = w.cur?.dur || 0, bar = o.kind === "staff" && !w.cur?.walk && dur > 1.5, say = w.bubbleT > 0 && w.bubble && !a.entry; if (!bar && !say) continue;
      tag(a.key, a.pos.x + (w.anim === "sleep" ? -0.9 : 0), a.y + (w.anim === "sleep" ? 0.95 : o.c.sit ? 1.62 : 1.95), a.pos.z, (t) => {
        if (say) { if (!t.bub || t.say !== w.bubble) { t.bub?.remove(); t.bub = el("p3-bub", t.root); t.root.prepend(t.bub); t.bub.textContent = t.say = w.bubble; t.fresh = true; } } else if (t.bub) { t.bub.remove(); t.bub = t.say = null; t.fresh = true; }
        if (bar && !far) { if (!t.bar) { t.bw = el("p3-bar", t.root); t.bar = el("", t.bw, "i"); t.fresh = true; } t.bar.style.transform = `scaleX(${clamp(w.t / dur)})`; } else if (t.bar) { t.bw.remove(); t.bar = null; t.fresh = true; }
      });
    }
    for (const f of s.floaters) { let id = floaters.get(f); if (!id) { floaters.set(f, (id = "f" + ++fid)); for (let i = 0; i < 9; i++) fx.emit(toX(f.x), 1.4, toZ(f.y + 60), "#fbbf24", { spread: 0.3, v: [0, 2.4, 0], jv: 1.8, g: 6, size: 0.06, life: 0.9 }); } tag(id, toX(f.x), 1.7 + f.life * 0.8, toZ(f.y + 60 + 22 * f.life), (t) => { if (!t.m) { t.m = el("p3-money", t.root); t.m.textContent = f.text; t.fresh = true; } t.m.style.opacity = clamp(1.6 - f.life); }); }
    for (const [k, t] of tags) if (t.seen !== stamp) { t.root.remove(); tags.delete(k); }
  }

  const view = {
    frame,
    // null = ketuk kosong, undefined = habis menggeser kamera
    pick(cx, cy) {
      if (moved) return undefined;
      const r = canvas.getBoundingClientRect(), x = cx - r.left, y = cy - r.top; let best = null, bd = Infinity;
      for (const [k, a] of actors) { if (k[0] !== "w") continue; const [sx, sy] = project(a.pos.x, a.y + 0.75, a.pos.z), [, hy] = project(a.pos.x, a.y + 1.6, a.pos.z), q = Math.hypot(sx - x, sy - y); if (q < Math.max(24, Math.abs(sy - hy) * 1.15) && q < bd) { bd = q; best = Number(k.slice(1)); } }
      return best;
    },
    // titik dengar & lebar pandangan, dipakai mesin suara
    listener: () => ({ x: ctl.target.x, z: ctl.target.z, span: cam.position.distanceTo(ctl.target) * 0.536 * Math.min(1.4, cam.aspect) }),
    setCinema(on) { if (cinema && !on) { zoom = 1; fly(shot(0), 1.6); } cinema = on; layer.style.visibility = on ? "hidden" : ""; },
    setZoom(level) { const first = zoom === level; zoom = level; if (!first && size[0]) { follow = null; fly(shot(level - 1)); } },
    dispose() { ro.disconnect(); canvas.removeEventListener("pointerdown", pd); canvas.removeEventListener("pointermove", mv); removeEventListener("pointerup", pu); canvas.removeEventListener("wheel", wh); ctl.dispose(); layer.remove(); renderer.dispose(); },
    debug: { state: () => cur, scene, cam, ctl, renderer, actors, aim: (x, z, dist, pitch = PITCH) => { goal = follow = null; aim({ t: [x, 0, z], d: dist }, pitch); } },
  };
  if (location.hash === "#debug") window.__p3 = view;
  return view;
}

// Label mesin: jam hitung mundur & status.
function updateLabels(s, label) {
  const m = s.mixer, p = s.proof, o = s.oven, d = (t) => `${Math.ceil(t || 0)}d`;
  label("mix", m.running, 15, 1.9, 5, () => "🌀 " + d(m.timer), 1 - (m.timer || 0) / 30);
  label("mixok", m.state === "dough", 15, 1.9, 5, () => "✅ Adonan jadi");
  label("prf", p.state === "proofing", 17.5, 1.75, 9, () => "⏳ " + d(p.timer), 1 - p.timer / 90);
  label("prfok", p.state === "ready", 17.5, 1.75, 9, () => "✅ Mengembang");
  label("ovn", o.state === "baking", 12.3, 1.75, 12, () => "🔥 " + d(o.timer), 1 - o.timer / 37.5);
  label("ovnok", o.state === "done", 12.3, 1.75, 12, () => "🔔 Matang!");
}
