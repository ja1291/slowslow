// 介面大小 (James 2026-12-06): on a computer the HUD, menus and panels were laid out for a phone
// and looked tiny at 1920×1080 and 2K. Every UI layer (everything on <body> except the 3D view and
// the full-screen fades) gets CSS `zoom: var(--ui)`, so the whole UI grows like a browser zoom while
// the 3D scene keeps its full resolution.
//
// Auto size, mouse/trackpad screens only: the browser window measured against 1280×760, never below
// 100%, at most 220% — so 1920×1080 ≈ 125%, 2560×1440 ≈ 170%, and a smaller window shrinks it again.
// Phones and tablets (touch as the main pointer) stay at 100%, exactly as before.
// A 介面大小 slider in 視野 multiplies that by 80–150% and is remembered on this device.
//
// Helpers for code that places UI by screen pixels: px measured on screen (clientX, a projected
// point, getBoundingClientRect) are divided by ui() before they are written into a zoomed element.
const KEY = 'slowslow.uiScale';
const BASE_W = 1280;
const BASE_H = 760;
let scale = 1;
let manual = 1;
try { manual = Math.min(1.5, Math.max(0.8, Number(localStorage.getItem(KEY)) || 1)); } catch {}
const listeners = new Set();

export function autoScale(w = innerWidth, h = innerHeight) {
  const fine = matchMedia('(pointer: fine)').matches;
  if (!fine) return 1;
  return Math.min(2.2, Math.max(1, Math.min(w / BASE_W, h / BASE_H)));
}

export function apply() {
  let s = autoScale() * manual;
  // never so big that a phone-width panel (≈360 px) no longer fits the window
  s = Math.min(s, Math.max(0.8, Math.min(innerWidth / 380, innerHeight / 560)));
  s = Math.round(s * 100) / 100;
  if (s === scale && document.documentElement.style.getPropertyValue('--ui')) return;
  scale = s;
  document.documentElement.style.setProperty('--ui', String(s));
  for (const f of listeners) f(s);
}

export const ui = () => scale;
export const manualScale = () => manual;
export function setManual(v) {
  manual = Math.min(1.5, Math.max(0.8, Number(v) || 1));
  try { localStorage.setItem(KEY, String(manual)); } catch {}
  apply();
}
export const onScale = (f) => listeners.add(f);

apply();
addEventListener('resize', apply);
matchMedia('(pointer: fine)').addEventListener?.('change', apply);
