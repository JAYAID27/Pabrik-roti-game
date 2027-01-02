// Bangunan, perabot, dan mesin. Koordinat: 1 ubin = 1 unit, x ke kanan, z ke depan.
import * as THREE from "three";
import { Builder, MAT, Pool, make, geom, canvasTexture, plane, screen, clamp, lerp, damp, smooth, BREAD, BUN, DONUTS, BOX, BAG, SACK, GOODS } from "./kit.js";
import { rackFrame } from "./actor.js";

const WOOD = "#bf9468", WOOD2 = "#85603f", WALL = "#f1dfc2", BRICK = "#b0694c", CAP = "#faf0de";
const LOW = 0.72, HIGH = 2.05;
const DONUT_Z = 29;

function paintFloor(g, rooms, doors, PX) {
  let seed = 42; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.fillStyle = "#8a6a4c"; g.fillRect(6 * PX, 0, 24 * PX, 36 * PX); g.fillRect(0, 0, 6 * PX, 16 * PX);
  for (const m of rooms) {
    const X = m.x * PX, Y = m.y * PX, W = m.w * PX, H = m.h * PX;
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
    if (m.kind === "prod") {
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.w; i++) {
        R(X + i * PX, Y + j * PX, PX, PX, "#cdb795");
        R(X + i * PX + 1, Y + j * PX + 1, PX - 2, PX - 2, (i + j) % 2 ? "#f5ecdc" : "#e8dac0");
        g.globalAlpha = r() * 0.12; R(X + i * PX + 1, Y + j * PX + 1, PX - 2, PX - 2, "#b98a50"); g.globalAlpha = 1;
      }
    } else if (m.kind === "toilet") {
      const s = PX / 3; for (let j = 0; j < H; j += s) for (let i = 0; i < W; i += s) { R(X + i, Y + j, s, s, "#eef8fa"); R(X + i + 1, Y + j + 1, s - 2, s - 2, ["#bfe6ee", "#a9dbe6", "#d5f0f4"][Math.floor(r() * 3)]); }
    } else if (m.kind === "musholla") {
      R(X, Y, W, H, "#1f7a55");
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        const x = X + (i + 0.55) * PX, y = Y + (j + 0.95) * PX, w = PX * 0.84, h = PX * 0.94;
        R(x, y, w, h, "#e8c766"); R(x + 2, y + 2, w - 4, h - 4, "#14603f");
        g.strokeStyle = "#e8c766"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.2, y + h * 0.88); g.lineTo(x + w * 0.2, y + h * 0.42); g.quadraticCurveTo(x + w / 2, y + h * 0.02, x + w * 0.8, y + h * 0.42); g.lineTo(x + w * 0.8, y + h * 0.88); g.closePath(); g.stroke();
      }
    } else if (m.kind === "kitchen") {
      const s = PX / 3; for (let j = 0, k = 0; j < H; j += s, k++) for (let i = -(k % 3) * PX * 0.7; i < W; i += PX * 2.1) { R(X + i, Y + j, PX * 2.1, s, "#94704c"); R(X + i + 1, Y + j + 1, PX * 2.1 - 2, s - 1.5, ["#c39a70", "#b88d62", "#cba680"][Math.floor(r() * 3)]); }
    } else if (m.kind === "pack") {
      R(X, Y, W, H, "#cfcbc4"); for (let i = 0; i < 900; i++) R(X + r() * W, Y + r() * H, 2, 2, r() > 0.5 ? "rgba(80,75,70,.2)" : "rgba(255,255,255,.5)");
      g.strokeStyle = "#eab308"; g.lineWidth = 4; g.setLineDash([14, 8]); g.strokeRect(X + 1.7 * PX, Y + 0.55 * PX, 3.6 * PX, 2.8 * PX); g.setLineDash([]);
    } else for (let j = 0; j < m.h * 2; j++) for (let i = 0; i < m.w * 2; i++) R(X + (i * PX) / 2, Y + (j * PX) / 2, PX / 2, PX / 2, (i + j) % 2 ? "#fdf4e6" : "#d98f72");
    // bayangan lembut di tepi ruangan (ambient occlusion)
    const e = PX * 0.45;
    for (const [x0, y0, x1, y1, x, y, w, h] of [[0, Y, 0, Y + e, X, Y, W, e], [0, Y + H, 0, Y + H - e, X, Y + H - e, W, e], [X, 0, X + e, 0, X, Y, e, H], [X + W, 0, X + W - e, 0, X + W - e, Y, e, H]]) {
      const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "rgba(70,35,10,.26)"); gr.addColorStop(1, "rgba(70,35,10,0)"); g.fillStyle = gr; g.fillRect(x, y, w, h);
    }
    g.restore();
  }
  for (const d of doors) for (const [x, y] of d.tiles) {
    R(x * PX, y * PX, PX, PX, "#8d6a48");
    for (let k = 0; k < 5; k++) d.vertical ? R(x * PX, y * PX + (k * PX) / 5 + 1, PX, PX / 5 - 2, "#b48d64") : R(x * PX + (k * PX) / 5 + 1, y * PX, PX / 5 - 2, PX, "#b48d64");
  }
}

function buildWalls(b, walk, z0, z1) {
  const solid = (x, z) => z >= 0 && z < 36 && x >= 0 && x < 30 && !walk[z][x] && !(x < 6 && z >= 16);
  for (let z = z0; z < z1; z++) for (let x = 0; x < 30; x++) {
    if (!solid(x, z) || (x && solid(x - 1, z))) continue;
    let n = 1; while (solid(x + n, z)) n++;
    const cx = x + n / 2, cz = z + 0.5;
    if (z === 0) continue;
    b.box(n, LOW, 1, cx, 0, cz, WALL, { r: 0 });
    b.box(n + 0.002, 0.2, 1.05, cx, 0, cz, BRICK, { r: 0 });
    b.box(n + 0.04, 0.05, 1.04, cx, LOW, cz, CAP, { r: 0.02 });
  }
}

const sackPile = [[-0.45, 0.13, -0.35], [0.3, 0.13, -0.35, 0.1], [-0.45, 0.13, 0.25, -0.08], [0.3, 0.13, 0.25], [-0.1, 0.33, -0.1, 0.1], [0, 0.53, -0.05]];

// Perabot diam.
function furniture(b, kind, w, h, glass) {
  const counter = (ww, d, top, body, H = 0.6) => { b.box(ww - 0.08, H - 0.06, d - 0.12, 0, 0, 0, body); b.box(ww, 0.06, d, 0, H - 0.06, 0, top, { r: 0.02 }); };
  const g = (ww, hh, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, d), MAT.glass); m.position.set(b.ox + x, y + hh / 2, b.oz + z); glass.add(m); };
  switch (kind) {
    case "sacks": for (const x of [-0.6, 0, 0.6]) b.box(0.45, 0.05, 1.7, x, 0.06, 0, WOOD, { r: 0.01 }); for (const z of [-0.7, 0, 0.7]) b.box(1.75, 0.06, 0.12, 0, 0, z, WOOD2, { r: 0.01 }); break;
    case "scale": counter(1.9, 0.9, "#d5b187", "#9c6b41"); b.box(0.66, 0.1, 0.5, 0, 0.6, 0.02, "#e2e8f0", { m: "gloss" }); b.cyl(0.06, 0.06, 0.05, 0, 0.7, 0, "#64748b", { m: "metal" }); b.cyl(0.3, 0.3, 0.03, 0, 0.75, 0, "#cbd5e1", { m: "metal", seg: 28 }); b.cyl(0.13, 0.1, 0.16, -0.7, 0.6, 0, "#f9a8d4", { m: "gloss" }); break;
    case "sink": counter(1.9, 0.9, "#e2e8f0", "#7dd3c0"); for (const x of [-0.24, 0.24]) { b.box(0.44, 0.4, 0.02, x, 0.08, 0.4, "#9ae6d4"); b.sph(0.03, x * 0.3, 0.3, 0.42, "#fff"); } b.box(0.86, 0.03, 0.56, 0, 0.585, 0.02, "#94a3b8", { m: "metal" }); b.box(0.74, 0.012, 0.44, 0, 0.61, 0.02, "#64748b", { m: "metal" }); b.cyl(0.028, 0.035, 0.36, 0, 0.6, -0.33, "#cbd5e1", { m: "metal" }); b.cyl(0.026, 0.026, 0.3, 0, 0.8, -0.2, "#cbd5e1", { m: "metal", rot: [Math.PI / 2, 0, 0] }); b.cyl(0.024, 0.024, 0.08, 0, 0.88, -0.06, "#cbd5e1", { m: "metal" }); b.sph(0.035, 0.13, 0.66, -0.33, "#3b82f6"); b.sph(0.035, -0.13, 0.66, -0.33, "#ef4444"); b.cyl(0.07, 0.07, 0.2, 0.68, 0.6, -0.1, "#86efac", { m: "gloss" }); break;
    case "fridge": case "kfridge": { const c = kind === "fridge" ? "#e0f2fe" : "#86efac"; b.box(0.86, 1.5, 0.78, 0, 0.04, -0.06, c, { m: "gloss", r: 0.06 }); b.box(0.8, 0.52, 0.03, 0, 0.98, 0.335, c, { m: "gloss" }); b.box(0.8, 0.86, 0.03, 0, 0.08, 0.335, c, { m: "gloss" }); b.box(0.035, 0.3, 0.04, -0.32, 1.06, 0.37, "#64748b", { m: "metal" }); b.box(0.035, 0.38, 0.04, -0.32, 0.45, 0.37, "#64748b", { m: "metal" }); if (kind === "fridge") b.box(0.48, 0.6, 0.02, 0.07, 0.2, 0.35, "#7ec0e6", { m: "gloss" }); else { b.sph(0.045, 0.15, 1.3, 0.355, "#ef4444"); b.box(0.16, 0.16, 0.01, 0.12, 0.6, 0.355, "#fef9c3", { rot: [0, 0, 0.1] }); } break; }
    case "shelf": b.box(0.72, 1.15, 0.06, 0, 0, -0.9, WOOD2); b.box(0.72, 1.15, 0.06, 0, 0, 0.9, WOOD2); for (let i = 0; i < 3; i++) { b.box(0.7, 0.045, 1.8, 0, 0.16 + i * 0.44, 0, WOOD, { r: 0.01 }); for (let j = 0; j < 4; j++) b.cyl(0.12, 0.12, 0.24, j % 2 ? 0.05 : -0.08, 0.2 + i * 0.44, -0.66 + j * 0.44, ["#fca5a5", "#fde68a", "#bbf7d0", "#ddd6fe"][(i + j) % 4], { m: "gloss", seg: 14 }); } break;
    case "table": for (const x of [-1.85, 1.85]) for (const z of [-0.8, 0.75]) b.box(0.14, 0.52, 0.14, x, 0, z, "#6b4222"); b.box(3.7, 0.05, 1.5, 0, 0.14, 0, "#8b5a34"); b.box(4, 0.1, 1.9, 0, 0.5, 0, "#d5b084", { r: 0.03 }); for (let i = -2; i <= 2; i++) b.box(3.96, 0.004, 0.012, 0, 0.6, i * 0.36, "#b98248", { r: 0 }); b.cyl(0.19, 0.13, 0.17, -1.65, 0.6, -0.5, "#94a3b8", { m: "metal" }); b.sph(0.16, -1.65, 0.75, -0.5, "#fffaf0", { s: [1, 0.35, 1] }); b.cyl(0.055, 0.055, 0.1, -1.2, 0.6, -0.6, "#f472b6"); for (let i = 0; i < 26; i++) b.sph(0.02, -0.9 + ((i * 37) % 100) / 60, 0.603, -0.7 + ((i * 23) % 40) / 32, "#fffaf0", { s: [1.5, 0.2, 1], seg: 6, seg2: 4 }); break;
    case "rack": rackFrame(b, 0, 0); for (let t = 0; t < 6; t += 2) for (let i = 0; i < 3; i++) b.add(BREAD[i % 4], "#c9843a", -0.18 + i * 0.18, 0.2 + t * 0.15, 0); break;
    case "oven": {
      b.box(2.86, 1.3, 1.7, 0, 0.06, -0.08, "#a9b2bd", { m: "metal", r: 0.06 }); b.box(2.9, 0.08, 1.76, 0, 1.33, -0.08, "#64748b", { m: "metal" }); b.box(2.7, 0.08, 1.5, 0, 0, -0.1, "#1f2937");
      b.box(2.7, 0.26, 0.06, 0, 1.03, 0.77, "#e2e8f0", { m: "gloss" }); for (let i = 0; i < 3; i++) { b.cyl(0.07, 0.07, 0.06, -1.12 + i * 0.27, 1.13, 0.81, "#1f2937", { rot: [Math.PI / 2, 0, 0] }); b.box(0.015, 0.06, 0.02, -1.12 + i * 0.27, 1.14, 0.845, "#fff", { r: 0 }); }
      b.cyl(0.17, 0.2, 0.55, 0.85, 1.4, -0.45, "#6b7280", { m: "metal" }); b.cyl(0.24, 0.24, 0.06, 0.85, 1.95, -0.45, "#4b5563", { m: "metal" }); b.box(1.96, 0.72, 0.02, 0, 0.24, 0.765, "#1f2937", { r: 0.01 }); break;
    }
    case "bath": b.box(1.9, 0.5, 0.84, 0, 0, 0, "#f8fafc", { m: "gloss", r: 0.12 }); b.box(1.66, 0.02, 0.6, 0, 0.49, 0, "#7dd3fc", { m: "gloss", r: 0.01 }); b.cyl(0.03, 0.03, 0.28, -0.75, 0.48, -0.32, "#94a3b8", { m: "metal" }); b.cyl(0.13, 0.1, 0.1, 0.5, 0.5, 0.05, "#f472b6", { m: "gloss" }); b.box(0.26, 0.025, 0.05, 0.7, 0.57, 0.05, "#f472b6", { r: 0.01 }); break;
    case "toilet": b.box(0.56, 0.5, 0.24, 0, 0.3, -0.34, "#f8fafc", { m: "gloss", r: 0.05 }); b.cyl(0.2, 0.15, 0.3, 0, 0, 0.05, "#f1f5f9", { m: "gloss" }); b.cyl(0.28, 0.24, 0.07, 0, 0.3, 0.08, "#ffffff", { m: "gloss", s: [0.9, 1, 1.1] }); b.box(0.12, 0.05, 0.1, 0, 0.8, -0.34, "#94a3b8", { m: "metal" });
      b.box(0.05, 1.0, 1.1, -0.62, 0, 0.05, "#93c5fd"); b.cyl(0.07, 0.07, 0.12, 0.42, 0.55, -0.1, "#fff", { rot: [0, 0, Math.PI / 2] }); break;
    case "basin": b.cyl(0.1, 0.14, 0.45, 0, 0, 0, "#e2e8f0", { m: "gloss" }); b.cyl(0.36, 0.22, 0.17, 0, 0.43, 0, "#f8fafc", { m: "gloss", seg: 28 }); b.cyl(0.28, 0.28, 0.012, 0, 0.595, 0, "#bae6fd", { m: "gloss" }); b.cyl(0.022, 0.022, 0.2, 0, 0.58, 0.28, "#94a3b8", { m: "metal" }); b.cyl(0.05, 0.05, 0.15, 0.28, 0.59, 0.1, "#86efac"); break;
    case "quran": b.box(0.7, 1.1, 0.06, 0, 0, -0.95, WOOD2); b.box(0.7, 1.1, 0.06, 0, 0, 0.95, WOOD2); b.box(0.08, 1.1, 1.9, 0.33, 0, 0, WOOD2); for (let i = 0; i < 3; i++) { b.box(0.66, 0.04, 1.86, 0, 0.1 + i * 0.36, 0, WOOD); for (let j = 0; j < 9; j++) b.box(0.36, 0.25 - (j % 3) * 0.02, 0.13, 0, 0.14 + i * 0.36, -0.78 + j * 0.19, ["#166534", "#7c2d12", "#1e3a8a", "#065f46"][(i + j) % 4], { r: 0.012 }); } break;
    case "mimbar": b.box(0.78, 0.14, 0.7, 0, 0, 0, "#8b5a34"); b.box(0.62, 0.75, 0.44, 0, 0.14, -0.1, "#a07a54"); b.box(0.68, 0.05, 0.5, 0, 0.88, -0.08, "#d5b084", { rot: [0.25, 0, 0] }); b.sph(0.2, 0, 0.5, 0.13, "#e8c766", { s: [1, 1.2, 0.12] }); b.box(0.3, 0.04, 0.2, 0, 0.95, -0.05, "#f8fafc", { rot: [0.25, 0, 0] }); break;
    case "stove": counter(1.9, 0.9, "#e7e5e4", "#e0913c"); for (const x of [-0.45, 0.45]) { b.box(0.6, 0.36, 0.02, x, 0.1, 0.4, "#b45309"); b.cyl(0.22, 0.22, 0.03, x, 0.6, 0, "#27272a"); } b.cyl(0.24, 0.21, 0.24, -0.45, 0.63, 0, "#94a3b8", { m: "metal" }); b.cyl(0.25, 0.25, 0.03, -0.45, 0.87, 0, "#64748b", { m: "metal" }); b.sph(0.035, -0.45, 0.92, 0, "#1f2937"); b.cyl(0.22, 0.16, 0.07, 0.45, 0.63, 0, "#1f2937"); b.box(0.06, 0.03, 0.3, 0.45, 0.66, 0.34, "#1f2937"); break;
    case "dining": for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) b.box(0.08, 0.5, 0.08, x, 0, z, "#6b4222"); b.box(1.9, 0.08, 0.9, 0, 0.48, 0, "#fca5a5"); for (let i = -4; i <= 4; i++) b.box(0.08, 0.006, 0.9, i * 0.2, 0.559, 0, "#fff", { r: 0 }); for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) { const z = s * 0.24; b.cyl(0.17, 0.12, 0.04, x, 0.565, z, "#ffffff", { m: "gloss" }); b.sph(0.115, x, 0.6, z, "#fffbeb", { s: [1, 0.5, 1] }); b.sph(0.045, x + 0.07, 0.64, z, "#b45309"); b.cyl(0.045, 0.04, 0.12, x + 0.3, 0.565, z, "#bfdbfe", { m: "gloss" }); b.cyl(0.2, 0.2, 0.06, x, 0.3, s, s < 0 ? "#f59e0b" : "#fb7185"); for (let i = 0; i < 3; i++) b.cyl(0.025, 0.025, 0.3, x + Math.cos(i * 2.1) * 0.13, 0, s + Math.sin(i * 2.1) * 0.13, "#8b5a34", { seg: 8 }); } b.add(BREAD[2], "#d68a32", 0, 0.57, 0); break;
    case "sofa": b.box(2.9, 0.3, 0.86, 0, 0.06, 0, "#14b8a6", { r: 0.08 }); b.box(2.9, 0.62, 0.24, 0, 0.06, 0.36, "#0d9488", { r: 0.1 }); for (const x of [-1.38, 1.38]) b.box(0.24, 0.48, 0.9, x, 0.04, 0, "#0f766e", { r: 0.1 }); for (const x of [-0.62, 0.62]) b.box(1.2, 0.1, 0.62, x, 0.34, -0.08, "#2dd4bf", { r: 0.045 }); b.box(0.38, 0.13, 0.46, -1.02, 0.42, -0.06, "#fde68a", { r: 0.06 }); break;
    case "sofa2": { const s = b.ox < 25 ? -1 : 1; b.box(0.84, 0.28, 2.8, 0, 0.05, 0, "#d97706", { r: 0.07 }); b.box(0.24, 0.66, 2.9, s * 0.34, 0.05, 0, "#b45309", { r: 0.1 }); for (const z of [-1.36, 1.36]) b.box(0.84, 0.44, 0.2, 0, 0.05, z, "#b45309", { r: 0.08 }); for (const z of [-0.82, 0, 0.82]) b.box(0.6, 0.1, 0.78, -s * 0.06, 0.31, z, "#fbbf24", { r: 0.045 }); break; }
    case "ltable": b.box(1.8, 0.08, 0.76, 0, 0.3, 0, "#b9813f", { r: 0.03 }); for (const x of [-0.75, 0.75]) b.box(0.1, 0.3, 0.6, x, 0, 0, "#713f12"); b.cyl(0.08, 0.06, 0.16, 0.35, 0.38, 0, "#e2e8f0", { m: "gloss" }); for (let i = 0; i < 6; i++) b.sph(0.07, 0.35 + Math.cos(i) * 0.09, 0.62 + (i % 2) * 0.05, Math.sin(i) * 0.09, i % 2 ? "#f472b6" : "#fda4af"); b.cyl(0.07, 0.05, 0.09, -0.4, 0.38, 0.05, "#fff", { m: "gloss" }); b.box(0.34, 0.02, 0.24, -0.1, 0.38, 0.1, "#60a5fa", { rot: [0, 0.3, 0] }); break;
    case "dispenser": b.box(0.56, 0.72, 0.5, 0, 0, 0, "#f1f5f9", { m: "gloss" }); b.cyl(0.2, 0.2, 0.42, 0, 0.76, 0, "#7dbcfb", { m: "gloss" }); b.cyl(0.09, 0.2, 0.06, 0, 0.71, 0, "#7dbcfb", { m: "gloss" }); b.box(0.06, 0.07, 0.06, -0.1, 0.5, 0.27, "#ef4444"); b.box(0.06, 0.07, 0.06, 0.1, 0.5, 0.27, "#3b82f6"); b.box(0.36, 0.03, 0.12, 0, 0.32, 0.28, "#94a3b8"); break;
    case "bins": [["#fffaf0", "#60a5fa"], ["#fde9b0", "#f472b6"], ["#cfe8ff", "#34d399"], ["#c89456", "#ef4444"]].forEach(([c, l], i) => { const x = -1.12 + i * 0.75; b.cyl(0.31, 0.25, 0.52, x, 0, 0, "#f1f5f9", { m: "gloss", seg: 24 }); b.cyl(0.32, 0.32, 0.05, x, 0.47, 0, l, { m: "gloss", seg: 24 }); b.sph(0.28, x, 0.5, 0, c, { s: [1, 0.35, 1] }); b.box(0.22, 0.14, 0.02, x, 0.2, 0.29, l, { rot: [-0.11, 0, 0] }); }); break;
    case "pscale": counter(1.9, 0.9, "#d5b187", "#b98552"); b.cyl(0.26, 0.3, 0.1, 0, 0.6, 0, "#ef4444", { m: "gloss" }); b.cyl(0.2, 0.2, 0.06, 0, 0.84, 0, "#cbd5e1", { m: "metal" }); b.cyl(0.05, 0.05, 0.16, 0, 0.69, 0, "#64748b", { m: "metal" }); b.cyl(0.13, 0.13, 0.03, 0, 0.66, 0.29, "#fff", { rot: [Math.PI / 2, 0, 0] }); b.add(BAG, "#eaf5ff", -0.65, 0.6, -0.1); b.cyl(0.12, 0.09, 0.14, 0.65, 0.6, 0, "#a7f3d0", { m: "gloss" }); break;
    case "brack": for (const x of [-0.9, 0.9]) b.box(0.07, 0.95, 0.7, x, 0, 0, WOOD2); for (const y of [0.1, 0.52]) b.box(1.85, 0.05, 0.7, 0, y, 0, WOOD); break;
    case "prack": for (const x of [-0.9, 0.9]) for (const z of [-0.85, 0.85]) b.box(0.08, 1.1, 0.08, x, 0, z, WOOD2); for (const y of [0.12, 0.62]) b.box(1.9, 0.05, 1.8, 0, y, 0, WOOD); break;
    case "orack": b.box(0.8, 1.1, 0.07, 0, 0, -0.93, WOOD2); b.box(0.8, 1.1, 0.07, 0, 0, 0.93, WOOD2); for (const y of [0.1, 0.48, 0.86]) b.box(0.78, 0.045, 1.84, 0, y, 0, WOOD); break;
    case "wudhuarea": b.box(3, 0.95, 0.22, 0, 0, -0.38, "#a5d8e6", { m: "gloss" }); for (let i = -6; i <= 6; i++) b.box(0.015, 0.95, 0.02, i * 0.23, 0, -0.268, "#e0f7fb", { r: 0 }); b.box(3, 0.08, 0.5, 0, 0, 0, "#cbd5e1", { r: 0.02 }); b.box(2.8, 0.01, 0.2, 0, 0.078, 0.02, "#475569", { r: 0 }); for (const x of [-1, 0, 1]) { b.cyl(0.03, 0.03, 0.2, x, 0.6, -0.2, "#cbd5e1", { m: "metal", rot: [Math.PI / 2, 0, 0] }); b.sph(0.045, x, 0.76, -0.24, "#f59e0b"); } break;
    case "locker": for (let i = 0; i < 4; i++) { const x = -1.125 + i * 0.75; b.box(0.73, 1.25, 0.6, x, 0, -0.18, "#60a5fa", { m: "gloss", r: 0.03 }); b.box(0.64, 1.14, 0.02, x, 0.06, 0.125, "#7cb6fc", { m: "gloss" }); for (let k = 0; k < 3; k++) b.box(0.3, 0.02, 0.02, x, 1.02 - k * 0.06, 0.14, "#1e3a8a", { r: 0.005 }); b.sph(0.03, x + 0.24, 0.62, 0.15, "#fde047"); } break;
    case "gshelf": if (w > 3) { for (const x of [-2.42, 0, 2.42]) b.box(0.08, 1.1, 0.8, x, 0, 0, WOOD2); for (const y of [0.1, 0.66]) b.box(4.9, 0.05, 0.84, 0, y, 0, WOOD); } else { for (let i = 0; i < 3; i++) b.box(1.9, 0.05, 0.82, 0, 0.07, -0.98 + i * 0.98, WOOD); for (const x of [-0.8, 0.8]) b.box(0.12, 0.07, 2.9, x, 0, 0, WOOD2); } break;
    case "grease": counter(1.9, 0.9, "#cbd5e1", "#8796a5"); b.cyl(0.13, 0.11, 0.15, 0.68, 0.6, -0.05, "#fde047", { m: "gloss" }); break;
    case "lrack": break;
    case "proof": b.box(2.9, 0.1, 1.8, 0, 0, 0, "#475569"); b.box(2.9, 0.16, 1.8, 0, 1.32, 0, "#93b4cf", { m: "gloss" }); b.box(0.1, 1.24, 1.8, -1.4, 0.09, 0, "#93b4cf", { m: "gloss" }); b.box(0.1, 1.24, 1.8, 1.4, 0.09, 0, "#93b4cf", { m: "gloss" }); b.box(2.9, 1.24, 0.08, 0, 0.09, -0.86, "#b9d2e6", { m: "gloss" }); g(2.7, 1.2, 0.04, 0, 0.1, 0.86); b.box(0.04, 1.2, 0.06, 0, 0.1, 0.87, "#64748b", { m: "metal" }); for (const s of [-1, 1]) b.box(0.03, 0.34, 0.05, s * 0.1, 0.5, 0.92, "#e2e8f0", { m: "metal" }); rackFrame(b, -0.66, 0.1); rackFrame(b, 0.66, 0.1); break;
    case "packtable": counter(2.9, 0.92, "#e2e8f0", "#94a3b8"); b.cyl(0.12, 0.12, 0.26, 1.3, 0.72, 0.12, "#f9a8d4", { rot: [0, 0, Math.PI / 2] }); b.box(0.06, 0.18, 0.3, 1.14, 0.6, 0.12, "#9d174d"); b.box(0.3, 0.05, 0.24, -1.2, 0.6, 0.1, "#fef9c3"); break;
    case "boxes": { const s = (x, y, z, k = 1, r = 0) => b.add(BOX, "#d6a15f", x, y, z, { s: [2.5 * k, 2.6 * k, 2.6 * k], rot: [0, r, 0] }); if (w === 2) { s(-0.45, 0, 0.45); s(0.45, 0, 0.45, 1, 0.1); s(-0.45, 0, -0.4, 1, -0.06); s(0.45, 0, -0.4); s(0, 0.52, -0.1, 1, 0.15); } else { s(0, 0, 0); s(0.02, 0.52, 0, 0.85, 0.2); } break; }
    case "display": b.box(2.9, 0.42, 0.86, 0, 0, 0, "#a07a54"); for (const x of [-0.95, 0, 0.95]) b.box(0.84, 0.3, 0.02, x, 0.06, 0.43, "#c98f58"); b.box(2.86, 0.03, 0.8, 0, 0.42, 0, "#fff7ed"); b.box(2.8, 0.025, 0.36, 0, 0.7, -0.18, "#f1f5f9"); g(2.86, 0.5, 0.82, 0, 0.45, 0); for (const x of [-1.42, 1.42]) b.box(0.04, 0.52, 0.84, x, 0.44, 0, "#e2e8f0", { m: "metal" }); b.box(2.94, 0.06, 0.5, 0, 0.95, -0.18, "#dc2626", { m: "gloss" }); break;
    case "cashier": counter(1.9, 0.9, "#d5b187", "#a07a54"); b.box(0.66, 0.14, 0.5, 0.05, 0.6, 0, "#475569"); b.box(0.52, 0.32, 0.06, 0.05, 0.78, 0.06, "#1f2937", { rot: [0.25, 0, 0] }); b.box(0.44, 0.24, 0.01, 0.05, 0.82, 0.015, "#67e8f9", { rot: [0.25, 0, 0] }); b.cyl(0.11, 0.09, 0.14, -0.65, 0.6, 0.1, "#fbbf24", { m: "gloss" }); break;
    case "plant": b.cyl(0.24, 0.17, 0.32, 0, 0, 0, "#c2410c"); b.cyl(0.26, 0.26, 0.06, 0, 0.3, 0, "#ea580c"); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.07; b.sph(0.17, Math.cos(a) * r, 0.5 + (i % 4) * 0.12, Math.sin(a) * r, i % 2 ? "#22c55e" : "#15803d", { s: [0.8, 1.25, 0.8] }); } break;
    case "speaker": b.box(0.7, 1.35, 0.7, 0, 0, 0.2, "#374151", { m: "gloss" }); break;
    case "mixer": b.box(1.75, 0.14, 1.3, 0, 0, 0.2, "#991b1b", { m: "gloss", r: 0.07 }); break;
    case "dmixer": b.box(1.6, 0.14, 1.3, 0, 0, 0.1, "#9d174d", { m: "gloss", r: 0.07 }); b.box(0.5, 1.25, 0.6, 0.45, 0.1, -0.2, "#ec4899", { m: "gloss", r: 0.12 }); b.box(1.3, 0.34, 0.5, 0.05, 1.15, -0.1, "#f472b6", { m: "gloss", r: 0.14 }); b.cyl(0.46, 0.3, 0.46, -0.2, 0.14, 0.25, "#d1d5db", { m: "metal", seg: 28 }); break;
    case "dtable": counter(2.9, 0.9, "#d5b187", "#c8925a"); break;
    case "wok": b.box(1.8, 0.5, 1.4, 0, 0, 0, "#9ca3af", { m: "metal" }); b.cyl(0.8, 0.6, 0.2, 0, 0.45, 0, "#1f2937", { m: "metal", seg: 32 }); b.cyl(0.72, 0.72, 0.01, 0, 0.625, 0, "#eab308", { m: "gloss", seg: 32 }); for (const x of [-0.5, 0, 0.5]) b.cyl(0.07, 0.07, 0.05, x, 0.25, 0.7, "#ef4444", { rot: [Math.PI / 2, 0, 0] }); break;
    case "topping": counter(2.9, 0.9, "#f3f4f6", "#f9a8d4"); ["#5b2f14", "#f472b6", "#fde047", "#86efac"].forEach((c, i) => { b.cyl(0.14, 0.11, 0.14, -0.9 + i * 0.6, 0.6, -0.26, "#e2e8f0", { m: "metal" }); b.sph(0.12, -0.9 + i * 0.6, 0.72, -0.26, c, { s: [1, 0.35, 1] }); }); break;
    case "dcase": b.box(3.9, 0.42, 0.84, 0, 0, 0, "#f9a8d4"); b.box(3.86, 0.03, 0.8, 0, 0.42, 0, "#fff"); g(3.86, 0.44, 0.8, 0, 0.45, 0); b.box(3.94, 0.05, 0.5, 0, 0.89, -0.15, "#db2777", { m: "gloss" }); break;
  }
}

export function buildWorld(scene, cfg) {
  const { rooms, walk, doors, items } = cfg, PX = 88;
  const W = { spin: 0, main: new THREE.Group(), donut: new THREE.Group(), locked: new THREE.Group() };
  scene.add(W.main, W.donut, W.locked);

  // ---- lantai ----
  const tex = canvasTexture(30 * PX, 36 * PX, (g) => paintFloor(g, rooms, doors, PX));
  const fm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, transparent: true, alphaTest: 0.5 });
  const floor = (z0, z1, parent) => {
    const g = new THREE.PlaneGeometry(30, z1 - z0), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setY(i, 1 - (uv.getY(i) > 0.5 ? z0 : z1) / 36);
    const m = new THREE.Mesh(g, fm); m.rotation.x = -Math.PI / 2; m.position.set(15, 0.004, (z0 + z1) / 2); m.receiveShadow = true; parent.add(m);
  };
  floor(0, DONUT_Z, W.main); floor(DONUT_Z, 36, W.donut);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: "#86c46c", roughness: 1 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(15, -0.03, 18); grass.receiveShadow = true; scene.add(grass);

  // ---- bangunan & perabot diam ----
  const S = new Builder(), D = new Builder(), glass = new THREE.Group(), dglass = new THREE.Group();
  buildWalls(S, walk, 0, DONUT_Z); buildWalls(D, walk, DONUT_Z, 36);
  S.at(0, 0);
  S.box(30, HIGH, 0.9, 15, 0, 0.45, WALL, { r: 0 }); S.box(30, 0.34, 0.94, 15, 0, 0.47, BRICK, { r: 0 }); S.box(30.2, 0.1, 1.1, 15, HIGH, 0.5, "#8a4b2d", { r: 0.03 });
  for (let x = 0.5; x < 30; x += 0.5) S.box(0.05, HIGH - 0.5, 0.01, x, 0.42, 0.9, "#e4cda6", { r: 0 });
  const windows = [2, 4, 9.6, 15.7, 18.9, 25.8, 28];
  for (const x of windows) { S.box(1.36, 0.98, 0.08, x, 0.83, 0.92, "#7c4a2d"); S.box(1.5, 0.07, 0.2, x, 0.78, 0.97, "#9a5b32"); }
  W.pane = new THREE.MeshStandardMaterial({ color: "#bfe8ff", emissive: "#9fdcff", emissiveIntensity: 0.5, roughness: 0.15 });
  for (const x of windows) for (const sx of [-0.3, 0.3]) for (const y of [1.1, 1.53]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.38), W.pane); m.position.set(x + sx, y, 0.965); W.main.add(m); }
  // alat dapur gantung
  S.box(1.5, 0.04, 0.05, 17.3, 1.75, 0.95, "#475569", { m: "metal" });
  for (const [x, r, c] of [[16.8, 0.13, "#94a3b8"], [17.25, 0.17, "#64748b"], [17.72, 0.11, "#b08968"]]) { S.box(0.03, 0.3, 0.03, x, 1.46, 0.96, c, { m: "metal" }); S.cyl(r, r, 0.05, x, 1.32, 0.97, c, { m: "metal", rot: [Math.PI / 2, 0, 0] }); }
  // jam dinding
  S.cyl(0.36, 0.36, 0.06, 12.2, 1.28, 0.93, "#7c4a2d", { rot: [Math.PI / 2, 0, 0], seg: 32 }); S.cyl(0.31, 0.31, 0.03, 12.2, 1.3, 0.96, "#fff", { rot: [Math.PI / 2, 0, 0], seg: 32 });
  for (let i = 0; i < 12; i++) S.sph(0.016, 12.2 + Math.sin(i * 0.5236) * 0.26, 1.315 + Math.cos(i * 0.5236) * 0.26, 0.985, "#57534e", { seg: 6, seg2: 4 });
  const hand = (l, w) => { const g = new THREE.Group(), m = make((b) => b.box(w, l, 0.015, 0, -0.03, 0, "#1f2937", { r: 0.004 })); g.add(m); g.position.set(12.2, 1.315, 0.995); W.main.add(g); return g; };
  W.hour = hand(0.17, 0.03); W.minute = hand(0.25, 0.02);
  // papan nama
  const sign = plane(5.2, 0.78, canvasTexture(832, 128, (g) => {
    g.fillStyle = "#7c2d12"; g.beginPath(); g.roundRect(0, 0, 832, 128, 26); g.fill(); g.lineWidth = 8; g.strokeStyle = "#fbbf24"; g.beginPath(); g.roundRect(8, 8, 816, 112, 20); g.stroke();
    g.fillStyle = "#fff7ed"; g.font = "900 66px ui-rounded,'Trebuchet MS',sans-serif"; g.textAlign = "center"; g.fillText("🥐 Pabrik Roti 🍞", 416, 86);
  }), { transparent: true });
  sign.position.set(22.3, 1.38, 0.97); W.main.add(sign);

  for (const it of items) {
    const d = it.y >= DONUT_Z, b = d ? D : S;
    b.at(it.x + it.w / 2, it.y + it.h / 2);
    furniture(b, it.kind, it.w, it.h, d ? dglass : glass);
  }
  // pot kecil di atas dinding agar tidak polos
  S.at(0, 0); D.at(0, 0);
  for (const [x, z] of [[6.5, 4.5], [21.5, 5.5], [14.5, 15.5], [21.5, 13], [13.5, 19.5], [29.5, 10.5], [21.5, 22.5]]) { S.cyl(0.15, 0.11, 0.2, x, LOW + 0.05, z, "#c2410c"); for (let i = 0; i < 5; i++) S.sph(0.13, x + Math.cos(i * 1.3) * 0.1, LOW + 0.34 + (i % 2) * 0.08, z + Math.sin(i * 1.3) * 0.1, i % 2 ? "#4ade80" : "#16a34a"); }
  // jalan, trotoar, pohon
  S.box(6, 0.03, 50, 3, -0.02, 41, "#6b7280", { r: 0 }); for (let z = 18; z < 62; z += 1.6) S.box(0.12, 0.012, 0.8, 3, 0.008, z, "#fde047", { r: 0 });
  for (const x of [0, 5.92]) S.box(0.16, 0.1, 50, x === 0 ? -0.05 : 5.95, -0.02, x === 0 ? 41 : 61, "#d6d3d1", { r: 0.02 });
  S.box(5, 0.03, 2.4, 32.4, -0.015, 19, "#e7d3b1", { r: 0.01 }); S.box(2.6, 0.04, 60, 35.6, -0.02, 18, "#d6d3d1", { r: 0.01 });
  S.box(5, 0.03, 60, 39.5, -0.03, 18, "#6b7280", { r: 0 }); for (let z = -10; z < 48; z += 1.8) S.box(0.12, 0.012, 0.9, 39.5, -0.002, z, "#f8fafc", { r: 0 });
  const tree = (b, x, z, k = 1) => { b.cyl(0.13 * k, 0.2 * k, 0.9 * k, x, 0, z, "#8b5a34"); for (const [dx, y, dz, r, c] of [[0, 1.4, 0, 0.72, "#4fae55"], [0.4, 1.15, 0.2, 0.48, "#5fc163"], [-0.42, 1.2, 0.12, 0.5, "#459c4c"], [0.05, 1.9, -0.05, 0.48, "#6fce70"]]) b.sph(r * k, x + dx * k, y * k, z + dz * k, c, { seg: 12, seg2: 9 }); };
  const bush = (b, x, z) => { for (const [dx, r] of [[0, 0.4], [0.4, 0.3], [-0.38, 0.32]]) b.sph(r, x + dx, 0.18, z, dx ? "#5fc163" : "#459c4c", { seg: 12, seg2: 8 }); };
  for (const [x, z, k] of [[-2.5, 2, 1.2], [-4, 7, 1.5], [-2.6, 13, 1], [-3, 20, 1.3], [-2.4, 27, 1.1], [-4.5, 33, 1.5], [3, -2.4, 1.4], [9, -2, 1.1], [14, -3, 1.5], [20, -2.1, 1.2], [26, -2.8, 1.5], [32, -2, 1.2], [32.4, 5, 1.1], [32.2, 11.5, 1.3], [32.3, 25.5, 1.1], [32.6, 31.5, 1.3], [44, 4, 1.5], [43.5, 14, 1.2], [44, 24, 1.6], [43.4, 34, 1.3], [12, 41, 1.4], [20, 40, 1.2], [27, 42, 1.5], [-3, 42, 1.2]]) tree(S, x, z, k);
  for (const [x, z] of [[31.3, 16.8], [31.3, 21.2], [31, 8], [31, 27.5], [-1.2, 4.5], [-1.2, 10], [7.5, 37.3], [16, 37.5], [24, 37.2], [-1.4, 24]]) bush(S, x, z);
  // bangku & lampu jalan
  W.lampMat = new THREE.MeshStandardMaterial({ color: "#fff7d6", emissive: "#ffd27a", emissiveIntensity: 0 });
  for (const [x, z] of [[34, 15.5], [34, 23], [34, 4], [-1, 17.5], [-1, 31]]) { S.cyl(0.05, 0.08, 2.3, x, 0, z, "#334155", { m: "metal" }); S.cyl(0.05, 0.24, 0.14, x, 2.52, z, "#334155", { m: "metal" }); const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), W.lampMat); m.position.set(x, 2.42, z); W.main.add(m); }

  W.main.add(S.build(), glass); W.donut.add(D.build(), dglass);
  // lahan donat yang masih terkunci
  const L = new Builder();
  for (let x = 7; x <= 29.5; x += 1.5) { L.box(0.12, 0.55, 0.12, x, 0, 35, "#fff7ed"); if (x < 29) for (const y of [0.18, 0.38]) L.box(1.5, 0.07, 0.05, x + 0.75, y, 35, "#ffffff", { r: 0.01 }); }
  tree(L, 9, 32, 1.1); tree(L, 26, 32.5, 1.2); bush(L, 12, 33); bush(L, 23, 31); for (let i = 0; i < 24; i++) L.sph(0.07, 8 + ((i * 137) % 200) / 10, 0.07, 30 + ((i * 71) % 42) / 10, ["#f472b6", "#fde047", "#fff", "#a78bfa"][i % 4], { seg: 8, seg2: 6 });
  L.box(0.12, 1, 0.12, 15.6, 0, 31.5, WOOD2); L.box(0.12, 1, 0.12, 19.4, 0, 31.5, WOOD2);
  W.locked.add(L.build());
  const ls = plane(4.6, 1.15, canvasTexture(640, 160, (g) => { g.fillStyle = "#fbcfe8"; g.beginPath(); g.roundRect(0, 0, 640, 160, 28); g.fill(); g.lineWidth = 8; g.strokeStyle = "#db2777"; g.stroke(); g.fillStyle = "#831843"; g.font = "900 56px ui-rounded,'Trebuchet MS',sans-serif"; g.textAlign = "center"; g.fillText("🍩 Divisi Donat", 320, 72); g.font = "800 38px ui-rounded,'Trebuchet MS',sans-serif"; g.fillText("🔒 Segera dibuka", 320, 126); }), { transparent: true });
  ls.position.set(17.5, 1.15, 31.6); ls.rotation.x = -0.35; W.locked.add(ls);

  // ---- pintu ayun ----
  W.doors = doors.map((d) => {
    const g = new THREE.Group(), [x, z] = d.tiles[0], shop = d.vertical && x === 29;
    g.position.set(d.vertical ? x + 0.5 : x + 1, 0, d.vertical ? z + 1 : z + 0.5); if (d.vertical) g.rotation.y = Math.PI / 2;
    g.add(make((b) => { for (const s of [-1, 1]) { b.box(0.14, LOW + 0.16, 0.4, s * 1.0, 0, 0, "#7c4a2d"); } }));
    const leaves = [-1, 1].map((s) => {
      const p = new THREE.Group(); p.position.x = s * 0.93;
      p.add(make((b) => { b.box(0.9, LOW - 0.06, 0.07, -s * 0.46, 0.04, 0, shop ? "#dc2626" : "#a8683a", { m: "gloss" }); for (const z of [-0.04, 0.04]) { b.box(0.62, 0.24, 0.012, -s * 0.46, 0.38, z, "#c5ebfb", { m: "gloss", r: 0.005 }); b.box(0.62, 0.2, 0.012, -s * 0.46, 0.1, z, shop ? "#ef4444" : "#c17f4c", { r: 0.005 }); b.sph(0.035, -s * 0.82, 0.33, z * 1.6, "#fbbf24", { m: "gloss" }); } }));
      g.add(p); return p;
    });
    (z >= DONUT_Z ? W.donut : W.main).add(g);
    return { x: g.position.x, z: g.position.z, v: d.vertical, leaves, open: 0, vel: 0, side: 1, locked: z === 28 };
  });

  buildMachines(W, items);
  return W;
}

function buildMachines(W, items) {
  const at = (k) => items.find((i) => i.kind === k), R = (W.r = {});
  const grp = (k, parent) => { const i = at(k), g = new THREE.Group(); g.position.set(i.x + i.w / 2, 0, i.y + i.h / 2); (parent || (i.y >= DONUT_Z ? W.donut : W.main)).add(g); return g; };
  const sphere = (r, color, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.75 })); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const lamp = (parent, x, y, z, r = 0.05) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshStandardMaterial({ color: "#222", emissive: "#22c55e", emissiveIntensity: 0 })); m.position.set(x, y, z); parent.add(m); m.set = (c, i) => { m.material.emissive.set(c); m.material.color.set(c); m.material.emissiveIntensity = i; }; return m; };

  // Mixer planetary
  { const g = (R.mixer = new THREE.Group()); g.position.copy(grp("mixer").position); W.main.add(g);
    g.add(make((b) => { b.box(0.52, 1.35, 0.62, 0.52, 0.1, 0.05, "#dc2626", { m: "gloss", r: 0.12 }); b.box(1.4, 0.4, 0.56, 0.05, 1.28, 0.12, "#ef4444", { m: "gloss", r: 0.17 }); b.box(0.9, 0.03, 0.05, -0.05, 1.52, 0.38, "#ffffff", { m: "gloss" }); b.cyl(0.14, 0.14, 0.1, -0.4, 1.2, 0.2, "#94a3b8", { m: "metal" }); b.cyl(0.07, 0.07, 0.05, 0.52, 0.9, 0.36, "#1f2937", { rot: [Math.PI / 2, 0, 0] }); b.box(0.5, 0.08, 0.12, 0.2, 0.42, 0.15, "#94a3b8", { m: "metal" }); }));
    const pts = [[0.0, 0], [0.2, 0], [0.34, 0.1], [0.43, 0.3], [0.46, 0.54], [0.49, 0.56], [0.46, 0.57], [0.4, 0.3], [0.3, 0.12], [0, 0.06]].map((p) => new THREE.Vector2(...p));
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), new THREE.MeshStandardMaterial({ color: "#dfe6ee", metalness: 0.6, roughness: 0.28, side: THREE.DoubleSide })); bowl.position.set(-0.4, 0.13, 0.2); bowl.castShadow = bowl.receiveShadow = true; g.add(bowl);
    R.hook = new THREE.Group(); R.hook.position.set(-0.4, 0, 0.2); g.add(R.hook);
    R.hookIn = new THREE.Group(); R.hookIn.position.x = 0.11; R.hook.add(R.hookIn);
    R.hookIn.add(make((b) => { b.cyl(0.028, 0.028, 0.4, 0, 0.82, 0, "#e2e8f0", { m: "metal" }); b.tor(0.12, 0.026, 0, 0.7, 0, "#e2e8f0", { m: "metal", arc: 4.2, rot: [0, 0, -0.6] }); b.tor(0.09, 0.024, 0, 0.55, 0, "#e2e8f0", { m: "metal", arc: 3.6, rot: [0, 1.3, 1.5] }); }));
    R.mix = sphere(0.38, "#fffaf0", g, -0.4, 0.45, 0.2); R.butter = make((b) => b.box(0.18, 0.1, 0.12, 0, 0, 0, "#facc15")); g.add(R.butter);
    R.mixLamp = lamp(g, 0.52, 1.16, 0.38, 0.045); R.mixV = 0; }

  // Timbangan
  { const g = grp("scale"); R.scale = screen(0.36, 0.13); R.scale.position.set(0, 0.66, 0.285); g.add(R.scale); R.scaleLoad = sphere(0.2, "#fffaf0", g, 0, 0.8, 0); }
  // Tepung & mentega
  const pile = (k, geo, spots) => new Pool(geo, MAT.matte, spots, grp(k));
  R.sacks = pile("sacks", SACK, sackPile);
  R.butterBox = pile("fridge", geom((b) => b.box(0.18, 0.1, 0.03, 0, 0, 0, "#facc15", { r: 0.01 })), Array.from({ length: 6 }, (_, i) => [-0.06 + (i % 2) * 0.25, 0.24 + Math.floor(i / 2) * 0.17, 0.365]));
  // Meja baker
  { const g = grp("table"); R.table = g;
    R.dough = sphere(0.3, "#fbe6bd", g, 0, 0.6, 0.35); R.dough2 = sphere(0.21, "#fbe6bd", g, -0.3, 0.66, 0.56);
    R.tray = make((b) => { b.box(0.95, 0.03, 0.7, 0, 0, 0, "#64748b", { m: "metal", r: 0.01 }); for (const z of [-0.34, 0.34]) b.box(0.95, 0.06, 0.03, 0, 0, z, "#475569", { m: "metal", r: 0.01 }); for (const x of [-0.46, 0.46]) b.box(0.03, 0.06, 0.7, x, 0, 0, "#475569", { m: "metal", r: 0.01 }); }); R.tray.position.set(-0.6, 0.6, -0.32); g.add(R.tray);
    const sp = Array.from({ length: 6 }, (_, i) => [-0.9 + (i % 3) * 0.3, 0.63, -0.49 + Math.floor(i / 3) * 0.32]);
    R.trayBuns = new Pool(geom((b) => b.sph(0.11, 0, 0.045, 0, "#fbe6bd", { s: [1.15, 0.7, 0.95] })), MAT.matte, sp, g);
    R.pin = make((b) => { b.cyl(0.065, 0.065, 0.5, 0, -0.25, 0, "#e3ad6c"); for (const y of [-0.37, 0.25]) b.cyl(0.03, 0.03, 0.12, 0, y, 0, "#8b5a34"); }); R.pin.rotation.z = Math.PI / 2; g.add(R.pin); }
  // Rak loyang
  const rackSpots = (x, z) => Array.from({ length: 24 }, (_, i) => [x - 0.2 + (i % 4) * 0.133, 0.2 + Math.floor(i / 4) * 0.15, z]);
  { const g = grp("lrack"); R.lrack = new THREE.Group(); g.add(R.lrack);
    R.lrack.add(make((b) => { rackFrame(b, 0.35, 0.05); }));
    R.lrackBuns = new Pool(BUN, MAT.matte, rackSpots(0.35, 0.05), R.lrack);
    R.clean = new Pool(geom((b) => b.box(0.66, 0.022, 0.46, 0, 0, 0, "#dbe3ec", { r: 0.008 })), MAT.metal, Array.from({ length: 12 }, (_, i) => [-0.5, 0.12 + i * 0.045, 0.05]), g);
    g.add(make((b) => { b.box(0.74, 0.1, 0.54, -0.5, 0, 0.05, "#64748b", { m: "metal" }); })); }
  R.dirty = new Pool(geom((b) => b.box(0.8, 0.03, 0.5, 0, 0, 0, "#6b7280", { r: 0.01 })), MAT.metal, Array.from({ length: 6 }, (_, i) => [-0.25, 0.605 + i * 0.045, 0.02, (i % 3) * 0.03]), grp("grease"));
  // Ruang proving
  { const g = grp("proof"); R.proof = new Pool(BUN, MAT.matte, [...rackSpots(-0.66, 0.12), ...rackSpots(0.66, 0.12)], g); R.proofLamp = lamp(g, 1.2, 1.5, 0.75, 0.06);
    R.proofGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.1), new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffcf7a", emissiveIntensity: 0 })); R.proofGlow.position.set(0, 0.7, -0.81); g.add(R.proofGlow); }
  // Oven
  { const g = grp("oven");
    R.ovenGlow = new THREE.MeshStandardMaterial({ color: "#1a1410", emissive: "#ff7a1a", emissiveIntensity: 0, roughness: 1 });
    const cav = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 0.62), R.ovenGlow); cav.position.set(0, 0.6, 0.778); g.add(cav);
    R.bake = new THREE.MeshStandardMaterial({ color: "#fbe6bd", roughness: 0.7, emissive: "#ff6a00", emissiveIntensity: 0 });
    R.loaves = new Pool(geom((b) => b.sph(0.1, 0, 0.05, 0, "#ffffff", { s: [1.25, 0.8, 0.45] })), R.bake, Array.from({ length: 12 }, (_, i) => [-0.7 + (i % 6) * 0.28, 0.33 + Math.floor(i / 6) * 0.3, 0.8]), g);
    g.add(make((b) => { for (const y of [0.32, 0.62]) b.box(1.84, 0.015, 0.04, 0, y, 0.8, "#94a3b8", { m: "metal", r: 0.004 }); }));
    R.door = new THREE.Group(); R.door.position.set(0, 0.22, 0.86); g.add(R.door);
    R.door.add(make((b) => { b.box(2.06, 0.1, 0.06, 0, 0, 0, "#64748b", { m: "metal" }); b.box(2.06, 0.1, 0.06, 0, 0.68, 0, "#64748b", { m: "metal" }); for (const x of [-0.98, 0.98]) b.box(0.1, 0.78, 0.06, x, 0, 0, "#64748b", { m: "metal" }); b.box(1.6, 0.045, 0.05, 0, 0.71, 0.09, "#f1f5f9", { m: "metal" }); }));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.6), MAT.glass); gl.position.set(0, 0.39, 0); R.door.add(gl);
    R.ovenScreen = screen(0.62, 0.2); R.ovenScreen.position.set(0.9, 1.16, 0.805); g.add(R.ovenScreen); R.ovenLamp = lamp(g, 0.45, 1.16, 0.82, 0.045);
    R.ovenLight = new THREE.PointLight("#ff8a3d", 0, 5, 1.6); R.ovenLight.position.set(0, 0.7, 1.5); g.add(R.ovenLight); }
  // Packing
  { const g = grp("packtable"); R.packTray = make((b) => b.box(1.0, 0.03, 0.6, 0, 0, 0, "#64748b", { m: "metal", r: 0.01 })); R.packTray.position.set(-0.45, 0.6, 0); g.add(R.packTray);
    R.packBread = BREAD.map((geo) => new Pool(geo, MAT.matte, Array.from({ length: 12 }, (_, i) => [-0.81 + (i % 4) * 0.24, 0.63, -0.19 + Math.floor(i / 4) * 0.19]), g));
    R.packBox = new Pool(BOX, MAT.matte, Array.from({ length: 6 }, (_, i) => [0.42 + (i % 2) * 0.34, 0.6 + Math.floor(i / 4) * 0.2, i % 4 < 2 ? -0.17 : 0.15]), g); }
  R.orders = new Pool(BOX, MAT.matte, Array.from({ length: 8 }, (_, i) => [0, [0.525, 0.905, 0.145][Math.floor(i / 3)], -0.55 + (i % 3) * 0.55, Math.PI / 2]), grp("orack"));
  R.premix = new Pool(BAG, MAT.matte, Array.from({ length: 12 }, (_, i) => [-0.55 + (i % 3) * 0.55, i < 6 ? 0.67 : 0.17, -0.3 + Math.floor((i % 6) / 3) * 0.7]), grp("prack"));
  R.near = new Pool(BAG, MAT.matte, Array.from({ length: 6 }, (_, i) => [-0.55 + (i % 3) * 0.55, i < 3 ? 0.57 : 0.15, 0.05]), grp("brack"));
  // Etalase
  { const g = grp("display"), sp = Array.from({ length: 24 }, (_, i) => [-1.28 + (i % 12) * 0.233, i < 12 ? 0.455 : 0.73, i < 12 ? 0.14 : -0.18, 0.5]); R.display = BREAD.map((geo) => new Pool(geo, MAT.matte, sp, g)); }
  // Gudang: isi rak mengikuti stok
  R.gud = [];
  const keys = ["flour", "butter", "gula", "susu", "ragi", "choco", "telur", "abon"], size = { flour: 25, butter: 5e3, choco: 2e3, telur: 30, abon: 1e3 };
  const spots = Object.fromEntries(keys.map((k) => [k, []])); let nk = 0;
  for (const f of items.filter((i) => i.kind === "gshelf")) for (let k = 0; k < f.w * f.h; k++) { const x = f.x + 0.5 + (k % f.w), z = f.y + 0.5 + Math.floor(k / f.w); for (const y of f.w > 3 ? [0.15, 0.71] : [0.12, 0.33]) spots[keys[nk++ % keys.length]].push([x, y, z]); }
  for (const k of keys) R.gud.push({ k, size: size[k] || 25, pool: new Pool(GOODS[k], MAT.matte, spots[k].sort((a, b) => a[1] - b[1]), W.main), n: spots[k].length });
  // Speaker
  { const g = grp("speaker"); R.cones = [[0.95, 0.15], [0.45, 0.25]].map(([y, r]) => { const c = make((b) => { b.cyl(r, r, 0.04, 0, -0.02, 0, "#9ca3af", { m: "metal", rot: [0, 0, Math.PI / 2] }); b.sph(r * 0.45, 0.02, 0, 0, "#111827", { s: [0.5, 1, 1] }); }); c.position.set(0.36, y, 0.2); g.add(c); return c; }); }
  // Keran
  const water = new THREE.MeshStandardMaterial({ color: "#8fd3ff", transparent: true, opacity: 0.75, roughness: 0.1 });
  const stream = (k, x, y, z, h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, h, 8), water); m.position.set(x, y - h / 2, z); m.visible = false; grp(k).add(m); return m; };
  R.sinkWater = stream("sink", 0, 0.88, -0.06, 0.26); R.basinWater = stream("basin", 0, 0.78, 0.2, 0.18); R.wudhuWater = [-1, 0, 1].map((x) => stream("wudhuarea", x, 0.6, -0.12, 0.52));
  // Divisi donat
  { const g = grp("dmixer"); R.dhook = make((b) => { b.cyl(0.03, 0.03, 0.5, 0.1, 0.7, 0, "#e2e8f0", { m: "metal" }); b.tor(0.11, 0.024, 0.1, 0.6, 0, "#e2e8f0", { m: "metal", arc: 4.4 }); }); R.dhook.position.set(-0.2, 0, 0.25); g.add(R.dhook); R.dmix = sphere(0.34, "#f6dfae", g, -0.2, 0.52, 0.25);
    const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i)), raw = geom((b) => b.tor(0.1, 0.055, 0, 0.055, 0, "#f9e3b4", { rot: [Math.PI / 2, 0, 0] })), fried = geom((b) => b.tor(0.1, 0.06, 0, 0.03, 0, "#c2751f", { rot: [Math.PI / 2, 0, 0] }));
    R.dshape = new Pool(raw, MAT.matte, ring(8, (i) => [-0.9 + (i % 4) * 0.6, 0.6, -0.15 + Math.floor(i / 4) * 0.36]), grp("dtable"));
    R.dfry = new Pool(fried, MAT.matte, ring(7, (i) => [i ? Math.cos(i * 1.047) * 0.42 : 0, 0.62, i ? Math.sin(i * 1.047) * 0.42 : 0]), grp("wok"));
    const tg = grp("topping"); R.dtop = DONUTS.map((geo) => new Pool(geo, MAT.matte, ring(8, (i) => [-1.05 + i * 0.3, 0.605, 0.14]), tg));
    const cg = grp("dcase"); R.dcase = DONUTS.map((geo) => new Pool(geo, MAT.matte, ring(20, (i) => [-1.75 + (i % 10) * 0.39, 0.455, i < 10 ? 0.16 : -0.16]), cg)); }

  // Truk pengantar
  { const t = (W.truck = new THREE.Group()); t.visible = false; W.main.add(t);
    t.add(make((b) => {
      b.box(1.9, 1.55, 3.3, 0, 0.45, 1.65, "#fff7ed", { r: 0.07, m: "gloss" }); b.box(1.94, 0.26, 3.34, 0, 0.75, 1.65, "#f59e0b", { m: "gloss" }); b.box(1.7, 0.16, 5, 0, 0.3, 2.5, "#374151");
      b.box(1.8, 1.15, 1.4, 0, 0.38, 4.2, "#dc2626", { m: "gloss", r: 0.16 }); b.box(1.6, 0.46, 0.06, 0, 1, 4.9, "#a5dcf5", { m: "gloss", r: 0.03 }); for (const s of [-1, 1]) { b.box(0.05, 0.4, 0.7, s * 0.9, 1, 4.2, "#a5dcf5", { m: "gloss" }); b.sph(0.11, s * 0.62, 0.62, 4.9, "#fff7c2", { s: [1, 1, 0.5] }); b.box(0.12, 0.2, 0.06, s * 1.03, 1.15, 4.7, "#1f2937"); }
      b.box(1.8, 0.14, 0.14, 0, 0.36, 4.94, "#e5e7eb", { m: "metal" }); b.box(0.03, 1.3, 0.03, 0, 0.55, -0.01, "#a8a29e"); for (const s of [-1, 1]) b.box(0.04, 0.4, 0.05, s * 0.12, 1, -0.03, "#64748b", { m: "metal" });
    }));
    W.wheels = []; for (const z of [0.85, 4.1]) for (const s of [-1, 1]) { const w = make((b) => { b.cyl(0.36, 0.36, 0.24, 0, -0.12, 0, "#1f2937", { seg: 24 }); b.cyl(0.19, 0.19, 0.26, 0, -0.13, 0, "#e5e7eb", { m: "metal" }); for (let i = 0; i < 5; i++) b.cyl(0.03, 0.03, 0.28, Math.cos(i * 1.257) * 0.12, -0.14, Math.sin(i * 1.257) * 0.12, "#57534e", { seg: 8 }); }); const h = new THREE.Group(); h.rotation.z = Math.PI / 2; h.add(w); h.position.set(s * 0.84, 0.36, z); t.add(h); W.wheels.push(w); }
    for (const s of [-1, 1]) { const p = plane(2.2, 0.55, canvasTexture(512, 128, (g) => { g.fillStyle = "#b45309"; g.font = "900 74px ui-rounded,'Trebuchet MS',sans-serif"; g.textAlign = "center"; g.fillText("📦 BAHAN", 256, 90); }), { transparent: true }); p.position.set(s * 0.975, 1.5, 1.65); p.rotation.y = (s * Math.PI) / 2; t.add(p); }
    W.tail = [-1, 1].map((s) => { const m = lamp(t, s * 0.78, 0.6, -0.02, 0.08); m.set("#7f1d1d", 0.2); return m; }); }
}

// Memperbarui semua mesin dari keadaan simulasi.
export function updateWorld(W, s, dt, info) {
  const R = W.r, T = (W.t = (W.t || 0) + dt), sin = Math.sin, fx = info.fx, has = (f) => info.workers.find(f);
  const chance = (rate) => Math.random() < rate * dt;
  const open = !!s.donutOpen; W.donut.visible = open; W.locked.visible = !open;

  // jam dinding mengikuti jam permainan
  W.hour.rotation.z = -((info.clock / 60) % 12) * (Math.PI / 6); W.minute.rotation.z = -((info.clock % 60) / 60) * Math.PI * 2;

  // pintu: pegas ringan, membuka menjauhi orang yang datang
  for (const d of W.doors) {
    let near = null, best = 1.5;
    for (const a of info.feet) { const q = Math.hypot(a.x - d.x, a.z - d.z); if (q < best) { best = q; near = a; } }
    if (near && d.open < 0.12) d.side = Math.sign(d.v ? near.x - d.x : near.z - d.z) || 1;
    const t = near && !(d.locked && !open) ? 1 : 0, h = Math.min(dt, 0.04);
    d.vel += ((t - d.open) * 70 - d.vel * 9.5) * h; d.open += d.vel * h;
    const ang = d.open * 1.5 * d.side;
    d.leaves[0].rotation.y = ang; d.leaves[1].rotation.y = -ang;
  }

  // mixer
  { const m = s.mixer, g = R.mixer, run = m.running; R.mixV = damp(R.mixV, run ? 1 : 0, 2.5, dt); W.spin += dt * 9 * R.mixV;
    R.hook.rotation.y = W.spin; R.hookIn.rotation.y = -W.spin * 2.3;
    g.rotation.z = sin(T * 47) * 0.0045 * R.mixV; g.position.y = Math.abs(sin(T * 38)) * 0.006 * R.mixV;
    const prog = run ? clamp(1 - (m.timer || 0) / 30) : m.state === "dough" ? 1 : 0;
    const fill = m.state === "empty" ? 0 : m.state === "dough" ? 1 : ((m.flour ? 0.55 : 0) + (m.water ? 0.3 : 0) + (m.butter ? 0.15 : 0));
    W.fill = damp(W.fill || 0, fill, 5, dt); R.mix.visible = W.fill > 0.02;
    const puls = 1 + sin(W.spin * 2) * 0.06 * R.mixV, d = Math.max(prog, m.state === "dough" ? 1 : 0);
    R.mix.scale.set((0.72 + W.fill * 0.28) * puls, 0.12 + W.fill * (0.2 + d * 0.5), (0.72 + W.fill * 0.28) * (2 - puls)); R.mix.position.y = 0.34 + W.fill * 0.14; R.mix.rotation.y = W.spin * 0.45;
    R.mix.material.color.set(m.water ? "#f5ead0" : "#fffaf0").lerp(TMP.set("#f3cf92"), d * 0.8);
    R.butter.visible = !!m.butter && d < 0.35 && m.state === "busy"; R.butter.position.set(-0.4 + Math.cos(W.spin * 0.8) * 0.16, 0.5 + W.fill * 0.05, 0.28 + sin(W.spin * 0.8) * 0.14);
    R.mixLamp.set(run ? "#4ade80" : m.state === "dough" ? "#22c55e" : m.state === "busy" ? "#fbbf24" : "#7f1d1d", run ? 1.6 : m.state === "dough" ? 1.2 + sin(T * 6) * 1 : 0.3);
    if (run && chance(5)) fx.emit(g.position.x - 0.4, 0.85, g.position.z + 0.2, "#fffaf0", { spread: 0.5, v: [0, 0.35, 0], size: 0.03, life: 0.7 }); if (run && chance(3)) fx.emit(g.position.x - 0.4, 0.8, g.position.z + 0.2, "#fff6e0", { spread: 0.7, v: [0, 0.5, 0.1], size: 0.06, grow: 1.5, life: 1.1 }); if (run && prog > 0.3 && chance(6)) fx.emit(g.position.x - 0.4, 0.72, g.position.z + 0.2, "#f3cf92", { spread: 0.3, v: [0, 1.3, 0], jv: 1.4, g: 6, size: 0.022, life: 0.5, floor: 0.15 }); }

  // timbangan
  { const v = s.scaleRead || 0; W.sc = damp(W.sc || 0, v, 14, dt); R.scale.set(W.sc.toFixed(2), "#4ade80"); R.scaleLoad.visible = v > 0.01; R.scaleLoad.scale.setScalar(0.45 + Math.min(0.75, W.sc * 0.2)); R.scaleLoad.scale.y *= 0.65; }

  R.sacks.update(dt, Math.ceil(s.flour / 25)); R.butterBox.update(dt, Math.min(6, Math.ceil(s.butter / 2500)));
  for (const g of R.gud) { const v = s.gud[g.k] || 0; g.pool.update(dt, v > 0 ? Math.min(g.n, Math.ceil((v / g.size) * 2)) : 0); }

  // meja baker
  { const t = s.table, kneader = has((w) => w.anim === "knead" && w.cur?.label?.startsWith("Isi")), on = t.state === "dough" && !(has((w) => w.carry === "trayRaw") && s.rackN >= (t.batch?.loyang || 6) - 1);
    const k = kneader ? clamp(kneader.t / (kneader.cur.dur || 1)) : 0, work = has((w) => w.anim === "knead");
    const ph = work ? sin(T * 6.2) : 0, remain = on ? (1 - s.rackN / ((t.batch?.loyang || 6) + 1)) * (0.45 + 0.55 * Math.min(1, (t.batch?.gram || 6e3) / 6e3)) : 0;
    W.dough = damp(W.dough || 0, remain, 6, dt); R.dough.visible = W.dough > 0.03;
    R.dough.scale.set(W.dough * (1.1 + ph * 0.13), W.dough * (0.62 - ph * 0.14), W.dough * (0.95 + ph * 0.2)); R.dough.position.set(1.05, 0.63 + W.dough * 0.08, 0.6 + ph * 0.04);
    // adonan kecil untuk rekan yang membantu di sisi kiri meja
    W.dough2 = damp(W.dough2 || 0, has((w) => w.label === "Bantu bentuk roti" && w.anim === "knead") ? 1 : 0, 8, dt); R.dough2.visible = W.dough2 > 0.03; R.dough2.scale.set(W.dough2 * (1 - ph * 0.12), W.dough2 * (0.55 + ph * 0.12), W.dough2); R.dough2.position.set(0.05, 0.66, 0.6);
    R.trayBuns.update(dt, kneader ? Math.floor(k * 6.6) : 0);
    const roll = work && (s.tableKind >= 12 || s.tableKind === 9); W.pinZ = damp(W.pinZ || 0, roll ? sin(T * 6.2) * 0.14 : 0, 12, dt); R.pin.position.set(roll ? 1.05 : 1.1, roll ? 0.86 : 0.67, roll ? 0.5 + W.pinZ : -0.45); R.pin.rotation.x = W.pinZ * 8;
    if (work && chance(7)) fx.emit(R.table.position.x + 1.05, 0.72, R.table.position.z + 0.55, "#fffaf0", { spread: 0.5, v: [0, 0.4, 0], g: 0.6, size: 0.03, life: 0.7 }); }

  // rak & proving
  { const pushing = has((w) => w.carry === "rack"); R.lrackBuns.update(dt, (i) => (Math.floor(i / 4) < s.rackN ? 1 : 0)); R.lrack.visible = !(pushing && s.rackN === 0); R.clean.update(dt, s.greased);
    R.dirty.update(dt, Math.min(6, s.trays - s.used - s.greased));
    const p = s.proof, rise = p.state === "proofing" ? 1 - p.timer / 90 : p.state === "ready" ? 1 : 0, size = p.state === "empty" ? 0 : 0.78 + rise * 0.55;
    R.proof.update(dt, (i) => ((Math.floor(i / 4) % 6) < (p.batch?.loyang || 6) ? size : 0)); R.proofGlow.material.emissiveIntensity = damp(R.proofGlow.material.emissiveIntensity, p.state === "empty" ? 0.05 : 0.55, 4, dt);
    R.proofLamp.set(p.state === "ready" ? "#22c55e" : p.state === "proofing" ? "#38bdf8" : "#64748b", p.state === "empty" ? 0 : 1 + sin(T * 5) * 0.7); }

  // oven
  { const o = s.oven, bake = o.state === "baking", done = o.state === "done", k = bake ? clamp(1 - o.timer / 37.5) : done ? 1 : 0, by = has((w) => w.anim === "oven");
    W.glow = damp(W.glow || 0, bake ? 1 + sin(T * 7) * 0.12 + sin(T * 17) * 0.05 : done ? 0.3 : 0, 4, dt);
    R.ovenGlow.emissiveIntensity = W.glow * 1.5; R.ovenLight.intensity = W.glow * 7; R.bake.emissiveIntensity = W.glow * 0.14; R.bake.color.set("#fbe6bd").lerp(TMP.set("#b8692b"), smooth(k));
    R.loaves.update(dt, (i) => (o.state === "empty" || i >= (o.batch?.loyang || 6) * 2 ? 0 : 0.85 + k * 0.3));
    W.od = damp(W.od || 0, by ? 1 : 0, 6, dt); R.door.rotation.x = W.od * 1.45;
    R.ovenScreen.set(bake ? `0:${String(Math.ceil(o.timer)).padStart(2, "0")}` : done ? "DONE" : "--:--", done ? "#4ade80" : "#fb923c"); R.ovenLamp.set(done ? "#22c55e" : bake ? "#f97316" : "#475569", done ? 1.2 + sin(T * 8) : bake ? 1.5 : 0);
    if (bake && chance(7)) fx.emit(13.35, 2.05, 11.47, "#e5e7eb", { spread: 0.14, v: [0.15, 0.75, 0], size: 0.09, grow: 1.6, life: 1.8 });
    if ((done || W.od > 0.4) && chance(W.od > 0.4 ? 14 : 4)) fx.emit(12.5, 1, 13.1, "#ffffff", { spread: 1.5, v: [0, 0.7, 0.12], size: 0.07, grow: 1.4, life: 1.1 }); }

  // packing & etalase
  { const on = s.pack.state === "bread", by = has((w) => w.anim === "pack"), k = by ? clamp(by.t / (by.cur?.dur || 1)) : 0, isi = s.pack.batch?.isi || [], jml = isi.reduce((a, t) => a + t.n, 0), tampil = Math.min(12, jml), jenis = (i) => { let x = ((i + 0.5) / tampil) * jml; for (const t of isi) if ((x -= t.n) < 0) return t.k; return -1; }; R.packTray.visible = on; R.packBread.forEach((p, i) => p.update(dt, (j) => (on && j < tampil * (1 - k) && jenis(j) === i ? 1 : 0))); R.packBox.update(dt, on && by ? Math.min(6, s.pack.boxes - 1) : 0); }
  { const n = Math.min(24, Math.ceil(s.display / 3)), of = (i) => { const x = ((i + 0.5) / n) * s.display; let a = 0; for (let k = 0; k < s.stock.length; k++) if (x < (a += s.stock[k])) return k; return -1; }; const kinds = Array.from({ length: n }, (_, i) => of(i)); R.display.forEach((p, k) => p.update(dt, (i) => (kinds[i] === k ? 1 : 0))); }
  R.orders.update(dt, Math.min(8, info.orders.reduce((n, o) => n + (o.done ? 0 : Math.ceil(o.items.reduce((a, x) => a + (x.got || 0), 0) / 10)), 0))); R.premix.update(dt, s.premix); R.near.update(dt, s.near);

  // air & kompor
  R.sinkWater.visible = !!has((w) => w.anim === "fillWater"); R.basinWater.visible = !!has((w) => w.anim === "wash");
  R.wudhuWater.forEach((m, i) => (m.visible = !!has((w) => w.anim === "wudhu" && Math.abs(w.px / 40 - (22.5 + i)) < 0.3)));
  for (const m of [R.sinkWater, R.basinWater, ...R.wudhuWater]) if (m.visible) m.scale.x = m.scale.z = 1 + sin(T * 31) * 0.2;
  if (chance(1.6)) fx.emit(11.55, 0.98, 16.5, "#ffffff", { spread: 0.15, v: [0, 0.5, 0], size: 0.05, grow: 1.2, life: 1.2 });

  // musik
  R.cones.forEach((c, i) => c.scale.setScalar(info.music ? 1 + Math.abs(sin(T * 7.5 + i)) * 0.13 : 1));
  if (info.music && chance(3)) fx.emit(7.95, 1.1, 19.2, ["#f472b6", "#60a5fa", "#fbbf24"][Math.floor(Math.random() * 3)], { k: "note", spread: 0.3, v: [0.45, 0.8, 0], sway: 0.9, size: 0.13, life: 1.9 });

  ambience(W, s, dt, info, T, chance);
  // donat
  if (open) { const p = s.donutPhase, dw = has((w) => w.id === 8), k = dw ? clamp(dw.t / (dw.cur?.dur || 1)) : 0; W.dm = damp(W.dm || 0, p === "mix" ? 1 : 0, 3, dt); R.dhook.rotation.y += dt * 11 * W.dm; R.dmix.visible = W.dm > 0.02; R.dmix.scale.set(W.dm, W.dm * 0.45 * (1 + sin(T * 9) * 0.08), W.dm);
    R.dshape.update(dt, p === "shape" ? Math.ceil(k * 8) : 0); R.dfry.update(dt, p === "fry" ? (i) => 1 + sin(T * 6 + i) * 0.06 : 0); R.dfry.mesh.position.y = sin(T * 5) * 0.012; if (p === "fry" && chance(22)) fx.emit(18, 0.66, 30, Math.random() < 0.5 ? "#fff3c4" : "#ffffff", { spread: 1, v: [0, 0.55, 0], size: 0.045, life: 0.7 });
    R.dtop.forEach((q, c) => q.update(dt, (i) => (p === "top" && i % 4 === c && i < k * 9 ? 1 : 0))); R.dcase.forEach((q, c) => q.update(dt, (i) => (i % 4 === c && i < Math.ceil(s.donut / 2) ? 1 : 0))); }

  // truk: mundur ke pintu gudang lalu maju pergi
  { const t = s.truck, g = W.truck, inn = t.phase === "in", out = t.phase === "out"; g.visible = t.phase !== "idle";
    const k = inn ? clamp(t.t / 4) : out ? clamp(((4 - t.t) / 4 - 0.25) / 0.75) : 0, off = inn ? Math.pow(k, 1.9) * 24 : k * k * 26, z = 17.5 + off, dz = z - (W.tz ?? z); W.tz = z; g.position.set(2.1, 0, z);
    if (Math.abs(dz) < 3) for (const w of W.wheels) w.rotation.y += dz / 0.36;
    const mv = g.visible && Math.abs(dz) > 0.001; g.children[0].position.y = mv ? sin(T * 26) * 0.012 : 0; g.rotation.x = damp(g.rotation.x, clamp(-dz * 0.12, -0.02, 0.02), 8, dt);
    for (const l of W.tail) l.set(inn && sin(T * 12) > 0 ? "#fef08a" : "#ef4444", inn ? (sin(T * 12) > 0 ? 2.5 : 0.3) : mv ? 0.5 : 1.4);
    if (out && mv && chance(18)) fx.emit(1.4, 0.3, z - 0.1, "#d1d5db", { spread: 0.1, v: [0, 0.3, -0.8], size: 0.09, grow: 1.4, life: 0.9 }); }
}
// Partikel suasana & kejadian penting.
const PARTY = ["#f472b6", "#fbbf24", "#60a5fa", "#4ade80", "#c084fc"];
function ambience(W, s, dt, info, T, chance) {
  const fx = info.fx, L = W.last || {}, rnd = Math.random, h = info.clock / 60, O = s.oven, M = s.mixer;
  // percikan api & udara panas oven
  if (O.state === "baking") { if (chance(16)) fx.emit(12.5, 0.55, 13.05, rnd() < 0.5 ? "#fb923c" : "#fde047", { spread: 1.7, v: [0, 0.8, 0.25], jv: 0.5, size: 0.038, life: 0.9 }); }
  // kejadian
  if (W.last) {
    if (O.state === "done" && L.oven !== "done") { fx.burst(12.5, 1.5, 12.9, ["#fde047", "#fff7c2", "#fb923c"], 18, { k: "star", size: 0.1 }); for (let i = 0; i < 14; i++) fx.emit(12.5, 1, 13, "#ffffff", { spread: 1.8, v: [0, 0.9, 0.2], size: 0.1, grow: 1.6, life: 1.5 }); }
    if (M.state === "dough" && L.mix !== "dough") fx.burst(14.6, 1.1, 5.3, ["#fde047", "#ffffff", "#fbcfe8"], 14, { k: "star", size: 0.09 });
    if (M.running && !L.run) for (let i = 0; i < 16; i++) fx.emit(14.6, 0.8, 5.3, "#fffaf0", { spread: 0.7, v: [0, 0.6, 0.1], jv: 0.7, size: 0.08, grow: 1.2, life: 1 });
    if (s.proof.state === "ready" && L.proof !== "ready") fx.burst(17.5, 1.6, 9.8, ["#bbf7d0", "#ffffff", "#fde047"], 14, { k: "star", size: 0.09 });
    if (s.display > L.display) fx.burst(25.5, 1.2, 18.7, ["#fde047", "#ffffff"], 14, { k: "star", size: 0.08, speed: 1.8 });
    if (s.donut > L.donut) fx.burst(25, 1.1, 29.7, PARTY, 18, { k: "star", size: 0.08, speed: 1.8 });
    if (s.truck.phase === "out" && L.truck === "wait") fx.burst(3.2, 1, 16.4, PARTY, 22, { size: 0.045 });
    if (s.workers.length > L.workers) { const a = s.workers[s.workers.length - 1]; fx.burst(a.px / 40, 1.6, (a.py - 56) / 40, PARTY, 30, { k: "star", size: 0.1 }); }
    if ((L.oven === "baking" && O.state === "empty")) for (let i = 0; i < 40; i++) fx.emit(12.5, 1, 13, i % 3 ? "#4b5563" : "#1f2937", { spread: 1.6, v: [0, 1.1, 0.2], jv: 0.6, size: 0.14, grow: 1.6, life: 2 });
  }
  W.last = { oven: O.state, mix: M.state, run: M.running, proof: s.proof.state, display: s.display, donut: s.donut, truck: s.truck.phase, workers: s.workers.length };
  // debu truk, aroma roti di etalase, uap bak mandi
  if (s.truck.phase === "in" && chance(16)) fx.emit(W.truck.position.x, 0.1, W.truck.position.z + 1, "#cbbfae", { spread: 1.9, v: [0, 0.35, 0.5], size: 0.09, grow: 1.4, life: 1 });
  if (s.display > 0 && chance(1.5)) fx.emit(25.5, 1.05, 18.5, "#fff3dc", { spread: 2.2, v: [0, 0.35, 0], sway: 0.3, size: 0.04, grow: 1, life: 1.4 });
  if (chance(0.8)) fx.emit(23, 0.6, 1.5, "#ffffff", { spread: 1, v: [0, 0.3, 0], size: 0.045, grow: 1.3, life: 1.5 });
  // luar ruangan: daun & kelopak siang hari, kunang-kunang malam hari
  if (h < 18) { if (chance(6)) { const e = [[-2.5, 4], [-3, 14], [32.3, 5], [32.2, 12], [-3, 27], [32.5, 29], [9, -2], [20, -2]][Math.floor(rnd() * 8)]; fx.emit(e[0], 2.4, e[1], ["#a3d977", "#7cc35a", "#f9c6d8", "#fde68a"][Math.floor(rnd() * 4)], { k: "leaf", spread: 1.6, v: [0.25, -0.5, 0.1], sway: 0.9, spin: 2, size: 0.13, life: 4.5 }); } }
  else if (chance(5)) { const l = rnd() < 0.5; fx.emit(l ? -2.5 : 32.4, 0.9, rnd() * 34, "#fef08a", { spread: 2, v: [0, 0.15, 0], sway: 0.7, size: 0.045, life: 3 }); }
}
const TMP = new THREE.Color();
