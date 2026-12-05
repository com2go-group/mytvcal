export const ADMIN_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>myTVcal admin</title>
<style>
:root{color-scheme:dark}
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#0D1020;color:#F3F4FB}
main{max-width:720px;margin:0 auto;padding:24px 16px 64px}
h1{font-size:24px;margin:0 0 16px}h2{font-size:18px;margin:24px 0 8px}
input,select,button{font:inherit;border-radius:12px;border:0;padding:10px 14px;background:#222648;color:#F3F4FB}
input{width:100%;box-sizing:border-box}button{background:#6C5CE7;cursor:pointer}button.s{background:#222648}
.row{display:flex;gap:8px;align-items:center;margin:8px 0;flex-wrap:wrap}
.card{background:#171A31;border-radius:16px;padding:12px 16px;margin:8px 0}
.muted{color:#A9ADCB;font-size:14px}a{color:#A59BFF;word-break:break-all}
.hide{display:none}
</style></head><body><main>
<h1>myTVcal admin</h1>
<div id="login"><p class="muted">Enter the admin token.</p><div class="row"><input id="token" type="password" autocomplete="off" placeholder="Admin token"><button id="go">Sign in</button></div><p id="err" class="muted"></p></div>
<div id="app" class="hide">
<div class="row"><input id="q" placeholder="Search a show"><button id="out" class="s">Sign out</button></div>
<div id="results"></div>
<div class="row" id="pager"><button id="prev" class="s">‹ Previous</button><span id="range" class="muted" style="flex:1;text-align:center"></span><button id="next" class="s">Next ›</button></div>
<div id="editor" class="hide"><h2 id="title"></h2><div id="links"></div>
<h2>Add a link</h2>
<p class="muted">Use official websites or licensed streaming pages only.</p>
<div class="row"><select id="kind"><option value="official">Official site</option><option value="watch">Where to watch (licensed)</option><option value="other">Other</option></select></div>
<div class="row"><input id="label" maxlength="60" placeholder="Label, e.g. Official website"></div>
<div class="row"><input id="url" placeholder="https://..."></div>
<div class="row"><button id="add">Add link</button><span id="msg" class="muted"></span></div></div>
</div>
</main><script src="/admin/admin.js"></script></body></html>`;

export const ADMIN_JS = `
const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('adm') || '';
let show = null;
let offset = 0;
const PAGE = 20;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
async function api(path, opt = {}) {
  const r = await fetch('/admin/api' + path, { ...opt, headers: { authorization: 'Bearer ' + token, ...(opt.body ? { 'content-type': 'application/json' } : {}) } });
  if (r.status === 401) { signOut(); throw new Error('Wrong token'); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Request failed');
  return r.status === 204 ? null : r.json();
}
function signOut() { token = ''; sessionStorage.removeItem('adm'); $('app').classList.add('hide'); $('login').classList.remove('hide'); }
async function search() {
  const { items, total } = await api('/shows?limit=' + PAGE + '&offset=' + offset + '&q=' + encodeURIComponent($('q').value));
  if (!items.length && offset > 0) { offset = Math.max(0, offset - PAGE); return search(); }
  $('range').textContent = total ? (offset + 1) + '–' + (offset + items.length) + ' of ' + total : 'No shows found';
  $('prev').disabled = offset === 0; $('next').disabled = offset + items.length >= total;
  const box = $('results'); box.replaceChildren();
  for (const s of items) {
    const b = el('button', { className: 's', textContent: 'Edit links' }); b.onclick = () => open(s);
    box.append(el('div', { className: 'card row' }, el('div', { style: 'flex:1' }, el('strong', { textContent: s.title }), el('div', { className: 'muted', textContent: [s.network, (s.premiered || '').slice(0, 4), s.links + ' links'].filter(Boolean).join(' · ') })), b));
  }
}
async function open(s) {
  show = s; $('editor').classList.remove('hide'); $('title').textContent = s.title; $('msg').textContent = '';
  const { items } = await api('/shows/' + s.id + '/links'); const box = $('links'); box.replaceChildren();
  if (!items.length) box.append(el('p', { className: 'muted', textContent: 'No links yet.' }));
  for (const l of items) {
    const d = el('button', { className: 's', textContent: 'Delete' });
    d.onclick = async () => { await api('/links/' + l.id, { method: 'DELETE' }); open(s); search(); };
    box.append(el('div', { className: 'card row' }, el('div', { style: 'flex:1' }, el('strong', { textContent: l.label }), el('div', {}, el('a', { href: l.url, textContent: l.url, target: '_blank', rel: 'noopener noreferrer' }))), d));
  }
}
$('go').onclick = async () => {
  token = $('token').value.trim(); $('err').textContent = '';
  try { await api('/shows?q='); sessionStorage.setItem('adm', token); $('login').classList.add('hide'); $('app').classList.remove('hide'); search(); }
  catch (e) { $('err').textContent = e.message; }
};
$('out').onclick = signOut;
let t; $('q').oninput = () => { clearTimeout(t); offset = 0; t = setTimeout(search, 300); };
$('prev').onclick = () => { offset = Math.max(0, offset - PAGE); search(); };
$('next').onclick = () => { offset += PAGE; search(); };
$('add').onclick = async () => {
  try {
    await api('/shows/' + show.id + '/links', { method: 'POST', body: JSON.stringify({ kind: $('kind').value, label: $('label').value, url: $('url').value }) });
    $('label').value = ''; $('url').value = ''; $('msg').textContent = 'Added.'; open(show); search();
  } catch (e) { $('msg').textContent = e.message; }
};
if (token) { $('login').classList.add('hide'); $('app').classList.remove('hide'); search().catch(() => {}); }
`;
