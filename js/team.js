/* ===== Team (public circles + admin), users, join form, applications, admins ===== */
const DEFAULT_TEAM = [
  {id:'d1', name:'Inuja Mendis', role:'Lead Photographer & Founder', bio:'Passionate about visual storytelling, framing cinematic moments, and managing overall creative direction.', photo:'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80'},
  {id:'d2', name:'Chamod Maduranga', role:'Cinematographer & Editor', bio:'Expert in high-end video production, drone operations, and advanced post-processing color grading.', photo:'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80'},
  {id:'d3', name:'Sanduni Perera', role:'Studio Manager & Stylist', bio:'Coordinates client bookings, conceptualizes shoot aesthetics, and manages customer relations smoothly.', photo:'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80'}
];
let _team = [], _priv = {}, TEAM_PHOTO = '', TEAM_EDIT = null;
const avatarHTML = m => m.photo ? `<img src="${esc(m.photo)}" alt="" loading="lazy">` : `<span>${esc((m.name || '?')[0].toUpperCase())}</span>`;
async function loadTeam(){ let l = []; try { l = await Store.list('team'); } catch(e) {} l.sort((a, b) => (a.created || 0) - (b.created || 0)); return l.length ? l : DEFAULT_TEAM; }
async function renderTeam(){
  const g = $('#teamGrid'); if (!g) return; _team = await loadTeam();
  g.innerHTML = _team.map((m, i) => `<button class="team-avatar${m.admin ? ' is-admin' : ''}" data-name="${esc(m.name)}${m.admin ? ' ★' : ''}" onclick="openMember(${i})" aria-label="${esc(m.name)}">${avatarHTML(m)}${m.admin ? '<i class="admin-star fas fa-star"></i>' : ''}</button>`).join('');
}
function ensureModal(id){ if ($('#' + id)) return $('#' + id); const m = document.createElement('div'); m.className = 'modal'; m.id = id; m.onclick = () => closeModal(id); document.body.appendChild(m); return m; }
function openMember(i){
  const m = _team[i], ig = safeUrl(m.instagram);
  ensureModal('teamModal').innerHTML = `<div class="modal-box member-box" onclick="event.stopPropagation()"><button class="modal-close" onclick="closeModal('teamModal')" aria-label="Close">&times;</button>
    <div class="member-photo${m.admin ? ' is-admin' : ''}">${avatarHTML(m)}</div><h3>${esc(m.name)}</h3><div class="team-role">${esc(m.role || '')}</div>${m.admin ? `<div class="adm-badge"><i class="fas fa-star"></i> Admin${m.adminTitle ? ' · ' + esc(m.adminTitle) : ''}</div>` : ''}<p>${esc(m.bio || '')}</p>
    <div class="order-act" style="justify-content:center" id="mContacts">${ig ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(ig)}">Instagram</a>` : ''}</div></div>`;
  openModal('teamModal');
  if (me && me.admin && m.id && !String(m.id).startsWith('d')) Store.list('teamPrivate').then(l => { const p = l.find(x => x.id === m.id); if (!p) return; const wa = waNumber(p.phone), c = $('#mContacts'); if (!c) return;
    c.insertAdjacentHTML('afterbegin', `${wa ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${wa}"><i class="fab fa-whatsapp"></i> WhatsApp</a>` : ''}${p.email ? `<a class="btn ghost sm" href="mailto:${esc(p.email)}"><i class="fas fa-envelope"></i> Email</a>` : ''}`); }).catch(() => {});
}
document.addEventListener('DOMContentLoaded', renderTeam);
const setTeamAdminFlag = async (email, on, title) => { try { const p = (await Store.mine('teamPrivate', email, 'email'))[0]; if (p) await Store.patch('team', p.id, {admin: on, adminTitle: on ? (title || '') : ''}); } catch(e) {} };

/* ---------- Admin: team members ---------- */
async function renderTeamAdmin(){
  const b = $('#acctBody'); b.innerHTML = adminNav('team') + '<p class="lead">Loading…</p>';
  let l = [], pv = []; try { l = (await Store.list('team')).sort((a, c) => (a.created || 0) - (c.created || 0)); pv = await Store.list('teamPrivate'); } catch(e) { b.innerHTML = adminNav('team') + '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; return; }
  _team = l; _priv = {}; pv.forEach(p => _priv[p.id] = p); TEAM_EDIT = null; TEAM_PHOTO = '';
  b.innerHTML = adminNav('team') + `<h4 style="margin-bottom:6px" id="tHead">Add a team member</h4>
    <div class="prof-top"><div class="avatar-lg" id="tAv"></div><div><label class="btn ghost sm" for="tFile">Choose photo</label><input type="file" id="tFile" accept="image/*" hidden onchange="pickTeamPhoto(this)"></div></div>
    <div class="fgrid"><div><label>Name *</label><input id="tName"></div><div><label>Role</label><input id="tRole" placeholder="e.g. Photographer"></div>
    <div><label>WhatsApp (private – admins only)</label><input id="tPhone" type="tel"></div><div><label>Email (private – admins only)</label><input id="tEmail" type="email"></div></div>
    <label>Instagram / profile link (public, optional)</label><input id="tIg" placeholder="https://…"><label>About</label><textarea id="tBio" rows="3"></textarea>
    <p class="auth-msg" id="tMsg"></p><div style="display:flex;gap:10px"><button class="btn" onclick="saveMember()">Save member</button><button class="btn ghost" onclick="renderTeamAdmin()">Clear</button></div>
    <h4 style="margin:24px 0 10px">Team members (${l.length})</h4>${l.length ? l.map(m => { const p = _priv[m.id] || {}; return `<div class="order${m.admin ? ' is-admin' : ''}"><div class="trow"><div class="mini-av">${avatarHTML(m)}</div><div style="flex:1"><b>${esc(m.name)}</b> ${m.admin ? `<span class="adm-badge sm"><i class="fas fa-star"></i> Admin${m.adminTitle ? ' · ' + esc(m.adminTitle) : ''}</span>` : ''}<br><small>${esc(m.role || '')}</small></div></div>
      <small style="display:block;margin:8px 0">${esc(p.email || 'no email')} · ${esc(p.phone || 'no phone')}</small><p style="font-size:13px;color:var(--muted);margin-bottom:8px">${esc(m.bio || '')}</p>
      <div class="order-act"><button class="btn ghost sm" onclick="editMember('${m.id}')">Edit</button>${me.owner ? (m.admin ? `<button class="btn ghost sm" onclick="removeAdminMember('${m.id}')">Remove admin</button>` : `<button class="btn sm" onclick="makeAdminMember('${m.id}')"><i class="fas fa-star"></i> Make admin</button>`) : ''}<button class="btn ghost sm" onclick="delMember('${m.id}')">Delete</button></div></div>`; }).join('') : '<p class="lead" style="margin:0">No members saved yet. The website shows sample members until you add your first one.</p>'}`;
}
async function pickTeamPhoto(inp){ const f = inp.files[0]; inp.value = ''; if (!f) return; const u = await cropImage(f, 400); if (!u) return; TEAM_PHOTO = u; const a = $('#tAv'); a.style.backgroundImage = `url(${TEAM_PHOTO})`; a.textContent = ''; }
function editMember(id){
  const m = _team.find(x => x.id === id); if (!m) return; const p = _priv[id] || {}; TEAM_EDIT = m; TEAM_PHOTO = m.photo || '';
  $('#tHead').textContent = 'Edit ' + m.name; $('#tName').value = m.name || ''; $('#tRole').value = m.role || ''; $('#tPhone').value = p.phone || ''; $('#tEmail').value = p.email || ''; $('#tIg').value = m.instagram || ''; $('#tBio').value = m.bio || '';
  const a = $('#tAv'); a.style.backgroundImage = m.photo ? `url(${m.photo})` : 'none'; a.textContent = m.photo ? '' : (m.name || '?')[0]; $('#tHead').scrollIntoView({behavior: 'smooth'});
}
async function saveMember(){
  const m = $('#tMsg'); m.className = 'auth-msg'; const name = $('#tName').value.trim(); if (!name) return m.textContent = 'Enter a name.';
  const ig = $('#tIg').value.trim(); if (ig && !safeUrl(ig)) return m.textContent = 'Link must start with https://';
  const pub = {name, role: $('#tRole').value.trim(), instagram: ig, bio: $('#tBio').value.trim(), photo: TEAM_PHOTO, admin: TEAM_EDIT ? !!TEAM_EDIT.admin : false, adminTitle: TEAM_EDIT ? (TEAM_EDIT.adminTitle || '') : '', created: TEAM_EDIT ? TEAM_EDIT.created : Date.now()};
  const priv = {email: $('#tEmail').value.trim().toLowerCase(), phone: $('#tPhone').value.trim()};
  try { let id = TEAM_EDIT ? TEAM_EDIT.id : null; if (id) await Store.set('team', id, pub); else id = await Store.add('team', pub); await Store.set('teamPrivate', id, priv); toast('Team member saved'); renderTeamAdmin(); }
  catch(e) { m.textContent = 'Could not save (' + (e.code || e.message) + ').'; }
}
async function delMember(id){ if (!confirm('Remove this team member?')) return; try { await Store.del('team', id); await Store.del('teamPrivate', id).catch(() => {}); toast('Removed'); renderTeamAdmin(); } catch(e) { toast('Could not delete', 'err'); } }
async function makeAdminMember(id){
  if (!me.owner) return; const p = _priv[id]; if (!p || !p.email) return toast('Edit this member and add their email first', 'err');
  const title = prompt('Position / title for this admin (e.g. Senior Photographer)', 'Admin'); if (title === null) return;
  try { await Store.set('admins', p.email, {title: title || 'Admin', created: Date.now(), addedBy: me.email}); await Store.patch('team', id, {admin: true, adminTitle: title || 'Admin'}); notify(p.email, 'You are now an admin', 'Open the star button to manage the site', 'admin'); toast('Admin added'); renderTeamAdmin(); }
  catch(e) { toast('Could not make admin (' + (e.code || e.message) + ')', 'err'); }
}
async function removeAdminMember(id){
  const p = _priv[id]; if (!me.owner || !p || !confirm('Remove admin access?')) return;
  try { await Store.del('admins', p.email); await Store.patch('team', id, {admin: false, adminTitle: ''}); toast('Admin removed'); renderTeamAdmin(); } catch(e) { toast('Could not remove', 'err'); }
}

/* ---------- Admin: all accounts ---------- */
let _users = {};
async function renderUsers(){
  const b = $('#acctBody'); b.innerHTML = adminNav('users') + '<p class="lead">Loading…</p>';
  try {
    const l = (await Store.list('users')).sort((a, c) => (c.joined || 0) - (a.joined || 0)); _users = {}; l.forEach(u => _users[u.id] = u);
    b.innerHTML = adminNav('users') + `<h4 style="margin-bottom:6px">Accounts (${l.length})</h4><p class="auth-note" style="margin:0 0 8px">Everyone who created an account. Only admins can see this.</p>
      <input id="uSearch" placeholder="Search name, email or phone" oninput="filterUsers()" style="margin-bottom:12px">
      <div id="uEdit" class="order" style="display:none"><b>Edit account</b><div class="fgrid"><div><label>Name</label><input id="uName"></div><div><label>WhatsApp</label><input id="uPhone"></div></div><p class="auth-msg" id="uMsg"></p><button class="btn sm" onclick="saveUser()">Save</button> <button class="btn ghost sm" onclick="$('#uEdit').style.display='none'">Cancel</button></div>
      <div id="uList">${l.map(u => `<div class="order urow" data-q="${esc((u.name + ' ' + u.email + ' ' + (u.phone || '')).toLowerCase())}"><div class="trow"><div class="mini-av">${avatarHTML(u)}</div><div style="flex:1"><b>${esc(u.name || '(no name)')}</b><br><small>${esc(u.email || '')} · ${esc(u.phone || 'no number')}${u.joined ? ' · joined ' + new Date(u.joined).toLocaleDateString() : ''}</small></div></div>
      <div class="order-act"><button class="btn ghost sm" onclick="editUser('${esc(u.id)}')">Edit</button><button class="btn sm" onclick="userToTeam('${esc(u.id)}')">Add to team</button>${waNumber(u.phone) ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${waNumber(u.phone)}">WhatsApp</a>` : ''}</div></div>`).join('') || '<p class="lead" style="margin:0">No accounts yet.</p>'}</div>`;
  } catch(e) { b.innerHTML = adminNav('users') + '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; }
}
function filterUsers(){ const q = $('#uSearch').value.toLowerCase(); document.querySelectorAll('.urow').forEach(r => r.style.display = r.dataset.q.includes(q) ? '' : 'none'); }
function editUser(id){ const u = _users[id]; $('#uEdit').style.display = ''; $('#uEdit').dataset.id = id; $('#uName').value = u.name || ''; $('#uPhone').value = u.phone || ''; $('#uEdit').scrollIntoView({behavior: 'smooth'}); }
async function saveUser(){
  const id = $('#uEdit').dataset.id, m = $('#uMsg'); m.className = 'auth-msg';
  try { await Store.patch('users', id, {name: $('#uName').value.trim(), phone: $('#uPhone').value.trim()}); toast('Account updated'); renderUsers(); } catch(e) { m.textContent = 'Could not save (' + (e.code || e.message) + ').'; }
}
async function userToTeam(id){
  const u = _users[id]; if (!u) return; const role = prompt('Role / position for ' + u.name + '?', 'Photographer'); if (role === null) return;
  try { const tid = await Store.add('team', {name: u.name || u.email, role: role || 'Team member', instagram: '', bio: '', photo: u.photo || '', admin: false, adminTitle: ''}); await Store.set('teamPrivate', tid, {email: (u.email || '').toLowerCase(), phone: u.phone || ''});
    notify(u.email, 'You were added to the Yenora team!', role, 'team'); toast(u.name + ' added to the team'); }
  catch(e) { toast('Could not add (' + (e.code || e.message) + ')', 'err'); }
}

/* ---------- Join the team (visitors) ---------- */
function openJoin(){
  ensureModal('joinModal').innerHTML = `<div class="modal-box auth-box" style="max-width:480px" onclick="event.stopPropagation()"><button class="modal-close" onclick="closeModal('joinModal')" aria-label="Close">&times;</button>
    <div id="joinBody"><h3 style="color:var(--gold);margin-bottom:4px">Join Our Team</h3><p class="auth-note" style="margin:0 0 6px">Tell us about yourself. We'll get back to you on WhatsApp.</p>
    <label>Full name *</label><input id="jName" autocomplete="name"><label>WhatsApp number *</label><input id="jPhone" type="tel" autocomplete="tel"><label>Email *</label><input id="jEmail" type="email" autocomplete="email">
    <label>Position you want</label><select id="jRole" onchange="$('#jOther').style.display = this.value === 'Other' ? '' : 'none'"><option>Photographer</option><option>Videographer</option><option>Photo / Video Editor</option><option>Assistant</option><option>Other</option></select><input id="jOther" placeholder="Tell us which position" style="display:none;margin-top:8px">
    <label>About you</label><textarea id="jAbout" rows="3" placeholder="Experience, equipment, anything we should know"></textarea>
    <label>Upload your CV (PDF, Word or photo, max 600 KB)</label><input id="jCv" type="file" accept=".pdf,.doc,.docx,image/*">
    <label>…or paste a link to your CV / portfolio (Google Drive etc.)</label><input id="jLink" placeholder="https://…">
    <p class="auth-msg" id="jMsg"></p><button class="btn" id="jBtn" style="width:100%;margin-top:8px" onclick="submitJoin()">Submit application</button></div></div>`;
  openModal('joinModal');
}
const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function submitJoin(){
  const m = $('#jMsg'), other = $('#jRole').value === 'Other'; m.className = 'auth-msg';
  const a = {name: $('#jName').value.trim(), phone: $('#jPhone').value.trim(), email: $('#jEmail').value.trim(), role: other ? 'Other: ' + $('#jOther').value.trim() : $('#jRole').value, about: $('#jAbout').value.trim().slice(0, 1500), link: $('#jLink').value.trim(), cvName: '', cv: '', created: Date.now()};
  if (!a.name || !a.phone || !/^\S+@\S+\.\S+$/.test(a.email)) return m.textContent = 'Please enter your name, WhatsApp number and a valid email.';
  if (other && !$('#jOther').value.trim()) return m.textContent = 'Please tell us which position you want.';
  if (a.link && !safeUrl(a.link)) return m.textContent = 'The link must start with https://';
  const f = $('#jCv').files[0];
  if (f){
    if (f.type.startsWith('image/')){ a.cv = await resize(f, 1400, .7); a.cvName = f.name.replace(/\.\w+$/, '') + '.jpg'; }
    else if (f.size > 600 * 1024) return m.textContent = 'CV is too big (max 600 KB). Use a smaller file or paste a link instead.';
    else { a.cv = await readFile(f); a.cvName = f.name; }
    if (a.cv.length > 850000) return m.textContent = 'CV is too big. Use a smaller file or paste a link instead.';
  }
  m.className = 'auth-msg ok'; m.textContent = 'Sending…'; let saved = true;
  try { await Store.add('applications', a); } catch(e) { saved = false; }
  const text = `New team application (Yenora website)\n\nName: ${a.name}\nPosition: ${a.role}\nWhatsApp: ${a.phone}\nEmail: ${a.email}\nAbout: ${a.about || '-'}\nCV: ${a.link || (a.cv ? 'uploaded on the website – see Admin > Applications' : 'not provided')}`;
  const url = 'https://wa.me/' + YENORA.whatsapp + '?text=' + encodeURIComponent(text);
  try { await Store.add('notifications', {toEmail: 'admins', title: 'New team application', body: a.name + ' – ' + a.role, kind: 'application'}); } catch(e) {}
  closeModal('joinModal');
  dialog(saved ? 'Application submitted!' : 'Almost done!', saved ? 'Thank you, ' + a.name.split(' ')[0] + '! We received your application. Tap WhatsApp to message us your details so we see it straight away.' : 'We could not save it online, but you can still send your details to us on WhatsApp.', [{label: 'OK'}, {label: 'WhatsApp', icon: 'fab fa-whatsapp', primary: true, href: url}]);
}

/* ---------- Email (EmailJS) ---------- */
async function sendEmail(to, subject, message, name, fallback = true){
  const c = YENORA.emailjs;
  if (!c){ if (fallback) window.open('mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message)); return false; }
  try { const r = await fetch('https://api.emailjs.com/api/v1.0/email/send', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({service_id: c.serviceId, template_id: c.templateId, user_id: c.publicKey, template_params: {to_email: to, to_name: name || '', subject, message}})}); return r.ok; } catch(e) { return false; }
}

/* ---------- Admin: applications (approve -> team + email) ---------- */
async function renderApps(){
  const b = $('#acctBody'); b.innerHTML = adminNav('apps') + '<p class="lead">Loading…</p>';
  try {
    const l = (await Store.list('applications')).sort((a, c) => c.created - a.created); window._apps = {}; l.forEach(x => _apps[x.id] = x);
    b.innerHTML = adminNav('apps') + (l.length ? l.map(a => { const wa = waNumber(a.phone), ok = a.status === 'approved', cv = /^data:/.test(a.cv || '') ? `<a class="btn sm" download="${esc(a.cvName || 'cv')}" href="${a.cv}">Download CV</a>` : '', lk = safeUrl(a.link) ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(a.link)}">Open CV link</a>` : '';
      return `<div class="order"><div class="order-h"><b>${esc(a.name)}</b><span class="badge" style="${ok ? 'background:#4cc27a' : ''}">${ok ? 'Approved' : 'New'}</span></div><small>${esc(a.role)} · ${esc(a.phone)} · ${esc(a.email)} · ${new Date(a.created).toLocaleDateString()}${ok ? ' · approved by ' + esc(a.approvedBy || '') : ''}</small><p style="margin:8px 0;font-size:14px;white-space:pre-wrap">${esc(a.about || '')}</p>
      <div class="order-act">${ok ? '' : `<button class="btn sm" onclick="approveApp('${a.id}')"><i class="fas fa-check"></i> Approve</button>`}${cv}${lk}${wa ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/${wa}">WhatsApp</a>` : ''}<a class="btn ghost sm" href="mailto:${esc(a.email)}">Email</a><button class="btn ghost sm" onclick="delApp('${a.id}')">Delete</button></div></div>`; }).join('') : '<p class="lead" style="margin:0">No applications yet.</p>');
  } catch(e) { b.innerHTML = adminNav('apps') + '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; }
}
async function approveApp(id){
  if (!me || !me.admin) return toast('Only admins can approve', 'err');
  const a = _apps[id]; if (!a) return; if (!confirm('Approve ' + a.name + ' and add them to the team?')) return;
  const role = (a.role || '').replace(/^Other:\s*/, '') || 'Team member', base = location.href.split('#')[0].replace(/[^/]*$/, ''), email = (a.email || '').toLowerCase();
  try {
    const tid = await Store.add('team', {name: a.name, role, instagram: '', bio: a.about || '', photo: '', admin: false, adminTitle: '', approvedFrom: id}); await Store.set('teamPrivate', tid, {email, phone: a.phone});
    await Store.patch('applications', id, {status: 'approved', approvedBy: me.email, approvedAt: Date.now()});
    notify(email, 'You are on the Yenora team!', 'Welcome aboard', 'team');
    const msg = `Hi ${a.name},\n\nGood news! Your application to join Yenora Creative Studio has been approved and you are now part of our team as ${role}.\n\nPlease create an account on our website with this same email (${email}) so you can add your profile photo and details:\n${base}\n\nWelcome aboard!\nYenora Creative Studio`;
    const sent = await sendEmail(email, 'Welcome to the Yenora team!', msg, a.name);
    toast(sent ? 'Approved – email sent to ' + email : 'Approved. Email draft opened (turn on EmailJS for automatic emails).', sent ? 'ok' : 'info'); renderApps();
  } catch(e) { toast('Could not approve (' + (e.code || e.message) + ')', 'err'); }
}
async function delApp(id){ if (!confirm('Delete this application?')) return; try { await Store.del('applications', id); toast('Deleted'); renderApps(); } catch(e) { toast('Could not delete', 'err'); } }

/* ---------- Owner only: manage admins ---------- */
async function renderAdmins(){
  const b = $('#acctBody'); if (!me || !me.owner){ b.innerHTML = adminNav('orders') + '<p class="auth-msg">Only the owner can manage admins.</p>'; return; }
  b.innerHTML = adminNav('admins') + '<p class="lead">Loading…</p>';
  try {
    const l = (await Store.list('admins')).sort((a, c) => (a.created || 0) - (c.created || 0)), pv = await Store.list('teamPrivate').catch(() => []);
    b.innerHTML = adminNav('admins') + `<h4 style="margin-bottom:6px">Add an admin</h4><p class="auth-note" style="margin:0 0 6px">Admins can manage orders, estimates, invoices, services, team, accounts, applications and portfolio. They must create an account (and verify the email) first.</p>
      <div class="fgrid"><div><label>Their email *</label><input id="adEmail" type="email" list="adEmails"><datalist id="adEmails">${pv.filter(x => x.email).map(x => `<option value="${esc(x.email)}">`).join('')}</datalist></div><div><label>Position / title</label><input id="adTitle" placeholder="e.g. Senior Photographer"></div></div>
      <p class="auth-msg" id="adMsg"></p><button class="btn" onclick="addAdmin()">Make admin</button>
      <h4 style="margin:24px 0 10px">Admins</h4>${YENORA.adminEmails.map(e => `<div class="order trow"><div style="flex:1"><b>${esc(e)}</b><br><small>Owner</small></div></div>`).join('')}${l.map(x => `<div class="order trow"><div style="flex:1"><b>${esc(x.id)}</b><br><small>${esc(x.title || 'Admin')}</small></div><button class="btn ghost sm" onclick="removeAdmin('${esc(x.id)}')">Remove</button></div>`).join('')}`;
  } catch(e) { b.innerHTML = adminNav('admins') + '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; }
}
async function addAdmin(){
  const m = $('#adMsg'); m.className = 'auth-msg'; const e = $('#adEmail').value.trim().toLowerCase(), title = $('#adTitle').value.trim() || 'Admin'; if (!/^\S+@\S+\.\S+$/.test(e)) return m.textContent = 'Enter a valid email.';
  try { await Store.set('admins', e, {title, created: Date.now(), addedBy: me.email}); await setTeamAdminFlag(e, true, title); notify(e, 'You are now an admin', 'Open the star button to manage the site', 'admin'); toast('Admin added'); renderAdmins(); } catch(x) { m.textContent = 'Could not save (' + (x.code || x.message) + ').'; }
}
async function removeAdmin(e){ if (!confirm('Remove admin access for ' + e + '?')) return; try { await Store.del('admins', e); await setTeamAdminFlag(e, false); toast('Removed'); renderAdmins(); } catch(x) { toast('Could not remove', 'err'); } }
