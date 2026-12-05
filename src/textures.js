import * as THREE from 'three';
import { PALETTE as P } from './palette.js';

// Silver tabby, matched to James's photos:
// light silver base with bold charcoal markings (three lines down the spine, rib stripes down
// the flanks, bars across the haunches, necklaces across the chest, bracelets on the legs,
// ringed tail with a dark tip),
// face lighter and warmer with a bold "M" on the forehead and lines running back from the eyes.
//
// SphereGeometry UV layout (three.js default):
//   u = 0.00 -> -x side, 0.25 -> front (+z), 0.50 -> +x side, 0.75 -> back (-z)
//   canvas y = 0 at the top of the sphere, H at the bottom

function makeCanvas(w, h, fill) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (fill) {
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  return { c, g };
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  return t;
}

function soft(g, blur = 5) {
  g.shadowColor = P.stripe;
  g.shadowBlur = blur;
}

function hard(g) {
  g.shadowBlur = 0;
}

function stroke(g, pts, width) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  const last = pts[pts.length - 1];
  g.lineTo(last[0], last[1]);
  g.stroke();
}

export function headTexture() {
  const W = 512, H = 256;
  const { c, g } = makeCanvas(W, H, P.face);
  const F = W * 0.25; // front
  const B = W * 0.75; // back
  // crown and back of head a touch darker than the face
  g.fillStyle = P.crown;
  g.fillRect(0, 0, W, H * 0.24);
  g.fillRect(W * 0.42, 0, W * 0.66, H * 0.6);
  g.fillRect(0, 0, W * 0.08, H * 0.6);
  // darker silver across the forehead, softly blended down toward the eyes
  g.shadowColor = P.brow;
  g.shadowBlur = 18;
  g.fillStyle = P.brow;
  g.beginPath();
  g.ellipse(F, H * 0.3, 64, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  // warm beige round the muzzle and under the eyes
  g.fillStyle = P.warm;
  g.beginPath();
  g.ellipse(F, H * 0.68, 48, 30, 0, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = P.stripe;
  soft(g, 3);
  // "M" on the forehead: a fine centre pair reaching between the eyes, two shorter lines either side
  stroke(g, [[F - 4, H * 0.05], [F - 4, H * 0.25], [F - 3, H * 0.42]], 5);
  stroke(g, [[F + 4, H * 0.05], [F + 4, H * 0.25], [F + 3, H * 0.42]], 5);
  stroke(g, [[F - 16, H * 0.08], [F - 17, H * 0.2], [F - 13, H * 0.3]], 4);
  stroke(g, [[F + 16, H * 0.08], [F + 17, H * 0.2], [F + 13, H * 0.3]], 4);
  // lines continuing over the crown and down the back of the neck
  [-36, -20, -7, 7, 20, 36].forEach((dx, i) => {
    const end = i === 0 || i === 5 ? 0.5 : 0.66;
    stroke(g, [[B + dx * 0.8, 0], [B + dx, H * 0.3], [B + dx * 1.1, H * end]], 8);
  });
  // "mascara" line from the outer eye corner sweeping back, plus a cheek line under it
  [-1, 1].forEach((s) => {
    stroke(g, [[F + s * 54, H * 0.53], [F + s * 68, H * 0.53], [F + s * 88, H * 0.5]], 6);
    stroke(g, [[F + s * 50, H * 0.65], [F + s * 66, H * 0.63], [F + s * 86, H * 0.58]], 5);
  });
  return toTexture(c);
}

// A tapered brush stroke (pointed ends, widest in the middle), the way a tabby stripe is drawn
// by hand. `blunt` keeps that share of the width at the start (a stripe hanging off the spine).
// `map` turns the finished outline's points into canvas points (a stroke laid out in some other
// space, e.g. the rump as seen from behind, keeps its true width there).
function taper(g, pts, width, blunt = 0, map = null) {
  const curve = [];
  const N = 22;
  const n = pts.length;
  const at = (i) => pts[Math.min(Math.max(i, 0), n - 1)];
  for (let k = 0; k <= N; k++) {
    const f = (k / N) * (n - 1);
    const i = Math.min(Math.floor(f), n - 2);
    const t = f - i;
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    curve.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
  }
  const L = [];
  const R = [];
  curve.forEach(([x, y], k) => {
    const a = curve[Math.max(k - 1, 0)];
    const b = curve[Math.min(k + 1, N)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const s = k / N;
    const w = 0.5 * width * Math.max(Math.pow(Math.sin(Math.PI * s), 0.55), s < 0.5 ? blunt : 0);
    L.push([x - (dy / len) * w, y + (dx / len) * w]);
    R.push([x + (dy / len) * w, y - (dx / len) * w]);
  });
  const out = L.concat(R.reverse());
  g.beginPath();
  out.forEach(([x, y], k) => {
    const q = map ? map(x, y) : [x, y];
    if (k) g.lineTo(q[0], q[1]);
    else g.moveTo(q[0], q[1]);
  });
  g.closePath();
  g.fill();
}

// Limb textures. The limbs are lathe shapes (limbs.js): u runs around the limb (0 = front,
// 0.25 = +x side, 0.5 = back, 0.75 = -x side), v from the paw end (canvas bottom) up.

// bracelets: thick across the front of the leg, thinning round the back to the share `back`
// of that thickness
function bracelet(g, W, y, h, color, back = 0.12) {
  g.fillStyle = color;
  g.beginPath();
  for (let x = 0; x <= W; x += 2) {
    const k = 0.5 + 0.5 * Math.cos((x / W) * Math.PI * 2);
    g.lineTo(x, y - h * (back + (1 - back) * k) - 3 * k);
  }
  for (let x = W; x >= 0; x -= 2) {
    const k = 0.5 + 0.5 * Math.cos((x / W) * Math.PI * 2);
    g.lineTo(x, y + h * (back + (1 - back) * k) - 3 * k);
  }
  g.closePath();
  g.fill();
}

// (the leg painters below draw into the leg sheet, see legAtlas: `g` is already moved to the
// part's own cell, W x H, and clipped to it)

// the front legs: pale, with soft bracelets
function paintLeg(g, W, H) {
  g.fillStyle = P.light;
  g.fillRect(0, 0, W, H);
  [0.3, 0.5, 0.7].forEach((y, i) => bracelet(g, W, H * y, i === 1 ? 5 : 4.2, P.stripeSoft));
}

// a hind leg below the knee: the body's silver paling toward the paw (`top` and `bottom` say how
// pale each end is, 0 = body silver .. 1 = paw), with bracelets that go all the way round, so
// the leg is striped from behind as well. `rings` are their heights (0 = top).
function paintHindLeg(g, W, H, top, bottom, rings) {
  g.fillStyle = P.body;
  g.fillRect(0, 0, W, H);
  const pale = g.createLinearGradient(0, 0, 0, H);
  pale.addColorStop(0, `rgba(207,208,209,${top})`);
  pale.addColorStop(1, `rgba(207,208,209,${bottom})`);
  g.fillStyle = pale;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.85;
  rings.forEach((y) => bracelet(g, W, H * y, 6.5, P.stripe, 0.6));
  g.globalAlpha = 1;
}

// the haunch (James 2026-12-05 建模; the trial model's swirl on the haunch was one of its rough
// spots: mackerel stripes, no bullseye). Its stripes are laid out on the
// thigh as it is seen from the side (z forward, y up the leg), a little bowed and leaning with
// the leg, and pressed straight through onto its surface: from the side they run down the haunch
// the way the rib stripes run down the flank, from above they carry on across it like those
// ribs. Each one stops short of the leg's front and back edges (carried on round an edge it
// would close into a ring there: the bullseye again, seen from behind); short bars cross those
// edges instead, which is what shows from behind and from in front.
// `len`, `rTop`, `rBot`, `mid` are the limb's own shape (limbs.js limbGeo). The sheet's left
// half is one side of the leg and its right half the mirror image, so it serves both legs.
function paintThigh(g, W, H, len, rTop, rBot, mid) {
  g.fillStyle = P.body;
  g.fillRect(0, 0, W, H);
  const y0 = -len / 2 - rBot;
  const h = len + rBot + rTop;
  const ym = -len / 2 + len * mid[0];
  const radius = (y) => {
    if (y < -len / 2) return rBot * Math.sqrt(Math.max(0, 1 - ((-len / 2 - y) / rBot) ** 2));
    if (y > len / 2) return rTop * Math.sqrt(Math.max(0, 1 - ((y - len / 2) / rTop) ** 2));
    return y < ym ? rBot + (mid[1] - rBot) * (y + len / 2) / (ym + len / 2) : mid[1] + (rTop - mid[1]) * (y - ym) / (len / 2 - ym);
  };
  // side view (z, y) -> sheet
  const onto = (flip) => (z, y) => {
    const u = Math.acos(Math.min(Math.max(z / Math.max(radius(y), 1e-4), -1), 1)) / (Math.PI * 2);
    return [W * (flip ? 1 - u : u), H * (1 - (y - y0) / h)];
  };
  const LEAN = 0.38; // how far the stripes lean from the leg's own length (the knee end forward)
  const sin = Math.sin(LEAN);
  const cos = Math.cos(LEAN);
  // a point `along` a stripe that sits `across` from the leg's middle (bowed: hollow side forward)
  const point = (along, across) => {
    const a = across - 0.9 * (along - 0.06) ** 2;
    return [along * sin + a * cos, along * cos - a * sin];
  };
  g.fillStyle = P.stripe;
  soft(g, 2);
  // back to front: how far across, width, where it ends toward the knee and toward the hip
  [[-0.255, 0.046, -0.02, 1], [-0.143, 0.058, -0.17, 1], [-0.031, 0.06, -0.1, 1], [0.081, 0.054, -0.2, 0.2], [0.193, 0.042, -0.09, 0.12]].forEach(([across, w, lo, hi]) => {
    // the stretch of it that lies on the leg, clear of the edges (but right up to the edge
    // round the top of the haunch, where the two sides' halves join into one stripe over it)
    let a0 = null;
    let a1 = null;
    for (let a = lo; a <= hi; a += 0.01) {
      const [z, y] = point(a, across);
      if (Math.abs(z) < radius(y) * (y > len / 2 ? 1 : 0.9)) {
        if (a0 === null) a0 = a;
        a1 = a;
      } else if (a0 !== null) break;
    }
    if (a0 === null || a1 - a0 < 0.05) return;
    const top = point(a1, across)[1] > len / 2 ? 0.7 : 0; // (not pointed where it goes over the top)
    const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => point(a1 + (a0 - a1) * k, across));
    taper(g, pts, w, top, onto(false));
    taper(g, pts, w, top, onto(true));
  });
  // short bars across the back edge (u = 0.5) and the front edge (u = 0, wrapping)
  [0.7, 0.52, 0.34].forEach((v) => taper(g, [[W * 0.5 - 15, H * (1 - v) - 4], [W * 0.5, H * (1 - v) + 3], [W * 0.5 + 15, H * (1 - v) - 4]], 11));
  [0, W].forEach((x) => [0.62, 0.44, 0.27].forEach((v) => taper(g, [[x - 11, H * (1 - v) - 3], [x, H * (1 - v) + 3], [x + 11, H * (1 - v) - 3]], 10)));
  hard(g);
}

// All four legs on one sheet (James 2026-12-05 建模: the legs are drawn as one mesh, so they
// share one texture): the haunch, the front leg, the shank, the hind foot and the plain paw.
// `cells` says where each one is; rig.js squeezes that part's 0..1 UVs into its cell, half a
// texel in from the edge so that nothing bleeds in from the neighbour.
export function legAtlas(thigh) {
  const W = 384, H = 256;
  const { c, g } = makeCanvas(W, H, null);
  const cells = {};
  const put = (name, x, y, w, h, paint) => {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    paint(g, w, h);
    g.restore();
    // [u at 0, u span, v at 0, v span]
    cells[name] = [(x + 0.5) / W, (w - 1) / W, 1 - (y + h - 0.5) / H, (h - 1) / H];
  };
  put('thigh', 0, 0, 256, 256, (q, w, h) => paintThigh(q, w, h, ...thigh));
  put('leg', 256, 0, 64, 128, paintLeg);
  put('shank', 320, 0, 64, 128, (q, w, h) => paintHindLeg(q, w, h, 0, 0.4, [0.3, 0.66]));
  put('meta', 256, 128, 64, 128, (q, w, h) => paintHindLeg(q, w, h, 0.4, 0.8, [0.5]));
  put('paw', 320, 128, 64, 128, (q, w, h) => { q.fillStyle = P.light; q.fillRect(0, 0, w, h); });
  return { texture: toTexture(c), cells };
}

export function tailTexture() {
  // the tail tube (body.js): u runs along the tail (x), v around it (y)
  const W = 256, H = 16;
  const { c, g } = makeCanvas(W, H, P.body);
  g.fillStyle = P.stripe;
  // rings, a little wider toward the tip, then the dark tip itself
  [0.14, 0.27, 0.4, 0.53, 0.66, 0.78].forEach((u, i) => g.fillRect(W * u, 0, 13 + i * 1.6, H));
  g.fillRect(W * 0.89, 0, W * 0.11, H);
  return toTexture(c);
}

export function toonGradient() {
  const data = new Uint8Array([110, 190, 255]);
  const t = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// One continuous coat for the body tube (see body.js).
//   x: along the body's surface from the tail root to the chest front. Stripes are placed by
//      spine position (0 = rump, 1 = chest front) and `U` (body.js bodyU) turns that into x.
//   y: around the body, 0 = top of the back, H/4 = right flank, H/2 = belly, 3H/4 = left flank
// The canvas is taller than wide because the body is about twice as far round as it is long:
// a stripe drawn here keeps its proportions on the cat instead of being pulled into a swirl.
// Markings (mackerel-style, continuing the lines on the back of the head): a bold line down
// the spine with a thin one either side, rib stripes hanging off them down each flank and
// curling over the haunch, arcs and bars round the rump, a pale belly and chest, two necklaces.
export function bodyTexture(U = (s) => s) {
  // (about 200 texels to a unit of cat each way, as fine as the old three-ball body's sheets
  // were round it, in 1.2 MB: a 512 x 1024 sheet looked no better on the cat and took 2 MB)
  const W = 384, H = 768;
  const { c, g } = makeCanvas(W, H, null);
  const PX = W / 512; // blur radii below are in 512ths of the sheet's width
  const X = (s) => U(s) * W;
  // how wide a stripe of spine-length w comes out on the canvas, mid body
  const K = (U(0.6) - U(0.4)) / 0.2;
  // both flanks at once: a = 0 on the spine .. 0.5 on the belly line
  const both = (fn) => {
    fn((u, a) => [X(u), a * H]);
    fn((u, a) => [X(u), (1 - a) * H]);
  };

  // the ground colours only change round the body, so they are painted on a strip one texel
  // wide and pulled out along the sheet (gradient fills of the whole sheet were the slow part):
  // a slightly deeper silver saddle along the back, a pale belly fading up into the flanks
  {
    const strip = makeCanvas(1, H, P.body);
    [0, H].forEach((y0) => {
      const sad = strip.g.createLinearGradient(0, y0 - H * 0.16, 0, y0 + H * 0.16);
      sad.addColorStop(0, 'rgba(66,68,75,0)');
      sad.addColorStop(0.5, 'rgba(66,68,75,0.2)');
      sad.addColorStop(1, 'rgba(66,68,75,0)');
      strip.g.fillStyle = sad;
      strip.g.fillRect(0, y0 - H * 0.16, 1, H * 0.32);
    });
    const bel = strip.g.createLinearGradient(0, H * 0.33, 0, H * 0.67);
    bel.addColorStop(0, 'rgba(207,208,209,0)');
    bel.addColorStop(0.22, P.light);
    bel.addColorStop(0.78, P.light);
    bel.addColorStop(1, 'rgba(207,208,209,0)');
    strip.g.fillStyle = bel;
    strip.g.fillRect(0, H * 0.33, 1, H * 0.34);
    g.imageSmoothingEnabled = false;
    g.drawImage(strip.c, 0, 0, 1, H, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
  }
  // a pale chest front
  // (a soft-edged pale oval: a gradient, as a blurred shape this size is slow to draw)
  g.save();
  g.translate(W, H * 0.5);
  g.scale((W - X(0.75)) / (H * 0.25), 1);
  const chest = g.createRadialGradient(0, 0, H * 0.21, 0, 0, H * 0.28);
  chest.addColorStop(0, P.light);
  chest.addColorStop(1, 'rgba(207,208,209,0)');
  g.fillStyle = chest;
  g.fillRect(-H * 0.3, -H * 0.3, H * 0.3, H * 0.6);
  g.restore();

  g.strokeStyle = P.stripe;
  g.fillStyle = P.stripe;
  soft(g, 3 * PX);
  // the spine: one bold line (it straddles y = 0 / H) and a thin line either side
  [0, H].forEach((y0) => stroke(g, [[X(0.03), y0], [X(0.5), y0], [X(0.9), y0]], H * 0.03));
  both((p) => {
    taper(g, [p(0.1, 0.05), p(0.3, 0.047), p(0.52, 0.045)], H * 0.016);
    taper(g, [p(0.56, 0.045), p(0.72, 0.046), p(0.88, 0.04)], H * 0.015);
  });
  // rib stripes: each hangs off the spine lines, bows a little and ends in a point short of
  // the belly; long and short ones alternate and no two are quite alike
  both((p) => {
    const rib = (u, a1, lean, w, bow = 0, a0 = 0.078) => {
      const at = (k, du) => p(u + lean * k + du, a0 + (a1 - a0) * k);
      taper(g, [at(0, 0), at(0.3, bow), at(0.68, bow * 0.8), at(1, 0)], W * w * K, 0.55);
    };
    // over the haunch: curling forward round the hip
    rib(0.08, 0.23, 0.02, 0.04, 0.008, 0.09);
    rib(0.165, 0.31, 0.04, 0.052, 0.012);
    rib(0.265, 0.35, 0.06, 0.058, 0.014);
    // the ribs
    rib(0.37, 0.25, 0.0, 0.042, 0.008);
    rib(0.455, 0.35, -0.035, 0.058, 0.01);
    rib(0.55, 0.27, -0.03, 0.044, -0.006);
    rib(0.635, 0.34, -0.05, 0.055, -0.008);
    // the shoulder
    rib(0.735, 0.26, -0.045, 0.046, -0.01);
    rib(0.825, 0.2, -0.04, 0.04, -0.008);
    // short dashes low on the flank between two ribs, like the broken bars on a real coat
    taper(g, [p(0.375, 0.29), p(0.368, 0.325), p(0.355, 0.355)], W * 0.034 * K);
    taper(g, [p(0.545, 0.305), p(0.532, 0.335), p(0.515, 0.36)], W * 0.032 * K);
    taper(g, [p(0.705, 0.3), p(0.69, 0.325), p(0.675, 0.345)], W * 0.028 * K);
  });
  // the rump, laid out as it is seen from behind (x to the cat's right, y up, the tail root in
  // the middle, 1 = the body's full radius) and mapped back onto the tube's rounded end: the
  // rib stripes carry on round it as arcs either side of the tail, so the view the player has
  // most of the time is striped as well (James 2026-12-05 建模: it was a blank disc with a blot
  // each side of the tail)
  [1, -1].forEach((sx) => {
    const rear = (x, y) => {
      const rho = Math.min(Math.hypot(x, y), 0.999);
      const a = Math.atan2(x * sx, y) / (Math.PI * 2);
      return [X((1 - Math.pow(1 - Math.pow(rho, 2.4), 1 / 2.4)) / 2), H * (a < 0 ? a + 1 : a)];
    };
    const arc = (rho, a0, a1) => [0, 0.33, 0.67, 1].map((k) => [rho * Math.sin(a0 + (a1 - a0) * k), rho * Math.cos(a0 + (a1 - a0) * k)]);
    taper(g, arc(0.4, 0.75, 2.2), 0.12, 0, rear);
    taper(g, arc(0.62, 1.55, 2.5), 0.13, 0, rear);
  });
  // necklaces across the chest front
  const neck = (s0, s1, a0, w) => taper(g, [[X(s0), H * a0], [X(s0 + (s1 - s0) * 0.8), H * (0.5 - (0.5 - a0) * 0.45)], [X(s1), H * 0.5], [X(s0 + (s1 - s0) * 0.8), H * (0.5 + (0.5 - a0) * 0.45)], [X(s0), H * (1 - a0)]], W * w * K);
  neck(0.845, 0.9, 0.27, 0.028);
  neck(0.925, 0.96, 0.3, 0.022);
  hard(g);
  return toTexture(c);
}
