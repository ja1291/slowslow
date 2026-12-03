// A small north-up map in the corner: streets, the river, parks, landmarks, the commute to 東吳
// (blue), home (orange) and the cat. The whole city is drawn once into an offscreen canvas; each
// frame copies the window around the cat.

const SCALE = 0.16; // offscreen pixels per world unit
const VIEW = 360; // world units shown across the minimap

export function createMinimap(canvas, city, world) {
  const b = city.bounds;
  const W = Math.ceil((b.x1 - b.x0) * SCALE);
  const H = Math.ceil((b.z1 - b.z0) * SCALE);
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const g = off.getContext('2d');
  const X = (x) => (x - b.x0) * SCALE;
  const Z = (z) => (z - b.z0) * SCALE;
  g.fillStyle = '#e6e1d6';
  g.fillRect(0, 0, W, H);
  const poly = (pts, fill) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
  };
  // water and green from the city's own data
  city.waterPolys.forEach((w) => poly(w, '#9cc5d8'));
  city.parkPolys.forEach((p) => poly(p, '#c9dcae'));
  city.landmarks.forEach((l) => poly(l.poly, l.area ? '#c9dcae' : '#cdb89a'));
  const lineOf = (pts, w, color) => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.lineWidth = w;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
  };
  for (const r of city.roads) if (!r.elevated) lineOf(r.pts, Math.max(1.5, r.half * 2 * SCALE), '#ffffff');
  for (const r of city.roads) if (r.elevated) lineOf(r.pts, 1.5, '#b9b4aa');
  lineOf(city.route, 2.5, '#3f86d8');

  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const home = world.carSpot.pos;
  function update(pos, heading, indoors) {
    canvas.parentElement.classList.toggle('hide', indoors);
    if (indoors) return;
    const s = size / (VIEW * SCALE);
    ctx.save();
    ctx.fillStyle = '#e6e1d6';
    ctx.fillRect(0, 0, size, size);
    ctx.setTransform(s, 0, 0, s, size / 2 - X(pos.x) * s, size / 2 - Z(pos.z) * s);
    ctx.drawImage(off, 0, 0);
    ctx.restore();
    // home
    const hx = size / 2 + (home.x - pos.x) * SCALE * s;
    const hz = size / 2 + (home.z - pos.z) * SCALE * s;
    const clamp = (v) => Math.max(6, Math.min(size - 6, v));
    ctx.fillStyle = '#f08a5d';
    ctx.beginPath();
    ctx.arc(clamp(hx), clamp(hz), 4, 0, Math.PI * 2);
    ctx.fill();
    // the cat, pointing where it faces
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-heading + Math.PI);
    ctx.fillStyle = '#2b2d33';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return { update };
}
