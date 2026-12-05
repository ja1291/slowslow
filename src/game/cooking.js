import { DISHES, rotPoint } from './furniture.js';
import { iconOf } from './icons.js';
import { img } from './thumbs.js';

// 煮飯 (James 2026-12-04): at the 瓦斯爐 at home, the garden's harvest becomes dishes. Each pot makes
// two servings, into the backpack; hand them to 拉拉 or eat them with 高市長 like take-away.
export function createCooking({ save, game, player, panel, sfx, onCook }) {
  const bag = () => save.data.bag || {};
  const canCook = (d) => Object.entries(d.uses).every(([n, k]) => (bag()[n] || 0) >= k);
  const usesText = (d) => Object.entries(d.uses).map(([n, k]) => `${n} ${k}（持有 ${bag()[n] || 0}）`).join('、');
  let at = null;
  function open(stove) {
    at = stove || null;
    const list = Object.entries(DISHES).sort(([, a], [, b]) => Number(canCook(b)) - Number(canCook(a)));
    const any = list.some(([, d]) => canCook(d));
    panel.querySelector('.list').innerHTML = list.map(([k, d]) => `
      <li class="with-thumb ${canCook(d) ? '' : 'dim'}">
        ${img(iconOf('food', k))}<div><b>${d.name}</b><small>${d.desc}</small><small>材料：${usesText(d)}・一鍋 2 份・飽足 ${d.fill}</small></div>
        <button class="chip ${canCook(d) ? 'buy' : ''}" data-k="${k}" ${canCook(d) ? '' : 'disabled'}>煮</button>
      </li>`).join('');
    panel.querySelector('.hint').textContent = any ? '煮好的菜放進背包，可以拿給拉拉，或跟高市長一起吃。' : '菜還不夠。菜圃收成的蔬菜就是材料，種子在花花植栽店、阿嬤蔬果行，公園也撿得到。';
    panel.querySelectorAll('button[data-k]').forEach((b) => { b.onclick = () => cook(b.dataset.k); });
    panel.classList.add('show');
  }
  function close() { panel.classList.remove('show'); }
  function cook(k) {
    const d = DISHES[k];
    if (!canCook(d)) return;
    const b = bag();
    for (const [n, c] of Object.entries(d.uses)) { b[n] -= c; if (b[n] <= 0) delete b[n]; }
    save.update({ bag: b });
    save.addItem(d.name, 2);
    save.flush();
    close();
    sfx?.stove?.(4); // the igniter ticking, the flame catching, frying (James 2026-12-05)
    onCook?.(); // the pot goes on the dirty-dish pile (James 2026-12-05)
    // a moment at the stove
    if (at && player.rest) {
      // sitting in front of the stove, facing it
      const [fx, fz] = rotPoint(0, 2.2, at.q);
      player.rest({ x: at.x + fx, y: 0, z: at.z + fz, action: 'sit', mood: 'smile', line: `${d.name}煮好了，兩份放進背包。香到整間都是。`, face: Math.atan2(-fx, -fz), kind: 'play' });
    } else game.say(`${d.name}煮好了！兩份，放進背包。`);
  }
  panel.querySelector('.close').onclick = close;
  return { open, close, canCook };
}
