import * as THREE from "./lib/three.module.min.js";

if (window.__kurtarildi) throw new Error("kurtarma akışı zaten çalışıyor");
window.__uyg = 1;       // kurtar.js: modül çalışmaya başladı (yüklenemezse sade yedek akış devreye girer)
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
// WebGL yoksa (eski cihaz, kapalı donanım hızlandırma…) sade sürüm: CSS gökyüzü, HTML fotoğraflar, mektup her zaman açılır.
let renderer, GL = true;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
catch (e) {
  GL = false;
  document.documentElement.classList.add("duz");
  renderer = { setPixelRatio() {}, setSize() {}, getPixelRatio: () => 1, capabilities: { getMaxAnisotropy: () => 1 }, render() {}, initTexture() {} };
}
// Bağlam kaybı (iPhone'da arka plandayken bellek için GPU bağlamı düşürülebilir): three.js geri gelince kendini yeniden kurar.
let baglamKayip = false, kayipZaman = 0;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault(); baglamKayip = true; canvas.style.visibility = "hidden";   // boş (beyaz) tuval görünmesin
  clearTimeout(kayipZaman);
  kayipZaman = setTimeout(() => {
    if (!baglamKayip) return;
    // hikâye ortasındaysa baştan başlatmak yerine sade sürümle devam et
    if (typeof asama !== "undefined" && ["zarf", "giris", "anilar", "mektup", "final", "ev"].includes(asama)) { canvas.style.visibility = "hidden"; return grafikDus("baglam"); }
    const k = $("grafikUyari"); k.textContent = Y("grafikKayip"); k.classList.remove("gizli");
  }, 3500);
});
canvas.addEventListener("webglcontextrestored", () => {
  baglamKayip = false; clearTimeout(kayipZaman); $("grafikUyari").classList.add("gizli"); canvas.style.visibility = "";
  pikselAyarla();
});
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
const rig = { pos: new THREE.Vector3(0, 0, 10), look: new THREE.Vector3(0, 0, 0), fov: 60, roll: 0 };
const egim = { x: 0, y: 0, hx: 0, hy: 0 };

// ───────────── küçük animasyon motoru ─────────────
const tweens = [];
const yumusak = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const cikis = (k) => 1 - Math.pow(1 - k, 3);
function tween(sure, fn, ease = yumusak, etiket) {
  if (etiket) for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].etiket === etiket) { tweens[i].res(); tweens.splice(i, 1); }
  return new Promise((res) => tweens.push({ t0: performance.now(), sure: sure * 1000, fn, ease, res, etiket }));
}
// yatis: yol boyunca kameranın hafifçe yana yatması (radyan, ortada en çok). onden: bakış hedefe konumdan biraz önce varır.
function kameraGit(pos, look, sure, ease, yay = 0, { yatis = 0, onden = false } = {}) {
  const p0 = rig.pos.clone(), l0 = rig.look.clone(), f0 = rig.fov, r0 = rig.roll;
  if (AZ_HAREKET) yatis = 0;
  return tween(sure, (k) => {
    rig.pos.lerpVectors(p0, pos, k); rig.look.lerpVectors(l0, look, onden ? 1 - Math.pow(1 - k, 1.6) : k);
    rig.roll = r0 * (1 - k) + Math.sin(k * Math.PI) * yatis;
    // yay > 0: yol hafifçe kavis çizer, görüş biraz açılıp kapanır (süzülme hissi)
    const s = Math.sin(k * Math.PI);
    rig.pos.y += s * yay; rig.look.y += s * yay * 0.35;
    rig.fov = f0 + (60 - f0) * k + s * yay * 7;
  }, ease, "kamera");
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
  // ince gren (bir kez, kurulumda)
  const d = x.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - 0.5) * 9; p[i] += n; p[i + 1] += n; p[i + 2] += n * 0.85; }
  x.putImageData(d, 0, 0);
  // kağıt lifleri
  x.lineWidth = 1;
  for (let i = 0; i < (w * h) / 1100; i++) {
    x.strokeStyle = Math.random() < 0.5 ? "rgba(255,255,255,.08)" : "rgba(90,60,30,.06)";
    const X = Math.random() * w, Yy = Math.random() * h, a = Math.random() * 6.28, l = rnd(4, 16);
    x.beginPath(); x.moveTo(X, Yy); x.quadraticCurveTo(X + Math.cos(a + 0.7) * l * 0.5, Yy + Math.sin(a + 0.7) * l * 0.5, X + Math.cos(a) * l, Yy + Math.sin(a) * l); x.stroke();
  }
  for (let i = 0; i < (w * h) / 600; i++) {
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
// Bulanık şekil: shadowBlur ile (canvas filter'ı her tarayıcıda yok). Şekil tuvalin dışına çizilir, sadece gölgesi kalır.
function bulanik(x, renk, blur, yol) {
  x.save(); x.shadowColor = renk; x.shadowBlur = blur; x.shadowOffsetX = 10000; x.translate(-10000, 0);
  x.fillStyle = "#000"; x.beginPath(); yol(x); x.fill(); x.restore();
}
function kalpYolu(x, cx, cy, s) {
  x.moveTo(cx, cy + s * 0.9);
  x.bezierCurveTo(cx - s * 0.15, cy + s * 0.72, cx - s, cy + s * 0.25, cx - s, cy - s * 0.25);
  x.bezierCurveTo(cx - s, cy - s * 0.68, cx - s * 0.55, cy - s * 0.95, cx - s * 0.25, cy - s * 0.95);
  x.bezierCurveTo(cx - s * 0.08, cy - s * 0.95, cx, cy - s * 0.8, cx, cy - s * 0.62);
  x.bezierCurveTo(cx, cy - s * 0.8, cx + s * 0.08, cy - s * 0.95, cx + s * 0.25, cy - s * 0.95);
  x.bezierCurveTo(cx + s * 0.55, cy - s * 0.95, cx + s, cy - s * 0.68, cx + s, cy - s * 0.25);
  x.bezierCurveTo(cx + s, cy + s * 0.25, cx + s * 0.15, cy + s * 0.72, cx, cy + s * 0.9);
  x.closePath();
}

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
  uniforms: { uZaman: { value: 0 }, uMorf: { value: 0 }, uPix: { value: renderer.getPixelRatio() }, uNabiz: { value: 0 }, uParla: { value: 1 }, uKM: { value: new THREE.Vector3() } },
  vertexShader: `
    attribute vec3 aKalp; attribute vec2 aRnd; uniform float uZaman,uMorf,uPix,uNabiz,uParla; uniform vec3 uKM;
    varying float vP; varying vec3 vR; varying float vIs;
    void main(){
      float m = smoothstep(0.,1.,clamp(uMorf*1.6 - aRnd.x*0.6,0.,1.));
      float ic = step(.001, distance(aKalp, position));          // kalbin parçası mı?
      vec3 p = mix(position, aKalp + (aKalp-uKM)*uNabiz*.05*ic, m);
      p.y += sin(uZaman*.25 + aRnd.x*30.)*.25*(1.-m);
      vec4 mv = modelViewMatrix*vec4(p,1.);
      gl_Position = projectionMatrix*mv;
      float tw = abs(sin(uZaman*(.6+aRnd.y*1.8) + aRnd.x*60.));
      float km = m*ic;
      vP = mix(.45 + .55*tw, .4 + 1.2*pow(tw,8.) + uNabiz*.55, km) * mix(1., .5, m*(1.-ic)) * uParla;
      vR = mix(color, vec3(1.,.5,.62), m*.75);
      vIs = step(.88, aRnd.y);
      float s = (.5 + aRnd.y*aRnd.y*2.4) * (1. + m*.5) * (1. + vIs*.5) * (1. + uNabiz*.25*km);
      gl_PointSize = clamp(s*uPix*90./-mv.z, 1., 14.*uPix);
    }`,
  fragmentShader: `
    varying float vP; varying vec3 vR; varying float vIs;
    void main(){
      vec2 q = gl_PointCoord-.5;
      float d = length(q);
      float a = smoothstep(.5,.0,d); a = a*a*1.4;
      if (vIs > .5) {                         // parlak yıldızlarda ince ışık huzmesi
        vec2 aq = abs(q);
        a = a*a*1.6 + (max(0.,1.-aq.x*12.)*max(0.,1.-aq.y*2.2) + max(0.,1.-aq.y*12.)*max(0.,1.-aq.x*2.2))*.6;
      }
      gl_FragColor = vec4(vR, a*vP);
    }`,
});
const yildizlar = new THREE.Points(yGeo, yMat);
yildizlar.frustumCulled = false;
scene.add(yildizlar);

// bulutsular: dört büyük, yumuşak renk lekesi (kameraya dönük elipsler).
// Eskiden her biri neredeyse tüm ekranı kaplayan ayrı bir sprite'tı: her karede ekran 4 kez boyanıyordu (zayıf
// telefonlarda karenin en pahalı kısmı). Şimdi dördü tek bir tam ekran geçişte hesaplanıyor; her lekenin ekrandaki
// elipsi kamera hareketine göre CPU'da bulunur, gölgelendirici aynı yumuşak geçişi (eski dokunun renk duraklarını) çizer.
const BULUT = [[0x6d3fa8, -40, 20, -60, 120], [0xc9516a, 60, -30, -140, 140], [0x2f4fa8, -70, -20, -220, 160], [0xb04a8c, 40, 35, -290, 150]]
  .map(([c, x, y, z, s]) => ({ p: new THREE.Vector3(x, y, z), s, renk: new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace).multiplyScalar(0.16) }));
const bulutMat = new THREE.ShaderMaterial({
  blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: false,
  uniforms: { uM: { value: BULUT.map(() => new THREE.Vector4()) }, uR: { value: BULUT.map(() => new THREE.Vector3()) } },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `
    uniform vec4 uM[4]; uniform vec3 uR[4]; varying vec2 vP;
    void main(){
      vec3 c = vec3(0.);
      for (int i = 0; i < 4; i++) {
        float r = length((vP - uM[i].xy) / uM[i].zw);
        c += uR[i] * (r < .25 ? 1. - 2. * r : max(0., (1. - r) * .6667));   // 0→1, .25→.5, 1→0 (eski dokunun durakları)
      }
      gl_FragColor = vec4(c, 1.);
    }`,
});
const bulutlar = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bulutMat);
// opak listede en önce çizilir: arkasındaki fotoğraflar/zarf üstüne boyanır (eskiden derinlik testiyle aynı sonuç)
bulutlar.frustumCulled = false; bulutlar.renderOrder = -100; bulutlar.raycast = () => {};
scene.add(bulutlar);
const bulutV = new THREE.Vector3();
function bulutlariGuncelle() {
  if (!bulutlar.visible) return;
  const P = camera.projectionMatrix.elements, M = bulutMat.uniforms.uM.value, R = bulutMat.uniforms.uR.value;
  let gorunen = false;
  BULUT.forEach((b, i) => {
    bulutV.copy(b.p).applyMatrix4(camera.matrixWorldInverse);
    const z = -bulutV.z;
    if (z <= camera.near) { M[i].set(0, 0, 1, 1); R[i].set(0, 0, 0); return; }
    const m = M[i].set((P[0] * bulutV.x) / z, (P[5] * bulutV.y) / z, (P[0] * b.s * 0.5) / z, (P[5] * b.s * 0.35) / z);
    R[i].set(b.renk.r, b.renk.g, b.renk.b);
    if (Math.abs(m.x) < 1 + m.z && Math.abs(m.y) < 1 + m.w) gorunen = true;
  });
  bulutlar.material.visible = gorunen;      // hepsi ekran dışındaysa tam ekran geçiş hiç çizilmez
}

// kayan yıldızlar
const kayanlar = [];
const kayanGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-7, 2.5, 0)]);
function kayanYildiz() {
  setTimeout(kayanYildiz, rnd(4000, 11000));
  // Sekme arkadayken (çizim durur ama zamanlayıcı sürer) ya da WebGL yokken birikmesin
  if (!GL || document.hidden || kayanlar.length > 2) return;
  const m = new THREE.LineBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, fog: false });
  const l = new THREE.Line(kayanGeo, m);
  const ileri = new THREE.Vector3(); camera.getWorldDirection(ileri);
  l.position.copy(camera.position).addScaledVector(ileri, 70).add(new THREE.Vector3(rnd(-25, 30), rnd(8, 30), 0));
  scene.add(l);
  kayanlar.push({ l, v: new THREE.Vector3(rnd(-55, -35), rnd(-22, -12), 0), t: 0 });
}
setTimeout(kayanYildiz, 2500);

// ───────────── ışık hızı çizgileri (uçuşta) ─────────────
// Tek çizim çağrısı; sadece uçuş sırasında görünür.
const CZ = 420;
const czPos = new Float32Array(CZ * 6), czUc = new Float32Array(CZ * 2), czRnd = new Float32Array(CZ * 2);
for (let i = 0; i < CZ; i++) {
  const a = Math.random() * 6.283, r = rnd(2.2, 26), x = Math.cos(a) * r, y = Math.sin(a) * r * 0.75, z = rnd(-150, 12), q = Math.random();
  czPos.set([x, y, z, x, y, z], i * 6); czUc.set([0, 1], i * 2); czRnd.set([q, q], i * 2);
}
const czGeo = new THREE.BufferGeometry();
czGeo.setAttribute("position", new THREE.BufferAttribute(czPos, 3));
czGeo.setAttribute("aUc", new THREE.BufferAttribute(czUc, 1));
czGeo.setAttribute("aRnd", new THREE.BufferAttribute(czRnd, 1));
const czMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uGuc: { value: 0 } },
  vertexShader: `
    attribute float aUc, aRnd; uniform float uGuc; varying float vA; varying vec3 vC;
    void main(){
      vec3 p = position; p.z += aUc * uGuc * (3. + aRnd * 9.);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      vA = uGuc * (1. - aUc) * (.35 + .65 * aRnd);
      vC = mix(vec3(.75, .82, 1.), vec3(1., .72, .82), step(.55, aRnd));
    }`,
  fragmentShader: `varying float vA; varying vec3 vC; void main(){ gl_FragColor = vec4(vC, vA); }`,
});
const cizgiler = new THREE.LineSegments(czGeo, czMat);
cizgiler.frustumCulled = false; cizgiler.visible = false;
scene.add(cizgiler);

// ───────────── kameranın çevresinde süzülen toz ve gül yaprakları ─────────────
const TZ = 110;
const tzPos = new Float32Array(TZ * 3), tzRnd = new Float32Array(TZ);
for (let i = 0; i < TZ; i++) { tzPos.set([rnd(-8, 8), rnd(-6, 6), rnd(-9, 9)], i * 3); tzRnd[i] = Math.random(); }
const tzGeo = new THREE.BufferGeometry();
tzGeo.setAttribute("position", new THREE.BufferAttribute(tzPos, 3));
tzGeo.setAttribute("aRnd", new THREE.BufferAttribute(tzRnd, 1));
const tozMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uZaman: { value: 0 }, uGor: { value: 0 }, uOlcek: { value: 800 }, uPix: { value: renderer.getPixelRatio() }, uKam: { value: new THREE.Vector3() } },
  vertexShader: `
    attribute float aRnd; uniform float uZaman, uGor, uOlcek, uPix; uniform vec3 uKam;
    varying float vA, vT, vAci;
    const vec3 B = vec3(16., 12., 18.);
    void main(){
      vec3 p = position + vec3(sin(uZaman*.3 + aRnd*20.)*.7 - uZaman*.1, -uZaman*(.12 + aRnd*.2), sin(uZaman*.2 + aRnd*9.)*.6);
      vec3 r = mod(p - uKam + B*.5, B) - B*.5;              // kamerayı saran kutuda dolaş
      vec3 e = abs(r) / B;
      float kenar = 1. - smoothstep(.36, .5, max(e.x, max(e.y, e.z)));
      vec4 mv = viewMatrix * vec4(r + uKam, 1.);
      gl_Position = projectionMatrix * mv;
      float z = -mv.z;
      vT = step(.6, aRnd);                                   // yaprak mı, toz mu
      vAci = aRnd*40. + uZaman*(.3 + aRnd*.8);
      vA = uGor * kenar * smoothstep(.8, 2.4, z) * (.5 + .5*sin(uZaman*(.7 + aRnd) + aRnd*30.));
      gl_PointSize = clamp(mix(.05, .2, vT) * uOlcek / max(z, .1), 1., 40. * uPix);
    }`,
  fragmentShader: `
    varying float vA, vT, vAci;
    void main(){
      vec2 q = gl_PointCoord - .5;
      float c = cos(vAci), s = sin(vAci);
      q = mat2(c, -s, s, c) * q;
      float dP = length(vec2(q.x*2.2, q.y*1.15 + q.x*q.x*1.4));
      float yap = smoothstep(.5, .3, dP) * (.55 + .45*(1. - dP*1.6));
      float d = length(gl_PointCoord - .5);
      float toz = smoothstep(.5, 0., d); toz *= toz;
      gl_FragColor = vec4(mix(vec3(1., .88, .68), vec3(1., .6, .72), vT), mix(toz, yap*.5, vT) * vA);
    }`,
});
const toz = new THREE.Points(tzGeo, tozMat);
toz.frustumCulled = false;
scene.add(toz);
// zarfın çevresinde dönen küçük ışıltılar
const IS = 70, isV = new Float32Array(IS * 4), isP = new Float32Array(IS * 3);
for (let i = 0; i < IS; i++) isV.set([Math.random() * 6.283, rnd(2.3, 3.4), rnd(-0.8, 0.9), Math.random()], i * 4);
const isGeo = new THREE.BufferGeometry();
isGeo.setAttribute("position", new THREE.BufferAttribute(isP, 3));
isGeo.setAttribute("aV", new THREE.BufferAttribute(isV, 4));
const isiltiMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uZaman: { value: 0 }, uPix: { value: 1 }, uGuc: { value: 0.8 }, uYay: { value: 0 } },
  vertexShader: `
    attribute vec4 aV; uniform float uZaman, uPix, uGuc, uYay; varying float vA;
    void main(){
      float a = aV.x + uZaman*(.04 + aV.w*.07) * (aV.w > .5 ? 1. : -1.);
      float r = aV.y * (1. + uYay);
      vec3 p = vec3(cos(a)*r*.95, sin(a)*r*.62 + sin(uZaman*.7 + aV.w*9.)*.15, aV.z + uYay*aV.w*2.);
      vec4 mv = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mv;
      vA = uGuc * (.2 + .8*pow(abs(sin(uZaman*(.8 + aV.w*2.) + aV.w*40.)), 6.));
      gl_PointSize = clamp((1. + aV.w*2.) * uPix * 50. / -mv.z, 1., 12. * uPix);
    }`,
  fragmentShader: `
    varying float vA;
    void main(){
      vec2 q = gl_PointCoord - .5, aq = abs(q);
      float a = smoothstep(.5, 0., length(q)); a = a*a*a*1.5;
      a += (max(0., 1. - aq.x*11.)*max(0., 1. - aq.y*2.2) + max(0., 1. - aq.y*11.)*max(0., 1. - aq.x*2.2)) * .5;
      gl_FragColor = vec4(1., .87, .7, a * vA);
    }`,
});
const isilti = new THREE.Points(isGeo, isiltiMat);
isilti.frustumCulled = false; isilti.raycast = () => {};
// ───────────── pırıltı patlamaları (zarf açılışı, anı kartı, final kalbi) ─────────────
// Her biri tek çizim çağrısı; hareket tamamen gölgelendiricide (CPU'da kare başına yalnız bir sayı). Patlama bitince gizlenir.
const AZ_HAREKET = matchMedia("(prefers-reduced-motion: reduce)").matches;
const piriltilar = [];
function piriltiYap(n) {
  const bas = new Float32Array(n * 3), hiz = new Float32Array(n * 3), rn = new Float32Array(n * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(bas, 3));
  geo.setAttribute("aHiz", new THREE.BufferAttribute(hiz, 3));
  geo.setAttribute("aRnd", new THREE.BufferAttribute(rn, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uOmur: { value: 2 }, uG: { value: 0 }, uPix: { value: renderer.getPixelRatio() }, uBoy: { value: 1 }, uRenk: { value: new THREE.Color(1, 0.85, 0.62) } },
    vertexShader: `
      attribute vec3 aHiz; attribute vec2 aRnd; uniform float uT, uOmur, uG, uPix, uBoy; varying float vA;
      void main(){
        float t = max(0., uT - aRnd.x * .25);                    // hepsi aynı anda çıkmasın
        float s = (1. - exp(-1.6 * t)) / 1.6;                    // sürtünmeli yol
        vec3 p = position + aHiz * s; p.y -= uG * t * t * .5;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float k = t / (uOmur * (.55 + .45 * aRnd.y));
        vA = step(.0001, t) * smoothstep(1., .55, k) * smoothstep(0., .06, k) * (.55 + .45 * sin(uT * (9. + aRnd.y * 14.) + aRnd.x * 50.));
        gl_PointSize = clamp((.6 + aRnd.y * 1.4) * uBoy * uPix * 60. / -mv.z, 1., 18. * uPix);
      }`,
    fragmentShader: `
      uniform vec3 uRenk; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - .5, aq = abs(q);
        float a = smoothstep(.5, 0., length(q)); a = a * a * a * 1.6;
        a += (max(0., 1. - aq.x * 10.) * max(0., 1. - aq.y * 2.2) + max(0., 1. - aq.y * 10.) * max(0., 1. - aq.x * 2.2)) * .55;
        gl_FragColor = vec4(mix(uRenk, vec3(1.), a * .35), a * vA);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false; pts.visible = false; pts.raycast = () => {}; pts.renderOrder = 9;
  const p = { pts, mat, n, t0: 0, omur: 0,
    // f(i, bas, hiz): i. parçacığın başlangıç noktası ve hızı (dünya koordinatı)
    patlat(f, { omur = 2, g = 0, boy = 1, renk, adet: istenen = n } = {}) {
      if (!GL) return;
      const b = new THREE.Vector3(), v = new THREE.Vector3();
      const adet = Math.min(n, AZ_HAREKET ? Math.ceil(istenen * 0.4) : istenen);
      for (let i = 0; i < n; i++) {
        if (i < adet) { f(i, b.set(0, 0, 0), v.set(0, 0, 0)); if (AZ_HAREKET) v.multiplyScalar(0.5); }
        else { b.set(0, -1e4, 0); v.set(0, 0, 0); }
        bas.set([b.x, b.y, b.z], i * 3); hiz.set([v.x, v.y, v.z], i * 3); rn.set([Math.random(), Math.random()], i * 2);
      }
      geo.attributes.position.needsUpdate = geo.attributes.aHiz.needsUpdate = geo.attributes.aRnd.needsUpdate = true;
      mat.uniforms.uOmur.value = omur; mat.uniforms.uG.value = g; mat.uniforms.uBoy.value = boy;
      if (renk != null) mat.uniforms.uRenk.value.set(renk);
      this.t0 = performance.now(); this.omur = omur + 0.3; mat.uniforms.uT.value = 0;
      pts.visible = true; if (!pts.parent) scene.add(pts);
    } };
  piriltilar.push(p);
  return p;
}
function piriltilariGuncelle(now) {
  for (const p of piriltilar) {
    if (!p.pts.visible) continue;
    const t = (now - p.t0) / 1000;
    if (t > p.omur) { p.pts.visible = false; continue; }
    p.mat.uniforms.uT.value = t;
  }
}
const piriltiBuyuk = piriltiYap(320);
// küçük patlamalar üst üste gelebilir (finalde art arda dokunuş): sırayla iki havuz, yenisi eskisini aniden söndürmesin
const kucukler = [piriltiYap(90), piriltiYap(90)];
let kucukSira = 0;
const piriltiKucuk = { patlat(f, o) { kucukSira ^= 1; kucukler[kucukSira].patlat(f, o); } };
// rastgele birim yön
const rastYon = (v) => { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u); return v.set(r * Math.cos(a), u, r * Math.sin(a)); };

// ───────────── müzik nabzı (Web Audio varsa) ─────────────
// Çalan şarkının bas enerjisi (0…1, yumuşatılmış): final kalbinin ışığı ve zarfın parıltısı hafifçe nefes alır.
let analizci = null, analizVeri = null, muzikEnerji = 0;
function enerjiOku(dt) {
  let e = 0;
  if (analizci && sesBaglam && sesBaglam.state === "running") {
    analizci.getByteFrequencyData(analizVeri);
    for (let i = 1; i < 6; i++) e += analizVeri[i];
    e = Math.min(1, e / (5 * 255) / Math.max(0.25, anaSes || 0));
    e = Math.max(0, (e - 0.35) / 0.55);                    // sessize yakın kısımlar sıfır, vuruşlar öne çıksın
  }
  muzikEnerji += (e - muzikEnerji) * Math.min(1, dt * (e > muzikEnerji ? 10 : 3));
  return muzikEnerji;
}

const TOZ_SEVIYE = { yukle: 0.3, bekle: 0.4, zarf: 0.45, aciliyor: 0.8, giris: 0.8, anilar: 1, mektup: 0.45, final: 0.7 };

pikselDegisti = () => { const r = renderer.getPixelRatio(); yMat.uniforms.uPix.value = r; tozMat.uniforms.uPix.value = r; isiltiMat.uniforms.uPix.value = r; piriltilar.forEach((p) => (p.mat.uniforms.uPix.value = r)); };
pikselDegisti();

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
    m.visible = true; m.position.copy(merkez); u.hedef = u.vardi = null;
    u.t = 0; u.omur = tur === "yagmur" ? rnd(5, 8) : rnd(1.2, 2.1);
    u.s = tur === "yagmur" ? rnd(0.14, 0.32) : rnd(0.07, 0.16);
    if (tur === "yagmur") u.v = new THREE.Vector3(rnd(-0.3, 0.3), rnd(-1.6, -0.8), rnd(-0.2, 0.2));
    else { const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).normalize(); u.v = d.multiplyScalar(rnd(1.8, 4.2)); }
    u.g = tur === "yagmur" ? 0 : -2.2; u.w = new THREE.Vector3(rnd(-3, 3), rnd(-4, 4), rnd(-2, 2));
    m.rotation.set(rnd(-0.5, 0.5), rnd(-0.8, 0.8), rnd(-0.4, 0.4));
    m.scale.setScalar(0.01);
  }
}
// WebGL yoksa kalpler HTML olarak uçar
function cssKalp(x, y, n = 6) {
  const renk = ["#ff6f8a", "#e8a0ad", "#f0d29a", "#ffc1cc"];
  for (let i = 0; i < n; i++) {
    const k = document.createElement("span"); k.className = "css-kalp"; k.textContent = "♥";
    const a = rnd(-Math.PI, 0), r = rnd(40, 110);
    k.style.cssText = `left:${x}px;top:${y}px;--c:${sec(renk)};--s:${rnd(14, 26) | 0}px;--x:${(Math.cos(a) * r) | 0}px;--y:${(Math.sin(a) * r - 30) | 0}px;--r:${rnd(-40, 40) | 0}deg`;
    document.body.append(k); setTimeout(() => k.remove(), 1500);
  }
}
window.kalpEkran = (x, y, n) => {
  if (!GL) return cssKalp(x, y, Math.min(8, Math.ceil(n / 2)));
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  kalpAt(ray.ray.at(4.5, new THREE.Vector3()), n);
};
// finalde dokunulan yerden kalbe uçan kalpler (eğri bir yol; varınca kalp bir kez daha atar)
function kalpGonder(bas, hedef, adet, vardi) {
  for (let i = 0; i < adet; i++) {
    const m = havuz.find((h) => !h.visible); if (!m) return;
    const u = m.userData;
    m.visible = true; m.position.copy(bas);
    u.t = -i * 0.12; u.omur = rnd(1.5, 1.9); u.s = rnd(0.1, 0.16);
    u.bas = bas.clone(); u.hedef = hedef.clone().add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0).multiplyScalar(finalCerceve ? finalCerceve.S * 0.25 : 1));
    u.kontrol = u.bas.clone().lerp(u.hedef, 0.35).add(new THREE.Vector3(rnd(-6, 6), rnd(4, 10), 0));
    u.vardi = i === 0 ? vardi : null;
    u.w = new THREE.Vector3(rnd(-1, 1), rnd(-2, 2), rnd(-1, 1));
    m.rotation.set(0, 0, 0); m.scale.setScalar(0.01); m.material.opacity = 1;
  }
}
function kalpleriGuncelle(dt) {
  for (const m of havuz) {
    if (!m.visible) continue;
    const u = m.userData; u.t += dt;
    if (u.hedef) {
      if (u.t < 0) { m.scale.setScalar(0.01); continue; }
      const k = Math.min(1, u.t / u.omur), e = k * k * (3 - 2 * k), q = 1 - e;
      // ikinci derece Bezier: bas → kontrol → hedef
      m.position.copy(u.bas).multiplyScalar(q * q).addScaledVector(u.kontrol, 2 * q * e).addScaledVector(u.hedef, e * e);
      m.rotation.y += u.w.y * dt; m.rotation.z = Math.sin(u.t * 3) * 0.25;
      m.scale.setScalar(u.s * Math.min(1, u.t * 8) * (1 + e * 5) * (k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1));
      m.material.opacity = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      if (k >= 1) { m.visible = false; const f = u.vardi; u.hedef = u.vardi = null; f && f(); }
      continue;
    }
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
let kapak, muhur, muhurIsik, mektupKart, parilti, kapakGolge, zarfGolge, icIsik, huzme, mektupIsik;
const zs = { odak: 0, isik: 0 };   // açılışta: sallanmayı azalt, parıltıyı artır
// zarfın iç astarı: koyu gül rengi, altın minik kalpler
function astar(x, w, h) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#4a1624"); g.addColorStop(1, "#6e2236");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = "rgba(240,200,140,.22)";
  const a = w / 14;
  for (let yy = a * 0.5, r = 0; yy < h + a; yy += a * 0.8, r++)
    for (let xx = (r % 2) * a * 0.5; xx < w + a; xx += a) { x.beginPath(); kalpYolu(x, xx, yy, a * 0.13); x.fill(); }
}
function zarfKur() {
  // gövde kalınlığı: arkada ince bir kutu, kenarları kağıt rengi
  const govde = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.07), zm({ color: 0xcdb08a, side: THREE.FrontSide }));
  govde.position.z = -0.04; zarf.add(govde);

  // iç yüz: astar + üstte derinlik gölgesi
  const ic = tuval(512, 340, (x, w, h) => {
    astar(x, w, h);
    const g = x.createLinearGradient(0, 0, 0, h * 0.6); g.addColorStop(0, "rgba(10,0,4,.65)"); g.addColorStop(1, "rgba(10,0,4,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const arka = new THREE.Mesh(new THREE.PlaneGeometry(W, H), zm({ map: ic }));
  zarf.add(arka);

  const kTex = tuval(1024, 680, (x, w, h) => {
    kagitDoku(x, w, h, "#fbf3e2");
    x.strokeStyle = "rgba(201,154,91,.55)"; x.lineWidth = 3; x.strokeRect(28, 28, w - 56, h - 56);
    x.strokeStyle = "rgba(201,154,91,.3)"; x.lineWidth = 1.5; x.strokeRect(38, 38, w - 76, h - 76);
    x.fillStyle = "#3a2b2f"; x.textAlign = "center"; x.font = "150px 'Great Vibes'"; x.fillText(C.hitap, w / 2, 210);
    x.fillStyle = "#c9516a"; x.beginPath(); kalpYolu(x, w / 2, 282, 22); x.fill();
  });
  mektupKart = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.9, H * 0.9), zm({ map: kTex }));
  mektupKart.position.set(0, -0.04, 0.01);
  zarf.add(mektupKart);

  // ön cep: yan kanatlar biraz koyu, alt kanat üstte, kıvrım gölgeleri
  const ay = 0.56;   // tepe noktasının (V) tuvaldeki yüksekliği
  const onTex = tuval(1024, 666, (x, w, h) => {
    kagitDoku(x, w, h, "#ecd6b8");
    const tY = h * ay;
    // yan kanatlar
    for (const sol of [true, false]) {
      const kx = sol ? 0 : w;
      const g = x.createLinearGradient(kx, 0, w / 2, 0); g.addColorStop(0, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(90,55,25,.13)");
      x.fillStyle = g; x.beginPath(); x.moveTo(kx, 0); x.lineTo(w / 2, tY); x.lineTo(kx, h); x.closePath(); x.fill();
    }
    // alt kanadın yanlara düşen yumuşak gölgesi
    x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip();
    bulanik(x, "rgba(70,40,15,.35)", 18, (c) => { c.moveTo(-10, h + 8); c.lineTo(w / 2, h * 0.58 - 6); c.lineTo(w + 10, h + 8); c.closePath(); });
    x.restore();
    // alt kanat
    const g = x.createLinearGradient(0, h * 0.58, 0, h); g.addColorStop(0, "#f4e3c9"); g.addColorStop(1, "#ead2b2");
    x.fillStyle = g; x.beginPath(); x.moveTo(0, h); x.lineTo(w / 2, h * 0.58); x.lineTo(w, h); x.closePath(); x.fill();
    kagitDokuUst(x, w, h);
    x.strokeStyle = "rgba(255,255,255,.35)"; x.lineWidth = 2;
    x.beginPath(); x.moveTo(4, h - 2); x.lineTo(w / 2, h * 0.58 + 2); x.lineTo(w - 4, h - 2); x.stroke();
    // cebin üst kenarı (V) boyunca ince ışık
    x.strokeStyle = "rgba(255,248,235,.55)"; x.lineWidth = 3;
    x.beginPath(); x.moveTo(0, 1); x.lineTo(w / 2, tY); x.lineTo(w, 1); x.stroke();
    // kenarlarda hafif koyuluk
    const v = x.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.62); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(60,35,15,.18)");
    x.fillStyle = v; x.fillRect(0, 0, w, h);
  });
  onTex.repeat.set(1 / W, 1 / H); onTex.offset.set(0.5, 0.5);
  const on = new THREE.Shape([new THREE.Vector2(-W / 2, -H / 2), new THREE.Vector2(W / 2, -H / 2), new THREE.Vector2(W / 2, H / 2), new THREE.Vector2(0, H / 2 - H * ay), new THREE.Vector2(-W / 2, H / 2)]);
  const onM = new THREE.Mesh(new THREE.ShapeGeometry(on), zm({ map: onTex }));
  onM.position.z = 0.02; zarf.add(onM);

  // kapak: dışı kağıt, içi astar
  const kh = H * 0.62;
  const kapakDis = tuval(1024, 420, (x, w, h) => {
    kagitDoku(x, w, h, "#f0dcbf");
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(120,80,40,.2)"); g.addColorStop(0.12, "rgba(255,255,255,.1)"); g.addColorStop(1, "rgba(60,30,10,.12)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = "rgba(255,250,240,.6)"; x.lineWidth = 3;
    x.beginPath(); x.moveTo(2, 1); x.lineTo(w / 2, h - 2); x.lineTo(w - 2, 1); x.stroke();
  });
  const kapakIc = tuval(512, 210, (x, w, h) => {
    x.fillStyle = "#e3caa6"; x.fillRect(0, 0, w, h);
    x.save(); x.beginPath(); x.moveTo(w * 0.06, h * 0.05); x.lineTo(w * 0.94, h * 0.05); x.lineTo(w / 2, h * 0.86); x.closePath(); x.clip();
    astar(x, w, h); x.restore();
  });
  for (const t of [kapakDis, kapakIc]) { t.repeat.set(1 / W, 1 / kh); t.offset.set(0.5, 1); }
  const ks = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(0, -kh)]);
  const ksGeo = new THREE.ShapeGeometry(ks);
  kapak = new THREE.Group(); kapak.position.set(0, H / 2, 0.03);
  kapak.add(new THREE.Mesh(ksGeo, zm({ map: kapakDis, side: THREE.FrontSide })));
  kapak.add(new THREE.Mesh(ksGeo, zm({ map: kapakIc, side: THREE.BackSide })));
  // kapağın cebe düşen gölgesi
  const kgTex = tuval(256, 128, (x, w, h) => bulanik(x, "rgba(40,20,5,.8)", 10, (c) => { c.moveTo(w * 0.06, h * 0.08); c.lineTo(w * 0.94, h * 0.08); c.lineTo(w / 2, h * 0.86); c.closePath(); }));
  kapakGolge = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.08, kh * 1.18), zm({ map: kgTex, opacity: 0.5, depthWrite: false, side: THREE.FrontSide }));
  kapakGolge.position.set(0, -kh * 0.5 - 0.09, -0.006); kapak.add(kapakGolge);

  // mühür: düzensiz mum kenarı, kabarık iç disk, kabartma kalp, yumuşak gölge
  const mTex = tuval(256, 256, (x, w) => {
    const c = w / 2, R = 92;
    const mum = (c2) => { for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, r = R + Math.sin(a * 5 + 1) * 4 + Math.sin(a * 11) * 2.5 + (i % 7 === 0 ? 5 : 0); const px = c + Math.cos(a) * r, py = c + Math.sin(a) * r; i ? c2.lineTo(px, py) : c2.moveTo(px, py); } c2.closePath(); };
    x.save(); x.translate(4, 7); bulanik(x, "rgba(0,0,0,.6)", 14, mum); x.restore();
    let g = x.createRadialGradient(c * 0.8, c * 0.75, 10, c, c, R + 8); g.addColorStop(0, "#c63a50"); g.addColorStop(0.7, "#8e1f30"); g.addColorStop(1, "#6a1222");
    x.fillStyle = g; x.beginPath(); mum(x); x.fill();
    // iç disk ve oluk
    x.lineWidth = 5; x.strokeStyle = "rgba(60,5,15,.55)"; x.beginPath(); x.arc(c + 1, c + 2, 66, 0, 6.283); x.stroke();
    x.lineWidth = 2; x.strokeStyle = "rgba(255,170,180,.35)"; x.beginPath(); x.arc(c - 1, c - 1, 69, 3.4, 5.6); x.stroke();
    g = x.createRadialGradient(c * 0.82, c * 0.78, 4, c, c, 66); g.addColorStop(0, "#d24a5f"); g.addColorStop(1, "#981f33");
    x.fillStyle = g; x.beginPath(); x.arc(c, c, 63, 0, 6.283); x.fill();
    // kabartma kalp: alt-sağ gölge, üst-sol ışık
    x.fillStyle = "rgba(55,0,12,.55)"; x.beginPath(); kalpYolu(x, c + 3, c + 4, 34); x.fill();
    x.fillStyle = "rgba(255,190,200,.55)"; x.beginPath(); kalpYolu(x, c - 2, c - 2, 34); x.fill();
    x.fillStyle = "#b52c43"; x.beginPath(); kalpYolu(x, c, c, 33); x.fill();
    // parlama
    g = x.createRadialGradient(c * 0.7, c * 0.62, 2, c * 0.7, c * 0.62, 40); g.addColorStop(0, "rgba(255,230,235,.55)"); g.addColorStop(1, "rgba(255,230,235,0)");
    x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, 6.283); x.fill();
  });
  muhur = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), zm({ map: mTex, depthWrite: false }));
  muhur.position.set(0, -kh + 0.14, 0.014);
  kapak.add(muhur);
  // basılı tutunca mühür ısınır: arkasında sıcak bir ışık
  muhurIsik = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: 0xff8a5c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  muhurIsik.position.set(0, -kh + 0.14, 0.02); muhurIsik.scale.setScalar(1.6); muhurIsik.visible = false; muhurIsik.raycast = () => {};
  muhurIsik.renderOrder = 8; kapak.add(muhurIsik);
  zarf.add(kapak);

  // zarfın arkasına düşen yumuşak gölge
  const zgTex = tuval(256, 192, (x, w, h) => bulanik(x, "rgba(0,0,0,.9)", 22, (c) => c.rect(w * 0.16, h * 0.17, w * 0.68, h * 0.66)));
  zarfGolge = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.55, H * 1.6), zm({ map: zgTex, opacity: 0.55, depthWrite: false, side: THREE.FrontSide }));
  zarfGolge.position.set(0.18, -0.34, -0.3); zarfGolge.raycast = () => {}; zarf.add(zarfGolge);

  // açılışta zarfın içinden taşan ışık: cebin içinde sıcak bir parlama + yukarı yelpazelenen huzmeler (ikisi de başta kapalı)
  icIsik = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, H * 0.9), zm({ map: yumusakNokta, color: 0xffd6a0, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide }));
  icIsik.position.set(0, 0.2, 0.004); icIsik.visible = false; icIsik.raycast = () => {};
  zarf.add(icIsik);
  const hTex = tuval(256, 256, (x, w, h) => {
    // tabandan (alt orta) çıkan, uçlara doğru sönen ışık şeritleri
    x.translate(w / 2, h); x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 15; i++) {
      const a = -Math.PI / 2 + (i / 14 - 0.5) * 1.75 + rnd(-0.06, 0.06), gen = rnd(0.03, 0.09), L = h * rnd(0.7, 1);
      const g = x.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
      g.addColorStop(0, `rgba(255,236,205,${rnd(0.28, 0.5).toFixed(2)})`); g.addColorStop(0.5, "rgba(255,200,170,.12)"); g.addColorStop(1, "rgba(255,180,170,0)");
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, L, a - gen, a + gen); x.closePath(); x.fill();
    }
    const r = x.createRadialGradient(0, 0, 0, 0, 0, h * 0.4); r.addColorStop(0, "rgba(255,240,215,.5)"); r.addColorStop(1, "rgba(255,200,180,0)");
    x.fillStyle = r; x.fillRect(-w / 2, -h, w, h);
    // alt kenar sert bir çizgi bırakmasın: tabana doğru sönsün
    x.globalCompositeOperation = "destination-in";
    const f = x.createLinearGradient(0, 0, 0, -h * 0.22); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "rgba(0,0,0,1)");
    x.fillStyle = f; x.fillRect(-w / 2, -h, w, h);
  });
  const hGeo = new THREE.PlaneGeometry(1, 1); hGeo.translate(0, 0.5, 0);     // dönme/büyüme noktası tabanda
  huzme = new THREE.Mesh(hGeo, zm({ map: hTex, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide }));
  huzme.position.set(0, H * 0.18, 0.006); huzme.scale.set(W * 1.9, H * 2.2, 1); huzme.visible = false; huzme.raycast = () => {};
  zarf.add(huzme);
  // yükselen mektubun ardındaki sıcak hale (mektupla birlikte hareket eder)
  mektupIsik = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: 0xffcfa8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  zarfMat.push(mektupIsik.material);
  mektupIsik.position.set(0, 0, -0.02); mektupIsik.scale.set(W * 1.6, H * 1.7, 1); mektupIsik.visible = false; mektupIsik.raycast = () => {};
  mektupKart.add(mektupIsik);

  parilti = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: 0xffb3c2, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  parilti.scale.set(11, 8, 1); parilti.position.z = -0.6; parilti.raycast = () => {}; zarf.add(parilti);
  zarf.add(isilti);
  // katman sırası açıkça: şeffaf parçalar kameraya uzaklığa göre sıralanınca mühür kapağın altında kalabiliyordu
  [[zarfGolge, -2], [govde, 0], [arka, 1], [icIsik, 2], [huzme, 2], [mektupIsik, 2], [mektupKart, 3], [onM, 4], [kapakGolge, 5], [muhur, 7]].forEach(([m, r]) => (m.renderOrder = r));
  kapak.children.forEach((m) => m !== kapakGolge && m !== muhur && (m.renderOrder = 6));
  scene.add(zarf);
}
// alt kanadın üstüne de ince gren (kagitDoku'nun hafif hali)
function kagitDokuUst(x, w, h) {
  for (let i = 0; i < (w * h) / 900; i++) {
    x.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.06)" : "rgba(80,50,20,.05)";
    x.fillRect(Math.random() * w, h * 0.58 + Math.random() * h * 0.42, rnd(1, 2.5), rnd(1, 2.5));
  }
}
let zarfSallan = 0;
// Zarf bir kez açılır: sahneden çıkınca dokuları (~10 MB GPU belleği) ve geometrileri bırakılır.
function zarfAt() {
  scene.remove(zarf);
  zarf.traverse((o) => {
    o.geometry && o.geometry.dispose();
    for (const m of [].concat(o.material || [])) { m.map && m.map !== yumusakNokta && m.map.dispose(); m.dispose(); }
  });
}

// ───────────── polaroidler ─────────────
// Resim çözümlemesi mümkünse ana iş parçacığı dışında (decode): büyük JPG'de dokunuşlar takılmasın
function resimYukle(src) {
  return new Promise((r) => {
    const i = new Image();
    i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => r(i));
    i.onerror = () => r(null); i.src = src;
    setTimeout(() => r(null), 15000);               // takılan indirme hikâyeyi boş ekranda bekletmesin
  });
}
// HTML'de gösterilen fotoğraflar küçültülmüş kopyadan (oyunlar.js: resimKucuk)
const resimKucukAl = (src, maks) => (window.resimKucuk ? window.resimKucuk(src, maks) : Promise.resolve(src));
const resimKoy = (img, src, maks) => resimKucukAl(src, maks).then((u) => { img.src = u; });
// Polaroid kağıdı (gren + lifler + ışık) her kart için aynı: bir kez üretilir, sonra kopyalanır.
// (Her kartta piksel piksel gren üretmek zayıf telefonda kart başına onlarca ms sürüyordu.)
let polaroidKagit = null;
function polaroidKagidi(w, h) {
  if (!polaroidKagit) {
    polaroidKagit = document.createElement("canvas"); polaroidKagit.width = w; polaroidKagit.height = h;
    const x = polaroidKagit.getContext("2d");
    kagitDoku(x, w, h, "#fbf6ec");
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(150,120,80,.12)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  return polaroidKagit;
}
async function polaroidDoku(f) {
  const img = await resimYukle(f.foto);
  return tuval(640, 780, (x, w, h) => {
    x.drawImage(polaroidKagidi(w, h), 0, 0);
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
    // yazı: sığmazsa en fazla 2 satıra bölünür (sıkıştırılmaz), gerekirse küçülür
    const yazi = String(f.not || f.yazi || ""), gen = w - 64, tarihVar = !!(f.not && f.tarih);
    let boy = 60, satirlar = [yazi];
    for (; boy >= 38; boy -= 4) {
      x.font = `${boy}px Caveat`;
      satirlar = satirBol(x, yazi, gen);
      if (satirlar.length <= 2 && satirlar.every((l) => x.measureText(l).width <= gen)) break;
    }
    if (boy < 38) { boy = 38; x.font = `${boy}px Caveat`; satirlar = satirBol(x, yazi, gen); }
    if (satirlar.length > 2) { let l = satirlar.slice(1).join(" "); while (l.length > 1 && x.measureText(l + "…").width > gen) l = l.slice(0, -1); satirlar = [satirlar[0], l.trimEnd() + "…"]; }
    const iki = satirlar.length > 1, ilkY = p + s + (iki ? (tarihVar ? 54 : 62) : 76), ara = boy * 0.92;
    satirlar.forEach((l, i) => x.fillText(l, w / 2, ilkY + i * ara, gen));
    if (tarihVar) { x.globalAlpha = 0.55; x.font = "italic 24px 'Playfair Display'"; x.fillText(f.tarih, w / 2, iki ? Math.min(h - 14, ilkY + ara + 38) : p + s + 118); x.globalAlpha = 1; }
    // bant
    x.save(); x.translate(w / 2, 14); x.rotate(rnd(-0.08, 0.08));
    x.fillStyle = "rgba(232,160,173,.72)"; x.fillRect(-80, -22, 160, 44);
    x.fillStyle = "rgba(255,255,255,.25)"; for (let i = -80; i < 80; i += 16) x.fillRect(i, -22, 7, 44);
    x.restore();
  });
}
function satirBol(x, yazi, gen) {
  const out = []; let l = "";
  for (const k of yazi.split(/\s+/).filter(Boolean)) {
    const d = l ? l + " " + k : k;
    if (l && x.measureText(d).width > gen) { out.push(l); l = k; } else l = d;
  }
  if (l) out.push(l);
  return out.length ? out : [""];
}
const PW = 2.2, PH = 2.68;
const kenarMat = new THREE.MeshBasicMaterial({ color: 0xf3ece0 });
const arkaTex = tuval(320, 390, (x, w, h) => { kagitDoku(x, w, h, "#f4ecde"); x.fillStyle = "rgba(60,50,60,.45)"; x.font = "48px Caveat"; x.textAlign = "center"; x.fillText("♥", w / 2, h * 0.55); });
const arkaMat = new THREE.MeshBasicMaterial({ map: arkaTex });
// odaktaki polaroidin arkasındaki yumuşak ışık (tek mesh, odaktaki karta taşınır)
const haleTex = tuval(256, 300, (x, w, h) => bulanik(x, "rgba(255,255,255,1)", 34, (c) => c.rect(w * 0.2, h * 0.19, w * 0.6, h * 0.62)));
const hale = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.75, PH * 1.6), new THREE.MeshBasicMaterial({ map: haleTex, color: 0xffc2cf, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
hale.position.z = -0.04; hale.raycast = () => {};
// sahneden çıkan polaroidin kendine ait GPU kaynakları (ortak kenar/arka malzemesi hariç)
function polaroidAt(m) {
  const on = m.material[4];
  if (on) { on.map && on.map.dispose(); on.dispose(); }
  m.geometry.dispose();
}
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
  if (e.target.closest && e.target.closest("button, .mektup, .panel, #calar, #yukleniyor, .onizleme-uyari, .duz-anilar")) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const kaydir = Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0;
  if (GL && asama === "final" && finalCerceve) finalDokun(ray.ray.at(4.5, new THREE.Vector3()));
  else if (GL) kalpAt(ray.ray.at(4.5, new THREE.Vector3()), kaydir ? 6 : 14);
  else cssKalp(e.clientX, e.clientY, kaydir ? 3 : 6);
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
// Dokunmatik cihaz mı? (masaüstünde "telefonu eğ" demenin anlamı yok)
const DOKUNMATIK = (navigator.maxTouchPoints || 0) > 0 || matchMedia("(pointer:coarse)").matches;
let jiroAcik = false;
// Ekran kilidi: hikâye boyunca uzun süre dokunulmuyor; iPhone düşük güç modunda 30 sn'de kilitlenip müziği keser.
let uyanik = null, uyanikIstek = false;
function uyanikTut() {
  uyanikIstek = true;
  if (uyanik || !navigator.wakeLock || document.hidden) return;
  navigator.wakeLock.request("screen").then((l) => { uyanik = l; l.addEventListener("release", () => { uyanik = null; }); }).catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (uyanikIstek && !document.hidden) uyanikTut(); });
addEventListener("pointerdown", () => { if (uyanikIstek && !uyanik) uyanikTut(); });
function jiroBaslat() {
  if (jiroAcik) return; jiroAcik = true;
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function") D.requestPermission().then((s) => { if (s === "granted") addEventListener("deviceorientation", jiroskop); else jiroAcik = false; }).catch(() => { jiroAcik = false; });
  else addEventListener("deviceorientation", jiroskop);
}
if (!(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function")) jiroBaslat();

// ───────────── katmanlar ─────────────
function katman(id, acik) { $(id).classList.toggle("gizli", !acik); }

// ───────────── kalp sayacı / gizli notlar ─────────────
const ON = tp ? "onizleme-" : "";          // önizlemede kayıtlar ayrı tutulur
const ANAHTAR = ON + "3ocak-kalp";
const FINAL_ANAHTAR = ON + "3ocak-final-goruldu";
const kayitOku = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const kayitYaz = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
// 3 Ocak hikâyesinde nerede kalındı (anılar n. fotoğraf / mektup / final): sayfa yenilenir ya da kapanırsa oradan devam
const AKIS_ANAHTAR = ON + "3ocak-akis";
const akisYaz = (a, i = 0) => kayitYaz(AKIS_ANAHTAR, JSON.stringify({ a, i }));
const akisSil = () => { try { localStorage.removeItem(AKIS_ANAHTAR); } catch (e) {} };
function akisOku() {
  try {
    const k = JSON.parse(kayitOku(AKIS_ANAHTAR) || "null");
    if (!k || !["anilar", "mektup", "final"].includes(k.a)) return null;
    return { a: k.a, i: Math.max(0, Math.min((C.fotograflar || []).length - 1, parseInt(k.i, 10) || 0)) };
  } catch (e) { return null; }
}
// "baştan izle": bir sonraki açılışta ana ekran yerine her şey baştan
function bastanIzle() {
  akisSil(); try { sessionStorage.setItem("3ocak-bastan", "1"); } catch (e) {}
  // önizlemede adim/sifirla adreste kalırsa baştan izle yine aynı sahneye atlar ya da kayıtları siler
  try { const u = new URL(location.href); u.searchParams.delete("adim"); u.searchParams.delete("sifirla"); location.replace(u.href); } catch (e) { location.reload(); }
}
// yanlışlıkla dokunulmasın: ilk dokunuşta "emin misin?", 3 sn içinde ikinci dokunuşta baştan
function bastanOnayli(b) {
  let zaman = 0;
  return () => {
    if (b.dataset.emin) { clearTimeout(zaman); return bastanIzle(); }
    b.dataset.emin = "1"; b.textContent = Y("bastanEmin") || Y("bastanIzle"); titre(15);
    zaman = setTimeout(() => { delete b.dataset.emin; b.textContent = Y("bastanIzle"); }, 3000);
  };
}
let toplam = Math.max(0, parseInt(kayitOku(ANAHTAR), 10) || 0);   // kayıt yok / bozuk / depolama kapalı → 0
const notlar = (C.gizliNotlar || []).slice();
let notZaman;
window.notGoster = (y) => notGoster(y);
function notGoster(yazi) {
  const n = $("not"); n.textContent = yazi; n.classList.add("gor");
  clearTimeout(notZaman); notZaman = setTimeout(() => n.classList.remove("gor"), 3800);
}
function kalpSay() {
  toplam++; kayitYaz(ANAHTAR, toplam); $("kalpSayi").textContent = toplam;
  const s = $("kalpSayac"); s.classList.remove("gizli"); s.classList.add("pit"); setTimeout(() => s.classList.remove("pit"), 200);
  const n = notlar.find((n) => n.sayi === toplam); if (n) notGoster(n.yazi);
}
$("kalpSayi").textContent = toplam;

// ───────────── müzik (çalma listesi, şarkılar arası yumuşak geçiş) ─────────────
const calar = $("calar"), mBtn = $("muzikBtn");
const liste = (C.sarkilar || []).filter((s) => s.dosya);
// şarkı numarası (icerik.js'teki sıra, 1'den) → liste içindeki yer (-1: yok)
const noIdx = (n) => liste.indexOf((C.sarkilar || [])[(+n || 0) - 1]);
const ACILIS_I = Math.max(0, noIdx(C.acilisSarkisi || 1));
const FINAL_I = C.finalSarkisi ? noIdx(C.finalSarkisi) : -1;
const SAKLI = (i) => i === ACILIS_I || i === FINAL_I;   // 3 Ocak'a saklanan şarkılar
const TUMU = liste.map((_, i) => i);
// Beklerken (zarf açılana kadar) açılış şarkısı çalmaz: o ana saklı kalır.
const BEKLEYIS = (() => {
  let l = (C.bekleyisSarkilari || []).map(noIdx).filter((i) => i >= 0 && !SAKLI(i));
  if (!(C.bekleyisSarkilari || []).length) l = TUMU.filter((i) => !SAKLI(i));
  return l.length ? l : TUMU;
})();
let bekleyisModu = true;
const aktifListe = () => (bekleyisModu ? BEKLEYIS : TUMU);
// çalma listesinde d adım ileri/geri (bekleyişte sadece bekleyiş şarkıları arasında döner)
function komsu(d) { const L = aktifListe(), p = L.indexOf(sIdx); return p < 0 ? L[0] : L[(((p + d) % L.length) + L.length) % L.length]; }
const GECIS = (C.gecisSuresi ?? 5) * 1000;       // ms
const caliciler = [$("muzik"), new Audio()];
caliciler.forEach((a) => { a.preload = "metadata"; a.volume = 0; });   // kapıya dokunulana kadar mp3 indirilmesin (mobil veri)
let aktifC = 0, sIdx = 0, kisik = 1, hataSayisi = 0, muzikBasladi = false, istenen = false, anaSes = 1;
// Geçiş (crossfade) süresince otomatik "sonraki şarkı" ve ses ayarı bekler. Zamana bağlı: bir söz (promise) yarıda
// kesilse de (geçiş sırasında durdur/çal, art arda atlama) bayrak takılı kalmaz.
let gecisBitis = 0;
const gecisteMi = () => performance.now() < gecisBitis;
const simdiki = () => caliciler[aktifC];
// iPhone'da audio.volume değiştirilemiyor; bu yüzden ses Web Audio kazancıyla kısılıp açılıyor.
let sesBaglam = null; const kazanc = [null, null];
function sesKur() {
  caliciler.forEach((a) => { if (a.preload !== "auto") a.preload = "auto"; });
  // iPhone: sessiz düğmesi açıkken de müzik çalsın (Safari 16.4+)
  try { navigator.audioSession && navigator.audioSession.type !== "playback" && (navigator.audioSession.type = "playback"); } catch (e) {}
  if (!sesBaglam) {
    try {
      sesBaglam = new (window.AudioContext || window.webkitAudioContext)();
      // çıkış bir AnalyserNode'dan geçer (ses değişmez): sahne müziğin nabzını okuyabilsin. Olmazsa doğrudan hoparlöre.
      let cikis = sesBaglam.destination;
      try { analizci = sesBaglam.createAnalyser(); analizci.fftSize = 64; analizci.smoothingTimeConstant = 0.75; analizci.connect(cikis); cikis = analizci; analizVeri = new Uint8Array(analizci.frequencyBinCount); } catch (e) { analizci = null; }
      caliciler.forEach((a, i) => { const g = sesBaglam.createGain(); g.gain.value = a.volume; sesBaglam.createMediaElementSource(a).connect(g).connect(cikis); kazanc[i] = g; a.volume = 1; });
    } catch (e) { sesBaglam = null; }
  }
  if (sesBaglam && sesBaglam.state !== "running") sesBaglam.resume().catch(() => {});
}
const sesAl = (a) => (sesBaglam ? kazanc[caliciler.indexOf(a)].gain.value : a.volume);
const sesVer = (a, v) => { if (sesBaglam) kazanc[caliciler.indexOf(a)].gain.value = v; else a.volume = v; };
const hedefSes = () => anaSes * kisik;   // kisik < 1: sesli mektup çalarken müzik geri çekilir
function adYaz() { const s = liste[sIdx]; $("sarkiAd").textContent = s.sanatci ? `${s.ad} · ${s.sanatci}` : s.ad; }
// Şarkı başlayınca, notu varsa çaların üstünde birkaç saniyelik küçük bir kart
let sarkiNotZaman = 0;
function sarkiNotuGoster() {
  const s = liste[sIdx], k = $("sarkiNot");
  if (!s || !String(s.not || "").trim()) return k.classList.remove("gor");
  k.querySelector("small").textContent = s.sanatci ? `${s.ad} · ${s.sanatci}` : s.ad;
  k.querySelector("p").textContent = s.not;
  k.classList.add("gor");
  clearTimeout(sarkiNotZaman); sarkiNotZaman = setTimeout(() => k.classList.remove("gor"), 5200);
}
// hedef bir sayı ya da fonksiyon olabilir (fonksiyonsa her adımda okunur: geçiş sırasında ses ayarı değişirse ona varır)
function sesTween(a, hedef, ms) {
  const bas = sesAl(a), t0 = performance.now(), h = typeof hedef === "function" ? hedef : () => hedef;
  clearInterval(a._ti);
  return new Promise((r) => {
    a._ti = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      sesVer(a, Math.max(0, Math.min(1, bas + (h() - bas) * k)));
      if (k >= 1) { clearInterval(a._ti); r(); }
    }, 50);
  });
}
// i. şarkıya geç: eski çalan sesi kısarken yenisi açılır
function gec(i, ms = GECIS) {
  if (!liste.length) return;
  sesKur();
  sIdx = ((i % liste.length) + liste.length) % liste.length; adYaz(); sarkiNotuGoster();
  const eski = simdiki(); aktifC = 1 - aktifC; const yeni = simdiki();
  gecisBitis = performance.now() + ms;
  yeni.src = liste[sIdx].dosya; yeni.currentTime = 0; sesVer(yeni, 0);
  yeni.play().then(() => { hataSayisi = 0; calarDurum(true); if (yeni === simdiki()) sarkiHatirla(); }).catch(() => {});
  sesTween(yeni, hedefSes, ms);
  if (!eski.paused) sesTween(eski, 0, ms).then(() => eski.pause());
}
function calarDurum(acik) { mBtn.classList.toggle("kapali", !acik); if (acik) calar.classList.remove("gizli"); }
caliciler.forEach((a) => {
  // şarkının bitmesine GECIS kadar kala bir sonrakine yumuşakça geç
  a.addEventListener("timeupdate", () => {
    if (a !== simdiki() || gecisteMi() || !istenen || !a.duration) return;
    if (a.duration - a.currentTime <= GECIS / 1000) gec(komsu(1));
  });
  a.addEventListener("ended", () => { if (a === simdiki() && istenen && !gecisteMi()) gec(komsu(1), 800); });
  a.addEventListener("error", () => { if (a === simdiki() && istenen && ++hataSayisi < liste.length) gec(komsu(1), 300); });
});
function listeBasi(i) { sIdx = i; adYaz(); simdiki().src = liste[i].dosya; }
// Nereden başlanacağı (geri sayım / zarf / ana ekran / önizleme sahnesi) baştan belli: müzik ona göre hazırlanır.
const ADIM = new URLSearchParams(location.search).get("adim");
let BASTAN = null; try { BASTAN = sessionStorage.getItem("3ocak-bastan"); sessionStorage.removeItem("3ocak-bastan"); } catch (e) {}
const EV_GIT = simdi() >= acilis && (ADIM === "ev" || (!ADIM && !BASTAN && !!kayitOku(FINAL_ANAHTAR)));
// 3 Ocak hikâyesi yarıda kaldıysa (final henüz görülmedi): kapıda "kaldığın yerden" önerilir
const DEVAM = simdi() >= acilis && !ADIM && !BASTAN && !EV_GIT && !kayitOku(FINAL_ANAHTAR) ? akisOku() : null;
// zarf açılana kadar bekleyiş listesi; doğrudan bir sahneye ya da ana ekrana gidiliyorsa tam liste, açılış şarkısından
bekleyisModu = simdi() < acilis || (!ADIM && !EV_GIT && !DEVAM);
// Bekleyiş şarkıları her ziyarette 01'den başlamasın: son çalınanın bir sonrakinden devam
const SARKI_ANAHTAR = ON + "3ocak-sarki";
const bekleyisBasi = () => { const p = BEKLEYIS.indexOf(parseInt(kayitOku(SARKI_ANAHTAR), 10)); return p < 0 ? BEKLEYIS[0] : BEKLEYIS[(p + 1) % BEKLEYIS.length]; };
const sarkiHatirla = () => { if (bekleyisModu && BEKLEYIS.includes(sIdx)) kayitYaz(SARKI_ANAHTAR, sIdx); };
// ana ekranda (sonraki ziyaretler) K. gibi 3 Ocak şarkılarıyla değil, bekleyiş listesinden
if (liste.length) listeBasi(bekleyisModu || EV_GIT ? bekleyisBasi() : ACILIS_I);

// Dosya daha önce (dokunuştan önce, ön yüklemede) bozuk/eksik çıktıysa "error" olayı kaçmış olur: play() reddedince atla
function calOlmadi(a) { if (a.error && a === simdiki() && istenen && ++hataSayisi < liste.length) gec(komsu(1), 300); }
function cal() { sesKur(); istenen = true; gecisBitis = 0; const a = simdiki(); a.play().then(() => calarDurum(true)).catch(() => calOlmadi(a)); sesTween(a, hedefSes, 600); }
function durdur() {
  istenen = false; gecisBitis = 0;
  const a = simdiki(), b = caliciler[1 - aktifC];
  sesTween(a, 0, 400).then(() => { a.pause(); calarDurum(false); });
  if (!b.paused) sesTween(b, 0, 400).then(() => b.pause());     // geçiş yarıdaysa eski şarkı da sussun
}
const caliyorMu = () => !simdiki().paused && istenen;
// ── ses seviyesi / sessiz ──
const SES_ANAHTAR = ON + "3ocak-ses";        // önizlemedeki denemeler gerçek ziyarete taşınmasın
let sesKayit = { s: 80, m: false };
try { const k = JSON.parse(kayitOku(SES_ANAHTAR) || "null"); if (k && isFinite(k.s)) sesKayit = { s: Math.max(0, Math.min(100, +k.s)), m: !!k.m }; } catch (e) {}
const sesUygula = () => {
  anaSes = sesKayit.m ? 0 : Math.pow(sesKayit.s / 100, 1.6);
  kayitYaz(SES_ANAHTAR, JSON.stringify(sesKayit));
  if (!gecisteMi() && istenen) { clearInterval(simdiki()._ti); sesVer(simdiki(), hedefSes()); }
  calar.classList.toggle("sessiz", sesKayit.m || sesKayit.s === 0);
  $("sessiz").textContent = sesKayit.m ? Y("sesiAc") : Y("sessiz");
  $("sesKaydirici").value = sesKayit.s;
};
sesUygula();
// 3 Ocak: önceki günlerde kısılan/kapatılan ses zarfın açıldığı anı (K.) sessiz bırakmasın
function sesAcilisaHazirla() {
  if (!sesKayit.m && sesKayit.s >= 40) return;
  sesKayit.m = false; sesKayit.s = Math.max(40, sesKayit.s); sesUygula();
}
$("sesBtn").onclick = (e) => { e.stopPropagation(); $("sesKutu").classList.toggle("gizli"); };
$("sesKaydirici").oninput = (e) => { sesKur(); sesKayit.s = +e.target.value; sesKayit.m = false; sesUygula(); };
$("sessiz").onclick = () => { sesKur(); sesKayit.m = !sesKayit.m; sesUygula(); };
$("onceki").onclick = () => { istenen = true; gec(simdiki().currentTime > 8 ? sIdx : komsu(-1), 1200); };
addEventListener("pointerdown", (e) => { if (!e.target.closest || !e.target.closest("#calar")) $("sesKutu").classList.add("gizli"); });
mBtn.onclick = () => (caliyorMu() ? durdur() : cal());
$("sonraki").onclick = () => { istenen = true; gec(komsu(1), 1500); };
// Şarkı listesi (bekleyişte açılış şarkısı listede görünmez)
function sarkiListesiAc() {
  if (!window.OYUN || !OYUN.panelAc) return;
  const p = OYUN.panelAc(Y("sarkiListesiBaslik"));
  const ul = document.createElement("div"); ul.className = "sarki-listesi";
  const L = aktifListe();
  L.forEach((i, j) => {
    const s = liste[i];
    const b = document.createElement("button"); b.className = "sarki-satir" + (i === sIdx ? " simdi" : "");
    b.innerHTML = `<span class="no">${i === sIdx ? "♪" : j + 1}</span><span><b></b><small></small><em></em></span>`;
    b.querySelector("b").textContent = s.ad; b.querySelector("small").textContent = s.sanatci || ""; b.querySelector("em").textContent = s.not || "";
    b.onclick = () => { istenen = true; gec(i, 1500); ul.querySelectorAll(".sarki-satir").forEach((x, k) => { x.classList.toggle("simdi", k === j); x.querySelector(".no").textContent = k === j ? "♪" : k + 1; }); };
    ul.append(b);
  });
  p.append(ul);
}
$("sarkiAd").onclick = sarkiListesiAc;
// Sekmeye/uygulamaya geri dönünce (iPhone'da kilit ekranı, arama vs.) ses bağlamı askıda kalabiliyor.
function sesiCanlandir() {
  if (sesBaglam && sesBaglam.state !== "running") sesBaglam.resume().catch(() => {});
  if (istenen && muzikBasladi && simdiki().paused && simdiki().src) simdiki().play().then(() => calarDurum(true)).catch(() => {});
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) { onceki = performance.now(); sesiCanlandir(); } });
addEventListener("pageshow", (e) => e.persisted && sesiCanlandir());
addEventListener("pointerdown", () => { if (sesBaglam && sesBaglam.state !== "running") sesiCanlandir(); });
// sira: şarkı numarası (icerik.js'teki sıra, 1'den). Verilmezse listedeki şarkıdan devam.
function muzikBaslat(sira, ms = 4000) {
  if (!liste.length) return;
  sesKur(); istenen = true;
  const i = sira != null ? noIdx(sira) : -1;
  if (i >= 0 && i !== sIdx) { muzikBasladi = true; return gec(i, ms); }
  if (caliyorMu() && sesAl(simdiki()) > 0) return;
  if (!muzikBasladi) sarkiNotuGoster();
  muzikBasladi = true;
  const a = simdiki(); sesVer(a, 0);
  a.play().then(() => { calarDurum(true); sarkiHatirla(); }).catch(() => calOlmadi(a));
  sesTween(a, hedefSes, ms);
}
// Defter şifreleri (oyunlar.js) bir sırra bağlı şarkıyı çaldırır: n = icerik.js'teki sıra (1'den)
window.sarkiCal = (n) => {
  const i = noIdx(n); if (i < 0) return;
  if (bekleyisModu && SAKLI(i)) return;          // K. gibi 3 Ocak şarkıları bekleyişte (şifre açılsa da) çalmaz
  istenen = true; muzikBasladi = true;
  if (i === sIdx && !simdiki().paused) return cal();
  gec(i, 1500);
};
// İkinci çalıcıyı da ilk dokunuşta "uyandır": iPhone dokunuşsuz başlatılan sesi engelleyebiliyor (geçişler dokunuşsuz olur).
function calicilariUyandir() {
  const a = caliciler[1 - aktifC];
  if (a._uyandi || !liste.length) return; a._uyandi = true;
  if (!a.src) a.src = liste[komsu(1)].dosya;
  a.muted = true;
  a.play().then(() => { if (a !== simdiki()) a.pause(); a.muted = false; }).catch(() => { a.muted = false; });
}

// ───────────── 1) geri sayım ─────────────
const ipucuKartlari = [];
async function geriSayim() {
  asama = "bekle";
  $("bekleBaslik").textContent = (C.bekleme || {}).baslik || "";
  $("bekleAlt").textContent = (C.bekleme || {}).alt || "";
  $("dokunYazi").textContent = (C.bekleme || {}).dokun || "";
  if (toplam) $("kalpSayac").classList.remove("gizli");
  zarfYerles();
  await ipuclariGuncelle();
  window.OYUN && OYUN.gunleriCiz(simdi, $("gunler"));
  katman("bekle", true);
  // gün düğmeleri çizildikten sonra yatay ekranda zarfı boşluğa göre yeniden yerleştir
  if (camera.aspect > 1.15) requestAnimationFrame(() => { if (asama === "bekle") { zarfYerles(); ipucuYerles(); } });
  dokunmaDinleyici = ({ ray }) => {
    if (C.bekleyisteMuzik && !muzikBasladi) muzikBaslat();
    kalpSay();
    if (!GL) return;
    const vur = ray.intersectObjects(zarf.visible ? [...ipucuKartlari, zarf] : ipucuKartlari, true)[0];
    const kart = vur && ipucuKartlari.find((k) => k === vur.object);
    if (kart) { kart.userData.odak = !kart.userData.odak; ipucuKartlari.forEach((k) => k !== kart && (k.userData.odak = false)); $("bekle").classList.toggle("odakta", kart.userData.odak); return; }
    // öne gelmiş bir ipucu varken boşluğa dokununca yerine döner
    if (ipucuKartlari.some((k) => k.userData.odak)) { ipucuKartlari.forEach((k) => (k.userData.odak = false)); $("bekle").classList.remove("odakta"); return; }
    if (!vur) return;
    zarfSallan = 1; titre([20, 40, 20]); notGoster(Y("zarfaErkenDokunma"));
  };
  const iki = (n) => String(n).padStart(2, "0");
  // Gece yarısı sınırları: sayfa açıkken bir gün dönerse yeni ipucu/oyun hemen açılır; yılbaşında küçük bir kutlama
  const sinirlar = [...(C.ipuclari || []), ...Object.values(C.oyunlar || {})].map((x) => new Date(x.tarih).getTime()).filter((x) => !isNaN(x));
  let sonAn = simdi();
  const t = setInterval(() => {
    const an = simdi();
    if (sinirlar.some((b) => sonAn < b && an >= b)) { ipuclariGuncelle(); window.OYUN && OYUN.yenile && OYUN.yenile(); }
    if (sonAn < YENI_YIL && an >= YENI_YIL) yeniYil();
    sonAn = an;
    const k = acilis - simdi();
    if (k <= 0) { clearInterval(t); vakitGeldi(); return; }
    $("gun").textContent = Math.floor(k / 864e5);
    $("saat").textContent = iki(Math.floor(k / 36e5) % 24);
    $("dk").textContent = iki(Math.floor(k / 6e4) % 60);
    $("sn").textContent = iki(Math.floor(k / 1e3) % 60);
  }, 250);
}
// Tarihi gelmiş ipuçlarını ekler (sayfa açıkken gece yarısı geçilirse yenisi canlı belirir)
const gosterilenIpucu = new Set();
let ipucuMesgul = false;
async function ipuclariGuncelle() {
  if (ipucuMesgul) return; ipucuMesgul = true;
  let yeni = false;
  for (const [i, ip] of (C.ipuclari || []).entries()) {
    if (gosterilenIpucu.has(i) || new Date(ip.tarih).getTime() > simdi()) continue;
    gosterilenIpucu.add(i);
    if (GL) {
      const m = await polaroidYap(ip);
      if (asama !== "bekle") { polaroidAt(m); continue; }     // bu arada zarf açıldıysa sahneye ekleme
      m.userData = { i: ipucuKartlari.length, odak: false };
      scene.add(m); ipucuKartlari.push(m); yeni = m;
    } else {
      const f = document.createElement("figure"); f.className = "duz-polaroid kucuk";
      f.innerHTML = `<img alt="" decoding="async"><figcaption></figcaption>`;
      resimKoy(f.firstChild, ip.foto); f.lastChild.textContent = ip.yazi || "";
      $("duzIpuclari").append(f);
    }
  }
  if (GL) { ipucuYerles(); if (yeni && asama === "bekle" && gosterilenIpucu.size > 0) yeni.scale.setScalar(0.01); }
  ipucuMesgul = false;
}
const YENI_YIL = (() => { const y = new Date(acilis + 3 * 3600e3).getUTCFullYear(); return new Date(`${y}-01-01T00:00:00+03:00`).getTime(); })();
function yeniYil() {
  if (C.yeniYilMesaji) notGoster(C.yeniYilMesaji);
  kalpFirtinasi();
}
function kalpFirtinasi() {
  titre([60, 80, 60, 80, 160]);
  for (let i = 0; i < 9; i++) setTimeout(() => window.kalpEkran(innerWidth * rnd(0.15, 0.85), innerHeight * rnd(0.2, 0.7), 16), i * 140);
}
// Sayfa açıkken 20.00 olursa: başlık değişir, kalpler patlar, telefon titrer; açık bir oyun varsa kapanır, sonra zarf.
async function vakitGeldi() {
  ["gun", "saat", "dk", "sn"].forEach((id, i) => ($(id).textContent = i ? "00" : "0"));
  if (Y("vakitGeldi")) $("bekleBaslik").textContent = Y("vakitGeldi");
  $("bekle").classList.remove("odakta"); ipucuKartlari.forEach((k) => (k.userData.odak = false));
  const panelVardi = window.OYUN && OYUN.panelKapat && !$("oyunPanel").classList.contains("gizli");
  if (panelVardi) OYUN.panelKapat();
  $("sesKutu").classList.add("gizli");
  notGoster(Y(panelVardi ? "vakitGeldiNot" : "vakitGeldi"));
  kalpFirtinasi();
  await bekle(1800);
  if (asama === "bekle") zarfAsamasi();
}
function zarfYerles() {
  const b = asama === "bekle";
  const d = Math.max(9, b ? sigdir(W * 1.7, H * 3.4) : sigdir(W * 1.35, H * 2.6));
  const ay = b ? 0.3 * d * tanYari() : 0;
  rig.pos.set(0, ay, d); rig.look.set(0, ay, 0);
  zarf.visible = true;
  // Yatay ekranda geri sayım yazıları ekranın çoğunu kaplıyor: zarf, gün düğmeleriyle çalar arasındaki boşluğa küçülür
  if (b && camera.aspect > 1.15) {
    const g = $("gunler"), ust = g && g.getBoundingClientRect().bottom, alt = $("calar").getBoundingClientRect().top;
    const yh = innerHeight, bos = (alt || yh) - (ust || 0) - 12;
    if (!ust || bos < 70) { zarf.visible = false; return; }
    const oran = Math.min(0.8 * bos / yh, 0.3);                    // zarfın ekran yüksekliğine oranı
    const d2 = Math.max(d, H / (2 * tanYari() * oran));
    const c = (ust + 6 + bos / 2) / yh;                             // zarf merkezinin ekrandaki yeri (üstten)
    const ay2 = (c - 0.5) * 2 * d2 * tanYari();
    rig.pos.set(0, ay2, d2); rig.look.set(0, ay2, 0);
  }
}
function ipucuYerles() {
  const d = rig.pos.z, gor = 2 * d * tanYari(), gen = gor * camera.aspect;
  // Kartların alt kenarı "dokunabilirsin" yazısının (yatayda çaların) üstünde kalsın; yatayda gün düğmelerinin altına sığsın.
  const yh = innerHeight || 1, yatay = camera.aspect > 1.15;
  const r = (id) => { const e = $(id); const b = e && e.getBoundingClientRect(); return b && b.height ? b : null; };
  const ipY = r("dokunYazi"), cal = r("calar"), gun = r("gunler");
  const altSinir = ((yatay ? cal && cal.top : ipY && ipY.top) || yh * 0.95) - 6;
  ipucuKartlari.forEach((m, i) => {
    let s = Math.min(0.62, (gen * 0.42) / PW);
    const n = ipucuKartlari.length;
    let merkez = 0.79;                                        // kart merkezinin ekrandaki yeri (üstten oran)
    const yar = () => (PH * s * 1.08) / gor / 2;              // kartın yarı yüksekliği (ekran oranı)
    if (yatay && gun) { const ust = (gun.bottom + 6) / yh, alt = altSinir / yh; if (alt > ust) s = Math.min(s, ((alt - ust) * gor) / (PH * 1.08)); merkez = (ust + alt) / 2; }
    else if (merkez + yar() > altSinir / yh) merkez = altSinir / yh - yar();
    m.userData.ev = new THREE.Vector3(n === 1 ? 0 : (i - (n - 1) / 2) * gen * (yatay ? 0.62 : 0.46), rig.pos.y - (merkez - 0.5) * gor, 0.8);
    m.userData.evRot = (i % 2 ? 1 : -1) * 0.12;
    m.userData.s = s;
    m.position.copy(m.userData.ev); m.scale.setScalar(s);
  });
}

// ───────────── 2) zarf ─────────────
async function zarfAsamasi() {
  uyanikTut(); geriKur();
  const once = asama;
  asama = "zarf";
  katman("bekle", false); $("kalpSayac").classList.add("gizli");
  ipucuKartlari.forEach((m) => { const y0 = m.position.y; tween(1.2, (k) => (m.position.y = y0 - k * 8)).then(() => { scene.remove(m); polaroidAt(m); }); });
  ipucuKartlari.length = 0; $("bekle").classList.remove("odakta");
  if (once === "bekle") { const p0 = rig.pos.clone(); zarfYerles(); const p1 = rig.pos.clone(); rig.pos.copy(p0); kameraGit(p1, new THREE.Vector3(0, 0, 0), 2); }
  else zarfYerles();
  $("zarfYazi").textContent = C.zarf || "";
  dokunmaDinleyici = null;
  if (GL) setTimeout(kartlariKur, 1200);      // anı fotoğrafları zarf beklerken hazırlanır
  else (C.fotograflar || []).forEach((f) => resimKucukAl(f.foto));     // sade sürüm: küçük kopyalar şimdiden
  await bekle(800);
  katman("zarfKatman", true);
  tut.hazir = true;
}

// ── zarfı açmak için mühre basılı tutmak ──
// Basılı tuttukça mühür ısınır, yıldızlar hafifçe içeri çekilir, kamera titrer; erken bırakırsa soğur.
const TUT_SURE = 1.8;
const duzZarf = $("duzZarf");
const tut = { hazir: false, aktif: false, k: 0, isi: 0, t0: 0, sonTitre: 0, bitti: false };
addEventListener("pointerdown", (e) => {
  if (!tut.hazir || tut.bitti || !e.isPrimary) return;
  if (e.target.closest && e.target.closest("button, .panel, #calar, #yukleniyor, .onizleme-uyari")) return;
  tut.aktif = true; tut.t0 = performance.now(); tut.sonTitre = 0;
  $("zarfKatman").classList.add("tutuluyor");
});
function tutBirak(e) {
  if (tut.bitti) { jiroBaslat(); return; }      // iOS eğim izni: 3 Ocak'ta kapıda sorulur; 20.00'yi sayfada bekleyene burada (zaten sorulduysa bir şey yapmaz)
  if (!tut.aktif || (e && !e.isPrimary)) return;
  tut.aktif = false;
  $("zarfKatman").classList.remove("tutuluyor");
  if (performance.now() - tut.t0 < 350) {        // kısa dokunuş: ipucunu hatırlat
    const z = $("zarfYazi"); z.classList.remove("vurgu"); void z.offsetWidth; z.classList.add("vurgu");
    zarfSallan = Math.max(zarfSallan, 0.35);
  }
}
addEventListener("pointerup", tutBirak);
addEventListener("pointercancel", tutBirak);
addEventListener("contextmenu", (e) => tut.hazir && e.preventDefault());
function tutmaIsle(dt, now) {
  if (tut.aktif) {
    tut.k = Math.min(1, tut.k + dt / TUT_SURE);
    if (now - tut.sonTitre > 420 - 260 * tut.k) { tut.sonTitre = now; titre(Math.round(8 + 22 * tut.k)); }
    if (tut.k >= 1) {
      tut.aktif = false; tut.bitti = true; tut.hazir = false;
      $("zarfKatman").classList.remove("tutuluyor");
      zarfAc();
    }
  } else if (!tut.bitti) tut.k = Math.max(0, tut.k - dt * 1.3);
  else tut.k = Math.max(0, tut.k - dt * 0.8);
  // ısı: ilerlemenin yumuşatılmış hali (görsel etkiler bunu kullanır)
  tut.isi += (tut.k * tut.k * (3 - 2 * tut.k) - tut.isi) * Math.min(1, dt * 10);
  if (tut.isi < 0.001) tut.isi = 0;
  if (!GL && duzZarf) duzZarf.style.setProperty("--isi", tut.isi.toFixed(3));
  halkaGuncelle();
}
// Basılı tutma ilerlemesi: mührün çevresinde dolan ince altın halka (HTML/SVG; mührün ekrandaki yerine oturur)
const halka = $("muhurHalka"), halkaDolu = halka && halka.querySelector(".dolu");
const halkaV = new THREE.Vector3(), halkaV2 = new THREE.Vector3();
let halkaGor = false;
function halkaGuncelle() {
  if (!halka) return;
  const gor = asama === "zarf" && !tut.bitti && tut.k > 0.005;
  if (gor !== halkaGor) { halkaGor = gor; halka.classList.toggle("gor", gor); }
  if (!gor) return;
  let x, y, r;
  if (GL && muhur) {
    muhur.getWorldPosition(halkaV); halkaV2.copy(halkaV).project(camera);
    x = (halkaV2.x + 1) / 2 * innerWidth; y = (1 - halkaV2.y) / 2 * innerHeight;
    // mührün yarıçapı (0.49 birim) ekranda kaç piksel: aynı derinlikte yana kaydırılmış bir nokta
    halkaV.addScaledVector(sag, 0.49 * muhur.scale.x).project(camera);
    r = Math.hypot((halkaV.x - halkaV2.x) / 2 * innerWidth, (halkaV.y - halkaV2.y) / 2 * innerHeight);
  } else {
    const m = duzZarf && duzZarf.querySelector(".duz-muhur"), b = m && m.getBoundingClientRect();
    if (!b || !b.width) return;
    x = b.left + b.width / 2; y = b.top + b.height / 2; r = b.width / 2;
  }
  const d = Math.max(64, r * 2 * 1.45);         // parmağın altında kalmasın: mühürden biraz büyük
  halka.style.left = x.toFixed(1) + "px"; halka.style.top = y.toFixed(1) + "px";
  halka.style.width = halka.style.height = d.toFixed(1) + "px";
  halkaDolu.style.strokeDashoffset = (1 - tut.k).toFixed(4);
}
const parlama = $("parlama");
function parlamaYap(a) {
  parlama.style.opacity = a;
  parlama.style.visibility = a > 0.004 ? "visible" : "hidden";
}
async function zarfAc() {
  sesAcilisaHazirla(); akisYaz("anilar", 0);
  bekleyisModu = false; muzikBaslat(C.acilisSarkisi || 1); titre([30, 60, 30]);
  katman("zarfKatman", false);
  asama = "aciliyor";
  if (!GL) {      // sade sürüm: HTML zarf açılır
    duzZarf.classList.add("acik"); $("zarfKatman").classList.add("aciliyor");
    await bekle(2600);
    $("zarfKatman").classList.remove("aciliyor");
    return giris();
  }
  const kh = H * 0.62;
  tween(1.4, (k) => (zs.odak = k));
  tween(6, (k) => (zs.isik = Math.sin(k * Math.PI) * 0.6));
  // 1) mühür kabarır, sonra çözülüp söner (kırılırken altın kıvılcımlar)
  const ms0 = muhur.scale.x;
  await tween(0.35, (k) => muhur.scale.setScalar(ms0 + (1.16 - ms0) * k), cikis);
  titre(25);
  const mp = muhur.getWorldPosition(new THREE.Vector3()); mp.z += 0.3;
  kalpAt(mp, 8);
  piriltiKucuk.patlat((i, b, v) => { b.copy(mp); rastYon(v).multiplyScalar(rnd(1.2, 3.2)); v.z = Math.abs(v.z) * 0.6; }, { omur: 1.3, g: 1.2, boy: 0.9, renk: 0xffd9a0 });
  const iy0 = isiltiMat.uniforms.uYay.value, ig0 = isiltiMat.uniforms.uGuc.value;
  tween(1.6, (k) => { isiltiMat.uniforms.uYay.value = iy0 * (1 - k) + Math.sin(k * Math.PI) * 0.35; isiltiMat.uniforms.uGuc.value = ig0 + (0.8 - ig0) * k + Math.sin(k * Math.PI) * 0.9; });
  tween(0.55, (k) => { muhur.scale.setScalar(1.16 - k * 0.5); muhur.rotation.z = k * 0.5; muhur.material.opacity = 1 - k; }, cikis);
  await bekle(200);
  // 2) kapak açılır; dik konumu geçince mektubun arkasına geçer. Aralıktan içerideki sıcak ışık sızar.
  let gecti = false;
  icIsik.visible = true;
  tween(1.35, (k) => {
    kapak.rotation.x = -Math.PI * k;
    kapakGolge.material.opacity = 0.5 * Math.max(0, 1 - k * 2.2);
    icIsik.material.opacity = Math.max(0, (k - 0.15) / 0.85) * 0.75;
    if (!gecti && k > 0.5) { gecti = true; kapak.position.z = -0.01; kapak.children.forEach((m) => m !== muhur && (m.renderOrder = 2)); }
  });
  await bekle(1050);
  // 3) mektup yükselir: ardından ışık huzmeleri yelpazelenir, ağızdan altın tozu yükselir
  titre([15, 30, 15]);
  kalpAt(new THREE.Vector3(0, H * 0.4, 0.5), 16);
  zarf.updateMatrixWorld();
  const agiz = zarf.localToWorld(new THREE.Vector3(0, H * 0.32, 0.1));
  piriltiBuyuk.patlat((i, b, v) => {
    b.set(agiz.x + rnd(-W * 0.42, W * 0.42), agiz.y + rnd(-0.1, 0.15), agiz.z + rnd(-0.05, 0.25));
    v.set((b.x - agiz.x) * rnd(0.3, 0.9), rnd(1.6, 4.4), rnd(0, 1.2));
  }, { omur: 2.6, g: 0.9, boy: 1, renk: 0xffd49a, adet: 200 });
  huzme.visible = true; mektupIsik.visible = true;
  tween(2.2, (k) => {
    huzme.material.opacity = Math.min(1, k * 1.8) * 0.9;
    huzme.scale.set(W * (1.2 + k * 0.9), H * (0.4 + k * 2.1), 1);
    mektupIsik.material.opacity = Math.min(1, k * 1.4) * 0.55;
  }, cikis, "huzme");
  await tween(1.7, (k) => { mektupKart.position.y = -0.04 + k * H * 1.0; mektupKart.rotation.z = Math.sin(k * Math.PI) * 0.035; }, cikis);
  // 4) mektup öne, zarfın önüne gelir; huzmeler hafifçe geri çekilir
  mektupKart.renderOrder = 8; mektupIsik.renderOrder = 7.5;
  const ho0 = huzme.material.opacity;
  const mo0 = mektupIsik.material.opacity;
  tween(1.9, (k) => { huzme.material.opacity = ho0 * (1 - k * 0.55); mektupIsik.material.opacity = mo0 * (1 - k * 0.45); }, yumusak, "huzme");
  await tween(1.2, (k) => {
    mektupKart.position.z = 0.01 + k * 1.1;
    mektupKart.position.y = -0.04 + H * (1 - k * 0.55);
    mektupKart.scale.setScalar(1 + k * 0.06);
  });
  await bekle(700);
  // 5) mektubun içinden yıldızlara: önce hızlanan, sonra yavaşlayan, hafifçe yatarak bir dalış
  const kz = mektupKart.getWorldPosition(new THREE.Vector3());
  const p0 = rig.pos.clone(), l0 = rig.look.clone();
  const yol = new THREE.CatmullRomCurve3([p0, new THREE.Vector3(kz.x, kz.y, kz.z + 2.2), new THREE.Vector3(kz.x * 0.5, kz.y * 0.5, kz.z - 6), new THREE.Vector3(0, 0, -26)]);
  const l1 = new THREE.Vector3(0, 0, -60);
  const hiz = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  const hu0 = huzme.material.opacity;
  cizgiler.visible = true;
  await tween(3.8, (k) => {
    yol.getPointAt(k, rig.pos);
    rig.look.lerpVectors(kz, l1, Math.min(1, k * 1.6));
    if (k < 0.12) rig.look.lerp(l0, 1 - k / 0.12);
    const s = Math.pow(Math.sin(k * Math.PI), 2);
    rig.fov = 60 + s * 34;
    rig.roll = AZ_HAREKET ? 0 : Math.sin(k * Math.PI) * Math.sin(k * Math.PI * 2) * 0.22;     // yatıp doğrulur
    czMat.uniforms.uGuc.value = s;
    yMat.uniforms.uParla.value = 1 + s * 0.9;
    if (huzme.visible) huzme.material.opacity = hu0 * Math.max(0, 1 - k * 3);
    // mektuba değerken yumuşak bir ışık; geçince zarf kaybolur
    const f = Math.max(0, 1 - Math.abs(rig.pos.z - kz.z) / 3.2);
    parlamaYap(f * f * 0.95);
    if (zarf.visible && rig.pos.z < kz.z - 0.25) zarf.visible = false;
  }, hiz);
  rig.roll = 0;
  cizgiler.visible = false; parlamaYap(0); yMat.uniforms.uParla.value = 1;
  zarfAt();
  giris();
}

// ───────────── 3) giriş ─────────────
async function giris() {
  asama = "giris";
  const k = $("girisSatirlar");
  (C.giris || []).forEach((s) => { const p = document.createElement("p"); p.textContent = s; k.append(p); });
  katman("girisKatman", true);
  const sure = (C.giris || []).length * 3 + 2;
  kameraGit(new THREE.Vector3(0, 0, -34), new THREE.Vector3(0, 0, -70), sure, (x) => x);
  for (const p of k.children) { await bekle(700); p.classList.add("gor"); await bekle(2300); }
  await bekle(1800);
  katman("girisKatman", false);
  await bekle(600);
  anilarBaslat();
}

// ───────────── 4) anılar ─────────────
const anilarKart = [];
let anilarTus = null;   // bilgisayarda ok tuşlarıyla gezinme
addEventListener("keydown", (e) => {
  if (asama !== "anilar" || !anilarTus || !e.target.closest || e.target.closest("input, .panel")) return;
  if ((e.key === " " || e.key === "Enter") && e.target.closest("button")) return;   // odaktaki düğmenin kendi işi
  if (["ArrowRight", " ", "Enter"].includes(e.key)) anilarTus(1);
  else if (e.key === "ArrowLeft") anilarTus(-1);
});
let yenidenYerles = null;
// i. anı kartının derinliği. Mektup ve final kameraları son kartın biraz ötesine bakar; kartlar yüklenmeden
// (ana ekrandan mektup) ya da hiç fotoğraf yokken de aynı yer bulunur.
const kartZ = (i) => -52 - i * 17;
const sonKartZ = () => kartZ(Math.max(0, (C.fotograflar || []).length - 1));
let anilarOturum = 0;
// Kartlar bir kez kurulur (zarf beklerken önceden: doruk anında bekleme olmasın)
let kartlarSoz = null;
const kartlariKur = () => (kartlarSoz ||= kartlariYap());
async function kartlariYap() {
  for (const [i, f] of (C.fotograflar || []).entries()) {
    // mühre basılı tutulurken ve uçuş sırasında kart üretme (o anlar takılmasın); giriş cümlelerinde devam eder
    while (tut.aktif || asama === "aciliyor") await bekle(120);
    const m = await polaroidYap(f);
    m.visible = false;
    renderer.initTexture && renderer.initTexture(m.material[4].map);    // GPU'ya şimdiden yükle
    await bekle(60);
    const p = new THREE.Vector3(Math.sin(i * 1.7) * 2.8, Math.cos(i * 1.1) * 1.3, kartZ(i));
    m.position.copy(p);
    m.userData = { ev: p.clone(), rotY: -Math.sin(i * 1.7) * 0.35, rotZ: rnd(-0.1, 0.1), faz: Math.random() * 6, parlak: 0.6 };
    m.rotation.set(0, m.userData.rotY, m.userData.rotZ);
    scene.add(m); anilarKart.push(m);
  }
}
async function anilar(evden = false, bas = 0) {
  asama = "anilar"; anilarEvden = evden;
  await kartlariKur();
  // yol yanar gibi: kartlar yakından uzağa sırayla belirir
  anilarKart.forEach((m, i) => {
    const u = m.userData; u.odak = false; m.visible = true;
    m.position.x = u.ev.x; m.position.z = u.ev.z; m.rotation.y = u.rotY; m.rotation.z = u.rotZ;
    if (AZ_HAREKET) { m.scale.setScalar(1); return; }
    m.scale.setScalar(0.01);
    setTimeout(() => tween(1.1, (k) => m.scale.setScalar(0.01 + 0.99 * k), cikis), (evden ? 150 : 350) * Math.max(0, i - bas));
  });
  $("fotoIpucu").style.opacity = "";
  $("evDonBtn").classList.toggle("gizli", !evden);
  katman("fotoKatman", true);
  let sira = -1, mesgul = false, yerlesBekliyor = false;
  const oturum = ++anilarOturum, canli = () => oturum === anilarOturum && asama === "anilar";
  const git = async (yeni) => {
    if (mesgul || yeni < 0 || !canli()) return;
    if (yeni >= anilarKart.length) { dokunmaDinleyici = null; katman("fotoKatman", false); evden ? ev() : mektup(); return; }
    mesgul = true;
    const eski = anilarKart[sira];
    const m = anilarKart[yeni], p = m.userData.ev;
    const yonX = eski ? Math.sign(p.x - eski.userData.ev.x) || (yeni > sira ? 1 : -1) : 0;
    if (eski) {
      // eski kart, kameranın yolundan bir kapı kanadı gibi yana açılır (kamera içinden geçmesin)
      const eu = eski.userData; eu.odak = false;
      const r0 = eski.rotation.y, r1 = eski.rotation.z, x0 = eski.position.x, z0 = eski.position.z;
      const ileri = yeni > sira, x1 = eu.ev.x - (ileri ? yonX * 2.3 : 0), z1 = eu.ev.z - (ileri ? 0.8 : 0), ry1 = ileri ? -yonX * 0.75 : eu.rotY;
      tween(1.6, (k) => { eski.position.x = x0 + (x1 - x0) * k; eski.position.z = z0 + (z1 - z0) * k; eski.rotation.y = r0 + (ry1 - r0) * k; eski.rotation.z = r1 + (eu.rotZ - r1) * k; });
    }
    sira = yeni;
    if (!evden) akisYaz("anilar", sira);
    if (m.position.x !== p.x || m.position.z !== p.z) { const x0 = m.position.x, z0 = m.position.z; tween(1.8, (k) => { m.position.x = x0 + (p.x - x0) * k; m.position.z = z0 + (p.z - z0) * k; }); }
    $("fotoSira").textContent = `${String(sira + 1).padStart(2, "0")} / ${String(anilarKart.length).padStart(2, "0")}`;
    const d = sigdir(PW * 1.25, PH * 1.32);
    const r0 = m.rotation.y, z0 = m.rotation.z;
    tween(2.2, (k) => { m.rotation.y = r0 * (1 - k); m.rotation.z = z0 * (1 - k); });
    await kameraGit(new THREE.Vector3(p.x * 0.85, p.y * 0.85 - 0.12, p.z + d), new THREE.Vector3(p.x, p.y - 0.12, p.z), sira === 0 ? 3 : 2.4, yumusak, 0.45,
      { yatis: -yonX * 0.07, onden: true });
    mesgul = false;
    if (!canli()) return;          // bu arada ana ekrana dönüldüyse (ya da anılar yeniden açıldıysa) eski geçiş burada biter
    m.userData.odak = true; m.add(hale);
    // varınca kartın çevresinden birkaç altın pırıltı süzülür
    m.updateMatrixWorld();
    const ks = new THREE.Vector3();
    piriltiKucuk.patlat((i, b, v) => {
      const t = Math.random() * 2 * (PW + PH);
      if (t < PW) ks.set(t - PW / 2, PH / 2, 0.05); else if (t < PW + PH) ks.set(PW / 2, t - PW - PH / 2, 0.05);
      else if (t < 2 * PW + PH) ks.set(t - PW - PH - PW / 2, -PH / 2, 0.05); else ks.set(-PW / 2, t - 2 * PW - PH - PH / 2, 0.05);
      b.copy(ks); m.localToWorld(b);
      v.set(ks.x * rnd(0.3, 0.9), ks.y * rnd(0.2, 0.6), rnd(0.2, 0.8));
    }, { omur: 1.8, g: -0.3, boy: 0.75, renk: 0xffe2b8, adet: 36 });
    if (sira > 1) $("fotoIpucu").style.opacity = 0;
    if (yerlesBekliyor) { yerlesBekliyor = false; yenidenYerles(); }   // geçiş sırasında ekran döndüyse
  };
  dokunmaDinleyici = ({ kaydir }) => git(kaydir > 0 ? sira - 1 : sira + 1);
  anilarTus = (d) => git(sira + d);
  // geri hareketi (tarayıcı): bir önceki fotoğraf; ilkindeyse ana ekrandan açıldıysa ana ekrana döner
  anilarGeri = () => { if (sira > 0) git(sira - 1); else if (evden && !mesgul) { katman("fotoKatman", false); ev(); } };
  yenidenYerles = () => {
    const m = anilarKart[sira]; if (!m) return;
    if (mesgul) { yerlesBekliyor = true; return; }
    const p = m.userData.ev, d = sigdir(PW * 1.25, PH * 1.32);
    kameraGit(new THREE.Vector3(p.x * 0.85, p.y * 0.85 - 0.12, p.z + d), new THREE.Vector3(p.x, p.y - 0.12, p.z), 0.6);
  };
  git(Math.min(bas, anilarKart.length - 1));
}

let anilarGeri = null;
const anilarBaslat = (evden, bas = 0) => (GL ? anilar(evden, bas) : duzAnilar(evden, bas));
// sade sürüm: fotoğraflar alt alta, kaydırarak
function duzAnilar(evden = false, bas = 0) {
  asama = "anilar"; anilarGeri = evden ? () => { katman("duzAnilar", false); ev(); } : null;
  if (!evden) akisYaz("anilar", bas);
  const k = $("duzAnilar"), l = $("duzListe");
  if (!l.children.length) {
    for (const f of C.fotograflar || []) {
      const e = document.createElement("figure"); e.className = "duz-polaroid";
      e.innerHTML = `<img alt="" decoding="async" loading="lazy"><figcaption><span></span><small></small></figcaption>`;
      resimKoy(e.querySelector("img"), f.foto); e.querySelector("span").textContent = f.not || ""; e.querySelector("small").textContent = f.tarih || "";
      l.append(e);
    }
  }
  const b = $("duzDevam");
  b.textContent = evden ? Y("evGeri") : Y("mektupDevam");
  b.onclick = () => { katman("duzAnilar", false); evden ? ev() : mektup(); };
  $("evDonBtn").classList.toggle("gizli", !evden);
  k.scrollTop = 0;
  katman("duzAnilar", true);
  if (bas > 0 && l.children[bas]) requestAnimationFrame(() => l.children[bas].scrollIntoView({ block: "center" }));
}

// ───────────── 5) mektup ─────────────
// Kendi hızında: her dokunuşta (ya da aşağı kaydırdıkça) bir paragraf belirir. Zamanlayıcı yok.
// evden: true → ana ekrandan açıldı (hepsi hemen görünür, "devam" ana ekrana döner)
let mektupIleri = null;
let mektupEvden = false;
async function mektup(evden = false) {
  asama = "mektup"; mektupEvden = evden;
  if (!evden) akisYaz("mektup");
  if (C.mektupSarkisi && istenen) muzikBaslat(C.mektupSarkisi, 3000);
  if (GL) { const z = sonKartZ(); kameraGit(new THREE.Vector3(0, 6, z - 4), new THREE.Vector3(0, 0, z - 60), evden ? 2.5 : 4); }
  const m = $("mektupMetin"), mk = $("mektup"), ipucu = $("mektupIpucu"), b = $("devam"), dinle = $("dinleBtn");
  m.innerHTML = ""; b.classList.remove("gor"); dinle.classList.remove("gor"); ipucu.classList.remove("gor");
  (C.mektup || []).forEach((s) => { const p = document.createElement("p"); p.textContent = s; m.append(p); });
  if (C.imza) { const imza = document.createElement("p"); imza.className = "imza"; imza.textContent = C.imza; m.append(imza); }
  const ps = [...m.children];
  let i = 0, son = 0;
  const bitti = () => {
    ipucu.classList.remove("gor"); b.classList.add("gor");
    if (C.sesliMektup) dinle.classList.add("gor");
    if (!evden) setTimeout(() => mk.scrollTo({ top: mk.scrollHeight, behavior: "smooth" }), 400);   // düğmeler görünsün
  };
  const ac = (n) => {          // n. paragrafa kadar göster (imza son paragrafla birlikte gelir)
    while (i <= n && i < ps.length) ps[i++].classList.add("gor");
    if (i === ps.length - 1 && ps[i].classList.contains("imza")) ps[i++].classList.add("gor");
    if (i >= ps.length) bitti();
  };
  mektupIleri = (kaydir = true) => {
    if (i >= ps.length || asama !== "mektup") return;
    const now = performance.now(); if (now - son < 300) return; son = now;
    ac(i);
    const p = ps[Math.min(i, ps.length) - 1];
    if (kaydir && p) mk.scrollTo({ top: Math.max(0, p.offsetTop + p.offsetHeight - mk.clientHeight + 40), behavior: "smooth" });
  };
  b.textContent = evden ? Y("evGeri") : Y("mektupDevam");
  b.onclick = () => { b.onclick = null; sesliDurdur(); katman("mektupKatman", false); evden ? ev() : final(); };
  mk.scrollTop = 0;
  if (!evden) await bekle(1600);
  katman("mektupKatman", true);
  if (evden) return ac(ps.length);
  await bekle(1000);
  ac(0);
  ipucu.textContent = Y("mektupDokun");
  setTimeout(() => i < ps.length && asama === "mektup" && ipucu.classList.add("gor"), 1800);
}
{
  // Kağıdın kendisi de, altındaki "devam etmek için dokun" yazısı ve boşluk da ilerletir (düğmeler hariç).
  // Parmak kaydırdıysa (12 px'ten fazla) ilerlemez: kaydırmak paragraf açmasın.
  // (Katman dokunuşları geçirir, boşluğa dokunuş tuvale düşer: bu yüzden pencere düzeyinde dinlenir.)
  const mk = $("mektup"), mkK = $("mektupKatman"); let b0 = null;
  const disari = (e) => !e.target.closest || e.target.closest("button, a, input, .panel, #calar, #gelecekBtn, .onizleme-uyari");
  addEventListener("pointerdown", (e) => { b0 = e.isPrimary && asama === "mektup" && !disari(e) ? { x: e.clientX, y: e.clientY } : null; });
  addEventListener("pointercancel", () => (b0 = null));
  addEventListener("pointerup", (e) => {
    const b = b0; b0 = null;
    if (!b || asama !== "mektup" || mkK.classList.contains("gizli") || disari(e)) return;
    if (Math.abs(e.clientY - b.y) < 12 && Math.abs(e.clientX - b.x) < 12) mektupIleri && mektupIleri();
  });
  // aşağı kaydırdıkça görünür alana giren paragraflar belirir
  mk.addEventListener("scroll", () => {
    if (!mektupIleri) return;
    const alt = mk.scrollTop + mk.clientHeight * 0.88;
    const gizli = mk.querySelector("#mektupMetin p:not(.gor)");
    if (gizli && gizli.offsetTop < alt) mektupIleri(false);
  }, { passive: true });
  // kaydırılacak yer yoksa tekerlek de ilerletir (bilgisayarda)
  mk.addEventListener("wheel", (e) => { if (e.deltaY > 0 && mk.scrollTop + mk.clientHeight >= mk.scrollHeight - 2) mektupIleri && mektupIleri(); }, { passive: true });
  addEventListener("keydown", (e) => { if (asama === "mektup" && [" ", "Enter", "ArrowDown", "PageDown"].includes(e.key) && !(e.target.closest && e.target.closest("button"))) { mektupIleri && mektupIleri(); } });
}
// Sesli mektup: müzik %15'e iner, kayıt çalar, bitince müzik geri gelir.
let sesli = null;
function sesliDurdur() { if (sesli && !sesli.paused) sesli.pause(); }
function sesliBitti() {
  $("dinleBtn").classList.remove("caliyor"); $("dinleYazi").textContent = Y("sesliDinle");
  if (kisik !== 1) { kisik = 1; if (istenen) sesTween(simdiki(), hedefSes(), 1500); }
}
$("dinleBtn").onclick = () => {
  if (!C.sesliMektup) return;
  if (!sesli) {
    sesli = new Audio(C.sesliMektup); sesli.preload = "auto";
    sesli.addEventListener("ended", sesliBitti); sesli.addEventListener("pause", sesliBitti);
    sesli.addEventListener("error", () => { sesliBitti(); $("dinleBtn").classList.remove("gor"); });
  }
  if (!sesli.paused) return sesli.pause();
  sesKur();
  kisik = 0.15; if (istenen) sesTween(simdiki(), hedefSes(), 900);
  $("dinleBtn").classList.add("caliyor"); $("dinleYazi").textContent = Y("sesliDur");
  sesli.play().catch(sesliBitti);
};

// ───────────── 6) final: yıldızlar kalp olur ─────────────
const kalpIsik = new THREE.Sprite(new THREE.SpriteMaterial({ map: yumusakNokta, color: 0xff6f8f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
// kalp atışı: iki vuruş, sonra sessizlik
let finalCerceve = null;     // telefon finalde döndürülürse kalp ekrana yeniden sığdırılır
function finalSigdir() {
  if (!finalCerceve) return;
  const { merkez, S } = finalCerceve, t = tanYari();
  const d = Math.max(S / (2 * t * camera.aspect * 0.42), S / (2 * t * 0.36));
  kameraGit(new THREE.Vector3(merkez.x, merkez.y, merkez.z + d), merkez, 0.8);
}
const nabiz = (t) => { const f = (t / 1.15) % 1; return Math.exp(-Math.pow((f - 0.04) * 14, 2)) + 0.6 * Math.exp(-Math.pow((f - 0.25) * 14, 2)); };
async function final(evden = false) {
  asama = "final"; finalEvden = evden;
  if (!evden) akisYaz("final");
  $("evDonBtn").classList.toggle("gizli", !evden);
  katman("mektupKatman", false);
  if (C.finalSarkisi && istenen) muzikBaslat(C.finalSarkisi, 3500);
  const o = ++finalOturum, canli = () => o === finalOturum && asama === "final";
  if (GL) await finalKalp(evden, canli);
  else await bekle(1500);
  if (!canli()) return;        // bu arada ana ekrana dönüldü
  finalYazilari(evden);
}
let finalOturum = 0, finalEvden = false;
// ana ekrandan açılan finalden dönüş: kalp yeniden yıldızlara dağılır
function finalKapat() {
  finalOturum++; finalCerceve = null;
  clearTimeout(finalIpucuZaman); $("finalIpucu").classList.remove("gor");
  if (!GL) return;
  tween(2.4, (k) => (yMat.uniforms.uMorf.value = Math.min(yMat.uniforms.uMorf.value, 1 - k)), yumusak, "morf")
    .then(() => { if (asama !== "final") { scene.remove(kalpIsik); yMat.uniforms.uNabiz.value = 0; } });
}
async function finalKalp(evden = false, canli = () => true) {
  const sonZ = sonKartZ();
  const kamP = new THREE.Vector3(0, 0, sonZ - 30), merkez = new THREE.Vector3(0, 0, sonZ - 100);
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
  yMat.uniforms.uKM.value.set(merkez.x, merkez.y + gor * 0.06, merkez.z);
  kalpIsik.position.set(merkez.x, merkez.y + gor * 0.06, merkez.z - 4);
  kalpIsik.scale.set(S * 3.4, S * 3.2, 1);
  scene.add(kalpIsik);
  finalCerceve = { merkez, S };
  // geride kalan anı kartları bir daha görünmez (finalden çıkış yalnız sayfayı yenileyerek): GPU dokuları bırakılır
  // (ana ekrandan izlenen finalde kartlar kalır: anılar yeniden açılabilir)
  const geride = evden ? [] : anilarKart.filter((m) => m.position.z > kamP.z + 2);
  if (geride.length) { scene.remove(...geride); geride.forEach(polaroidAt); }
  for (let i = anilarKart.length - 1; i >= 0; i--) if (geride.includes(anilarKart[i])) anilarKart.splice(i, 1);
  // kamera daha yerine oturmadan yıldızlar toplanmaya başlar; kalp tamamlanırken ilk büyük atış ve pırıltı, sonra yazı
  kameraGit(kamP, merkez, 3.2);
  await bekle(1700);
  if (!canli()) return;
  const m0 = yMat.uniforms.uMorf.value;
  tween(5.2, (k) => (yMat.uniforms.uMorf.value = m0 + (1 - m0) * k), (k) => k * k * (3 - 2 * k), "morf");
  await bekle(3750);
  if (!canli()) return;
  kalpDoruk();
  await bekle(550);
}
let kalpVurus = 0;     // ek atış (doruk anı ve kalbe varan her kalp): döngüde söner
function kalpDoruk() {
  if (!finalCerceve) return;
  const { S } = finalCerceve, km = yMat.uniforms.uKM.value;
  kalpVurus = 1.6; titre([50, 90, 35]);
  piriltiBuyuk.patlat((i, b, v) => {
    let t;     // çukur ve uç noktalarında parametre yavaşlar: oralarda yığılıp "damla" gibi akmasın
    do t = Math.random() * Math.PI * 2; while (Math.abs(Math.sin(t)) < 0.35 && Math.random() < 0.75);
    const x = (16 * Math.pow(Math.sin(t), 3)) / 17, y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
    b.set(km.x + x * S, km.y + y * S, km.z + rnd(-1.5, 1.5));
    v.set(x, y + 0.3, rnd(-0.2, 0.6)).normalize().multiplyScalar(S * rnd(0.15, 0.6));
  }, { omur: 3.6, g: -S * 0.03, boy: 6.5, renk: 0xffd690 });
}
// finalde dokununca: kalpler kalbe uçar, varınca kalp atar (bekleyiş sayacına eklenmez: finalAlt "beklerken" der)
let finalIpucuZaman = 0;
function finalDokun(bas) {
  if (!finalCerceve) return;
  kalpGonder(bas, yMat.uniforms.uKM.value, 3, () => {
    kalpVurus = Math.max(kalpVurus, 0.9); titre(18);
    const { S } = finalCerceve, km = yMat.uniforms.uKM.value;
    piriltiKucuk.patlat((i, b, v) => { b.set(km.x + rnd(-0.3, 0.3) * S, km.y + rnd(-0.2, 0.35) * S, km.z + 2); rastYon(v).multiplyScalar(S * rnd(0.08, 0.3)); }, { omur: 1.6, g: S * 0.03, boy: 3.4, renk: 0xffc0cc });
  });
  clearTimeout(finalIpucuZaman); $("finalIpucu").classList.remove("gor");
}
// 31 Aralık "kalpleri yakala" oyunu bittiyse (oyunlar.js bitenleri saklar) yakalanan kalpler de sayılır:
// oyun ancak hedef sayıya ulaşınca biter, yani tam o kadar kalp.
function oyunKalpleri() {
  const o = (C.oyunlar || {}).kalpler;
  if (!o) return 0;
  try { const b = JSON.parse(kayitOku(ON + "3ocak-oyun") || "[]"); return Array.isArray(b) && b.includes("kalpler") ? Math.max(3, o.hedef || 15) : 0; } catch (e) { return 0; }
}
function finalYazilari(evden = false) {
  $("finalYazi").textContent = C.final || "";
  const sayi = toplam + oyunKalpleri();
  $("finalAlt").textContent = sayi > 0 ? String(C.finalKalp || "").replace("{sayi}", sayi) : "";
  katman("finalKatman", true);
  titre([40, 80, 40, 80, 120]);
  const yagmur = () => {
    if (asama !== "final") return;
    if (document.hidden) return setTimeout(yagmur, 1000);     // arkadayken kalp biriktirme (dönünce 200 kalp birden yağmasın)
    if (!GL) { cssKalp(rnd(0, innerWidth), rnd(innerHeight * 0.1, innerHeight * 0.9), 2); return setTimeout(yagmur, 900); }
    const ileri = new THREE.Vector3(); camera.getWorldDirection(ileri);
    const o = camera.position.clone().addScaledVector(ileri, 9);
    const gen = 2 * 9 * tanYari() * camera.aspect;
    kalpAt(o.add(new THREE.Vector3(rnd(-gen / 2, gen / 2), 2 * 9 * tanYari() * 0.6, rnd(-2, 2))), 1, "yagmur");
    setTimeout(yagmur, 420);
  };
  setTimeout(yagmur, GL ? 1400 : 0);        // doruk pırıltısı bir an yalnız kalsın
  // bir süre sonra: "kalbe dokun" ipucu (ilk dokunuşta kaybolur)
  const ip = $("finalIpucu"); ip.textContent = Y("finalDokun");
  if (GL && ip.textContent) finalIpucuZaman = setTimeout(() => asama === "final" && ip.classList.add("gor"), 6500);
  const tk = $("tekrar"); tk.textContent = Y("bastanIzle"); delete tk.dataset.emin;
  tk.onclick = bastanOnayli(tk); tk.classList.toggle("gizli", evden);
  $("evDonBtn").classList.toggle("gizli", !evden);
  if (window.OYUN && OYUN.kuponSayisi()) { const kb = $("kuponlar"); kb.classList.remove("gizli"); kb.onclick = OYUN.kuponlariGoster; }
  gelecekGoster($("finalKatman"));
  kayitYaz(FINAL_ANAHTAR, "1");     // bir dahaki ziyarette ana ekran açılır
  akisSil();                        // hikâye tamamlandı: "kaldığın yerden" artık sorulmaz
  dokunmaDinleyici = () => {};
}

// ───────────── 7) ana ekran (final bir kez görüldükten sonraki ziyaretler) ─────────────
const EV_POS = new THREE.Vector3(0, 26, -70), EV_LOOK = new THREE.Vector3(0, 34, -200);
let evKuruldu = false;
function ev() {
  const ilk = !evKuruldu;
  if (asama === "final") finalKapat();
  asama = "ev"; anilarGeri = null; bekleyisModu = false; dokunmaDinleyici = null; mektupIleri = null;
  ["fotoKatman", "mektupKatman", "finalKatman", "girisKatman", "zarfKatman", "bekle", "duzAnilar"].forEach((k) => $(k) && katman(k, false));
  $("evDonBtn").classList.add("gizli");
  if (GL) { if (ilk) { rig.pos.copy(EV_POS); rig.look.copy(EV_LOOK); } else kameraGit(EV_POS, EV_LOOK, 3, yumusak, 2); }
  if (ilk) {
    evKuruldu = true;
    $("evBaslik").textContent = C.hitap || "";
    $("evAlt").textContent = Y("evAlt");
    const menu = $("evMenu"), oy = $("evOyunlar");
    const sec = [
      ["💌", "evMektup", () => { katman("evKatman", false); jiroBaslat(); mektup(true); }],
      ["📷", "evAnilar", () => { katman("evKatman", false); jiroBaslat(); anilarBaslat(true); }],
    ];
    if (Y("evFinal")) sec.push(["💖", "evFinal", () => { katman("evKatman", false); jiroBaslat(); final(true); }]);
    if (window.OYUN) sec.push(["🎟️", "evKuponlar", () => OYUN.kuponlariGoster()]);
    if (window.OYUN && liste.length) sec.push(["🎵", "evSarkilar", sarkiListesiAc]);
    if (window.OYUN && Object.keys(C.oyunlar || {}).length) sec.push(["✨", "evOyunlar", () => {
      if (!oy.dataset.kuruldu) { oy.dataset.kuruldu = 1; OYUN.gunleriCiz(simdi, oy); }
      oy.hidden = !oy.hidden;
    }]);
    sec.forEach(([ikon, y, f]) => {
      const b = document.createElement("button"); b.className = "ev-btn"; b.type = "button";
      b.innerHTML = `<span class="ev-ikon"></span><span class="ev-ad"></span>`;
      b.firstChild.textContent = ikon; b.lastChild.textContent = Y(y);
      b.onclick = () => { titre(8); geriKur(); f(); };
      menu.append(b);
    });
    $("evBastan").textContent = Y("bastanIzle");
    $("evBastan").onclick = bastanOnayli($("evBastan"));
    $("evDonBtn").textContent = Y("evDon");
    $("evDonBtn").onclick = () => { if (asama === "anilar" || (asama === "final" && finalEvden)) { katman("fotoKatman", false); katman("duzAnilar", false); ev(); } };
  }
  if (ilk) { zarflarKur(); birlikteYaz(); }
  gelecekGoster($("evKatman"));
  katman("evKatman", true);
  // Anılar açılınca fotoğraflar beklenmesin (büyük JPG'lerde boş ekran kalmasın): ana ekrandayken arkada hazırlanır
  if (GL && ilk) setTimeout(() => asama === "ev" && kartlariKur(), 2500);
}

// ───────────── geleceğe mektup (belli bir tarihte açılır) ─────────────
const GM = C.gelecekMektup || {};
const gmZaman = GM.tarih ? new Date(String(GM.tarih).length <= 10 ? GM.tarih + "T00:00:00+03:00" : GM.tarih).getTime() : NaN;
const gmVar = !isNaN(gmZaman) && (GM.metin || []).some((x) => String(x).trim());
const tarihYaz = (ms) => new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });
// "3 Ocak 2028" → "3 Ocak 2028'de" (sayının okunuşuna göre -de/-da/-te/-ta)
function bulunmaEki(s) {
  const n = (String(s).match(/(\d+)\D*$/) || [])[1];
  if (!n) return s;
  let ek;
  if (/000$/.test(n) || /00$/.test(n)) ek = "de";                       // bin, yüz
  else if (n.endsWith("0")) ek = { 1: "da", 2: "de", 3: "da", 4: "ta", 5: "de", 6: "ta", 7: "te", 8: "de", 9: "da" }[n[n.length - 2]];
  else ek = { 1: "de", 2: "de", 3: "te", 4: "te", 5: "te", 6: "da", 7: "de", 8: "de", 9: "da" }[n[n.length - 1]];
  return `${s}'${ek}`;
}
function gelecekGoster(kutu) {
  const b = $("gelecekBtn");
  if (!gmVar || !kutu) return;
  kutu.append(b); b.classList.remove("gizli");
  const acik = simdi() >= gmZaman;
  b.classList.toggle("kilit", !acik);
  b.querySelector(".gelecek-ikon").textContent = acik ? "💌" : "🔒";
  b.querySelector(".gelecek-ad").textContent = acik ? Y("gelecekAcik") : Y("gelecekKilitli", { tarih: bulunmaEki(tarihYaz(gmZaman)) });
}
$("gelecekBtn").onclick = (e) => {
  const b = e.currentTarget;
  if (simdi() < gmZaman) {
    b.classList.remove("sallan"); void b.offsetWidth; b.classList.add("sallan"); titre([15, 40, 15]);
    return notGoster(Y("gelecekErken"));
  }
  mektupPanelAc(tarihYaz(gmZaman), [GM.baslik, ...(GM.metin || [])]);
};
// geleceğe mektup ve "şu an aç" zarfları aynı kâğıt paneli kullanır (geri hareketi ve dışarı dokunma zaten bağlı)
function mektupPanelAc(ust, satirlar) {
  const m = $("gelecekMetin"); m.innerHTML = "";
  satirlar.filter((x) => String(x || "").trim()).forEach((x) => {
    const p = document.createElement("p"); p.textContent = x; p.className = "gor"; m.append(p);
  });
  $("gelecekTarih").textContent = ust || "";
  $("gelecekKatman").classList.remove("gizli");
  $("gelecekKatman").querySelector(".mektup").scrollTop = 0;
}
const gelecekKapat = () => $("gelecekKatman").classList.add("gizli");
$("gelecekKapat").onclick = gelecekKapat;
$("gelecekKatman").addEventListener("click", (e) => e.target === e.currentTarget && gelecekKapat());

// ───────────── "şu an aç" zarfları (ana ekranda; liste boşsa hiç görünmez) ─────────────
const ZARF_ANAHTAR = ON + "3ocak-zarflar";
const zarfAdi = (z, i) => String(z.baslik || "").trim() || "#" + (i + 1);
const ZARFLAR = (Array.isArray(C.acZarflari) ? C.acZarflari : []).filter((z) => z && (z.metin || []).some((x) => String(x).trim()));
const acilanZarflar = () => { try { const a = JSON.parse(kayitOku(ZARF_ANAHTAR) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
function zarflarKur() {
  if (!ZARFLAR.length) return;
  const sira = $("evZarfSira"), acilan = acilanZarflar();
  $("evZarflarBaslik").textContent = Y("evZarflar");
  $("evZarflarBaslik").hidden = !Y("evZarflar");
  ZARFLAR.forEach((z, i) => {
    const ad = zarfAdi(z, i);
    const b = document.createElement("button"); b.type = "button"; b.className = "ev-zarf";
    b.innerHTML = `<span class="ev-zarf-ikon"></span><span class="ev-zarf-ad"></span>`;
    b.firstChild.textContent = z.ikon || "✉️"; b.lastChild.textContent = String(z.baslik || "").trim() || "✉️";
    const isaretle = (acik) => {
      b.classList.toggle("yeni", !acik);
      b.setAttribute("aria-label", acik && Y("zarfAcildi") ? `${b.lastChild.textContent} · ${Y("zarfAcildi")}` : b.lastChild.textContent);
    };
    isaretle(acilan.includes(ad));
    b.onclick = () => {
      titre(8);
      const a = acilanZarflar(); if (!a.includes(ad)) { a.push(ad); kayitYaz(ZARF_ANAHTAR, JSON.stringify(a)); }
      isaretle(true);
      mektupPanelAc(z.ikon || "", [z.baslik, ...(z.metin || [])]);
    };
    sira.append(b);
  });
  $("evZarflar").hidden = false; $("evKatman").classList.add("ev-ekli");
}

// ───────────── birlikte sayacı (ana ekranda başlığın altında; tarih boşsa görünmez) ─────────────
const BR = C.birlikte || {};
const brBas = (() => { const m = String(BR.tarih || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? [+m[1], +m[2], +m[3]] : null; })();
function birlikteSure() {
  const t = new Date(simdi() + 3 * 3600e3);                 // İstanbul'un bugünü (UTC+3, yaz saati yok)
  const [ty, tm, td] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()], [sy, sm, sd] = brBas;
  const gun = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1, sd)) / 864e5);
  // tam ay sayısı, sonra son "ay dönümünden" (31'i olmayan ayda ayın son günü) bu yana geçen gün
  const ay = (ty - sy) * 12 + (tm - sm) - (td < sd ? 1 : 0);
  const ayGunu = new Date(Date.UTC(sy, sm + ay, 0)).getUTCDate();
  const g = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(sy, sm - 1 + ay, Math.min(sd, ayGunu))) / 864e5);
  const y = Math.floor(ay / 12), a = ay % 12;
  const bir = (C.yazilar || {}).birlikteBirimler || ["yıl", "ay", "gün"];
  const sure = [[y, bir[0]], [a, bir[1]], [g, bir[2]]].filter(([n]) => n > 0).map(([n, b]) => `${n} ${b || ""}`.trim()).join(" ") || `0 ${bir[2] || ""}`.trim();
  return { gun, sure };
}
let brGun = null;
function birlikteYaz() {
  if (!brBas || !String(BR.yazi || BR.uzun || "").trim()) return;
  const s = birlikteSure();
  if (!(s.gun >= 0) || s.gun === brGun) return;
  brGun = s.gun;
  const dl = (x) => String(x || "").replace(/\{(\w+)\}/g, (_, k) => s[k] ?? "");
  $("evBirlikteYazi").textContent = dl(BR.yazi);
  $("evBirlikteUzun").textContent = dl(BR.uzun);
  $("evBirlikteUzun").hidden = !$("evBirlikteUzun").textContent.trim();
  $("evBirlikte").hidden = false; $("evKatman").classList.add("ev-ekli");
}
if (brBas) setInterval(() => asama === "ev" && birlikteYaz(), 30e3);   // gece yarısı kendiliğinden bir gün artar

// ───────────── döngü ─────────────
let onceki = performance.now();
const gecici = new THREE.Vector3();
const sag = new THREE.Vector3(), yukari = new THREE.Vector3(), yon = new THREE.Vector3();
// Uyarlanır kalite: ~90 karelik pencerelerde ortalama kare süresine bakılır. Eskiden ilk pencere iyiyse (hafif geri sayım)
// ölçüm sonsuza dek kapanıyordu; daha ağır sahnelerde (uçuş, final) yavaşlayan telefon hiç rahatlamıyordu. Artık ölçüm
// sürer; üst üste iki yavaş pencerede bir kademe düşülür (tek seferlik takılmalar, ör. doku yüklemesi, saymaz).
let olcum = { n: 0, top: 0, adim: 0, kotu: 0, enAz: 1e9 };
function uyarla(ms) {
  if (document.hidden || olcum.adim >= 2) return;
  olcum.n++; olcum.top += Math.min(ms, 100); olcum.enAz = Math.min(olcum.enAz, ms);
  if (olcum.n < 90) return;
  const ort = olcum.top / olcum.n, enAz = olcum.enAz; olcum.n = 0; olcum.top = 0; olcum.enAz = 1e9;
  // Düşük güç modu / pil tasarrufu ekranı 30 fps'e kilitler: en hızlı kare bile ~33 ms ise cihaz zorlanmıyor, kısıtlanmış.
  const kilitli = enAz > 28, esik = kilitli ? 40 : 22;
  olcum.kotu = ort > esik ? olcum.kotu + (!kilitli && olcum.adim === 0 && olcum.kotu === 0 && ort > 30 ? 2 : 1) : 0;   // çok yavaşsa ilk kademe hemen
  if (olcum.kotu < 2) return;
  olcum.kotu = 0; olcum.adim++;
  if (olcum.adim === 1) { kalite = Math.min(kalite, 1); pikselAyarla(); }
  else if (olcum.adim === 2) { kalite = 0.75; pikselAyarla(); bulutlar.visible = false; }
}
// Çizimde üst üste hata olursa (sürücü/gölgelendirici sorunu) sade sürüme geçilir: sahneler tween'lerle ilerlemeye devam eder,
// HTML katmanları (CSS gökyüzü, HTML zarf, fotoğraf listesi) görünür. Böylece ekran hiçbir zaman donup kalmaz.
let cizimHata = 0, anilarEvden = false;
function grafikDus(e) {
  if (!GL) return;
  console.warn("WebGL kapatıldı, sade sürüme geçiliyor", e);
  GL = false; document.documentElement.classList.add("duz");
  hale.parent && hale.parent.remove(hale);
  if (asama === "bekle") { gosterilenIpucu.clear(); ipuclariGuncelle(); }
  else if (asama === "anilar") { katman("fotoKatman", false); dokunmaDinleyici = null; anilarTus = null; duzAnilar(anilarEvden); }
}
function dongu(now) {
  requestAnimationFrame(dongu);          // önce: aşağıda bir hata olsa da döngü (ve sahne ilerlemesi) durmasın
  const ms = now - onceki;
  const dt = Math.min(0.05, ms / 1000); onceki = now;
  const t = now / 1000;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i], k = Math.max(0, Math.min(1, (now - tw.t0) / tw.sure));
    try { tw.fn(tw.ease(k)); } catch (e) { console.error(e); tweens.splice(i, 1); tw.res(); continue; }
    if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  tutmaIsle(dt, now);
  if (!GL) return;
  try { sahneCiz(now, ms, dt, t); cizimHata = 0; }
  catch (e) { console.error(e); if (++cizimHata >= 3) grafikDus(e); }
}
function sahneCiz(now, ms, dt, t) {
  uyarla(ms);
  egim.x += (egim.hx - egim.x) * Math.min(1, dt * 4);
  egim.y += (egim.hy - egim.y) * Math.min(1, dt * 4);

  // kamera + eğim
  yon.subVectors(rig.look, rig.pos).normalize();
  sag.crossVectors(yon, camera.up).normalize();
  yukari.crossVectors(sag, yon).normalize();
  const g = asama === "anilar" ? 0.55 : 1.1;
  camera.position.copy(rig.pos).addScaledVector(sag, egim.x * g).addScaledVector(yukari, -egim.y * g * 0.7);
  const isi = tut.isi;
  if (isi > 0) {   // basılı tutarken hafif kamera titremesi
    const sx = (Math.sin(t * 61) + Math.sin(t * 37.3)) * 0.016 * isi * isi, sy = (Math.sin(t * 53.1) + Math.sin(t * 29.7)) * 0.016 * isi * isi;
    camera.position.addScaledVector(sag, sx).addScaledVector(yukari, sy);
  }
  camera.lookAt(rig.look);
  if (rig.roll) camera.rotateZ(rig.roll);
  if (camera.fov !== rig.fov) { camera.fov = rig.fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  bulutlariGuncelle();

  yMat.uniforms.uZaman.value = t;
  yildizlar.rotation.z = Math.sin(t * 0.02) * 0.05;
  if (isi > 0 || yildizlar.scale.x !== 1) {   // ısındıkça yıldızlar zarfa doğru hafifçe çekilir
    yildizlar.scale.setScalar(1 - 0.06 * isi);
    if ((asama === "zarf" || asama === "aciliyor") && !cizgiler.visible) yMat.uniforms.uParla.value = 1 + 0.45 * isi;
  }

  if (zarf.parent) {
    zarfSallan = Math.max(0, zarfSallan - dt * 1.6);
    const sk = 1 - zs.odak * 0.85;
    zarf.position.y = Math.sin(t * 1.1) * 0.08 * sk;
    zarf.rotation.y = (Math.sin(t * 0.6) * 0.1 + egim.x * 0.18) * sk;
    zarf.rotation.x = (Math.sin(t * 0.8) * 0.04 + egim.y * 0.12) * sk;
    zarf.rotation.z = Math.sin(t * 40) * 0.06 * zarfSallan;
    parilti.material.opacity = 0.28 + Math.sin(t * 1.5) * 0.08 + zs.isik + isi * 0.22 + (asama === "aciliyor" ? enerjiOku(dt) * 0.15 : 0);
    if (huzme.visible) huzme.rotation.z = Math.sin(t * 0.6) * 0.035;
    muhurIsik.visible = isi > 0.002;
    if (muhurIsik.visible) { muhurIsik.material.opacity = isi * 0.95; muhurIsik.scale.setScalar(1.5 + isi * 1.4 + Math.sin(t * 9) * 0.08 * isi); }
    muhur.material.color.setScalar(1 + isi * 0.65);
    if (asama === "zarf") {
      muhur.scale.setScalar(1 + isi * 0.1 + Math.sin(t * 13) * 0.012 * isi);
      isiltiMat.uniforms.uYay.value = -0.28 * isi; isiltiMat.uniforms.uGuc.value = 0.8 + isi;
    }
    // yükselince gölge uzaklaşır ve silikleşir
    zarfGolge.position.y = -0.34 - zarf.position.y * 0.8;
    zarfGolge.material.opacity = (0.55 - zarf.position.y * 1.2) * (1 - zs.odak * 0.5);
    isiltiMat.uniforms.uZaman.value = t;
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
    else {
      // odaktaki kart elde tutulan bir fotoğraf gibi eğime hafifçe karşılık verir (paralaksla birlikte derinlik)
      const e = Math.min(1, dt * 3);
      m.rotation.x += (egim.y * 0.1 - m.rotation.x) * e;
      m.rotation.y += (egim.x * 0.14 - m.rotation.y) * e;
    }
    // derinlik: odaktaki kart tam parlak, uzaktakiler sönük
    const hp = u.odak ? 1 : THREE.MathUtils.clamp(1.2 - m.position.distanceTo(camera.position) / 26, 0.3, 0.78);
    if (Math.abs(hp - u.parlak) > 0.002) { u.parlak += (hp - u.parlak) * Math.min(1, dt * 2.5); m.material[4].color.setScalar(u.parlak); }
  }
  if (hale.parent) {
    const ho = asama === "anilar" && hale.parent.userData.odak ? 0.6 + Math.sin(t * 1.6) * 0.1 : 0;
    hale.material.opacity += (ho - hale.material.opacity) * Math.min(1, dt * 2.2);
  }
  // toz / yapraklar
  const ts = TOZ_SEVIYE[asama] ?? 0.5;
  tozMat.uniforms.uGor.value += (ts - tozMat.uniforms.uGor.value) * Math.min(1, dt * 0.8);
  tozMat.uniforms.uZaman.value = t;
  tozMat.uniforms.uKam.value.copy(camera.position);
  tozMat.uniforms.uOlcek.value = canvas.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  // final: kalp atışı
  if (kalpIsik.parent) {
    kalpVurus = Math.max(0, kalpVurus - dt * 1.7);
    const mo = yMat.uniforms.uMorf.value, en = enerjiOku(dt), nb = (nabiz(t) + en * 0.35) * mo + kalpVurus * 0.8;
    yMat.uniforms.uNabiz.value = nb;
    kalpIsik.material.opacity = mo * (0.16 + nb * 0.1) + kalpVurus * 0.1;
  }
  piriltilariGuncelle(now);
  for (let i = kayanlar.length - 1; i >= 0; i--) {
    const s = kayanlar[i]; s.t += dt;
    s.l.position.addScaledVector(s.v, dt);
    s.l.material.opacity = Math.max(0, 1 - s.t / 1.1);
    if (s.t > 1.1) { scene.remove(s.l); s.l.material.dispose(); kayanlar.splice(i, 1); }
  }
  kalpleriGuncelle(dt);
  // Oyun/şarkı paneli açıkken sahne karartılmış bir perdenin arkasında: yarı hızda çizmek yeter (panelin kendi
  // animasyonlarına — yıldız ve kalp oyunları — zayıf telefonda pay kalsın)
  if (panelAcik() && (cizimSayac++ & 1)) return;
  if (!baglamKayip) renderer.render(scene, camera);
}
let cizimSayac = 0;
const paneller = [$("oyunPanel"), $("gelecekKatman")];
const panelAcik = () => paneller.some((p) => p && !p.classList.contains("gizli"));

addEventListener("resize", () => {
  pikselAyarla();
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  if (asama === "bekle") { zarfYerles(); ipucuYerles(); }
  else if (asama === "zarf") zarfYerles();
  else if (asama === "anilar" && yenidenYerles) yenidenYerles();
  else if (asama === "final") finalSigdir();
});

// ───────────── tarayıcının geri hareketi ─────────────
// Açık panel kapanır; anılarda bir önceki fotoğrafa; ana ekrandan açılan mektup/anılar/final ana ekrana döner.
// Hikâyenin ortasında (zarf, giriş, mektup, final) hiçbir şey olmaz. Yalnız ana ekranda ve geri sayımda, kapatılacak
// bir şey yoksa geri hareketi siteden çıkar.
let geriAcik = false;
function geriKur() {
  if (geriAcik) return;
  try { history.pushState({ uc: 1 }, ""); addEventListener("popstate", geriHareketi); geriAcik = true; } catch (e) {}
}
addEventListener("pageshow", (e) => { if (e.persisted && asama !== "yukle") geriKur(); });
function geriHareketi() {
  const oyunAcik = !$("oyunPanel").classList.contains("gizli"), gelecekAcik = !$("gelecekKatman").classList.contains("gizli");
  // büyütülmüş ipucu fotoğrafı varken geri: siteden çıkma, fotoğrafı yerine koy
  if (!oyunAcik && !gelecekAcik && asama === "bekle" && $("bekle").classList.contains("odakta")) {
    try { history.pushState({ uc: 1 }, ""); } catch (e) {}
    ipucuKartlari.forEach((k) => (k.userData.odak = false)); $("bekle").classList.remove("odakta"); return;
  }
  if (!oyunAcik && !gelecekAcik && (asama === "ev" || asama === "bekle")) { removeEventListener("popstate", geriHareketi); geriAcik = false; history.back(); return; }
  try { history.pushState({ uc: 1 }, ""); } catch (e) {}
  if (oyunAcik) return window.OYUN && OYUN.panelKapat();
  if (gelecekAcik) return gelecekKapat();
  if (asama === "anilar" && anilarGeri) return anilarGeri();
  if (asama === "mektup" && mektupEvden) { sesliDurdur(); katman("mektupKatman", false); return ev(); }
  if (asama === "final" && finalEvden) return ev();
}

// ───────────── önizleme uyarısı ─────────────
// Sadece ?tarih=... ile açılınca: hâlâ örnek olarak duran içerikleri listeler. (Ona hiçbir zaman görünmez.)
function onizlemeUyarisi() {
  if (!tp) return;
  const eksik = [];
  const svg = (l) => (l || []).map((x) => (typeof x === "string" ? x : x && x.foto)).filter((x) => /\.svg$/i.test(x || ""));
  const f = svg(C.fotograflar), ip = svg(C.ipuclari), hf = svg(C.oyunlar && C.oyunlar.hafiza && C.oyunlar.hafiza.fotolar);
  if (f.length) eksik.push(`anı fotoğrafları hâlâ örnek (${f.length}/${(C.fotograflar || []).length} .svg)`);
  if (ip.length) eksik.push(`ipucu fotoğrafları örnek (${ip.length})`);
  if (hf.length) eksik.push(`hafıza oyunu fotoğrafları örnek (${hf.length})`);
  if ((C.mektup || []).some((p) => /Buraya kendi cümlelerin/i.test(p))) eksik.push("mektup hâlâ örnek metin");
  const notsuz = (C.sarkilar || []).filter((x) => !String(x.not || "").trim()).length;
  if (notsuz) eksik.push(`${notsuz} şarkının notu boş`);
  const y = C.oyunlar && C.oyunlar.yarisma;
  if (y && (y.sorular || []).some((q) => /İlk buluşmamızda ne içmiştik/.test(q.soru))) eksik.push("yarışma soruları örnek");
  const ornekKupon = ["Bir dilek hakkı", "Yatağa kahvaltı", "Film gecesi", "Sınırsız masaj"];
  const kup = Object.values(C.oyunlar || {}).filter((o) => o && o.kupon && ornekKupon.includes(o.kupon.baslik)).length;
  if (kup) eksik.push(`${kup} kupon örnek yazıda`);
  if (!eksik.length) return;
  const d = document.createElement("div"); d.className = "onizleme-uyari"; d.setAttribute("role", "status");
  const b = document.createElement("b"); b.textContent = "Önizleme · eksikler: ";
  const sp = document.createElement("span"); sp.textContent = eksik.join(" · ");
  const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Kapat");
  x.onclick = () => d.remove();
  d.append(b, sp, x); document.body.append(d);
}

// ───────────── başla ─────────────
(async () => {
  onizlemeUyarisi();
  document.querySelector(".ust-tarih").textContent = Y("ustTarih");
  (C.yazilar?.sayacBirimleri || []).forEach((t, i) => { const s = document.querySelectorAll(".sayac span")[i]; if (s) s.textContent = t; });
  $("fotoIpucu").textContent = DOKUNMATIK ? Y("fotoIpucu") : Y("fotoIpucuMasaustu") || Y("fotoIpucu");
  document.querySelector(".mektup-tarih").textContent = Y("mektupTarih");
  $("devam").textContent = Y("mektupDevam");
  $("dinleYazi").textContent = Y("sesliDinle");
  $("tekrar").textContent = Y("bastanIzle");
  $("kuponlar").textContent = Y("finalKuponlar");
  $("grafikUyari").onclick = () => location.reload();
  // Yazı tipleri (zarf ve polaroid dokularında kullanılır) beklenir; ağ takılırsa en fazla 6 sn
  try { await Promise.race([Promise.all(["60px Caveat", "150px 'Great Vibes'", "italic 24px 'Playfair Display'"].map((f) => document.fonts.load(f, "Aa İığĞşŞçÇöÖüÜ"))), bekle(6000)]); } catch (e) {}
  if (window.__kurtarildi) return;      // bu arada kurtar.js sade akışı başlattıysa ikinci kez kurma
  try { zarfKur(); } catch (e) { grafikDus(e); }
  // pırıltı gölgelendiricisi şimdiden derlensin: ilk patlama (mühür kırılırken) takılmasın
  if (GL) try { const p = kucukler[0].pts; p.visible = true; scene.add(p); renderer.compile(scene, camera); p.visible = false; } catch (e) {}
  requestAnimationFrame(dongu);
  // Giriş kapısı: tarayıcılar sesi ancak bir dokunuştan sonra açtığı için ilk dokunuşla müzik başlar.
  const yk = $("yukleniyor");
  // Kapı yazısı: hikâye yarıda kaldıysa "kaldığın yerden" (+ küçük "baştan başla"), final görüldüyse "tekrar hoş geldin"
  const tekrarGeldi = simdi() >= acilis && !!kayitOku(FINAL_ANAHTAR) && !!Y("kapiYaziTekrar");
  const [ky, ka] = DEVAM && Y("kapiDevam") ? ["kapiDevam", "kapiDevamAlt"] : tekrarGeldi ? ["kapiYaziTekrar", "kapiAltTekrar"] : ["kapiYazi", "kapiAlt"];
  $("kapiYazi").textContent = Y(ky); $("kapiAlt").textContent = Y(ka);
  const kb = $("kapiBastan");
  if (DEVAM && Y("kapiBastan")) { kb.textContent = Y("kapiBastan"); kb.classList.remove("gizli"); }
  if (window.__kurtarildi) return;
  yk.classList.add("hazir"); window.__uygHazir = 1;
  const bastanSecildi = await new Promise((r) => yk.addEventListener("pointerup", function f(e) {
    yk.removeEventListener("pointerup", f); r(!!(DEVAM && e.target.closest && e.target.closest("#kapiBastan")));
  }));
  titre(20);
  // Geri hareketi (kenardan kaydırma / geri tuşu) siteden çıkarmasın: bir adım geri gider ya da paneli kapatır
  geriKur();
  let devam = DEVAM;
  if (bastanSecildi) { devam = null; akisSil(); bekleyisModu = true; if (liste.length) listeBasi(bekleyisBasi()); }
  if (devam) sesAcilisaHazirla();
  // kapıyı kapatan dokunuşun ardından gelen "click" alttaki ana ekran düğmesine düşmesin
  { const engel = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener("click", engel, true); setTimeout(() => removeEventListener("click", engel, true), 500); }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {}
  if (simdi() >= acilis) { uyanikTut(); jiroBaslat(); }   // 3 Ocak: ekran kararmasın (müzik kesilmesin), eğim izni şimdi sorulsun
  // Önizleme için: ?tarih=2027-01-03&adim=anilar | mektup | final | ev.  Final bir kez görüldüyse ana ekran (EV_GIT).
  const adim = ADIM, evGit = EV_GIT;
  if (simdi() < acilis ? C.bekleyisteMuzik !== false : true) muzikBaslat();
  calicilariUyandir();
  yk.classList.add("gizli"); setTimeout(() => yk.remove(), 1500);
  if (simdi() < acilis) return geriSayim();
  if (evGit) { zarfAt(); return ev(); }
  // kaldığı yerden: zarf ve giriş atlanır (zarfın sesi açma kuralı burada da geçerli)
  const hedef = devam ? devam.a : adim;
  if (!["anilar", "mektup", "final"].includes(hedef)) return zarfAsamasi();     // adım yok ya da tanınmıyor: zarftan
  zarfAt(); rig.pos.set(0, 0, -30); rig.look.set(0, 0, -70);
  if (devam) setTimeout(() => notGoster(Y("kaldiginYer")), 900);
  if (hedef === "anilar") {
    const i = devam ? devam.i : 0;
    if (GL && i > 0) { const z = kartZ(i); rig.pos.set(0, 0, z + 12); rig.look.set(0, 0, z - 30); }    // önceki kartların arkasından başla
    return anilarBaslat(false, i);
  }
  if (GL) await kartlariKur();
  if (hedef === "mektup") return mektup();
  return final();
})();
