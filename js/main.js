/* ===== Yenora shared script ===== */
const YENORA = {
  whatsapp: '94782824868',
  email: 'yenoraflix@gmail.com',
  adminEmails: ['yenoraflix@gmail.com'], // these emails get the Admin tab (lowercase)
  bookingForm: 'https://forms.gle/c2vTiMy3Dx5eQF8N7',
  // Paste your Firebase web-app config here to enable REAL email accounts. Leave null for demo mode.
  firebaseConfig: {
    apiKey: "AIzaSyBI6vskRCcbOIDXV_kW3qTTzgKMcZk7wZ4",
    authDomain: "yenora123.firebaseapp.com",
    projectId: "yenora123",
    storageBucket: "yenora123.firebasestorage.app",
    messagingSenderId: "984856532850",
    appId: "1:984856532850:web:00cbe8ff1fb955578b2feb",
    measurementId: "G-62NGNWDL1H"
  }, // { apiKey:'', authDomain:'', projectId:'', appId:'' }
  // Optional: URL of YOUR server that talks to an AI API (never put API keys in this file).
  // Optional automatic emails (e.g. when you approve a team application): create a free EmailJS account and paste { serviceId, templateId, publicKey } here.
  emailjs: null,
  // Firebase AI Logic (Gemini) powers the chat assistant when Firebase is connected. App Check: paste your reCAPTCHA v3 site key (AI Logic enforces App Check).
  aiLogic: true, aiModel: 'gemini-2.5-flash', appCheckSiteKey: null,
  // Contact page map: paste the Google Maps embed link (Share > Embed a map > the src="..." value) OR your address in mapQuery
  mapEmbed: '', mapQuery: '', mapLink: 'https://maps.app.goo.gl/ZfUdf5rCcPmkEXaN9?g_st=ic',
  aiEndpoint: null
};
const DEFAULT_SERVICES = [
  {id:'d_portrait', name:'Portrait Sessions', desc:'Personalized outdoor and indoor creative portrait shoots.', people:false, pk:[['Silver Package','25-35 edited photos · 2 hour session · 1 photographer','Rs. 8,000'],['Gold Package','40-50 edited photos · 3 hour session · 1 or 2 photographers','Rs. 10,000']]},
  {id:'d_event', name:'Event Coverage', desc:'Professional coverage for birthdays, corporate, and social events.', people:true, pk:[['Standard Package','One day event (photo only)','Rs. 10,000'],['Premium Package','One day event (photo + video)','Rs. 15,000']]}
];
let SERVICES = DEFAULT_SERVICES.slice();
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = { get(k){ try{return localStorage.getItem(k)}catch(e){return null} }, set(k,v){ try{localStorage.setItem(k,v)}catch(e){} } };

/* ---------- Theme (dark / light) ---------- */
function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t);
  document.querySelectorAll('.theme-btn').forEach(b => b.innerHTML = t === 'dark' ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>');
}
function toggleTheme(){
  const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  store.set('yenora-theme', t); applyTheme(t);
}
applyTheme(store.get('yenora-theme') || 'dark');
window.addEventListener('storage', e => { if (e.key === 'yenora-theme') applyTheme(e.newValue); }); // sync between open tabs

/* ---------- Preloader (full show on first visit, quick on later pages) ---------- */
(function(){
  const p = $('#preloader'); if (!p) return;
  const seen = sessionStorage.getItem('yenora-seen');
  const hide = () => p.classList.add('fade-out');
  const delay = seen ? 150 : 1200;
  sessionStorage.setItem('yenora-seen', '1');
  window.addEventListener('load', () => setTimeout(hide, delay));
  setTimeout(hide, 4000); // failsafe if an image is slow
})();

/* ---------- Side menu ---------- */
function updateLock(){ const open = [...document.querySelectorAll('.modal')].some(m => m.style.display === 'flex') || $('#sideMenu').classList.contains('active'); document.body.classList.toggle('lock', open); }
function toggleSideMenu(){ $('#sideMenu').classList.toggle('active'); $('#menuOverlay').classList.toggle('active'); updateLock(); }

/* ---------- Scroll reveal ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('show'); io.unobserve(e.target); } }), {threshold:.1});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  const here = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('nav a').forEach(a => { if (a.getAttribute('href') === here) a.classList.add('active'); });
  buildAuth(); buildAssistant();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(m => m.style.display = 'none'); updateLock(); });
});

/* ---------- Generic modal helpers ---------- */
function openModal(id){
  const el = $('#' + id);
  if (!el.querySelector(':scope>.modal-close')){ const b = document.createElement('button'); b.className = 'modal-close ov'; b.innerHTML = '&times;'; b.setAttribute('aria-label', 'Close'); b.onclick = e => { e.stopPropagation(); closeModal(id); }; el.appendChild(b); }
  el.style.display = 'flex'; el.scrollTop = 0; const bx = el.querySelector('.modal-box'); if (bx) bx.scrollTop = 0; updateLock();
}
function closeModal(id){ $('#'+id).style.display = 'none'; updateLock(); }

/* ---------- Accounts, profile, orders ---------- */
const _ord = {};
const STATUSES = ['Booked','Shooting','Editing','Ready','Delivered'];
let fbAuth = null, fbDb = null, me = null, authMode = 'login', _ph = {};
const FB = () => !!YENORA.firebaseConfig;
const fmt = t => new Date(t).toLocaleDateString();
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';

function resize(file, max, q = .82){
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onerror = rej;
    r.onload = () => { const i = new Image(); i.onerror = rej; i.onload = () => {
      const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas');
      c.width = Math.round(i.width * k); c.height = Math.round(i.height * k);
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q)); };
      i.src = r.result; };
    r.readAsDataURL(file);
  });
}
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2,'0')).join('');

/* Data layer: Firebase (real) or localStorage (demo, this device only) */
const demo = { get(){ return JSON.parse(store.get('yenora-demo') || '{"users":{},"orders":[]}'); }, set(d){ localStorage.setItem('yenora-demo', JSON.stringify(d)); } };
const DB = {
  async loadProfile(){ if (FB()){ const d = await fbDb.collection('users').doc(me.uid).get(); return d.exists ? d.data() : {}; } return demo.get().users[me.email] || {}; },
  async saveProfile(p){
    if (FB()){ await fbDb.collection('users').doc(me.uid).set(p, {merge:true}); if (fbAuth.currentUser) await fbAuth.currentUser.updateProfile({displayName: p.name}); }
    else { const d = demo.get(); d.users[me.email] = Object.assign(d.users[me.email] || {}, p); demo.set(d); store.set('yenora-session', JSON.stringify({name:p.name, email:me.email})); }
  },
  async orders(all){
    let l;
    if (FB()){ const c = fbDb.collection('orders'); const s = await (all ? c : c.where('clientEmail','==',me.email)).get(); l = s.docs.map(d => ({id:d.id, ...d.data()})); }
    else l = demo.get().orders.filter(o => all || o.clientEmail === me.email).map(o => ({...o, photos: undefined}));
    return l.sort((a,b) => b.created - a.created);
  },
  async createOrder(o){
    o.created = Date.now();
    if (FB()) return (await fbDb.collection('orders').add(o)).id;
    const d = demo.get(); o.id = 'o' + o.created; o.photos = []; d.orders.push(o); demo.set(d); return o.id;
  },
  async addPhoto(id, p){
    if (FB()) return fbDb.collection('orders').doc(id).collection('photos').add({...p, created: Date.now()});
    const d = demo.get(); d.orders.find(o => o.id === id).photos.push(p); demo.set(d);
  },
  async photos(id){
    if (FB()){ const s = await fbDb.collection('orders').doc(id).collection('photos').get(); return s.docs.map(x => x.data()).sort((a,b) => a.created - b.created); }
    return demo.get().orders.find(o => o.id === id).photos;
  },
  async setStatus(id, st){
    if (FB()) return fbDb.collection('orders').doc(id).update({status: st});
    const d = demo.get(); d.orders.find(o => o.id === id).status = st; demo.set(d);
  }
};

let _fbp = null, _askedPhone = false;
function initFirebase(){ return _fbp || (_fbp = _initFirebase().catch(e => { _fbp = null; throw e; })); }
async function _initFirebase(){
  if (!FB() || fbAuth) return;
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const v = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  await load(v + 'app-compat.js'); await load(v + 'auth-compat.js'); await load(v + 'firestore-compat.js');
  firebase.initializeApp(YENORA.firebaseConfig); fbAuth = firebase.auth(); fbDb = firebase.firestore();
  fbAuth.onAuthStateChanged(async u => {
    if (!u){ me = null; showUser(); return; }
    const e = (u.email || '').toLowerCase();
    me = {uid:u.uid, email:e, name:u.displayName || e.split('@')[0], verified:u.emailVerified, photo:u.photoURL || '', phone:'', admin:false, owner:false};
    showUser();
    try { const p = await DB.loadProfile(); me.photo = p.photo || me.photo; me.phone = p.phone || ''; if (p.name) me.name = p.name; } catch(x) {}
    await loadRole(); showUser();
    try { await fbDb.collection('users').doc(u.uid).set({email: e, name: me.name, joined: u.metadata && u.metadata.creationTime ? new Date(u.metadata.creationTime).getTime() : Date.now(), lastLogin: Date.now()}, {merge: true}); } catch(x) {}
    askPhoneOnce();
  });
}
/* Roles: owner = emails in YENORA.adminEmails (also in firestore.rules). Admins = owner + people added in Admin > Admins. */
async function loadRole(){
  if (!me) return;
  me.owner = YENORA.adminEmails.includes(me.email) && !!me.verified; let a = me.owner;
  if (!a && me.verified){ try { a = FB() ? (await fbDb.collection('admins').doc(me.email).get()).exists : (demo.get().admins || []).some(x => x.id === me.email); } catch(e) {} }
  me.admin = a;
}
function showUser(){
  const lb = $('#loginBtn'), pb = $('#profileBtn'), bb = $('#bellBtn'); if (!lb) return;
  lb.style.display = me ? 'none' : ''; pb.style.display = me ? '' : 'none'; if (bb) bb.style.display = me ? '' : 'none';
  if (me){ pb.style.backgroundImage = me.photo ? `url(${me.photo})` : 'none'; pb.textContent = me.photo ? '' : (me.name || '?')[0].toUpperCase(); }
  if (window.refreshFabs) refreshFabs(); if (window.refreshNotif) refreshNotif();
}
async function logout(){ if (fbAuth) await fbAuth.signOut(); localStorage.removeItem('yenora-session'); me = null; sessionStorage.removeItem('yenora-askphone'); showUser(); closeModal('acctModal'); toast('Logged out'); }
function askPhoneOnce(){
  if (me && !me.phone && !sessionStorage.getItem('yenora-askphone')){ sessionStorage.setItem('yenora-askphone', '1'); toast('Please add your WhatsApp number', 'info'); openAccount('profile'); }
}
function needAccount(){
  if (!me){ toast('Please log in first', 'info'); openAuth('login'); return false; }
  if (FB() && !me.verified){ toast('Please verify your email first', 'info'); openAccount('profile'); return false; }
  return true;
}
function needLogin(){
  if (!me){ toast('Please log in first', 'info'); openAuth('login'); return false; }
  if (FB() && !me.verified){ toast('Please verify your email first', 'info'); openAccount('profile'); return false; }
  if (!me.phone){ toast('Please add your WhatsApp number first', 'info'); openAccount('profile'); return false; }
  return true;
}

/* ---------- Password rules ---------- */
const PW_MIN = 6, PW_MAX = 10;
const pwChecks = p => [[`${PW_MIN}–${PW_MAX} characters`, p.length >= PW_MIN && p.length <= PW_MAX], ['Capital letter (A–Z)', /[A-Z]/.test(p)], ['Small letter (a–z)', /[a-z]/.test(p)], ['Number (0–9)', /\d/.test(p)], ['Special character (! @ # $ …)', /[^A-Za-z0-9]/.test(p)]];
const pwOk = p => pwChecks(p).every(c => c[1]);
function showPwList(){ const l = $('#pwList'); if (l) l.innerHTML = authMode === 'signup' ? pwChecks($('#aPass').value).map(c => `<li class="${c[1] ? 'ok' : ''}">${c[0]}</li>`).join('') : ''; }
function authErr(e){
  const c = (e.code || '').replace('auth/', '');
  return ({'email-already-in-use':'This email already has an account. Please log in.', 'invalid-credential':'Wrong email or password.', 'wrong-password':'Wrong email or password.', 'user-not-found':'Wrong email or password.', 'too-many-requests':'Too many tries. Please wait a few minutes.', 'popup-closed-by-user':'Sign-in was cancelled.', 'cancelled-popup-request':'Sign-in was cancelled.', 'popup-blocked':'Your browser blocked the sign-in window. Allow pop-ups and try again.', 'unauthorized-domain':'This website address is not allowed in Firebase yet (Authentication > Settings > Authorized domains).', 'operation-not-allowed':'This sign-in method is not turned on in Firebase yet.', 'network-request-failed':'Network problem. Check your internet.'})[c] || (c ? c.replace(/-/g, ' ') : (e.message || 'Something went wrong'));
}

/* ---------- Login / sign up modal ---------- */
function setAuthMode(m){
  authMode = m; const s = m === 'signup';
  $('#tabLogin').classList.toggle('on', !s); $('#tabSignup').classList.toggle('on', s);
  $('#nameRow').style.display = $('#phoneRow').style.display = s ? '' : 'none';
  $('#forgot').style.display = !s && FB() ? '' : 'none';
  $('#authSubmit').textContent = s ? 'Create Account' : 'Login'; $('#aPass').autocomplete = s ? 'new-password' : 'current-password';
  $('#authMsg').textContent = ''; showPwList();
}
function openAuth(m){ setAuthMode(m || 'login'); openModal('authModal'); }
function buildAuth(){
  const mk = (id, html) => { const m = document.createElement('div'); m.className = 'modal'; m.id = id; m.onclick = () => closeModal(id); m.innerHTML = html; document.body.appendChild(m); };
  mk('authModal', `<div class="modal-box auth-box" onclick="event.stopPropagation()">
    <button class="modal-close" onclick="closeModal('authModal')" aria-label="Close">&times;</button>
    <div class="auth-tabs"><button id="tabLogin" onclick="setAuthMode('login')">Login</button><button id="tabSignup" onclick="setAuthMode('signup')">Sign Up</button></div>
    <div class="social"><button class="btn ghost" onclick="socialLogin('google')"><i class="fab fa-google"></i> Continue with Google</button><button class="btn ghost" onclick="socialLogin('apple')"><i class="fab fa-apple"></i> Continue with Apple</button></div>
    <div class="or"><span>or use email</span></div>
    <div id="nameRow"><label>Full name</label><input id="aName" autocomplete="name"></div>
    <label>Email</label><input id="aEmail" type="email" autocomplete="email">
    <div id="phoneRow"><label>WhatsApp number</label><input id="aPhone" type="tel" autocomplete="tel" placeholder="0771234567"></div>
    <label>Password</label><input id="aPass" type="password" autocomplete="current-password" oninput="showPwList()"><ul class="pwlist" id="pwList"></ul>
    <p class="auth-msg" id="authMsg"></p>
    <button class="btn" id="authSubmit" style="width:100%;margin-top:10px" onclick="submitAuth()">Login</button>
    <p class="auth-note"><a href="#" id="forgot" onclick="forgotPw();return false" style="color:var(--gold)">Forgot password?</a></p>
    <p class="auth-note">${FB() ? 'Each email can create one account. We send a link to confirm your email.' : 'Demo mode: accounts are saved on this device only. Connect Firebase for real client accounts.'}</p></div>`);
  mk('acctModal', `<div class="modal-box acct-box" onclick="event.stopPropagation()"><button class="modal-close" style="color:var(--text)" onclick="closeModal('acctModal')" aria-label="Close">&times;</button><div class="auth-tabs" id="acctTabs"></div><div id="acctBody"></div></div>`);
  mk('pv', `<button class="modal-close" onclick="closeModal('pv')" aria-label="Close">&times;</button><div style="text-align:center" onclick="event.stopPropagation()"><img id="pvImg" alt="" style="max-width:94vw;max-height:80vh;border-radius:10px"><br><a id="pvDl" class="btn sm" download="yenora-photo.jpg" style="margin-top:14px">Download</a></div>`);
  initFirebase().catch(e => console.error(e));
  if (!FB()){ const s = JSON.parse(store.get('yenora-session') || 'null'); if (s){ me = {uid:s.email, email:s.email, name:s.name, verified:true, admin:false, owner:false, photo:'', phone:''}; DB.loadProfile().then(async p => { me.photo = p.photo || ''; me.phone = p.phone || ''; await loadRole(); showUser(); }).catch(() => showUser()); } }
  showUser(); setAuthMode('login');
}
async function forgotPw(){
  const e = $('#aEmail').value.trim(), m = $('#authMsg'); m.className = 'auth-msg';
  if (!e) return m.textContent = 'Type your email above first.';
  try { await initFirebase(); await fbAuth.sendPasswordResetEmail(e); m.className = 'auth-msg ok'; m.textContent = 'Password reset email sent.'; toast('Password reset email sent'); } catch(x) { m.textContent = 'Could not send the reset email.'; }
}
async function socialLogin(kind){
  const m = $('#authMsg'); m.className = 'auth-msg';
  if (!FB()) return toast('Google / Apple login works after Firebase is connected', 'info');
  try {
    await initFirebase(); const p = kind === 'google' ? new firebase.auth.GoogleAuthProvider() : new firebase.auth.OAuthProvider('apple.com'); p.addScope('email'); p.addScope('profile');
    await fbAuth.signInWithPopup(p); closeModal('authModal'); toast('Logged in');
  } catch(e) { m.textContent = authErr(e); }
}
async function submitAuth(){
  const s = authMode === 'signup', name = $('#aName').value.trim(), phone = $('#aPhone').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, msg = $('#authMsg');
  msg.className = 'auth-msg';
  if (!/^[^\s@+]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return msg.textContent = /\+/.test(email) ? 'Please use your main email address (without a + alias).' : 'Enter a valid email address.';
  if (s){
    if (!name) return msg.textContent = 'Enter your name.';
    if (!/^\+?\d[\d\s-]{7,16}$/.test(phone)) return msg.textContent = 'Enter a valid WhatsApp number.';
    if (!pwOk(pass)) return msg.textContent = `Password needs ${PW_MIN}–${PW_MAX} characters with a capital letter, a small letter, a number and a special character.`;
  } else if (!pass) return msg.textContent = 'Enter your password.';
  try {
    let note = s ? 'Account created!' : 'Welcome back!';
    if (FB()){
      await initFirebase();
      if (s){
        const c = await fbAuth.createUserWithEmailAndPassword(email, pass); await c.user.updateProfile({displayName: name});
        await fbDb.collection('users').doc(c.user.uid).set({name, phone, email, joined: Date.now()}); await c.user.sendEmailVerification(); note = 'Account created! Check your email and click the link to verify it.';
      } else { const c = await fbAuth.signInWithEmailAndPassword(email, pass); if (!c.user.emailVerified) note = 'Logged in. Please verify your email (check your inbox).'; }
    } else {
      const d = demo.get(), h = await sha(pass), u = d.users[email];
      if (s){ if (u) return msg.textContent = 'This email already has an account.'; d.users[email] = {name, h, phone, photo:'', created: Date.now()}; demo.set(d); }
      else if (!u || u.h !== h) return msg.textContent = 'Wrong email or password.';
      const x = d.users[email]; me = {uid:email, email, name:x.name, verified:true, photo:x.photo || '', phone:x.phone || '', admin:false, owner:false};
      store.set('yenora-session', JSON.stringify({name:x.name, email})); await loadRole(); showUser();
    }
    msg.className = 'auth-msg ok'; msg.textContent = note; toast(note);
    if (s) sendEmail(email, 'Welcome to Yenora Creative Studio', `Hi ${name},\n\nWelcome to Yenora Creative Studio! Your account is ready.\n\nWith your account you can get instant estimates, book sessions, see your photos and orders, and like, comment and share our portfolio.\n\nPlease also verify your email using the separate link we sent you.\n\nSee you soon,\nYenora Creative Studio\n${location.href.split('#')[0].replace(/[^/]*$/, '')}`, name, false).catch(() => {}); setTimeout(() => closeModal('authModal'), s && FB() ? 2500 : 700);
  } catch (e) { msg.textContent = authErr(e); }
}

/* ---------- Account modal: profile / my orders / documents / admin ---------- */
function openAccount(tab, sub){
  if (!me) return openAuth('login');
  const tabs = [['profile','My Profile'], ['orders','My Orders']]; if (me.admin) tabs.push(['admin','Admin']); else tabs.push(['docs','My Documents']);
  $('#acctTabs').innerHTML = tabs.map(t => `<button data-t="${t[0]}" onclick="openAccount('${t[0]}')" class="${t[0] === (tab || 'profile') ? 'on' : ''}">${t[1]}</button>`).join('');
  ({profile: renderProfile, orders: renderOrders, admin: () => renderAdmin(sub), docs: renderMyDocs})[tab || 'profile']();
  openModal('acctModal');
}
const avStyle = p => p ? `background-image:url(${p})` : '';
async function renderProfile(){
  const b = $('#acctBody'); b.innerHTML = '<p class="lead">Loading…</p>'; me._team = null;
  try { const pr = (await Store.mine('teamPrivate', me.email, 'email'))[0]; if (pr) me._team = (await Store.list('team')).find(x => x.id === pr.id) || null; } catch(e) {}
  b.innerHTML = (FB() && !me.verified ? '<div class="vbanner">Please verify your email to use orders, estimates and bookings. <button class="btn sm" onclick="resendVerify()">Resend link</button> <button class="btn ghost sm" onclick="reverify()">I verified</button></div>' : '')
    + `<div class="prof-top"><div class="avatar-lg" id="avBig" style="${avStyle(me.photo)}">${me.photo ? '' : esc((me.name || '?')[0].toUpperCase())}</div>
    <div><label class="btn ghost sm" for="avFile">Change photo</label><input type="file" id="avFile" accept="image/*" hidden onchange="pickAvatar(this)"><p class="auth-note" style="margin:6px 0 0">You can crop and zoom it.</p></div></div>
    <label>Name</label><input id="pName" value="${esc(me.name || '')}">
    <label>WhatsApp number ${me.phone ? '' : '<b style="color:#ef6b6b">(required)</b>'}</label><input id="pPhone" type="tel" value="${esc(me.phone || '')}" placeholder="0771234567">
    <label>Email</label><input value="${esc(me.email)}" disabled>
    ${me._team ? `<label>About me (shown on the Team popup)</label><textarea id="pBio" rows="3">${esc(me._team.bio || '')}</textarea><p class="auth-note">You are on the Yenora team – your photo here also appears on the home page.</p>` : ''}
    <p class="auth-msg" id="pMsg"></p>
    <div style="display:flex;gap:10px;margin-top:8px"><button class="btn" onclick="saveProfile()">Save</button><button class="btn ghost" onclick="logout()">Logout</button></div>`;
}
async function pickAvatar(inp){
  const f = inp.files[0]; inp.value = ''; if (!f) return;
  const url = await cropImage(f, 400); if (!url) return;
  me.photo = url; const b = $('#avBig'); b.style.backgroundImage = `url(${url})`; b.textContent = ''; showUser(); toast('Photo ready – press Save', 'info');
}
async function saveProfile(){
  const m = $('#pMsg'); m.className = 'auth-msg';
  const name = $('#pName').value.trim(), phone = $('#pPhone').value.trim();
  if (!name) return m.textContent = 'Name cannot be empty.';
  if (!/^\+?\d[\d\s-]{7,16}$/.test(phone)) return m.textContent = 'Enter a valid WhatsApp number.';
  me.name = name; me.phone = phone;
  try {
    await DB.saveProfile({name, phone, photo: me.photo || ''});
    if (me._team){ await Store.patch('team', me._team.id, {photo: me.photo || '', bio: ($('#pBio') || {}).value || ''}); }
    showUser(); m.className = 'auth-msg ok'; m.textContent = 'Profile saved.'; toast('Profile saved');
  } catch(e) { m.textContent = 'Could not save (' + (e.name === 'QuotaExceededError' ? 'storage full' : (e.code || e.message)) + ').'; }
}
async function reverify(){
  try { await refreshVerify(); await loadRole(); showUser(); if (me.verified) toast('Email verified!'); else toast('Not verified yet – click the link in your email', 'info'); openAccount('profile'); } catch(e) { toast('Try again in a moment', 'info'); }
}
async function refreshVerify(){
  if (!FB() || !fbAuth.currentUser) return;
  await fbAuth.currentUser.reload(); me.verified = fbAuth.currentUser.emailVerified; await fbAuth.currentUser.getIdToken(true);
}
function orderCard(o, admin){
  _ord[o.id] = o;
  const link = safeUrl(o.link);
  return `<div class="order" id="ord-${o.id}"><div class="order-h"><b>${esc(o.title)}</b><span class="badge">${esc(o.status)}</span></div>
    <small>${admin ? esc(o.clientEmail) + ' · ' : ''}${fmt(o.created)}</small>
    <div class="order-act">${link ? `<a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Full-res download</a>` : ''}
    <button class="btn ghost sm" onclick="loadPhotos('${o.id}')">View photos</button>
    ${admin ? `<select onchange="setStatus('${o.id}',this.value)">${STATUSES.map(s => `<option${s === o.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
    <label class="btn ghost sm">Add photos<input type="file" multiple accept="image/*" hidden onchange="addPhotos('${o.id}',this)"></label>` : ''}</div>
    <p class="auth-msg" id="om-${o.id}"></p><div class="pgrid" id="pg-${o.id}"></div></div>`;
}
async function renderOrders(){
  const b = $('#acctBody'); b.innerHTML = '<p class="lead">Loading…</p>';
  try {
    await refreshVerify();
    if (FB() && !me.verified){ b.innerHTML = '<p class="lead" style="margin:0 0 14px">Please verify your email to see your orders. Check your inbox for the link.</p><button class="btn sm" onclick="resendVerify()">Resend email</button> <button class="btn ghost sm" onclick="openAccount(\'orders\')">I verified, refresh</button>'; return; }
    const l = await DB.orders(false);
    b.innerHTML = l.length ? l.map(o => orderCard(o, false)).join('') : '<p class="lead" style="margin:0">No orders yet. Your photos will appear here once your studio uploads them.</p>';
  } catch(e) { b.innerHTML = '<p class="auth-msg">Could not load orders (' + esc(e.code || e.message) + ').</p>'; }
}
async function resendVerify(){ try { await fbAuth.currentUser.sendEmailVerification(); alert('Verification email sent.'); } catch(e) { alert('Try again in a few minutes.'); } }
async function loadPhotos(id){
  const g = $('#pg-' + id); g.innerHTML = '<small>Loading…</small>';
  try {
    const l = await DB.photos(id);
    g.innerHTML = l.length ? l.map((p, i) => { _ph[id + '_' + i] = p.src; return `<img src="${p.thumb}" alt="" onclick="viewPhoto('${id}_${i}')">`; }).join('') : '<small>No photos yet.</small>';
  } catch(e) { g.innerHTML = '<small>Could not load photos.</small>'; }
}
function viewPhoto(k){ $('#pvImg').src = _ph[k]; $('#pvDl').href = _ph[k]; openModal('pv'); }
async function uploadPhotos(id, files, msg){
  let n = 0;
  for (const f of files){
    msg.className = 'auth-msg ok'; msg.textContent = `Uploading ${++n}/${files.length}…`;
    try {
      const thumb = await resize(f, 400, .7); let src = await resize(f, FB() ? 1600 : 1000, .82);
      if (src.length > 900000) src = await resize(f, 1200, .7);
      await DB.addPhoto(id, {thumb, src});
    } catch(e) { msg.className = 'auth-msg'; msg.textContent = 'Upload stopped: ' + (e.name === 'QuotaExceededError' ? 'demo storage full' : (e.code || e.message)); return false; }
  }
  msg.textContent = 'Uploaded ' + files.length + ' photo(s).'; return true;
}
async function addPhotos(id, inp){ const files = [...inp.files]; if (files.length && await uploadPhotos(id, files, $('#om-' + id))){ loadPhotos(id); const o = _ord[id]; if (o) notify(o.clientEmail, 'New photos added', o.title, 'order'); toast('Photos uploaded'); } }
async function setStatus(id, s){ try { await DB.setStatus(id, s); const b = $(`#ord-${id} .badge`); if (b) b.textContent = s; const o = _ord[id]; if (o){ o.status = s; notify(o.clientEmail, 'Order status: ' + s, o.title, 'order'); } toast('Status updated'); } catch(e) { alert('Could not update status.'); } }
async function renderAdminOrders(){
  const b = $('#acctBody'); b.innerHTML = '<p class="lead">Loading…</p>';
  try {
    await refreshVerify();
    const l = await DB.orders(true);
    b.innerHTML = adminNav('orders') + `<h4 style="margin-bottom:8px">New order for a client</h4>
    <label>Client email (the email they sign up with)</label><input id="oEmail" type="email">
    <label>Order title</label><input id="oTitle" placeholder="e.g. Silva Wedding – Gold Package">
    <label>Status</label><select id="oStatus">${STATUSES.map(s => `<option>${s}</option>`).join('')}</select>
    <label>Full-resolution link (Google Drive etc., optional)</label><input id="oLink" placeholder="https://…">
    <label>Photos</label><input id="oFiles" type="file" multiple accept="image/*">
    <p class="auth-msg" id="oMsg"></p><button class="btn" onclick="createOrder()">Create order</button>
    <h4 style="margin:26px 0 10px">All orders</h4>${l.length ? l.map(o => orderCard(o, true)).join('') : '<p class="lead" style="margin:0">No orders yet.</p>'}`;
  } catch(e) { b.innerHTML = '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + '). Check Firestore rules and that your email is verified.</p>'; }
}
async function createOrder(){
  const m = $('#oMsg'); m.className = 'auth-msg';
  const o = {clientEmail: $('#oEmail').value.trim().toLowerCase(), title: $('#oTitle').value.trim(), status: $('#oStatus').value, link: $('#oLink').value.trim()};
  if (!/^\S+@\S+\.\S+$/.test(o.clientEmail) || !o.title) return m.textContent = 'Enter the client email and a title.';
  if (o.link && !safeUrl(o.link)) return m.textContent = 'Link must start with https://';
  try {
    const id = await DB.createOrder(o), files = [...$('#oFiles').files];
    if (files.length) await uploadPhotos(id, files, m);
    notify(o.clientEmail, 'New order created', o.title, 'order'); toast('Order created');
    renderAdmin();
  } catch(e) { m.textContent = 'Could not create order (' + (e.code || e.message) + ').'; }
}

/* ---------- AI assistant ---------- */
/* ---------- Firebase AI Logic (Gemini) ---------- */
let _aiChat = null;
function aiSystem(){
  return `You are the friendly assistant of Yenora Creative Studio, a photography and videography studio in Sri Lanka. Answer in the language the customer writes (Sinhala, English or Singlish). Keep replies short, warm and clear (max 4 sentences).\nServices and prices:\n` + SERVICES.map(s => `- ${s.name}: ${s.desc} Packages: ` + s.pk.map(k => `${k[0]} ${k[2]} (${k[1]})`).join('; ')).join('\n')
    + `\nFor events: more than 10 people Rs. 800 per person, more than 15 Rs. 500, more than 20 Rs. 400, more than 50 people: talk on WhatsApp.\nPrices can change with location, distance and enlargement; the final price is confirmed on WhatsApp.\nHow to book: Services page, choose a package, press Estimate, then Confirm. Contact: WhatsApp +${YENORA.whatsapp}, email ${YENORA.email}.\nRules: never invent prices, discounts or dates; never confirm a booking yourself; if you are unsure or the customer is upset, ask them to message us on WhatsApp.`;
}
async function aiChat(text){
  if (!_aiChat){
    const v = 'https://www.gstatic.com/firebasejs/12.5.0/';
    const [{initializeApp}, {getAI, getGenerativeModel, GoogleAIBackend}] = await Promise.all([import(v + 'firebase-app.js'), import(v + 'firebase-ai.js')]);
    const app = initializeApp(YENORA.firebaseConfig, 'yenora-ai');
    if (YENORA.appCheckSiteKey){ const {initializeAppCheck, ReCaptchaV3Provider} = await import(v + 'firebase-app-check.js'); initializeAppCheck(app, {provider: new ReCaptchaV3Provider(YENORA.appCheckSiteKey), isTokenAutoRefreshEnabled: true}); }
    const model = getGenerativeModel(getAI(app, {backend: new GoogleAIBackend()}), {model: YENORA.aiModel, systemInstruction: aiSystem()});
    _aiChat = model.startChat();
  }
  return (await _aiChat.sendMessage(text)).response.text();
}
function buildAssistant(){
  const fab = document.createElement('button'); fab.className = 'ai-fab'; fab.title = 'Chat with Yenora Assistant'; fab.setAttribute('aria-label','Open assistant');
  fab.innerHTML = '<img src="img/logo-y.png" alt="Y">';
  const p = document.createElement('div'); p.className = 'ai-panel';
  p.innerHTML = `<div class="ai-head"><img src="img/logo-y.png" alt=""><div>Yenora Assistant<small>Ask about services, prices & booking</small></div><button aria-label="Close">&times;</button></div>
    <div class="ai-msgs"></div><div class="chips"></div>
    <form class="ai-form"><input placeholder="Type your question..." aria-label="Message"><button class="btn sm">Send</button></form>`;
  document.body.append(fab, p);
  const box = $('.ai-msgs', p), chips = $('.chips', p), form = $('form', p), input = $('input', p);
  const say = (t, c) => { const d = document.createElement('div'); d.className = 'msg ' + c; d.innerHTML = esc(t).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--gold)">$1</a>'); box.appendChild(d); box.scrollTop = box.scrollHeight; return d; };
  const quick = ['Packages & prices', 'Book a session', 'Contact', 'Wedding'];
  quick.forEach(q => { const b = document.createElement('button'); b.textContent = q; b.onclick = () => ask(q); chips.appendChild(b); });
  const wa = t => `https://wa.me/${YENORA.whatsapp}?text=${encodeURIComponent(t)}`;
  function reply(q){
    q = q.toLowerCase();
    const s = SERVICES.find(x => q.includes(x.name.split(' ')[0].toLowerCase()));
    if (s) return s.name + ': ' + s.desc + '\n' + s.pk.map(k => `• ${k[0]} – ${k[2]} (${k[1]})`).join('\n');
    if (/price|package|cost|rate|how much|packages/.test(q)) return 'Our services & starting prices:\n' + SERVICES.map(x => `• ${x.name} – from ${x.pk[0][2]}`).join('\n') + '\nAsk about any service for full details.';
    if (/book|reserve|session|appointment/.test(q)) return `You can book here: ${YENORA.bookingForm}\nOr message us on WhatsApp: ${wa('Hello Yenora Studio! I would like to book a session.')}`;
    if (/contact|phone|email|call|whatsapp|reach/.test(q)) return `Email: ${YENORA.email}\nPhone / WhatsApp: +${YENORA.whatsapp}`;
    if (/hello|hi|hey|ayubowan/.test(q)) return 'Hello! How can I help you today?';
    return `I'm not sure about that one. Our team can help directly on WhatsApp: ${wa('Hello Yenora Studio! I have a question: ' + q)}`;
  }
  async function ask(t){
    say(t, 'me');
    if (YENORA.aiEndpoint){
      try { const r = await fetch(YENORA.aiEndpoint, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({message:t})}); const j = await r.json(); return say(j.reply, 'bot'); } catch(e) {}
    }
    if (YENORA.aiLogic && FB()){
      const w = say('…', 'bot'); w.classList.add('typing');
      try { const a = await aiChat(t); w.classList.remove('typing'); w.innerHTML = esc(a).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--gold)">$1</a>'); box.scrollTop = box.scrollHeight; return; } catch(e) { console.warn('AI Logic:', e); w.remove(); }
    }
    setTimeout(() => say(reply(t), 'bot'), 350);
  }
  say('Hi! I\'m the Yenora assistant. Ask me about our services, prices or how to book.', 'bot');
  fab.onclick = () => { p.classList.toggle('open'); document.body.classList.toggle('chat-open', p.classList.contains('open')); if (p.classList.contains('open')){ closeFloat('ai'); input.focus(); } };
  $('.ai-head button', p).onclick = () => { p.classList.remove('open'); document.body.classList.remove('chat-open'); };
  form.onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t){ input.value = ''; ask(t); } };
}
