import { CATALOG, SHOPS } from './furniture.js';

// The shop panel: buy furniture with 小魚乾. Bought things are delivered home (into storage) and
// put out from the 布置 panel.

export function createShop({ panel, list, title, balance, close, save, home, say }) {
  let current = null;

  function render() {
    if (!current) return;
    const fish = save.data.fish;
    title.textContent = SHOPS[current].name;
    balance.textContent = `小魚乾 ${fish}`;
    list.innerHTML = '';
    for (const [id, it] of Object.entries(CATALOG)) {
      if (it.shop !== current) continue;
      const li = document.createElement('li');
      li.className = 'shop-item';
      const owned = home.count(id);
      li.innerHTML = `<div><b>${it.name}</b><small>${it.desc}${owned ? `（家裡有 ${owned}）` : ''}</small></div>`;
      const btn = document.createElement('button');
      btn.className = 'chip buy';
      btn.textContent = `${it.price} 條`;
      btn.disabled = fish < it.price;
      btn.onclick = () => buy(id);
      li.appendChild(btn);
      list.appendChild(li);
    }
  }

  function buy(id) {
    const it = CATALOG[id];
    if (save.data.fish < it.price) return;
    save.addFish(-it.price);
    save.data.storage[id] = (save.data.storage[id] || 0) + 1;
    save.update({ storage: save.data.storage });
    save.flush();
    say([`買了${it.name}！已經送到家了。`, `${it.name}，帶回家囉。`, `花了 ${it.price} 條小魚乾……值得。`][Math.floor(Math.random() * 3)]);
    render();
  }

  function open(key) {
    current = key;
    render();
    panel.classList.add('show');
    say(SHOPS[key].greet);
  }
  close.onclick = () => { panel.classList.remove('show'); current = null; };
  save.onChange(render);

  return { open, isOpen: () => !!current };
}

// The 布置 panel: what's in storage, waiting to be put out.
export function createDecoPanel({ panel, list, done, home }) {
  function render() {
    list.innerHTML = '';
    const items = Object.entries(home.storage()).filter(([, n]) => n > 0);
    if (!items.length) {
      list.innerHTML = '<li class="empty">倉庫是空的。去巷口雜貨店或大遠百買東西，會直接送到家。<br>靠近已經擺好的家具，按「移動」可以重新擺。</li>';
    }
    for (const [id, n] of items) {
      const li = document.createElement('li');
      li.className = 'shop-item';
      li.innerHTML = `<div><b>${CATALOG[id].name}</b><small>倉庫裡有 ${n} 個</small></div>`;
      const btn = document.createElement('button');
      btn.className = 'chip buy';
      btn.textContent = '拿出來';
      btn.onclick = () => { home.fromStorage(id); panel.classList.remove('show'); };
      li.appendChild(btn);
      list.appendChild(li);
    }
  }
  done.onclick = () => { home.setDeco(false); panel.classList.remove('show'); };
  return {
    open() { home.setDeco(true); render(); panel.classList.add('show'); },
    render,
  };
}
