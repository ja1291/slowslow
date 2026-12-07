import * as THREE from 'three';
import { toon } from '../parts.js';

// Things 林慢慢 can buy with 小魚乾 and put in the flat. Each item knows its price, which shop
// sells it, its footprint (w along x, d along z, before rotation), how to build its model, the
// solid boxes the cat collides with / jumps onto (local coordinates, item centred on 0,0), and
// what the cat does with it.
//
// Toy scale: the cat is ~1.75 tall; the bed top is 3.3; a jump reaches ~3.4.

const M = (c) => toon(c);
// the 雙人床: how high someone lies under its duvet, and how high they sit on top of it
export const BED_LIE = 2.75;
export const BED_TOP = 3.2;
function add(g, geo, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// souvenirs from the family's trips: small models of each place, one per destination
function souvenirs() {
  const S = {};
  const mk = (id, name, desc, kind, build, extra = {}) => {
    S[id] = { name, price: 30, sold: [], souvenir: true, cat: kind === 'wall' ? 'wall' : kind === 'big' ? 'furniture' : 'small', small: kind === 'small', size: kind === 'big' ? 'm' : undefined, wall: kind === 'wall', wallY: 4.4, points: 10, w: kind === 'big' ? 1.8 : 1.0, d: kind === 'big' ? 1.8 : kind === 'wall' ? 0.2 : 1.0, desc: `旅行紀念品・${desc}`, build, solids: kind === 'big' ? [[-0.8, 0.8, -0.8, 0.8, 0, 1.0]] : [], use: null, ...extra };
  };
  const base = (g, col = '#3b3e46') => add(g, new THREE.CylinderGeometry(0.38, 0.42, 0.1, 14), M(col), 0, 0.05, 0);
  const tower = (col, h, w) => (g) => { base(g); for (let k = 0; k < 4; k++) { const t = 1 - k / 4; add(g, B(w * t, h / 4, w * t), M(col), 0, 0.1 + h / 8 + (k * h) / 4, 0); } add(g, new THREE.ConeGeometry(0.04, 0.3, 6), M(col), 0, 0.1 + h + 0.15, 0); };
  const plate = (bg, fg) => (g) => { const d = add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), M(bg), 0, 0, 0); d.rotation.x = Math.PI / 2; const c = add(g, new THREE.CircleGeometry(0.45, 18), M(fg), 0, 0, 0.04); void c; };
  const globe = (inner) => (g) => { base(g, '#8a5a36'); add(g, new THREE.SphereGeometry(0.22, 8, 6), M(inner), 0, 0.3, 0); const gl = add(g, new THREE.SphereGeometry(0.36, 16, 12), new THREE.MeshLambertMaterial({ color: '#dff0fa', transparent: true, opacity: 0.35 }), 0, 0.42, 0); gl.castShadow = false; };
  mk('sv_tainan', '赤崁樓模型', '台南帶回來的小樓閣。', 'small', (g) => { base(g); add(g, B(0.6, 0.35, 0.45), M('#b8473a'), 0, 0.28, 0); add(g, new THREE.ConeGeometry(0.5, 0.25, 4), M('#5a3a30'), 0, 0.57, 0).rotation.y = Math.PI / 4; });
  mk('sv_hualien', '大理石小貓', '花蓮的大理石刻的，冰冰的。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.28, 12, 8), M('#ece9e4'), 0, 0.25, 0).scale.set(1, 0.8, 1.2); add(g, new THREE.SphereGeometry(0.2, 12, 8), M('#ece9e4'), 0, 0.5, 0.2); for (const sx of [-0.1, 0.1]) add(g, new THREE.ConeGeometry(0.06, 0.12, 4), M('#ece9e4'), sx, 0.66, 0.2); });
  mk('sv_jiufen', '紅燈籠', '九份老街的燈籠，掛起來很有氣氛。', 'wall', (g) => { add(g, new THREE.SphereGeometry(0.45, 14, 10), M('#d8402a'), 0, 0, 0.3).scale.set(1, 1.15, 1); for (const y of [0.5, -0.5]) add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), M('#e6b422'), 0, y, 0.3); add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), M('#e6b422'), 0, -0.75, 0.3); }, { wallY: 5 });
  mk('sv_kenting', '貝殼風鈴', '墾丁海邊撿的貝殼做的。', 'small', (g) => { base(g, '#e8dcc6'); for (let k = 0; k < 5; k++) add(g, new THREE.ConeGeometry(0.09, 0.2, 8), M(['#f3d6c8', '#f2e2b8', '#e9c0b0'][k % 3]), Math.cos(k) * 0.2, 0.25, Math.sin(k) * 0.2).rotation.x = Math.PI; });
  mk('sv_sunmoon', '紅茶禮盒', '日月潭的紅茶，盒子好看到捨不得丟。', 'small', (g) => { add(g, B(0.7, 0.35, 0.5), M('#7a2f2a'), 0, 0.18, 0); add(g, B(0.72, 0.08, 0.52), M('#e6b422'), 0, 0.3, 0); });
  mk('sv_alishan', '檜木小火車', '阿里山小火車的木頭模型。', 'small', (g) => { add(g, B(0.8, 0.3, 0.32), M('#c0442a'), 0, 0.22, 0); add(g, B(0.3, 0.2, 0.3), M('#c0442a'), 0.25, 0.45, 0); for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) add(g, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), M('#2f3036'), x, 0.08, z).rotation.x = Math.PI / 2; });
  mk('sv_tokyo', '東京鐵塔模型', '紅白相間的小鐵塔。', 'small', tower('#e2462e', 1.0, 0.36));
  mk('sv_kyoto', '招福貓', '舉著右手招福的白色陶瓷貓。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.3, 14, 10), M('#f6f3ee'), 0, 0.3, 0).scale.set(1, 1.1, 0.9); add(g, new THREE.SphereGeometry(0.24, 14, 10), M('#f6f3ee'), 0, 0.72, 0.02); for (const sx of [-0.13, 0.13]) add(g, new THREE.ConeGeometry(0.07, 0.14, 4), M('#f6f3ee'), sx, 0.95, 0); const paw = add(g, new THREE.SphereGeometry(0.08, 8, 6), M('#f6f3ee'), 0.27, 0.78, 0.08); void paw; add(g, new THREE.TorusGeometry(0.2, 0.03, 6, 14), M('#c0392b'), 0, 0.5, 0.02).rotation.x = Math.PI / 2 - 0.2; add(g, new THREE.SphereGeometry(0.05, 8, 6), M('#e6b422'), 0, 0.45, 0.22); });
  mk('sv_fuji', '富士山雪花球', '搖一搖會下雪的富士山。', 'small', globe('#5b74a8'));
  mk('sv_seoul', '韓國傳統面具', '笑得很開心的木雕面具。', 'wall', (g) => { const f = add(g, new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#e9c79a'), 0, 0, 0); f.rotation.x = Math.PI / 2; f.scale.set(1, 0.4, 1.25); for (const sx of [-0.18, 0.18]) add(g, B(0.14, 0.04, 0.04), M('#2f3036'), sx, 0.15, 0.22); add(g, new THREE.TorusGeometry(0.16, 0.03, 6, 12, Math.PI), M('#7a3b33'), 0, -0.15, 0.22).rotation.z = Math.PI; });
  mk('sv_hongkong', '叮叮車模型', '雙層的綠色電車。', 'small', (g) => { add(g, B(0.4, 0.6, 0.8), M('#3f7a4a'), 0, 0.35, 0); add(g, B(0.42, 0.06, 0.82), M('#f2ece0'), 0, 0.38, 0); for (const y of [0.25, 0.52]) add(g, B(0.42, 0.1, 0.6), M('#dff0fa'), 0, y, 0); });
  mk('sv_bangkok', '金色大象', '鼻子往上翹，帶來好運。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.3, 12, 8), M('#e6b422'), 0, 0.35, 0).scale.set(1.2, 0.9, 0.9); add(g, new THREE.SphereGeometry(0.18, 10, 8), M('#e6b422'), 0.35, 0.5, 0); add(g, new THREE.CylinderGeometry(0.04, 0.06, 0.3, 6), M('#e6b422'), 0.5, 0.55, 0).rotation.z = -0.7; for (const [x, z] of [[-0.2, -0.12], [-0.2, 0.12], [0.18, -0.12], [0.18, 0.12]]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), M('#e6b422'), x, 0.1, z); });
  mk('sv_halong', '斗笠小船', '木頭雕的下龍灣帆船。', 'small', (g) => { add(g, B(0.8, 0.15, 0.25), M('#8a5a3a'), 0, 0.1, 0); const sail = add(g, new THREE.ConeGeometry(0.3, 0.6, 3), M('#e0c48a'), 0, 0.5, 0); sail.scale.z = 0.15; });
  mk('sv_singapore', '鳥籠吊飾', '藤編的小鳥籠。', 'small', (g) => { base(g, '#a87e52'); add(g, new THREE.CylinderGeometry(0.28, 0.28, 0.55, 12, 1, true), new THREE.MeshLambertMaterial({ color: '#c7a26a', wireframe: true }), 0, 0.38, 0); add(g, new THREE.ConeGeometry(0.3, 0.2, 12), M('#a87e52'), 0, 0.75, 0); });
  mk('sv_bali', '木雕貓頭鷹', '峇里島手刻的，眼睛大大的。', 'small', (g) => { add(g, new THREE.CylinderGeometry(0.22, 0.28, 0.7, 10), M('#8a5a36'), 0, 0.35, 0); for (const sx of [-0.1, 0.1]) { add(g, new THREE.CircleGeometry(0.08, 12), M('#f2c230'), sx, 0.55, 0.23); } });
  mk('sv_india', '印度織毯', '花紋好細的小地毯。', 'big', (g) => { add(g, B(1.8, 0.04, 1.2), M('#9a2f2a'), 0, 0.02, 0); add(g, B(1.5, 0.05, 0.9), M('#2f4a7a'), 0, 0.025, 0); add(g, B(0.6, 0.06, 0.4), M('#e6b422'), 0, 0.03, 0); }, { solids: [], flat: true, points: 12 });
  mk('sv_egypt', '金字塔模型', '三座金字塔，沙子是真的。', 'small', (g) => { base(g, '#d6a85a'); add(g, new THREE.ConeGeometry(0.35, 0.45, 4), M('#d6a85a'), -0.12, 0.32, 0).rotation.y = Math.PI / 4; add(g, new THREE.ConeGeometry(0.22, 0.3, 4), M('#c99a4a'), 0.28, 0.25, 0.1).rotation.y = Math.PI / 4; });
  mk('sv_turkey', '藍眼睛護身符', '土耳其的藍色玻璃眼睛，掛著保平安。', 'wall', (g) => { for (const [r, c] of [[0.5, '#1f4fa8'], [0.36, '#f6f4ee'], [0.24, '#5fb2ea'], [0.12, '#1c1c1e']]) { const d = add(g, new THREE.CylinderGeometry(r, r, 0.04, 20), M(c), 0, 0, 0.05 + (0.5 - r) * 0.1); d.rotation.x = Math.PI / 2; } });
  mk('sv_greece', '藍白小屋', '聖托里尼的藍頂小屋。', 'small', (g) => { add(g, B(0.5, 0.4, 0.45), M('#fafafa'), 0, 0.2, 0); add(g, new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#2a6ac8'), 0, 0.4, 0); });
  mk('sv_italy', '比薩斜塔模型', '真的是斜的，不是放歪了。', 'small', (g) => { base(g); const t = add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.9, 14), M('#f2ece0'), 0.05, 0.55, 0); t.rotation.z = -0.1; });
  mk('sv_rome', '羅馬競技場模型', '一圈一圈的拱門。', 'small', (g) => { base(g, '#c9b48a'); add(g, new THREE.CylinderGeometry(0.4, 0.42, 0.35, 18, 1, true), M('#d8b48a'), 0, 0.28, 0).material.side = THREE.DoubleSide; });
  mk('sv_paris', '艾菲爾鐵塔模型', '巴黎的鐵塔，晚上想像它會亮。', 'small', tower('#8a6a4a', 1.1, 0.4));
  mk('sv_london', '紅色電話亭', '小小的紅色電話亭存錢筒。', 'small', (g) => { add(g, B(0.36, 0.8, 0.36), M('#c0392b'), 0, 0.4, 0); add(g, B(0.3, 0.5, 0.02), M('#dff0fa'), 0, 0.45, 0.18); });
  mk('sv_holland', '風車模型', '葉片真的會轉。', 'small', (g) => { add(g, new THREE.CylinderGeometry(0.15, 0.22, 0.6, 8), M('#8a5a3a'), 0, 0.3, 0); for (let k = 0; k < 4; k++) { const b2 = add(g, B(0.06, 0.4, 0.02), M('#f2ece0'), 0, 0.6, 0.18); b2.geometry.translate(0, 0.2, 0); b2.rotation.z = (k * Math.PI) / 2 + 0.3; } });
  mk('sv_germany', '城堡音樂盒', '新天鵝堡造型，轉發條會唱歌。', 'small', (g) => { add(g, B(0.6, 0.2, 0.4), M('#8a5a36'), 0, 0.1, 0); add(g, B(0.4, 0.35, 0.3), M('#f2ece0'), 0, 0.37, 0); for (const x of [-0.18, 0.18]) { add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), M('#f2ece0'), x, 0.45, 0); add(g, new THREE.ConeGeometry(0.08, 0.18, 8), M('#4a6a9a'), x, 0.78, 0); } });
  mk('sv_spain', '彩色磁磚蜥蜴', '巴塞隆納的馬賽克小蜥蜴。', 'small', (g) => { const b2 = add(g, new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), M('#3fa0c8'), 0, 0.12, 0); b2.rotation.x = Math.PI / 2; add(g, new THREE.SphereGeometry(0.11, 8, 6), M('#f2c230'), 0, 0.12, 0.36); add(g, new THREE.ConeGeometry(0.05, 0.3, 6), M('#e0502e'), 0, 0.1, -0.42).rotation.x = -Math.PI / 2; });
  mk('sv_swiss', '牛鈴', '瑞士的牛鈴，搖起來噹噹響。', 'wall', (g) => { add(g, new THREE.CylinderGeometry(0.22, 0.35, 0.5, 12), M('#c9a24a'), 0, 0, 0.2); add(g, B(0.9, 0.12, 0.04), M('#b8473a'), 0, 0.35, 0.05); });
  mk('sv_iceland', '極光燈', '一開就有綠綠的光。', 'small', (g) => { base(g); const l = add(g, new THREE.SphereGeometry(0.3, 14, 10), new THREE.MeshLambertMaterial({ color: '#7af0b8', emissive: '#1a6a48' }), 0, 0.38, 0); void l; });
  mk('sv_nyc', '自由女神像模型', '舉著火炬的綠色小雕像。', 'small', (g) => { base(g, '#8a8a7a'); add(g, new THREE.CylinderGeometry(0.12, 0.18, 0.7, 10), M('#6fa89a'), 0, 0.45, 0); add(g, new THREE.SphereGeometry(0.1, 10, 8), M('#6fa89a'), 0, 0.88, 0); add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.35, 6), M('#6fa89a'), 0.12, 0.95, 0); add(g, new THREE.ConeGeometry(0.05, 0.1, 6), M('#f2c230'), 0.12, 1.15, 0); });
  mk('sv_sf', '金門大橋相框', '框邊是紅色的橋。', 'small', (g) => { const f = add(g, B(0.8, 0.6, 0.06), M('#c0442a'), 0, 0.35, 0); f.rotation.x = -0.2; const pic = add(g, B(0.62, 0.42, 0.02), M('#cfe0e8'), 0, 0.36, 0.04); pic.rotation.x = -0.2; });
  mk('sv_canada', '楓糖漿罐', '楓葉形狀的玻璃瓶。', 'small', (g) => { add(g, new THREE.CylinderGeometry(0.15, 0.2, 0.45, 10), new THREE.MeshLambertMaterial({ color: '#c8782a', transparent: true, opacity: 0.85 }), 0, 0.23, 0); add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), M('#b8473a'), 0, 0.52, 0); });
  mk('sv_peru', '羊駝玩偶', '毛茸茸的羊駝，脖子長長的。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.25, 12, 8), M('#f2ece0'), 0, 0.3, 0).scale.set(1.3, 0.9, 0.9); add(g, new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8), M('#f2ece0'), 0.22, 0.55, 0); add(g, new THREE.SphereGeometry(0.12, 10, 8), M('#f2ece0'), 0.26, 0.8, 0); });
  mk('sv_sydney', '無尾熊玩偶', '抱著樹枝的無尾熊。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.25, 12, 8), M('#9a9ea6'), 0, 0.3, 0); add(g, new THREE.SphereGeometry(0.2, 12, 8), M('#9a9ea6'), 0, 0.62, 0.03); for (const sx of [-0.18, 0.18]) add(g, new THREE.SphereGeometry(0.1, 8, 6), M('#c9ccd2'), sx, 0.76, 0); add(g, new THREE.SphereGeometry(0.06, 8, 6), M('#2f3036'), 0, 0.6, 0.22); });
  mk('sv_nz', '奇異鳥玩偶', '圓滾滾的奇異鳥，嘴巴好長。', 'small', (g) => { add(g, new THREE.SphereGeometry(0.28, 12, 8), M('#8a6a4a'), 0, 0.28, 0); add(g, new THREE.CylinderGeometry(0.015, 0.03, 0.4, 6), M('#e6c47a'), 0, 0.3, 0.42).rotation.x = Math.PI / 2 - 0.4; });
  mk('sv_rio', '巴西彩色鸚鵡', '紅黃藍的木雕鸚鵡。', 'small', (g) => { base(g, '#4f7a4a'); add(g, new THREE.SphereGeometry(0.18, 10, 8), M('#e0383e'), 0, 0.4, 0).scale.y = 1.4; add(g, new THREE.SphereGeometry(0.1, 10, 8), M('#e0383e'), 0, 0.68, 0.04); add(g, new THREE.ConeGeometry(0.05, 0.1, 6), M('#f2c230'), 0, 0.67, 0.14).rotation.x = Math.PI / 2; add(g, B(0.04, 0.3, 0.15), M('#2a6ac8'), 0.16, 0.4, 0); });
  return S;
}

// a little open-topped carriage with a cushion inside (the 慢慢捷運 cat beds, one colour per line)
function mrtCarBed(g, color) {
  add(g, B(3.2, 0.25, 1.8), M('#5a5f66'), 0, 0.25, 0);
  for (const s of [-1, 1]) {
    add(g, B(3.2, 0.9, 0.14), M('#f4f2ec'), 0, 0.82, s * 0.83);
    add(g, B(3.2, 0.26, 0.16), M(color), 0, 0.6, s * 0.84);
    for (const x of [-1.0, 0, 1.0]) add(g, B(0.62, 0.34, 0.17), M('#9fc7dc'), x, 1.0, s * 0.84);
    add(g, B(0.14, 0.9, 1.52), M('#f4f2ec'), s * 1.53, 0.82, 0);
    add(g, B(0.16, 0.26, 1.52), M(color), s * 1.54, 0.6, 0);
  }
  add(g, B(2.8, 0.22, 1.4), M('#f3dcd6'), 0, 0.48, 0);
  for (const x of [-1.05, 1.05]) for (const z of [-0.7, 0.7]) { const w = add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12), M('#3a3d42'), x, 0.2, z); w.rotation.x = Math.PI / 2; }
}
export const CATALOG = {
  box: {
    name: '紙箱窩', price: 5, sold: ['shop', 'pet'], cat: 'furniture', points: 3, w: 2.6, d: 2.2, desc: '貓的第一個家，永遠的最愛。',
    build(g) {
      const c = M('#c49a6c');
      add(g, B(2.6, 0.15, 2.2), c, 0, 0.08, 0);
      add(g, B(2.6, 1.3, 0.15), c, 0, 0.65, 1.02);
      add(g, B(2.6, 1.3, 0.15), c, 0, 0.65, -1.02);
      add(g, B(0.15, 1.3, 2.2), c, 1.22, 0.65, 0);
      add(g, B(0.15, 1.3, 2.2), c, -1.22, 0.65, 0);
      add(g, B(2.62, 0.08, 0.4), M('#b3895c'), 0, 1.32, 0.9, 0);
    },
    solids: [],
    use: { label: '鑽進紙箱', kind: 'sleep', y: 0.15, action: 'loaf', mood: 'asleep', line: '紙箱是世界上最高級的床。', hop: true },
  },
  scratcher: {
    name: '貓抓板', price: 8, sold: ['shop', 'pet'], cat: 'furniture', points: 4, w: 3.2, d: 1.3, desc: '瓦楞紙做的，磨爪子專用。',
    build(g) {
      add(g, B(3.2, 0.4, 1.3), M('#d9b88a'), 0, 0.2, 0);
      for (let i = -5; i <= 5; i++) add(g, B(0.06, 0.02, 1.25), M('#b89566'), i * 0.28, 0.41, 0);
    },
    solids: [],
    use: { label: '磨爪子', kind: 'play', y: 0.4, action: 'stretch', mood: 'smile', line: '抓抓抓，指甲磨好了。' },
  },
  cushion: {
    name: '抱枕', price: 6, sold: ['shop', 'textile'], cat: 'furniture', points: 3, w: 1.8, d: 1.8, desc: '軟軟的，坐上去會陷下去。',
    build(g) {
      const m = add(g, new THREE.SphereGeometry(1, 14, 8), M('#e9a7a0'), 0, 0.3, 0);
      m.scale.set(0.95, 0.35, 0.95);
    },
    solids: [],
    use: { label: '坐抱枕', kind: 'rest', y: 0.5, action: 'sit', mood: 'smile', line: '這個高度剛剛好。' },
  },
  rug: {
    name: '圓地毯', price: 12, sold: ['shop', 'textile'], cat: 'furniture', points: 5, w: 5.2, d: 5.2, flat: true, desc: '米色圓地毯，冬天不冰腳。',
    build(g) {
      add(g, new THREE.CylinderGeometry(2.6, 2.6, 0.06, 28), M('#e3d2b4'), 0, 0.03, 0);
      add(g, new THREE.CylinderGeometry(1.9, 1.9, 0.07, 28), M('#d6c19c'), 0, 0.035, 0);
    },
    solids: [],
    use: null,
  },
  plant: {
    name: '盆栽', size: 'm', price: 10, sold: ['shop', 'green', 'plants'], cat: 'furniture', points: 5, w: 1.4, d: 1.4, desc: '龜背芋，葉子很大片。（不能咬）',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.6, 0.48, 1.1, 10), M('#d9d4ca'), 0, 0.55, 0);
      const leaf = M('#5f9a58');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const l = add(g, new THREE.SphereGeometry(0.7, 8, 6), leaf, Math.cos(a) * 0.55, 1.9 + (i % 2) * 0.6, Math.sin(a) * 0.55);
        l.scale.set(1, 0.25, 0.7);
        l.rotation.set(0.3, -a, 0.2);
      }
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 1.1]],
    use: { label: '聞葉子', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '葉子聞起來……像外面。', near: 1.4 },
  },
  ball: {
    name: '毛線球', price: 3, sold: ['shop', 'pet'], cat: 'small', small: true, points: 2, w: 0.9, d: 0.9, desc: '一滾就停不下來。',
    build(g) {
      add(g, new THREE.SphereGeometry(0.45, 12, 8), M('#c27ab0'), 0, 0.45, 0);
    },
    solids: [],
    use: { label: '玩毛線球', kind: 'play', y: 0, action: 'stretch', mood: 'smile', line: '滾來滾去！（玩了十分鐘）', near: 1.2 },
  },
  lamp: {
    name: '落地燈', price: 15, sold: ['light'], cat: 'furniture', points: 6, w: 1.4, d: 1.4, desc: '暖黃色的燈，晚上回家看得到。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.12, 12), M('#3b3e46'), 0, 0.06, 0);
      add(g, new THREE.CylinderGeometry(0.07, 0.07, 4.4, 6), M('#3b3e46'), 0, 2.3, 0);
      const shade = add(g, new THREE.CylinderGeometry(0.5, 0.9, 1.0, 14, 1, true), M('#f3e3c0'), 0, 4.6, 0);
      shade.material.side = THREE.DoubleSide;
      const light = new THREE.PointLight('#ffd9a0', 0, 18, 1.5);
      light.position.set(0, 4.3, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.3, 0.3, -0.3, 0.3, 0, 4.8]],
    use: { label: '開關燈', toggle: true },
  },
  sofa: {
    name: '小沙發', price: 35, sold: ['furniture'], cat: 'furniture', points: 12, w: 5.2, d: 2.6, desc: '兩人座，現在是一貓座。',
    build(g) {
      const c = M('#7c9bb5');
      add(g, B(5.2, 1.0, 2.4), c, 0, 0.6, 0.1);
      add(g, B(4.4, 0.4, 2.0), M('#8eabc2'), 0, 1.3, 0.25);
      add(g, B(5.2, 1.8, 0.6), c, 0, 1.5, -1.0);
      add(g, B(0.5, 1.6, 2.4), c, 2.35, 1.0, 0.1);
      add(g, B(0.5, 1.6, 2.4), c, -2.35, 1.0, 0.1);
      for (const x of [-2.3, 2.3]) for (const z of [-1, 1.1]) add(g, B(0.25, 0.2, 0.25), M('#6b4f38'), x, 0.1, z);
    },
    solids: [[-2.6, 2.6, -0.8, 1.3, 0, 1.5], [-2.6, 2.6, -1.3, -0.7, 0, 2.4], [-2.6, -2.1, -0.8, 1.3, 0, 1.8], [2.1, 2.6, -0.8, 1.3, 0, 1.8]],
    use: { label: '躺沙發', kind: 'sleep', y: 1.5, action: 'loaf', mood: 'smile', line: '沙發，是我的了。', hop: true, at: [0, 0.3] },
  },
  tower: {
    name: '貓跳台', price: 45, sold: ['pet'], cat: 'furniture', points: 15, w: 3.0, d: 3.0, desc: '三層樓，最上面有一個窩。可以一層一層跳上去。',
    build(g) {
      const wood = M('#c79a68');
      const rope = M('#d8c49c');
      add(g, B(3.0, 0.3, 3.0), wood, 0, 0.15, 0);
      add(g, new THREE.CylinderGeometry(0.32, 0.32, 7.2, 10), rope, 0, 3.6, 0);
      add(g, B(2.2, 0.3, 2.2), wood, 0.5, 2.25, 0.5);
      add(g, B(2.2, 0.3, 2.2), wood, -0.5, 4.75, -0.5);
      add(g, B(2.6, 0.3, 2.6), wood, 0, 7.25, 0);
      const bed = add(g, new THREE.TorusGeometry(0.85, 0.28, 8, 16), M('#e8dcc6'), 0, 7.55, 0);
      bed.rotation.x = Math.PI / 2;
    },
    solids: [[-1.5, 1.5, -1.5, 1.5, 0, 0.3], [-0.6, 1.6, -0.6, 1.6, 2.1, 2.4], [-1.6, 0.6, -1.6, 0.6, 4.6, 4.9], [-1.3, 1.3, -1.3, 1.3, 7.1, 7.4], [-0.35, 0.35, -0.35, 0.35, 0, 7.1]],
    use: { label: '爬到最高層', kind: 'play', y: 7.4, action: 'loaf', mood: 'smile', line: '最高的地方，是我的。', hop: true, from: 4.9 },
  },
  aquarium: {
    name: '魚缸', size: 'm', price: 30, sold: ['pet'], cat: 'furniture', points: 12, w: 3.2, d: 1.6, desc: '兩條小金魚。可以看，不能吃。',
    build(g) {
      add(g, B(3.2, 1.6, 1.6), M('#8a6a4a'), 0, 0.8, 0);
      const glass = add(g, B(3.0, 1.7, 1.4), new THREE.MeshLambertMaterial({ color: '#9fd0e6', transparent: true, opacity: 0.45 }), 0, 2.45, 0);
      glass.castShadow = false;
      const fish = [];
      for (const c of ['#f08a3c', '#f2c230']) {
        const f = add(g, B(0.35, 0.2, 0.12), new THREE.MeshBasicMaterial({ color: c }), 0, 2.4, 0);
        fish.push(f);
      }
      g.userData.fish = fish;
    },
    solids: [[-1.6, 1.6, -0.8, 0.8, 0, 3.3]],
    use: { label: '看魚', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '可以看，不能吃。可以看，不能吃。', near: 2.2 },
  },
  shelf: {
    name: '書架', price: 25, sold: ['furniture'], cat: 'furniture', points: 8, surface: { y: 3.4, w: 3.4, d: 1.0 }, w: 3.6, d: 1.2, desc: '放書，或是放貓。',
    build(g) {
      const wood = M('#b98a5c');
      add(g, B(3.6, 0.2, 1.2), wood, 0, 0.1, 0);
      add(g, B(3.6, 0.2, 1.2), wood, 0, 3.3, 0);
      add(g, B(3.6, 0.2, 1.2), wood, 0, 1.7, 0);
      add(g, B(0.2, 3.4, 1.2), wood, -1.7, 1.7, 0);
      add(g, B(0.2, 3.4, 1.2), wood, 1.7, 1.7, 0);
      const books = ['#c0504d', '#4f81bd', '#9bbb59', '#e8c46a', '#8064a2'];
      for (let i = 0; i < 9; i++) add(g, B(0.25, 1.1 - (i % 3) * 0.15, 0.9), M(books[i % 5]), -1.35 + i * 0.3, 0.75 - (i % 3) * 0.07, 0);
      for (let i = 0; i < 6; i++) add(g, B(0.28, 1.0, 0.9), M(books[(i + 2) % 5]), -1.3 + i * 0.32, 2.3, 0);
    },
    solids: [[-1.8, 1.8, -0.6, 0.6, 0, 3.4]],
    use: { label: '跳上書架', kind: 'rest', y: 3.4, action: 'loaf', mood: 'smile', line: '書架上面視野很好。', hop: true },
  },
  // ---- tables and cabinets: small things can go on top ----
  table: {
    name: '小茶几', price: 14, sold: ['shop', 'furniture'], cat: 'furniture', points: 6, w: 3.2, d: 2.0, desc: '矮矮的木頭茶几，上面可以放小東西。',
    surface: { y: 1.5, w: 3.0, d: 1.8 },
    build(g) {
      const wood = M('#c79a68');
      add(g, B(3.2, 0.2, 2.0), wood, 0, 1.4, 0);
      for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) add(g, B(0.2, 1.3, 0.2), M('#a87e52'), x, 0.65, z);
    },
    solids: [[-1.6, 1.6, -1.0, 1.0, 1.3, 1.5]],
    use: { label: '跳上茶几', kind: 'rest', y: 1.5, action: 'sit', mood: 'smile', line: '茶几上面是我的展示台。', hop: true },
  },
  lowcab: {
    name: '矮櫃', cabinet: true, price: 20, sold: ['furniture'], cat: 'furniture', points: 7, w: 4.0, d: 1.4, desc: '兩格抽屜的矮櫃，上面可以放小東西。',
    surface: { y: 2.2, w: 3.8, d: 1.2 },
    build(g) {
      add(g, B(4.0, 2.2, 1.4), M('#e8e1d3'), 0, 1.1, 0);
      for (const x of [-1, 1]) {
        add(g, B(1.8, 0.8, 0.05), M('#d6cfc2'), x, 1.5, 0.71);
        add(g, B(0.5, 0.08, 0.08), M('#8a6a4a'), x, 1.5, 0.75);
        add(g, B(1.8, 0.8, 0.05), M('#d6cfc2'), x, 0.55, 0.71);
      }
    },
    solids: [[-2.0, 2.0, -0.7, 0.7, 0, 2.2]],
    use: { label: '跳上矮櫃', kind: 'rest', y: 2.2, action: 'loaf', mood: 'smile', line: '這個高度看窗外剛好。', hop: true },
  },

  // ---- small things (floor, or on a table / cabinet / bookshelf) ----
  deskLamp: {
    name: '檯燈', price: 9, sold: ['shop', 'light'], cat: 'small', small: true, points: 4, w: 0.9, d: 0.9, desc: '可以放在桌上的小檯燈。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.35, 0.4, 0.12, 12), M('#3b3e46'), 0, 0.06, 0);
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), M('#3b3e46'), 0, 0.6, 0);
      const shade = add(g, new THREE.ConeGeometry(0.45, 0.5, 14, 1, true), M('#f3e3c0'), 0, 1.15, 0);
      shade.material.side = THREE.DoubleSide;
      const light = new THREE.PointLight('#ffd9a0', 0, 10, 1.5);
      light.position.set(0, 0.95, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [],
    use: { label: '開關檯燈', toggle: true, near: 1.4 },
  },
  succulent: {
    name: '多肉盆栽', price: 4, sold: ['shop', 'green', 'plants'], cat: 'small', small: true, points: 3, w: 0.8, d: 0.8, desc: '小小一盆，不太需要照顧。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.32, 0.26, 0.4, 10), M('#c96f4a'), 0, 0.2, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const l = add(g, new THREE.SphereGeometry(0.14, 6, 5), M('#7fb07a'), Math.cos(a) * 0.14, 0.48, Math.sin(a) * 0.14);
        l.scale.set(1, 1.6, 1);
      }
    },
    solids: [],
    use: null,
  },
  frame: {
    name: '相框', price: 6, sold: ['shop', 'deco'], cat: 'small', small: true, points: 3, w: 0.9, d: 0.5, desc: '放了一張主人和小咪的合照。',
    build(g) {
      const f = add(g, B(0.8, 0.6, 0.08), M('#8a6a4a'), 0, 0.35, 0);
      f.rotation.x = -0.2;
      const pic = add(g, B(0.62, 0.44, 0.02), M('#cfe0e8'), 0, 0.36, 0.05);
      pic.rotation.x = -0.2;
    },
    solids: [],
    use: null,
  },

  // ---- on the walls ----
  painting: {
    name: '掛畫', price: 12, sold: ['deco'], cat: 'wall', wall: true, wallY: 4.4, points: 6, w: 3.0, d: 0.2, desc: '一幅抽象畫，看起來有點像魚。',
    build(g) {
      add(g, B(3.0, 2.2, 0.15), M('#3b3e46'), 0, 0, 0);
      add(g, B(2.7, 1.9, 0.05), M('#f3efe6'), 0, 0, 0.09);
      add(g, B(1.4, 0.5, 0.04), M('#e8945a'), -0.2, 0.1, 0.12);
      add(g, B(0.4, 0.4, 0.04), M('#9cc3de'), 0.7, -0.4, 0.12);
    },
    solids: [],
    use: null,
  },
  // a thank-you card from a student the cat once counselled (alumni.js): never sold, only sent
  thanksCard: {
    name: '學生的感謝卡', price: 0, sold: [], cat: 'wall', wall: true, wallY: 4.6, points: 8, w: 1.4, d: 0.2, desc: '以前來晤談的學生寄的卡片，上面寫著「謝謝老師」。',
    build(g) {
      add(g, B(1.4, 1.0, 0.08), M('#f7e9c8'), 0, 0, 0);
      add(g, B(1.2, 0.8, 0.03), M('#fffdf6'), 0, 0, 0.05);
      for (const [y, w] of [[0.18, 0.8], [0.02, 0.9], [-0.14, 0.6]]) add(g, B(w, 0.05, 0.02), M('#8a8f9a'), -0.05, y, 0.07);
      const heart = add(g, new THREE.SphereGeometry(0.11, 10, 8), M('#e0706a'), 0.42, -0.26, 0.07);
      heart.scale.set(1, 1, 0.3);
    },
    solids: [],
    use: null,
  },
  clock: {
    name: '時鐘', price: 10, sold: ['shop', 'deco'], cat: 'wall', wall: true, wallY: 6.2, points: 5, w: 1.6, d: 0.2, desc: '指針真的會走的掛鐘。',
    build(g) {
      const face = add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), M('#f3efe6'), 0, 0, 0);
      face.rotation.x = Math.PI / 2;
      const rim = add(g, new THREE.TorusGeometry(0.75, 0.07, 6, 20), M('#3b3e46'), 0, 0, 0.02);
      void rim;
      const hour = add(g, B(0.06, 0.4, 0.03), M('#2a2b2f'), 0, 0.15, 0.09);
      const minute = add(g, B(0.04, 0.6, 0.03), M('#2a2b2f'), 0, 0.25, 0.1);
      hour.geometry.translate(0, 0.05, 0);
      g.userData.hands = { hour, minute };
    },
    solids: [],
    use: null,
  },
  wallShelf: {
    name: '牆面層板', price: 18, sold: ['pet'], cat: 'wall', wall: true, wallY: 3.1, wallOff: 0.02, points: 6, w: 3.0, d: 1.3, desc: '釘在牆上的貓咪層板，從地上可以跳上去。',
    build(g) {
      add(g, B(3.0, 0.25, 1.3), M('#c79a68'), 0, 0, 0.55);
      for (const x of [-1.1, 1.1]) add(g, B(0.15, 0.6, 0.9), M('#a87e52'), x, -0.4, 0.35);
    },
    solids: [[-1.5, 1.5, -0.1, 1.2, -0.12, 0.12]],
    use: { label: '跳上層板', kind: 'rest', y: 0.12, wallUse: true, action: 'loaf', mood: 'smile', line: '牆上的位置，視野很好。', hop: true },
  },
  wallShelfHigh: {
    name: '高層板', price: 18, sold: ['pet'], cat: 'wall', wall: true, wallY: 5.6, wallOff: 0.02, points: 6, w: 3.0, d: 1.3, desc: '比較高的層板，從矮層板或櫃子再跳一次。',
    build(g) {
      add(g, B(3.0, 0.25, 1.3), M('#c79a68'), 0, 0, 0.55);
      for (const x of [-1.1, 1.1]) add(g, B(0.15, 0.6, 0.9), M('#a87e52'), x, -0.4, 0.35);
    },
    solids: [[-1.5, 1.5, -0.1, 1.2, -0.12, 0.12]],
    use: { label: '跳上高層板', kind: 'play', y: 0.12, wallUse: true, from: 3.2, action: 'loaf', mood: 'smile', line: '最高的地方，主人摸不到我。', hop: true },
  },
  // ---- care ----
  litter: {
    name: '貓砂盆', price: 8, sold: ['shop', 'pet'], cat: 'furniture', points: 2, w: 2.6, d: 2.0, desc: '有了它，便便就不會出現在地上。',
    build(g) {
      add(g, B(2.6, 0.7, 2.0), M('#9cc3de'), 0, 0.35, 0);
      add(g, B(2.3, 0.1, 1.7), M('#e8e0cf'), 0, 0.68, 0);
      const dirt = [];
      for (let i = 0; i < 4; i++) {
        const d = add(g, new THREE.SphereGeometry(0.16, 6, 4), M('#8a6a4a'), -0.6 + i * 0.4, 0.75, (i % 2) * 0.4 - 0.2);
        d.visible = false;
        dirt.push(d);
      }
      g.userData.dirt = dirt;
    },
    solids: [[-1.3, 1.3, -1.0, 1.0, 0, 0.7]],
    use: { label: '清貓砂', litter: true, near: 1.3 },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedBL: {
    name: '藍色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的藍色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#3f7fd0'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedR: {
    name: '紅色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的紅色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#d9443a'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedO: {
    name: '橘色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的橘色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#e8962e'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedG: {
    name: '綠色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的綠色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#2f9a5a'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedBR: {
    name: '棕色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的棕色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#a0703a'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  // 慢慢捷運全線通車的紀念 (James 2026-12-06, mrt.js): only from the 全線通車 letter of its line
  mrtBedY: {
    name: '黃色車廂造型貓窩', price: 0, sold: [], cat: 'furniture', points: 14, w: 3.4, d: 2.0, desc: '慢慢捷運全線通車的紀念品：一節小小的黃色車廂，裡面鋪了軟墊。',
    build(g) { mrtCarBed(g, '#e8c22e'); },
    solids: [],
    use: { label: '窩進車廂睡覺', kind: 'deepsleep', y: 0.3, action: 'loaf', mood: 'asleep', line: '下一站……夢裡。' },
  },
  petbed: {
    name: '貓窩墊', price: 12, sold: ['textile', 'pet'], cat: 'furniture', points: 5, w: 2.4, d: 2.4, desc: '軟綿綿的圓窩，睡在這裡恢復得最快。',
    build(g) {
      const ring = add(g, new THREE.TorusGeometry(0.95, 0.32, 8, 18), M('#e9a7a0'), 0, 0.3, 0);
      ring.rotation.x = Math.PI / 2;
      add(g, new THREE.CylinderGeometry(0.95, 0.95, 0.2, 18), M('#f3dcd6'), 0, 0.12, 0);
    },
    solids: [],
    use: { label: '窩著睡覺', kind: 'deepsleep', y: 0.25, action: 'loaf', mood: 'asleep', line: '這個窩剛剛好，晚安。' },
  },


  // ---- 和風生活館 (日式, mid-priced) and 歐風精品館 (歐式, high-priced) on the 2F of 大遠百
  // (James 2026-12-04): style lines so a room can be done in one look, and the nice pieces take
  // a while to save for. `style` + `tier` show in the shop.
  chabudai: {
    name: '和室圓矮桌', price: 75, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 10, w: 3.2, d: 3.2, desc: '折疊腳的圓矮桌，吃飯喝茶都在這。',
    surface: { y: 1.1, w: 2.4, d: 2.4 },
    build(g) {
      add(g, new THREE.CylinderGeometry(1.6, 1.6, 0.18, 26), M('#8a5a36'), 0, 1.0, 0);
      add(g, new THREE.CylinderGeometry(1.5, 1.5, 0.04, 26), M('#a06c42'), 0, 1.1, 0);
      for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) add(g, B(0.18, 0.92, 0.18), M('#6e4628'), x, 0.46, z);
    },
    solids: [[-1.6, 1.6, -1.6, 1.6, 0.9, 1.1]],
    use: { label: '跳上矮桌', kind: 'rest', y: 1.1, action: 'loaf', mood: 'smile', line: '矮桌上曬太陽，很日本。', hop: true },
  },
  zabuton: {
    name: '座布團', price: 35, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 5, w: 1.8, d: 1.8, desc: '厚厚的方坐墊，深藍色。',
    build(g) {
      const c = add(g, B(1.7, 0.32, 1.7), M('#2f4a6e'), 0, 0.16, 0);
      void c;
      add(g, new THREE.SphereGeometry(0.06, 6, 5), M('#e8dcc6'), 0, 0.33, 0);
    },
    solids: [],
    use: { label: '坐座布團', kind: 'rest', y: 0.35, action: 'loaf', mood: 'smile', line: '正座。（貓版）' },
  },
  shoji: {
    name: '障子屏風', price: 110, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 12, w: 4.6, d: 0.6, desc: '木框配和紙，光線透進來很柔。',
    build(g) {
      const wood = M('#b08458');
      const paper = new THREE.MeshLambertMaterial({ color: '#f4efe2', transparent: true, opacity: 0.88 });
      for (let k = 0; k < 3; k++) {
        const x = -1.5 + k * 1.5;
        const panel = new THREE.Group();
        panel.position.set(x, 0, 0);
        panel.rotation.y = (k - 1) * 0.25;
        g.add(panel);
        add(panel, B(1.4, 4.4, 0.06), paper, 0, 2.4, 0);
        for (const sx of [-0.7, 0.7]) add(panel, B(0.08, 4.6, 0.12), wood, sx, 2.3, 0);
        for (const y of [0.15, 1.3, 2.4, 3.5, 4.6]) add(panel, B(1.48, 0.08, 0.12), wood, 0, y, 0);
        add(panel, B(0.04, 4.4, 0.1), wood, 0, 2.4, 0);
      }
    },
    solids: [[-2.3, 2.3, -0.3, 0.3, 0, 4.7]],
    use: null,
  },
  andon: {
    name: '紙燈籠落地燈', price: 85, sold: ['wafu'], style: 'jp', tier: 2, cat: 'furniture', points: 9, w: 1.4, d: 1.4, desc: '木框方燈籠，晚上像月亮。',
    build(g) {
      const wood = M('#6e4628');
      add(g, B(1.2, 0.12, 1.2), wood, 0, 0.06, 0);
      for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) add(g, B(0.1, 2.6, 0.1), wood, x, 1.3, z);
      const paper = add(g, B(0.9, 1.6, 0.9), new THREE.MeshLambertMaterial({ color: '#fbf3dc', emissive: '#000000' }), 0, 1.7, 0);
      g.userData.glow = paper;
      const light = new THREE.PointLight('#ffd7a0', 0, 16, 1.5);
      light.position.set(0, 1.8, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 2.7]],
    use: { label: '開關燈籠', toggle: true },
  },
  bonsai: {
    name: '黑松盆栽', price: 140, sold: ['wafu'], style: 'jp', tier: 3, cat: 'small', small: true, points: 8, w: 1.2, d: 1.0, desc: '養了二十年的黑松。不能抓。',
    build(g) {
      add(g, B(1.0, 0.25, 0.7), M('#3b3e46'), 0, 0.13, 0);
      const trunk = add(g, new THREE.CylinderGeometry(0.06, 0.1, 0.7, 6), M('#6b4f38'), 0.05, 0.55, 0);
      trunk.rotation.z = 0.35;
      for (const [x, y, z, r] of [[-0.15, 0.9, 0, 0.28], [0.25, 0.8, 0.05, 0.22], [-0.05, 1.05, -0.05, 0.2]]) {
        const p = add(g, new THREE.SphereGeometry(r, 8, 6), M('#3f6b3a'), x, y, z);
        p.scale.y = 0.55;
      }
    },
    solids: [],
    use: null,
  },
  kakejiku: {
    name: '掛軸', price: 95, sold: ['wafu'], style: 'jp', tier: 2, cat: 'wall', wall: true, wallY: 4.6, points: 8, w: 1.4, d: 0.2, desc: '一幅水墨畫，畫的是一條魚。',
    build(g) {
      add(g, B(1.3, 3.4, 0.04), M('#e9e1cc'), 0, 0, 0);
      add(g, B(1.0, 2.4, 0.02), M('#f6f1e2'), 0, 0.1, 0.03);
      add(g, B(0.5, 0.12, 0.02), M('#2f3036'), -0.05, 0.3, 0.05);
      add(g, B(0.12, 0.12, 0.02), M('#b8473a'), 0.3, -0.8, 0.05);
      for (const y of [1.75, -1.75]) { const r = add(g, new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8), M('#6e4628'), 0, y, 0.02); r.rotation.z = Math.PI / 2; }
    },
    solids: [],
    use: null,
  },
  // ---- 復古台味 (James 2026-12-04, with the 主題套組): 阿嬤家的那種東西, cheap, at the 家具館 ----
  rattanChair: {
    name: '藤椅', price: 60, sold: ['furniture'], style: 'tw', tier: 1, cat: 'furniture', points: 10, w: 2.2, d: 2.2, desc: '阿公午睡的那張，坐久了會印出格子。',
    build(g) {
      const cane = M('#c9a46a');
      const dark = M('#9a7444');
      add(g, B(1.9, 0.18, 1.8), cane, 0, 1.0, 0.05);
      for (let k = -3; k <= 3; k++) add(g, B(0.04, 0.02, 1.7), dark, k * 0.24, 1.1, 0.05);
      const back = add(g, B(1.9, 1.5, 0.16), cane, 0, 1.85, -0.85);
      back.rotation.x = -0.12;
      for (let k = -3; k <= 3; k++) { const st = add(g, B(0.04, 1.4, 0.02), dark, k * 0.24, 1.85, -0.76); st.rotation.x = -0.12; }
      for (const sd of [-1, 1]) {
        const arm = add(g, new THREE.TorusGeometry(0.42, 0.07, 6, 12, Math.PI), cane, sd * 0.95, 1.12, 0.0);
        arm.rotation.y = Math.PI / 2;
      }
      for (const [x, z] of [[-0.85, -0.75], [0.85, -0.75], [-0.85, 0.8], [0.85, 0.8]]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.0, 6), dark, x, 0.5, z);
    },
    solids: [[-1.0, 1.0, -0.9, 0.95, 0, 1.1], [-1.0, 1.0, -1.05, -0.75, 0, 2.6]],
    use: { label: '坐藤椅', kind: 'rest', y: 1.15, action: 'loaf', mood: 'smile', line: '藤椅涼涼的，好想睡午覺。', hop: true },
  },
  plasticStool: {
    name: '紅色塑膠椅', price: 15, sold: ['furniture'], style: 'tw', tier: 1, cat: 'furniture', points: 4, w: 1.3, d: 1.3, desc: '辦桌、夜市、廟口都有它。疊起來可以疊很高。',
    surface: { y: 1.05, w: 1.1, d: 1.1 },
    build(g) {
      const red = M('#c8332c');
      add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.1, 18), red, 0, 1.0, 0);
      add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), M('#e8e2d6'), 0, 1.06, 0);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const leg = add(g, B(0.16, 1.0, 0.16), red, Math.cos(a) * 0.42, 0.5, Math.sin(a) * 0.42);
        leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
      }
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 1.05]],
    use: { label: '跳上塑膠椅', kind: 'rest', y: 1.05, action: 'sit', mood: 'smile', line: '坐在這裡，好像在等辦桌上菜。', hop: true },
  },
  oldTV: {
    name: '木殼老電視', size: 'm', price: 80, sold: ['furniture'], style: 'tw', tier: 1, cat: 'furniture', points: 10, w: 2.4, d: 1.8, desc: '有四隻腳和兩個旋鈕，要拍一拍才會有畫面。',
    surface: { y: 2.4, w: 2.0, d: 1.3 },
    build(g) {
      const wood = M('#8a5a32');
      add(g, B(2.2, 1.7, 1.5), wood, 0, 1.55, 0);
      add(g, B(1.4, 1.2, 0.05), M('#4a5a58'), -0.25, 1.6, 0.76);
      add(g, B(0.45, 1.3, 0.04), M('#6e4628'), 0.78, 1.55, 0.76);
      for (const y of [1.9, 1.5]) { const k = add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), M('#d8d2c4'), 0.78, y, 0.8); k.rotation.x = Math.PI / 2; }
      for (const [x, z] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) add(g, B(0.1, 0.7, 0.1), M('#5e3d22'), x, 0.35, z);
      for (const sd of [-1, 1]) { const ant = add(g, new THREE.CylinderGeometry(0.02, 0.02, 1.0, 4), M('#b8b8b8'), sd * 0.3, 2.8, -0.2); ant.rotation.z = sd * -0.5; }
    },
    solids: [[-1.1, 1.1, -0.75, 0.75, 0, 2.4]],
    use: { label: '跳上電視', kind: 'rest', y: 2.4, action: 'loaf', mood: 'smile', line: '電視上面暖暖的，以前的貓都睡這裡。', hop: true },
  },
  riceCooker: {
    name: '老電鍋', price: 45, sold: ['furniture'], style: 'tw', tier: 1, cat: 'small', small: true, points: 6, w: 1.0, d: 1.0, desc: '綠色的那種，外鍋一杯水，什麼都蒸得熟。',
    build(g) {
      const green = M('#5f9a7a');
      add(g, new THREE.CylinderGeometry(0.42, 0.4, 0.6, 16), green, 0, 0.32, 0);
      const lid = add(g, new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#c9cfcc'), 0, 0.62, 0);
      lid.scale.y = 0.45;
      add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 8), M('#2f3036'), 0, 0.84, 0);
      for (const sd of [-1, 1]) add(g, B(0.12, 0.06, 0.18), M('#2f3036'), sd * 0.46, 0.5, 0);
      add(g, B(0.16, 0.1, 0.04), M('#e8e2d6'), 0, 0.25, 0.42);
    },
    solids: [],
    use: null,
  },
  tearCalendar: {
    name: '撕頁日曆', price: 12, sold: ['furniture'], style: 'tw', tier: 1, cat: 'wall', wall: true, wallY: 4.2, points: 4, w: 1.0, d: 0.2, desc: '一天撕一張，背面有農民曆。',
    build(g) {
      add(g, B(0.9, 0.35, 0.06), M('#c8332c'), 0, 0.7, 0);
      add(g, B(0.8, 1.1, 0.08), M('#f6f2e8'), 0, 0.0, 0.02);
      add(g, B(0.4, 0.4, 0.02), M('#c8332c'), 0, 0.05, 0.07);
      add(g, B(0.6, 0.06, 0.02), M('#3a3a3a'), 0, -0.35, 0.07);
    },
    solids: [],
    use: null,
  },
  // ---- 老街古董 (James 2026-12-05 中期規劃書, 淡水): 老街古董店, sold once 淡水 is open ----
  gramophone: {
    name: '老唱機', price: 260, sold: ['antiqueShop'], style: 'tw', tier: 3, cat: 'small', small: true, points: 12, w: 1.4, d: 1.4, desc: '有大喇叭的手搖唱機，放的是老歌。',
    build(g) {
      add(g, B(1.1, 0.5, 1.1), M('#6e3a22'), 0, 0.25, 0);
      add(g, new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20), M('#1f1f22'), 0, 0.52, 0);
      add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), M('#c9a046'), 0.4, 0.85, 0.3);
      const horn = add(g, new THREE.ConeGeometry(0.5, 1.0, 16, 1, true), new THREE.MeshLambertMaterial({ color: '#d4a63a', side: THREE.DoubleSide }), 0.2, 1.3, 0.1);
      horn.rotation.z = Math.PI * 0.7;
      add(g, B(0.08, 0.3, 0.08), M('#c9a046'), -0.6, 0.3, 0);
    },
    solids: [],
    use: null,
  },
  grandClock: {
    name: '古董座鐘', price: 320, sold: ['antiqueShop'], style: 'tw', tier: 4, cat: 'furniture', points: 18, w: 1.6, d: 1.0, desc: '比人還高的木頭落地鐘，整點會噹噹響。',
    build(g) {
      const wood = M('#5a2e1a');
      add(g, B(1.4, 5.2, 0.9), wood, 0, 2.6, 0);
      add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20), M('#f6efe0'), 0, 4.4, 0.46).rotation.x = Math.PI / 2;
      for (const r of [0, 1.9]) { const h = add(g, B(0.04, 0.36, 0.02), M('#1f1f22'), 0, 4.5, 0.5); h.rotation.z = r; }
      add(g, B(0.8, 2.2, 0.04), new THREE.MeshLambertMaterial({ color: '#cfe0e8', transparent: true, opacity: 0.45 }), 0, 2.1, 0.46);
      add(g, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 14), M('#c9a046'), 0, 1.4, 0.4).rotation.x = Math.PI / 2;
      add(g, B(1.6, 0.3, 1.0), wood, 0, 5.3, 0);
    },
    solids: [[-0.7, 0.7, -0.45, 0.45, 0, 5.4]],
    use: null,
  },
  oilLamp: {
    name: '煤油燈', price: 70, sold: ['antiqueShop'], style: 'tw', tier: 2, cat: 'small', small: true, points: 6, w: 0.8, d: 0.8, desc: '玻璃罩的煤油燈，阿公說以前停電都靠它。',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.3, 0.35, 0.3, 14), M('#4f7a6a'), 0, 0.15, 0);
      add(g, new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshLambertMaterial({ color: '#fff1c9', emissive: '#000000', transparent: true, opacity: 0.8 }), 0, 0.55, 0).scale.y = 1.4;
      add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), M('#2f2b2c'), 0, 0.92, 0);
    },
    solids: [],
    use: null,
  },
  camphorChest: {
    name: '樟木箱', price: 150, sold: ['antiqueShop'], style: 'tw', tier: 3, cat: 'furniture', points: 12, w: 2.6, d: 1.4, desc: '阿嬤的嫁妝箱，打開有樟腦的香味，衣服不會長蟲。',
    surface: { y: 1.4, w: 2.4, d: 1.2 },
    build(g) {
      add(g, B(2.5, 1.3, 1.3), M('#a0603a'), 0, 0.65, 0);
      add(g, B(2.55, 0.12, 1.35), M('#7a4428'), 0, 1.35, 0);
      for (const x of [-1.25, 1.25]) add(g, B(0.08, 1.3, 1.34), M('#c9a046'), x, 0.65, 0);
      add(g, B(0.3, 0.3, 0.06), M('#c9a046'), 0, 1.05, 0.66);
    },
    solids: [[-1.25, 1.25, -0.65, 0.65, 0, 1.4]],
    use: { label: '跳上樟木箱', kind: 'rest', y: 1.4, action: 'loaf', mood: 'smile', line: '樟木香香的，睡在上面好像在阿嬤家。', hop: true },
  },
  oldRadio: {
    name: '真空管收音機', price: 120, sold: ['antiqueShop'], style: 'tw', tier: 3, cat: 'small', small: true, points: 8, w: 1.2, d: 0.7, desc: '木頭外殼，要等真空管熱起來才有聲音。',
    build(g) {
      add(g, B(1.1, 0.75, 0.6), M('#8a5a32'), 0, 0.38, 0);
      add(g, B(0.6, 0.45, 0.02), M('#d9c9a0'), -0.15, 0.45, 0.31);
      for (const x of [0.3, 0.42]) { const k = add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10), M('#2f2b2c'), x, 0.3, 0.32); k.rotation.x = Math.PI / 2; }
    },
    solids: [],
    use: null,
  },
  // ---- 閩南古厝 (James 2026-12-05 中期規劃書, 蘆洲): 古厝家具行, sold once 蘆洲 is open ----
  baxianTable: {
    name: '八仙桌', price: 180, sold: ['heritageShop'], style: 'tw', tier: 3, cat: 'furniture', points: 16, w: 3.4, d: 3.4, desc: '方方正正的紅木桌，四邊各坐兩個人，剛好八仙。',
    surface: { y: 2.5, w: 3.0, d: 3.0 },
    build(g) {
      const wood = M('#7a2e22');
      const dark = M('#5a2018');
      add(g, B(3.3, 0.2, 3.3), wood, 0, 2.4, 0);
      for (const sd of [-1, 1]) { add(g, B(3.0, 0.3, 0.1), dark, 0, 2.15, sd * 1.5); add(g, B(0.1, 0.3, 3.0), dark, sd * 1.5, 2.15, 0); }
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) add(g, B(0.22, 2.3, 0.22), wood, x, 1.15, z);
      for (const sd of [-1, 1]) add(g, B(3.0, 0.08, 0.08), dark, 0, 0.4, sd * 1.5);
    },
    solids: [[-1.65, 1.65, -1.65, 1.65, 0, 2.5]],
    use: { label: '跳上八仙桌', kind: 'rest', y: 2.5, action: 'loaf', mood: 'smile', line: '桌子好大，躺成一條也不會掉下去。', hop: true },
  },
  taishiChair: {
    name: '太師椅', price: 160, sold: ['heritageShop'], style: 'tw', tier: 3, cat: 'furniture', points: 14, w: 2.2, d: 2.0, desc: '有扶手的高背木椅，坐上去像大戶人家的老爺。',
    build(g) {
      const wood = M('#6e2a1e');
      add(g, B(1.9, 0.18, 1.7), wood, 0, 1.3, 0);
      add(g, B(1.9, 2.2, 0.16), wood, 0, 2.4, -0.8);
      add(g, B(1.0, 1.2, 0.04), M('#c9a46a'), 0, 2.5, -0.7);
      for (const sd of [-1, 1]) { add(g, B(0.14, 0.7, 1.6), wood, sd * 0.9, 1.7, 0); }
      for (const [x, z] of [[-0.85, -0.75], [0.85, -0.75], [-0.85, 0.75], [0.85, 0.75]]) add(g, B(0.16, 1.3, 0.16), wood, x, 0.65, z);
    },
    solids: [[-1.0, 1.0, -0.9, 0.9, 0, 1.4], [-1.0, 1.0, -0.95, -0.7, 0, 3.5]],
    use: { label: '坐太師椅', kind: 'rest', y: 1.4, action: 'loaf', mood: 'smile', line: '坐在太師椅上，覺得自己是一家之主。', hop: true },
  },
  longBench: {
    name: '長板凳', price: 60, sold: ['heritageShop'], style: 'tw', tier: 2, cat: 'furniture', points: 7, w: 3.6, d: 1.0, desc: '窄窄長長的木板凳，古厝門口的阿公都坐這種。',
    surface: { y: 1.2, w: 3.4, d: 0.7 },
    build(g) {
      const wood = M('#8a5a32');
      add(g, B(3.5, 0.16, 0.8), wood, 0, 1.12, 0);
      for (const sd of [-1, 1]) for (const z of [-0.25, 0.25]) { const l = add(g, B(0.14, 1.1, 0.14), M('#6e4628'), sd * 1.4, 0.55, z); l.rotation.x = z > 0 ? -0.12 : 0.12; }
    },
    solids: [[-1.75, 1.75, -0.4, 0.4, 0, 1.2]],
    use: { label: '躺長板凳', kind: 'rest', y: 1.2, action: 'loaf', mood: 'smile', line: '窄窄的板凳，剛好放得下一隻貓。', hop: true },
  },
  carvedScreen: {
    name: '雕花木窗屏風', price: 220, sold: ['heritageShop'], style: 'tw', tier: 3, cat: 'furniture', points: 18, w: 4.6, d: 0.6, desc: '古厝拆下來的雕花窗改成的屏風，花鳥一格一格刻的。',
    build(g) {
      const wood = M('#7a3a26');
      const gold = M('#c9a046');
      for (let k = 0; k < 3; k++) {
        const panel = new THREE.Group();
        panel.position.set(-1.5 + k * 1.5, 0, 0);
        panel.rotation.y = (k - 1) * 0.2;
        g.add(panel);
        add(panel, B(1.4, 4.4, 0.1), wood, 0, 2.4, 0);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
          const o = add(panel, new THREE.TorusGeometry(0.22, 0.04, 5, 12), gold, -0.3 + c * 0.6, 3.6 - r * 0.7, 0.07);
          void o;
        }
        add(panel, B(1.1, 1.0, 0.06), M('#5a2018'), 0, 0.9, 0.05);
      }
    },
    solids: [[-2.3, 2.3, -0.3, 0.3, 0, 4.7]],
    use: null,
  },
  redLantern: {
    name: '紅燈籠', price: 90, sold: ['heritageShop'], style: 'tw', tier: 2, cat: 'furniture', points: 9, w: 1.4, d: 1.4, desc: '立在木架上的大紅燈籠，晚上點起來整間都是紅紅的。',
    build(g) {
      const wood = M('#5a2018');
      add(g, B(1.2, 0.12, 1.2), wood, 0, 0.06, 0);
      add(g, B(0.12, 3.6, 0.12), wood, 0, 1.8, -0.4);
      add(g, B(0.12, 0.12, 0.7), wood, 0, 3.55, -0.1);
      const paper = add(g, new THREE.SphereGeometry(0.55, 14, 10), new THREE.MeshLambertMaterial({ color: '#d8302a', emissive: '#000000' }), 0, 2.7, 0.15);
      paper.scale.y = 1.15;
      for (const y of [2.05, 3.35]) add(g, new THREE.CylinderGeometry(0.28, 0.28, 0.1, 12), M('#c9a046'), 0, y, 0.15);
      g.userData.glow = paper;
      const light = new THREE.PointLight('#ffb080', 0, 16, 1.5);
      light.position.set(0, 2.7, 0.15);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 3.6]],
    use: { label: '開關燈籠', toggle: true },
  },
  velvetChair: {
    name: '絲絨單人沙發', price: 360, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 22, w: 3.0, d: 2.8, desc: '酒紅絲絨配金色椅腳，坐下去整個人陷進去。',
    build(g) {
      const v = M('#7a1f2e');
      const v2 = M('#8e2a3a');
      const gold = M('#d4a63a');
      add(g, B(2.6, 0.8, 2.4), v, 0, 0.9, 0.1);
      add(g, B(2.2, 0.35, 2.0), v2, 0, 1.45, 0.25);
      const back = add(g, new THREE.CylinderGeometry(1.35, 1.35, 0.5, 20, 1, false, 0, Math.PI), v, 0, 2.4, -0.9);
      back.rotation.set(Math.PI / 2, Math.PI / 2, 0);
      back.scale.set(1, 1, 1.1);
      for (const sx of [-1.2, 1.2]) add(g, new THREE.CylinderGeometry(0.3, 0.3, 2.2, 12), v, sx, 1.5, 0.1).rotation.x = Math.PI / 2;
      for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 1.1], [1.1, 1.1]]) add(g, new THREE.CylinderGeometry(0.08, 0.05, 0.5, 8), gold, x, 0.25, z);
      for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.06, 6, 5), gold, -1 + k * 0.5, 3.15, -0.95);
    },
    solids: [[-1.5, 1.5, -0.8, 1.4, 0, 1.6], [-1.5, 1.5, -1.4, -0.7, 0, 3.6]],
    use: { label: '窩進絲絨沙發', kind: 'sleep', y: 1.62, action: 'loaf', mood: 'smile', line: '好軟……這就是有錢貓的生活嗎。', hop: true, at: [0, 0.5] },
  },
  marbleTable: {
    name: '大理石邊桌', cabinet: true, price: 280, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 16, w: 2.2, d: 2.2, desc: '白色大理石桌面，金色細腳。',
    surface: { y: 2.0, w: 1.8, d: 1.8 },
    build(g) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = '#f2f0ec'; x.fillRect(0, 0, 64, 64);
      x.strokeStyle = '#b9b6b0'; x.lineWidth = 1;
      for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(0, k * 14 + 3); x.bezierCurveTo(20, k * 14 + 12, 40, k * 14 - 6, 64, k * 14 + 8); x.stroke(); }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      add(g, new THREE.CylinderGeometry(1.05, 1.05, 0.16, 28), M(t), 0, 1.92, 0);
      const gold = M('#d4a63a');
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const l = add(g, new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6), gold, Math.cos(a) * 0.6, 0.95, Math.sin(a) * 0.6); l.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15); }
      add(g, new THREE.TorusGeometry(0.62, 0.03, 6, 20), gold, 0, 0.6, 0).rotation.x = Math.PI / 2;
    },
    solids: [[-1.05, 1.05, -1.05, 1.05, 1.84, 2.0]],
    use: { label: '跳上大理石桌', kind: 'rest', y: 2.0, action: 'sit', mood: 'smile', line: '冰冰涼涼的，夏天的王座。', hop: true },
  },
  candelabra: {
    name: '古典燭台落地燈', price: 300, sold: ['euro'], style: 'eu', tier: 4, cat: 'furniture', points: 15, w: 1.4, d: 1.4, desc: '五支燭台造型的燈，點起來像城堡。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, new THREE.CylinderGeometry(0.55, 0.65, 0.16, 16), gold, 0, 0.08, 0);
      add(g, new THREE.CylinderGeometry(0.07, 0.09, 4.2, 8), gold, 0, 2.2, 0);
      for (const y of [1.2, 2.6]) add(g, new THREE.SphereGeometry(0.16, 10, 8), gold, 0, y, 0);
      add(g, new THREE.TorusGeometry(0.7, 0.04, 6, 24, Math.PI), gold, 0, 4.2, 0).rotation.z = Math.PI;
      const flames = [];
      for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) {
        const h = x === 0 ? 4.6 : 4.2 - Math.abs(x) * 0.2 + 0.25;
        add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8), M('#f6f1e2'), x, h, 0);
        flames.push(add(g, new THREE.ConeGeometry(0.06, 0.18, 8), new THREE.MeshBasicMaterial({ color: '#ffcf6a' }), x, h + 0.3, 0));
      }
      const light = new THREE.PointLight('#ffcf8a', 0, 18, 1.5);
      light.position.set(0, 4.5, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [[-0.4, 0.4, -0.4, 0.4, 0, 4.8]],
    use: { label: '點燈', toggle: true },
  },
  goldMirror: {
    name: '金框鏡', price: 420, sold: ['euro'], style: 'eu', tier: 4, cat: 'wall', wall: true, wallY: 4.6, points: 18, w: 2.2, d: 0.2, desc: '雕花金框的大鏡子。小咪看到自己會嚇一跳。',
    build(g) {
      const gold = M('#d4a63a');
      const glass = add(g, new THREE.CircleGeometry(1.0, 28), new THREE.MeshLambertMaterial({ color: '#cfe0e8', emissive: '#22313a' }), 0, 0, 0.06);
      glass.scale.y = 1.35;
      const rim = add(g, new THREE.TorusGeometry(1.05, 0.12, 8, 30), gold, 0, 0, 0.05);
      rim.scale.y = 1.35;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.11, 8, 6), gold, Math.cos(a) * 1.1, Math.sin(a) * 1.45, 0.1); }
      add(g, new THREE.ConeGeometry(0.25, 0.4, 5), gold, 0, 1.65, 0.05);
    },
    solids: [],
    use: null,
  },
  crystalLamp: {
    name: '水晶桌燈', price: 560, sold: ['euro'], style: 'eu', tier: 5, cat: 'small', small: true, points: 14, w: 1.0, d: 1.0, desc: '燈罩下垂著一圈水晶，一開就閃閃發光。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, new THREE.CylinderGeometry(0.32, 0.38, 0.1, 14), gold, 0, 0.05, 0);
      const glassMat = new THREE.MeshLambertMaterial({ color: '#e6f2fa', transparent: true, opacity: 0.75, emissive: '#223' });
      add(g, new THREE.CylinderGeometry(0.12, 0.2, 0.9, 10), glassMat, 0, 0.55, 0);
      const shade = add(g, new THREE.CylinderGeometry(0.3, 0.5, 0.5, 16, 1, true), M('#f6f1e2'), 0, 1.25, 0);
      shade.material.side = THREE.DoubleSide;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; add(g, new THREE.OctahedronGeometry(0.06), glassMat, Math.cos(a) * 0.5, 0.92, Math.sin(a) * 0.5); }
      const light = new THREE.PointLight('#fff0d0', 0, 12, 1.5);
      light.position.set(0, 1.1, 0);
      g.add(light);
      g.userData.light = light;
    },
    solids: [],
    use: { label: '開關水晶燈', toggle: true, near: 1.4 },
  },
  canopyBed: {
    name: '天鵝絨貓公主床', price: 880, sold: ['euro'], style: 'eu', tier: 5, cat: 'furniture', points: 28, w: 2.8, d: 2.8, desc: '有紗帳的四柱小床，貓的皇宮。睡這裡精神回得最快。',
    build(g) {
      const gold = M('#d4a63a');
      add(g, B(2.6, 0.5, 2.6), M('#f1e6d8'), 0, 0.25, 0);
      add(g, B(2.2, 0.35, 2.2), M('#5b3a7a'), 0, 0.65, 0);
      const pill = add(g, new THREE.SphereGeometry(0.4, 10, 8), M('#e8dcc6'), 0, 0.85, -0.7);
      pill.scale.set(1.4, 0.5, 0.8);
      for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) { add(g, new THREE.CylinderGeometry(0.07, 0.07, 3.2, 8), gold, x, 1.6, z); add(g, new THREE.SphereGeometry(0.12, 8, 6), gold, x, 3.25, z); }
      const veil = add(g, new THREE.CylinderGeometry(1.6, 1.9, 2.4, 16, 1, true), new THREE.MeshLambertMaterial({ color: '#f6eaf2', transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, 2.0, 0);
      veil.castShadow = false;
      add(g, new THREE.ConeGeometry(1.7, 0.6, 16), M('#5b3a7a'), 0, 3.5, 0);
    },
    solids: [[-1.3, 1.3, -1.3, 1.3, 0, 0.8]],
    use: { label: '鑽進公主床', kind: 'deepsleep', y: 0.85, action: 'loaf', mood: 'asleep', line: '紗帳裡面，世界好安靜。晚安。' },
  },
  stoneSculpture: {
    name: '抽象石雕', size: 'm', price: 720, sold: ['euro'], style: 'eu', tier: 5, cat: 'furniture', points: 20, w: 1.6, d: 1.6, desc: '白色大理石的抽象雕塑，藝術家說像一隻在睡覺的貓。',
    build(g) {
      add(g, B(1.4, 1.6, 1.4), M('#e8e4dc'), 0, 0.8, 0);
      const s = add(g, new THREE.TorusKnotGeometry(0.42, 0.16, 48, 8, 2, 3), M('#f4f2ee'), 0, 2.3, 0);
      s.rotation.x = 0.4;
    },
    solids: [[-0.7, 0.7, -0.7, 0.7, 0, 1.6]],
    use: { label: '跳上石雕底座', kind: 'rest', y: 1.6, action: 'sit', mood: 'curious', line: '我也是藝術品。', hop: true },
  },

  // ---- 旅行紀念品 (James 2026-12-04): only from 拉拉 and 高市長's trips, never sold ----
  ...souvenirs(),

  // ---- what used to be built into the flat (James 2026-12-04: the home starts as a bare shell
  // and everything is placed by the player). Not sold: everyone has one of each. `lala` says
  // where 拉拉 stands and sits to use it (item-local, before rotation); `bed` marks the bed she
  // sleeps in (the cat then gets in with her instead).
  // (James 2026-12-05 「為什麼拉拉都是在客廳打地鋪」: there was one bed in the whole game, the one in the
  // 三合院, so a family moved to a bought house had none. 家具館 sells it now.)
  bigBed: {
    name: '雙人床', price: 120, sold: ['furniture'], cat: 'furniture', points: 10, w: 10, d: 9, starter: true, desc: '拉拉、高市長和小咪的床。每個家的主屋要有一張，不然他們只能打地鋪。',
    build(g) {
      // frame, white sheet, two pillows, and a thick blue duvet up to the pillows, the sheet folded
      // over its top edge (James 2026-12-04: the duvet has to be there so the cat can get under
      // it; and 拉拉 and 高市長 sleep under this same duvet, not a blanket of their own, so it
      // reaches their shoulders)
      add(g, B(10, 2.2, 9), M('#b78f6a'), 0, 1.1, 0);
      add(g, B(9.7, 0.45, 8.7), M('#f6f4ee'), 0, 2.4, 0);
      for (const x of [-2.3, 2.3]) { const p = add(g, new THREE.SphereGeometry(1, 14, 8), M('#ffffff'), x, 2.95, -3.5); p.scale.set(1.9, 0.38, 0.75); }
      const duvetMat = M('#9cc3de');
      add(g, new THREE.BoxGeometry(9.9, 0.55, 6.75, 1, 1, 1), duvetMat, 0, 2.9, 0.875);
      add(g, B(9.9, 0.4, 0.8), M('#f6f4ee'), 0, 3.05, -2.3); // the sheet folded over its top edge
      for (const x of [-4.95, 4.95]) add(g, B(0.12, 1.1, 6.75), duvetMat, x, 2.5, 0.875); // hanging down the sides
      for (let i = -3; i <= 3; i++) add(g, B(0.12, 0.04, 6.3), M('#b6d4e8'), i * 1.3, 3.19, 1.05);
      add(g, B(10, 1.8, 0.4), M('#9b7656'), 0, 3.0, -4.4);
      // the cat-shaped bump under the duvet, shown while the cat sleeps in the bed
      const cover = new THREE.Group();
      const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), duvetMat);
      lump.scale.set(1.25, 0.62, 1.45);
      lump.castShadow = true;
      cover.add(lump);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.16, 6, 14, Math.PI), M('#f6f4ee'));
      edge.position.set(0, 0.05, -1.05);
      edge.rotation.set(-Math.PI / 2 + 0.4, 0, 0);
      cover.add(edge);
      cover.position.set(0, 3.0, 1.15);
      cover.visible = false;
      g.add(cover);
      g.userData.cover = cover;
    },
    solids: [[-5, 5, -4.5, 4.5, 0, 3.3]],
    bed: true,
    // under the duvet: the cat lies on the sheet, head toward the pillows, the duvet bump over it
    use: { label: '鑽進被子', kind: 'sleep', y: 2.75, action: 'loaf', mood: 'asleep', line: '被窩是世界上最安全的地方。', at: [0, 0.3], face: Math.PI },
    // (on the sheet, under the duvet: BED_LIE; they sit on top of it, BED_TOP, on the way in and out)
    lala: { sleep: { at: [6.2, 0.6], seat: [-1.9, BED_LIE, -0.4], face: 0 }, phone: { at: [6.2, 1.6], seat: [-1.9, BED_LIE, -0.4], face: 0 }, cuddle: [-0.3, 2.75, -1.1, Math.PI] },
  },
  catBowl: {
    name: '貓碗', price: 0, sold: [], cat: 'furniture', points: 1, w: 1.6, d: 1.6, starter: true, flat: true, desc: '吃飯的地方。',
    build(g) {
      add(g, B(1.6, 0.5, 1.6), M('#e8e2d6'), 0, 0.25, 0);
      add(g, B(1.1, 0.55, 1.1), M('#a0764a'), 0, 0.28, 0);
    },
    solids: [],
    use: { label: '吃飯', feed: true, near: 1.4 },
  },
  paperBag: {
    name: '大紙袋', price: 0, sold: [], cat: 'furniture', points: 3, w: 2.4, d: 1.8, starter: true, desc: '剛剛好是貓的尺寸。',
    build(g) {
      const c = M('#c4a074');
      add(g, B(2.4, 0.1, 1.8), c, 0, 0.05, 0);
      add(g, B(2.4, 2.2, 0.1), c, 0, 1.1, -0.85);
      add(g, B(0.1, 2.2, 1.8), c, -1.15, 1.1, 0);
      add(g, B(0.1, 2.2, 1.8), c, 1.15, 1.1, 0);
      add(g, B(2.4, 1.2, 0.1), c, 0, 0.6, 0.85);
    },
    solids: [],
    use: { label: '坐進紙袋', kind: 'sleep', y: 0.6, action: 'sit', mood: 'smile', line: '這個袋子剛剛好是我的尺寸。', hop: true },
  },
  tallCab: {
    name: '高櫃', cabinet: true, price: 0, sold: [], cat: 'furniture', points: 5, w: 3, d: 2.2, starter: true, surface: { y: 3.1, w: 2.8, d: 2.0 }, desc: '高高的木櫃，上面可以放小東西，也可以放貓。',
    build(g) {
      add(g, B(3, 3.1, 2.2), M('#c79a68'), 0, 1.55, 0);
      add(g, B(1.3, 2.6, 0.05), M('#b48c62'), -0.7, 1.5, 1.11);
      add(g, B(1.3, 2.6, 0.05), M('#b48c62'), 0.7, 1.5, 1.11);
    },
    solids: [[-1.5, 1.5, -1.1, 1.1, 0, 3.1]],
    use: { label: '跳上高櫃', kind: 'rest', y: 3.1, action: 'loaf', mood: 'smile', line: '高的地方都是我的。', hop: true },
  },
  hammock: {
    name: '貓吊床', price: 0, sold: [], cat: 'furniture', points: 6, w: 4.8, d: 2.6, starter: true, desc: '放在窗邊，看得到巷子。',
    build(g) {
      const wood = M('#c79a68');
      for (const x of [-2.2, 2.2]) {
        add(g, B(0.25, 2.8, 0.25), wood, x, 1.4, -1.0);
        add(g, B(0.25, 2.8, 0.25), wood, x, 1.4, 1.0);
        add(g, B(0.25, 0.25, 2.2), wood, x, 2.7, 0);
      }
      add(g, B(4.0, 0.3, 2.1), M('#9b7b5f'), 0, 2.2, 0);
    },
    solids: [[-2.4, 2.4, -1.2, 1.2, 2.05, 2.35]],
    use: { label: '跳上吊床', kind: 'play', y: 2.4, action: 'loaf', mood: 'smile', line: '搖啊搖，誰回家都知道。', hop: true },
  },
  lalaDesk: {
    name: '拉拉的書桌', price: 0, sold: [], cat: 'furniture', points: 6, w: 5.2, d: 4.4, starter: true, desc: '書桌、椅子和電腦，拉拉上班用的。',
    build(g) {
      const wood = M('#c79a68');
      const dark = M('#2f3036');
      add(g, B(2.6, 0.2, 4.2), wood, 1.3, 2.3, 0);
      for (const [x, z] of [[0.15, -1.9], [2.35, -1.9], [0.15, 1.9], [2.35, 1.9]]) add(g, B(0.2, 2.2, 0.2), wood, x, 1.1, z);
      add(g, B(0.2, 0.7, 0.3), dark, 1.95, 2.75, 0);
      add(g, B(0.16, 1.15, 1.9), dark, 1.9, 3.43, 0);
      add(g, B(0.6, 0.06, 1.5), M('#e8e4da'), 0.65, 2.43, 0);
      add(g, B(1.5, 0.25, 1.5), M('#8a6a4a'), -1.55, 1.38, 0);
      add(g, B(0.2, 1.6, 1.5), M('#8a6a4a'), -2.35, 2.3, 0);
      add(g, B(0.25, 1.25, 0.25), dark, -1.55, 0.63, 0);
      g.userData.screen = screen(g, 1.75, 1.0, 1.81, 3.42, 0, -Math.PI / 2);
    },
    solids: [[-0.05, 2.6, -2.1, 2.1, 0, 2.4], [-2.3, -0.8, -0.75, 0.75, 1.25, 1.5]],
    lala: { pc: { at: [-3.6, 0], seat: [-1.65, 1.5, 0], face: Math.PI / 2 } },
  },
  tvStand: {
    name: '電視櫃', price: 0, sold: [], cat: 'furniture', points: 6, w: 1.6, d: 5.2, starter: true, desc: '電視和矮櫃，拉拉追劇用的。',
    build(g) {
      add(g, B(1.6, 1.2, 5.2), M('#c79a68'), 0, 0.6, 0);
      add(g, B(0.25, 2.1, 3.6), M('#2f3036'), -0.2, 2.25, 0);
      g.userData.screen = screen(g, 3.3, 1.8, -0.06, 2.25, 0, Math.PI / 2);
    },
    solids: [[-0.8, 0.8, -2.6, 2.6, 0, 1.2], [-0.33, -0.07, -1.8, 1.8, 1.2, 3.3]],
    tv: true,
  },
  beanbag: {
    name: '懶骨頭', price: 0, sold: [], cat: 'furniture', points: 5, w: 3, d: 3, starter: true, desc: '拉拉看電視的位子，也可以坐著滑手機。',
    build(g) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 14), M('#e0a458'));
      m.scale.set(1, 0.45, 1);
      m.position.y = 0.6;
      m.castShadow = true;
      g.add(m);
    },
    solids: [[-1.4, 1.4, -1.4, 1.4, 0, 1.0]],
    use: { label: '窩在懶骨頭', kind: 'sleep', y: 1.0, action: 'loaf', mood: 'smile', line: '懶骨頭會把貓吞進去。', hop: true },
    lala: { tv: { at: [2.8, 0], seat: [0.2, 1.15, 0], face: -Math.PI / 2 }, phone: { at: [2.8, 0], seat: [0.2, 1.15, 0], face: -Math.PI / 2, pose: 'phoneSit' } },
  },
};

// a little screen (TV, computer) drawn on a canvas while in use: { c, g, tex }
function screen(group, w, h, x, y, z, ry) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 40;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  plane.position.set(x, y, z);
  plane.rotation.y = ry;
  group.add(plane);
  const g = c.getContext('2d');
  g.fillStyle = '#15171b';
  g.fillRect(0, 0, 64, 40);
  tex.needsUpdate = true;
  return { c, g, tex };
}
// ---- the vegetable garden (James 2026-12-04) ----
// seeds and 肥料 are bought at the 植栽店 / 蔬果行 or found in the parks; a crop takes 1–3 game
// days and must be watered every day it grows. Vegetables sell at the 蔬果行; flowers come up as a
// potted plant for the house, and the 植栽店 buys the pots back (`buy`, James 2026-12-04: about
// 8/10 of the pot's value, well above the 倉庫's half price, so per plot and day it earns about
// what vegetables do).
export const CROPS = {
  bokchoy: { name: '小白菜', days: 1, seed: 1, sell: 2, kind: 'veg', color: '#8cc063' },
  scallion: { name: '青蔥', days: 1, seed: 1, sell: 2, kind: 'veg', color: '#5f9e4b' },
  tomato: { name: '番茄', days: 2, seed: 2, sell: 4, kind: 'veg', color: '#d8432f' },
  sweetpotato: { name: '地瓜', days: 2, seed: 2, sell: 4, kind: 'veg', color: '#a3554a' },
  cabbage: { name: '高麗菜', days: 3, seed: 2, sell: 6, kind: 'veg', color: '#b9d98c' },
  strawberry: { name: '草莓', days: 3, seed: 3, sell: 8, kind: 'veg', color: '#e0383e' },
  marigold: { name: '萬壽菊', days: 1, seed: 2, buy: 8, kind: 'flower', pot: 'potMarigold', color: '#f0a020' },
  sunflower: { name: '向日葵', days: 2, seed: 3, buy: 11, kind: 'flower', pot: 'potSunflower', color: '#f6cf2a' },
  rose: { name: '玫瑰', days: 3, seed: 5, buy: 16, kind: 'flower', pot: 'potRose', color: '#d9304a' },
  // more to find in the parks and the shops (James 2026-12-04)
  basil: { name: '九層塔', days: 1, seed: 1, sell: 2, kind: 'veg', color: '#3f8f3a' },
  cucumber: { name: '小黃瓜', days: 1, seed: 1, sell: 3, kind: 'veg', color: '#4e8a3c' },
  eggplant: { name: '茄子', days: 2, seed: 2, sell: 4, kind: 'veg', color: '#6a3a7a' },
  chili: { name: '辣椒', days: 2, seed: 2, sell: 4, kind: 'veg', color: '#d8301f' },
  corn: { name: '玉米', days: 2, seed: 2, sell: 5, kind: 'veg', color: '#f2cf4a' },
  pumpkin: { name: '南瓜', days: 3, seed: 3, sell: 9, kind: 'veg', color: '#e58a2a' },
  watermelon: { name: '西瓜', days: 3, seed: 4, sell: 12, kind: 'veg', color: '#3f7f3a' },
  tulip: { name: '鬱金香', days: 2, seed: 4, buy: 13, kind: 'flower', pot: 'potTulip', color: '#ef6f9a' },
  hydrangea: { name: '繡球花', days: 3, seed: 5, buy: 18, kind: 'flower', pot: 'potHydrangea', color: '#7d9be0' },
  // 士林花市 only (James 2026-12-05 中期規劃書): rare, so `rare` keeps them off the other shops
  lavender: { name: '薰衣草', days: 2, seed: 5, buy: 16, kind: 'flower', pot: 'potLavender', color: '#9a7ad0', rare: true },
  lily: { name: '百合', days: 3, seed: 7, buy: 22, kind: 'flower', pot: 'potLily', color: '#f6f0e4', rare: true },
  orchid: { name: '蝴蝶蘭', days: 3, seed: 9, buy: 28, kind: 'flower', pot: 'potOrchid', color: '#d870b0', rare: true },
};
export const seedName = (key) => `${CROPS[key].name}種子`;
export const FERTILIZER = { name: '肥料', price: 2, desc: '撒在菜圃：快一天長好，收成多一份。' };
const potBase = (g, color, h) => {
  add(g, new THREE.CylinderGeometry(0.55, 0.42, 0.8, 12), M('#b8674a'), 0, 0.4, 0);
  add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), M('#5a3f2c'), 0, 0.78, 0);
  add(g, new THREE.CylinderGeometry(0.05, 0.05, h, 6), M('#4f8a3a'), 0, 0.8 + h / 2, 0);
  for (const a of [0, 2.1, 4.2]) { const l = add(g, new THREE.SphereGeometry(0.22, 8, 6), M('#5f9e4b'), Math.cos(a) * 0.25, 0.9 + h * 0.4, Math.sin(a) * 0.25); l.scale.set(1, 0.4, 1.4); }
  return 0.8 + h;
};
Object.assign(CATALOG, {
  potMarigold: {
    name: '萬壽菊盆栽', size: 'm', price: 10, sold: [], cat: 'furniture', points: 5, w: 1.2, d: 1.2, desc: '自己種的，橘橘的很有精神。',
    build(g) { const top = potBase(g, '#f0a020', 0.5); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.2, 8, 6), M('#f0a020'), Math.cos(a) * 0.25, top, Math.sin(a) * 0.25); } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.4]],
  },
  potSunflower: {
    name: '向日葵盆栽', size: 'm', price: 14, sold: [], cat: 'furniture', points: 7, w: 1.2, d: 1.2, desc: '自己種的，永遠朝著窗戶。',
    build(g) { const top = potBase(g, '#f6cf2a', 1.6); const f = add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16), M('#f6cf2a'), 0, top, 0.1); f.rotation.x = Math.PI / 2.4; const c = add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.14, 12), M('#6b4423'), 0, top, 0.14); c.rotation.x = Math.PI / 2.4; },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 2.6]],
  },
  potRose: {
    name: '玫瑰盆栽', size: 'm', price: 20, sold: [], cat: 'furniture', points: 9, w: 1.2, d: 1.2, desc: '自己種的，花了三天，香香的。',
    build(g) { const top = potBase(g, '#d9304a', 0.8); for (const [x, z, y] of [[0, 0, 0], [0.25, 0.1, -0.15], [-0.22, -0.1, -0.1]]) add(g, new THREE.SphereGeometry(0.2, 10, 8), M('#d9304a'), x, top + y, z); },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.8]],
  },
  potTulip: {
    name: '鬱金香盆栽', size: 'm', price: 16, sold: [], cat: 'furniture', points: 7, w: 1.2, d: 1.2, desc: '自己種的，粉粉的杯子花。',
    build(g) { const top = potBase(g, '#ef6f9a', 0.7); for (const [x, z, y] of [[0, 0, 0.05], [0.22, 0.12, -0.08], [-0.2, -0.1, -0.05], [0.05, -0.24, -0.12]]) { const f = add(g, new THREE.CylinderGeometry(0.14, 0.08, 0.28, 8), M('#ef6f9a'), x, top + y, z); f.castShadow = true; } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.7]],
  },
  potLavender: {
    name: '薰衣草盆栽', size: 'm', price: 18, sold: [], cat: 'furniture', points: 9, w: 1.2, d: 1.2, desc: '自己種的，摸一下手上都是香味。',
    build(g) { const top = potBase(g, '#9a7ad0', 0.6); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const f = add(g, new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6), M('#9a7ad0'), Math.cos(a) * 0.22, top + 0.1, Math.sin(a) * 0.22); f.rotation.z = Math.cos(a) * 0.2; } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 1.7]],
  },
  potLily: {
    name: '百合盆栽', size: 'm', price: 26, sold: [], cat: 'furniture', points: 11, w: 1.2, d: 1.2, desc: '自己種的，白色的大花，整個房間都是香味。',
    build(g) { const top = potBase(g, '#f6f0e4', 1.0); for (const [x, z, y] of [[0, 0, 0.05], [0.24, 0.1, -0.1], [-0.22, -0.12, -0.08]]) { const f = add(g, new THREE.ConeGeometry(0.2, 0.36, 6), M('#f6f0e4'), x, top + y, z); f.rotation.x = Math.PI; } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 2.0]],
  },
  potOrchid: {
    name: '蝴蝶蘭盆栽', size: 'm', price: 32, sold: [], cat: 'furniture', points: 13, w: 1.2, d: 1.2, desc: '自己種的，一串粉紫色的蝴蝶停在枝上。',
    build(g) { const top = potBase(g, '#d870b0', 1.0); for (let i = 0; i < 5; i++) { const f = add(g, new THREE.SphereGeometry(0.16, 8, 6), M(i % 2 ? '#e9a0d0' : '#d870b0'), 0.1 + i * 0.08, top - i * 0.12, 0); f.scale.set(1.3, 0.8, 0.5); } },
    solids: [[-0.55, 0.55, -0.55, 0.55, 0, 2.0]],
  },
  potHydrangea: {
    name: '繡球花盆栽', size: 'm', price: 22, sold: [], cat: 'furniture', points: 10, w: 1.2, d: 1.2, desc: '自己種的，一大球藍紫色，梅雨季的味道。',
    build(g) { const top = potBase(g, '#7d9be0', 0.5); for (const [x, z, y, c] of [[0, 0, 0.1, '#7d9be0'], [0.28, 0.1, -0.05, '#a48fe0'], [-0.26, -0.08, -0.05, '#8fb4ea'], [0.02, -0.28, -0.08, '#a48fe0'], [-0.05, 0.28, -0.06, '#8fb4ea']]) add(g, new THREE.SphereGeometry(0.26, 10, 8), M(c), x, top + y, z); },
    solids: [[-0.6, 0.6, -0.6, 0.6, 0, 1.6]],
  },
});

// 廚具設備行 (James 2026-12-04): a kitchen for home cooking. Prices from real ones at 1 條 ≈ NT$45
// (二口瓦斯爐 about NT$5,400, a 流理台 NT$7,200, a fridge NT$12,600).
Object.assign(CATALOG, {
  gasStove: {
    name: '瓦斯爐', size: 'm', price: 120, sold: ['kitchen'], cat: 'furniture', points: 6, w: 2.6, d: 1.6, desc: '二口檯面爐，下面是收納櫃。擺在家裡就能用菜圃收成煮飯。',
    build(g) {
      add(g, B(2.6, 2.4, 1.6), M('#e9e6df'), 0, 1.2, 0);
      add(g, B(2.62, 0.12, 1.62), M('#3b3e46'), 0, 2.46, 0);
      for (const x of [-0.62, 0.62]) {
        add(g, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16), M('#55585f'), x, 2.55, -0.05);
        add(g, new THREE.TorusGeometry(0.22, 0.04, 6, 14).rotateX(Math.PI / 2), M('#2a2c31'), x, 2.6, -0.05);
      }
      // a pot on the left burner
      add(g, new THREE.CylinderGeometry(0.3, 0.26, 0.42, 14), M('#b9bcc2'), -0.62, 2.84, -0.05);
      for (const x of [-0.55, 0.55]) add(g, B(1.1, 1.8, 0.05), M('#d8d4cc'), x, 1.1, 0.81);
      for (const x of [-0.4, 0.4]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10).rotateX(Math.PI / 2), M('#3b3e46'), x, 2.25, 0.82);
    },
    solids: [[-1.3, 1.3, -0.8, 0.8, 0, 2.5]],
    use: { label: '用瓦斯爐煮飯', cook: true, near: 1.6 },
  },
  kitchenCounter: {
    name: '流理台', cabinet: true, price: 160, sold: ['kitchen'], cat: 'furniture', points: 6, w: 3.2, d: 1.6, surface: { y: 2.5, w: 3.0, d: 1.4 }, desc: '不鏽鋼水槽加料理檯面，切菜洗碗都在這。',
    build(g) {
      add(g, B(3.2, 2.4, 1.6), M('#e9e6df'), 0, 1.2, 0);
      add(g, B(3.22, 0.12, 1.62), M('#c9ccd2'), 0, 2.46, 0);
      add(g, B(1.2, 0.1, 0.9), M('#8e9298'), -0.7, 2.5, 0);
      add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), M('#b9bcc2'), -0.7, 2.85, -0.55);
      add(g, B(0.08, 0.08, 0.4), M('#b9bcc2'), -0.7, 3.2, -0.38);
      add(g, B(0.9, 0.06, 0.6), M('#c79a68'), 0.8, 2.55, 0);
      for (const x of [-0.8, 0, 0.8]) add(g, B(1.0, 1.8, 0.05), M('#d8d4cc'), x, 1.1, 0.81);
    },
    solids: [[-1.6, 1.6, -0.8, 0.8, 0, 2.5]],
    use: { label: '跳上流理台', kind: 'rest', y: 2.5, action: 'loaf', mood: 'curious', line: '這裡有魚的味道……（被拉拉抱下來）', hop: true },
  },
  fridge: {
    name: '冰箱', price: 280, sold: ['kitchen'], cat: 'furniture', points: 8, w: 2.2, d: 2.0, desc: '雙門冰箱，門上貼滿小咪的照片磁鐵。',
    build(g) {
      add(g, B(2.2, 5.4, 2.0), M('#f2f0eb'), 0, 2.7, 0);
      add(g, B(2.18, 0.05, 0.02), M('#b9bcc2'), 0, 3.5, 1.01);
      for (const [x, y] of [[-0.9, 4.4], [-0.9, 2.6]]) add(g, B(0.08, 0.7, 0.08), M('#b9bcc2'), x + 1.7, y, 1.05);
      for (const [x, y, c] of [[-0.4, 4.6, '#f2c94c'], [0.3, 4.2, '#eb5757'], [-0.2, 2.4, '#6fcf97']]) add(g, B(0.4, 0.4, 0.03), M(c), x, y, 1.02);
    },
    solids: [[-1.1, 1.1, -1.0, 1.0, 0, 5.4]],
    use: { label: '蹲在冰箱前面', kind: 'play', y: 0, action: 'sit', mood: 'curious', line: '打開會有好吃的嗎？（盯）', near: 1.4 },
  },
});

// 洗碗機 (James 2026-12-05): with it (or a 流理台's sink) the dirty dishes can be washed. About
// NT$8,000 for a small one, so 180 條.
CATALOG.dishwasher = {
  name: '洗碗機', price: 180, sold: ['kitchen', 'appliance'], cat: 'furniture', points: 5, w: 2.0, d: 1.6, desc: '六人份的落地型洗碗機。家裡有它，堆著的碗盤就洗得掉。',
  build(g) {
    add(g, B(2.0, 2.4, 1.6), M('#e4e6ea'), 0, 1.2, 0);
    add(g, B(2.02, 0.12, 1.62), M('#c9ccd2'), 0, 2.46, 0);
    add(g, B(1.8, 0.3, 0.04), M('#3b3e46'), 0, 2.1, 0.81);
    add(g, B(0.3, 0.08, 0.03), M('#6fcf97'), 0.55, 2.1, 0.84);
    add(g, B(1.2, 0.08, 0.08), M('#b9bcc2'), 0, 1.8, 0.85);
  },
  solids: [[-1.0, 1.0, -0.8, 0.8, 0, 2.5]],
};

export const STARTER = ['bigBed', 'catBowl', 'paperBag', 'tallCab', 'hammock', 'lalaDesk', 'tvStand', 'beanbag'];

// building materials (James 2026-12-04): bought at the 五金行, or given out on payday and by 拉拉
export const MATERIALS = {
  wood: { name: '木板', price: 3, desc: '地板、門、窗框都用得到。' },
  brick: { name: '磚塊', price: 2, desc: '砌隔間牆。' },
  cement: { name: '水泥', price: 3, desc: '砌牆、鋪磁磚。' },
  glass: { name: '玻璃', price: 5, desc: '裝窗戶。' },
  paint: { name: '油漆', price: 6, desc: '粉刷牆面，刷完才能貼牆紙。' },
};
// what each piece of building work costs. Floors are by the 坪 (4 squares of the grid).
export const BUILD_COST = {
  wall: { brick: 2, cement: 1 },
  door: { wood: 4 },
  window: { glass: 3, wood: 2 },
  paint: { paint: 8 },
  floor: { tile: { cement: 1 }, wood: { wood: 1 }, tatami: { wood: 1 }, cement: { cement: 1 }, check: { cement: 1 }, terrazzo: { cement: 1 }, hinoki: { wood: 2 }, herring: { wood: 2 }, marble: { cement: 2 } },
};

// floors and wallpaper: bought once, then switch any time in 布置
export const STYLES = {
  floor: {
    tile: { name: '白磁磚', price: 0, desc: '基本款', points: 8 },
    wood: { name: '木地板', price: 0, desc: '溫暖的淺色木紋', points: 12 },
    tatami: { name: '榻榻米', price: 25, sold: ['floorwall'], desc: '貓咪最愛抓的那種', points: 14 },
    cement: { name: '水泥粉光', price: 15, sold: ['shop', 'floorwall'], desc: '冷冷的灰，夏天很涼', points: 10 },
    check: { name: '黑白格', price: 18, sold: ['shop', 'floorwall'], desc: '復古咖啡廳的地板', points: 11 },
    // graded finishes at the 五金行 (James 2026-12-04): style sets the price band, ★ the grade
    terrazzo: { name: '磨石子地板', price: 45, sold: ['hardware'], style: 'tw', tier: 1, desc: '阿嬤家的地板，冰冰涼涼。每格水泥 1', points: 13 },
    hinoki: { name: '檜木地板', price: 120, sold: ['hardware'], style: 'jp', tier: 2, desc: '淡淡的檜木香，赤腳走最舒服。每格木板 2', points: 18 },
    herring: { name: '人字拼木地板', price: 280, sold: ['hardware'], style: 'eu', tier: 4, desc: '巴黎公寓的魚骨拼。每格木板 2', points: 24 },
    marble: { name: '大理石地板', price: 460, sold: ['hardware'], style: 'eu', tier: 5, desc: '白色大理石，亮到可以照鏡子。每格水泥 2', points: 30 },
  },
  wall: {
    plain: { name: '米白牆', price: 0, desc: '原本的牆' },
    milktea: { name: '奶茶色牆', price: 8, sold: ['shop', 'floorwall'], desc: '暖暖的奶茶色', points: 6 },
    mint: { name: '薄荷牆', price: 8, sold: ['shop', 'floorwall'], desc: '淡淡的薄荷綠', points: 6 },
    mist: { name: '霧藍牆', price: 8, sold: ['shop', 'floorwall'], desc: '安靜的霧藍色', points: 6 },
    brick: { name: '紅磚牆', price: 20, sold: ['floorwall'], desc: '老公寓的紅磚', points: 10 },
    woodpanel: { name: '木牆板', price: 22, sold: ['floorwall'], desc: '直條木紋牆板', points: 11 },
    retroTile: { name: '復古馬賽克磚牆', price: 38, sold: ['hardware'], style: 'tw', tier: 1, desc: '老浴室那種小方磚，綠白相間。', points: 9 },
    washi: { name: '和紙牆', price: 95, sold: ['hardware'], style: 'jp', tier: 2, desc: '帶纖維的米白和紙，光線變很柔。', points: 13 },
    molding: { name: '歐式線板牆', price: 260, sold: ['hardware'], style: 'eu', tier: 4, desc: '奶油白配古典線板框。', points: 20 },
    marbleWall: { name: '大理石牆', price: 400, sold: ['hardware'], style: 'eu', tier: 5, desc: '整面大理石，飯店大廳等級。', points: 26 },
  },
};

// 主題套組 (James 2026-12-04): every piece of one series out in the same room gives a comfort
// bonus, and the first time it's done an achievement (rewards in building materials)
export const SETS = {
  wafu: { name: '和室套組', items: ['chabudai', 'zabuton', 'shoji', 'andon', 'bonsai', 'kakejiku'], bonus: 20, where: '大遠百 2F 和風生活館' },
  retro: { name: '復古台味套組', items: ['rattanChair', 'plasticStool', 'oldTV', 'riceCooker', 'tearCalendar'], bonus: 15, where: '大遠百家具館' },
  euro: { name: '歐式宮廷套組', items: ['velvetChair', 'marbleTable', 'candelabra', 'goldMirror', 'crystalLamp', 'canopyBed', 'stoneSculpture'], bonus: 35, where: '大遠百 2F 歐風精品館' },
  antique: { name: '老街古董套組', items: ['gramophone', 'grandClock', 'oilLamp', 'camphorChest', 'oldRadio'], bonus: 25, where: '淡水老街古董店' },
  heritage: { name: '閩南古厝套組', items: ['baxianTable', 'taishiChair', 'longBench', 'carvedScreen', 'redLantern'], bonus: 25, where: '蘆洲古厝家具行' },
  catPark: { name: '貓咪遊樂場', items: ['tower', 'scratcher', 'box', 'wallShelf', 'wallShelfHigh', 'petbed'], bonus: 12, where: '大遠百寵物用品' },
};

// 舒適度 milestones: reaching them pays out once
// (300 and 400 added James 2026-12-06 with 家電保養: high comfort still has something to reach)
export const COMFORT_REWARDS = [[30, 20], [60, 40], [100, 60], [150, 100], [220, 150], [300, 200], [400, 260]];

export const SHOPS = {
  shop: { name: '巷口居家雜貨', greet: '歡迎光臨～貓咪也可以買東西喔。' },
  furniture: { name: '大遠百・家具館', greet: '沙發、桌子、櫃子都在這裡，慢慢看。' },
  textile: { name: '大遠百・布織寢具', greet: '地毯和抱枕可以摸摸看，很軟喔。' },
  light: { name: '大遠百・燈飾', greet: '燈開起來家裡就不一樣了。' },
  green: { name: '大遠百・綠植花藝', greet: '這些植物都很好養，不用擔心。' },
  deco: { name: '大遠百・家飾雜貨', greet: '牆上掛一點東西，家裡就有個性了。' },
  pet: { name: '大遠百・寵物用品', greet: '貓咪本人親自來買？太專業了吧。' },
  floorwall: { name: '大遠百・地板牆紙', greet: '換地板和牆紙，整個家都變了。' },
  motoShop: { name: '慢慢機車行', greet: '老闆：貓咪騎車喔？那要挑一台好騎的。', vehicles: 'moto' },
  carShop: { name: '汽車展示中心', greet: '業務：歡迎參觀，每台都可以換你喜歡的顏色。', vehicles: 'car' },
  plants: { name: '花花植栽店', greet: '老闆娘：種子、肥料、盆栽都有，自己種的花也可以拿來賣我。', farm: 'plants' },
  veg: { name: '阿嬤蔬果行', greet: '阿嬤：自己種的菜拿來，阿嬤收！種子也有賣喔。', farm: 'veg' },
  kitchen: { name: '大遠百・廚具設備行', greet: '店員：瓦斯爐、流理台、冰箱、洗碗機都有，家裡要開伙就從這裡開始！碗盤記得要洗喔。' },
  wafu: { name: '大遠百 2F・和風生活館', greet: '店員：歡迎光臨（鞠躬）。和室的東西都在這裡。' },
  euro: { name: '大遠百 2F・歐風精品館', greet: '店員：每一件都是精品，請慢慢欣賞。（貓也可以刷卡嗎？）' },
  fashionUs: { name: '大遠百 2F・美式服飾', greet: '店員：Hey！寬鬆就是正義。', clothes: 'us' },
  fashionJp: { name: '大遠百 2F・日式服飾', greet: '店員：いらっしゃいませ～質感款都在這。', clothes: 'jp' },
  fashionTw: { name: '大遠百 2F・台式服飾', greet: '阿姨：來來來，便宜又好穿，三件算你便宜！', clothes: 'tw' },
  shoes: { name: '大遠百 2F・鞋店', greet: '店員：鞋子都可以試穿喔。', clothes: 'shoes' },
  glasses: { name: '大遠百 2F・慢慢眼鏡行', greet: '店員：歡迎光臨～鏡框都可以試戴，貓咪的尺寸也有喔。', clothes: 'glasses' },
  catWear: { name: '大遠百 2F・小咪的衣櫥', greet: '店員：專門給貓咪的小配件，這邊請～', clothes: 'cat' },
  stallRoast: { name: '阿明燒臘', greet: '老闆：三寶飯？叉燒多一點喔！', stall: true },
  stallDrum: { name: '大雞腿飯', greet: '老闆娘：雞腿剛炸好，要不要？', stall: true },
  stallBuffet: { name: '家常自助餐', greet: '阿姨：自己夾，夾多少算多少。', stall: true },
  stallTako: { name: '章魚燒小丸子', greet: '老闆：一盒八顆，醬要多嗎？', stall: true },
  stallMisua: { name: '老街蚵仔麵線', greet: '老闆：大腸蚵仔都有，香菜要嗎？', stall: true },
  stallFried: { name: '快炒炒飯炒麵', greet: '老闆：炒飯炒麵現點現炒！', stall: true },
  stallDrink: { name: '慢慢茶飲', greet: '店員：甜度冰塊？貓咪也可以點喔。', stall: true },
  // 城市建設的空店面 (James 2026-12-05, civic.js): shops that move in once the player has paid to
  // fit out the empty storefront and picked them. Snacks and drinks only (fill under 35), so 拉拉 and
  // 高市長 never order from a shop that hasn't opened yet.
  civicBakery: { funded: true, name: '慢慢麵包坊', greet: '老闆：剛出爐的！菠蘿麵包還燙燙的喔。', stall: true },
  civicCafe: { funded: true, name: '轉角咖啡', greet: '店員：今天的豆子是淺焙，貓咪要喝牛奶嗎？', stall: true },
  civicSweets: { funded: true, name: '貓掌甜點', greet: '店員：每一塊蛋糕上面都有一個貓掌印喔～', stall: true },
  // (James 2026-12-06: three more, six to choose from)
  civicDouhua: { funded: true, name: '慢慢豆花', greet: '阿姨：豆花要冰的還是熱的？芋圓今天早上剛搓的喔。', stall: true },
  civicEggcake: { funded: true, name: '貓咪雞蛋糕', greet: '老闆：剛烤好的貓咪雞蛋糕，小心燙！耳朵最脆喔。', stall: true },
  civicJuice: { funded: true, name: '鮮果汁吧', greet: '店員：今天的木瓜很甜！要少冰還是去冰？', stall: true },
  // 三重 (James 2026-12-05 中期規劃書): open once 三重 is (civic.js)
  sanStall: { name: '三重古早味', greet: '阿姨：滷肉飯大碗小碗？豬血湯加不加韭菜？', stall: true },
  // 士林 (James 2026-12-05 中期規劃書)
  shilinStall: { name: '士林夜市小吃', greet: '老闆：大餅包小餅剛包好，蚵仔煎要不要加蛋？', stall: true },
  flowerMarket: { name: '士林花市', greet: '花農阿伯：這幾種花外面買不到喔，種子都是我自己留的。', farm: 'plants', rare: true },
  // 蘆洲 (James 2026-12-05 中期規劃書)
  luzhouStall: { name: '蘆洲切仔麵', greet: '老闆：切仔麵一碗？紅燒肉切一盤？天氣熱來碗粉圓冰。', stall: true },
  heritageShop: { name: '古厝家具行', greet: '老師傅：這些都是照古厝裡的老家具做的，榫頭不用一根釘子。' },
  // 淡水 (James 2026-12-05 中期規劃書)
  tamsuiStall: { name: '淡水老街小吃', greet: '老闆娘：阿給剛蒸好，魚丸湯要不要？鐵蛋帶一包回去～', stall: true },
  // 大同、中山 (James 2026-12-05)
  datongStall: { name: '永樂市場小吃', greet: '阿姨：旗魚米粉湯熱騰騰的，杏仁茶要冰的還是熱的？', stall: true },
  zhongshanStall: { name: '晴光市場小吃', greet: '老闆：紅豆餅剛出爐，豆花加粉圓還是花生？', stall: true },
  // 北投、萬華、永和、信義 (James 2026-12-05)
  yongheStall: { name: '永和豆漿老店', greet: '老闆：豆漿要甜的還是鹹的？燒餅油條剛炸好。', stall: true },
  wanhuaStall: { name: '華西街小吃', greet: '阿伯：青草茶消暑，肉圓剛炸好，米糕要不要加香菜？', stall: true },
  beitouStall: { name: '北投市場小吃', greet: '阿姨：溫泉蛋一顆一顆剛撈起來，菜頭粿熱的喔。', stall: true },
  xinyiStall: { name: '信義美食街', greet: '店員：小籠湯包現蒸，貝果和可麗餅也都剛做好。', stall: true },
  // 永和起始線 (James 2026-12-05): 中和、新店、中正、大安
  zhongheStall: { name: '華新街南洋小吃', greet: '老闆娘：魚湯麵剛煮好，奶茶要拉高一點嗎？', stall: true },
  xindianStall: { name: '碧潭河岸小吃', greet: '阿伯：碧潭的炸溪蝦剛起鍋，包種茶冰的熱的都有。', stall: true },
  zhongzhengStall: { name: '南門市場小吃', greet: '阿姨：粽子、湖州肉粽都熱的，帶一顆回去吧。', stall: true },
  daanStall: { name: '師大巷口小吃', greet: '老闆：蔥油餅加蛋嗎？鹽酥雞要不要辣？', stall: true },
  // 永和線的支線 (James 2026-12-05): 景美、木柵、深坑
  jingmeiStall: { name: '景美夜市小吃', greet: '老闆：臭豆腐剛炸好，泡菜自己夾！蚵仔煎要不要加蛋？', stall: true },
  muzhaStall: { name: '木柵市場小吃', greet: '阿姨：米粉湯熱的，鐵觀音是我們家自己焙的喔。', stall: true },
  shenkengStall: { name: '深坑豆腐老店', greet: '老闆：炭烤豆腐要大辣小辣？豆花今天特別嫩。', stall: true },
  antiqueShop: { name: '老街古董店', greet: '老闆：慢慢看，每一件都有故事。貓咪不要撞到喔。' },
  sanWholesale: { name: '三重建材批發行', greet: '老闆：批發價啦！一次買 20 份以上打 85 折。', mats: true },
  realty: { name: '慢慢房屋', greet: '房仲：貓咪要買房？我們這邊有透天和空地，看您預算～', realty: true },
  hardware: { name: '巷口五金行', greet: '蓋房子要的東西這裡都有，老闆說貓咪也可以賒帳（騙你的）。' },
};

// food: bought into the backpack, eaten at the bowl at home
export const FOOD = {
  kibble: { name: '乾乾', price: 2, sold: ['shop', 'pet'], food: 30, desc: '每天吃的主食。飽足 +30' },
  can: { name: '罐罐', price: 2, sold: ['shop', 'pet'], food: 45, fun: 12, desc: '香到不行。飽足 +45、心情 +12' },
  treat: { name: '肉泥', price: 2, sold: ['pet'], food: 10, fun: 25, love: 2, desc: '一舔就停不下來。心情 +25、親密 +2' },
};

// food for 拉拉 (the cat's human): bought at 巷口居家雜貨 into the backpack, handed to her at home
export const LALA_FOOD = {
  // 小吃攤和飲料店 (James 2026-12-04). Prices from real ones at 1 條 ≈ NT$45.
  roastBento: { name: '燒臘便當', price: 3, sold: ['stallRoast'], fill: 75, desc: '三寶飯：叉燒、油雞、燒肉，淋醬。' },
  drumstick: { name: '雞腿飯', price: 3, sold: ['stallDrum'], fill: 75, desc: '炸得酥酥的大雞腿，配三樣菜。' },
  buffet: { name: '自助餐便當', price: 2, sold: ['stallBuffet'], fill: 65, desc: '自己夾三菜一肉，老闆看一眼就算好價錢。' },
  takoyaki: { name: '章魚燒', price: 2, sold: ['stallTako'], fill: 35, desc: '八顆，柴魚片在上面跳舞。' },
  oysterMisua: { name: '蚵仔麵線', price: 2, sold: ['stallMisua'], fill: 40, desc: '大腸加蚵仔，加蒜泥和辣油。' },
  friedRice: { name: '蝦仁炒飯', price: 2, sold: ['stallFried'], fill: 60, desc: '粒粒分明，大火炒的鍋氣。' },
  friedNoodles: { name: '肉絲炒麵', price: 2, sold: ['stallFried'], fill: 55, desc: '油麵炒高麗菜和肉絲，加一點黑醋。' },
  greenTea: { name: '綠茶', price: 1, sold: ['stallDrink'], fill: 10, desc: '無糖去冰，解膩。' },
  wintermelon: { name: '冬瓜檸檬', price: 1, sold: ['stallDrink'], fill: 15, desc: '酸酸甜甜，夏天必點。' },
  yakult: { name: '多多綠', price: 1, sold: ['stallDrink'], fill: 15, desc: '養樂多加綠茶，半糖。' },
  bento: { name: '便當', price: 3, sold: ['shop'], fill: 70, desc: '排骨便當，拉拉的最愛。' },
  onigiri: { name: '飯糰', price: 1, sold: ['shop'], fill: 30, desc: '鮪魚飯糰，墊墊肚子。' },
  bubbletea: { name: '珍珠奶茶', price: 2, sold: ['shop', 'stallDrink'], fill: 25, desc: '半糖少冰。' },
  chicken: { name: '雞排', price: 2, sold: ['shop'], fill: 50, desc: '不要切，要辣。' },
  // 城市建設的新店 (James 2026-12-05): sold only once that shop has moved into a storefront
  pineappleBun: { name: '菠蘿麵包', price: 1, sold: ['civicBakery'], fill: 30, desc: '外皮酥酥脆脆，裡面軟綿綿。' },
  toastCustard: { name: '奶酥厚片', price: 1, sold: ['civicBakery'], fill: 30, desc: '烤得金黃，奶酥香到隔壁都聞得到。' },
  redBeanBun: { name: '紅豆麵包', price: 1, sold: ['civicBakery'], fill: 25, desc: '滿滿的紅豆餡，阿公最愛。' },
  latte: { name: '拿鐵', price: 2, sold: ['civicCafe'], fill: 15, desc: '奶泡上拉了一隻貓。' },
  americano: { name: '美式咖啡', price: 1, sold: ['civicCafe'], fill: 10, desc: '黑咖啡，高市長說這樣才清醒。' },
  waffle: { name: '鬆餅', price: 2, sold: ['civicCafe'], fill: 30, desc: '淋上蜂蜜，配咖啡剛好。' },
  pudding: { name: '雞蛋布丁', price: 1, sold: ['civicSweets'], fill: 15, desc: '焦糖在底下，倒過來會晃。' },
  strawberryCake: { name: '草莓蛋糕', price: 3, sold: ['civicSweets'], fill: 25, desc: '一整顆草莓放在最上面。' },
  bigCake: { name: '大餅包小餅', price: 2, sold: ['shilinStall'], fill: 30, desc: '酥餅壓碎包進潤餅皮，士林夜市才有。' },
  oysterOmelet: { name: '蚵仔煎', price: 2, sold: ['shilinStall', 'jingmeiStall'], fill: 30, desc: '蚵仔、蛋和青菜，淋上甜甜的紅醬。' },
  luRouFan: { name: '滷肉飯', price: 1, sold: ['sanStall'], fill: 30, desc: '三重的滷肉飯，肥肉滷到入口即化。' },
  pigBloodSoup: { name: '豬血湯', price: 1, sold: ['sanStall'], fill: 20, desc: '加韭菜和酸菜，湯頭很清。' },
  migao: { name: '米糕', price: 2, sold: ['sanStall'], fill: 30, desc: '糯米蒸得油亮，上面一片滷肉和肉鬆。' },
  qieZaiMian: { name: '切仔麵', price: 1, sold: ['luzhouStall'], fill: 30, desc: '油麵燙一燙，加豆芽、韭菜和一片肉，蘆洲的老味道。' },
  braisedPork: { name: '紅燒肉', price: 2, sold: ['luzhouStall'], fill: 30, desc: '切仔麵的好朋友，炸過再滷，沾甜辣醬。' },
  fenYuan: { name: '粉圓冰', price: 1, sold: ['luzhouStall'], fill: 15, desc: '黑糖粉圓 QQ 的，加一點刨冰。' },
  aGei: { name: '阿給', price: 2, sold: ['tamsuiStall'], fill: 30, desc: '油豆腐塞冬粉，魚漿封口，淋甜辣醬。淡水才有。' },
  fishBallSoup: { name: '魚丸湯', price: 1, sold: ['tamsuiStall'], fill: 20, desc: '淡水魚丸裡面包肉燥，咬下去會噴汁。' },
  ironEgg: { name: '鐵蛋', price: 1, sold: ['tamsuiStall'], fill: 10, desc: '滷到黑黑硬硬的蛋，越嚼越香。一包六顆。' },
  mifenSoup: { name: '旗魚米粉湯', price: 1, sold: ['datongStall'], fill: 25, desc: '永樂市場的老攤，旗魚塊和細米粉，湯裡有油蔥香。' },
  almondTea: { name: '杏仁茶', price: 1, sold: ['datongStall'], fill: 15, desc: '現磨的杏仁茶，濃濃香香，配一根油條剛好。' },
  sesameChicken: { name: '麻油雞', price: 2, sold: ['datongStall'], fill: 35, desc: '大稻埕老店的麻油雞，老薑爆香，冬天喝一碗全身暖。' },
  redBeanCake: { name: '紅豆餅', price: 1, sold: ['zhongshanStall'], fill: 15, desc: '晴光市場排隊的紅豆餅，外皮酥酥的。' },
  douhua: { name: '豆花', price: 1, sold: ['zhongshanStall', 'shenkengStall'], fill: 15, desc: '嫩嫩的豆花加粉圓和花生，淋上黑糖水。' },
  beefNoodle: { name: '牛肉麵', price: 2, sold: ['zhongshanStall'], fill: 45, desc: '中山區巷子裡的紅燒牛肉麵，牛腱切得厚厚的。' },
  soyMilk: { name: '豆漿', price: 1, sold: ['yongheStall'], fill: 15, desc: '永和老店現磨的豆漿，甜的濃濃的，鹹的加了蝦皮和油條。' },
  shaobing: { name: '燒餅油條', price: 1, sold: ['yongheStall'], fill: 25, desc: '酥酥的燒餅夾一根剛炸好的油條。' },
  danbing: { name: '蛋餅', price: 1, sold: ['yongheStall'], fill: 20, desc: '軟Q的蛋餅皮包著煎蛋，淋一點醬油膏。' },
  herbTea: { name: '青草茶', price: 1, sold: ['wanhuaStall'], fill: 10, desc: '萬華青草巷熬的青草茶，涼涼的，有一點點苦。' },
  bawan: { name: '肉圓', price: 1, sold: ['wanhuaStall', 'muzhaStall'], fill: 25, desc: 'Q彈的外皮包著豬肉和筍丁，淋上甜辣醬。' },
  tubeRice: { name: '筒仔米糕', price: 2, sold: ['wanhuaStall'], fill: 35, desc: '竹筒蒸的糯米糕，上面放一片滷肉，加香菜。' },
  springEgg: { name: '溫泉蛋', price: 1, sold: ['beitouStall'], fill: 12, desc: '在北投溫泉裡慢慢煮的蛋，蛋白嫩嫩、蛋黃軟軟。' },
  radishCake: { name: '菜頭粿', price: 1, sold: ['beitouStall'], fill: 20, desc: '北投市場的老攤，蘿蔔糕煎得外酥內軟。' },
  porkSoupNoodle: { name: '肉羹麵', price: 2, sold: ['beitouStall'], fill: 40, desc: '一碗勾芡的肉羹湯麵，加一點烏醋更香。' },
  soupDumpling: { name: '小籠湯包', price: 2, sold: ['xinyiStall'], fill: 35, desc: '十八摺的小籠湯包，咬一口湯汁流出來，小心燙。' },
  bagel: { name: '貝果', price: 1, sold: ['xinyiStall'], fill: 20, desc: '信義區排隊的貝果，外皮有嚼勁，抹一層奶油乳酪。' },
  crepe: { name: '可麗餅', price: 1, sold: ['xinyiStall'], fill: 15, desc: '脆脆的可麗餅捲著香蕉和巧克力。' },
  fishNoodle: { name: '魚湯麵', price: 2, sold: ['zhongheStall'], fill: 40, desc: '華新街的南洋魚湯麵，湯頭濃濃的，有香茅的味道。' },
  pullTea: { name: '南洋奶茶', price: 1, sold: ['zhongheStall'], fill: 10, desc: '拉得高高的南洋奶茶，甜甜的，有泡泡。' },
  coconutCake: { name: '椰子糕', price: 1, sold: ['zhongheStall'], fill: 15, desc: '軟軟的椰子糕，一層白一層綠。' },
  riverShrimp: { name: '炸溪蝦', price: 1, sold: ['xindianStall'], fill: 20, desc: '碧潭邊的炸溪蝦，酥酥脆脆，撒一點胡椒鹽。' },
  baozhongTea: { name: '包種茶', price: 1, sold: ['xindianStall'], fill: 8, desc: '文山包種茶，香香的，有一點花的味道。' },
  ricePudding: { name: '碗粿', price: 1, sold: ['xindianStall'], fill: 25, desc: '新店老街的碗粿，淋上醬油膏和蒜泥。' },
  huzhouZongzi: { name: '湖州粽', price: 2, sold: ['zhongzhengStall'], fill: 35, desc: '南門市場的湖州粽，長長的，裡面有一大塊肉。' },
  scallionBun: { name: '蔥燒餅', price: 1, sold: ['zhongzhengStall'], fill: 20, desc: '剛烤好的蔥燒餅，蔥多到滿出來。' },
  almondTea: { name: '杏仁茶', price: 1, sold: ['zhongzhengStall'], fill: 10, desc: '熱熱的杏仁茶，配一根油條剛剛好。' },
  scallionPancake: { name: '蔥油餅加蛋', price: 1, sold: ['daanStall'], fill: 25, desc: '師大巷口的蔥油餅，外酥內軟，加一顆蛋。' },
  saltyChicken: { name: '鹽酥雞', price: 2, sold: ['daanStall'], fill: 30, desc: '一袋鹽酥雞加九層塔，香到整條巷子都聞得到。' },
  stinkyTofu: { name: '臭豆腐', price: 1, sold: ['jingmeiStall'], fill: 25, desc: '景美夜市的炸臭豆腐，外酥內嫩，配一大把泡菜。' },
  winterMelonTea: { name: '冬瓜茶', price: 1, sold: ['jingmeiStall'], fill: 8, desc: '甜甜的冬瓜茶，夜市走累了喝一杯剛好。' },
  riceNoodleSoup: { name: '米粉湯', price: 1, sold: ['muzhaStall'], fill: 30, desc: '木柵市場的米粉湯，加一塊油豆腐和黑白切。' },
  tieguanyin: { name: '木柵鐵觀音', price: 1, sold: ['muzhaStall'], fill: 8, desc: '木柵山上的鐵觀音，焙火香香的，喝完暖暖的。' },
  grilledTofu: { name: '炭烤豆腐', price: 1, sold: ['shenkengStall'], fill: 25, desc: '深坑老街的炭烤豆腐，刷上醬，塞滿酸菜。' },
  bambooRice: { name: '竹筒飯', price: 2, sold: ['shenkengStall'], fill: 35, desc: '裝在竹筒裡蒸的油飯，打開有竹子的香味。' },
  mangoIce: { name: '芒果冰', price: 2, sold: ['daanStall'], fill: 15, desc: '永康街的芒果冰，芒果堆得像一座小山。' },
  pawCookie: { name: '貓掌餅乾', price: 1, sold: ['civicSweets'], fill: 10, desc: '肉球形狀的餅乾，一包五片。' },
  // (James 2026-12-06) the three new storefront shops
  peanutDouhua: { name: '花生豆花', price: 1, sold: ['civicDouhua'], fill: 15, desc: '嫩豆花加上煮到軟綿的花生，糖水微甜。' },
  taroGrassJelly: { name: '芋圓仙草', price: 2, sold: ['civicDouhua'], fill: 20, desc: '黑黑的仙草配上紫色、黃色的芋圓地瓜圓。' },
  redBeanIce: { name: '紅豆剉冰', price: 2, sold: ['civicDouhua'], fill: 15, desc: '雪白的剉冰，淋上黑糖和滿滿的紅豆。' },
  catEggCake: { name: '貓咪雞蛋糕', price: 1, sold: ['civicEggcake'], fill: 20, desc: '一袋十個，每個都是貓咪的臉。' },
  custardWheelCake: { name: '奶油車輪餅', price: 1, sold: ['civicEggcake'], fill: 20, desc: '外皮香香的，裡面是滑滑的卡士達奶油。' },
  chocoWheelCake: { name: '巧克力車輪餅', price: 1, sold: ['civicEggcake'], fill: 20, desc: '咬一口巧克力就流出來，小朋友最愛。' },
  papayaMilk: { name: '木瓜牛奶', price: 2, sold: ['civicJuice'], fill: 15, desc: '現打的木瓜牛奶，濃濃的橘色。' },
  watermelonJuice: { name: '西瓜汁', price: 1, sold: ['civicJuice'], fill: 10, desc: '一整顆西瓜打的，夏天喝最消暑。' },
  guavaPlate: { name: '芭樂切盤', price: 1, sold: ['civicJuice'], fill: 15, desc: '脆脆的芭樂切成塊，附一包酸梅粉。' },
  dumplings: { name: '鍋貼', price: 2, sold: ['shop'], fill: 55, desc: '十顆，加一碗酸辣湯。' },
};

// home cooking (James 2026-12-04): what the garden grows, cooked on the 瓦斯爐 at home. Two
// servings a pot; they go in the backpack like take-away and can be handed to 拉拉 or eaten with
// 高市長, but fill more, and eating one together does the cat more good than take-away does.
export const DISHES = {
  tomatoEgg: { name: '番茄炒蛋', uses: { 番茄: 2 }, fill: 80, desc: '酸酸甜甜，配白飯可以吃兩碗。' },
  cabbageFry: { name: '炒高麗菜', uses: { 高麗菜: 1, 辣椒: 1 }, fill: 60, desc: '大火快炒，蒜頭和一點辣椒。' },
  basilEggplant: { name: '塔香茄子', uses: { 茄子: 2, 九層塔: 1 }, fill: 70, desc: '茄子不變黑的秘訣是先過油。' },
  pumpkinSoup: { name: '南瓜濃湯', uses: { 南瓜: 1 }, fill: 70, desc: '金黃色，喝了整個人暖起來。' },
  cornSoup: { name: '玉米濃湯', uses: { 玉米: 2 }, fill: 60, desc: '早餐店那種，但是是自己煮的。' },
  potatoCongee: { name: '地瓜粥', uses: { 地瓜: 2 }, fill: 60, desc: '配菜脯蛋最好，晚上吃很舒服。' },
  scallionPancake: { name: '蔥油餅', uses: { 青蔥: 2 }, fill: 55, desc: '外酥內軟，一層一層的。' },
  bokchoySoup: { name: '小白菜湯', uses: { 小白菜: 2 }, fill: 45, desc: '清清淡淡，加一點薑絲。' },
  cucumberSalad: { name: '涼拌小黃瓜', uses: { 小黃瓜: 2, 辣椒: 1 }, fill: 35, desc: '拍一拍，加蒜和醋，開胃小菜。' },
  fruitPlate: { name: '水果盤', uses: { 草莓: 1, 西瓜: 1 }, fill: 35, desc: '飯後甜點，西瓜切成小塊。' },
  // 河堤釣魚 (James 2026-12-05: 釣到的可以煮): the catch from fishing.js, by the fish's name
  steamedTilapia: { name: '清蒸吳郭魚', uses: { 吳郭魚: 1, 青蔥: 1 }, fill: 75, desc: '蔥絲鋪滿，淋一點醬油，肉很嫩。', fish: true },
  crucianSoup: { name: '鯽魚湯', uses: { 鯽魚: 2 }, fill: 60, desc: '煮到湯變白，加薑絲，很鮮。', fish: true },
  sweetSourCarp: { name: '糖醋鯉魚', uses: { 鯉魚: 1, 番茄: 1 }, fill: 90, desc: '炸得酥酥的，淋上酸甜的醬。', fish: true },
  braisedGrassCarp: { name: '紅燒草魚', uses: { 草魚: 1, 辣椒: 1 }, fill: 85, desc: '醬油、冰糖慢慢燒，配飯剛好。', fish: true },
  loachSoup: { name: '泥鰍湯', uses: { 泥鰍: 2 }, fill: 55, desc: '阿嬤說泥鰍湯很補。', fish: true },
  catfishSoup: { name: '薑絲鯰魚湯', uses: { 鯰魚: 1 }, fill: 80, desc: '大大一鍋，薑絲去腥。', fish: true },
  eelThreeCup: { name: '三杯鰻魚', uses: { 白鰻: 1, 九層塔: 1 }, fill: 90, desc: '麻油、醬油、米酒，最後丟九層塔。', fish: true },
  grilledZacco: { name: '鹽烤溪哥', uses: { 溪哥: 2 }, fill: 50, desc: '撒鹽直接烤，連骨頭都脆脆的。', fish: true },
  friedMinnow: { name: '酥炸馬口魚', uses: { 馬口魚: 2 }, fill: 55, desc: '裹粉炸到金黃，當零食也可以。', fish: true },
  saltShrimp: { name: '椒鹽溪蝦', uses: { 溪蝦: 3 }, fill: 40, desc: '一口一隻，香香脆脆。', fish: true },
  kuhuaSoup: { name: '苦花魚湯', uses: { 苦花: 1 }, fill: 65, desc: '山上溪魚煮的清湯，一點都不苦。', fish: true },
  grilledAyu: { name: '鹽烤香魚', uses: { 香魚: 1 }, fill: 70, desc: '肚子裡有淡淡的西瓜香。', fish: true },
  panMullet: { name: '香煎烏魚', uses: { 烏魚: 1 }, fill: 80, desc: '三重河堤釣的烏魚，煎到兩面金黃。', fish: true },
  steamedSeaBass: { name: '清蒸鱸魚', uses: { 鱸魚: 1 }, fill: 80, desc: '薑絲蔥絲淋熱油，滋一聲就好了。', fish: true },
  grilledBream: { name: '鹽烤黃鰭鯛', uses: { 黃鰭鯛: 1 }, fill: 70, desc: '皮烤得脆脆的，擠一點檸檬。', fish: true },
  fryMudskipper: { name: '三杯花跳', uses: { 花跳: 2 }, fill: 60, desc: '淡水的老做法，麻油、醬油、米酒各一杯。', fish: true },
  grilledBlackBream: { name: '鹽烤黑鯛', uses: { 黑鯛: 1 }, fill: 85, desc: '釣到黑格要慶祝！皮脆肉嫩。', fish: true },
  pepperShrimp: { name: '胡椒蝦', uses: { 沙蝦: 3 }, fill: 45, desc: '黑胡椒爆香，剝殼剝到停不下來。', fish: true },
  friedSmallMullet: { name: '酥炸豆仔魚', uses: { 豆仔魚: 3 }, fill: 50, desc: '整條炸，撒椒鹽，配啤酒……配牛奶。', fish: true },
};
// festival food (James 2026-12-05): not sold anywhere, only made or handed out on the day
Object.assign(LALA_FOOD, {
  zongzi: { name: '粽子', price: 0, sold: [], fill: 60, desc: '和拉拉一起包的北部粽，竹葉香。', festival: '端午節', home: true },
  mooncake: { name: '月餅', price: 0, sold: [], fill: 35, desc: '蛋黃酥，一口咬下去會掉屑。', festival: '中秋節' },
  pomelo: { name: '柚子', price: 0, sold: [], fill: 35, desc: '剝下來的皮可以戴在頭上當帽子。', festival: '中秋節' },
});
for (const [k, d] of Object.entries(DISHES)) LALA_FOOD[k] = { name: d.name, price: 0, sold: [], fill: d.fill, desc: `自己煮的・${d.desc}`, home: true };

// rotate a local point / box by quarter turns
export function rotPoint(x, z, q) {
  const r = ((q % 4) + 4) % 4;
  if (r === 0) return [x, z];
  if (r === 1) return [z, -x];
  if (r === 2) return [-x, -z];
  return [-z, x];
}
export function footprint(id, q) {
  const it = CATALOG[id];
  return q % 2 ? [it.d, it.w] : [it.w, it.d];
}
// What the 三合院's migration needs to know about a piece (James 2026-12-06 三合院擴建): half its
// footprint after turning, and whether it hangs on a wall or lies flat like a rug. null for an id
// that is not in the catalog (a piece from a newer build). sanheyuan.js imports nothing, so this is
// handed to it as `fp`.
// `use` (only on a piece the family uses: 拉拉's desk, the bed, the beanbag): the spots she steps
// up to it from, [x, z] from its middle, already turned. The stair plan of the second floor keeps
// them free when it has to move the piece (sanheyuan.js stairPlan); nothing else reads it.
export function footprintOf(id, q) {
  if (!CATALOG[id]) return null;
  const [w, d] = footprint(id, q || 0);
  const out = { hw: w / 2, hd: d / 2, wall: !!CATALOG[id].wall, flat: !!CATALOG[id].flat };
  const fam = CATALOG[id].lala;
  if (fam) { const use = Object.values(fam).filter((s) => s && Array.isArray(s.at)).map((s) => rotPoint(s.at[0], s.at[1], q || 0)); if (use.length) out.use = use; }
  return out;
}

// 祕密景點的限定寶物 (James 2026-12-05: 「解鎖秘密基地的好處是裡面會隨機刷出一些好東西 好的獎勵有特殊裝飾品」):
// not sold anywhere; they turn up now and then in a secret place already found (explore.js SPOT_LOOT)
Object.assign(CATALOG, {
  spotLantern: {
    name: '巷弄石燈籠', size: 'm', price: 0, sold: [], spot: true, cat: 'furniture', points: 12, w: 1.2, d: 1.2, desc: '祕密花園裡撿到的小石燈籠，晚上會透出暖暖的光。',
    build(g) {
      add(g, B(0.9, 0.25, 0.9), M('#a9a49a'), 0, 0.12, 0);
      add(g, new THREE.CylinderGeometry(0.18, 0.22, 0.9, 8), M('#b7b2a8'), 0, 0.7, 0);
      add(g, B(0.8, 0.55, 0.8), M('#fff1c9'), 0, 1.42, 0);
      add(g, new THREE.ConeGeometry(0.75, 0.45, 4), M('#9a958c'), 0, 1.92, 0, Math.PI / 4);
      add(g, new THREE.SphereGeometry(0.1, 8, 6), M('#9a958c'), 0, 2.2, 0);
    },
    solids: [[-0.45, 0.45, -0.45, 0.45, 0, 2.2]],
    use: null,
  },
  spotShrine: {
    name: '迷你土地公廟', size: 'm', price: 0, sold: [], spot: true, cat: 'furniture', points: 15, w: 1.6, d: 1.3, desc: '巷口的土地公分了一間小小的給你，保佑家裡平平安安。',
    build(g) {
      add(g, B(1.4, 0.3, 1.1), M('#9a8a7a'), 0, 0.15, 0);
      add(g, B(1.2, 1.0, 0.9), M('#c8463a'), 0, 0.8, 0);
      add(g, B(0.5, 0.5, 0.05), M('#f6d27a'), 0, 0.8, 0.46);
      const roof = add(g, B(1.6, 0.18, 1.3), M('#6f4a3a'), 0, 1.4, 0);
      void roof;
      for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.12, 0.35, 4), M('#6f4a3a'), s * 0.78, 1.6, 0.55);
      add(g, new THREE.CylinderGeometry(0.15, 0.12, 0.2, 10), M('#d9b450'), 0, 0.4, 0.6);
    },
    solids: [[-0.7, 0.7, -0.55, 0.55, 0, 1.6]],
    use: null,
  },
  spotKoi: {
    name: '錦鯉小水缸', size: 'm', price: 0, sold: [], spot: true, cat: 'furniture', points: 14, w: 1.6, d: 1.6, desc: '巷底錦鯉池的小分身，三條胖錦鯉游來游去。（不能撈）',
    build(g) {
      add(g, new THREE.CylinderGeometry(0.8, 0.65, 0.9, 16), M('#3f6f8a'), 0, 0.45, 0);
      add(g, new THREE.CylinderGeometry(0.7, 0.7, 0.04, 16), M('#7fbcd8'), 0, 0.86, 0);
      for (const [x, z, c, r] of [[0.25, 0.1, '#f08a3a', 0.3], [-0.2, 0.25, '#ffffff', 1.5], [-0.05, -0.3, '#e85a3a', 2.6]]) { const f = add(g, new THREE.SphereGeometry(0.12, 8, 6), M(c), x, 0.88, z, r); f.scale.set(0.6, 0.4, 1.4); }
      const lily = add(g, new THREE.CylinderGeometry(0.18, 0.18, 0.02, 10), M('#5f9a4a'), 0.35, 0.9, -0.2);
      void lily;
    },
    solids: [[-0.8, 0.8, -0.8, 0.8, 0, 0.9]],
    use: { label: '看錦鯉', kind: 'play', y: 0, action: 'sit', mood: 'smile', line: '錦鯉游過來……又游走了。看一整天都不會膩。' },
  },
  spotVane: {
    name: '貓咪風向雞', size: 'm', price: 0, sold: [], spot: true, cat: 'furniture', points: 12, w: 1.0, d: 1.0, desc: '老屋頂上撿到的鐵皮風向標，上面站的不是雞，是一隻貓。',
    build(g) {
      add(g, B(0.7, 0.1, 0.7), M('#5a5a5e'), 0, 0.05, 0);
      add(g, new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), M('#5a5a5e'), 0, 1.15, 0);
      for (const [x, z] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) add(g, B(0.04, 0.04, 0.3), M('#5a5a5e'), x * 0.6, 1.6, z * 0.6, x ? Math.PI / 2 : 0);
      const cat = M('#3a3a3e');
      add(g, B(0.7, 0.3, 0.06), cat, 0, 2.3, 0);
      add(g, new THREE.SphereGeometry(0.17, 8, 6), cat, 0.38, 2.45, 0).scale.set(1, 1, 0.35);
      for (const s of [-1, 1]) add(g, new THREE.ConeGeometry(0.06, 0.14, 3), cat, 0.38 + s * 0.08, 2.64, 0);
      add(g, B(0.06, 0.4, 0.05), cat, -0.38, 2.5, 0);
    },
    solids: [[-0.35, 0.35, -0.35, 0.35, 0, 2.6]],
    use: null,
  },
  spotFlowerCart: {
    name: '小花車', size: 'm', price: 0, sold: [], spot: true, cat: 'furniture', points: 16, w: 2.2, d: 1.4, desc: '阿嬤的盆栽巷撿到的木頭小花車，開滿了小花。',
    build(g) {
      add(g, B(2, 0.6, 1.2), M('#b8875a'), 0, 0.75, 0);
      for (const s of [-1, 1]) { const w = add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.1, 14), M('#7a5a3e'), s * 0.6, 0.4, 0.65); w.rotation.x = Math.PI / 2; }
      add(g, B(0.08, 0.9, 0.08), M('#7a5a3e'), -1.05, 0.9, -0.5);
      const fl = ['#f3a6b8', '#f7e27a', '#ffffff', '#b6d7f0', '#e0607e'];
      for (let k = 0; k < 14; k++) add(g, new THREE.SphereGeometry(0.15, 8, 6), M(fl[k % 5]), -0.8 + (k % 7) * 0.27, 1.15 + (k % 3) * 0.05, k < 7 ? -0.25 : 0.25);
    },
    solids: [[-1.05, 1.05, -0.65, 0.65, 0, 1.3]],
    use: null,
  },
});
