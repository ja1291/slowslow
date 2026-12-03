import * as THREE from 'three';
import { PALETTE as P } from './palette.js';

// Painted eye decal, redrawn when the mood changes the eye shape.
//
// Shape (from James's photos): a "lemon" eye. The inner corner is a point that dips down
// toward the nose with a small dark tear-line; the outer side is round, not pointed;
// the lower edge is a full curve. Olive-green iris with a darker rim, medium pupil.
//
// Expressions come from two lids cutting across that fixed shape:
//   open   upper lid height (1 = fully open)
//   arch   upper lid curve (1 = rounded, 0 = flat straight line = unimpressed)
//   slope  lid tilt (+ = outer side lower / sad, - = inner side lower / cross)
//   squint lower lid raised (0..1)

const CW = 128;
const CH = 96;
const EYE_TOP = 8;
const EYE_BOTTOM = 90;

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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25 * (CH / CW)), mat);
  mesh.renderOrder = 2;

  // the inner corner (toward the nose) is on the canvas left for the eye at +x
  const X = (x) => (side > 0 ? x : CW - x);
  let last = '';

  function eyeShape() {
    g.beginPath();
    g.moveTo(X(10), 62);                                 // inner corner, dipping down
    g.bezierCurveTo(X(22), 22, X(68), 4, X(102), 14);     // upper edge rising
    g.bezierCurveTo(X(124), 22, X(127), 56, X(112), 72);  // round outer side
    g.bezierCurveTo(X(92), 94, X(40), 94, X(10), 62);     // full lower curve
    g.closePath();
  }

  // upper lid: a quadratic across the eye; its middle sits `arch * 14` px above lidY
  function lidLine(lidY, arch, slope) {
    return [[X(-12), lidY - slope * 10], [X(64), lidY - arch * 28], [X(140), lidY + slope * 10]];
  }

  function tearLine(y) {
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(X(12), y);
    g.lineTo(X(5), y + 12);
    g.stroke();
  }

  function draw({ open, pupil, slope, arch, squint, closed }) {
    const key = [open, pupil, slope, arch, squint, closed].join('|');
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, CW, CH);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = P.outline;

    if (open < 0.07) {
      // closed: happy ^^, sleeping curve, or a plain line (blink / calm)
      g.lineWidth = 5;
      g.beginPath();
      if (closed === 'happy') {
        g.moveTo(X(14), 66);
        g.quadraticCurveTo(X(64), 22, X(116), 60);
      } else if (closed === 'sleep') {
        g.moveTo(X(12), 54);
        g.quadraticCurveTo(X(64), 80, X(116), 50);
      } else {
        g.moveTo(X(12), 62);
        g.quadraticCurveTo(X(64), 70, X(116), 58);
      }
      g.stroke();
      tearLine(closed === 'happy' ? 64 : 60);
      tex.needsUpdate = true;
      return;
    }

    const lidY = EYE_TOP + (1 - open) * (EYE_BOTTOM - EYE_TOP);
    const lid = lidLine(lidY, arch, slope);
    const lowY = EYE_BOTTOM + 6 - squint * 34;

    const lidPath = (pad = 0) => {
      g.moveTo(lid[0][0], lid[0][1] - pad);
      g.quadraticCurveTo(lid[1][0], lid[1][1] - pad, lid[2][0], lid[2][1] - pad);
    };
    const lowPath = (pad = 0) => {
      g.lineTo(lid[2][0], lowY + 4 + pad);
      g.quadraticCurveTo(X(64), lowY - 6 + pad, X(-12), lowY + 4 + pad);
    };
    // the visible opening: between the upper lid and the (possibly raised) lower lid
    const opening = (pad = 0) => {
      g.beginPath();
      lidPath(pad);
      lowPath(pad);
      g.closePath();
    };

    // iris + pupil + catchlight inside eye shape ∩ opening
    g.save();
    eyeShape();
    g.clip();
    opening();
    g.clip();
    const cx = X(66);
    const cy = 52;
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, 50);
    grad.addColorStop(0, '#cdc98a');
    grad.addColorStop(0.55, P.eye);
    grad.addColorStop(0.85, '#7c803f');
    grad.addColorStop(1, '#5a5e30');
    g.fillStyle = grad;
    g.fillRect(0, 0, CW, CH);
    g.fillStyle = '#1f2026';
    g.beginPath();
    g.ellipse(cx, cy + 2, 7 + pupil * 18, 30, 0, 0, Math.PI * 2);
    g.fill();
    if (open > 0.6 && squint < 0.3) {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(X(52), Math.max(lidY + 12, 30), 5, 0, Math.PI * 2);
      g.fill();
    }
    // soft shadow cast by the upper lid
    g.strokeStyle = 'rgba(31,32,38,0.35)';
    g.lineWidth = 10;
    g.beginPath();
    lidPath();
    g.stroke();
    g.restore();

    g.strokeStyle = P.outline;
    // eye outline, only where the lids leave it uncovered
    g.save();
    opening(2);
    g.clip();
    g.lineWidth = 3;
    eyeShape();
    g.stroke();
    g.restore();
    // lid edges, only across the eye
    g.save();
    eyeShape();
    g.clip();
    g.lineWidth = 4.5;
    g.beginPath();
    lidPath();
    g.stroke();
    if (squint > 0.05) {
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(lid[2][0], lowY + 4);
      g.quadraticCurveTo(X(64), lowY - 6, X(-12), lowY + 4);
      g.stroke();
    }
    g.restore();
    tearLine(60);
    tex.needsUpdate = true;
  }

  return { mesh, draw };
}
