/* ===== Services: admin-editable, question boxes, estimate PDF, confirm flow ===== */
// Event group price: more than 10 people -> Rs. 800 each, more than 15 -> Rs. 500 each, more than 20 -> Rs. 400 each, more than 50 -> talk on WhatsApp.
function groupExtra(n){
  if (n > 50) return {over: true, rate: 0, extra: 0};
  const rate = n > 20 ? 400 : n > 15 ? 500 : n > 10 ? 800 : 0; return {over: false, rate, extra: n * rate};
}
let SVC_SRC = 'default', _svcRaw = {}, SB = null;
const toSvc = x => ({id: x.id, name: x.name, desc: x.desc || '', people: !!x.people, pk: (x.packages || []).map(p => [p.name, p.features || '', 'Rs. ' + Number(p.price || 0).toLocaleString('en-US')])});
async function loadServices(){
  let l = []; try { l = await Store.list('services'); } catch(e) {}
  if (l.length){ SVC_SRC = 'db'; _svcRaw = {}; l.forEach(x => _svcRaw[x.id] = x); SERVICES = l.sort((a, b) => (a.order || a.created || 0) - (b.order || b.created || 0)).map(toSvc); }
  else { SVC_SRC = 'default'; SERVICES = DEFAULT_SERVICES.slice(); }
}
function renderServiceCards(){
  const g = $('#svGrid'); if (!g) return;
  g.innerHTML = SERVICES.map(s => `<div class="glossy service-card reveal show" onclick="openBox('${esc(s.id)}')"><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p><span class="tag">Get an estimate</span></div>`).join('')
    + `<div class="glossy service-card reveal show" onclick="openBox('custom')"><h3>Your Own Package</h3><p>Something different? Tell us what you need and we'll make a package for you.</p><span class="tag">Request a quote</span></div>`;
}
document.addEventListener('DOMContentLoaded', () => { const g = $('#svGrid'); if (g) g.innerHTML = '<div class="glossy service-card skel"></div><div class="glossy service-card skel"></div><div class="glossy service-card skel"></div>'; loadServices().then(renderServiceCards); });

/* ---------- Admin: manage services ---------- */
async function renderServicesAdmin(){
  const b = $('#acctBody'); b.innerHTML = adminNav('services') + '<p class="lead">Loading…</p>'; await loadServices();
  b.innerHTML = adminNav('services') + (SVC_SRC === 'default' ? `<div class="vbanner">These are the starting services. Press the button once to save them so you can edit them. <button class="btn sm" onclick="seedServices()">Save & edit these</button></div>` : '')
    + `<h4 style="margin-bottom:6px" id="svHead">Add a service</h4><p class="auth-note" style="margin:0 0 6px">Each service gets its own box on the Services page with package, indoor/outdoor, location, enlargement and date questions, and an Estimate / Book Now button.</p>
    <div class="fgrid"><div><label>Service name *</label><input id="svName" placeholder="e.g. Wedding Photography"></div><div><label>Short description</label><input id="svDesc"></div></div>
    <label><input type="checkbox" id="svPeople" style="width:auto"> Ask "how many people" and add the group price (like Event Coverage)</label>
    <label>Packages – one per line:  name | what's included | price (number)</label><textarea id="svPk" rows="4" placeholder="Silver Package | 25-35 edited photos · 2 hour session | 8000"></textarea>
    <p class="auth-msg" id="svMsg"></p><div style="display:flex;gap:10px"><button class="btn" onclick="saveService()">Save service</button><button class="btn ghost" onclick="renderServicesAdmin()">Clear</button></div>
    <h4 style="margin:24px 0 10px">Services (${SERVICES.length})</h4>` + SERVICES.map(s => `<div class="order"><div class="order-h"><b>${esc(s.name)}</b>${s.people ? '<span class="badge">Group price</span>' : ''}</div><small>${esc(s.desc)}</small><ul class="feat">${s.pk.map(k => `<li>${esc(k[0])} – ${esc(k[2])} <small>(${esc(k[1])})</small></li>`).join('')}</ul>
      <div class="order-act">${SVC_SRC === 'db' ? `<button class="btn ghost sm" onclick="editService('${esc(s.id)}')">Edit</button><button class="btn ghost sm" onclick="delService('${esc(s.id)}')">Delete</button>` : ''}</div></div>`).join('');
}
let SV_EDIT = null;
function editService(id){
  const x = _svcRaw[id]; if (!x) return; SV_EDIT = id; $('#svHead').textContent = 'Edit ' + x.name; $('#svName').value = x.name; $('#svDesc').value = x.desc || ''; $('#svPeople').checked = !!x.people;
  $('#svPk').value = (x.packages || []).map(p => `${p.name} | ${p.features || ''} | ${p.price}`).join('\n'); $('#svHead').scrollIntoView({behavior: 'smooth'});
}
async function saveService(){
  const m = $('#svMsg'); m.className = 'auth-msg'; const name = $('#svName').value.trim(); if (!name) return m.textContent = 'Enter the service name.';
  const packages = $('#svPk').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const p = l.split('|').map(x => x.trim()); return {name: p[0], features: p[1] || '', price: pkgPrice(p[2] || '0')}; }).filter(p => p.name);
  if (!packages.length) return m.textContent = 'Add at least one package (name | included | price).';
  const o = {name, desc: $('#svDesc').value.trim(), people: $('#svPeople').checked, packages, order: SV_EDIT && _svcRaw[SV_EDIT] ? (_svcRaw[SV_EDIT].order || _svcRaw[SV_EDIT].created) : Date.now()};
  try { SV_EDIT ? await Store.set('services', SV_EDIT, {...o, created: _svcRaw[SV_EDIT].created || Date.now()}) : await Store.add('services', o); SV_EDIT = null; toast('Service saved'); renderServicesAdmin(); }
  catch(e) { m.textContent = 'Could not save (' + (e.code || e.message) + ').'; }
}
async function seedServices(){
  try { for (const s of DEFAULT_SERVICES) await Store.add('services', {name: s.name, desc: s.desc, people: s.people, packages: s.pk.map(k => ({name: k[0], features: k[1], price: pkgPrice(k[2])})), order: Date.now() + (s.people ? 1 : 0)}); toast('Saved – you can edit them now'); renderServicesAdmin(); }
  catch(e) { toast('Could not save (' + (e.code || e.message) + ')', 'err'); }
}
async function delService(id){ if (!confirm('Delete this service?')) return; try { await Store.del('services', id); toast('Service deleted'); renderServicesAdmin(); } catch(e) { toast('Could not delete', 'err'); } }

/* ---------- The question box ---------- */
const seg = (id, vals, on) => `<div class="seg" id="${id}">${vals.map(v => `<button type="button" data-v="${v}" class="${v === on ? 'on' : ''}" onclick="segPick(this)">${v}</button>`).join('')}</div>`;
function segPick(b){ b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (SB && SB.s) svcUpdate(); }
const segVal = id => { const e = $('#' + id + ' .on'); return e ? e.dataset.v : ''; };
const PHONE_RE = /^\+?\d[\d\s-]{7,16}$/;
function openBox(id){
  const custom = id === 'custom', s = custom ? null : SERVICES.find(x => x.id === id); if (!custom && !s) return; SB = {id, s};
  const m = ensureModal('svcBox');
  const note = '<p class="note"><i class="fas fa-circle-info"></i> The price can change depending on the <b>location</b>, the <b>distance</b> from us and whether you need an <b>enlargement</b>. We confirm the final price with you on WhatsApp.</p>';
  const who = `<label>Your name</label><input id="sbCName" value="${esc(me ? me.name : '')}" autocomplete="name"><label>Your WhatsApp number</label><input id="sbCPhone" type="tel" value="${esc(me ? me.phone : '')}" placeholder="0771234567" autocomplete="tel">`;
  m.innerHTML = `<div class="modal-box acct-box" style="max-width:520px" onclick="event.stopPropagation()"><button class="modal-close" style="color:var(--text)" onclick="closeModal('svcBox')" aria-label="Close">&times;</button>
    <h3 style="color:var(--gold);margin-bottom:4px">${custom ? 'Your Own Package' : esc(s.name)}</h3>
    ${custom ? `<p class="auth-note" style="margin:0 0 6px">Tell us what you need and we will send you a quote on WhatsApp.</p>
      <label>Your name</label><input id="sbName" value="${esc(me ? me.name : '')}"><label>What do you need? (event / shoot)</label><input id="sbWhat" placeholder="e.g. Birthday party, product shoot">
      <label>Place</label><input id="sbLoc" placeholder="Town / venue"><label>Number of persons</label><input id="sbPpl" type="number" min="1" value="1">
      <label>Date</label><input id="sbDate" type="date" min="${todayISO()}"><label>Anything else?</label><textarea id="sbMore" rows="2"></textarea>${note}
      <div class="dlg-btns" style="margin-top:12px"><button class="btn" onclick="svcCustom()"><i class="fab fa-whatsapp"></i> Request quote on WhatsApp</button></div>`
    : `<p class="auth-note" style="margin:0 0 4px">${esc(s.desc)}</p><label>Which package?</label><select id="sbPkg" onchange="svcUpdate()">${s.pk.map((k, i) => `<option value="${i}">${esc(k[0])} – ${esc(k[2])}</option>`).join('')}</select><ul class="feat" id="sbFeat"></ul>
      <label>Indoor or outdoor?</label>${seg('sbSet', ['Indoor', 'Outdoor'], 'Outdoor')}
      <label>Location</label><input id="sbLoc" placeholder="Town / venue / address">
      ${s.people ? '<label>How many people will be at the event?</label><input id="sbPpl" type="number" min="1" value="10" oninput="svcUpdate()">' : ''}
      <label>Do you need an enlargement (big print)?</label>${seg('sbEnl', ['Yes', 'No'], 'No')}
      <label>Event / shoot date</label><input id="sbDate" type="date" min="${todayISO()}">${who}${note}
      <div class="sumline" id="sbSum"></div>
      <div class="dlg-btns" style="margin-top:12px"><button class="btn" id="sbBook" onclick="svcBook()">Book Now</button><button class="btn ghost" id="sbEst" onclick="svcEstimate()">Estimate</button></div>
      ${me ? '' : '<p class="auth-note">Please log in to get an estimate or to book.</p>'}`}</div>`;
  openModal('svcBox'); if (!custom) svcUpdate();
}
function svcCalc(){
  const k = SB.s.pk[+$('#sbPkg').value], base = pkgPrice(k[2]), n = SB.s.people ? Math.max(1, parseInt($('#sbPpl').value) || 1) : 0, g = SB.s.people ? groupExtra(n) : {extra: 0, rate: 0, over: false};
  return {k, base, n, g, total: base + g.extra};
}
function svcUpdate(){
  const c = svcCalc(); $('#sbFeat').innerHTML = c.k[1].split(' · ').filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
  $('#sbSum').innerHTML = c.g.over ? '<b>More than 50 people</b> – please book on WhatsApp so we can agree the price together.'
    : `Package <b>Rs. ${money(c.base)}</b>` + (c.g.extra ? ` + ${c.n} people × Rs. ${money(c.g.rate)} = <b>Rs. ${money(c.g.extra)}</b>` : '') + ` → <b class="tot">Rs. ${money(c.total)}</b> <small>(estimate)</small>`;
  $('#sbEst').disabled = c.g.over; $('#sbEst').style.opacity = c.g.over ? .5 : 1;
}
function svcCollect(){
  const c = svcCalc(), loc = $('#sbLoc').value.trim(), date = $('#sbDate').value, name = $('#sbCName').value.trim(), phone = $('#sbCPhone').value.trim();
  if (!loc){ toast('Please type the location', 'err'); $('#sbLoc').focus(); return null; }
  if (!date){ toast('Please choose the date', 'err'); $('#sbDate').focus(); return null; }
  if (!name){ toast('Please type your name', 'err'); $('#sbCName').focus(); return null; }
  if (!PHONE_RE.test(phone)){ toast('Please type a valid WhatsApp number', 'err'); $('#sbCPhone').focus(); return null; }
  return {...c, setting: segVal('sbSet'), enl: segVal('sbEnl'), loc, date, name, phone, title: SB.s.name};
}
function svcWAText(d, head){
  return `${head}\n\nService: ${d.title}\nPackage: ${d.k[0]} (Rs. ${money(d.base)})\nIndoor / Outdoor: ${d.setting}\nLocation: ${d.loc}\nDate: ${dmy(d.date)}\nEnlargement: ${d.enl}`
    + (SB.s.people ? `\nPeople: ${d.n}${d.g.extra ? ` (+Rs. ${money(d.g.extra)})` : ''}` : '') + (d.g.over ? '' : `\nEstimated total: Rs. ${money(d.total)}`) + `\n\nName: ${d.name}\nWhatsApp: ${d.phone}` + (me ? `\nEmail: ${me.email}` : '');
}
async function svcBook(){
  const d = svcCollect(); if (!d) return; if (!d.g.over && !needAccount()) return;
  const url = 'https://wa.me/' + YENORA.whatsapp + '?text=' + encodeURIComponent(svcWAText(d, d.g.over ? 'Hello Yenora! I want to talk about a big event booking.' : 'Hello Yenora! I would like to BOOK this:'));
  if (me) notify('admins', 'New booking request', `${d.name} – ${d.title}, ${d.k[0]}, ${dmy(d.date)}`, 'booking');
  closeModal('svcBox'); dialog('Almost done!', 'Tap WhatsApp to send your booking details to us. We will confirm the price and the date with you there.', [{label: 'Close'}, {label: 'WhatsApp', icon: 'fab fa-whatsapp', primary: true, href: url}]);
}
async function svcEstimate(){
  const d = svcCollect(); if (!d || d.g.over || !needAccount()) return;
  const now = new Date(), number = 'W' + String(now.getFullYear()).slice(2) + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + '-' + Math.floor(100 + Math.random() * 900);
  const items = [{name: `${d.title} - ${d.k[0]} (${d.setting})`, sub: `${dmy(d.date)} · ${d.loc}`.slice(0, 60), price: d.base, qty: '1', total: d.base}];
  if (d.g.extra) items.push({name: `Extra people (${d.n} x Rs. ${money(d.g.rate)})`, sub: '', price: d.g.extra, qty: 'N/A', total: d.g.extra});
  const est = {type: 'estimate', source: 'site', status: 'draft', number, date: todayISO(), customerName: d.name, phone: d.phone, email: me.email, clientEmail: me.email, service: `${d.title} - ${d.k[0]}`, eventDate: d.date, items, discLabel: '', discKind: 'percent', discValue: 0, discAmount: 0, advance: 0, subtotal: d.total, total: d.total, balance: d.total,
    note: `Event date: ${dmy(d.date)}. Location: ${d.loc}. Enlargement: ${d.enl}. The final price may change depending on location, distance and enlargement - we will confirm it with you on WhatsApp.`, created: Date.now()};
  try { est.id = await Store.add('invoices', est); } catch(e) { return toast('Could not save the estimate (' + (e.code || e.message) + ')', 'err'); }
  _docs[est.id] = est; const url = 'https://wa.me/' + YENORA.whatsapp + '?text=' + encodeURIComponent(svcWAText(d, `Hello Yenora! Here are my details for estimate #${number}:`));
  let pdfUrl = ''; try { pdfUrl = URL.createObjectURL((await makePdf(est)).output('blob')); } catch(e) { toast(e.message, 'err'); }
  closeModal('svcBox'); toast('Estimate ready');
  const m = ensureModal('estBox');
  m.innerHTML = `<div class="modal-box acct-box" style="max-width:560px" onclick="event.stopPropagation()"><button class="modal-close" style="color:var(--text)" onclick="closeModal('estBox')" aria-label="Close">&times;</button>
    <h3 style="color:var(--gold)">Your estimate #${esc(number)}</h3>
    ${pdfUrl ? `<iframe class="pdfview" src="${pdfUrl}" title="Estimate PDF"></iframe>` : ''}
    <p class="sumline">${esc(d.title)} – ${esc(d.k[0])} · <b class="tot">Rs. ${money(d.total)}</b></p><p class="auth-note">Happy with it? Press <b>Confirm order</b> and we will be notified. When we approve it you get a confirmation email. A copy is saved in <b>My Documents</b>.</p>
    <div class="dlg-btns" style="margin-top:10px"><button class="btn" id="estConfirm" onclick="confirmEstimate('${est.id}')"><i class="fas fa-check"></i> Confirm order</button>${pdfUrl ? `<a class="btn ghost" href="${pdfUrl}" target="_blank" rel="noopener">Open PDF</a><a class="btn ghost" href="${pdfUrl}" download="${esc(pdfName(est))}">Download</a>` : ''}<a class="btn ghost" target="_blank" rel="noopener" href="${url}"><i class="fab fa-whatsapp"></i> WhatsApp us</a></div></div>`;
  openModal('estBox');
}
async function svcCustom(){
  const name = $('#sbName').value.trim(), what = $('#sbWhat').value.trim(), loc = $('#sbLoc').value.trim(), date = $('#sbDate').value;
  if (!name || !what || !loc){ toast('Please fill your name, what you need and the place', 'err'); return; }
  const text = `Hello Yenora! I would like a quote for my own package:\n\nName: ${name}\nWhat I need: ${what}\nPlace: ${loc}\nPersons: ${$('#sbPpl').value}\nDate: ${date ? dmy(date) : 'not decided'}\nDetails: ${$('#sbMore').value.trim() || '-'}` + (me ? `\nWhatsApp: ${me.phone}\nEmail: ${me.email}` : '');
  if (me) notify('admins', 'Custom package request', `${name} – ${what}`, 'booking');
  closeModal('svcBox'); dialog('Almost done!', 'Tap WhatsApp to send your request. We will reply with a quote.', [{label: 'Close'}, {label: 'WhatsApp', icon: 'fab fa-whatsapp', primary: true, href: 'https://wa.me/' + YENORA.whatsapp + '?text=' + encodeURIComponent(text)}]);
}
