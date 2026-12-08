const STATIC = false; // diubah jadi true oleh "npm run build"
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fd = (s) => fmt.format(new Date(s));
let D, list = [], groups = [], lbItems = [], cur = 0;

async function api(url, opt) {
  const r = await fetch(url, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Terjadi kesalahan.');
  return j;
}
async function load() {
  D = STATIC ? await (await fetch('data.json')).json() : await api('/api/data');
  list = [...D.memories].sort((a, b) => a.date.localeCompare(b.date));
  $('#brand').textContent = D.title;
  document.title = D.title;
}
async function run(fn) {
  try { await fn(); await load(); view(); } catch (e) { alert(e.message); }
}

/* ---------- halaman ---------- */
function pgHome() {
  const n = list.length;
  const days = n ? Math.round((new Date(list[n - 1].date) - new Date(list[0].date)) / 864e5) + 1 : 0;
  const cover = list.some((m) => m.photo === D.cover) ? D.cover : n ? list[n - 1].photo : '';
  const latest = list.slice(-4).reverse();
  $('#view').innerHTML = `
    <header class="hero">
      <div class="hero-text">
        <h1>${esc(D.title)}</h1>
        <p>${esc(D.subtitle)}</p>
        <p class="count">${n ? `${n} foto dalam ${days} hari, mulai ${fd(list[0].date)}.` : 'Belum ada foto.'}</p>
        <a class="btn" href="#/momen">${n ? 'Lihat semua momen' : 'Tambah foto pertama'}</a>
      </div>
      <div class="hero-photo">${cover ? `<img src="photos/${esc(cover)}" alt="Foto sampul">` : ''}</div>
    </header>
    ${n ? `<section class="strip"><h2>Terbaru</h2><div class="thumbs">${latest.map((m) =>
      `<button class="thumb" data-id="${m.id}" aria-label="Perbesar foto ${fd(m.date)}"><img src="photos/${esc(m.photo)}" alt="${esc(m.caption)}"></button>`).join('')}</div></section>` : ''}`;
}

function groupByDate() {
  const g = [];
  for (const m of list) {
    const last = g[g.length - 1];
    if (last && last.date === m.date) last.items.push(m); else g.push({ date: m.date, items: [m] });
  }
  return g;
}
const bg = (m) => `url('${esc(encodeURI('photos/' + m.photo))}')`;

function pgMomen() {
  groups = groupByDate();
  $('#view').innerHTML = `<div class="bar"><h2>Momen</h2><button class="btn" id="addbtn">+ Tambah foto</button></div>` +
    (groups.length ? `<ol class="trail">${groups.map((g, i) => {
      const top = g.items[0], n = g.items.length;
      return `<li class="item"><div class="card" data-speed="${(i % 3 + 1) * 0.02}">
        <div class="stack">
          ${n > 1 ? `<span class="under u1" style="background-image:${bg(g.items[1])}"></span>` : ''}
          ${n > 2 ? `<span class="under u2" style="background-image:${bg(g.items[2])}"></span>` : ''}
          <button class="photo" data-g="${i}" aria-label="Buka ${n} foto tanggal ${fd(g.date)}"><img src="photos/${esc(top.photo)}" alt="${esc(top.caption)}" loading="lazy"></button>
          ${n > 1 ? `<span class="badge">${n} foto</span>` : ''}
        </div>
        <time datetime="${g.date}">${fd(g.date)}</time>
        <p>${esc(top.caption)}</p>
      </div></li>`;
    }).join('')}</ol>` : `<p class="empty">Belum ada momen. Klik “Tambah foto” untuk mulai.</p>`);
}

function pgAbout() {
  const a = D.about;
  let since = '<p class="since">Tanggal jadian belum diisi.</p>';
  if (a.since) {
    const d = Math.floor((Date.now() - new Date(a.since)) / 864e5);
    since = d >= 0 ? `<div class="days"><b>${d}</b> hari bersama</div><p class="since">Sejak ${fd(a.since)}</p>` : `<p class="since">Mulai ${fd(a.since)}</p>`;
  }
  $('#view').innerHTML = `
    <section class="about">
      <h2>${esc(a.names || 'Tentang kita')}</h2>
      ${since}
      <p class="story">${a.story ? esc(a.story) : 'Belum ada cerita. Klik Ubah untuk menulis.'}</p>
      <button class="btn" id="editbtn">Ubah</button>
      <form id="aform" hidden>
        <label>Nama berdua<input name="names" value="${esc(a.names)}" maxlength="80" placeholder="Contoh: Aku &amp; Kamu"></label>
        <label>Tanggal jadian<input type="date" name="since" value="${esc(a.since)}"></label>
        <label>Cerita kita<textarea name="story" rows="6" maxlength="2000">${esc(a.story)}</textarea></label>
        <label>Judul beranda<input name="title" value="${esc(D.title)}" maxlength="60" required></label>
        <label>Kalimat di beranda<input name="subtitle" value="${esc(D.subtitle)}" maxlength="140"></label>
        <div class="row"><button type="button" class="btn ghost" id="cancel">Batal</button><button class="btn">Simpan</button></div>
      </form>
    </section>`;
}

function view() {
  const r = location.hash.replace('#/', '');
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === r));
  ({ momen: pgMomen, about: pgAbout }[r] || pgHome)();
  if (STATIC) document.querySelectorAll('#addbtn,#editbtn,#aform,.del').forEach((n) => n.remove());
  requestAnimationFrame(tick);
}
function route() { view(); scrollTo(0, 0); }

/* foto bergeser pelan saat scroll */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function tick() {
  if (calm) return;
  const mid = innerHeight / 2;
  for (const c of document.querySelectorAll('.card')) {
    const r = c.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) continue;
    c.firstElementChild.style.transform = `translateY(${((r.top + r.height / 2 - mid) * c.dataset.speed).toFixed(1)}px)`;
  }
}
addEventListener('scroll', () => requestAnimationFrame(tick), { passive: true });

/* ---------- lightbox ---------- */
function show(i) {
  const n = lbItems.length;
  cur = (i + n) % n;
  const m = lbItems[cur];
  $('#lb-img').src = 'photos/' + m.photo;
  $('#lb-img').alt = m.caption;
  $('#lb-cap').textContent = `${fd(m.date)}${n > 1 ? ` (${cur + 1} dari ${n})` : ''}. ${m.caption}`;
  $('#setcover').hidden = STATIC || D.cover === m.photo;
  $('#delbtn').hidden = STATIC;
  document.querySelectorAll('.lb-nav').forEach((b) => (b.hidden = n < 2));
}
function openLb(items, i = 0) {
  if (!items.length || i < 0) return;
  lbItems = items; show(i); $('#lb').hidden = false; document.body.style.overflow = 'hidden';
}
function closeLb() { $('#lb').hidden = true; document.body.style.overflow = ''; }

addEventListener('keydown', (e) => {
  if ($('#lb').hidden) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') show(cur - 1);
  if (e.key === 'ArrowRight') show(cur + 1);
});

/* ---------- aksi ---------- */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('#lb')) {
    if (t.closest('.lb-close') || t === $('#lb')) closeLb();
    else if (t.closest('.prev')) show(cur - 1);
    else if (t.closest('.next')) show(cur + 1);
    else if (t.closest('#delbtn')) { if (confirm('Hapus foto ini? Fotonya akan terhapus permanen.')) run(async () => { await api('/api/memories/' + lbItems[cur].id, { method: 'DELETE' }); closeLb(); }); }
    else if (t.closest('#setcover')) run(async () => { await api('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cover: lbItems[cur].photo }) }); $('#setcover').hidden = true; });
    return;
  }
  const open = t.closest('[data-id]');
  if (open) return openLb(list, list.findIndex((m) => m.id === open.dataset.id));
  const grp = t.closest('[data-g]');
  if (grp) return openLb(groups[+grp.dataset.g].items);
  if (t.closest('#addbtn')) { $('#adderr').textContent = ''; $('#addform').date.value = today(); $('#add').showModal(); }
  if (t.closest('#addcancel')) $('#add').close();
  if (t.closest('#editbtn')) { $('#aform').hidden = false; $('#editbtn').hidden = true; }
  if (t.closest('#cancel')) view();
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'addform') {
    const btn = f.querySelector('[type=submit]');
    btn.disabled = true; btn.textContent = 'Menyimpan…';
    try {
      await api('/api/memories', { method: 'POST', body: new FormData(f) });
      f.reset(); $('#add').close(); await load(); view();
    } catch (err) { $('#adderr').textContent = err.message; }
    btn.disabled = false; btn.textContent = 'Simpan';
  }
  if (f.id === 'aform') {
    const v = Object.fromEntries(new FormData(f));
    run(() => api('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: v.title, subtitle: v.subtitle, about: { names: v.names, since: v.since, story: v.story } }) }));
  }
});

/* ---------- musik ---------- */
const bgm = $('#bgm'), mbtn = $('#music'), mlabel = $('#mlabel');
bgm.volume = 0.7;
function syncMusic() {
  const on = !bgm.paused;
  mbtn.classList.toggle('on', on);
  mbtn.setAttribute('aria-label', on ? 'Jeda musik' : 'Putar musik');
}
mbtn.addEventListener('click', () => {
  if (!bgm.paused) return bgm.pause();
  bgm.play().catch(() => {
    mlabel.textContent = 'File lagu belum ada';
    setTimeout(() => (mlabel.textContent = 'About You'), 3000);
  });
});
bgm.addEventListener('play', syncMusic);
bgm.addEventListener('pause', syncMusic);

addEventListener('hashchange', route);
load().then(route);
