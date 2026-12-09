/* ===== Yenora extension (loaded after each page's own script) ===== */
const PRICING = { // edit prices here
  portrait: [{n:'Silver',p:8000,d:['25-35 edited photos','2 hour session','1 photographer']},{n:'Gold',p:10000,d:['40-50 edited photos','3 hour session','1 or 2 photographers']}],
  event: [{n:'Standard',p:10000,d:['One day event (photo only)']},{n:'Premium',p:15000,d:['One day event (photo + video)']}],
  // extra rate per person ABOVE 10 people: [maxPersons, rate]. 50+ goes to WhatsApp.
  tiers: [[15,800],[20,500],[49,400]], whatsappFrom: 50, baseIncluded: 10
};
const PASS_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,10}$/;
const waLink = t => 'https://wa.me/' + YENORA.whatsapp + '?text=' + encodeURIComponent(t);
const swap = (name, mk) => { const o = window[name]; if (typeof o === 'function') window[name] = mk(o); };

/* button loading -> done */
function busy(btn, on, txt){ if (!btn) return; if (on){ btn._t = btn.textContent; btn.classList.add('loading'); btn.innerHTML = '<span class="sp"></span>' + (txt || 'Please wait...'); } else btn.classList.remove('loading'); }
function done(btn, txt){ if (!btn) return; btn.classList.remove('loading'); btn.classList.add('done'); btn.textContent = '\u2714 ' + (txt || 'Submitted'); setTimeout(() => { btn.classList.remove('done'); btn.textContent = btn._t || 'OK'; }, 2200); }
function popup(title, msg, buttons){
  const m = ensureModal('popModal');
  m.innerHTML = `<div class="modal-box pop-box" onclick="event.stopPropagation()"><h3 style="color:var(--gold)">${esc(title)}</h3><p class="lead" style="margin:12px auto 18px">${esc(msg)}</p><div class="order-act">${buttons.map((b, i) => b.href ? `<a class="btn" target="_blank" rel="noopener" href="${esc(b.href)}">${esc(b.t)}</a>` : `<button class="btn ghost" onclick="closeModal('popModal')">${esc(b.t)}</button>`).join('')}</div></div>`;
  openModal('popModal');
}

/* ---- auth: password rules, loading/submitted, Google / Apple ---- */
swap('submitAuth', o => async function(){
  const b = $('#authSubmit'), msg = $('#authMsg');
  if (authMode === 'signup'){
    const p = $('#aPass').value;
    if (!PASS_RE.test(p)){ msg.className = 'auth-msg'; return msg.textContent = 'Password needs 6-10 characters with a capital letter, a small letter, a number and a special character.'; }
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test($('#aEmail').value.trim())){ msg.className = 'auth-msg'; return msg.textContent = 'Enter a valid email address.'; }
    if (!$('#aPhone').value.trim()){ msg.className = 'auth-msg'; return msg.textContent = 'Enter your WhatsApp number.'; }
    store.set('yenora-phone-' + $('#aEmail').value.trim().toLowerCase(), $('#aPhone').value.trim());
  }
  busy(b, true, 'Please wait...'); await o(); const ok = $('#authMsg').classList.contains('ok'); ok ? done(b, authMode === 'signup' ? 'Submitted' : 'Welcome') : busy(b, false); if (!ok) b.textContent = authMode === 'login' ? 'Login' : 'Create Account';
});
function socialBtns(){
  if (!$('#authSubmit') || $('#socialRow')) return;
  $('#authSubmit').insertAdjacentHTML('afterend', '<div id="socialRow" class="opt-row" style="margin-top:10px"><button onclick="social(\'google\')"><i class="fab fa-google"></i> Google</button><button onclick="social(\'apple\')"><i class="fab fa-apple"></i> Apple</button></div>');
  $('#aPass').insertAdjacentHTML('afterend', '<div id="phoneRow"><label>WhatsApp number (sign up)</label><input id="aPhone" type="tel" placeholder="07XXXXXXXX"></div>');
}
async function social(kind){
  const m = $('#authMsg'); m.className = 'auth-msg';
  try { await initFirebase(); const p = kind === 'google' ? new firebase.auth.GoogleAuthProvider() : new firebase.auth.OAuthProvider('apple.com'); await fbAuth.signInWithPopup(p); closeModal('authModal'); }
  catch(e){ m.textContent = (e.code || e.message || 'Failed').replace('auth/', '').replace(/-/g, ' '); }
}
swap('setAuthMode', o => function(m){ o(m); const r = $('#phoneRow'); if (r) r.style.display = m === 'signup' ? '' : 'none'; });

/* ---- join team: Other position, popup after submit ---- */
swap('openJoin', o => function(){
  o(); const sel = $('#jRole'); sel.insertAdjacentHTML('afterend', '<input id="jOther" placeholder="Which position? (type here)" style="display:none;margin-top:8px">');
  sel.onchange = () => { $('#jOther').style.display = sel.value === 'Other' ? '' : 'none'; };
});
swap('submitJoin', o => async function(){
  const b = $('#jBtn'), sel = $('#jRole'), oth = $('#jOther');
  if (sel.value === 'Other'){ if (!oth.value.trim()) return ($('#jMsg').textContent = 'Please type the position you want.'); sel.options[sel.selectedIndex].value = 'Other: ' + oth.value.trim(); }
  busy(b, true, 'Sending...'); const w = window.open; window.open = () => null;
  try { await o(); } finally { window.open = w; }
  const a = $('#jWa'); if (!a) return busy(b, false);
  const url = a.href; closeModal('joinModal');
  popup('\u2714 Application submitted', 'Thank you! Tap WhatsApp to send your details to our team instantly.', [{t:'OK'}, {t:'WhatsApp', href:url}]);
});

/* ---- applications: admin approve -> add to team + email ---- */
swap('renderApps', o => async function(){
  await o(); if (!me || !me.admin) return;
  document.querySelectorAll('#acctBody .order').forEach(card => {
    const del = card.querySelector('button[onclick^="delApp"]'); if (!del) return;
    const id = del.getAttribute('onclick').match(/'([^']+)'/)[1], a = (window._apps || {})[id];
    if (a && a.status === 'approved'){ card.querySelector('.badge').textContent += ' \u2714 approved'; return; }
    del.insertAdjacentHTML('beforebegin', `<button class="btn sm" onclick="approveApp('${id}',this)">Approve</button>`);
  });
});
async function approveApp(id, btn){
  if (!me || !me.admin) return; const a = _apps[id]; if (!a || !confirm('Approve ' + a.name + ' and add to the team?')) return;
  busy(btn, true, 'Approving...');
  try {
    await Store.add('team', {name:a.name, role:a.role, phone:a.phone, email:a.email, bio:a.about || '', photo:'', instagram:'', created:Date.now()});
    await Store.add('mail', {to:[a.email], message:{subject:'Welcome to Yenora Creative Studio!', html:`<p>Hi ${esc(a.name)},</p><p>Congratulations! Your application for <b>${esc(a.role)}</b> was approved and you are now part of the Yenora team. We will contact you on WhatsApp shortly.</p><p>Yenora Creative Studio</p>`}});
    await Store.set('applications', id, {...a, status:'approved'}); done(btn, 'Approved'); setTimeout(renderApps, 1200);
  } catch(e){ busy(btn, false); btn.textContent = 'Approve'; alert('Could not approve (' + (e.code || e.message) + ')'); }
}

/* ---- admin star + notification bell ---- */
swap('showUser', o => function(){ o(); adminUI(); bellUI(); });
function adminUI(){
  let s = $('.admin-star'), m = $('.admin-menu');
  if (!me || !me.admin){ if (s){ s.remove(); m.remove(); } return; }
  if (s) return;
  s = document.createElement('button'); s.className = 'admin-star'; s.title = 'Admin'; s.textContent = '\u2605';
  m = document.createElement('div'); m.className = 'admin-menu';
  [['Orders','orders'],['Estimate','estimate'],['Invoice','invoice'],['Team','team'],['Applications','apps']].forEach(([t, k]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { m.classList.remove('open'); openAccount('admin'); renderAdmin(k); }; m.appendChild(b); });
  s.onclick = () => m.classList.toggle('open'); document.body.append(s, m);
}
async function bellUI(){
  let b = $('.bell'); if (!me){ if (b) b.remove(); return; }
  if (!b){ b = document.createElement('button'); b.className = 'icon-btn bell'; b.setAttribute('aria-label', 'Notifications'); b.innerHTML = '<i class="fas fa-bell"></i><b style="display:none"></b>'; $('.head-actions').prepend(b); const p = document.createElement('div'); p.className = 'bell-pop'; document.body.appendChild(p); b.onclick = () => p.classList.toggle('open'); }
  const items = [];
  try {
    if (me.admin) (await Store.list('applications')).filter(a => a.status !== 'approved').forEach(a => items.push('New application: ' + a.name + ' (' + a.role + ')'));
    else (await DB.orders(false)).forEach(o => items.push(o.title + ': ' + o.status));
  } catch(e){}
  const n = $('b', b); n.textContent = items.length; n.style.display = items.length ? '' : 'none';
  $('.bell-pop').innerHTML = items.length ? items.map(i => `<div>${esc(i)}</div>`).join('') : '<div>No notifications</div>';
}

/* ---- booking box (Portrait / Event / Your own) ---- */
let BK = null;
function extraFor(n){ if (n <= PRICING.baseIncluded) return 0; const t = PRICING.tiers.find(x => n <= x[0]); return t ? (n - PRICING.baseIncluded) * t[1] : 0; }
function openBook(kind){
  BK = {kind, pkg:0, place:'Outdoor', enl:false};
  const pk = PRICING[kind] || [], own = kind === 'own';
  const m = ensureModal('bkModal'); m.innerHTML = `<div class="modal-box auth-box bk" style="max-width:460px" onclick="event.stopPropagation()"><button class="modal-close" onclick="closeModal('bkModal')" aria-label="Close">&times;</button>
  <h3 style="color:var(--gold)">${own ? 'Your own box' : kind === 'portrait' ? 'Portrait Sessions' : 'Event Coverage'}</h3>
  ${own ? '<label>Name</label><input id="bName"><label>Place</label><input id="bPlace2">' : `<label>Package</label><select id="bPkg" onchange="BK.pkg=+this.value;bkSum()">${pk.map((x, i) => `<option value="${i}">${x.n} \u2013 Rs. ${money(x.p)} (${x.d.join(', ')})</option>`).join('')}</select>
  <label>Indoor / Outdoor</label><div class="opt-row" id="bIO"><button class="on" onclick="bkIO('Outdoor',this)">Outdoor</button><button onclick="bkIO('Indoor',this)">Indoor</button></div>
  <label>Location</label><input id="bLoc" placeholder="Where will the shoot be?"><label>Distance from Colombo (km, optional)</label><input id="bDist" type="number" min="0">
  <label><input type="checkbox" id="bEnl" style="width:auto" onchange="BK.enl=this.checked"> Enlargements (prints)</label><input id="bEnlT" placeholder="Size / quantity (optional)">`}
  ${kind !== 'portrait' ? '<label>Number of persons</label><input id="bPers" type="number" min="1" value="10" oninput="bkSum()">' : ''}
  <label>Date</label><input id="bDate" type="date" min="${todayISO()}"><label>WhatsApp number</label><input id="bPhone" type="tel" value="${esc((me && me.phone) || '')}">
  <p class="note" id="bSum"></p><p class="auth-msg" id="bMsg"></p>
  <div class="order-act"><button class="btn" onclick="bkSend('book',this)">Book now</button>${own ? '' : '<button class="btn ghost" onclick="bkSend(\'estimate\',this)">Estimate</button>'}</div>
  <p class="note">Location, distance and enlargements may change the final price. Our team confirms it with you on WhatsApp. Estimates need a login.</p></div>`;
  openModal('bkModal'); bkSum();
}
function bkIO(v, b){ BK.place = v; document.querySelectorAll('#bIO button').forEach(x => x.classList.toggle('on', x === b)); }
function bkCalc(){
  const pk = PRICING[BK.kind]; if (!pk) return null; const pers = +($('#bPers') || {}).value || 0, x = pk[BK.pkg];
  return {pkg:x, pers, extra: BK.kind === 'event' ? extraFor(pers) : 0, big: BK.kind === 'event' && pers >= PRICING.whatsappFrom};
}
function bkSum(){ const c = bkCalc(), s = $('#bSum'); if (!s) return; if (!c) return s.textContent = 'Price is discussed with you on WhatsApp.'; s.textContent = c.big ? 'Events of 50+ people are quoted on WhatsApp.' : 'Package Rs. ' + money(c.pkg.p) + (c.extra ? ' + extra persons Rs. ' + money(c.extra) : '') + ' = Rs. ' + money(c.pkg.p + c.extra) + ' (before location / distance / enlargement)'; }
async function bkSend(mode, btn){
  const msg = $('#bMsg'); msg.className = 'auth-msg'; const date = $('#bDate').value, phone = $('#bPhone').value.trim();
  if (!date) return msg.textContent = 'Please select the date.'; if (!phone) return msg.textContent = 'Enter your WhatsApp number.';
  const own = BK.kind === 'own', c = bkCalc();
  const lines = [`*Yenora ${mode === 'estimate' ? 'estimate' : 'booking'} request*`, `Type: ${own ? 'Your own box' : BK.kind}`, `Date: ${dmy(date)}`, `WhatsApp: ${phone}`];
  if (me) lines.push(`Name: ${me.name} (${me.email})`);
  if (own){ lines.push(`Name: ${$('#bName').value}`, `Place: ${$('#bPlace2').value}`, `Persons: ${$('#bPers').value}`); }
  else { lines.push(`Package: ${c.pkg.n} (Rs. ${money(c.pkg.p)})`, `${BK.place}, Location: ${$('#bLoc').value || '-'}`, `Distance: ${$('#bDist').value || '-'} km`, `Enlargement: ${BK.enl ? 'Yes ' + $('#bEnlT').value : 'No'}`); if (c.pers) lines.push(`Persons: ${c.pers}` + (c.extra ? ` (extra Rs. ${money(c.extra)})` : '')); }
  if (mode === 'estimate'){
    if (!me){ closeModal('bkModal'); return openAuth('login'); }
    if (c.big){ mode = 'book'; }
    else {
      busy(btn, true, 'Preparing...');
      try {
        const items = [{name:'Yenora ' + BK.kind + ' \u2013 ' + c.pkg.n, sub:c.pkg.d.join(', '), price:c.pkg.p, qty:'1', total:c.pkg.p}];
        if (c.extra) items.push({name:'Extra persons (' + c.pers + ' total)', sub:'', price:c.extra, qty:'1', total:c.extra});
        items.push({name:'Location / distance / enlargement', sub:'To be confirmed on WhatsApp', price:0, qty:'TBC', total:0});
        const total = c.pkg.p + c.extra, d = {type:'estimate', number:String(Date.now()).slice(-6), date:todayISO(), customerName:me.name, phone, email:me.email, clientEmail:me.email, items, discLabel:'', discKind:'amount', discValue:0, discAmount:0, advance:0, subtotal:total, total, balance:total};
        (await makePdf(d)).save(pdfName(d)); lines.push(`Estimate: Rs. ${money(total)} (before location / distance / enlargement)`);
        done(btn, 'Estimate ready'); closeModal('bkModal');
        return popup('\u2714 Estimate downloaded', 'Your estimate PDF is saved. Send the details to us on WhatsApp so we can confirm the final price.', [{t:'OK'}, {t:'WhatsApp', href:waLink(lines.join('\n'))}]);
      } catch(e){ busy(btn, false); btn.textContent = 'Estimate'; return msg.textContent = e.message; }
    }
  }
  done(btn, 'Submitted'); closeModal('bkModal');
  popup('\u2714 Booking request ready', c && c.big ? 'Please send this on WhatsApp so we can talk about your big event.' : 'Tap WhatsApp to send your booking details to our team.', [{t:'OK'}, {t:'WhatsApp', href:waLink(lines.join('\n'))}]);
}
swap('openService', o => function(i){ if (i === 1) openBook('portrait'); else if (i === 2) openBook('event'); else o(i); });
function addOwnCard(){ const g = $('.services-grid'); if (!g) return; g.insertAdjacentHTML('beforeend', '<div class="glossy service-card reveal show" onclick="openBook(\'own\')"><h3>Your own box</h3><p>Tell us your idea: name, place and number of persons. We will quote it with you.</p></div>'); }

/* ---- index: preloader Y logo, hero video, typing ---- */
function homeFX(){
  const pl = $('#preloader'), y = $('.ai-fab img'); if (pl && y && !$('.pl-y')) pl.insertAdjacentHTML('afterbegin', `<img class="pl-y" src="${y.src}" alt="">`);
  const h = $('.hero'); if (!h) return;
  const v = document.createElement('video'); v.className = 'hero-video'; v.src = 'hero.mp4'; v.autoplay = v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.onerror = () => v.remove(); h.prepend(v);
  const t = $('h1', h); if (t){ const full = t.textContent; let i = 0; t.textContent = ''; t.classList.add('caret'); (function k(){ t.firstChild ? t.firstChild.nodeValue = full.slice(0, ++i) : t.prepend(full.slice(0, ++i)); if (i < full.length) setTimeout(k, 70); else setTimeout(() => t.classList.remove('caret'), 1500); })(); }
}
document.addEventListener('DOMContentLoaded', () => { setTimeout(() => { socialBtns(); setAuthMode('login'); homeFX(); addOwnCard(); }, 50); });
