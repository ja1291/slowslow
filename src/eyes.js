import * as THREE from 'three';
import { PALETTE as P } from './palette.js';

// Painted eye decal, redrawn when the mood changes the eye shape.
// Reference: James's two photos (looking up at the camera / peeking round the door):
// big rounded almond eyes, olive-green iris with a darker rim, medium pupil,
// upper lid sagging toward the outer corner, giving a calm, slightly heavy gaze.

const CW = 128;
const CH = 90;
const CORNER_Y = 46;
const BOTTOM_Y = 78;
const TOP_MIN_Y = 12;

export function createEye(side) {
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26 * (CH / CW)), mat);
  mesh.renderOrder = 2;

  // inner corner (toward the nose) is on the canvas left for the eye at +x
  const dir = side > 0 ? 1 : -1;
  const X = (x) => (dir > 0 ? x : CW - x);
  let last = '';

  function draw({ open, pupil, slope, closed }) {
    const key = [open, pupil, slope, closed].map((v) => (typeof v === 'number' ? v.toFixed(3) : v)).join('|');
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, CW, CH);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = P.outline;

    const xi = X(14);   // inner corner
    const xo = X(114);  // outer corner
    const yi = CORNER_Y + 1;
    const yo = CORNER_Y - 2;

    if (open < 0.07) {
      // closed: happy ^^, peaceful sleep curve, or a plain line (blink)
      g.lineWidth = 5;
      g.beginPath();
      if (closed === 'happy') {
        g.moveTo(xi, 60);
        g.quadraticCurveTo(X(64), 22, xo, 58);
      } else if (closed === 'sleep') {
        g.moveTo(xi, 44);
        g.quadraticCurveTo(X(64), 70, xo, 42);
      } else {
        g.moveTo(xi, yi + 4);
        g.quadraticCurveTo(X(64), 58, xo, yo + 4);
      }
      g.stroke();
      tex.needsUpdate = true;
      return;
    }

    // upper lid: passes through the corners; its highest point moves with `open`, and `slope`
    // pulls the apex toward the inner corner so the lid sags over the outer side (her heavy-lidded look)
    const midY = CORNER_Y - open * (CORNER_Y - TOP_MIN_Y);
    const ctrlY = 2 * midY - (yi + yo) / 2;
    const ctrlX = X(64 - slope * 34);

    const eyePath = () => {
      g.beginPath();
      g.moveTo(xi, yi);
      g.quadraticCurveTo(ctrlX, ctrlY, xo, yo);
      // lower edge: rounded bowl back to the inner corner
      g.bezierCurveTo(X(112), BOTTOM_Y + 6, X(18), BOTTOM_Y + 6, xi, yi);
      g.closePath();
    };

    // iris, clipped to the eye opening
    g.save();
    eyePath();
    g.clip();
    const cx = X(64);
    const cy = 50;
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 40);
    grad.addColorStop(0, '#cbc887');
    grad.addColorStop(0.62, P.eye);
    grad.addColorStop(0.9, '#7c803f');
    grad.addColorStop(1, '#5d6132');
    g.fillStyle = grad;
    g.fillRect(0, 0, CW, CH);
    // pupil: slit (0) to round (1)
    g.fillStyle = '#1f2026';
    g.beginPath();
    g.ellipse(cx, cy + 2, 6 + pupil * 17, 25, 0, 0, Math.PI * 2);
    g.fill();
    // catchlight
    if (open > 0.45) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(X(50), 36, 5, 0, Math.PI * 2);
      g.fill();
    }
    // soft shadow under the upper lid
    g.strokeStyle = 'rgba(31,32,38,0.35)';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(xi, yi);
    g.quadraticCurveTo(ctrlX, ctrlY, xo, yo);
    g.stroke();
    g.restore();

    // thin rim all round, slightly heavier on the upper lid
    g.strokeStyle = P.outline;
    g.lineWidth = 2.5;
    eyePath();
    g.stroke();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(xi, yi);
    g.quadraticCurveTo(ctrlX, ctrlY, xo, yo);
    g.stroke();
    tex.needsUpdate = true;
  }

  return { mesh, draw };
}
