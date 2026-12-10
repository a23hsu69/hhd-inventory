// Support tickets and FAQs for HHD Inventory (Express + SQLite).
// Mount once in server.js, after your auth helper exists and before any /api catch-all:
//   require('./tickets')(app, { db, auth });
//   db   : better-sqlite3 or node:sqlite database (uses exec / prepare / run / get / all)
//   auth : auth(minLevel) -> Express middleware that answers 401/403 JSON itself and sets
//          req.user = { user, level }  (or { username, role }). Roles: viewer 1 ... superadmin 5.
const LV = { viewer: 1, operator: 2, supervisor: 3, manager: 4, superadmin: 5 };
const STATUS = { open: 'Open', in_progress: 'In progress', waiting: 'Waiting on you', resolved: 'Resolved', closed: 'Closed' };
const CATS = ['crash', 'bug', 'hardware', 'other'], SEV = ['low', 'normal', 'high'];
const clip = (s, n) => String(s ?? '').trim().slice(0, n), now = () => new Date().toISOString(), tcode = id => 'TKT-' + String(id).padStart(4, '0');
const SEED = [
  ['Scanning', 'Tag reads are not appearing', 'Open Scan and keep the Tag chip selected. The reader must type into the app and end each read with Enter (Zebra: DataWedge keystroke output with Send ENTER key. Chainway: Keyboard Emulator, Process mode Keyboard input, End mark Enter). If you edited Quantity or Location, tap the Tag chip to give the reader focus back.'],
  ['Scanning', 'The camera barcode scanner will not open', 'The camera scanner needs Google Play services, which some handhelds do not have. Use the built-in hardware scanner or type the code instead.'],
  ['Scanning', 'A code asks me to create a new item', 'The server does not know that code yet. Enter a name (and colour or size) to create it. If the code is on an open manifest, the name is filled in automatically.'],
  ['Devices', 'My scans say the device is pending or blocked', 'A manager must approve the device in the web app (Devices). Scans from a pending or blocked device are not stored. A manager or superadmin making the first scan approves the device automatically.'],
  ['Offline', 'What happens to scans without a connection?', 'They are saved on the device and upload automatically when the connection returns. Open Offline queue to see them, or tap Sync to send them now.'],
  ['Account', 'I was asked to sign in again', 'Sessions last 12 hours. Sign in again with your password and carry on. Scans saved offline are kept.'],
  ['Support', 'How do I report a crash, bug or hardware problem?', 'Open FAQs and support, tap Report, choose the type, describe the problem and submit. Follow its status under My tickets and reply there.']];

module.exports = function tickets(app, { db, auth }) {
  if (!db || !auth) throw new Error('tickets: pass { db, auth }');
  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, title TEXT NOT NULL, description TEXT DEFAULT '',
      severity TEXT DEFAULT 'normal', status TEXT DEFAULT 'open', created_by TEXT NOT NULL, assigned_to TEXT DEFAULT '', meta TEXT DEFAULT '{}',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, client_id TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS ticket_events(id INTEGER PRIMARY KEY AUTOINCREMENT, ticket_id INTEGER NOT NULL, kind TEXT NOT NULL, author TEXT NOT NULL, body TEXT DEFAULT '', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS faqs(id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT DEFAULT 'General', question TEXT NOT NULL, answer TEXT NOT NULL,
      sort INTEGER DEFAULT 100, published INTEGER DEFAULT 1, created_at TEXT, updated_at TEXT);
    CREATE INDEX IF NOT EXISTS ticket_events_t ON ticket_events(ticket_id);`);
  if (!db.prepare('SELECT COUNT(*) AS n FROM faqs').get().n) {
    const ins = db.prepare('INSERT INTO faqs (category,question,answer,sort,published,created_at,updated_at) VALUES (?,?,?,?,1,?,?)'), t = now();
    SEED.forEach(([c, q, a], i) => ins.run(c, q, a, (i + 1) * 10, t, t));
  }
  const json = (req, res, next) => req.body !== undefined ? next() : require('express').json({ limit: '300kb' })(req, res, next);
  const me = req => { const u = req.user || {}; return { name: String(u.user || u.username || u.name || ''), level: Number(u.level ?? LV[u.role] ?? 0) } };
  const fail = (res, c, error) => res.status(c).json({ error });
  const view = t => ({ ...t, code: tcode(t.id), meta: JSON.parse(t.meta || '{}') });
  const get = id => db.prepare('SELECT * FROM tickets WHERE id = ?').get(Number(id));
  const event = (id, kind, author, body) => db.prepare('INSERT INTO ticket_events (ticket_id,kind,author,body,created_at) VALUES (?,?,?,?,?)').run(id, kind, author, body, now());
  const may = (t, u) => t.created_by === u.name || u.level >= 3;

  // ---- tickets ----
  app.get('/api/tickets', auth(1), (req, res) => {
    const u = me(req), where = [], args = [];
    if (!(u.level >= 3 && req.query.mine !== '1')) { where.push('t.created_by = ?'); args.push(u.name) }   // staff see all; "mine=1" narrows staff to their own
    if (STATUS[req.query.status]) { where.push('t.status = ?'); args.push(req.query.status) }
    const q = clip(req.query.q, 60).toLowerCase(); if (q) { where.push('(LOWER(t.title) LIKE ? OR LOWER(t.created_by) LIKE ? OR LOWER(t.description) LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`) }
    res.json(db.prepare(`SELECT t.*, (SELECT COUNT(*) FROM ticket_events e WHERE e.ticket_id = t.id AND e.kind = 'comment') AS comments FROM tickets t
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY t.updated_at DESC LIMIT 500`).all(...args).map(view));
  });
  app.post('/api/tickets', auth(1), json, (req, res) => {
    const u = me(req), b = req.body || {}, title = clip(b.title, 120), desc = clip(b.description, 4000), cid = clip(b.client_id, 80);
    if (title.length < 3) return fail(res, 400, 'Add a short title.');
    if (!desc) return fail(res, 400, 'Describe what happened.');
    if (cid) { const ex = db.prepare('SELECT * FROM tickets WHERE client_id = ?').get(cid); if (ex) return res.json(view(ex)) }   // a retried offline ticket is not duplicated
    const meta = {}; ['device', 'device_code', 'app_version', 'build', 'os', 'model', 'server', 'area', 'queue'].forEach(k => { if (b[k] !== undefined && b[k] !== '') meta[k] = clip(b[k], 120) });
    meta.errors = Array.isArray(b.errors) ? b.errors.slice(-20).map(e => ({ t: clip(e?.t, 30), m: clip(e?.m, 300) })) : [];
    const t = now(), r = db.prepare('INSERT INTO tickets (category,title,description,severity,status,created_by,meta,created_at,updated_at,client_id) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .run(CATS.includes(b.category) ? b.category : 'other', title, desc, SEV.includes(b.severity) ? b.severity : 'normal', 'open', u.name, JSON.stringify(meta), t, t, cid || null);
    const id = Number(r.lastInsertRowid); event(id, 'created', u.name, 'Ticket created');
    res.status(201).json(view(get(id)));
  });
  app.get('/api/tickets/:id', auth(1), (req, res) => {
    const t = get(req.params.id), u = me(req); if (!t) return fail(res, 404, 'Ticket not found'); if (!may(t, u)) return fail(res, 403, 'This is not your ticket');
    res.json({ ...view(t), events: db.prepare('SELECT id,kind,author,body,created_at FROM ticket_events WHERE ticket_id = ? ORDER BY id').all(t.id) });
  });
  app.post('/api/tickets/:id/comments', auth(1), json, (req, res) => {
    const t = get(req.params.id), u = me(req), body = clip(req.body?.body, 2000);
    if (!t) return fail(res, 404, 'Ticket not found'); if (!may(t, u)) return fail(res, 403, 'This is not your ticket'); if (!body) return fail(res, 400, 'Write a reply.');
    event(t.id, 'comment', u.name, body); let status = t.status;
    if (t.created_by === u.name && ['waiting', 'resolved', 'closed'].includes(t.status)) { status = 'open'; event(t.id, 'status', u.name, `Status: ${STATUS[t.status]} to Open`) }   // the reporter replying reopens it
    db.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?').run(status, now(), t.id);
    res.status(201).json({ ok: true, status });
  });
  app.put('/api/tickets/:id', auth(1), json, (req, res) => {
    const t = get(req.params.id), u = me(req), b = req.body || {}, staff = u.level >= 3;
    if (!t) return fail(res, 404, 'Ticket not found'); if (!may(t, u)) return fail(res, 403, 'This is not your ticket');
    let { status, assigned_to: to, severity: sev } = t;
    if (b.status !== undefined && b.status !== status) {
      if (!STATUS[b.status]) return fail(res, 400, 'Unknown status');
      if (!staff && !(['open', 'closed'].includes(b.status))) return fail(res, 403, 'Only support staff can set that status');
      event(t.id, 'status', u.name, `Status: ${STATUS[status]} to ${STATUS[b.status]}`); status = b.status;
    }
    if (staff && b.assigned_to !== undefined && clip(b.assigned_to, 60) !== to) { to = clip(b.assigned_to, 60); event(t.id, 'assign', u.name, to ? `Assigned to ${to}` : 'Unassigned') }
    if (staff && SEV.includes(b.severity) && b.severity !== sev) { event(t.id, 'severity', u.name, `Severity: ${sev} to ${b.severity}`); sev = b.severity }
    db.prepare('UPDATE tickets SET status = ?, assigned_to = ?, severity = ?, updated_at = ? WHERE id = ?').run(status, to, sev, now(), t.id);
    res.json(view(get(t.id)));
  });

  // ---- FAQs ----
  const faq = b => { b = b || {}; const f = { category: clip(b.category, 40) || 'General', question: clip(b.question, 200), answer: clip(b.answer, 4000),
    sort: Number.isFinite(+b.sort) && b.sort !== '' && b.sort != null ? Math.round(+b.sort) : 100, published: [false, 0, '0'].includes(b.published) ? 0 : 1 };
    return !f.question || !f.answer ? { error: 'A question and an answer are needed.' } : f };
  app.get('/api/faqs', auth(1), (req, res) => {
    const all = me(req).level >= 4 && req.query.all === '1';
    res.json(db.prepare(`SELECT id,category,question,answer,sort,published FROM faqs ${all ? '' : 'WHERE published = 1'} ORDER BY category, sort, id`).all());
  });
  app.post('/api/faqs', auth(4), json, (req, res) => {
    const f = faq(req.body); if (f.error) return fail(res, 400, f.error); const t = now();
    const r = db.prepare('INSERT INTO faqs (category,question,answer,sort,published,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(f.category, f.question, f.answer, f.sort, f.published, t, t);
    res.status(201).json({ id: Number(r.lastInsertRowid) });
  });
  app.put('/api/faqs/:id', auth(4), json, (req, res) => {
    const f = faq(req.body); if (f.error) return fail(res, 400, f.error);
    const r = db.prepare('UPDATE faqs SET category=?, question=?, answer=?, sort=?, published=?, updated_at=? WHERE id=?').run(f.category, f.question, f.answer, f.sort, f.published, now(), Number(req.params.id));
    r.changes ? res.json({ ok: true }) : fail(res, 404, 'FAQ not found');
  });
  app.delete('/api/faqs/:id', auth(4), (req, res) => {
    const r = db.prepare('DELETE FROM faqs WHERE id = ?').run(Number(req.params.id)); r.changes ? res.json({ ok: true }) : fail(res, 404, 'FAQ not found');
  });
};
