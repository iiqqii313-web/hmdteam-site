#!/usr/bin/env node
/*
 * HmdTeam — Zero-dependency Node.js server (Node 18+).
 * Serves ./public and provides a small JSON API:
 *  - one-time access codes (each code works once, then expires)
 *  - user sessions, location sharing, admin block / unlock / kick
 *  - owner admin account (@MIEIZ)
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';
const OWNER_USERNAME = 'MIEIZ';

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- helpers ----------
const now = () => Date.now();
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const randHex = (n) => crypto.randomBytes(n).toString('hex');

function scryptHash(password, salt) {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(String(password), s, 64).toString('hex');
  return { salt: s, hash: h };
}
function scryptVerify(password, salt, hash) {
  const h = crypto.scryptSync(String(password), salt, 64).toString('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(hash, 'hex'));
  } catch { return false; }
}

function generateCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = () => Array.from(crypto.randomBytes(4)).map((b) => alphabet[b % alphabet.length]).join('');
  return `HMD-${part()}-${part()}-${part()}`;
}

// ---------- database ----------
let db = loadDb();
function loadDb() {
  if (fs.existsSync(DB_FILE)) {
    try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch (e) { console.error('db read failed, starting fresh:', e.message); }
  }
  const initialPass = process.env.ADMIN_PASSWORD || ('Hmd-' + randHex(4));
  const { salt, hash } = scryptHash(initialPass);
  const fresh = {
    admin: { username: OWNER_USERNAME, salt, hash, createdAt: now() },
    codes: [],
    users: [],
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(fresh, null, 2));
  fs.writeFileSync(path.join(DATA_DIR, 'ADMIN_PASSWORD.txt'), initialPass + '\n', { mode: 0o600 });
  console.log('Initialized. Admin username:', OWNER_USERNAME, '| admin password:', initialPass);
  console.log('(saved to data/ADMIN_PASSWORD.txt — change it after first login)');
  return fresh;
}
function saveDb() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// ---------- http helpers ----------
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  raw.split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function setCookie(res, name, value, maxAgeSec, clear) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', 'SameSite=Strict'];
  if (clear) parts.push('Max-Age=0');
  else if (maxAgeSec) parts.push(`Max-Age=${maxAgeSec}`);
  res.setHeader('Set-Cookie', [...(res.getSetCookie ? res.getSetCookie() : []), parts.join('; ')]);
}
function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}
function readBody(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('bad_json')); }
    });
    req.on('error', reject);
  });
}

// ---------- rate limiting ----------
const attempts = new Map();
function rateLimited(key, max = 15, windowMs = 10 * 60 * 1000) {
  const t = now();
  const arr = (attempts.get(key) || []).filter((x) => t - x < windowMs);
  if (arr.length >= max) { attempts.set(key, arr); return true; }
  arr.push(t); attempts.set(key, arr);
  return false;
}
function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' && fwd.split(',')[0].trim()) || req.socket.remoteAddress || 'unknown';
}

// ---------- sessions ----------
function currentUser(req) {
  const c = parseCookies(req);
  if (!c.hmd_sess) return null;
  const h = sha256(c.hmd_sess);
  return db.users.find((u) => u.tokenHash === h) || null;
}
function isAdmin(req) {
  const c = parseCookies(req);
  return !!(c.hmd_admin && db.admin && c.hmd_admin === sha256('admin:' + db.admin.hash + ':' + db.admin.salt));
}
const adminCookieValue = () => sha256('admin:' + db.admin.hash + ':' + db.admin.salt);

// ---------- API ----------
async function handleApi(req, res, url) {
  const route = `${req.method} ${url.pathname}`;

  // ---- public ----
  if (route === 'POST /api/login') {
    if (rateLimited('login:' + clientIp(req))) return json(res, 429, { error: 'rate_limited' });
    const body = await readBody(req);
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) return json(res, 400, { error: 'code_required' });
    const rec = db.codes.find((c) => c.code === code);
    if (!rec) return json(res, 401, { error: 'invalid_code' });
    if (rec.usedAt) return json(res, 401, { error: 'code_used' });

    const token = randHex(32);
    const user = {
      id: 'u_' + randHex(6),
      code,
      name: String(body.name || '').slice(0, 60) || 'Player',
      lang: String(body.lang || 'ar').slice(0, 5),
      createdAt: now(),
      lastSeen: now(),
      status: 'active',
      tokenHash: sha256(token),
      ip: clientIp(req),
      location: null,
    };
    rec.usedAt = now();
    rec.usedBy = user.id;
    db.users.push(user);
    saveDb();
    setCookie(res, 'hmd_sess', token, 60 * 60 * 24 * 30);
    return json(res, 200, { ok: true, user: publicUser(user) });
  }

  if (route === 'GET /api/me') {
    const u = currentUser(req);
    if (!u) return json(res, 401, { error: 'unauthorized' });
    u.lastSeen = now(); saveDb();
    if (u.status === 'blocked') return json(res, 403, { error: 'blocked' });
    return json(res, 200, { user: publicUser(u) });
  }

  if (route === 'POST /api/me/location') {
    const u = currentUser(req);
    if (!u) return json(res, 401, { error: 'unauthorized' });
    if (u.status === 'blocked') return json(res, 403, { error: 'blocked' });
    const b = await readBody(req);
    const lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.acc) || 0;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json(res, 400, { error: 'bad_location' });
    u.location = { lat, lng, acc: Math.round(acc), at: now() };
    u.lastSeen = now();
    saveDb();
    return json(res, 200, { ok: true, location: u.location });
  }

  if (route === 'POST /api/me/heartbeat') {
    const u = currentUser(req);
    if (!u) return json(res, 401, { error: 'unauthorized' });
    if (u.status === 'blocked') return json(res, 403, { error: 'blocked' });
    u.lastSeen = now(); saveDb();
    return json(res, 200, { ok: true });
  }

  if (route === 'POST /api/me/logout') {
    const u = currentUser(req);
    if (u) { u.tokenHash = null; saveDb(); }
    setCookie(res, 'hmd_sess', '', 0, true);
    return json(res, 200, { ok: true });
  }

  // ---- aim trainer ----
  if (route === 'POST /api/me/score') {
    const u = currentUser(req);
    if (!u) return json(res, 401, { error: 'unauthorized' });
    if (u.status === 'blocked') return json(res, 403, { error: 'blocked' });
    const b = await readBody(req);
    const clampInt = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const score = clampInt(b.score, 100000);
    const hits = clampInt(b.hits, 100000);
    const shots = clampInt(b.shots, 100000);
    const prevBest = u.bestScore || 0;
    u.gamesPlayed = (u.gamesPlayed || 0) + 1;
    if (score > prevBest) u.bestScore = score;
    u.lastSeen = now();
    saveDb();
    return json(res, 200, {
      ok: true,
      score,
      bestScore: u.bestScore || 0,
      newRecord: score > prevBest,
      gamesPlayed: u.gamesPlayed,
      accuracy: shots ? Math.min(100, Math.round((hits / shots) * 100)) : 0,
    });
  }

  if (route === 'GET /api/leaderboard') {
    const u = currentUser(req);
    if (!u) return json(res, 401, { error: 'unauthorized' });
    if (u.status === 'blocked') return json(res, 403, { error: 'blocked' });
    const top = db.users
      .filter((x) => x.status === 'active' && (x.bestScore || 0) > 0)
      .sort((a, b) => (b.bestScore || 0) - (a.bestScore || 0) || (b.gamesPlayed || 0) - (a.gamesPlayed || 0))
      .slice(0, 10)
      .map((x) => ({ name: x.name || 'Player', bestScore: x.bestScore || 0, gamesPlayed: x.gamesPlayed || 0, me: x.id === u.id }));
    return json(res, 200, { top });
  }

  // ---- admin ----
  if (route === 'POST /api/admin/login') {
    if (rateLimited('admin:' + clientIp(req), 10)) return json(res, 429, { error: 'rate_limited' });
    const b = await readBody(req);
    const user = String(b.username || '').trim();
    const pass = String(b.password || '');
    if (user.toLowerCase() !== db.admin.username.toLowerCase() || !scryptVerify(pass, db.admin.salt, db.admin.hash)) {
      return json(res, 401, { error: 'bad_credentials' });
    }
    setCookie(res, 'hmd_admin', adminCookieValue(), 60 * 60 * 24 * 7);
    return json(res, 200, { ok: true });
  }

  if (route === 'POST /api/admin/logout') {
    setCookie(res, 'hmd_admin', '', 0, true);
    return json(res, 200, { ok: true });
  }

  if (route === 'GET /api/admin/overview') {
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    return json(res, 200, {
      username: db.admin.username,
      codes: db.codes.map((c) => ({ code: c.code, createdAt: c.createdAt, usedAt: c.usedAt || null, usedBy: c.usedBy || null, revoked: !!c.revoked })),
      users: db.users.map(adminUser),
      stats: {
        codesTotal: db.codes.length,
        codesUsed: db.codes.filter((c) => c.usedAt).length,
        codesUnused: db.codes.filter((c) => !c.usedAt && !c.revoked).length,
        users: db.users.length,
        blocked: db.users.filter((u) => u.status === 'blocked').length,
        online: db.users.filter((u) => u.status === 'active' && u.tokenHash && now() - u.lastSeen < 2 * 60 * 1000).length,
      },
    });
  }

  if (route === 'POST /api/admin/codes') {
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    const b = await readBody(req);
    const count = Math.max(1, Math.min(50, Number(b.count) || 1));
    const created = [];
    for (let i = 0; i < count; i++) {
      let code;
      do { code = generateCode(); } while (db.codes.some((c) => c.code === code));
      const rec = { code, createdAt: now(), usedAt: null, usedBy: null, revoked: false };
      db.codes.push(rec);
      created.push(rec.code);
    }
    saveDb();
    return json(res, 200, { ok: true, codes: created });
  }

  if (route === 'POST /api/admin/codes/revoke') {
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    const b = await readBody(req);
    const rec = db.codes.find((c) => c.code === String(b.code || '').toUpperCase());
    if (!rec) return json(res, 404, { error: 'not_found' });
    if (rec.usedAt) return json(res, 400, { error: 'already_used' });
    rec.revoked = true; saveDb();
    return json(res, 200, { ok: true });
  }

  if (route.startsWith('POST /api/admin/users/')) {
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    const action = url.pathname.split('/').pop();
    const b = await readBody(req);
    const u = db.users.find((x) => x.id === b.id);
    if (!u) return json(res, 404, { error: 'not_found' });
    if (action === 'block') { u.status = 'blocked'; u.tokenHash = null; saveDb(); return json(res, 200, { ok: true }); }
    if (action === 'unblock') { u.status = 'active'; saveDb(); return json(res, 200, { ok: true }); }
    if (action === 'kick') { if (u.status !== 'blocked') u.tokenHash = null; saveDb(); return json(res, 200, { ok: true }); }
    if (action === 'delete') { db.users = db.users.filter((x) => x.id !== u.id); saveDb(); return json(res, 200, { ok: true }); }
    return json(res, 400, { error: 'unknown_action' });
  }

  if (route === 'POST /api/admin/password') {
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    const b = await readBody(req);
    const newPass = String(b.password || '');
    if (newPass.length < 8) return json(res, 400, { error: 'weak_password' });
    const { salt, hash } = scryptHash(newPass);
    db.admin.salt = salt; db.admin.hash = hash;
    saveDb();
    setCookie(res, 'hmd_admin', adminCookieValue(), 60 * 60 * 24 * 7);
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'not_found' });
}

function publicUser(u) {
  return { id: u.id, name: u.name, lang: u.lang, createdAt: u.createdAt, status: u.status, location: u.location, bestScore: u.bestScore || 0, gamesPlayed: u.gamesPlayed || 0 };
}
function adminUser(u) {
  return { id: u.id, name: u.name, code: u.code, lang: u.lang, createdAt: u.createdAt, lastSeen: u.lastSeen, status: u.status, ip: u.ip, online: u.status === 'active' && !!u.tokenHash && now() - u.lastSeen < 2 * 60 * 1000, location: u.location, bestScore: u.bestScore || 0, gamesPlayed: u.gamesPlayed || 0 };
}

// ---------- static files ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
};
function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, p));
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      return fs.readFile(fallback, (e2, data) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(req.method === 'HEAD' ? undefined : data);
      });
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': (p === '/drive.html'
        ? "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'"
        : "default-src 'self'; img-src 'self' data: https://*.tile.openstreetmap.org https://www.openstreetmap.org; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-src https://www.openstreetmap.org"),
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (e) {
    if (e && e.message === 'too_large') return json(res, 413, { error: 'too_large' });
    if (e && e.message === 'bad_json') return json(res, 400, { error: 'bad_json' });
    console.error(e);
    return json(res, 500, { error: 'server_error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`HmdTeam server listening on http://${HOST}:${PORT}`);
  if (!fs.existsSync(path.join(DATA_DIR, 'ADMIN_PASSWORD.txt')) && db.admin.username) {
    console.log('Owner admin username:', db.admin.username);
  } else {
    console.log('Owner admin username:', db.admin.username, '— initial password in data/ADMIN_PASSWORD.txt');
  }
});
