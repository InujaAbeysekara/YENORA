/* ===== Shared store + estimates / invoices (admin) ===== */
const Store = {
  async list(n){ if (FB()){ await initFirebase(); const s = await fbDb.collection(n).get(); return s.docs.map(d => ({id:d.id, ...d.data()})); } if (n === 'users') return Object.entries(demo.get().users).map(([e, u]) => ({id: e, email: e, name: u.name, phone: u.phone, photo: u.photo, joined: u.created || 0}));
    return (demo.get()[n] || []).slice(); },
  async add(n, o){
    o = JSON.parse(JSON.stringify(o)); o.created = o.created || Date.now();
    if (FB()){ await initFirebase(); return (await fbDb.collection(n).add(o)).id; }
    const d = demo.get(), id = 'x' + Date.now() + Math.random().toString(36).slice(2, 6); (d[n] = d[n] || []).push({...o, id}); demo.set(d); return id;
  },
  async set(n, id, o){
    o = JSON.parse(JSON.stringify(o)); delete o.id;
    if (FB()){ await initFirebase(); return fbDb.collection(n).doc(id).set(o); }
    const d = demo.get(), a = d[n] = d[n] || [], i = a.findIndex(x => x.id === id); i < 0 ? a.push({...o, id}) : a[i] = {...o, id}; demo.set(d);
  },
  async del(n, id){
    if (FB()){ await initFirebase(); return fbDb.collection(n).doc(id).delete(); }
    const d = demo.get(); d[n] = (d[n] || []).filter(x => x.id !== id); demo.set(d);
  },
  async patch(n, id, o){
    o = JSON.parse(JSON.stringify(o));
    if (FB()){ await initFirebase(); return fbDb.collection(n).doc(id).update(o); }
    const dd = demo.get(); if (n === 'users'){ if (dd.users[id]) Object.assign(dd.users[id], o); demo.set(dd); return; }
    const a = dd[n] || [], i = a.findIndex(x => x.id === id); if (i >= 0){ a[i] = {...a[i], ...o}; demo.set(dd); }
  },
  async listSub(n, id, sub){
    if (FB()){ await initFirebase(); const s = await fbDb.collection(n).doc(id).collection(sub).get(); return s.docs.map(x => ({id: x.id, ...x.data()})).sort((a, b) => (a.created || 0) - (b.created || 0)); }
    const o = (demo.get()[n] || []).find(x => x.id === id); return ((o && o[sub]) || []).slice();
  },
  async addSub(n, id, sub, v){
    v = JSON.parse(JSON.stringify(v)); v.created = Date.now();
    if (FB()){ await initFirebase(); return (await fbDb.collection(n).doc(id).collection(sub).add(v)).id; }
    const dd = demo.get(), o = (dd[n] || []).find(x => x.id === id); v.id = 'p' + Date.now() + Math.random().toString(36).slice(2, 5); (o[sub] = o[sub] || []).push(v); demo.set(dd); return v.id;
  },
  async delSub(n, id, sub, pid){
    if (FB()){ await initFirebase(); return fbDb.collection(n).doc(id).collection(sub).doc(pid).delete(); }
    const dd = demo.get(), o = (dd[n] || []).find(x => x.id === id); if (o){ o[sub] = (o[sub] || []).filter(x => x.id !== pid); demo.set(dd); }
  },
  async mine(n, email, field = 'clientEmail'){
    if (FB()){ await initFirebase(); const s = await fbDb.collection(n).where(field, '==', email).get(); return s.docs.map(d => ({id:d.id, ...d.data()})); }
    return (demo.get()[n] || []).filter(x => x[field] === email);
  },
  /* path based helpers (likes / comments): path like 'portfolio/ID/photos/ID/likes' */
  async pList(path){ if (FB()){ await initFirebase(); const s = await fbDb.collection(path).get(); return s.docs.map(x => ({id: x.id, ...x.data()})).sort((a, b) => (a.created || 0) - (b.created || 0)); } return ((demo.get().kv || {})[path] || []).slice(); },
  async pSet(path, id, o){ o = {...o, created: o.created || Date.now()}; if (FB()){ await initFirebase(); return fbDb.collection(path).doc(id).set(o); } const dd = demo.get(); dd.kv = dd.kv || {}; const a = dd.kv[path] = dd.kv[path] || [], i = a.findIndex(x => x.id === id); i < 0 ? a.push({...o, id}) : a[i] = {...o, id}; demo.set(dd); },
  async pAdd(path, o){ const id = 'c' + Date.now() + Math.random().toString(36).slice(2, 5); await Store.pSet(path, id, o); return id; },
  async pDel(path, id){ if (FB()){ await initFirebase(); return fbDb.collection(path).doc(id).delete(); } const dd = demo.get(); dd.kv = dd.kv || {}; dd.kv[path] = (dd.kv[path] || []).filter(x => x.id !== id); demo.set(dd); }
};
const money = n => { const [i, d] = (Math.round((+n || 0) * 100) / 100).toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '.' + d; };
const todayISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dmy = iso => { const [y, m, d] = String(iso).split('-'); return `${+d}/${+m}/${y}`; };
const pkgPrice = s => parseInt(String(s).replace(/[^\d]/g, ''), 10) || 0;
const waNumber = p => { let n = String(p || '').replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); if (n.startsWith('0')) n = '94' + n.slice(1); return n; };
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function adminNav(a){
  const t = [['orders','Orders'], ['estimate','Estimate'], ['invoice','Invoice'], ['services','Services'], ['team','Team'], ['users','Users'], ['apps','Applications'], ['portfolio','Portfolio']].concat(me && me.owner ? [['admins','Admins']] : []);
  return '<div class="subnav">' + t.map(x => `<button class="${x[0] === a ? 'on' : ''}" onclick="renderAdmin('${x[0]}')">${x[1]}</button>`).join('') + '</div>';
}
function renderAdmin(sub){ ({orders: renderAdminOrders, estimate: () => renderDocForm('estimate'), invoice: () => renderDocForm('invoice'), services: renderServicesAdmin, team: renderTeamAdmin, users: renderUsers, apps: renderApps, portfolio: renderPortfolioAdmin, admins: renderAdmins})[sub || 'orders'](); }

/* Business settings (saved in Firestore, admin only) */
const SET_DEF = { bank: '', note: 'Confirm that you are availing of this service by making an advance payment 5 days before the scheduled date.', footer: 'Inuja Abeysekara | 078 28 24 868 | yenoraflix@gmail.com' };
async function getSettings(){ try { const s = (await Store.list('settings')).find(x => x.id === 'business'); return {...SET_DEF, ...(s || {})}; } catch(e) { return {...SET_DEF}; } }
async function saveSettings(){
  const m = $('#sMsg'); m.className = 'auth-msg';
  try { await Store.set('settings', 'business', {bank: $('#sBank').value, note: $('#sNote').value.trim(), footer: $('#sFoot').value.trim()}); m.className = 'auth-msg ok'; m.textContent = 'Saved.'; toast('Saved'); }
  catch(e) { m.textContent = 'Could not save (' + (e.code || e.message) + ').'; }
}

/* ---------- Form ---------- */
let DOC = null, _docs = {};
function calc(){
  let sub = 0; DOC.items.forEach(it => { const q = parseFloat(it.qty); it.total = (+it.price || 0) * (q > 0 ? q : 1); sub += it.total; });
  let disc = DOC.discValue > 0 ? (DOC.discKind === 'percent' ? sub * DOC.discValue / 100 : DOC.discValue) : 0; disc = Math.min(disc, sub);
  const total = sub - disc; return {sub, disc, total, balance: total - (DOC.advance || 0)};
}
function showTotals(){
  const c = calc(), el = $('#dTot'); if (!el) return;
  el.innerHTML = `Subtotal <b>Rs. ${money(c.sub)}</b>` + (c.disc > 0 ? ` &nbsp;·&nbsp; Discount <b>-Rs. ${money(c.disc)}</b>` : '') + ` &nbsp;·&nbsp; Total <b>Rs. ${money(c.total)}</b>` + (DOC.type === 'invoice' && DOC.advance > 0 ? ` &nbsp;·&nbsp; Balance <b>Rs. ${money(c.balance)}</b>` : '');
}
function syncDoc(){
  const v = id => ($('#' + id) || {}).value || '';
  DOC.customerName = v('dName').trim(); DOC.phone = v('dPhone').trim(); DOC.email = v('dEmail').trim(); DOC.date = v('dDate'); DOC.number = v('dNum').trim();
  DOC.discLabel = v('dDLabel').trim() || 'Discount'; DOC.discKind = v('dDKind') || 'percent'; DOC.discValue = parseFloat(v('dDVal')) || 0; DOC.advance = parseFloat(v('dAdv')) || 0; showTotals();
}
function renderItems(){
  $('#dItems').innerHTML = DOC.items.length ? DOC.items.map((it, i) => `<div class="irow"><input value="${esc(it.name)}" oninput="updItem(${i},'name',this.value)" aria-label="Item"><input type="number" min="0" value="${it.price}" oninput="updItem(${i},'price',this.value)" aria-label="Price"><input value="${esc(it.qty)}" placeholder="N/A" oninput="updItem(${i},'qty',this.value)" aria-label="Qty"><button class="icon-btn" onclick="rmItem(${i})" aria-label="Remove">&times;</button></div>`).join('') : '<p class="auth-note">No items yet. Add a package or a custom item.</p>';
  showTotals();
}
function updItem(i, f, v){ DOC.items[i][f] = f === 'price' ? (parseFloat(v) || 0) : v; showTotals(); }
function rmItem(i){ DOC.items.splice(i, 1); renderItems(); }
function addPkg(){
  const [i, j] = $('#dPkg').value.split('.').map(Number), s = SERVICES[i], k = s.pk[j], q = parseFloat($('#dQty').value) || 1;
  DOC.items.push({name: s.name + ' - ' + k[0], sub: k[1], price: pkgPrice(k[2]), qty: q}); renderItems();
}
function addCustom(){
  const n = $('#cName').value.trim(); if (!n) return;
  DOC.items.push({name: n, sub: '', price: parseFloat($('#cPrice').value) || 0, qty: $('#cQty').value.trim()}); $('#cName').value = $('#cPrice').value = $('#cQty').value = ''; renderItems();
}
async function renderDocForm(type){
  const T = type === 'invoice' ? 'Invoice' : 'Estimate', b = $('#acctBody');
  DOC = {type, items: [], discLabel: 'Special Discount', discKind: 'percent', discValue: 0, advance: 0};
  const opts = SERVICES.map((s, i) => `<optgroup label="${esc(s.name)}">${s.pk.map((k, j) => `<option value="${i}.${j}">${esc(k[0])} – ${esc(k[2])}</option>`).join('')}</optgroup>`).join('');
  b.innerHTML = adminNav(type) + `<h4 style="margin-bottom:6px">New ${T}</h4><div id="dForm" oninput="syncDoc()">
    <div class="fgrid"><div><label>Customer name *</label><input id="dName"></div><div><label>WhatsApp number</label><input id="dPhone" type="tel" placeholder="0771234567"></div>
    <div><label>Email</label><input id="dEmail" type="email" list="dEmails"><datalist id="dEmails"></datalist></div><div><label>Date</label><input id="dDate" type="date" value="${todayISO()}"></div>
    <div><label>${T} number</label><input id="dNum"></div></div>
    <label>Add a package</label><div class="addrow"><select id="dPkg">${opts}</select><input id="dQty" type="number" min="1" value="1" aria-label="Quantity"><button class="btn sm" onclick="addPkg()">Add</button></div>
    <label>Or a custom item (qty empty = N/A)</label><div class="addrow c3"><input id="cName" placeholder="Item name"><input id="cPrice" type="number" placeholder="Price"><input id="cQty" placeholder="Qty"><button class="btn ghost sm" onclick="addCustom()">Add</button></div>
    <div class="ihead"><span>Item</span><span>Price</span><span>Qty</span><span></span></div><div id="dItems"></div>
    <div class="fgrid"><div><label>Discount label</label><input id="dDLabel" value="Special Discount"></div><div><label>Discount</label><div class="addrow c2"><select id="dDKind"><option value="percent">%</option><option value="amount">Rs.</option></select><input id="dDVal" type="number" min="0" placeholder="0"></div></div>
    ${type === 'invoice' ? '<div><label>Advance already paid (Rs.)</label><input id="dAdv" type="number" min="0"></div>' : ''}</div></div>
    <p class="totline" id="dTot"></p>
    <details class="setbox"><summary>Payment details, note &amp; footer (printed on every PDF)</summary>
      <label>Payment details (one line each: bank, account holder, number, branch)</label><textarea id="sBank" rows="4"></textarea>
      <label>Note</label><textarea id="sNote" rows="2"></textarea><label>Footer line</label><input id="sFoot">
      <p class="auth-msg" id="sMsg"></p><button class="btn ghost sm" onclick="saveSettings()">Save these</button></details>
    <p class="auth-msg" id="dMsg"></p><button class="btn" onclick="generateDoc()">Generate ${T}</button>
    <div id="dRes"></div><h4 style="margin:24px 0 10px">Saved ${T.toLowerCase()}s</h4><div id="dSaved"><p class="lead" style="margin:0">Loading…</p></div>`;
  renderItems();
  getSettings().then(s => { if ($('#sBank')){ $('#sBank').value = s.bank; $('#sNote').value = s.note; $('#sFoot').value = s.footer; } });
  refreshSaved(type, true);
  DB.orders(true).then(l => { const dl = $('#dEmails'); if (dl) dl.innerHTML = [...new Set(l.map(o => o.clientEmail))].map(e => `<option value="${esc(e)}">`).join(''); }).catch(() => {});
}
async function refreshSaved(type, setNum){
  const box = $('#dSaved'); let l = [];
  try { l = (await Store.list('invoices')).filter(d => d.type === type).sort((a, b) => b.created - a.created); } catch(e) { if (box) box.innerHTML = '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; return; }
  l.forEach(d => _docs[d.id] = d);
  if (setNum && $('#dNum') && !$('#dNum').value){ $('#dNum').value = (Math.max(1000, ...l.map(d => parseInt(d.number) || 0)) + 1); syncDoc(); }
  if (box) box.innerHTML = l.length ? l.slice(0, 20).map(d => docRow(d, true)).join('') : '<p class="lead" style="margin:0">Nothing saved yet.</p>';
}
const ST = {draft: 'Not confirmed yet', pending: 'Waiting for approval', approved: 'Approved'};
function docRow(d, admin){
  const T = d.type === 'invoice' ? 'Invoice' : 'Estimate';
  return `<div class="order"><div class="order-h"><b>${T} #${esc(d.number)} · ${esc(d.customerName)}</b><span class="badge">Rs. ${money(d.total)}</span></div><small>${esc(dmy(d.date))}${d.email ? ' · ' + esc(d.email) : ''}${d.status ? ` · <span class="st st-${d.status}">${ST[d.status] || esc(d.status)}</span>` : ''}</small>
    <div class="order-act"><button class="btn sm" onclick="docPdf('${d.id}')">Download PDF</button>${admin && d.status === 'pending' ? `<button class="btn sm" onclick="approveEstimate('${d.id}')"><i class="fas fa-check"></i> Approve</button>` : ''}${!admin && d.status === 'draft' ? `<button class="btn sm" onclick="confirmEstimate('${d.id}')"><i class="fas fa-check"></i> Confirm order</button>` : ''}${admin ? `<button class="btn ghost sm" onclick="docWA('${d.id}')">WhatsApp</button><button class="btn ghost sm" onclick="docMail('${d.id}')">Email</button><button class="btn ghost sm" onclick="docShare('${d.id}')">Share PDF</button><button class="btn ghost sm" onclick="docDel('${d.id}')">Delete</button>` : ''}</div></div>`;
}
/* customer confirms the order -> admins are notified; admin approves -> customer gets a confirmation email */
async function confirmEstimate(id){
  const d = _docs[id]; if (!d || !me) return;
  try {
    await Store.patch('invoices', id, {status: 'pending', confirmedAt: Date.now()}); d.status = 'pending';
    notify('admins', 'Order confirmed by customer', `${d.customerName} – estimate #${d.number}, Rs. ${money(d.total)}`, 'estimate');
    toast('Order confirmed! We will approve it soon.'); const b = $('#estConfirm'); if (b){ b.textContent = 'Waiting for approval…'; b.disabled = true; }
    if ($('#acctBody') && $('#acctModal').style.display === 'flex') renderMyDocs();
  } catch(e) { toast('Could not confirm (' + (e.code || e.message) + ')', 'err'); }
}
async function approveEstimate(id){
  const d = _docs[id]; if (!d || !me || !me.admin) return toast('Only admins can approve', 'err');
  try {
    await Store.patch('invoices', id, {status: 'approved', approvedBy: me.email, approvedAt: Date.now()}); d.status = 'approved';
    notify(d.clientEmail, 'Your order is confirmed!', 'Estimate #' + d.number + ' was approved', 'doc');
    const msg = `Hi ${d.customerName},\n\nGreat news! Your order has been confirmed.\n\n` + d.items.map(i => `• ${i.name} – Rs. ${money(i.total)}`).join('\n') + `\n\nTotal: Rs. ${money(d.total)}\n${d.note || ''}\n\nWe will contact you on WhatsApp${d.phone ? ' (' + d.phone + ')' : ''} to finalise the details.\n\nThank you for choosing Yenora Creative Studio!`;
    const sent = d.email ? await sendEmail(d.email, `Your Yenora order is confirmed (#${d.number})`, msg, d.customerName) : false;
    toast(sent ? 'Approved – confirmation email sent' : 'Approved. Email draft opened (turn on EmailJS for automatic emails).', sent ? 'ok' : 'info'); refreshSaved('estimate', false);
  } catch(e) { toast('Could not approve (' + (e.code || e.message) + ')', 'err'); }
}
async function generateDoc(){
  syncDoc(); const m = $('#dMsg'); m.className = 'auth-msg';
  if (!DOC.customerName) return m.textContent = 'Enter the customer name.';
  if (!DOC.items.length) return m.textContent = 'Add at least one item.';
  if (!DOC.number || !DOC.date) return m.textContent = 'Number and date are required.';
  const c = calc();
  const d = {type: DOC.type, number: DOC.number, date: DOC.date, customerName: DOC.customerName, phone: DOC.phone, email: DOC.email, clientEmail: DOC.email.toLowerCase(),
    items: DOC.items.map(i => ({name: i.name, sub: i.sub || '', price: +i.price || 0, qty: String(i.qty).trim() || 'N/A', total: i.total})),
    discLabel: DOC.discLabel, discKind: DOC.discKind, discValue: DOC.discValue, discAmount: c.disc, advance: DOC.advance || 0, subtotal: c.sub, total: c.total, balance: c.balance, created: Date.now()};
  m.className = 'auth-msg ok'; m.textContent = 'Saving…';
  try { d.id = await Store.add('invoices', d); } catch(e) { m.className = 'auth-msg'; return m.textContent = 'Could not save (' + (e.code || e.message) + '). Check Firestore rules.'; }
  _docs[d.id] = d; m.textContent = ''; toast((d.type === 'invoice' ? 'Invoice' : 'Estimate') + ' #' + d.number + ' created');
  if (d.clientEmail) notify(d.clientEmail, 'New ' + (d.type === 'invoice' ? 'invoice' : 'estimate') + ' #' + d.number, 'Rs. ' + money(d.total) + ' – see My Documents', 'doc');
  $('#dRes').innerHTML = `<div class="order" style="border-color:var(--gold)"><b>${d.type === 'invoice' ? 'Invoice' : 'Estimate'} #${esc(d.number)} is ready – Rs. ${money(d.total)}</b>
    <div class="order-act"><button class="btn sm" onclick="docPdf('${d.id}')">Download PDF</button><button class="btn sm" onclick="docWA('${d.id}')">Send on WhatsApp</button><button class="btn ghost sm" onclick="docShare('${d.id}')">Share PDF (phone)</button><button class="btn ghost sm" onclick="docMail('${d.id}')">Send by email</button></div>
    <p class="auth-note">WhatsApp opens the customer's chat with the message typed in, and the PDF downloads so you can attach it with the paperclip. On a phone, "Share PDF" lets you send the file itself.</p></div>`;
  refreshSaved(d.type, false);
}

/* ---------- Send / download ---------- */
function docText(d){
  const T = d.type === 'invoice' ? 'Invoice' : 'Estimate', base = location.href.split('#')[0].replace(/[^/]*$/, '');
  return `Hello ${d.customerName},\n\nHere is your ${T} #${d.number} from Yenora Creative Studio.\n\n` + d.items.map(i => `• ${i.name} – Rs. ${money(i.total)}`).join('\n')
    + (d.discAmount > 0 ? `\n${d.discLabel}: -Rs. ${money(d.discAmount)}` : '') + `\n\n*Total: Rs. ${money(d.total)}*` + (d.type === 'invoice' && d.advance > 0 ? `\nBalance due: Rs. ${money(d.balance)}` : '')
    + (d.clientEmail ? `\n\nYou can also open it any time from "My Documents" after logging in at ${base}` : '') + '\n\nThank you!';
}
const pdfName = d => `Yenora-${d.type === 'invoice' ? 'Invoice' : 'Estimate'}-${d.number}-${slug(d.customerName)}.pdf`;
function loadJsPdf(){ return window.jspdf ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF library. Check your internet.')); document.head.appendChild(s); }); }
const imgData = src => new Promise(res => { if (!src || src.startsWith('data:')) return res(src); const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); res(c.toDataURL('image/png')); }; i.onerror = () => res(null); i.src = src; });
const imgSize = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([1, 1]); i.src = src; });
async function makePdf(d){
  await loadJsPdf(); const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'}), S = await getSettings();
  const L = 21, R = 190, T = d.type === 'invoice' ? 'INVOICE' : 'ESTIMATE', gray = [217,217,217], pink = [253,170,170];
  const wm = (document.querySelector('.logo-img') || {}).src, ym = (document.querySelector('.ai-fab img') || {}).src;
  if (ym){ const [w, h] = await imgSize(ym), data = await imgData(ym); if (data) doc.addImage(data, 'PNG', 23, 23, 17 * w / h, 17); }
  if (wm){ const [w, h] = await imgSize(wm), data = await imgData(wm); if (data) doc.addImage(data, 'PNG', 48, 26.5, 10 * w / h, 10); }
  doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(26); doc.text(T, R - 1, 62, {align: 'right'});
  doc.setFontSize(11); doc.text('TO', 23, 75); doc.setFont('helvetica', 'normal');
  let ty = 82; doc.splitTextToSize(d.customerName, 85).forEach(l => { doc.text(l, 23, ty); ty += 5.5; });
  doc.setFontSize(9); doc.setTextColor(90); [d.phone, d.email].filter(Boolean).forEach(l => { doc.text(l, 23, ty); ty += 4.5; }); doc.setTextColor(0);
  doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.text('DATE', R - 1, 75, {align: 'right'}); doc.setFont('helvetica', 'normal'); doc.text(dmy(d.date), R - 1, 82, {align: 'right'});
  doc.text(T + ' NUMBER', R - 1, 93, {align: 'right'}); doc.text('#' + d.number, R - 1, 100, {align: 'right'});
  let y = 114; const rh = d.items.length > 8 ? 10 : 13;
  const row = (fill, cb, h = rh) => { if (y + h > 262){ doc.addPage(); y = 20; } if (fill){ doc.setFillColor(...fill); doc.rect(L, y, R - L, h, 'F'); } cb(y + h / 2 + 1.3); y += h; };
  row(gray, t => { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('ITEM NAME', 31, t); doc.text('PRICE', 118, t, {align: 'center'}); doc.text('QTY', 141, t, {align: 'center'}); doc.text('TOTAL', 164, t, {align: 'center'}); }, 13);
  d.items.forEach((it, i) => row(i % 2 ? gray : null, t => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(0);
    const ln = doc.splitTextToSize(it.name, 80);
    if (it.sub && ln.length === 1 && rh >= 13){ doc.text(ln[0], 31, t - 1.6); doc.setFontSize(7.5); doc.setTextColor(110); doc.text(doc.splitTextToSize(it.sub, 80)[0], 31, t + 2.8); doc.setTextColor(0); doc.setFontSize(10.5); }
    else ln.slice(0, 2).forEach((l, k) => doc.text(l, 31, t - (ln.length > 1 ? 2.5 : 0) + k * 5));
    doc.text(money(it.price), 118, t, {align: 'center'}); doc.text(String(it.qty), 141, t, {align: 'center'}); doc.text(money(it.total), 164, t, {align: 'center'});
  }));
  const tot = (label, val, fill) => row(fill, t => { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(0); doc.text(label, 118, t, {align: 'center'}); doc.text(val, 164, t, {align: 'center'}); }, 13);
  if (d.discAmount > 0){
    tot('TOTAL', 'RS.' + money(d.subtotal), null);
    row(pink, t => { doc.setFont('helvetica', 'italic'); doc.setFontSize(10.5); doc.setTextColor(0); doc.text(d.discLabel, 31, t); if (d.discKind === 'percent') doc.text(d.discValue + '%', 141, t, {align: 'center'}); doc.text(money(d.discAmount), 164, t, {align: 'center'}); });
    y += 8;
  } else y += 6;
  tot('TOTAL', 'RS.' + money(d.total), gray);
  if (d.type === 'invoice' && d.advance > 0){ tot('ADVANCE PAID', 'RS.' + money(d.advance), null); tot('BALANCE DUE', 'RS.' + money(d.balance), gray); }
  if (y > 225){ doc.addPage(); y = 20; }
  y += 14; doc.setFont('helvetica', 'italic'); doc.setFontSize(10); doc.setTextColor(40);
  const nl = doc.splitTextToSize(d.note || S.note, 150); doc.text(nl, 105, y, {align: 'center'}); y += nl.length * 5 + 10;
  if (y > 245){ doc.addPage(); y = 25; }
  doc.setTextColor(0); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  if (S.bank.trim()){ doc.text('PAYMENT DETAILS', 22, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); S.bank.split('\n').filter(Boolean).slice(0, 6).forEach((l, i) => doc.text(l, 22, y + 7 + i * 5)); }
  doc.setFont('times', 'italic'); doc.setFontSize(34); doc.text('Thank You', 118, y + 14); doc.setLineWidth(.5); doc.setDrawColor(0); doc.lines([[18, 5, 40, -5, 58, -7]], 125, y + 19);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.text(S.footer, 105, 284, {align: 'center', charSpace: 0.4});
  return doc;
}
async function docPdf(id){ try { (await makePdf(_docs[id])).save(pdfName(_docs[id])); } catch(e) { alert(e.message); } }
function docWA(id){
  const d = _docs[id], n = waNumber(d.phone); if (!n) return alert('This document has no WhatsApp number.');
  window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(docText(d)), '_blank'); docPdf(id);
}
function docMail(id){
  const d = _docs[id]; if (!d.email) return alert('This document has no email address.');
  window.open('mailto:' + d.email + '?subject=' + encodeURIComponent('Yenora ' + (d.type === 'invoice' ? 'Invoice' : 'Estimate') + ' #' + d.number) + '&body=' + encodeURIComponent(docText(d) + '\n\n(Please attach the PDF that was just downloaded.)')); docPdf(id);
}
async function docShare(id){
  const d = _docs[id];
  try {
    const f = new File([(await makePdf(d)).output('blob')], pdfName(d), {type: 'application/pdf'});
    if (navigator.canShare && navigator.canShare({files: [f]})) await navigator.share({files: [f], title: pdfName(d), text: docText(d)});
    else alert('This browser cannot share files directly. Use Download PDF, then attach it in WhatsApp.');
  } catch(e) { if (e.name !== 'AbortError') alert(e.message); }
}
async function docDel(id){ if (!confirm('Delete this document?')) return; try { const t = _docs[id].type; await Store.del('invoices', id); refreshSaved(t, false); } catch(e) { alert('Could not delete.'); } }

/* ---------- Customer: My Documents ---------- */
async function renderMyDocs(){
  const b = $('#acctBody'); b.innerHTML = '<p class="lead">Loading…</p>';
  try {
    await refreshVerify();
    if (FB() && !me.verified){ b.innerHTML = '<p class="lead" style="margin:0">Please verify your email to see your documents.</p>'; return; }
    const l = (await Store.mine('invoices', me.email)).sort((a, b) => b.created - a.created); l.forEach(d => _docs[d.id] = d);
    b.innerHTML = l.length ? l.map(d => docRow(d, false)).join('') : '<p class="lead" style="margin:0">No estimates or invoices yet.</p>';
  } catch(e) { b.innerHTML = '<p class="auth-msg">Could not load (' + esc(e.code || e.message) + ').</p>'; }
}
