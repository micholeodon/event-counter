// 3D backdrop: a frontal marble gate (two fluted Greek columns joined by an
// arch) with a glowing portal that slowly pulls drifting motes of light into
// itself. Static starfield behind. Exposes window.setPortalLive(bool).
import * as THREE from "./vendor/three.module.min.js";

const canvas = document.getElementById("sky");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
} catch {
  canvas.remove(); // CSS gradient fallback stays visible
  throw new Error("WebGL unavailable");
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const HORIZON = new THREE.Color(0.36, 0.28, 0.44);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON, 60, 180);
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 600);

// ---------- dimensions ----------
const STEP_H = 0.35, BASE_Y = STEP_H * 2;
const COL_R = 0.56, COL_H = 7.4;
const HALF = 3.0;                        // column axis distance from centre
const CAP_TOP = BASE_Y + 0.3 + COL_H + 0.38 + 0.24;
const ARCH_IN = HALF - COL_R * 1.3;      // inner radius matches abacus inner edge
const ARCH_OUT = HALF + COL_R * 1.1;
const GATE_TOP = CAP_TOP + ARCH_OUT + 0.4;
const PORTAL_CY = BASE_Y + (CAP_TOP - BASE_Y) * 0.62;   // visual centre of the vortex
const GATE_Z = 0;

// ---------- sky: gradient + static stars ----------
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(400, 48, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vDir;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        float h = vDir.y;
        vec3 top = vec3(0.02, 0.022, 0.06);
        vec3 mid = vec3(0.09, 0.07, 0.19);
        vec3 hor = vec3(0.36, 0.28, 0.44);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.2, h));
        col = mix(col, top, smoothstep(0.15, 0.7, h));
        // static stars, two sizes
        for (int k = 0; k < 2; k++) {
          float sc = k == 0 ? 520.0 : 230.0;
          vec3 cell = floor(vDir * sc);
          float s = hash(cell + float(k) * 17.0);
          vec3 c = (cell + 0.5) / sc;
          float d = length(vDir - normalize(c)) * sc;
          float star = step(k == 0 ? 0.993 : 0.9975, s) * smoothstep(0.5, 0.0, d);
          col += star * smoothstep(0.03, 0.3, h) * (k == 0 ? 0.55 : 0.95) * mix(vec3(1.0), vec3(1.0, 0.85, 0.8), fract(s * 91.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(sky);

// ---------- floor: dark polished plane, faint grid, portal light spill ----------
const floorMat = new THREE.ShaderMaterial({
  fog: false,
  uniforms: { uHorizon: { value: HORIZON }, uLive: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vWorld;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    varying vec3 vWorld;
    uniform vec3 uHorizon;
    uniform float uLive, uTime;
    void main() {
      vec2 uv = vWorld.xz / 3.0;
      vec2 g = abs(fract(uv - 0.5) - 0.5) / fwidth(uv);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      float dist = length(vWorld.xz);
      vec3 col = vec3(0.045, 0.04, 0.09);
      col += vec3(0.6, 0.5, 0.85) * line * 0.09 * smoothstep(140.0, 10.0, dist);
      // light spilling out of the portal toward the viewer
      vec2 q = vec2(vWorld.x / (3.0 + max(vWorld.z, 0.0) * 0.25), (vWorld.z - 1.0) / 18.0);
      float spill = exp(-dot(q, q) * 2.2) * step(-1.0, vWorld.z);
      float pulse = 1.0 + 0.08 * sin(uTime * 1.3);
      col += vec3(0.78, 0.62, 0.9) * spill * mix(0.6, 1.0, uLive) * pulse;
      col = mix(col, uHorizon, smoothstep(25.0, 170.0, dist));
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ---------- marble ----------
function marbleTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#eeeae3";
  g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 9;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  for (let v = 0; v < 22; v++) {
    g.strokeStyle = `rgba(118,110,124,${0.04 + Math.random() * 0.1})`;
    g.lineWidth = 0.5 + Math.random() * 1.4;
    g.beginPath();
    let x = Math.random() * 512, y = -10;
    g.moveTo(x, y);
    while (y < 522) { x += (Math.random() - 0.5) * 24; y += 8 + Math.random() * 18; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const marbleMap = marbleTexture();
const marble = new THREE.MeshStandardMaterial({ map: marbleMap, color: "#f3f0ea", roughness: 0.48 });

const gate = new THREE.Group();
gate.position.z = GATE_Z;
scene.add(gate);
const add = (geo, x, y, z = 0, mat = marble) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  gate.add(m);
  return m;
};

// plinth: two steps
add(new THREE.BoxGeometry(HALF * 2 + 4.2, STEP_H, 4.2), 0, STEP_H / 2);
add(new THREE.BoxGeometry(HALF * 2 + 3.0, STEP_H, 3.2), 0, STEP_H * 1.5);

// fluted shaft with entasis
function shaftGeometry() {
  const g = new THREE.CylinderGeometry(COL_R * 0.84, COL_R, COL_H, 120, 24, true);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const t = (v.y + COL_H / 2) / COL_H;
    const ang = Math.atan2(v.z, v.x);
    const r = Math.hypot(v.x, v.z);
    const nr = r * (1 + 0.035 * Math.sin(t * Math.PI)) * (1 - 0.05 * Math.pow(Math.abs(Math.cos(ang * 10)), 0.6));
    p.setXYZ(i, Math.cos(ang) * nr, v.y, Math.sin(ang) * nr);
  }
  g.computeVertexNormals();
  g.translate(0, COL_H / 2, 0);
  return g;
}
const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64);
const shaftGeo = shaftGeometry();
const baseGeo = lathe([[0, 0], [COL_R * 1.32, 0], [COL_R * 1.32, 0.1], [COL_R * 1.2, 0.17], [COL_R * 1.1, 0.24], [COL_R, 0.3], [0, 0.3]]);
const capGeo = lathe([[0, 0], [COL_R * 0.86, 0], [COL_R * 0.92, 0.06], [COL_R * 0.9, 0.1], [COL_R * 1.3, 0.32], [COL_R * 1.36, 0.38], [0, 0.38]]);
const abacusGeo = new THREE.BoxGeometry(COL_R * 2.9, 0.24, COL_R * 2.9);
for (const x of [-HALF, HALF]) {
  add(baseGeo, x, BASE_Y);
  add(shaftGeo, x, BASE_Y + 0.3);
  add(capGeo, x, BASE_Y + 0.3 + COL_H);
  add(abacusGeo, x, CAP_TOP - 0.12);
  add(new THREE.BoxGeometry(COL_R * 3.1, 0.1, COL_R * 3.1), x, CAP_TOP + 0.05); // impost
}

// arch: archivolt band + thin mouldings + keystone
function archGeo(rIn, rOut, depth) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI, false);
  s.lineTo(-rIn, 0);
  s.absarc(0, 0, rIn, Math.PI, 0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 64 });
  g.translate(0, 0, -depth / 2);
  return g;
}
add(archGeo(ARCH_IN, ARCH_OUT, COL_R * 2.6), 0, CAP_TOP);
add(archGeo(ARCH_OUT - 0.02, ARCH_OUT + 0.22, COL_R * 2.2), 0, CAP_TOP);
add(archGeo(ARCH_IN - 0.12, ARCH_IN + 0.02, COL_R * 2.2), 0, CAP_TOP);
{ // keystone: tapered block standing proud of the relief
  const k = new THREE.Shape();
  const kb = ARCH_IN - 0.08, kt = ARCH_OUT + 0.3;
  k.moveTo(-0.34, kb); k.lineTo(0.34, kb); k.lineTo(0.5, kt); k.lineTo(-0.5, kt); k.closePath();
  const kd = COL_R * 4.0;
  const kg = new THREE.ExtrudeGeometry(k, { depth: kd, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  kg.translate(0, 0, -kd / 2);
  add(kg, 0, CAP_TOP);
}

// carved relief on the arch face (variant via ?relief=anthemion|acanthus|coffers|none)
const QS = new URLSearchParams(location.search);
const CLOSEUP = QS.get("cam") === "arch";
const RELIEF = QS.get("relief") || "anthemion";
if (RELIEF !== "none") {
  const { buildRelief } = await import(`./relief.js${new URL(import.meta.url).search}`);
  const relief = buildRelief(THREE, RELIEF, { rIn: ARCH_IN, rOut: ARCH_OUT, z: COL_R * 1.3 + 0.045, y: CAP_TOP, marbleMap });
  if (relief) gate.add(relief);
}

// ---------- portal ----------
const PW = ARCH_IN * 2, PH = CAP_TOP - BASE_Y + ARCH_IN;
const portalMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { uTime: { value: 0 }, uLive: { value: 0 }, uCenter: { value: (PORTAL_CY - BASE_Y) / PH } },
  vertexShader: `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime, uLive, uCenter;
    const float AR = ${(PH / PW).toFixed(4)};
    const float SPRING = ${((CAP_TOP - BASE_Y) / PW).toFixed(4)};
    void main() {
      vec2 p = vec2(vUv.x - 0.5, vUv.y * AR);           // units of portal width
      // opening: rectangle up to the spring line, half-disc above
      float m = p.y < SPRING ? 0.5 - abs(p.x) : 0.5 - length(p - vec2(0.0, SPRING));
      float inside = smoothstep(0.0, 0.012, m);
      vec2 c = p - vec2(0.0, uCenter * AR);
      float r = length(c * vec2(1.0, 0.78));
      float a = atan(c.y, c.x);
      float speed = mix(0.22, 0.6, uLive);
      // tunnel: log-polar rings flowing inward + a slow spiral twist
      float lr = log(r + 0.02);
      float rings = sin(lr * 9.0 + uTime * speed * 6.0 + a * 2.0) * 0.5 + 0.5;
      float arms = sin(a * 4.0 - lr * 5.0 - uTime * speed * 1.8) * 0.5 + 0.5;
      vec3 deep = vec3(0.10, 0.08, 0.22);
      vec3 lil = vec3(0.66, 0.58, 0.95);
      vec3 peach = vec3(1.0, 0.74, 0.64);
      vec3 teal = vec3(0.48, 0.84, 0.86);
      float core = exp(-r * mix(3.6, 3.1, uLive));
      vec3 col = deep;
      col += lil * arms * 0.55 * smoothstep(0.9, 0.05, r);
      col += teal * rings * 0.3 * smoothstep(0.9, 0.1, r);
      col += mix(peach, vec3(1.0, 0.95, 0.92), core) * core * mix(0.75, 0.95, uLive);
      // glow hugging the stone edge
      col += lil * smoothstep(0.06, 0.0, m) * 0.5;
      gl_FragColor = vec4(col, inside);
    }`,
});
const portal = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), portalMat);
portal.position.set(0, BASE_Y + PH / 2, GATE_Z - 0.05);
gate.add(portal);

// soft bloom halo in front of the gate (additive sprite)
function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,230,220,0.9)");
  grd.addColorStop(0.25, "rgba(210,180,255,0.35)");
  grd.addColorStop(0.6, "rgba(140,120,220,0.08)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
const halo = new THREE.Sprite(new THREE.SpriteMaterial({
  map: haloTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
}));
halo.position.set(0, PORTAL_CY, GATE_Z + 2.5);
scene.add(halo);

// portal light on the stone
const portalLight = new THREE.PointLight("#d7c2ff", 30, 22, 1.5);
portalLight.position.set(0, PORTAL_CY, GATE_Z + 1.4);
scene.add(portalLight);

// ---------- motes slowly spiralling into the portal ----------
const MOTES = still ? 0 : 320;
const mGeo = new THREE.BufferGeometry();
const seeds = new Float32Array(MOTES * 4);
for (let i = 0; i < MOTES; i++) {
  seeds[i * 4] = Math.random();                   // phase
  seeds[i * 4 + 1] = Math.random() * Math.PI * 2; // start angle around portal
  seeds[i * 4 + 2] = 7 + Math.random() * 16;      // start radius
  seeds[i * 4 + 3] = Math.random();               // misc
}
mGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
mGeo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
const moteMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uCenter: { value: new THREE.Vector3(0, PORTAL_CY, GATE_Z) }, uLive: { value: 0 } },
  vertexShader: `
    attribute vec4 seed;
    uniform float uTime, uScale, uLive;
    uniform vec3 uCenter;
    varying float vA;
    void main() {
      float period = mix(22.0, 34.0, seed.w) / mix(1.0, 1.8, uLive);
      float t = fract(uTime / period + seed.x);   // 0 -> 1 over one fall
      float e = t * t * (3.0 - 2.0 * t);          // ease: slow start, steady pull
      float rad = seed.z * pow(1.0 - e, 1.4);
      float ang = seed.y + e * (2.2 + seed.w * 1.5);
      // start in front of / around the gate, end inside the portal
      vec3 p = uCenter + vec3(cos(ang) * rad, sin(ang) * rad * 0.62, (1.0 - e) * (3.0 + seed.w * 9.0) - e * 1.5);
      p.y = max(p.y, 0.3);
      vA = smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.82, t);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (3.0 + seed.w * 4.0) * (0.5 + 0.5 * (1.0 - e)) * uScale * (40.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float glow = smoothstep(0.5, 0.0, d);
      gl_FragColor = vec4(vec3(1.0, 0.9, 0.88) * (glow * glow * 0.8 + smoothstep(0.12, 0.0, d)) * vA, 1.0);
    }`,
});
if (MOTES) scene.add(new THREE.Points(mGeo, moteMat));

// ---------- lights ----------
scene.add(new THREE.HemisphereLight("#7d76b8", "#15122a", 0.6));
const keyLight = new THREE.DirectionalLight("#ffe6d6", 1.3);   // soft moonlight, front-left
keyLight.position.set(-14, 18, 22);
scene.add(keyLight);
const rim = new THREE.DirectionalLight("#86d6d8", 1.15);         // teal edge from behind
rim.position.set(12, 8, -20);
scene.add(rim);

// ---------- camera framing ----------
const GATE_CY = GATE_TOP / 2;
function frame() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  const portrait = camera.aspect < 1;
  camera.fov = portrait ? 38 : 30;
  const frac = portrait ? 0.34 : 0.42;           // share of screen height taken by the gate
  const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  camera.userData.dist = (GATE_TOP + 0.6) / (frac * 2 * tanH);
  camera.userData.shift = portrait ? 0.25 : 0.2;  // move gate up, cards live below
  camera.updateProjectionMatrix();
  moteMat.uniforms.uScale.value = renderer.getPixelRatio();
}
addEventListener("resize", frame);
frame();

let liveTarget = window.portalLive ? 1 : 0, live = liveTarget;
window.setPortalLive = (on) => { liveTarget = on ? 1 : 0; if (still) { live = liveTarget; render(0); } };

const clock = new THREE.Clock();
const look = new THREE.Vector3();
function render(t) {
  const d = camera.userData.dist;
  const sway = still ? 0 : Math.sin(t * 0.05);
  if (CLOSEUP) {
    // preview-only camera: zoomed onto the arch
    camera.position.set(-2.5, CAP_TOP + 1.2, GATE_Z + 13);
    look.set(0, CAP_TOP + 1.6, GATE_Z);
    camera.lookAt(look);
    camera.clearViewOffset();
  } else {
    camera.position.set(sway * 1.2, GATE_CY * 0.55, GATE_Z + d);
    look.set(0, GATE_CY, GATE_Z);
    camera.lookAt(look);
    camera.setViewOffset(innerWidth, innerHeight, 0, camera.userData.shift * innerHeight, innerWidth, innerHeight);
  }
  sky.position.copy(camera.position);

  live += (liveTarget - live) * 0.03;
  portalMat.uniforms.uTime.value = t;
  portalMat.uniforms.uLive.value = live;
  floorMat.uniforms.uTime.value = t;
  floorMat.uniforms.uLive.value = live;
  moteMat.uniforms.uTime.value = t;
  moteMat.uniforms.uLive.value = live;
  const breathe = 1 + Math.sin(t * 1.1) * 0.06;
  portalLight.intensity = (26 + live * 30) * breathe;
  halo.scale.setScalar((PW * 3.4 + live * 3) * breathe);
  halo.material.opacity = 0.75 + live * 0.1;
  renderer.render(scene, camera);
}

function loop() {
  if (!document.hidden) render(clock.getElapsedTime());
  requestAnimationFrame(loop);
}
if (still) render(0); else loop();
