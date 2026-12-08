/* ===== Yenora shared script ===== */
const YENORA = {
  whatsapp: '94782824868',
  email: 'yenoraflix@gmail.com',
  bookingForm: 'https://forms.gle/c2vTiMy3Dx5eQF8N7',
  // Paste your Firebase web-app config here to enable REAL email accounts. Leave null for demo mode.
  firebaseConfig: null, // { apiKey:'', authDomain:'', projectId:'', appId:'' }
  // Optional: URL of YOUR server that talks to an AI API (never put API keys in this file).
  aiEndpoint: null
};
const SERVICES = [
  {name:'Wedding Photography',desc:'Capturing your special day with elegant and timeless memories.',pk:[['Silver Package','Pre-shoot + Half Day Coverage + 50 Edited Photos','Rs. 45,000'],['Gold Package','Full Day Coverage + Album + Cinematic Video','Rs. 85,000'],['Platinum Package','Pre-shoot + Full Day + Drone + Luxury Album','Rs. 120,000']]},
  {name:'Portrait Sessions',desc:'Personalized outdoor and indoor creative portrait shoots.',pk:[['Basic Portrait','1 Hour Session + 10 Retouched Photos','Rs. 10,000'],['Pro Studio Session','2 Hours + 25 Retouched Photos + Prints','Rs. 18,000']]},
  {name:'Event Coverage',desc:'Professional coverage for birthdays, corporate, and social events.',pk:[['Standard Event','Up to 3 Hours Coverage + Digital Copies','Rs. 15,000'],['Full Event','Up to 6 Hours Coverage + Highlight Video','Rs. 30,000']]},
  {name:'Commercial Shoots',desc:'High-end commercial photography to elevate your brand presence.',pk:[['Product Basic','Up to 10 Products + White Background','Rs. 12,000'],['Brand Campaign','Full Advertising Shoot + Model Coordination','Rs. 40,000']]},
  {name:'Cinematic Videography',desc:'Story-driven video production that brings your moments to life.',pk:[['Teaser Video','1 Minute Social Media Teaser','Rs. 20,000'],['Full Cinematic Film','5-10 Minutes Full Cinematic Edit','Rs. 55,000']]},
  {name:'Studio Sessions',desc:'Professional controlled lighting indoor shoots for stunning results.',pk:[['Mini Studio Pack','30 Min Session + 5 High-Res Photos','Rs. 7,500'],['Complete Studio Pack','1.5 Hours + Full Makeup Support + 20 Photos','Rs. 22,000']]}
];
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
function toggleSideMenu(){ $('#sideMenu').classList.toggle('active'); $('#menuOverlay').classList.toggle('active'); }

/* ---------- Scroll reveal ---------- */
document.addEventListener('DOMContentLoaded', () => {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('show'); io.unobserve(e.target); } }), {threshold:.1});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  const here = location.pathname.split('/').pop() || 'A.html';
  document.querySelectorAll('nav a').forEach(a => { if (a.getAttribute('href') === here) a.classList.add('active'); });
  buildAuth(); buildAssistant();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.modal').forEach(m => m.style.display = 'none'); });
});

/* ---------- Generic modal helpers ---------- */
function openModal(id){ $('#'+id).style.display = 'flex'; }
function closeModal(id){ $('#'+id).style.display = 'none'; }

/* ---------- Login / Sign up ---------- */
let fbAuth = null, authMode = 'login';
async function initFirebase(){
  if (!YENORA.firebaseConfig || fbAuth) return;
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  await load('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
  await load('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');
  firebase.initializeApp(YENORA.firebaseConfig);
  fbAuth = firebase.auth();
  fbAuth.onAuthStateChanged(u => showUser(u ? {name: u.displayName || u.email, email: u.email} : null));
}
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2,'0')).join('');
function showUser(u){
  const chip = $('#userChip'), login = $('#loginBtn'), signup = $('#signupBtn'), out = $('#logoutBtn');
  if (!chip) return;
  chip.style.display = u ? 'inline' : 'none'; chip.textContent = u ? 'Hi, ' + u.name.split('@')[0] : '';
  login.style.display = signup.style.display = u ? 'none' : '';
  out.style.display = u ? '' : 'none';
}
function setAuthMode(m){
  authMode = m;
  $('#tabLogin').classList.toggle('on', m === 'login'); $('#tabSignup').classList.toggle('on', m === 'signup');
  $('#nameRow').style.display = m === 'signup' ? '' : 'none';
  $('#authSubmit').textContent = m === 'login' ? 'Login' : 'Create Account';
  $('#authMsg').textContent = '';
}
function openAuth(m){ setAuthMode(m); openModal('authModal'); }
function buildAuth(){
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'authModal';
  m.onclick = () => closeModal('authModal');
  m.innerHTML = `<div class="modal-box auth-box" onclick="event.stopPropagation()">
    <button class="modal-close" onclick="closeModal('authModal')" aria-label="Close">&times;</button>
    <div class="auth-tabs"><button id="tabLogin" onclick="setAuthMode('login')">Login</button><button id="tabSignup" onclick="setAuthMode('signup')">Sign Up</button></div>
    <div id="nameRow"><label>Full name</label><input id="aName" autocomplete="name"></div>
    <label>Email</label><input id="aEmail" type="email" autocomplete="email">
    <label>Password (min 6 characters)</label><input id="aPass" type="password" autocomplete="current-password">
    <p class="auth-msg" id="authMsg"></p>
    <button class="btn" id="authSubmit" style="width:100%;margin-top:10px" onclick="submitAuth()">Login</button>
    <p class="auth-note">${YENORA.firebaseConfig ? 'Secure email accounts.' : 'Demo mode: accounts are saved on this device only. Connect Firebase for real client accounts.'}</p></div>`;
  document.body.appendChild(m);
  initFirebase().catch(() => {});
  const saved = JSON.parse(store.get('yenora-session') || 'null'); if (!YENORA.firebaseConfig) showUser(saved);
}
async function submitAuth(){
  const name = $('#aName').value.trim(), email = $('#aEmail').value.trim().toLowerCase(), pass = $('#aPass').value, msg = $('#authMsg');
  msg.className = 'auth-msg';
  if (!/^\S+@\S+\.\S+$/.test(email)) return msg.textContent = 'Enter a valid email address.';
  if (pass.length < 6) return msg.textContent = 'Password must be at least 6 characters.';
  if (authMode === 'signup' && !name) return msg.textContent = 'Enter your name.';
  try {
    if (YENORA.firebaseConfig){
      await initFirebase();
      if (authMode === 'signup'){ const c = await fbAuth.createUserWithEmailAndPassword(email, pass); await c.user.updateProfile({displayName: name}); }
      else await fbAuth.signInWithEmailAndPassword(email, pass);
    } else {
      const users = JSON.parse(store.get('yenora-users') || '{}'), h = await sha(pass);
      if (authMode === 'signup'){ if (users[email]) return msg.textContent = 'This email already has an account.'; users[email] = {name, h}; store.set('yenora-users', JSON.stringify(users)); }
      else if (!users[email] || users[email].h !== h) return msg.textContent = 'Wrong email or password.';
      const u = {name: users[email].name, email}; store.set('yenora-session', JSON.stringify(u)); showUser(u);
    }
    msg.className = 'auth-msg ok'; msg.textContent = authMode === 'signup' ? 'Account created!' : 'Welcome back!';
    setTimeout(() => closeModal('authModal'), 800);
  } catch (e) { msg.textContent = (e.code || e.message || 'Something went wrong').replace('auth/', '').replace(/-/g, ' '); }
}
async function logout(){ if (fbAuth) await fbAuth.signOut(); localStorage.removeItem('yenora-session'); showUser(null); }

/* ---------- AI assistant ---------- */
function buildAssistant(){
  const fab = document.createElement('button'); fab.className = 'ai-fab'; fab.title = 'Chat with Yenora Assistant'; fab.setAttribute('aria-label','Open assistant');
  fab.innerHTML = '<img src="img/logo-y.png" alt="Y">';
  const p = document.createElement('div'); p.className = 'ai-panel';
  p.innerHTML = `<div class="ai-head"><img src="img/logo-y.png" alt=""><div>Yenora Assistant<small>Ask about services, prices & booking</small></div><button aria-label="Close">&times;</button></div>
    <div class="ai-msgs"></div><div class="chips"></div>
    <form class="ai-form"><input placeholder="Type your question..." aria-label="Message"><button class="btn sm">Send</button></form>`;
  document.body.append(fab, p);
  const box = $('.ai-msgs', p), chips = $('.chips', p), form = $('form', p), input = $('input', p);
  const say = (t, c) => { const d = document.createElement('div'); d.className = 'msg ' + c; d.innerHTML = esc(t).replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener" style="color:var(--gold)">$1</a>'); box.appendChild(d); box.scrollTop = box.scrollHeight; };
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
    setTimeout(() => say(reply(t), 'bot'), 350);
  }
  say('Hi! I\'m the Yenora assistant. Ask me about our services, prices or how to book.', 'bot');
  fab.onclick = () => { p.classList.toggle('open'); if (p.classList.contains('open')) input.focus(); };
  $('.ai-head button', p).onclick = () => p.classList.remove('open');
  form.onsubmit = e => { e.preventDefault(); const t = input.value.trim(); if (t){ input.value = ''; ask(t); } };
}
