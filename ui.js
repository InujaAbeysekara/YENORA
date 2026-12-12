/* ===== UI helpers: toast, busy buttons, ripple, crop tool, notifications, admin menu, hero ===== */
function toast(msg, type = 'ok'){
  let c = $('#toasts'); if (!c){ c = document.createElement('div'); c.id = 'toasts'; document.body.appendChild(c); }
  const t = document.createElement('div'); t.className = 'toast ' + type;
  t.innerHTML = `<i class="fas ${type === 'ok' ? 'fa-circle-check' : type === 'err' ? 'fa-circle-exclamation' : 'fa-circle-info'}"></i><span>${esc(msg)}</span>`;
  c.appendChild(t); requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, 3400);
}
function busyWrap(name){
  const f = window[name]; if (typeof f !== 'function') return;
  window[name] = function(...a){
    const ev = window.event, btn = ev && ev.target && ev.target.closest ? ev.target.closest('button,.btn') : null;
    if (btn && btn.dataset.busy) return;
    if (btn){ btn.dataset.busy = 1; btn.classList.add('busy'); btn.insertAdjacentHTML('afterbegin', '<i class="spin"></i>'); }
    const done = () => { if (btn){ delete btn.dataset.busy; btn.classList.remove('busy'); const s = btn.querySelector('.spin'); if (s) s.remove(); } };
    let r; try { r = f.apply(this, a); } catch(e) { done(); throw e; }
    return Promise.resolve(r).finally(done);
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.btn'); if (!b) return;
  const r = document.createElement('span'), box = b.getBoundingClientRect(), d = Math.max(box.width, box.height);
  r.className = 'ripple'; r.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - box.left - d / 2}px;top:${e.clientY - box.top - d / 2}px`; b.appendChild(r); setTimeout(() => r.remove(), 650);
});

/* ---------- Crop & zoom photo (profile picture, team photo) ---------- */
function cropImage(file, out = 400){
  return new Promise(res => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not open that image', 'err'); res(null); };
    img.onload = () => {
      const S = 280, m = document.createElement('div'); m.className = 'modal'; m.style.display = 'flex'; m.style.zIndex = 5000;
      m.innerHTML = `<div class="modal-box crop-box" onclick="event.stopPropagation()"><h3>Crop your photo</h3><p class="auth-note" style="margin:0 0 10px">Drag to move, slide to zoom</p>
        <div class="crop-wrap"><canvas width="${S}" height="${S}"></canvas><div class="crop-ring"></div></div>
        <input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom"><div class="crop-btns"><button class="btn ghost" data-c="0">Cancel</button><button class="btn" data-c="1">Use photo</button></div></div>`;
      document.body.appendChild(m); document.body.classList.add('lock');
      const cv = m.querySelector('canvas'), x = cv.getContext('2d'), rg = m.querySelector('input'); let z = 1, ox = 0, oy = 0, drag = null;
      const base = () => Math.max(S / img.width, S / img.height);
      const clamp = () => { const w = img.width * base() * z, h = img.height * base() * z; ox = Math.min(0, Math.max(S - w, ox)); oy = Math.min(0, Math.max(S - h, oy)); };
      const draw = () => { clamp(); x.clearRect(0, 0, S, S); x.drawImage(img, ox, oy, img.width * base() * z, img.height * base() * z); };
      ox = (S - img.width * base()) / 2; oy = (S - img.height * base()) / 2; draw();
      cv.onpointerdown = e => { drag = [e.clientX, e.clientY, ox, oy]; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (!drag) return; ox = drag[2] + e.clientX - drag[0]; oy = drag[3] + e.clientY - drag[1]; draw(); };
      cv.onpointerup = () => drag = null;
      rg.oninput = () => { const k = +rg.value / z, cx = S / 2; ox = cx - (cx - ox) * k; oy = cx - (cx - oy) * k; z = +rg.value; draw(); };
      cv.onwheel = e => { e.preventDefault(); rg.value = Math.min(3, Math.max(1, z - e.deltaY / 500)); rg.oninput(); };
      const close = v => { m.remove(); URL.revokeObjectURL(url); updateLock(); res(v); };
      m.querySelector('[data-c="0"]').onclick = () => close(null);
      m.querySelector('[data-c="1"]').onclick = () => { const o = document.createElement('canvas'); o.width = o.height = out; o.getContext('2d').drawImage(cv, 0, 0, out, out); close(o.toDataURL('image/jpeg', .85)); };
    };
    img.src = url;
  });
}

/* ---------- Notifications (bell) ---------- */
let _nSrc = {me: [], admins: []}, _nUnsub = [], _nPoll = null, _nFirst = {me: true, admins: true};
const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : new Date(t).toLocaleDateString(); };
async function notify(to, title, body, kind){
  if (!to) return; try { await Store.add('notifications', {toEmail: String(to).toLowerCase(), title, body: body || '', kind: kind || 'info'}); } catch(e) {}
}
function setNotifs(src, list){
  const old = new Set(_nSrc[src].map(x => x.id)); _nSrc[src] = list;
  if (!_nFirst[src]) list.filter(n => !old.has(n.id) && n.created > Date.now() - 60000).forEach(n => toast(n.title + (n.body ? ' – ' + n.body : ''), 'info'));
  _nFirst[src] = false; renderBellBadge();
}
const seenKey = () => 'yenora-seen-' + (me ? me.email : '');
const allNotifs = () => [..._nSrc.me, ..._nSrc.admins].sort((a, b) => b.created - a.created).slice(0, 40);
function renderBellBadge(){
  const n = allNotifs().filter(x => x.created > (+store.get(seenKey()) || 0)).length, b = $('#bellN'); if (!b) return;
  b.textContent = n > 9 ? '9+' : n; b.style.display = n ? '' : 'none';
}
function startNotif(){
  stopNotif(); if (!me || (FB() && !me.verified)) return;
  if (FB()){
    const q = (v, k) => fbDb.collection('notifications').where('toEmail', '==', v).onSnapshot(s => setNotifs(k, s.docs.map(d => ({id: d.id, ...d.data()}))), () => {});
    _nUnsub.push(q(me.email, 'me')); if (me.admin) _nUnsub.push(q('admins', 'admins'));
  } else {
    const poll = async () => { try { const l = await Store.list('notifications'); setNotifs('me', l.filter(n => n.toEmail === me.email)); if (me.admin) setNotifs('admins', l.filter(n => n.toEmail === 'admins')); } catch(e) {} };
    poll(); _nPoll = setInterval(poll, 4000);
  }
}
function stopNotif(){ _nUnsub.forEach(f => f()); _nUnsub = []; clearInterval(_nPoll); _nSrc = {me: [], admins: []}; _nFirst = {me: true, admins: true}; renderBellBadge(); }
function closeFloat(except){
  if (except !== 'ai'){ const a = document.querySelector('.ai-panel'); if (a) a.classList.remove('open'); document.body.classList.remove('chat-open'); }
  if (except !== 'bell'){ const b = $('#bellPanel'); if (b) b.classList.remove('open'); }
  if (except !== 'admin'){ const m = $('#adminMenu'); if (m) m.classList.remove('open'); }
}
let _nKey = '';
function refreshNotif(){ const k = me ? me.email + me.admin + me.verified : ''; if (k !== _nKey){ _nKey = k; me ? startNotif() : stopNotif(); } }
function toggleBell(){
  let p = $('#bellPanel'); if (!p){ p = document.createElement('div'); p.id = 'bellPanel'; document.body.appendChild(p); document.addEventListener('click', e => { if (!e.target.closest('#bellPanel,#bellBtn')) p.classList.remove('open'); }); }
  if (p.classList.toggle('open')){
    closeFloat('bell'); const l = allNotifs(), seen = +store.get(seenKey()) || 0;
    window._nl = l; p.innerHTML = '<h4>Notifications</h4>' + (l.length ? l.map((n, i) => `<div class="nitem ${n.created > seen ? 'new' : ''}" role="button" tabindex="0" onclick="routeNotif(${i})"><b>${esc(n.title)}</b>${n.body ? '<span>' + esc(n.body) + '</span>' : ''}<small>${ago(n.created)}</small></div>`).join('') : '<p class="auth-note">Nothing yet.</p>');
    store.set(seenKey(), String(Date.now())); renderBellBadge();
  }
}

/* ---------- Admin star button + menu (admins only) ---------- */
const ADMIN_ITEMS = [['orders','Orders','fa-box'], ['estimate','Create Estimate','fa-file-lines'], ['invoice','Create Invoice','fa-file-invoice'], ['services','Services','fa-tags'], ['team','Team','fa-users'], ['users','Users','fa-address-book'], ['apps','Applications','fa-user-plus'], ['portfolio','Portfolio','fa-images'], ['admins','Admins','fa-user-shield']];
function refreshFabs(){
  let f = $('#adminFab'), m = $('#adminMenu');
  if (!f){
    f = document.createElement('button'); f.id = 'adminFab'; f.className = 'admin-fab'; f.title = 'Admin'; f.setAttribute('aria-label', 'Admin menu'); f.innerHTML = '<i class="fas fa-star"></i>';
    m = document.createElement('div'); m.id = 'adminMenu'; document.body.append(f, m);
    f.onclick = () => { if (m.classList.toggle('open')) closeFloat('admin'); };
    document.addEventListener('click', e => { if (!e.target.closest('#adminMenu,#adminFab')) m.classList.remove('open'); });
  }
  const on = !!(me && me.admin); f.style.display = on ? '' : 'none'; const pa = $('#pfAdmin'); if (pa) pa.style.display = on ? '' : 'none'; if (!on) m.classList.remove('open');
  m.innerHTML = '<h4><i class="fas fa-star"></i> Admin</h4>' + ADMIN_ITEMS.filter(i => i[0] !== 'admins' || (me && me.owner)).map(i => `<button onclick="openAdmin('${i[0]}')"><i class="fas ${i[2]}"></i>${i[1]}</button>`).join('');
}
function openAdmin(sub){ $('#adminMenu').classList.remove('open'); openAccount('admin', sub); }

/* ---------- Hero: typing text + video ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const el = $('#typed');
  if (el){
    const P = ['Capture Your Moment Beautifully', 'Weddings · Portraits · Events', 'Stories told in light', 'Welcome to Y E N O R A'];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) el.textContent = P[0];
    else { let i = 0, j = 0, del = false; (function tick(){ const w = P[i]; el.textContent = w.slice(0, j); let t = 55; if (!del && j < w.length) j++; else if (!del){ del = true; t = 1900; } else if (j > 0){ j--; t = 28; } else { del = false; i = (i + 1) % P.length; t = 350; } setTimeout(tick, t); })(); }
  }
  initExtras();
  ['approveEstimate','confirmEstimate','saveService','seedServices','delService','userToTeam','saveUser','makeAdminMember','sendComment','likePhoto','submitAuth','forgotPw','saveProfile','createOrder','generateDoc','saveSettings','saveMember','submitJoin','approveApp','addAdmin','savePortfolioAlbum','addAlbumPhotos','svcEstimate','svcBook','svcCustom','addPhotos','docPdf','docShare','sendApproveMail'].forEach(busyWrap);
});

/* ---------- Pop-up dialog with buttons ---------- */
function dialog(title, text, btns, icon){
  const m = document.createElement('div'); m.className = 'modal'; m.style.display = 'flex'; m.style.zIndex = 5200;
  m.innerHTML = `<div class="modal-box dlg" onclick="event.stopPropagation()"><div class="dlg-ic ${icon === 'fa-trash' ? 'danger' : ''}"><i class="fas ${icon || 'fa-circle-check'}"></i></div><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="dlg-btns"></div></div>`;
  document.body.appendChild(m); document.body.classList.add('lock');
  const close = () => { m.remove(); updateLock(); };
  btns.forEach(b => { const e = document.createElement(b.href ? 'a' : 'button'); e.className = 'btn ' + (b.primary ? '' : 'ghost'); e.innerHTML = (b.icon ? `<i class="${b.icon}"></i> ` : '') + esc(b.label); if (b.href){ e.href = b.href; e.target = '_blank'; e.rel = 'noopener'; } e.onclick = () => { if (b.fn) b.fn(); close(); }; m.querySelector('.dlg-btns').appendChild(e); });
  m.onclick = close;
}

function routeNotif(i){
  const n = (window._nl || [])[i]; if (!n || !me) return; $('#bellPanel').classList.remove('open'); const k = n.kind;
  if (k === 'order') openAccount('orders');
  else if (k === 'doc') me.admin ? openAdmin('estimate') : openAccount('docs');
  else if (me.admin && k === 'application') openAdmin('apps');
  else if (me.admin && (k === 'estimate' || k === 'booking')) openAdmin('estimate');
  else openAccount('profile');
}

/* ---------- Site-wide background video, liquid blobs, cursor light, PWA ---------- */
function initExtras(){
  const bg = document.createElement('div'); bg.id = 'siteBg';
  bg.innerHTML = '<div class="sb-img"></div><video class="sb-video" autoplay muted loop playsinline preload="auto"><source src="video/hero.mp4" type="video/mp4"></video><div class="sb-shade"></div><i class="blob b1"></i><i class="blob b2"></i><i class="blob b3"></i>';
  document.body.prepend(bg);
  const v = bg.querySelector('video'), s = v.querySelector('source');
  v.addEventListener('playing', () => v.classList.add('on')); s.addEventListener('error', () => v.remove()); v.muted = true; const p = v.play(); if (p && p.catch) p.catch(() => {});
  /* liquid-glass light: glass surfaces glow where the pointer (or finger) is */
  const GLASS = '.glossy,.btn,.team-avatar,.order,.modal-box,.service-card,.gallery-item,.ai-panel,.seg button,.subnav button,.lb-social button,header,#adminMenu,#bellPanel,.toast,.sumline,.totline,.setbox,.nitem,.icon-btn';
  const light = e => { const t = e.target.closest && e.target.closest(GLASS); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%'); t.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%'); };
  addEventListener('pointermove', light, {passive: true}); addEventListener('pointerdown', light, {passive: true});
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
  let ip = null; const ib = document.createElement('button'); ib.className = 'btn ghost sm install-btn'; ib.innerHTML = '<i class="fas fa-mobile-screen"></i> Install app'; ib.style.display = 'none';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ip = e; ib.style.display = ''; }); if (ios) ib.style.display = '';
  ib.onclick = () => { if (ip){ ip.prompt(); ip = null; ib.style.display = 'none'; } else dialog('Install Yenora', 'On iPhone: tap the Share button, then "Add to Home Screen".', [{label: 'OK', primary: true}]); };
  const f = document.querySelector('footer'); if (f) f.insertBefore(ib, f.querySelector('p'));
}
