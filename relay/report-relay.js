// 回報問題 → Discord (James 2026-12-04).
// A Cloudflare Worker (free plan) that sits between the game and the Discord channel. The game
// sends each report here; this Worker checks it and posts it to Discord. The Discord webhook URL
// lives only in this Worker's secret DISCORD_WEBHOOK, never in the game's code: anyone holding a
// webhook URL can post to the channel or delete the webhook.
//
// Protection: only pages from the game's own site may call it (Origin check), a size cap, and a
// per-device rate limit (5 player reports and 8 automatic error reports per 10 minutes per IP,
// 60 in total per 10 minutes). The counters live in the Worker's memory, so they are best effort;
// Discord also throttles a webhook on its own.
//
// Setup steps are in relay/README.md.

const ORIGINS = [/^https:\/\/ja1291\.github\.io$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];
const WINDOW = 10 * 60 * 1000;
const LIMIT = { user: 5, auto: 8, all: 60 };
const MAX_BYTES = 1_500_000;
const hits = new Map();

function allow(key, max, now) {
  const list = (hits.get(key) || []).filter((t) => now - t < WINDOW);
  if (list.length >= max) { hits.set(key, list); return false; }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return true;
}

const cut = (t, n) => { t = String(t ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const code = (t, n) => `\`\`\`\n${cut(String(t ?? '').replace(/```/g, "'''"), n - 8)}\n\`\`\``;

function parse(s) { try { return JSON.parse(s); } catch { return null; } }

// "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) … Safari" → "iPhone iOS 18.1 · Safari"
function device(ua = '') {
  const os = /iPhone|iPad/.test(ua) ? `${ua.match(/iPhone|iPad/)[0]} iOS ${(ua.match(/OS (\d+[_\d]*)/)?.[1] || '').replace(/_/g, '.')}`
    : /Android/.test(ua) ? `Android ${ua.match(/Android ([\d.]+)/)?.[1] || ''}`
      : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '其他';
  const br = /Line\//.test(ua) ? 'LINE' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /Instagram/.test(ua) ? 'Instagram'
    : /EdgA?\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '?';
  return `${os.trim()} · ${br}`;
}

const PLACE = { classroom: '教室', office: '愛徒樓辦公室', flat: '家裡', indoors: '室內', city: '城市' };

export function toDiscord(r) {
  const ctx = parse(r.ctx) || {};
  const user = r.kind === 'user';
  const where = [PLACE[ctx.place] || ctx.place, ctx.ride ? `騎/開 ${ctx.ride}` : '', ctx.editing ? `布置中(${ctx.editing})` : '', ctx.autopilot ? '自動駕駛' : '']
    .filter(Boolean).join('、') || '?';
  const fields = [
    { name: '在哪裡', value: cut(where, 200), inline: true },
    { name: '遊戲時間', value: ctx.day != null ? `第 ${ctx.day} 天 ${Math.floor(ctx.hour ?? 0)} 點` : '?', inline: true },
    { name: '版本', value: cut(r.build || '?', 60), inline: true },
    { name: '裝置', value: cut(`${device(r.ua)}\n${r.screen || ''}${r.standalone ? ' · 主畫面 App' : ''}`, 200), inline: true },
    { name: '帳號', value: r.uid ? `\`${cut(r.uid, 40)}\`` : '未登入', inline: true },
    { name: '鏡頭', value: `zoom ${ctx.zoom ?? '?'} · pitch ${ctx.pitch ?? '?'}`, inline: true },
  ];
  if (!user) fields.push({ name: `錯誤（${cut(r.where || '?', 20)}）`, value: code(r.stack || r.msg, 1000) });
  else {
    const errs = parse(r.errors) || [];
    if (errs.length) fields.push({ name: `最近的錯誤（${errs.length}）`, value: code(errs.map((e) => `[${e.where}] ${e.msg}`).join('\n'), 1000) });
  }
  fields.push({ name: '詳細狀態', value: code(r.ctx, 900) });
  return {
    username: '林慢慢回報',
    embeds: [{
      title: user ? '🐞 玩家回報問題' : `⚠️ 自動錯誤：${cut(r.msg, 200)}`,
      description: user ? cut(r.text, 2000) : undefined,
      color: user ? 0xf2a65a : 0xd9534f,
      fields,
      timestamp: new Date().toISOString(),
      image: r.shot ? { url: 'attachment://shot.jpg' } : undefined,
    }],
    allowed_mentions: { parse: [] },
  };
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const ok = ORIGINS.some((re) => re.test(origin));
    const cors = ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
    const reply = (status, body) => new Response(body, { status, headers: cors });
    if (req.method === 'OPTIONS') return reply(ok ? 204 : 403, null);
    if (req.method !== 'POST' || !ok) return reply(403, 'no');
    if (!env.DISCORD_WEBHOOK) return reply(500, 'DISCORD_WEBHOOK not set');
    if (Number(req.headers.get('Content-Length') || 0) > MAX_BYTES) return reply(413, 'too big');
    const body = await req.text();
    if (body.length > MAX_BYTES) return reply(413, 'too big');
    const r = parse(body);
    if (!r || (r.kind !== 'user' && r.kind !== 'auto')) return reply(400, 'bad');
    if (r.kind === 'user' && !String(r.text || '').trim()) return reply(400, 'empty');

    const ip = req.headers.get('CF-Connecting-IP') || 'x';
    const now = Date.now();
    if (!allow('all', LIMIT.all, now) || !allow(`${r.kind}:${ip}`, LIMIT[r.kind], now)) return reply(429, 'slow down');

    const payload = toDiscord(r);
    let init;
    const m = typeof r.shot === 'string' && r.shot.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (m) {
      const bin = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
      const form = new FormData();
      form.append('payload_json', JSON.stringify(payload));
      form.append('files[0]', new Blob([bin], { type: `image/${m[1]}` }), 'shot.jpg');
      init = { method: 'POST', body: form };
    } else {
      delete payload.embeds[0].image;
      init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
    }
    const res = await fetch(env.DISCORD_WEBHOOK, init);
    return reply(res.ok ? 200 : 502, res.ok ? 'ok' : `discord ${res.status}`);
  },
};
