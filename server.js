const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data', 'memories.json');
const PHOTOS = path.join(__dirname, 'public', 'photos');
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };

fs.mkdirSync(PHOTOS, { recursive: true });

const save = (d) => fs.writeFileSync(DATA, JSON.stringify(d, null, 2));
function load() {
  const d = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  let changed = false;
  d.memories.forEach((m) => { if (!m.id) { m.id = crypto.randomUUID(); changed = true; } });
  if (!d.about) { d.about = { names: '', since: '', story: '' }; changed = true; }
  if (changed) save(d);
  return d;
}

const upload = multer({
  storage: multer.diskStorage({
    destination: PHOTOS,
    filename: (req, f, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(3).toString('hex')}${EXT[f.mimetype]}`)
  }),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(null, !!EXT[f.mimetype])
});

app.use(express.json());
app.use('/photos', express.static(PHOTOS, { maxAge: '7d' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/data', (req, res) => res.json(load()));

app.post('/api/memories', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Pilih foto berformat JPG, PNG, WEBP, atau GIF (maks 20 MB).' });
  const d = load();
  const date = DATE.test(req.body.date) ? req.body.date : new Date().toISOString().slice(0, 10);
  const caption = String(req.body.caption || '').trim().slice(0, 200);
  d.memories.push({ id: crypto.randomUUID(), photo: req.file.filename, date, caption });
  if (!d.cover) d.cover = req.file.filename;
  save(d);
  res.json(d);
});

app.delete('/api/memories/:id', (req, res) => {
  const d = load();
  const m = d.memories.find((x) => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  d.memories = d.memories.filter((x) => x !== m);
  fs.unlink(path.join(PHOTOS, path.basename(m.photo)), () => {});
  if (d.cover === m.photo) d.cover = d.memories.length ? d.memories[d.memories.length - 1].photo : '';
  save(d);
  res.json(d);
});

app.put('/api/settings', (req, res) => {
  const d = load(), b = req.body || {};
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : null);
  const title = s(b.title, 60), subtitle = s(b.subtitle, 140);
  if (title) d.title = title;
  if (subtitle !== null) d.subtitle = subtitle;
  if (typeof b.cover === 'string' && d.memories.some((m) => m.photo === b.cover)) d.cover = b.cover;
  if (b.about && typeof b.about === 'object') {
    const names = s(b.about.names, 80), story = s(b.about.story, 2000);
    if (names !== null) d.about.names = names;
    if (story !== null) d.about.story = story;
    if (typeof b.about.since === 'string' && (b.about.since === '' || DATE.test(b.about.since))) d.about.since = b.about.since;
  }
  save(d);
  res.json(d);
});

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));

app.listen(PORT, () => console.log(`Buka http://localhost:${PORT}`));
