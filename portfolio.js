/* ===== Portfolio albums: watermark + compress on upload, admin manager ===== */
const WM = { src: 'img/watermark.png', opacity: 0.3, scale: 0.4 };   // opacity: 0.1 faint ... 1 solid | scale: watermark width as part of the photo width
const MAX_KB = 500;
let _alb = [], ALB_EDIT = null;
const loadImgEl = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
/* Burn the Yenora watermark into the photo and shrink it under 500 KB */
async function processPhoto(file){
  const url = URL.createObjectURL(file); let img; try { img = await loadImgEl(url); } finally { URL.revokeObjectURL(url); }
  const wm = await loadImgEl(WM.src); let max = 1800, q = .88, c, out = '';
  for (let i = 0; i < 14; i++){
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
    const w = c.width * WM.scale, h = w * wm.naturalHeight / wm.naturalWidth; x.globalAlpha = WM.opacity; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = w * 0.02; x.drawImage(wm, (c.width - w) / 2, (c.height - h) / 2, w, h);
    out = c.toDataURL('image/jpeg', q); if (out.length * 0.75 <= MAX_KB * 1024) break; if (q > .62) q -= .07; else max = Math.round(max * .85);
  }
  const t = document.createElement('canvas'), k2 = 400 / Math.max(c.width, c.height); t.width = Math.round(c.width * k2); t.height = Math.round(c.height * k2); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
  return {src: out, thumb: t.toDataURL('image/jpeg', .7)};
}
async function loadAlbums(){ let l = []; try { l = await Store.list('portfolio'); } catch(e) {} return l.sort((a, b) => (a.created || 0) - (b.created || 0)); }
async function uploadAlbumPhotos(albId, files, msg){
  let n = 0;
  for (const f of files){
    msg.className = 'auth-msg ok'; msg.textContent = `Adding watermark & compressing ${++n}/${files.length}…`;
    try {
      const p = await processPhoto(f); await Store.addSub('portfolio', albId, 'photos', p);
      const a = _alb.find(x => x.id === albId); if (a && !a.cover){ a.cover = p.thumb; await Store.patch('portfolio', albId, {cover: p.thumb}); }
    } catch(e) { msg.className = 'auth-msg'; msg.textContent = 'Upload stopped: ' + (e.name === 'QuotaExceededError' ? 'demo storage full' : (e.code || e.message)); return false; }
  }
  msg.textContent = 'Uploaded ' + files.length + ' photo(s).'; return true;
}
async function renderPortfolioAdmin(){
  const b = $('#acctBody'); b.innerHTML = adminNav('portfolio') + '<p class="lead">Loading…</p>'; _alb = await loadAlbums(); ALB_EDIT = null;
  b.innerHTML = adminNav('portfolio') + `<h4 style="margin-bottom:6px" id="aHead">New album</h4><p class="auth-note" style="margin:0 0 6px">Every photo you add gets the Yenora watermark and is compressed to under ${MAX_KB} KB automatically.</p>
    <div class="fgrid"><div><label>Album title *</label><input id="alTitle" placeholder="e.g. Weddings"></div><div><label>Photos (you can pick many)</label><input id="alFiles" type="file" multiple accept="image/*"></div></div>
    <label>Description</label><textarea id="alDesc" rows="2"></textarea><p class="auth-msg" id="alMsg"></p><div style="display:flex;gap:10px"><button class="btn" onclick="savePortfolioAlbum()">Save album</button><button class="btn ghost" onclick="renderPortfolioAdmin()">Clear</button></div>
    <h4 style="margin:24px 0 10px">Albums (${_alb.length})</h4>${_alb.length ? _alb.map(a => `<div class="order" id="alb-${a.id}"><div class="trow"><div class="mini-av sq">${a.cover ? `<img src="${esc(a.cover)}" alt="">` : '<span>+</span>'}</div><div style="flex:1"><b>${esc(a.title)}</b><br><small>${esc(a.desc || '')}</small></div></div>
      <div class="order-act"><button class="btn ghost sm" onclick="viewAlbum('${a.id}')">Photos</button><label class="btn ghost sm">Add photos<input type="file" multiple accept="image/*" hidden onchange="addAlbumPhotos('${a.id}',this)"></label><button class="btn ghost sm" onclick="editAlbum('${a.id}')">Edit</button><button class="btn ghost sm" onclick="delAlbum('${a.id}')">Delete</button></div><p class="auth-msg" id="am-${a.id}"></p><div class="pgrid" id="ap-${a.id}"></div></div>`).join('') : '<p class="lead" style="margin:0">No albums yet. Create your first album above.</p>'}`;
}
function editAlbum(id){ const a = _alb.find(x => x.id === id); ALB_EDIT = a; $('#aHead').textContent = 'Edit album'; $('#alTitle').value = a.title; $('#alDesc').value = a.desc || ''; $('#aHead').scrollIntoView({behavior: 'smooth'}); }
async function savePortfolioAlbum(){
  const m = $('#alMsg'); m.className = 'auth-msg'; const title = $('#alTitle').value.trim(); if (!title) return m.textContent = 'Enter an album title.';
  const files = [...$('#alFiles').files];
  try {
    let id; if (ALB_EDIT){ id = ALB_EDIT.id; await Store.patch('portfolio', id, {title, desc: $('#alDesc').value.trim()}); }
    else { id = await Store.add('portfolio', {title, desc: $('#alDesc').value.trim(), cover: ''}); _alb.push({id, title, cover: ''}); }
    if (files.length) await uploadAlbumPhotos(id, files, m);
    toast('Album saved'); renderPortfolioAdmin();
  } catch(e) { m.textContent = 'Could not save (' + (e.code || e.message) + ').'; }
}
async function addAlbumPhotos(id, inp){ const files = [...inp.files]; if (files.length && await uploadAlbumPhotos(id, files, $('#am-' + id))){ toast('Photos uploaded'); viewAlbum(id); } }
async function viewAlbum(id){
  const g = $('#ap-' + id); g.innerHTML = '<small>Loading…</small>';
  try { const l = await Store.listSub('portfolio', id, 'photos'); g.innerHTML = l.length ? l.map(p => `<div class="pcell"><img src="${esc(p.thumb)}" alt=""><button class="x" onclick="delAlbumPhoto('${id}','${p.id}')" aria-label="Delete photo">&times;</button></div>`).join('') : '<small>No photos yet.</small>'; }
  catch(e) { g.innerHTML = '<small>Could not load photos.</small>'; }
}
async function delAlbumPhoto(id, pid){ if (!confirm('Delete this photo?')) return; try { await Store.delSub('portfolio', id, 'photos', pid); toast('Photo deleted'); viewAlbum(id); } catch(e) { toast('Could not delete', 'err'); } }
async function delAlbum(id){
  if (!confirm('Delete this whole album and its photos?')) return;
  try { const l = await Store.listSub('portfolio', id, 'photos'); for (const p of l) await Store.delSub('portfolio', id, 'photos', p.id); await Store.del('portfolio', id); toast('Album deleted'); renderPortfolioAdmin(); } catch(e) { toast('Could not delete', 'err'); }
}
