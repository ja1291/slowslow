// Spatial grid + collision helpers shared by the cat, the car and traffic.
// A solid is { min, max, enabled, poly? }: min/max are its bounds (THREE.Vector3-like with x,y,z);
// when `poly` ([[x,z], ...], any simple polygon) is given the footprint is that polygon,
// otherwise it is the box itself.

export class Grid {
  constructor(cell = 32) {
    this.cell = cell;
    this.map = new Map();
    this.stamp = 0;
  }
  key(i, j) { return i * 73856093 ^ j * 19349663; }
  add(item, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = this.key(i, j);
        let b = this.map.get(k);
        if (!b) this.map.set(k, (b = []));
        b.push(item);
      }
    }
  }
  remove(item, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const b = this.map.get(this.key(i, j));
        if (!b) continue;
        const n = b.indexOf(item);
        if (n >= 0) b.splice(n, 1);
      }
    }
  }
  // unique items whose cells touch the rectangle; `out` is reused to avoid garbage
  query(x0, z0, x1, z1, out = []) {
    out.length = 0;
    const c = this.cell;
    const s = ++this.stamp;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const b = this.map.get(this.key(i, j));
        if (!b) continue;
        for (const it of b) {
          if (it._q === s) continue;
          it._q = s;
          out.push(it);
        }
      }
    }
    return out;
  }
}

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// The same test, made fast for a big polygon tested many times (rivers have 300 corners and the
// city's lot finding asks thousands of times at start-up): the edges are filed by 10-unit bands of z,
// so a point only looks at the edges its own band crosses. Same answer as pointInPoly. (James
// 2026-12-05「有辦法增加讀取速度或效率嗎」)
const BAND = 10;
export function polyTester(poly) {
  let z0 = Infinity; let z1 = -Infinity; let x0 = Infinity; let x1 = -Infinity;
  for (const [x, z] of poly) { if (z < z0) z0 = z; if (z > z1) z1 = z; if (x < x0) x0 = x; if (x > x1) x1 = x; }
  const n = Math.max(1, Math.ceil((z1 - z0) / BAND) + 1);
  const bands = Array.from({ length: n }, () => []);
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    const a = Math.floor((Math.min(zi, zj) - z0) / BAND);
    const b = Math.floor((Math.max(zi, zj) - z0) / BAND);
    for (let k = Math.max(0, a); k <= Math.min(n - 1, b); k++) bands[k].push(xi, zi, xj, zj);
  }
  return (x, z) => {
    if (z < z0 || z > z1 || x > x1) return false;
    const e = bands[Math.floor((z - z0) / BAND)];
    let inside = false;
    for (let k = 0; k < e.length; k += 4) {
      const xi = e[k]; const zi = e[k + 1]; const xj = e[k + 2]; const zj = e[k + 3];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
}

// closest point on segment ab to p
export function closestOnSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const L = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return [ax + dx * t, az + dz * t, t];
}

// push a circle (p.x, p.z, r) out of a solid's footprint; returns true if it moved
export function pushCircle(p, r, s) {
  if (!s.poly) {
    const cx = Math.min(Math.max(p.x, s.min.x), s.max.x);
    const cz = Math.min(Math.max(p.z, s.min.z), s.max.z);
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      p.x = cx + (dx / d) * r;
      p.z = cz + (dz / d) * r;
    } else {
      const pen = [p.x - s.min.x, s.max.x - p.x, p.z - s.min.z, s.max.z - p.z];
      const i = pen.indexOf(Math.min(...pen));
      if (i === 0) p.x = s.min.x - r;
      else if (i === 1) p.x = s.max.x + r;
      else if (i === 2) p.z = s.min.z - r;
      else p.z = s.max.z + r;
    }
    return true;
  }
  if (p.x + r < s.min.x || p.x - r > s.max.x || p.z + r < s.min.z || p.z - r > s.max.z) return false;
  const poly = s.poly;
  let best = Infinity;
  let bx = 0;
  let bz = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [qx, qz] = closestOnSeg(p.x, p.z, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    const d = (p.x - qx) ** 2 + (p.z - qz) ** 2;
    if (d < best) { best = d; bx = qx; bz = qz; }
  }
  const inside = pointInPoly(p.x, p.z, poly);
  if (!inside && best >= r * r) return false;
  const d = Math.sqrt(best) || 1e-6;
  let nx = (p.x - bx) / d;
  let nz = (p.z - bz) / d;
  if (inside) { nx = -nx; nz = -nz; }
  p.x = bx + nx * r;
  p.z = bz + nz * r;
  return true;
}

// is (x, z) on the solid's footprint (within margin m)?
export function overFootprint(x, z, m, s) {
  if (x + m < s.min.x || x - m > s.max.x || z + m < s.min.z || z - m > s.max.z) return false;
  if (!s.poly) return true;
  return pointInPoly(x, z, s.poly);
}
