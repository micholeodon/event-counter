// Carved floral relief for the gate's arch. Ornament is painted as a height
// map on a 2D canvas (strip: x = along the arch, top = outer edge), then turned
// into displacement + normal + AO maps on a finely subdivided ring sector.

const gray = (v) => {
  v = Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${v},${v},${v})`;
};

// ---------- height-map brushes (combined with "lighten" = max height) ----------
function pillowStroke(g, path, w, lo = 80, hi = 230, L = 8) {
  g.lineCap = "round";
  g.lineJoin = "round";
  for (let k = 0; k <= L; k++) {
    const t = k / L;
    g.lineWidth = Math.max(0.8, w * (1 - t * 0.9));
    g.strokeStyle = gray(lo + (hi - lo) * Math.sqrt(t));
    g.stroke(path);
  }
}

function pillowFill(g, draw, cx, cy, lo = 80, hi = 230, L = 8) {
  for (let k = 0; k <= L; k++) {
    const t = k / L;
    const s = 1 - t * 0.85;
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.translate(-cx, -cy);
    g.beginPath();
    draw(g);
    g.fillStyle = gray(lo + (hi - lo) * Math.sqrt(t));
    g.fill();
    g.restore();
  }
}

function groove(g, draw, width, depth = 0.72) {
  g.save();
  g.globalCompositeOperation = "multiply";
  g.strokeStyle = gray(255 * depth);
  g.lineWidth = width;
  g.lineCap = "round";
  g.beginPath();
  draw(g);
  g.stroke();
  g.restore();
}

function leafPath(len, w, bend = 0) {
  return (g) => {
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.3, -w + bend, len * 0.72, -w * 0.75 + bend, len, bend * 1.6);
    g.bezierCurveTo(len * 0.72, w * 0.75 + bend, len * 0.3, w + bend, 0, 0);
  };
}

function petalPath(len, w, bend = 0) {
  return (g) => {
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.25, -w * 0.35, len * 0.55, -w * 0.95 + bend, len * 0.82, -w * 0.8 + bend);
    g.quadraticCurveTo(len * 1.04, -w * 0.45 + bend, len, bend);
    g.quadraticCurveTo(len * 1.04, w * 0.45 + bend, len * 0.82, w * 0.8 + bend);
    g.bezierCurveTo(len * 0.55, w * 0.95 + bend, len * 0.25, w * 0.35, 0, 0);
  };
}
function petal(g, x, y, ang, len, w, { lo = 70, hi = 225, bend = 0 } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  pillowFill(g, petalPath(len, w, bend), len * 0.55, bend * 0.6, lo, hi);
  groove(g, (c) => { c.moveTo(len * 0.12, 0); c.quadraticCurveTo(len * 0.5, bend * 0.5, len * 0.8, bend * 0.9); }, 1.5, 0.8);
  g.restore();
}

function leaf(g, x, y, ang, len, w, { lo = 70, hi = 225, bend = 0, rib = true } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  pillowFill(g, leafPath(len, w, bend), len * 0.45, bend * 0.5, lo, hi);
  if (rib) groove(g, (c) => { c.moveTo(len * 0.06, 0); c.quadraticCurveTo(len * 0.5, bend * 0.9, len * 0.9, bend * 1.4); }, Math.max(1.5, w * 0.12));
  g.restore();
}

// Acanthus leaf: fan of pointed lobes from one base.
function acanthus(g, x, y, ang, len, w, lobes = 5) {
  const half = (lobes - 1) / 2;
  for (let i = -half; i <= half; i++) {
    const a = ang + i * 0.32;
    const l = len * (1 - Math.abs(i) * 0.16);
    leaf(g, x, y, a, l, w * 0.42, { bend: i * w * 0.12, hi: 215 + (half - Math.abs(i)) * 6 });
  }
}

function rosette(g, x, y, R, petals = 8, hi = 235) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    leaf(g, x, y, a, R, R * 0.36, { hi: hi - 10, rib: true });
  }
  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) / petals) * Math.PI * 2;
    leaf(g, x, y, a, R * 0.62, R * 0.24, { lo: 120, hi, rib: false });
  }
  pillowFill(g, (c) => c.arc(x, y, R * 0.26, 0, Math.PI * 2), x, y, 150, 255);
  groove(g, (c) => c.arc(x, y, R * 0.27, 0, Math.PI * 2), 2, 0.8);
}

function spiralPath(cx, cy, R, th0, turns, dir, start) {
  const p = new Path2D();
  const N = 90;
  let first = true;
  if (start) { p.moveTo(start[0], start[1]); first = false; }
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const th = th0 + dir * t * turns * Math.PI * 2;
    const r = R * (1 - 0.82 * t);
    const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r;
    if (first) { p.moveTo(px, py); first = false; } else p.lineTo(px, py);
  }
  return p;
}
function spiralPoint(cx, cy, R, th0, turns, dir, t) {
  const th = th0 + dir * t * turns * Math.PI * 2;
  const r = R * (1 - 0.82 * t);
  return [cx + Math.cos(th) * r, cy + Math.sin(th) * r, th];
}

// ---------- borders ----------
function fillet(g, W, y, w = 8, hi = 170) {
  const p = new Path2D();
  p.moveTo(0, y); p.lineTo(W, y);
  pillowStroke(g, p, w, 60, hi, 4);
}
function torus(g, W, y, w, hi = 190) {
  const p = new Path2D();
  p.moveTo(0, y); p.lineTo(W, y);
  pillowStroke(g, p, w, 50, hi, 8);
}
function beadReel(g, W, y, size = 1) {
  const P = 58 * size;
  for (let x = P / 2; x < W; x += P) {
    pillowFill(g, (c) => c.ellipse(x, y, 17 * size, 10 * size, 0, 0, Math.PI * 2), x, y, 70, 215);
    for (const dx of [-P / 2 + 5 * size, P / 2 - 5 * size]) {
      pillowFill(g, (c) => c.ellipse(x + dx, y, 3.5 * size, 8 * size, 0, 0, Math.PI * 2), x + dx, y, 70, 190, 4);
    }
  }
}
function eggDart(g, W, y, h = 36) {
  const P = 64;
  for (let x = P / 2; x < W; x += P) {
    // shell around the egg
    const shell = new Path2D();
    shell.moveTo(x - 25, y - h / 2);
    shell.bezierCurveTo(x - 25, y + h * 0.55, x + 25, y + h * 0.55, x + 25, y - h / 2);
    pillowStroke(g, shell, 7, 60, 175, 4);
    pillowFill(g, (c) => c.ellipse(x, y - 2, 17, h * 0.44, 0, 0, Math.PI * 2), x, y - 2, 80, 228);
    // dart between eggs
    leaf(g, x + P / 2, y - h / 2 + 2, Math.PI / 2, h * 0.8, 6, { lo: 70, hi: 185, rib: false });
  }
}

// ---------- ornament variants ----------
function drawAcanthus(g, W, H) {
  const cy = H / 2;
  torus(g, W, H - 24, 26);
  beadReel(g, W, 22);
  fillet(g, W, 44);
  fillet(g, W, H - 46);
  const P = W / 6, A = 62;
  const stem = new Path2D();
  for (let x = -10; x <= W + 10; x += 3) {
    const y = cy + A * Math.sin((2 * Math.PI * x) / P);
    x < 0 ? stem.moveTo(x, y) : stem.lineTo(x, y);
  }
  pillowStroke(g, stem, 24, 70, 220);
  const halves = Math.round((2 * W) / P);
  for (let n = 0; n < halves; n++) {
    const xs = (n * P) / 2;
    const s = n % 2 === 0 ? 1 : -1;            // +1: stem dips toward the inner edge here
    const cx = xs + P * 0.3, cyS = cy - s * 22, R = 64;
    const th0 = s > 0 ? Math.PI * 0.8 : -Math.PI * 0.8;
    const dir = s > 0 ? 1 : -1;
    const bx = xs + P * 0.04, by = cy + A * Math.sin((2 * Math.PI * bx) / P);
    const sp = spiralPath(cx, cyS, R, th0, 1.15, dir, [bx, by]);
    pillowStroke(g, sp, 13, 70, 215);
    // leaves riding on the tendril, pointing outward
    for (const t of [0.12, 0.34, 0.56]) {
      const [px, py, th] = spiralPoint(cx, cyS, R, th0, 1.15, dir, t);
      acanthus(g, px, py, th + dir * 0.5, 40 - t * 26, 28 - t * 12, 3);
    }
    rosette(g, cx, cyS, 26, 8);
    // sheath leaf where the tendril leaves the main stem
    const slope = Math.atan((A * 2 * Math.PI / P) * Math.cos((2 * Math.PI * bx) / P));
    acanthus(g, bx - 6, by, slope - s * 0.35, 58, 36, 5);
    // small buds near the stem crest
    const qx = xs + P * 0.25, qy = cy + s * A;
    leaf(g, qx + 22, qy + s * 4, s * 0.9 + 0.3, 30, 9, { hi: 200 });
    pillowFill(g, (c) => c.arc(qx + 46, qy + s * 26, 7, 0, Math.PI * 2), qx + 46, qy + s * 26, 90, 225, 5);
  }
}

function palmette(g, x, y, up, h) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) / ((n - 1) / 2);   // -1..1
    const a = -up * Math.PI / 2 + t * 0.95;
    const len = h * (1 - Math.abs(t) * 0.3);
    petal(g, x, y, a, len, 21 - Math.abs(t) * 4, { bend: -t * 14, hi: 228 - Math.abs(t) * 18 });
  }
  pillowFill(g, (c) => c.ellipse(x, y + up * 6, 22, 14, 0, 0, Math.PI * 2), x, y + up * 6, 110, 240);
}
function lotus(g, x, y, up, h) {
  // up = -1 means pointing toward the inner edge
  const d = -up * Math.PI / 2;
  petal(g, x, y, d, h, 28, { hi: 232 });
  petal(g, x - 6, y, d - 0.5, h * 0.8, 22, { bend: 12, hi: 218 });
  petal(g, x + 6, y, d + 0.5, h * 0.8, 22, { bend: -12, hi: 218 });
  petal(g, x - 10, y, d - 1.1, h * 0.42, 13, { bend: 6, hi: 200 });
  petal(g, x + 10, y, d + 1.1, h * 0.42, 13, { bend: -6, hi: 200 });
  pillowFill(g, (c) => c.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2), x, y, 110, 230);
}
function drawAnthemion(g, W, H) {
  eggDart(g, W, 26);
  fillet(g, W, 52);
  beadReel(g, W, H - 22, 0.9);
  fillet(g, W, H - 42);
  const P = W / Math.round(W / 340);
  for (let x0 = 0; x0 < W + 1; x0 += P) {
    const px = x0 + P * 0.25, lx = x0 + P * 0.75;
    palmette(g, px, H - 92, 1, 150);
    lotus(g, lx, 92, -1, 140);
    // S-scrolls linking palmette bases to lotus bases, with volutes
    const sc = new Path2D();
    sc.moveTo(px + 30, H - 92);
    sc.bezierCurveTo(px + 110, H - 92, lx - 110, 92, lx - 30, 92);
    pillowStroke(g, sc, 12, 70, 210);
    const sc2 = new Path2D();
    sc2.moveTo(px - 30, H - 92);
    sc2.bezierCurveTo(px - 110, H - 92, lx - P + 110, 92, lx - P + 30, 92);
    pillowStroke(g, sc2, 12, 70, 210);
    for (const [vx, vy, s] of [[px + 52, H - 120, 1], [px - 52, H - 120, -1], [lx - 52, 120, 1], [lx + 52, 120, -1]]) {
      const v = spiralPath(vx, vy, 24, Math.PI / 2, 1.4, s, null);
      pillowStroke(g, v, 9, 70, 205, 6);
    }
  }
}

// Coffers (lacunaria): recessed square panels with stepped, carved frames and
// a large acanthus rosette in each.
function rope(g, W, y, h = 18) {
  for (let x = -h; x < W + h; x += h * 0.55) {
    const p = new Path2D();
    p.moveTo(x - h * 0.35, y - h / 2);
    p.lineTo(x + h * 0.35, y + h / 2);
    pillowStroke(g, p, h * 0.5, 120, 245, 5);
  }
}
function ringChain(g, x0, y0, x1, y1, r) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(len / (r * 1.7)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new Path2D();
    p.arc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, 0, Math.PI * 2);
    pillowStroke(g, p, r * 0.5, 120, 225, 4);
  }
}
function eggSide(g, x0, y0, x1, y1, inward) {
  // eggs along one frame side, pointing toward the panel centre
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.round(len / 24));
  const ang = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    pillowFill(g, (c) => c.ellipse(x, y, 8, 11, ang, 0, Math.PI * 2), x, y, 90, 215, 5);
    if (i < n - 1) {
      const dx = x + Math.cos(ang) * len / n / 2, dy = y + Math.sin(ang) * len / n / 2;
      leaf(g, dx - Math.cos(inward) * 9, dy - Math.sin(inward) * 9, inward, 18, 3.5, { lo: 80, hi: 180, rib: false });
    }
  }
}
function cofferFrame(g, x, y, w, h) {
  const R = (inset, v) => {
    g.globalCompositeOperation = "source-over";
    g.fillStyle = gray(v);
    g.fillRect(x + inset, y + inset, w - inset * 2, h - inset * 2);
    g.globalCompositeOperation = "lighten";
  };
  // frame 1: chain of rings
  R(0, 150);
  const a = 15;
  ringChain(g, x + a, y + a, x + w - a, y + a, 10);
  ringChain(g, x + a, y + h - a, x + w - a, y + h - a, 10);
  ringChain(g, x + a, y + a, x + a, y + h - a, 10);
  ringChain(g, x + w - a, y + a, x + w - a, y + h - a, 10);
  // frame 2: egg-and-dart, eggs pointing inward
  R(31, 115);
  const b = 44;
  eggSide(g, x + b, y + b, x + w - b, y + b, Math.PI / 2);
  eggSide(g, x + b, y + h - b, x + w - b, y + h - b, -Math.PI / 2);
  eggSide(g, x + b, y + b, x + b, y + h - b, 0);
  eggSide(g, x + w - b, y + b, x + w - b, y + h - b, Math.PI);
  // bead line, then the deep field
  R(58, 85);
  const c = 62;
  for (const [sx, sy, ex, ey] of [[x + c, y + c, x + w - c, y + c], [x + c, y + h - c, x + w - c, y + h - c], [x + c, y + c, x + c, y + h - c], [x + w - c, y + c, x + w - c, y + h - c]]) {
    const n = Math.round(Math.hypot(ex - sx, ey - sy) / 9);
    for (let i = 0; i <= n; i++) {
      const px = sx + (ex - sx) * i / n, py = sy + (ey - sy) * i / n;
      pillowFill(g, (k) => k.arc(px, py, 3.2, 0, Math.PI * 2), px, py, 90, 170, 3);
    }
  }
  R(68, 45);
}
function coffer(g, x, y, w, h) {
  cofferFrame(g, x, y, w, h);
  // rosette: five broad acanthus leaves, five rounded petals, inner flower, boss
  const cx = x + w / 2, cy = y + h / 2, S = Math.min(w, h) / 2 - 56;
  for (let k = 0; k < 5; k++) {
    const ang = -Math.PI / 2 + k * (Math.PI * 2 / 5);
    acanthus(g, cx, cy, ang, S * 1.02, S * 0.72, 5);
  }
  for (let k = 0; k < 5; k++) {
    const ang = -Math.PI / 2 + (k + 0.5) * (Math.PI * 2 / 5);
    petal(g, cx, cy, ang, S * 0.62, S * 0.3, { lo: 110, hi: 238 });
  }
  for (let k = 0; k < 8; k++) {
    petal(g, cx, cy, k * Math.PI / 4, S * 0.36, S * 0.13, { lo: 150, hi: 248 });
  }
  pillowFill(g, (k) => k.arc(cx, cy, S * 0.13, 0, Math.PI * 2), cx, cy, 180, 255, 6);
  for (let k = 0; k < 8; k++) {
    const px = cx + Math.cos(k * Math.PI / 4) * S * 0.18, py = cy + Math.sin(k * Math.PI / 4) * S * 0.18;
    pillowFill(g, (c2) => c2.arc(px, py, 3, 0, Math.PI * 2), px, py, 170, 250, 3);
  }
}
function drawCoffers(g, W, H) {
  g.globalCompositeOperation = "source-over";
  g.fillStyle = gray(195);
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighten";
  rope(g, W, 14);
  rope(g, W, H - 14);
  // keep a gap for the keystone, then fill each half with whole panels
  const gap = Math.round(W * 0.106);
  const half = (W - gap) / 2, top = 32, ch = H - top * 2;
  const n = Math.max(1, Math.round(half / ch));
  const cw = half / n;
  for (let i = 0; i < n; i++) {
    coffer(g, i * cw + 7, top, cw - 14, ch);
    coffer(g, W - (i + 1) * cw + 7, top, cw - 14, ch);
  }
}

const VARIANTS = {
  acanthus: { draw: drawAcanthus },
  anthemion: { draw: drawAnthemion },
  coffers: { draw: drawCoffers },
};

function boxBlur(a, W, H, r) {
  const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
  const n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += a[y * W + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x++) {
      tmp[y * W + x] = acc / n;
      acc += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y++) {
      out[y * W + x] = acc / n;
      acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x];
    }
  }
  return out;
}

// Height map from a painted canvas: blurred so the stacked brush steps turn
// into continuous slopes. Returns floats 0..1 and writes them back to the canvas.
function heightField(c) {
  const W = c.width, H = c.height, g = c.getContext("2d");
  const img = g.getImageData(0, 0, W, H);
  const src = img.data;
  let hf = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) hf[i] = src[i * 4] / 255;
  hf = boxBlur(boxBlur(hf, W, H, 2), W, H, 2);
  for (let i = 0; i < W * H; i++) src[i * 4] = src[i * 4 + 1] = src[i * 4 + 2] = hf[i] * 255;
  g.globalCompositeOperation = "copy";
  g.putImageData(img, 0, 0);
  return hf;
}

// Object-space normal + AO maps. frame(x) gives the world
// directions of +u (canvas right) and +v (canvas up) for texel column x.
function bakeMaps(THREE, hf, W, H, S, frame) {
  const nrm = new ImageData(W, H), ao = new ImageData(W, H);
  const hAt = (x, y) => hf[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  for (let x = 0; x < W; x++) {
    const [tx, ty, bx, by] = frame(x);
    for (let y = 0; y < H; y++) {
      const du = (hAt(x + 1, y) - hAt(x - 1, y)) * S;
      const dv = (hAt(x, y - 1) - hAt(x, y + 1)) * S;  // +v is canvas up
      let nx = -du * tx - dv * bx, ny = -du * ty - dv * by, nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const i = (y * W + x) * 4;
      nrm.data[i] = (nx * 0.5 + 0.5) * 255;
      nrm.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nrm.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nrm.data[i + 3] = 255;
      const h = hAt(x, y);
      ao.data[i] = ao.data[i + 1] = ao.data[i + 2] = (0.45 + 0.55 * Math.sqrt(h)) * 255;
      ao.data[i + 3] = 255;
    }
  }
  const toTex = (d) => {
    const cc = document.createElement("canvas");
    cc.width = W; cc.height = H;
    cc.getContext("2d").putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(cc);
    t.anisotropy = 8;
    return t;
  };
  return { normal: toTex(nrm), ao: toTex(ao) };
}

function reliefMaterial(THREE, marbleMap, repeat, maps, heightTex, disp) {
  const colorTex = marbleMap.clone();
  colorTex.repeat.set(repeat[0], repeat[1]);
  colorTex.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map: colorTex,
    color: "#f1ede6",
    roughness: 0.55,
    normalMap: maps.normal,
    normalMapType: THREE.ObjectSpaceNormalMap,
    displacementMap: heightTex,
    displacementScale: disp,
    aoMap: maps.ao,
  });
}

export function buildRelief(THREE, variant, { rIn, rOut, z, y, marbleMap }) {
  const spec = VARIANTS[variant];
  if (!spec) return null;
  const group = new THREE.Group();
  const DISP = 0.2;

  // ---- band along the arch ----
  const H = 400;
  const W = Math.round((H * Math.PI * (rIn + rOut)) / 2 / (rOut - rIn));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighten";
  spec.draw(g, W, H);
  const hf = heightField(c);
  const px = (rOut - rIn) / H;                 // world size of one texel
  const S = 14 * (0.00336 / px);
  const maps = bakeMaps(THREE, hf, W, H, S, (x) => {
    const a = Math.PI * (1 - (x + 0.5) / W);
    return [Math.sin(a), -Math.cos(a), Math.cos(a), Math.sin(a)];
  });

  // ring sector: u along the arc (left spring -> right spring), v inner -> outer
  const Nu = Math.round(W / 3), Nv = Math.round(H / 4);
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= Nv; j++) {
    const r = rIn + ((rOut - rIn) * j) / Nv;
    for (let i = 0; i <= Nu; i++) {
      const a = Math.PI * (1 - i / Nu);
      pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      uv.push(i / Nu, j / Nv);
    }
  }
  for (let j = 0; j < Nv; j++) {
    for (let i = 0; i < Nu; i++) {
      const a = j * (Nu + 1) + i, b = a + 1, cI = a + Nu + 1, d = cI + 1;
      idx.push(a, b, d, a, d, cI);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const band = new THREE.Mesh(geo, reliefMaterial(THREE, marbleMap, [W / H / 2, 0.5], maps, new THREE.CanvasTexture(c), DISP));
  band.position.set(0, y, z);
  group.add(band);

  return group;
}
