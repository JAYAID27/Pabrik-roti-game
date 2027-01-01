// Efek suara sintetis (WebAudio). Setiap alat punya suara sendiri, dan
// keras-lembutnya mengikuti jarak alat dari bagian yang sedang dilihat kamera.
const toX = (px) => px / 40, toZ = (py) => (py - 56) / 40;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);

export function sound(ctx, getState, day, getView) {
  const master = ctx.createGain(), comp = ctx.createDynamicsCompressor();
  master.gain.value = 1.6; master.connect(comp).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  // posisi -> [volume, kiri/kanan]
  const ear = (x, z) => {
    const l = getView()?.listener?.(); if (!l) return [0.8, 0];
    const d = Math.hypot(x - l.x, z - l.z), reach = l.span * 0.6 + 3;
    return [clamp(1.15 - d / reach, 0.06, 1) * clamp(26 / (l.span + 8), 0.4, 1), clamp((x - l.x) / (l.span * 0.5 + 3), -0.8, 0.8)];
  };
  const out = (x, z, g = 1) => { const [v, p] = ear(x, z), a = ctx.createGain(), s = ctx.createStereoPanner(); a.gain.value = v * g; s.pan.value = p; a.connect(s).connect(master); return a; };
  const env = (g, t, peak, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (o, f, { at = 0, d = 0.15, v = 0.1, type = "sine", to = f, a = 0.004 } = {}) => { const t = ctx.currentTime + at, n = ctx.createOscillator(), g = ctx.createGain(); n.type = type; n.frequency.setValueAtTime(f, t); n.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + a + d); env(g, t, v, a, d); n.connect(g).connect(o); n.start(t); n.stop(t + a + d + 0.03); };
  const hiss = (o, f, { at = 0, d = 0.15, v = 0.1, q = 1, type = "bandpass", to = f, a = 0.005 } = {}) => { const t = ctx.currentTime + at, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + d); env(g, t, v, a, d); n.connect(b).connect(g).connect(o); n.start(t, Math.random() * 1.5); n.stop(t + a + d + 0.03); };
  // logam: beberapa nada yang tidak selaras
  const metal = (o, f, v = 0.06, d = 0.25, at = 0) => [1, 2.76, 5.4, 8.9].forEach((m, i) => tone(o, f * m, { v: v / (i + 1), d: d / (1 + i * 0.5), at }));
  const wood = (o, f = 180, v = 0.16, at = 0) => { tone(o, f, { to: f * 0.6, d: 0.07, v, at }); hiss(o, 900, { d: 0.03, v: v * 0.5, at }); };

  const play = {
    step: (o) => { tone(o, rnd(95, 120), { to: 60, d: 0.05, v: 0.05 }); hiss(o, 1400, { d: 0.025, v: 0.018 }); },
    roda: (o) => { hiss(o, rnd(350, 500), { d: 0.12, v: 0.06, q: 3 }); if (Math.random() < 0.5) metal(o, rnd(900, 1300), 0.012, 0.07); },
    sekop: (o) => { hiss(o, 2600, { to: 1100, d: 0.2, v: 0.08 }); metal(o, rnd(1500, 1800), 0.012, 0.08, 0.17); },
    timbang: (o) => tone(o, 2100, { d: 0.05, v: 0.035, type: "square" }),
    tepung: (o) => hiss(o, 1900, { to: 900, d: 0.32, v: 0.07, q: 0.6, a: 0.05 }),
    air: (o) => { for (let i = 0; i < 3; i++) tone(o, rnd(350, 700), { to: rnd(800, 1300), d: 0.06, v: 0.05, at: i * 0.07 }); hiss(o, 1500, { d: 0.25, v: 0.03 }); },
    plung: (o) => { tone(o, 260, { to: 90, d: 0.14, v: 0.16 }); hiss(o, 700, { d: 0.07, v: 0.05 }); },
    kulkas: (o) => { tone(o, 85, { to: 50, d: 0.12, v: 0.2 }); hiss(o, 3500, { d: 0.25, v: 0.025, at: 0.05 }); },
    tombol: (o) => { tone(o, 900, { d: 0.03, v: 0.06, type: "square" }); tone(o, 1250, { d: 0.05, v: 0.05, type: "square", at: 0.09 }); },
    uleni: (o) => { tone(o, rnd(120, 145), { to: 52, d: 0.13, v: 0.2 }); hiss(o, 420, { d: 0.09, v: 0.08, q: 0.7 }); },
    loyang: (o) => { metal(o, rnd(620, 760), 0.07, 0.3); hiss(o, 2500, { d: 0.04, v: 0.05 }); },
    poles: (o) => hiss(o, rnd(3000, 3800), { to: 1900, d: 0.13, v: 0.045, a: 0.03 }),
    oven: (o) => { tone(o, 75, { to: 42, d: 0.2, v: 0.25 }); metal(o, 430, 0.05, 0.35, 0.05); },
    ding: (o) => [0, 0.28, 0.56].forEach((at) => { tone(o, 2093, { d: 0.5, v: 0.09, at }); tone(o, 4186, { d: 0.25, v: 0.03, at }); }),
    bungkus: (o) => { for (let i = 0; i < 4; i++) hiss(o, rnd(3500, 6500), { d: 0.03, v: 0.06, at: i * rnd(0.03, 0.05), q: 2 }); },
    lakban: (o) => { hiss(o, 2200, { to: 4200, d: 0.3, v: 0.07, q: 4, a: 0.02 }); hiss(o, 6000, { d: 0.02, v: 0.08, at: 0.33 }); },
    dus: (o) => wood(o, 130, 0.13),
    kayu: (o) => wood(o, 210, 0.12),
    sapu: (o) => hiss(o, 1700, { to: 3200, d: 0.24, v: 0.055, a: 0.07, q: 0.8 }),
    tulis: (o) => { for (let i = 0; i < 3; i++) hiss(o, 5200, { d: 0.04, v: 0.022, at: i * 0.07, q: 3 }); },
    kunyah: (o) => { hiss(o, 1900, { d: 0.05, v: 0.06, q: 2 }); hiss(o, 1500, { d: 0.04, v: 0.04, at: 0.13, q: 2 }); },
    sendok: (o) => metal(o, 2400, 0.018, 0.12),
    dengkur: (o) => { hiss(o, 160, { to: 260, d: 0.7, v: 0.16, a: 0.35, q: 3 }); hiss(o, 900, { to: 500, d: 0.6, v: 0.02, at: 1.1, a: 0.2 }); },
    siram: (o) => hiss(o, 1300, { to: 300, d: 1.5, v: 0.12, a: 0.15, q: 0.5 }),
    loker: (o) => { metal(o, 310, 0.06, 0.2); tone(o, 110, { to: 70, d: 0.08, v: 0.12 }); },
    serut: (o) => hiss(o, 7000, { d: 0.05, v: 0.045, q: 2 }),
    kasir: (o) => { metal(o, 1400, 0.05, 0.12); tone(o, 1568, { d: 0.12, v: 0.06, at: 0.1 }); tone(o, 2093, { d: 0.45, v: 0.08, at: 0.2 }); for (let i = 0; i < 4; i++) metal(o, rnd(2600, 3600), 0.015, 0.07, 0.28 + i * 0.05); },
    lonceng: (o) => { tone(o, 1319, { d: 0.5, v: 0.07 }); tone(o, 1047, { d: 0.7, v: 0.07, at: 0.2 }); },
    jadi: (o) => [784, 988, 1319].forEach((f, i) => tone(o, f, { d: 0.22, v: 0.06, type: "triangle", at: i * 0.1 })),
    gagal: (o) => [330, 262, 196].forEach((f, i) => tone(o, f, { d: 0.3, v: 0.08, type: "sawtooth", at: i * 0.2 })),
    mundur: (o) => tone(o, 1050, { d: 0.32, v: 0.05, type: "square", a: 0.01 }),
    istirahat: (o) => [1047, 1319, 1568, 2093].forEach((f, i) => tone(o, f, { d: 0.6, v: 0.06, at: i * 0.22 })),
  };

  // suara yang terus menyala selama mesin bekerja
  const loops = {};
  const loop = (key, on, x, z, build, vol) => {
    let l = loops[key]; if (!on && !l) return;
    if (!l) { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = 0; g.connect(p).connect(master); l = loops[key] = { g, p, src: build(g) }; }
    const [v, pan] = ear(x, z), t = ctx.currentTime;
    l.g.gain.setTargetAtTime(on ? v * vol : 0, t, 0.18); l.p.pan.setTargetAtTime(pan, t, 0.1);
    if (on) l.off = 0; else if ((l.off = (l.off || 0) + 1) > 25) { l.src.forEach((s) => s.stop()); l.p.disconnect(); delete loops[key]; }
  };
  const osc = (o, f, type, v) => { const n = ctx.createOscillator(), g = ctx.createGain(); n.type = type; n.frequency.value = f; g.gain.value = v; n.connect(g).connect(o); n.start(); return n; };
  const wind = (o, f, q, v, type = "bandpass") => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = noise; n.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; n.connect(b).connect(g).connect(o); n.start(); return n; };
  const wob = (o, rate, depth) => { const n = ctx.createOscillator(), g = ctx.createGain(); n.frequency.value = rate; g.gain.value = depth; n.connect(g).connect(o.gain); n.start(); return n; };
  const wobbled = (o, rate, depth) => { const g = ctx.createGain(); g.gain.value = 1 - depth; g.connect(o); return [g, wob(g, rate, depth)]; };
  const motor = (f) => (o) => { const [g, w] = wobbled(o, 3, 0.3); return [w, osc(g, f, "sawtooth", 0.16), osc(g, f * 2.02, "triangle", 0.2), osc(g, f * 6.1, "sine", 0.05), wind(g, 500, 1, 0.25)]; };
  const fire = (o) => { const [g, w] = wobbled(o, 0.8, 0.25); return [w, wind(g, 180, 0.7, 0.9, "lowpass"), osc(g, 58, "sine", 0.3)]; };
  const fry = (o) => { const [g, w] = wobbled(o, 11, 0.3); return [w, wind(g, 5200, 0.6, 0.5), wind(g, 2300, 1.5, 0.3)]; };
  const tap = (o) => [wind(o, 2100, 0.5, 0.5), wind(o, 800, 1, 0.3)];
  const engine = (o) => { const [g, w] = wobbled(o, 13, 0.35); return [w, osc(g, 46, "sawtooth", 0.4), osc(g, 92, "square", 0.1), wind(g, 260, 0.8, 0.5)]; };
  const warm = (o) => [osc(o, 100, "sine", 0.35), osc(o, 200, "triangle", 0.08), wind(o, 420, 0.8, 0.2)];

  // gerakan pekerja -> [suara, jeda detik]
  const act = (w) => {
    const l = w.label || "", a = w.anim;
    if (w.cur?.walk || a === "walk") return w.path.length ? (w.carry === "rack" ? ["roda", 0.16] : ["step", 0.27]) : null;
    if (!w.cur) return null;
    if (l === "Bersih-bersih") return ["sapu", 0.75];
    if (/^Cek|Tanda tangan|Mencatat/.test(l)) return ["tulis", 0.55];
    if (l === "Poles loyang") return ["poles", 0.42];
    if (l === "Membentuk donat") return ["uleni", 0.6];
    if (l === "Memberi topping") return ["serut", 0.2];
    if (l === "Menggoreng donat") return ["sendok", 2.2];
    if (/^Ganti baju/.test(l)) return ["loker", 1.4];
    return { scoop: ["sekop", 0.62], weigh: ["timbang", 0.7], pourFlour: ["tepung", 0.24], pourWater: ["air", 0.24], pourButter: ["plung", 0.9], takeButter: ["kulkas", 1.9], operate: ["tombol", 0.7], knead: ["uleni", 0.51], oven: ["oven", 1.9], pack: [Math.random() < 0.3 ? "lakban" : "bungkus", 0.55], eat: [Math.random() < 0.25 ? "sendok" : "kunyah", 0.6], sleep: ["dengkur", 2.6] }[a] || (a === "stock" || a === "lift" ? [/^tray/.test(w.carry || "") || /oyang/.test(l) ? "loyang" : /rak|premix/i.test(l) ? "kayu" : "dus", 1.3] : null);
  };

  const next = new Map(), prev = {}; let seen = new Set(), beep = 0;
  const id = setInterval(() => {
    const s = getState(), d = day(), now = ctx.currentTime, live = d.open && !document.hidden;
    const fire1 = (n, x, z) => play[n](out(x, z));
    const M = s.mixer, O = s.oven, ws = live ? s.workers.filter((w) => !w.away) : [], any = (f) => ws.find(f);
    loop("mixer", live && M.running, 15, 5, motor(74), 0.3);
    loop("oven", live && O.state === "baking", 12.5, 12, fire, 0.34);
    loop("proof", live && s.proof.state === "proofing", 17.5, 9, warm, 0.09);
    loop("dmix", live && s.donutPhase === "mix", 9, 30, motor(98), 0.22);
    loop("fry", live && s.donutPhase === "fry", 18, 30, fry, 0.17);
    loop("sink", !!any((w) => w.anim === "fillWater"), 17, 1.5, tap, 0.17);
    loop("basin", !!any((w) => w.anim === "wash"), 25.5, 4, tap, 0.13);
    loop("wudhu", !!any((w) => w.anim === "wudhu"), 23.5, 13.5, tap, 0.13);
    loop("truck", live && (s.truck.phase === "in" || s.truck.phase === "out"), 3, 20, engine, 0.28);
    if (!live) { prev.skip = true; return; }
    if (s.truck.phase === "in" && now > beep) { beep = now + 0.75; fire1("mundur", 3, 20); }

    const keys = new Set(ws.map((w) => w.id));
    for (const w of [...ws, ...s.customers]) {
      const a = act(w), n = next.get(w.id) || { k: "", t: 0 }, k = a ? a[0] : "";
      if (a && (now > n.t || (k !== n.k && !(k === "step" && n.k === "")))) { fire1(k, toX(w.px), toZ(w.py)); next.set(w.id, { k, t: now + a[1] * rnd(0.93, 1.07) }); } else if (!a) next.delete(w.id);
      if (w.anim === "toilet" && w.cur && w.t > w.cur.dur - 1.6 && prev["t" + w.id] !== w.cur) { prev["t" + w.id] = w.cur; fire1("siram", 27.5, 1.5); }
      if (!keys.has(w.id)) { keys.add(w.id); if (!seen.has(w.id) && !prev.skip && prev.ok) fire1("lonceng", 29, 19); }
    }
    for (const k of next.keys()) if (!keys.has(k)) next.delete(k);
    seen = keys;
    if (prev.ok && !prev.skip) {
      if (O.state === "done" && prev.oven !== "done") fire1("ding", 12.5, 12);
      if (M.state === "dough" && prev.mix !== "dough") fire1("jadi", 15, 5);
      if (s.proof.state === "ready" && prev.proof !== "ready") fire1("jadi", 17.5, 9);
      if (s.truck.phase === "wait" && prev.truck !== "wait") fire1("dus", 3, 17);
      if (s.money > prev.money) fire1("kasir", 27.5, 18.5);
      if ((prev.oven === "baking" && O.state === "empty") || (prev.proof === "proofing" && s.proof.state === "empty")) fire1("gagal", 12.5, 12);
      if (prev.clock < 720 && d.clock >= 720) fire1("istirahat", 13, 8);
    }
    Object.assign(prev, { ok: true, skip: false, oven: O.state, mix: M.state, proof: s.proof.state, truck: s.truck.phase, money: s.money, clock: d.clock });
  }, 60);
  return () => { clearInterval(id); for (const l of Object.values(loops)) l.src.forEach((n) => n.stop()); master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => comp.disconnect(), 400); };
}
