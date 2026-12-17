import * as THREE from "./lib/three.module.min.js";

const C = window.ICERIK;
const Y = (k, d = {}) => String((C.yazilar || {})[k] ?? "").replace(/\{(\w+)\}/g, (_, a) => d[a] ?? "");
const $ = (id) => document.getElementById(id);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const sec = (d) => d[(Math.random() * d.length) | 0];
const titre = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };

// ───────────── zaman ─────────────
// Test için: ?tarih=2027-01-03 (o günün 21.00'i sayılır) ya da ?tarih=2027-01-01
const tp = new URLSearchParams(location.search).get("tarih");
const fark = tp ? new Date(tp + (tp.length <= 10 ? "T21:00:00+03:00" : "")).getTime() - Date.now() : 0;
const simdi = () => Date.now() + fark;
const acilis = new Date(C.acilis).getTime();

// ───────────── sahne ─────────────
const canvas = $("sahne");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
// Kalite: piksel sayısını sınırla (4K ekranlarda ve telefonlarda gereksiz yük olmasın)
const MAX_PIKSEL = 2.2e6;
let pikselDegisti = () => {};
let kalite = Math.min(devicePixelRatio || 1, 1.75);
function pikselAyarla() {
  const pr = Math.min(kalite, Math.sqrt(MAX_PIKSEL / (innerWidth * innerHeight)));
  renderer.setPixelRatio(Math.max(0.6, pr));
  renderer.setSize(innerWidth, innerHeight, false);
  pikselDegisti();
}
pikselAyarla();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070914);
scene.fog = new THREE.FogExp2(0x070914, 0.0085);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 700);
scene.add(camera);
scene.add(new THREE.AmbientLight(0xffffff, 0.9));
const isik = new THREE.DirectionalLight(0xffe6ee, 2.4);
isik.position.set(2, 3, 4);
camera.add(isik);

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const rig = { pos: new THREE.Vector3(0, 0, 10), look: new THREE.Vector3(0, 0, 0), fov: 60 };
const egim = { x: 0, y: 0, hx: 0, hy: 0 };

// ───────────── küçük animasyon motoru ─────────────
const tweens = [];
const yumusak = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const cikis = (k) => 1 - Math.pow(1 - k, 3);
function tween(sure, fn, ease = yumusak, etiket) {
  if (etiket) for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].etiket === etiket) { tweens[i].res(); tweens.splice(i, 1); }
  return new Promise((res) => tweens.push({ t0: performance.now(), sure: sure * 1000, fn, ease, res, etiket }));
}
function kameraGit(pos, look, sure, ease) {
  const p0 = rig.pos.clone(), l0 = rig.look.clone();
  return tween(sure, (k) => { rig.pos.lerpVectors(p0, pos, k); rig.look.lerpVectors(l0, look, k); }, ease, "kamera");
}

// ───────────── doku yardımcıları ─────────────
function tuval(w, h, ciz) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  ciz(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
function kagitDoku(x, w, h, renk, koyu) {
  x.fillStyle = renk; x.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 220; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(80,50,20,.045)";
    x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
  }
  if (koyu) { const g = x.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, koyu); x.fillStyle = g; x.fillRect(0, 0, w, h); }
}
const yumusakNokta = tuval(128, 128, (x, w) => {
  const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, w, w);
});

// ───────────── yıldızlar (kalbe dönüşebilen) ─────────────
const N = 4200;
const yPos = new Float32Array(N * 3), yKalp = new Float32Array(N * 3), yRnd = new Float32Array(N * 2), yRenk = new Float32Array(N * 3);
const paleti = [[1, 0.97, 0.9], [1, 0.97, 0.9], [1, 0.97, 0.9], [1, 0.78, 0.84], [1, 0.86, 0.62], [0.78, 0.84, 1]];
for (let i = 0; i < N; i++) {
  let x, y, z;
  do { x = rnd(-140, 140); y = rnd(-90, 90); z = rnd(-330, 60); } while (Math.hypot(x, y) < 5);
  yPos.set([x, y, z], i * 3); yKalp.set([x, y, z], i * 3);
  yRnd.set([Math.random(), Math.random()], i * 2);
  yRenk.set(sec(paleti), i * 3);
}
const yGeo = new THREE.BufferGeometry();
yGeo.setAttribute("position", new THREE.BufferAttribute(yPos, 3));
yGeo.setAttribute("aKalp", new THREE.BufferAttribute(yKalp, 3));
yGeo.setAttribute("aRnd", new THREE.BufferAttribute(yRnd, 2));
yGeo.setAttribute("color", new THREE.BufferAttribute(yRenk, 3));
const yMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
  uniforms: { uZaman: { value: 0 }, uMorf: { value: 0 }, uPix: { value: renderer.getPixelRatio() } },
  vertexShader: `
    attribute vec3 aKalp; attribute vec2 aRnd; uniform float uZaman,uMorf,uPix;
    varying float vP; varying vec3 vR;
    void main(){
      float m = smoothstep(0.,1.,clamp(uMorf*1.6 - aRnd.x*0.6,0.,1.));
      vec3 p = mix(position, aKalp, m);
      p.y += sin(uZaman*.25 + aRnd.x*30.)*.25*(1.-m);
      vec4 mv = modelViewMatrix*vec4(p,1.);
      gl_Position = projectionMatrix*mv;
      vP = .45 + .55*abs(sin(uZaman*(.6+aRnd.y*1.8) + aRnd.x*60.));
      vR = mix(color, vec3(1.,.5,.62), m*.75);
      float s = (.5 + aRnd.y*aRnd.y*2.4) * (1. + m*.5);
      gl_PointSize = clamp(s*uPix*90./-mv.z, 1., 14.*uPix);
    }`,
  fragmentShader: `
    varying float vP; varying vec3 vR;
    void main(){
      float d = length(gl_PointCoord-.5);
      float a = smoothstep(.5,.0,d); a = a*a*1.4;
      gl_FragColor = vec4(vR, a*vP);
    }`,
});
pikselDegisti = () => (yMat.uniforms.uPix.value = renderer.getPixelRatio());
const yildizlar = new THREE.Points(yGeo, yMat);
yildizlar.frustumCulled = false;
scene.add(yildizlar);

// bulutsular
const bulutlar = [];
[[0x6d3fa8, -40, 20, -60, 120], [0xc9516a, 60, -30, -140, 140], [0x2f4fa8, -70, -20, -220, 160], [0xb04a8c, 40, 35, -290, 150]].forEach(([c, x, y, z, s]) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: c, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sp.position.set(x, y, z); sp.scale.set(s, s * 0.7, 1); scene.add(sp); bulutlar.push(sp);
});

// kayan yıldızlar
const kayanlar = [];
function kayanYildiz() {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-7, 2.5, 0)]);
  const m = new THREE.LineBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, fog: false });
  const l = new THREE.Line(geo, m);
  const ileri = new THREE.Vector3(); camera.getWorldDirection(ileri);
  l.position.copy(camera.position).addScaledVector(ileri, 70).add(new THREE.Vector3(rnd(-25, 30), rnd(8, 30), 0));
  scene.add(l);
  kayanlar.push({ l, v: new THREE.Vector3(rnd(-55, -35), rnd(-22, -12), 0), t: 0 });
  setTimeout(kayanYildiz, rnd(4000, 11000));
}
setTimeout(kayanYildiz, 2500);

// ───────────── 3D kalpler ─────────────
const kalpSekil = new THREE.Shape();
kalpSekil.moveTo(0, -0.9);
kalpSekil.bezierCurveTo(-0.15, -0.72, -1, -0.25, -1, 0.25);
kalpSekil.bezierCurveTo(-1, 0.68, -0.55, 0.95, -0.25, 0.95);
kalpSekil.bezierCurveTo(-0.08, 0.95, 0, 0.8, 0, 0.62);
kalpSekil.bezierCurveTo(0, 0.8, 0.08, 0.95, 0.25, 0.95);
kalpSekil.bezierCurveTo(0.55, 0.95, 1, 0.68, 1, 0.25);
kalpSekil.bezierCurveTo(1, -0.25, 0.15, -0.72, 0, -0.9);
const kalpGeo = new THREE.ExtrudeGeometry(kalpSekil, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 4, curveSegments: 14 });
kalpGeo.center();
const KALP_RENK = [0xff6f8a, 0xe8a0ad, 0xf0d29a, 0xd8314f, 0xffc1cc, 0xffffff];
const havuz = [];
for (let i = 0; i < 200; i++) {
  const c = new THREE.Color(sec(KALP_RENK));
  const m = new THREE.Mesh(kalpGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c.clone().multiplyScalar(0.35), roughness: 0.3, metalness: 0.15, transparent: true }));
  m.visible = false; m.userData = { omur: 0 }; scene.add(m); havuz.push(m);
}
function kalpAt(merkez, adet, tur = "patla") {
  for (let i = 0; i < adet; i++) {
    const m = havuz.find((h) => !h.visible); if (!m) return;
    const u = m.userData;
    m.visible = true; m.position.copy(merkez);
    u.t = 0; u.omur = tur === "yagmur" ? rnd(5, 8) : rnd(1.2, 2.1);
    u.s = tur === "yagmur" ? rnd(0.18, 0.4) : rnd(0.07, 0.16);
    if (tur === "yagmur") u.v = new THREE.Vector3(rnd(-0.3, 0.3), rnd(-1.6, -0.8), rnd(-0.2, 0.2));
    else { const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).normalize(); u.v = d.multiplyScalar(rnd(1.8, 4.2)); }
    u.g = tur === "yagmur" ? 0 : -2.2; u.w = new THREE.Vector3(rnd(-3, 3), rnd(-4, 4), rnd(-2, 2));
    m.rotation.set(rnd(-0.5, 0.5), rnd(-0.8, 0.8), rnd(-0.4, 0.4));
    m.scale.setScalar(0.01);
  }
}
window.kalpEkran = (x, y, n) => {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  kalpAt(ray.ray.at(4.5, new THREE.Vector3()), n);
};
function kalpleriGuncelle(dt) {
  for (const m of havuz) {
    if (!m.visible) continue;
    const u = m.userData; u.t += dt;
    if (u.t >= u.omur) { m.visible = false; continue; }
    u.v.y += u.g * dt; u.v.multiplyScalar(1 - 0.9 * dt);
    m.position.addScaledVector(u.v, dt);
    m.rotation.x += u.w.x * dt * 0.3; m.rotation.y += u.w.y * dt; m.rotation.z += u.w.z * dt * 0.3;
    const k = u.t / u.omur;
    m.scale.setScalar(u.s * Math.min(1, u.t * 8) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1));
    m.material.opacity = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
  }
}

// ───────────── zarf ─────────────
const W = 4, H = 2.6;
const zarf = new THREE.Group();
const zarfMat = [];
const zm = (o) => { const m = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, ...o }); zarfMat.push(m); return m; };
let kapak, muhur, mektupKart, parilti;
function zarfKur() {
  const ic = tuval(512, 340, (x, w, h) => kagitDoku(x, w, h, "#a97f5c", "rgba(40,20,10,.55)"));
  const arka = new THREE.Mesh(new THREE.PlaneGeometry(W, H), zm({ map: ic }));
  zarf.add(arka);

  const kTex = tuval(1024, 680, (x, w, h) => {
    kagitDoku(x, w, h, "#fbf3e2");
    x.strokeStyle = "rgba(201,154,91,.55)"; x.lineWidth = 3; x.strokeRect(28, 28, w - 56, h - 56);
    x.fillStyle = "#3a2b2f"; x.textAlign = "center"; x.font = "150px 'Great Vibes'"; x.fillText(C.hitap, w / 2, 210);
    x.fillStyle = "#c9516a"; x.font = "54px serif"; x.fillText("♥", w / 2, 300);
  });
  mektupKart = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, H * 0.9), zm({ map: kTex }));
  mektupKart.position.set(0, -0.04, 0.01);
  zarf.add(mektupKart);

  const onTex = tuval(1024, 666, (x, w, h) => {
    kagitDoku(x, w, h, "#ead2b3");
    x.strokeStyle = "rgba(120,80,40,.18)"; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, h * 0.58); x.lineTo(w, h); x.stroke();
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(0,0,0,.12)"); g.addColorStop(0.3, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  onTex.repeat.set(1 / W, 1 / H); onTex.offset.set(0.5, 0.5);
  const on = new THREE.Shape([new THREE.Vector2(-W / 2, -H / 2), new THREE.Vector2(W / 2, -H / 2), new THREE.Vector2(W / 2, H / 2), new THREE.Vector2(0, -H * 0.06), new THREE.Vector2(-W / 2, H / 2)]);
  const onM = new THREE.Mesh(new THREE.ShapeGeometry(on), zm({ map: onTex }));
  onM.position.z = 0.02; zarf.add(onM);

  const kh = H * 0.62;
  const kTex2 = tuval(1024, 420, (x, w, h) => {
    kagitDoku(x, w, h, "#dfc2a0");
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(60,30,10,.22)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  kTex2.repeat.set(1 / W, 1 / kh); kTex2.offset.set(0.5, 1);
  const ks = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, -kh)]);
  kapak = new THREE.Group(); kapak.position.set(0, H / 2, 0.03);
  const kM = new THREE.Mesh(new THREE.ShapeGeometry(ks), zm({ map: kTex2 }));
  kapak.add(kM);
  const mTex = tuval(256, 256, (x, w) => {
    x.fillStyle = "#8e1f30";
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; x.beginPath(); x.arc(w / 2 + Math.cos(a) * 8, w / 2 + Math.sin(a) * 8, 108, 0, 6.28); x.fill(); }
    const g = x.createRadialGradient(w * 0.38, w * 0.35, 5, w / 2, w / 2, 120); g.addColorStop(0, "#e2566a"); g.addColorStop(1, "#8e1f30");
    x.fillStyle = g; x.beginPath(); x.arc(w / 2, w / 2, 100, 0, 6.28); x.fill();
    x.fillStyle = "rgba(255,210,215,.85)"; x.font = "110px serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("♥", w / 2, w / 2 + 6);
  });
  muhur = new THREE.Mesh(new THREE.CircleGeometry(0.36, 48), zm({ map: mTex }));
  muhur.position.set(0, -kh + 0.12, 0.012);
  kapak.add(muhur);
  zarf.add(kapak);

  parilti = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: 0xffb3c2, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  parilti.scale.set(11, 8, 1); parilti.position.z = -0.6; parilti.raycast = () => {}; zarf.add(parilti);
  scene.add(zarf);
}
let zarfSallan = 0;

// ───────────── polaroidler ─────────────
function resimYukle(src) {
  return new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
}
async function polaroidDoku(f) {
  const img = await resimYukle(f.foto);
  return tuval(640, 780, (x, w, h) => {
    kagitDoku(x, w, h, "#fbf6ec");
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(150,120,80,.12)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const p = 36, s = w - p * 2;
    x.fillStyle = "#2a2530"; x.fillRect(p, p, s, s);
    if (img) {
      const o = Math.max(s / img.width, s / img.height), iw = img.width * o, ih = img.height * o;
      x.save(); x.beginPath(); x.rect(p, p, s, s); x.clip();
      x.filter = "sepia(.12) saturate(1.08) contrast(1.04)";
      x.drawImage(img, p + (s - iw) / 2, p + (s - ih) / 2, iw, ih); x.filter = "none";
      const v = x.createRadialGradient(w / 2, p + s / 2, s * 0.35, w / 2, p + s / 2, s * 0.75); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(30,10,0,.16)"); x.fillStyle = v; x.fillRect(p, p, s, s);
      x.restore();
    }
    x.strokeStyle = "rgba(0,0,0,.18)"; x.lineWidth = 2; x.strokeRect(p, p, s, s);
    x.fillStyle = "#2e2a36"; x.textAlign = "center";
    x.font = "60px Caveat"; x.fillText(f.not || f.yazi || "", w / 2, p + s + 76, w - 60);
    if (f.not && f.tarih) { x.globalAlpha = 0.55; x.font = "italic 24px 'Playfair Display'"; x.fillText(f.tarih, w / 2, p + s + 118); x.globalAlpha = 1; }
    // bant
    x.save(); x.translate(w / 2, 14); x.rotate(rnd(-0.08, 0.08));
    x.fillStyle = "rgba(232,160,173,.72)"; x.fillRect(-80, -22, 160, 44);
    x.fillStyle = "rgba(255,255,255,.25)"; for (let i = -80; i < 80; i += 16) x.fillRect(i, -22, 7, 44);
    x.restore();
  });
}
const PW = 2.2, PH = 2.68;
const kenarMat = new THREE.MeshBasicMaterial({ color: 0xf3ece0 });
const arkaTex = tuval(320, 390, (x, w, h) => { kagitDoku(x, w, h, "#f4ecde"); x.fillStyle = "rgba(60,50,60,.45)"; x.font = "48px Caveat"; x.textAlign = "center"; x.fillText("♥", w / 2, h * 0.55); });
const arkaMat = new THREE.MeshBasicMaterial({ map: arkaTex });
async function polaroidYap(f) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, 0.03), [kenarMat, kenarMat, kenarMat, kenarMat, new THREE.MeshBasicMaterial({ map: await polaroidDoku(f) }), arkaMat]);
  return m;
}

// ───────────── kamera mesafeleri ─────────────
const tanYari = () => Math.tan(THREE.MathUtils.degToRad(rig.fov / 2));
const sigdir = (gen, yuk) => Math.max(gen / 2 / (tanYari() * camera.aspect), yuk / 2 / tanYari());

// ───────────── dokunma / jiroskop ─────────────
let asama = "yukle";
let dokunmaDinleyici = null;
let bas = null;
addEventListener("pointerdown", (e) => { bas = { x: e.clientX, y: e.clientY, t: performance.now() }; });
addEventListener("pointerup", (e) => {
  if (!bas) return;
  const dx = e.clientX - bas.x, dy = e.clientY - bas.y; bas = null;
  if (e.target.closest && e.target.closest("button, .mektup, .panel, #calar, #yukleniyor")) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const kaydir = Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
  kalpAt(ray.ray.at(4.5, new THREE.Vector3()), kaydir ? 6 : 14);
  titre(12);
  dokunmaDinleyici && dokunmaDinleyici({ ray, kaydir });
});
addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  egim.hx = (e.clientX / innerWidth) * 2 - 1; egim.hy = (e.clientY / innerHeight) * 2 - 1;
});
let betaTaban = null;
function jiroskop(e) {
  if (e.beta == null) return;
  if (betaTaban === null) betaTaban = e.beta;
  betaTaban += (e.beta - betaTaban) * 0.004;
  egim.hx = THREE.MathUtils.clamp(e.gamma / 28, -1, 1);
  egim.hy = THREE.MathUtils.clamp((e.beta - betaTaban) / 22, -1, 1);
}
let jiroAcik = false;
function jiroBaslat() {
  if (jiroAcik) return; jiroAcik = true;
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function") D.requestPermission().then((s) => s === "granted" && addEventListener("deviceorientation", jiroskop)).catch(() => {});
  else addEventListener("deviceorientation", jiroskop);
}
if (!(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function")) jiroBaslat();

// ───────────── katmanlar ─────────────
function katman(id, acik) { $(id).classList.toggle("gizli", !acik); }

// ───────────── kalp sayacı / gizli notlar ─────────────
const ANAHTAR = (tp ? "onizleme-" : "") + "3ocak-kalp";
let toplam = +(localStorage.getItem(ANAHTAR) || 0);
const notlar = (C.gizliNotlar || []).slice();
let notZaman;
window.notGoster = (y) => notGoster(y);
function notGoster(yazi) {
  const n = $("not"); n.textContent = yazi; n.classList.add("gor");
  clearTimeout(notZaman); notZaman = setTimeout(() => n.classList.remove("gor"), 3800);
}
function kalpSay() {
  toplam++; localStorage.setItem(ANAHTAR, toplam); $("kalpSayi").textContent = toplam;
  const s = $("kalpSayac"); s.classList.remove("gizli"); s.classList.add("pit"); setTimeout(() => s.classList.remove("pit"), 200);
  const n = notlar.find((n) => n.sayi === toplam); if (n) notGoster(n.yazi);
}
$("kalpSayi").textContent = toplam;

// ───────────── müzik (çalma listesi, şarkılar arası yumuşak geçiş) ─────────────
const calar = $("calar"), mBtn = $("muzikBtn");
const liste = (C.sarkilar || []).filter((s) => s.dosya);
const GECIS = (C.gecisSuresi ?? 5) * 1000;       // ms
const caliciler = [$("muzik"), new Audio()];
caliciler.forEach((a) => { a.preload = "auto"; a.volume = 0; });
let aktifC = 0, sIdx = 0, hataSayisi = 0, muzikBasladi = false, istenen = false, gecisteMi = false, anaSes = 1;
const simdiki = () => caliciler[aktifC];
// iPhone'da audio.volume değiştirilemiyor; bu yüzden ses Web Audio kazancıyla kısılıp açılıyor.
let sesBaglam = null; const kazanc = [null, null];
function sesKur() {
  if (!sesBaglam) {
    try {
      sesBaglam = new (window.AudioContext || window.webkitAudioContext)();
      caliciler.forEach((a, i) => { const g = sesBaglam.createGain(); g.gain.value = a.volume; sesBaglam.createMediaElementSource(a).connect(g).connect(sesBaglam.destination); kazanc[i] = g; a.volume = 1; });
    } catch (e) { sesBaglam = null; }
  }
  if (sesBaglam && sesBaglam.state !== "running") sesBaglam.resume().catch(() => {});
}
const sesAl = (a) => (sesBaglam ? kazanc[caliciler.indexOf(a)].gain.value : a.volume);
const sesVer = (a, v) => { if (sesBaglam) kazanc[caliciler.indexOf(a)].gain.value = v; else a.volume = v; };
function adYaz() { const s = liste[sIdx]; $("sarkiAd").textContent = s.sanatci ? `${s.ad} · ${s.sanatci}` : s.ad; }
function sesTween(a, hedef, ms) {
  const bas = sesAl(a), t0 = performance.now();
  clearInterval(a._ti);
  return new Promise((r) => {
    a._ti = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      sesVer(a, Math.max(0, Math.min(1, bas + (hedef - bas) * k)));
      if (k >= 1) { clearInterval(a._ti); r(); }
    }, 50);
  });
}
// i. şarkıya geç: eski çalan sesi kısarken yenisi açılır
function gec(i, ms = GECIS) {
  if (!liste.length) return;
  sesKur();
  sIdx = ((i % liste.length) + liste.length) % liste.length; adYaz();
  const eski = simdiki(); aktifC = 1 - aktifC; const yeni = simdiki();
  gecisteMi = true;
  yeni.src = liste[sIdx].dosya; yeni.currentTime = 0; sesVer(yeni, 0);
  yeni.play().then(() => { hataSayisi = 0; calarDurum(true); }).catch(() => {});
  sesTween(yeni, anaSes, ms).then(() => (gecisteMi = false));
  if (!eski.paused) sesTween(eski, 0, ms).then(() => eski.pause());
}
function calarDurum(acik) { mBtn.classList.toggle("kapali", !acik); if (acik) calar.classList.remove("gizli"); }
caliciler.forEach((a) => {
  // şarkının bitmesine GECIS kadar kala bir sonrakine yumuşakça geç
  a.addEventListener("timeupdate", () => {
    if (a !== simdiki() || gecisteMi || !istenen || !a.duration) return;
    if (a.duration - a.currentTime <= GECIS / 1000) gec(sIdx + 1);
  });
  a.addEventListener("ended", () => { if (a === simdiki() && istenen && !gecisteMi) gec(sIdx + 1, 800); });
  a.addEventListener("error", () => { if (a === simdiki() && istenen && ++hataSayisi < liste.length) gec(sIdx + 1, 300); });
});
if (liste.length) { adYaz(); simdiki().src = liste[0].dosya; }

function cal() { sesKur(); istenen = true; const a = simdiki(); a.play().then(() => calarDurum(true)).catch(() => {}); sesTween(a, anaSes, 600); }
function durdur() { istenen = false; const a = simdiki(); sesTween(a, 0, 400).then(() => { a.pause(); calarDurum(false); }); }
const caliyorMu = () => !simdiki().paused && istenen;
// ── ses seviyesi / sessiz ──
const SES_ANAHTAR = "3ocak-ses";
let sesKayit = JSON.parse(localStorage.getItem(SES_ANAHTAR) || '{"s":80,"m":false}');
const sesUygula = () => {
  anaSes = sesKayit.m ? 0 : Math.pow(sesKayit.s / 100, 1.6);
  localStorage.setItem(SES_ANAHTAR, JSON.stringify(sesKayit));
  if (!gecisteMi && istenen) { clearInterval(simdiki()._ti); sesVer(simdiki(), anaSes); }
  calar.classList.toggle("sessiz", sesKayit.m || sesKayit.s === 0);
  $("sessiz").textContent = sesKayit.m ? "sesi aç" : "sessiz";
  $("sesKaydirici").value = sesKayit.s;
};
sesUygula();
$("sesBtn").onclick = (e) => { e.stopPropagation(); $("sesKutu").classList.toggle("gizli"); };
$("sesKaydirici").oninput = (e) => { sesKur(); sesKayit.s = +e.target.value; sesKayit.m = false; sesUygula(); };
$("sessiz").onclick = () => { sesKur(); sesKayit.m = !sesKayit.m; sesUygula(); };
$("onceki").onclick = () => { istenen = true; gec(simdiki().currentTime > 8 ? sIdx : sIdx - 1, 1200); };
addEventListener("pointerdown", (e) => { if (!e.target.closest || !e.target.closest("#calar")) $("sesKutu").classList.add("gizli"); });
mBtn.onclick = () => (caliyorMu() ? durdur() : cal());
$("sonraki").onclick = () => { istenen = true; gec(sIdx + 1, 1500); };
$("sarkiAd").onclick = () => {
  if (!window.OYUN || !OYUN.panelAc) return;
  const p = OYUN.panelAc(Y("sarkiListesiBaslik"));
  const ul = document.createElement("div"); ul.className = "sarki-listesi";
  liste.forEach((s, i) => {
    const b = document.createElement("button"); b.className = "sarki-satir" + (i === sIdx ? " simdi" : "");
    b.innerHTML = `<span class="no">${i === sIdx ? "♪" : i + 1}</span><span><b></b><small></small><em></em></span>`;
    b.querySelector("b").textContent = s.ad; b.querySelector("small").textContent = s.sanatci || ""; b.querySelector("em").textContent = s.not || "";
    b.onclick = () => { istenen = true; gec(i, 1500); ul.querySelectorAll(".sarki-satir").forEach((x, j) => { x.classList.toggle("simdi", j === i); x.querySelector(".no").textContent = j === i ? "♪" : j + 1; }); };
    ul.append(b);
  });
  p.append(ul);
};
function muzikBaslat(sira) {
  if (!liste.length) return;
  sesKur(); istenen = true; muzikBasladi = true;
  if (sira != null && sira - 1 !== sIdx) return gec(sira - 1, 4000);
  if (caliyorMu() && sesAl(simdiki()) > 0) return;
  const a = simdiki(); sesVer(a, 0);
  a.play().then(() => calarDurum(true)).catch(() => {});
  sesTween(a, anaSes, 4000);
}

// ───────────── 1) geri sayım ─────────────
const ipucuKartlari = [];
async function geriSayim() {
  asama = "bekle";
  $("bekleBaslik").textContent = C.bekleme.baslik;
  $("bekleAlt").textContent = C.bekleme.alt;
  $("dokunYazi").textContent = C.bekleme.dokun || "";
  if (toplam) $("kalpSayac").classList.remove("gizli");
  zarfYerles();
  for (const [i, ip] of C.ipuclari.filter((i) => new Date(i.tarih).getTime() <= simdi()).entries()) {
    const m = await polaroidYap(ip);
    m.userData = { i, odak: false };
    scene.add(m); ipucuKartlari.push(m);
  }
  ipucuYerles();
  window.OYUN && OYUN.gunleriCiz(simdi, $("gunler"));
  katman("bekle", true);
  dokunmaDinleyici = ({ ray }) => {
    if (C.bekleyisteMuzik && !muzikBasladi) muzikBaslat();
    kalpSay();
    const vur = ray.intersectObjects([...ipucuKartlari, zarf], true)[0];
    if (!vur) return;
    const kart = ipucuKartlari.find((k) => k === vur.object);
    if (kart) { kart.userData.odak = !kart.userData.odak; ipucuKartlari.forEach((k) => k !== kart && (k.userData.odak = false)); return; }
    zarfSallan = 1; titre([20, 40, 20]); notGoster(Y("zarfaErkenDokunma"));
  };
  const iki = (n) => String(n).padStart(2, "0");
  const t = setInterval(() => {
    const k = acilis - simdi();
    if (k <= 0) { clearInterval(t); zarfAsamasi(); return; }
    $("gun").textContent = Math.floor(k / 864e5);
    $("saat").textContent = iki(Math.floor(k / 36e5) % 24);
    $("dk").textContent = iki(Math.floor(k / 6e4) % 60);
    $("sn").textContent = iki(Math.floor(k / 1e3) % 60);
  }, 250);
}
function zarfYerles() {
  const b = asama === "bekle";
  const d = Math.max(9, b ? sigdir(W * 1.7, H * 3.4) : sigdir(W * 1.35, H * 2.6));
  const ay = b ? 0.3 * d * tanYari() : 0;
  rig.pos.set(0, ay, d); rig.look.set(0, ay, 0);
}
function ipucuYerles() {
  const d = rig.pos.z, gor = 2 * d * tanYari(), gen = gor * camera.aspect;
  ipucuKartlari.forEach((m, i) => {
    const s = Math.min(0.62, (gen * 0.42) / PW);
    const n = ipucuKartlari.length;
    m.userData.ev = new THREE.Vector3(n === 1 ? 0 : (i - (n - 1) / 2) * gen * 0.46, rig.pos.y - gor * 0.29, 0.8);
    m.userData.evRot = (i % 2 ? 1 : -1) * 0.12;
    m.userData.s = s;
    m.position.copy(m.userData.ev); m.scale.setScalar(s);
  });
}

// ───────────── 2) zarf ─────────────
async function zarfAsamasi() {
  const once = asama;
  asama = "zarf";
  katman("bekle", false); $("kalpSayac").classList.add("gizli");
  ipucuKartlari.forEach((m) => tween(1.2, (k) => m.position.y = m.userData.ev.y - k * 8).then(() => scene.remove(m)));
  if (once === "bekle") { const p0 = rig.pos.clone(); zarfYerles(); const p1 = rig.pos.clone(); rig.pos.copy(p0); kameraGit(p1, new THREE.Vector3(0, 0, 0), 2); }
  else zarfYerles();
  $("zarfYazi").textContent = C.zarf;
  await bekle(800);
  katman("zarfKatman", true);
  dokunmaDinleyici = () => { dokunmaDinleyici = null; zarfAc(); };
}
async function zarfAc() {
  jiroBaslat(); muzikBaslat(C.acilisSarkisi || 1); titre([30, 60, 30]);
  katman("zarfKatman", false);
  asama = "aciliyor";
  await tween(0.5, (k) => (muhur.material.opacity = 1 - k));
  await tween(1.1, (k) => (kapak.rotation.x = -Math.PI * k));
  kapak.position.z = -0.01;
  kalpAt(new THREE.Vector3(0, H * 0.4, 0.5), 30);
  await tween(1.4, (k) => (mektupKart.position.y = -0.04 + k * H * 0.72), cikis);
  await bekle(1200);
  // zarfın içinden yıldızlara uç
  const p0 = rig.pos.clone(), l0 = rig.look.clone();
  const p1 = new THREE.Vector3(0, 0, -26), l1 = new THREE.Vector3(0, 0, -60);
  await tween(3.2, (k) => {
    rig.pos.lerpVectors(p0, p1, k); rig.look.lerpVectors(l0, l1, k);
    rig.fov = 60 + Math.sin(k * Math.PI) * 38;
    zarfMat.forEach((m) => (m.opacity = Math.max(0, 1 - k * 1.8)));
  });
  scene.remove(zarf);
  giris();
}

// ───────────── 3) giriş ─────────────
async function giris() {
  asama = "giris";
  const k = $("girisSatirlar");
  C.giris.forEach((s) => { const p = document.createElement("p"); p.textContent = s; k.append(p); });
  katman("girisKatman", true);
  const sure = C.giris.length * 3 + 2;
  kameraGit(new THREE.Vector3(0, 0, -34), new THREE.Vector3(0, 0, -70), sure, (x) => x);
  for (const p of k.children) { await bekle(700); p.classList.add("gor"); await bekle(2300); }
  await bekle(1800);
  katman("girisKatman", false);
  await bekle(600);
  anilar();
}

// ───────────── 4) anılar ─────────────
const anilarKart = [];
let yenidenYerles = null;
async function kartlariKur() {
  if (anilarKart.length) return;
  for (const [i, f] of C.fotograflar.entries()) {
    const m = await polaroidYap(f);
    const p = new THREE.Vector3(Math.sin(i * 1.7) * 2.8, Math.cos(i * 1.1) * 1.3, -52 - i * 17);
    m.position.copy(p);
    m.userData = { ev: p.clone(), rotY: -Math.sin(i * 1.7) * 0.35, rotZ: rnd(-0.1, 0.1), faz: Math.random() * 6 };
    m.rotation.set(0, m.userData.rotY, m.userData.rotZ);
    scene.add(m); anilarKart.push(m);
  }
}
async function anilar() {
  asama = "anilar";
  await kartlariKur();
  katman("fotoKatman", true);
  let sira = -1, mesgul = false;
  const git = async (yeni) => {
    if (mesgul || yeni < 0) return;
    if (yeni >= anilarKart.length) { dokunmaDinleyici = null; katman("fotoKatman", false); mektup(); return; }
    mesgul = true;
    const eski = anilarKart[sira];
    if (eski) { eski.userData.odak = false; const r0 = eski.rotation.y, r1 = eski.rotation.z; tween(1.5, (k) => { eski.rotation.y = r0 + (eski.userData.rotY - r0) * k; eski.rotation.z = r1 + (eski.userData.rotZ - r1) * k; }); }
    sira = yeni;
    const m = anilarKart[sira], p = m.userData.ev;
    $("fotoSira").textContent = `${String(sira + 1).padStart(2, "0")} / ${String(anilarKart.length).padStart(2, "0")}`;
    const d = sigdir(PW * 1.25, PH * 1.32);
    const r0 = m.rotation.y, z0 = m.rotation.z;
    tween(2.2, (k) => { m.rotation.y = r0 * (1 - k); m.rotation.z = z0 * (1 - k); });
    await kameraGit(new THREE.Vector3(p.x * 0.85, p.y * 0.85 - 0.12, p.z + d), new THREE.Vector3(p.x, p.y - 0.12, p.z), sira === 0 ? 3 : 2.3);
    m.userData.odak = true;
    if (sira > 0) $("fotoIpucu").style.opacity = 0;
    mesgul = false;
  };
  dokunmaDinleyici = ({ kaydir }) => git(kaydir > 0 ? sira - 1 : sira + 1);
  yenidenYerles = () => {
    const m = anilarKart[sira]; if (!m || mesgul) return;
    const p = m.userData.ev, d = sigdir(PW * 1.25, PH * 1.32);
    kameraGit(new THREE.Vector3(p.x * 0.85, p.y * 0.85 - 0.12, p.z + d), new THREE.Vector3(p.x, p.y - 0.12, p.z), 0.6);
  };
  git(0);
}

// ───────────── 5) mektup ─────────────
async function mektup() {
  asama = "mektup";
  const son = anilarKart[anilarKart.length - 1].userData.ev;
  kameraGit(new THREE.Vector3(0, 6, son.z - 4), new THREE.Vector3(0, 0, son.z - 60), 4);
  await bekle(1600);
  const m = $("mektupMetin");
  C.mektup.forEach((s) => { const p = document.createElement("p"); p.textContent = s; m.append(p); });
  const imza = document.createElement("p"); imza.className = "imza"; imza.textContent = C.imza; m.append(imza);
  katman("mektupKatman", true);
  await bekle(1200);
  for (const p of m.children) { p.classList.add("gor"); p.scrollIntoView({ behavior: "smooth", block: "nearest" }); await bekle(1900); }
  const b = $("devam"); b.classList.add("gor");
  b.onclick = () => { b.onclick = null; final(); };
}

// ───────────── 6) final: yıldızlar kalp olur ─────────────
async function final() {
  asama = "final";
  katman("mektupKatman", false);
  const son = anilarKart[anilarKart.length - 1].userData.ev;
  const kamP = new THREE.Vector3(0, 0, son.z - 30), merkez = new THREE.Vector3(0, 0, son.z - 100);
  const uzak = kamP.z - merkez.z;
  const gor = 2 * uzak * tanYari();
  const S = Math.min(gor * camera.aspect * 0.42, gor * 0.36);
  const a = yGeo.attributes.aKalp;
  for (let i = 0; i < N; i++) {
    if (yRnd[i * 2] > 0.7) continue;
    let x, y;
    if (Math.random() < 0.55) {
      const t = Math.random() * Math.PI * 2;
      x = (16 * Math.pow(Math.sin(t), 3)) / 17; y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
      x += rnd(-0.03, 0.03); y += rnd(-0.03, 0.03);
    } else {
      do { x = rnd(-1.15, 1.15); y = rnd(-1.05, 1.25); } while (Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y > 0);
      x *= 0.92; y *= 0.92; y -= 0.15;
    }
    a.setXYZ(i, merkez.x + x * S, merkez.y + y * S + gor * 0.06, merkez.z + rnd(-2, 2));
  }
  a.needsUpdate = true;
  scene.remove(...anilarKart.filter((m) => m.position.z > kamP.z + 2));
  await kameraGit(kamP, merkez, 3.2);
  tween(6, (k) => (yMat.uniforms.uMorf.value = k), (k) => k * k * (3 - 2 * k));
  await bekle(3200);
  $("finalYazi").textContent = C.final;
  $("finalAlt").textContent = toplam > 0 ? String(C.finalKalp || "").replace("{sayi}", toplam) : "";
  katman("finalKatman", true);
  titre([40, 80, 40, 80, 120]);
  const yagmur = () => {
    if (asama !== "final") return;
    const ileri = new THREE.Vector3(); camera.getWorldDirection(ileri);
    const o = camera.position.clone().addScaledVector(ileri, 9);
    const gen = 2 * 9 * tanYari() * camera.aspect;
    kalpAt(o.add(new THREE.Vector3(rnd(-gen / 2, gen / 2), 2 * 9 * tanYari() * 0.6, rnd(-2, 2))), 1, "yagmur");
    setTimeout(yagmur, 260);
  };
  yagmur();
  $("tekrar").onclick = () => location.reload();
  if (window.OYUN && OYUN.kuponSayisi()) { const kb = $("kuponlar"); kb.classList.remove("gizli"); kb.onclick = OYUN.kuponlariGoster; }
  dokunmaDinleyici = () => {};
}

// ───────────── döngü ─────────────
let onceki = performance.now();
const gecici = new THREE.Vector3();
const sag = new THREE.Vector3(), yukari = new THREE.Vector3(), yon = new THREE.Vector3();
let olcum = { n: 0, top: 0, adim: 0 };
function uyarla(ms) {
  if (document.hidden || olcum.adim > 2) return;
  olcum.n++; olcum.top += ms;
  if (olcum.n < 90) return;
  const ort = olcum.top / olcum.n; olcum = { n: 0, top: 0, adim: olcum.adim };
  if (ort < 21) { olcum.adim = 3; return; }
  olcum.adim++;
  if (olcum.adim === 1) { kalite = Math.min(kalite, 1); pikselAyarla(); }
  else if (olcum.adim === 2) { kalite = 0.75; pikselAyarla(); bulutlar.forEach((b) => (b.visible = false)); }
}
function dongu(now) {
  const ms = now - onceki;
  const dt = Math.min(0.05, ms / 1000); onceki = now;
  uyarla(ms);
  const t = now / 1000;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], k = Math.max(0, Math.min(1, (now - tw.t0) / tw.sure));
    tw.fn(tw.ease(k));
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  egim.x += (egim.hx - egim.x) * Math.min(1, dt * 4);
  egim.y += (egim.hy - egim.y) * Math.min(1, dt * 4);

  // kamera + eğim
  yon.subVectors(rig.look, rig.pos).normalize();
  sag.crossVectors(yon, camera.up).normalize();
  yukari.crossVectors(sag, yon).normalize();
  const g = asama === "anilar" ? 0.55 : 1.1;
  camera.position.copy(rig.pos).addScaledVector(sag, egim.x * g).addScaledVector(yukari, -egim.y * g * 0.7);
  camera.lookAt(rig.look);
  if (camera.fov !== rig.fov) { camera.fov = rig.fov; camera.updateProjectionMatrix(); }

  yMat.uniforms.uZaman.value = t;
  yildizlar.rotation.z = Math.sin(t * 0.02) * 0.05;

  if (zarf.parent) {
    zarfSallan = Math.max(0, zarfSallan - dt * 1.6);
    zarf.position.y = Math.sin(t * 1.1) * 0.08;
    zarf.rotation.y = Math.sin(t * 0.6) * 0.1 + egim.x * 0.18;
    zarf.rotation.x = Math.sin(t * 0.8) * 0.04 + egim.y * 0.12;
    zarf.rotation.z = Math.sin(t * 40) * 0.06 * zarfSallan;
    parilti.material.opacity = 0.28 + Math.sin(t * 1.5) * 0.08;
  }
  for (const m of ipucuKartlari) {
    if (!m.parent || asama !== "bekle" || !m.userData.ev) continue;
    const u = m.userData;
    const hedef = u.odak ? gecici.set(0, rig.pos.y, rig.pos.z - sigdir(PW * 1.3, PH * 1.4)) : gecici.copy(u.ev).setY(u.ev.y + Math.sin(t + u.i * 2) * 0.06);
    m.position.lerp(hedef, Math.min(1, dt * 5));
    const s = u.odak ? 1 : u.s; m.scale.setScalar(m.scale.x + (s - m.scale.x) * Math.min(1, dt * 5));
    m.rotation.z += ((u.odak ? 0 : u.evRot) - m.rotation.z) * Math.min(1, dt * 5);
    m.rotation.y = Math.sin(t * 0.7 + u.i) * 0.12;
  }
  for (const m of anilarKart) {
    const u = m.userData;
    m.position.y = u.ev.y + Math.sin(t * 0.9 + u.faz) * (u.odak ? 0.03 : 0.12);
    if (!u.odak) m.rotation.x = Math.sin(t * 0.5 + u.faz) * 0.08;
    else m.rotation.x *= 0.95;
  }
  for (let i = kayanlar.length - 1; i >= 0; i--) {
    const s = kayanlar[i]; s.t += dt;
    s.l.position.addScaledVector(s.v, dt);
    s.l.material.opacity = Math.max(0, 1 - s.t / 1.1);
    if (s.t > 1.1) { scene.remove(s.l); s.l.geometry.dispose(); kayanlar.splice(i, 1); }
  }
  kalpleriGuncelle(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(dongu);
}

addEventListener("resize", () => {
  pikselAyarla();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (asama === "bekle") { zarfYerles(); ipucuYerles(); }
  else if (asama === "zarf") zarfYerles();
  else if (asama === "anilar" && yenidenYerles) yenidenYerles();
});

// ───────────── başla ─────────────
(async () => {
  document.querySelector(".ust-tarih").textContent = Y("ustTarih");
  $("fotoIpucu").textContent = Y("fotoIpucu");
  document.querySelector(".mektup-tarih").textContent = Y("mektupTarih");
  $("devam").textContent = Y("mektupDevam");
  $("tekrar").textContent = Y("bastanIzle");
  $("kuponlar").textContent = Y("finalKuponlar");
  try { await Promise.all(["60px Caveat", "150px 'Great Vibes'", "italic 24px 'Playfair Display'"].map((f) => document.fonts.load(f))); } catch (e) {}
  zarfKur();
  requestAnimationFrame(dongu);
  // Giriş kapısı: tarayıcılar sesi ancak bir dokunuştan sonra açtığı için ilk dokunuşla müzik başlar.
  const yk = $("yukleniyor");
  $("kapiYazi").textContent = Y("kapiYazi"); $("kapiAlt").textContent = Y("kapiAlt");
  yk.classList.add("hazir");
  await new Promise((r) => yk.addEventListener("pointerup", function f() { yk.removeEventListener("pointerup", f); r(); }));
  jiroBaslat(); titre(20);
  if (simdi() < acilis ? C.bekleyisteMuzik !== false : true) muzikBaslat();
  yk.classList.add("gizli"); setTimeout(() => yk.remove(), 1500);
  // Önizleme için: ?tarih=2027-01-03&adim=anilar | mektup | final
  const adim = new URLSearchParams(location.search).get("adim");
  if (simdi() < acilis) return geriSayim();
  if (!adim) return zarfAsamasi();
  scene.remove(zarf); rig.pos.set(0, 0, -30); rig.look.set(0, 0, -70);
  if (adim === "anilar") return anilar();
  await kartlariKur();
  if (adim === "mektup") return mektup();
  if (adim === "final") return final();
  zarfAsamasi();
})();
