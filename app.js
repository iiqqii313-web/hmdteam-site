(function () {
  'use strict';

  const I18N = window.HMD_I18N || { ar: {} };
  const LANGS = ['ar', 'en', 'tr', 'fr', 'es'];
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const langSel = document.getElementById('lang-select');

  let lang = localStorage.getItem('hmd_lang') || 'ar';
  if (!I18N[lang]) lang = 'ar';
  let refreshTimer = null;
  let watchId = null;
  let heartbeatTimer = null;
  let aimCleanup = null;

  // ---------- utils ----------
  const t = (key) => (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (ts) => (ts ? new Date(ts).toLocaleString(lang === 'ar' ? 'ar-EG' : lang) : '—');
  const fmtTime = (ts) => (ts ? new Date(ts).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : lang, { hour: '2-digit', minute: '2-digit' }) : '—');

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: 'same-origin',
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* ignore */ }
    return { ok: res.ok, status: res.status, data };
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = I18N[lang].dir || 'ltr';
    langSel.value = lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    localStorage.setItem('hmd_lang', lang);
  }

  function setActiveNav() {
    const hash = location.hash || '#/';
    document.querySelectorAll('.nav a').forEach((a) => {
      const target = a.getAttribute('href');
      a.classList.toggle('active', target === hash || (target === '#/' && hash === '#'));
    });
  }

  function clearTimers() {
    if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
    if (aimCleanup) { aimCleanup(); aimCleanup = null; }
    if (watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  }

  // ---------- views ----------
  function viewHome() {
    clearTimers();
    app.innerHTML = `
      <section class="hero">
        <div>
          <h1>${esc(t('hero_title'))}</h1>
          <p class="lead">${esc(t('hero_sub'))}</p>
          <div class="features">
            <div class="feature"><span class="dot"></span><div><b>${esc(t('feat1_t'))}</b><span>${esc(t('feat1_d'))}</span></div></div>
            <div class="feature"><span class="dot"></span><div><b>${esc(t('feat2_t'))}</b><span>${esc(t('feat2_d'))}</span></div></div>
            <div class="feature"><span class="dot"></span><div><b>${esc(t('feat3_t'))}</b><span>${esc(t('feat3_d'))}</span></div></div>
            <div class="feature"><span class="dot"></span><div><b>${esc(t('feat4_t'))}</b><span>${esc(t('feat4_d'))}</span></div></div>
          </div>
        </div>
        <div class="card">
          <h2>${esc(t('login_title'))}</h2>
          <p class="sub">${esc(t('login_sub'))}</p>
          <label for="code">${esc(t('code_label'))}</label>
          <input id="code" class="code-input" type="text" placeholder="HMD-XXXX-XXXX-XXXX" autocomplete="off" maxlength="24" />
          <label for="name">${esc(t('name_label'))}</label>
          <input id="name" type="text" maxlength="60" autocomplete="nickname" />
          <button class="btn full" id="login-btn">${esc(t('login_btn'))}</button>
          <div class="msg" id="login-msg"></div>
        </div>
      </section>`;
    const btn = document.getElementById('login-btn');
    const msg = document.getElementById('login-msg');
    const showErr = (key) => { msg.className = 'msg error show'; msg.textContent = t(key); };
    const doLogin = async () => {
      const code = document.getElementById('code').value.trim().toUpperCase();
      if (!code) return showErr('err_code_required');
      btn.disabled = true; btn.textContent = t('logging_in');
      const r = await api('/api/login', { method: 'POST', body: { code, name: document.getElementById('name').value.trim(), lang } }).catch(() => null);
      btn.disabled = false; btn.textContent = t('login_btn');
      if (!r) return showErr('err_network');
      if (!r.ok) return showErr(r.data.error === 'rate_limited' ? 'err_rate' : r.data.error || 'err_invalid');
      location.hash = '#/dashboard';
    };
    btn.addEventListener('click', doLogin);
    document.getElementById('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
    document.getElementById('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
  }

  async function viewDashboard() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const r = await api('/api/me').catch(() => null);
    if (!r || r.status === 401) { location.hash = '#/'; return; }
    if (r.status === 403) {
      app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_blocked'))}</div><button class="btn full" id="d-logout">${esc(t('logout'))}</button></div>`;
      document.getElementById('d-logout').addEventListener('click', logoutUser);
      return;
    }
    if (!r.ok) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    const u = r.data.user;
    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('dash_title'))} — <span class="neon-cyan">${esc(t('welcome'))} ${esc(u.name || '')}</span></h2>
        <button class="btn ghost small" id="d-logout">${esc(t('logout'))}</button>
      </div>
      <div class="card">
        <div class="chips">
          <span class="chip ok">${esc(t('status'))}: ${esc(t(u.status === 'active' ? 'active' : 'blocked'))}</span>
          <span class="chip">${esc(t('your_code'))}: ${esc(u.code || '—')}</span>
          <span class="chip pink">${esc(t('member_since'))}: ${fmtDate(u.createdAt)}</span>
          <span class="chip">${esc(t('aim_best'))}: ${esc(String(u.bestScore || 0))}</span>
        </div>
        <h2>${esc(t('location_title'))}</h2>
        <p class="sub">${esc(t('location_desc'))}</p>
        <div class="row">
          <button class="btn" id="share-loc">${esc(t('share_btn'))}</button>
          <button class="btn ghost" id="stop-loc">${esc(t('stop_share_btn'))}</button>
        </div>
        <div class="msg" id="loc-msg"></div>
      </div>`;

    document.getElementById('d-logout').addEventListener('click', logoutUser);
    const locMsg = document.getElementById('loc-msg');
    const showLoc = (key, type) => { locMsg.className = `msg ${type} show`; locMsg.textContent = t(key); };

    const sendPos = async (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const res = await api('/api/me/location', { method: 'POST', body: { lat: latitude, lng: longitude, acc: accuracy } }).catch(() => null);
      if (!res || !res.ok) { showLoc(res && res.status === 403 ? 'err_blocked' : 'err_network', 'error'); return; }
      showLoc('loc_shared', 'success');
    };

    document.getElementById('share-loc').addEventListener('click', () => {
      if (!navigator.geolocation) return showLoc('loc_unsupported', 'error');
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = navigator.geolocation.watchPosition(
        sendPos,
        (err) => showLoc(err && err.code === 1 ? 'loc_denied' : 'loc_unsupported', 'error'),
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
      );
      navigator.geolocation.getCurrentPosition(sendPos, (err) => showLoc(err && err.code === 1 ? 'loc_denied' : 'loc_unsupported', 'error'), { enableHighAccuracy: true, timeout: 15000 });
    });
    document.getElementById('stop-loc').addEventListener('click', () => {
      if (watchId !== null && navigator.geolocation) { navigator.geolocation.clearWatch(watchId); watchId = null; }
      toast(t('stop_share_btn'));
    });

    heartbeatTimer = setInterval(async () => {
      const hb = await api('/api/me/heartbeat', { method: 'POST' }).catch(() => null);
      if (hb && hb.status === 403) { clearTimers(); toast(t('err_blocked')); location.hash = '#/'; }
      if (hb && hb.status === 401) { clearTimers(); location.hash = '#/'; }
    }, 45000);
  }

  async function logoutUser() {
    await api('/api/me/logout', { method: 'POST' }).catch(() => null);
    clearTimers();
    location.hash = '#/';
  }

  async function viewAdmin() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const r = await api('/api/admin/overview').catch(() => null);
    if (!r) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    if (r.status === 401) return adminLoginView();
    renderAdmin(r.data);
    refreshTimer = setInterval(async () => {
      if ((location.hash || '#/') !== '#/admin') return clearTimers();
      const rr = await api('/api/admin/overview').catch(() => null);
      if (rr && rr.ok) renderAdmin(rr.data);
      if (rr && rr.status === 401) { clearTimers(); adminLoginView(); }
    }, 8000);
  }

  function adminLoginView() {
    app.innerHTML = `
      <div class="card" style="max-width:460px;margin:40px auto">
        <h2>${esc(t('admin_login'))}</h2>
        <p class="sub">${esc(t('admin_user_hint'))}</p>
        <label>${esc(t('username'))}</label>
        <input id="a-user" type="text" value="MIEIZ" autocomplete="username" />
        <label>${esc(t('password'))}</label>
        <input id="a-pass" type="password" autocomplete="current-password" />
        <button class="btn full" id="a-login">${esc(t('enter'))}</button>
        <div class="msg" id="a-msg"></div>
      </div>`;
    const doLogin = async () => {
      const msg = document.getElementById('a-msg');
      const btn = document.getElementById('a-login');
      btn.disabled = true;
      const res = await api('/api/admin/login', { method: 'POST', body: { username: document.getElementById('a-user').value.trim(), password: document.getElementById('a-pass').value } }).catch(() => null);
      btn.disabled = false;
      if (!res) { msg.className = 'msg error show'; msg.textContent = t('err_network'); return; }
      if (!res.ok) { msg.className = 'msg error show'; msg.textContent = t(res.data.error === 'rate_limited' ? 'err_rate' : 'admin_bad'); return; }
      viewAdmin();
    };
    document.getElementById('a-login').addEventListener('click', doLogin);
    document.getElementById('a-pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); });
  }

  function renderAdmin(data) {
    const s = data.stats;
    const codes = data.codes.slice().reverse();
    const users = data.users.slice().reverse();

    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('admin_title'))} — <span class="neon-pink">@${esc(data.username)}</span></h2>
        <button class="btn ghost small" id="a-logout">${esc(t('admin_logout'))}</button>
      </div>

      <div class="kv">
        <div class="stat"><b>${s.codesTotal}</b><span>${esc(t('stats_codes'))}</span></div>
        <div class="stat"><b>${s.codesUnused}</b><span>${esc(t('stats_unused'))}</span></div>
        <div class="stat"><b>${s.codesUsed}</b><span>${esc(t('stats_used'))}</span></div>
        <div class="stat"><b>${s.users}</b><span>${esc(t('stats_users'))}</span></div>
        <div class="stat"><b>${s.online}</b><span>${esc(t('stats_online'))}</span></div>
        <div class="stat"><b>${s.blocked}</b><span>${esc(t('stats_blocked'))}</span></div>
      </div>

      <div class="card">
        <h2>${esc(t('gen_title'))}</h2>
        <p class="sub">${esc(t('gen_desc'))}</p>
        <div class="row">
          <div class="grow" style="max-width:180px">
            <label>${esc(t('gen_count'))}</label>
            <input id="gen-count" type="number" min="1" max="50" value="1" />
          </div>
          <button class="btn" id="gen-btn" style="align-self:flex-end">${esc(t('gen_btn'))}</button>
        </div>
        <div class="generated" id="gen-result">
          <div>${esc(t('gen_done'))}</div>
          <div class="codes-list" id="gen-codes"></div>
        </div>
      </div>

      <h3 class="section-title">${esc(t('codes_title'))}</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>${esc(t('col_code'))}</th><th>${esc(t('col_status'))}</th><th>${esc(t('col_created'))}</th><th>${esc(t('col_usedby'))}</th><th>${esc(t('col_actions'))}</th></tr></thead>
          <tbody>
            ${codes.length ? codes.map(codeRow).join('') : `<tr><td colspan="5" class="empty">${esc(t('no_codes'))}</td></tr>`}
          </tbody>
        </table>
      </div>

      <h3 class="section-title">${esc(t('users_title'))}</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>${esc(t('col_user'))}</th><th>${esc(t('col_code'))}</th><th>${esc(t('col_status'))}</th><th>${esc(t('col_best'))}</th><th>${esc(t('col_last'))}</th><th>${esc(t('col_loc'))}</th><th>${esc(t('col_actions'))}</th></tr></thead>
          <tbody>
            ${users.length ? users.map(userRow).join('') : `<tr><td colspan="7" class="empty">${esc(t('no_users'))}</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="card" style="margin-top:30px">
        <h2>${esc(t('change_pass'))}</h2>
        <label>${esc(t('new_pass'))}</label>
        <div class="row">
          <input id="new-pass" class="grow" type="password" autocomplete="new-password" />
          <button class="btn ghost" id="save-pass">${esc(t('save'))}</button>
        </div>
        <div class="msg" id="pass-msg"></div>
      </div>`;

    document.getElementById('a-logout').addEventListener('click', async () => {
      await api('/api/admin/logout', { method: 'POST' }).catch(() => null);
      clearTimers(); adminLoginView();
    });

    document.getElementById('gen-btn').addEventListener('click', async () => {
      const count = Math.max(1, Math.min(50, Number(document.getElementById('gen-count').value) || 1));
      const res = await api('/api/admin/codes', { method: 'POST', body: { count } }).catch(() => null);
      if (!res || !res.ok) return toast(t('err_network'));
      const wrap = document.getElementById('gen-result');
      document.getElementById('gen-codes').innerHTML = res.data.codes.map((c) => `<code>${esc(c)}</code>`).join(' ');
      wrap.classList.add('show');
      await viewAdmin();
      const again = document.getElementById('gen-result');
      if (again) {
        again.classList.add('show');
        document.getElementById('gen-codes').innerHTML = res.data.codes.map((c) => `<code>${esc(c)}</code>`).join(' ');
        again.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });

    document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast(t('copied')); } catch (e) { toast(b.dataset.copy); }
    }));
    document.querySelectorAll('[data-revoke]').forEach((b) => b.addEventListener('click', async () => {
      await api('/api/admin/codes/revoke', { method: 'POST', body: { code: b.dataset.revoke } }).catch(() => null);
      viewAdmin();
    }));
    document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', async () => {
      const { action, id } = b.dataset;
      if (action === 'delete' && !confirm(t('confirm_delete'))) return;
      await api('/api/admin/users/' + action, { method: 'POST', body: { id } }).catch(() => null);
      viewAdmin();
    }));
    document.querySelectorAll('[data-locate]').forEach((a) => a.addEventListener('click', () => {
      const [lat, lng] = a.dataset.locate.split(',').map(Number);
      window.open(`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`, '_blank', 'noopener');
    }));

    document.getElementById('save-pass').addEventListener('click', async () => {
      const msg = document.getElementById('pass-msg');
      const res = await api('/api/admin/password', { method: 'POST', body: { password: document.getElementById('new-pass').value } }).catch(() => null);
      msg.className = `msg show ${res && res.ok ? 'success' : 'error'}`;
      msg.textContent = res && res.ok ? t('pass_changed') : t('new_pass');
    });
  }

  function codeRow(c) {
    const st = c.revoked ? ['st_revoked', 'bad'] : c.usedAt ? ['st_used', 'pink'] : ['st_unused', 'ok'];
    const actions = [
      `<button class="btn ghost small" data-copy="${esc(c.code)}">${esc(t('copy'))}</button>`,
      (!c.usedAt && !c.revoked) ? `<button class="btn danger small" data-revoke="${esc(c.code)}">${esc(t('revoke'))}</button>` : '',
    ].join(' ');
    return `<tr>
      <td><code>${esc(c.code)}</code></td>
      <td><span class="chip ${st[1]}">${esc(t(st[0]))}</span></td>
      <td>${fmtDate(c.createdAt)}</td>
      <td>${c.usedBy ? esc(c.usedBy) : '—'}</td>
      <td><div class="row">${actions}</div></td>
    </tr>`;
  }

  function userRow(u) {
    const loc = u.location
      ? `<button class="btn ghost small" data-locate="${u.location.lat},${u.location.lng}">${esc(t('locate'))}</button>`
      : `<span style="color:var(--muted)">${esc(t('no_location'))}</span>`;
    const actions = [
      u.status === 'blocked'
        ? `<button class="btn ok small" data-action="unblock" data-id="${esc(u.id)}">${esc(t('unblock'))}</button>`
        : `<button class="btn danger small" data-action="block" data-id="${esc(u.id)}">${esc(t('block'))}</button>`,
      `<button class="btn ghost small" data-action="kick" data-id="${esc(u.id)}">${esc(t('kick'))}</button>`,
      `<button class="btn ghost small" data-action="delete" data-id="${esc(u.id)}">${esc(t('delete'))}</button>`,
    ].join(' ');
    return `<tr>
      <td><b>${esc(u.name || 'Player')}</b><br><span style="color:var(--muted);font-size:.78rem">${esc(u.id)}</span></td>
      <td><code>${esc(u.code)}</code></td>
      <td><span class="chip ${u.status === 'blocked' ? 'bad' : u.online ? 'ok' : ''}">${esc(t(u.status === 'blocked' ? 'blocked' : u.online ? 'online' : 'offline'))}</span></td>
      <td><b class="neon-cyan">${esc(String(u.bestScore || 0))}</b></td>
      <td>${fmtTime(u.lastSeen)}</td>
      <td>${loc}</td>
      <td><div class="row">${actions}</div></td>
    </tr>`;
  }

  // ---------- aim trainer ----------
  async function viewAim() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const me = await api('/api/me').catch(() => null);
    if (!me || me.status === 401) { location.hash = '#/'; return; }
    if (me.status === 403) {
      app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_blocked'))}</div><button class="btn full" id="aim-out">${esc(t('logout'))}</button></div>`;
      document.getElementById('aim-out').addEventListener('click', logoutUser);
      return;
    }
    if (!me.ok) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    const u = me.data.user;

    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('aim_title'))} — <span class="neon-cyan">${esc(t('welcome'))} ${esc(u.name || '')}</span></h2>
        <button class="btn ghost small" id="aim-logout">${esc(t('logout'))}</button>
      </div>
      <div class="card aim-card">
        <p class="sub">${esc(t('aim_desc'))}</p>
        <div class="chips">
          <span class="chip ok">${esc(t('aim_best'))}: <b id="aim-best">${esc(String(u.bestScore || 0))}</b></span>
          <span class="chip">${esc(t('aim_games'))}: <b id="aim-games">${esc(String(u.gamesPlayed || 0))}</b></span>
        </div>
        <div class="row aim-controls">
          <div class="grow" style="max-width:220px">
            <label for="aim-diff">${esc(t('aim_diff'))}</label>
            <select id="aim-diff" class="field">
              <option value="easy">${esc(t('aim_easy'))}</option>
              <option value="normal" selected>${esc(t('aim_normal'))}</option>
              <option value="hard">${esc(t('aim_hard'))}</option>
            </select>
          </div>
          <button class="btn" id="aim-start" style="align-self:flex-end">${esc(t('aim_start'))}</button>
        </div>
        <div class="aim-stage" id="aim-stage">
          <canvas id="aim-canvas"></canvas>
          <div class="aim-hud">
            <span>${esc(t('aim_time'))}: <b id="aim-time">30</b></span>
            <span>${esc(t('aim_score'))}: <b id="aim-score">0</b></span>
            <span>${esc(t('aim_acc'))}: <b id="aim-acc">100%</b></span>
          </div>
          <div class="aim-ready" id="aim-ready">${esc(t('aim_ready'))}</div>
        </div>
        <div class="aim-result" id="aim-result"></div>
      </div>
      <div class="card" style="margin-top:24px">
        <h2>${esc(t('aim_lb_title'))}</h2>
        <div id="aim-lb" class="lb-wrap"></div>
      </div>`;

    document.getElementById('aim-logout').addEventListener('click', logoutUser);

    const canvas = document.getElementById('aim-canvas');
    const ctx = canvas.getContext('2d');
    const stage = document.getElementById('aim-stage');
    const timeEl = document.getElementById('aim-time');
    const scoreEl = document.getElementById('aim-score');
    const accEl = document.getElementById('aim-acc');
    const readyEl = document.getElementById('aim-ready');
    const resultEl = document.getElementById('aim-result');
    const startBtn = document.getElementById('aim-start');
    const diffSel = document.getElementById('aim-diff');
    const bestEl = document.getElementById('aim-best');
    const gamesEl = document.getElementById('aim-games');
    const lbWrap = document.getElementById('aim-lb');

    const DIFFS = {
      easy: { radius: 34, ttl: 1400, spawn: 780, color: '#00f0ff' },
      normal: { radius: 26, ttl: 1000, spawn: 620, color: '#ff2bd6' },
      hard: { radius: 18, ttl: 720, spawn: 500, color: '#8b5cff' },
    };
    const ROUND_MS = 30000;

    let raf = 0;
    let running = false;
    let W = 0, H = 0, dpr = 1;
    let targets = [];
    let ripples = [];
    let lastSpawn = 0, score = 0, hits = 0, shots = 0, endAt = 0;

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(240, Math.round(rect.width));
      H = Math.max(260, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function hud() {
      const acc = shots ? Math.round((hits / shots) * 100) : 100;
      scoreEl.textContent = String(score);
      accEl.textContent = acc + '%';
      if (running) timeEl.textContent = String(Math.max(0, Math.ceil((endAt - performance.now()) / 1000)));
    }

    function spawn(ts, diff) {
      const margin = diff.radius + 10;
      const x = margin + Math.random() * Math.max(1, W - margin * 2);
      const y = margin + Math.random() * Math.max(1, H - margin * 2);
      targets.push({ x, y, r: diff.radius, born: ts, ttl: diff.ttl, color: diff.color });
      if (targets.length > 5) targets.shift();
    }

    function draw(ts) {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      targets.forEach((tg) => {
        const age = ts - tg.born;
        const rem = Math.max(0, 1 - age / tg.ttl);
        const pop = Math.min(1, age / 110);
        const r = tg.r * (0.65 + 0.35 * pop);
        ctx.save();
        ctx.globalAlpha = Math.min(1, rem * 2);
        ctx.shadowColor = tg.color;
        ctx.shadowBlur = 22;
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(tg.x, tg.y, r * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(4, 5, 14, 0.85)'; ctx.fill();
        ctx.beginPath(); ctx.arc(tg.x, tg.y, r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = tg.color; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tg.x, tg.y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rem); ctx.stroke();
        ctx.restore();
      });

      ripples = ripples.filter((rp) => ts - rp.born < 280);
      ripples.forEach((rp) => {
        const p = (ts - rp.born) / 280;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, 8 + p * 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
    }

    function loop(ts) {
      if (!running) return;
      const diff = DIFFS[diffSel.value] || DIFFS.normal;
      if (ts - lastSpawn >= diff.spawn) { spawn(ts, diff); lastSpawn = ts; }
      targets = targets.filter((tg) => ts - tg.born < tg.ttl);
      draw(ts);
      hud();
      if (ts >= endAt) return finish();
      raf = requestAnimationFrame(loop);
    }

    function onPointerDown(e) {
      if (!running) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      shots += 1;
      let idx = -1;
      for (let i = targets.length - 1; i >= 0; i--) {
        const tg = targets[i];
        if ((x - tg.x) ** 2 + (y - tg.y) ** 2 <= (tg.r + 6) ** 2) { idx = i; break; }
      }
      if (idx >= 0) {
        const tg = targets[idx];
        const speed = Math.max(0, 1 - (performance.now() - tg.born) / tg.ttl);
        score += 10 + Math.round(speed * 5);
        hits += 1;
        targets.splice(idx, 1);
        ripples.push({ x: tg.x, y: tg.y, born: performance.now(), color: tg.color });
      } else {
        ripples.push({ x, y, born: performance.now(), color: '#ff4d6d' });
      }
      hud();
    }

    async function finish() {
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      targets = [];
      draw(performance.now());
      timeEl.textContent = '0';
      readyEl.style.display = 'flex';
      readyEl.textContent = t('aim_round_over');
      startBtn.disabled = true;
      resultEl.classList.remove('show');
      resultEl.innerHTML = `<span class="sub">${esc(t('aim_saving'))}</span>`;
      const r = await api('/api/me/score', { method: 'POST', body: { score, hits, shots } }).catch(() => null);
      startBtn.disabled = false;
      if (!r || !r.ok) {
        resultEl.innerHTML = `<span class="msg error show">${esc(t('err_network'))}</span>`;
        return;
      }
      bestEl.textContent = String(r.data.bestScore);
      gamesEl.textContent = String(r.data.gamesPlayed);
      const acc = shots ? Math.round((hits / shots) * 100) : 0;
      resultEl.innerHTML = `
        <div class="aim-summary">
          <b>${esc(t('aim_round_over'))}</b>
          <span>${esc(t('aim_score'))}: <b class="neon-cyan">${score}</b></span>
          <span>${esc(t('aim_hits'))}: ${hits}</span>
          <span>${esc(t('aim_shots'))}: ${shots}</span>
          <span>${esc(t('aim_acc'))}: ${acc}%</span>
          <span class="chip ok">${esc(t(r.data.newRecord ? 'aim_new_record' : 'aim_record_saved'))}</span>
        </div>`;
      resultEl.classList.add('show');
      readyEl.textContent = t('aim_ready');
      loadLb();
    }

    function start() {
      const diff = DIFFS[diffSel.value] || DIFFS.normal;
      running = true;
      targets = [];
      ripples = [];
      score = 0; hits = 0; shots = 0;
      const ts = performance.now();
      endAt = ts + ROUND_MS;
      lastSpawn = ts - diff.spawn;
      readyEl.style.display = 'none';
      resultEl.classList.remove('show');
      resultEl.innerHTML = '';
      timeEl.textContent = String(Math.ceil(ROUND_MS / 1000));
      hud();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    async function loadLb() {
      const r = await api('/api/leaderboard').catch(() => null);
      if (!r || !r.ok) { lbWrap.innerHTML = `<span class="msg error show">${esc(t('err_network'))}</span>`; return; }
      const top = r.data.top || [];
      if (!top.length) { lbWrap.innerHTML = `<span style="color:var(--muted)">${esc(t('aim_lb_empty'))}</span>`; return; }
      lbWrap.innerHTML = `<div class="lb-list">` + top.map((p, i) => `
        <div class="lb-row ${p.me ? 'me' : ''}">
          <span class="lb-rank">#${i + 1}</span>
          <span class="lb-name">${esc(p.name)}${p.me ? ` <em>(${esc(t('aim_you'))})</em>` : ''}</span>
          <span class="lb-score">${esc(String(p.bestScore))}</span>
        </div>`).join('') + `</div>`;
    }

    function onResize() { resize(); if (!running) draw(performance.now()); }

    resize();
    draw(performance.now());
    loadLb();
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('resize', onResize);
    startBtn.addEventListener('click', start);
    diffSel.addEventListener('change', () => { if (!running) draw(performance.now()); });

    aimCleanup = () => {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', onResize);
    };
  }

  // ---------- Free Fire settings guide ----------
  const FF_GUIDE = {
    ar: `
      <div class="card guide-sec">
        <h3>1) DPI / حجم الشاشة — من إعدادات الهاتف</h3>
        <ol>
          <li>افتح <b>الإعدادات</b> ← <b>حول الهاتف</b> ← اضغط على <b>رقم الإصدار (رقم البناء)</b> 7 مرات حتى يظهر «أنت الآن مطوّر».</li>
          <li>ارجع ← <b>النظام والخيارات المتقدمة</b> ← <b>خيارات المطور</b>.</li>
          <li>ابحث عن <b>أصغر عرض (Smallest width)</b>. غالباً قيمته 360dp تقريباً — سجّل الرقم الأصلي قبل التغيير.</li>
          <li>جرّب <b>410–440dp</b> لمساحة رؤية أوسع وأزرار أصغر، أو <b>320–340dp</b> لأزرار أكبر وأوضح.</li>
          <li>اضغط موافق (تُعاد تهيئة الشاشة) ثم افتح فري فاير.</li>
          <li>للرجوع: نفس الخانة ← <b>إعادة تعيين</b> أو اكتب الرقم الأصلي.</li>
        </ol>
        <p class="sub">هذا إعداد شاشة من أندرويد نفسه ولا يلمس اللعبة ولا يحتاج أي أداة خارجية.</p>
      </div>
      <div class="card guide-sec">
        <h3>2) الجرافيك والأداء</h3>
        <ul>
          <li>داخل اللعبة: <b>الإعدادات ← الشاشة</b>: الجودة <b>ناعم (Smooth)</b>، والإطارات <b>عالية</b> إن توفرت.</li>
          <li>أغلق الاهتزاز وأوقف المؤثرات غير الضرورية.</li>
          <li>على الهاتف: فعّل <b>وضع الأداء/الألعاب</b>، أوقف التطبيقات في الخلفية، واترك مساحة تخزين كافية.</li>
          <li>العب فوق 50% بطارية وبعيداً عن الحرارة، وفضّل اتصال WiFi أو 4G ثابت (Ping أقل = استجابة أسرع).</li>
        </ul>
      </div>
      <div class="card guide-sec">
        <h3>3) الحساسية — قيم بداية مقترحة</h3>
        <ul>
          <li><b>General:</b> 95–100</li>
          <li><b>Red Dot:</b> 95–100</li>
          <li><b>2x Scope:</b> 90–100</li>
          <li><b>4x Scope:</b> 85–95</li>
          <li><b>Sniper Scope:</b> 60–80</li>
          <li><b>Free Look:</b> 70–90</li>
        </ul>
        <p class="sub">اضبطها من إعدادات اللعبة ← الحساسية، وجرّبها 5 دقائق في الساحة التدريبية. عدّل 5–10 درجات فقط في كل مرة.</p>
      </div>
      <div class="card guide-sec">
        <h3>4) ترتيب الأزرار (HUD)</h3>
        <ul>
          <li><b>إصبعين:</b> زر الإطلاق كبير قرب الإبهام الأيمن، وزرا القفز والانحناء على اليسار.</li>
          <li><b>4 أصابع:</b> السبابة اليسرى للإطلاق واليمنى للقفز/الانحناء، والإبهام الأيمن للتصويب.</li>
          <li>كبّر زر الإطلاق قليلاً واجعل شفافية الأزرار 70–80%.</li>
        </ul>
      </div>
      <div class="card guide-sec">
        <h3>5) روتين إحماء 10 دقائق</h3>
        <ul>
          <li>3 دقائق في <a href="#/aim" class="neon-cyan">مدرب التصويب</a> — مستوى صعب.</li>
          <li>4 دقائق في الساحة التدريبية: تصويب على الرؤوس من مسافات مختلفة.</li>
          <li>3 دقائق حركة: قفز + انحناء + تصويب.</li>
        </ul>
      </div>
      <div class="card guide-sec warn-box">
        <h3>6) مسموح وممنوع</h3>
        <ul>
          <li><b>مسموح وآمن:</b> إعدادات اللعبة نفسها، إعدادات الهاتف (DPI، الأداء)، والتدريب.</li>
          <li><b>خطر حظر:</b> أي تطبيق يعدّل ملفات اللعبة أو يحقن أو يعمل فوقها (GFX tool، ESP، AimBot، سكربتات، أزرار أوتوماتيكية).</li>
        </ul>
      </div>
    `,
    en: `
      <div class="card guide-sec">
        <h3>1) DPI / Screen size — from your phone settings</h3>
        <ol>
          <li>Open <b>Settings</b> → <b>About phone</b> → tap <b>Build number</b> 7 times until developer mode is enabled.</li>
          <li>Go back → <b>System &amp; updates</b> → <b>Developer options</b>.</li>
          <li>Find <b>Smallest width</b> (usually around 360dp) — note the original value first.</li>
          <li>Try <b>410–440dp</b> for a wider view with smaller buttons, or <b>320–340dp</b> for bigger buttons.</li>
          <li>Confirm (the screen reloads) and open Free Fire.</li>
          <li>To undo: same field → <b>Reset</b> or type the original value.</li>
        </ol>
        <p class="sub">This is an Android display setting; it does not touch the game or need any external tool.</p>
      </div>
      <div class="card guide-sec">
        <h3>2) Graphics &amp; performance</h3>
        <ul>
          <li>In game: <b>Settings → Display</b>: quality <b>Smooth</b>, frames <b>High</b> if available.</li>
          <li>Turn off vibration and unnecessary effects.</li>
          <li>On the phone: enable <b>performance/game mode</b>, close background apps, keep free storage.</li>
          <li>Play above 50% battery and away from heat; prefer stable Wi-Fi or 4G (lower ping = faster response).</li>
        </ul>
      </div>
      <div class="card guide-sec">
        <h3>3) Sensitivity — starting values</h3>
        <ul>
          <li><b>General:</b> 95–100</li>
          <li><b>Red Dot:</b> 95–100</li>
          <li><b>2x Scope:</b> 90–100</li>
          <li><b>4x Scope:</b> 85–95</li>
          <li><b>Sniper Scope:</b> 60–80</li>
          <li><b>Free Look:</b> 70–90</li>
        </ul>
        <p class="sub">Set them in game Settings → Sensitivity and test for 5 minutes in the training ground. Adjust only 5–10 points at a time.</p>
      </div>
      <div class="card guide-sec">
        <h3>4) HUD / button layout</h3>
        <ul>
          <li><b>2 fingers:</b> big fire button near the right thumb; jump and crouch buttons on the left.</li>
          <li><b>4 fingers:</b> left index for fire, right index for jump/crouch, right thumb for aim.</li>
          <li>Make the fire button slightly bigger and set button opacity to 70–80%.</li>
        </ul>
      </div>
      <div class="card guide-sec">
        <h3>5) 10-minute warm-up</h3>
        <ul>
          <li>3 minutes in the <a href="#/aim" class="neon-cyan">Aim Trainer</a> — hard mode.</li>
          <li>4 minutes in the training ground: headshots from different ranges.</li>
          <li>3 minutes of movement: jump + crouch + aim.</li>
        </ul>
      </div>
      <div class="card guide-sec warn-box">
        <h3>6) Allowed &amp; forbidden</h3>
        <ul>
          <li><b>Allowed &amp; safe:</b> the in-game settings, phone settings (DPI, performance), practice.</li>
          <li><b>Ban risk:</b> any app that modifies the game files, injects or overlays it (GFX tool, ESP, AimBot, scripts, auto-tap).</li>
        </ul>
      </div>
    `,
  };

  async function viewFF() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const me = await api('/api/me').catch(() => null);
    if (!me || me.status === 401) { location.hash = '#/'; return; }
    if (me.status === 403) {
      app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_blocked'))}</div><button class="btn full" id="ff-out">${esc(t('logout'))}</button></div>`;
      document.getElementById('ff-out').addEventListener('click', logoutUser);
      return;
    }
    if (!me.ok) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    const u = me.data.user;
    const body = FF_GUIDE[lang] || FF_GUIDE.en;
    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('ff_title'))} — <span class="neon-cyan">${esc(t('welcome'))} ${esc(u.name || '')}</span></h2>
        <button class="btn ghost small" id="ff-logout">${esc(t('logout'))}</button>
      </div>
      <div class="card"><p class="sub">${esc(t('ff_desc'))}</p><div class="msg error show">${esc(t('ff_safe_note'))}</div></div>
      <div class="guide">${body}</div>
    `;
    document.getElementById('ff-logout').addEventListener('click', logoutUser);
  }

  // ---------- ESP simulator (offline training demo) ----------
  async function viewESP() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const me = await api('/api/me').catch(() => null);
    if (!me || me.status === 401) { location.hash = '#/'; return; }
    if (me.status === 403) {
      app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_blocked'))}</div><button class="btn full" id="esp-out">${esc(t('logout'))}</button></div>`;
      document.getElementById('esp-out').addEventListener('click', logoutUser);
      return;
    }
    if (!me.ok) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    const u = me.data.user;

    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('esp_title'))} — <span class="neon-cyan">${esc(t('welcome'))} ${esc(u.name || '')}</span></h2>
        <button class="btn ghost small" id="esp-logout">${esc(t('logout'))}</button>
      </div>
      <div class="card aim-card">
        <p class="sub">${esc(t('esp_desc'))}</p>
        <div class="chips">
          <span class="chip ok">${esc(t('esp_score'))}: <b id="esp-score">0</b></span>
          <span class="chip">${esc(t('esp_time'))}: <b id="esp-time">30</b></span>
        </div>
        <div class="row aim-controls">
          <button class="btn" id="esp-start" style="align-self:flex-end">${esc(t('aim_start'))}</button>
          <button class="btn ghost small" id="esp-box">${esc(t('esp_box'))}: ON</button>
          <button class="btn ghost small" id="esp-lines">${esc(t('esp_lines'))}: ON</button>
          <button class="btn ghost small" id="esp-labels">${esc(t('esp_labels'))}: ON</button>
        </div>
        <div class="aim-stage" id="esp-stage">
          <canvas id="esp-canvas"></canvas>
          <div class="aim-ready" id="esp-ready">${esc(t('esp_ready'))}</div>
        </div>
      </div>`;

    document.getElementById('esp-logout').addEventListener('click', logoutUser);

    const canvas = document.getElementById('esp-canvas');
    const ctx = canvas.getContext('2d');
    const stage = document.getElementById('esp-stage');
    const timeEl = document.getElementById('esp-time');
    const scoreEl = document.getElementById('esp-score');
    const readyEl = document.getElementById('esp-ready');
    const startBtn = document.getElementById('esp-start');
    const boxBtn = document.getElementById('esp-box');
    const linesBtn = document.getElementById('esp-lines');
    const labelsBtn = document.getElementById('esp-labels');

    const ROUND_MS = 30000;
    let raf = 0;
    let running = false;
    let W = 0, H = 0, dpr = 1;
    let targets = [];
    let score = 0, endAt = 0;
    let showBox = true, showLines = true, showLabels = true;

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(240, Math.round(rect.width));
      H = Math.max(260, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeTarget() {
      const bw = 54, bh = 92;
      const marginX = bw / 2 + 14, marginTop = bh / 2 + 34, marginBot = bh / 2 + 26;
      return {
        x: marginX + Math.random() * Math.max(1, W - marginX * 2),
        y: marginTop + Math.random() * Math.max(1, H - marginTop - marginBot),
        vx: (Math.random() * 2 - 1) * 70,
        vy: (Math.random() * 2 - 1) * 45,
        bw, bh,
        label: `TRAINING ${Math.floor(Math.random() * 3) + 1} • ${8 + Math.floor(Math.random() * 45)}m`,
      };
    }

    function resetTargets() {
      targets = [makeTarget(), makeTarget(), makeTarget()];
    }

    function stepTargets(dt) {
      for (const tg of targets) {
        tg.x += tg.vx * dt;
        tg.y += tg.vy * dt;
        const marginX = tg.bw / 2 + 10, marginTop = tg.bh / 2 + 30, marginBot = tg.bh / 2 + 24;
        if (tg.x < marginX) { tg.x = marginX; tg.vx = Math.abs(tg.vx); }
        if (tg.x > W - marginX) { tg.x = W - marginX; tg.vx = -Math.abs(tg.vx); }
        if (tg.y < marginTop) { tg.y = marginTop; tg.vy = Math.abs(tg.vy); }
        if (tg.y > H - marginBot) { tg.y = H - marginBot; tg.vy = -Math.abs(tg.vy); }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(72, 230, 155, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      ctx.save();
      ctx.fillStyle = 'rgba(220, 230, 240, 0.55)';
      ctx.font = '11px monospace';
      ctx.fillText('SIMULATED TARGETS ONLY', 12, 18);
      ctx.restore();

      for (const tg of targets) {
        const l = tg.x - tg.bw / 2, t = tg.y - tg.bh / 2, r = tg.x + tg.bw / 2, b = tg.y + tg.bh / 2;
        ctx.save();
        ctx.shadowColor = '#48e69b';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#48e69b';
        ctx.fillStyle = '#48e69b';
        ctx.lineWidth = 2.5;
        if (showBox) ctx.strokeRect(l, t, tg.bw, tg.bh);
        if (showLines) { ctx.beginPath(); ctx.moveTo(W / 2, H - 6); ctx.lineTo(tg.x, b); ctx.stroke(); }
        ctx.beginPath(); ctx.arc(tg.x, t - 8, 9, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (showLabels) {
          ctx.save();
          ctx.fillStyle = '#ffffff';
          ctx.font = '12px monospace';
          ctx.fillText(tg.label, Math.max(4, tg.x - 44), b + 16);
          ctx.restore();
        }
      }
    }

    function loop(ts) {
      const dt = Math.min(0.05, (ts - (loop._last || ts)) / 1000);
      loop._last = ts;
      stepTargets(dt);
      draw();
      const left = Math.max(0, Math.ceil((endAt - ts) / 1000));
      timeEl.textContent = String(left);
      if (ts >= endAt) {
        running = false;
        timeEl.textContent = '0';
        readyEl.textContent = `${t('aim_round_over')} — ${t('esp_score')}: ${score}`;
        readyEl.style.display = '';
        draw();
        return;
      }
      raf = requestAnimationFrame(loop);
    }

    function start() {
      running = true;
      score = 0;
      scoreEl.textContent = '0';
      timeEl.textContent = String(ROUND_MS / 1000);
      readyEl.style.display = 'none';
      resetTargets();
      endAt = performance.now() + ROUND_MS;
      loop._last = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function onPointer(ev) {
      if (!running) return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      for (let i = targets.length - 1; i >= 0; i--) {
        const tg = targets[i];
        if (Math.abs(x - tg.x) <= tg.bw / 2 + 6 && Math.abs(y - tg.y) <= tg.bh / 2 + 6) {
          score += 10;
          scoreEl.textContent = String(score);
          targets[i] = makeTarget();
          draw();
          break;
        }
      }
    }

    function onResize() {
      resize();
      draw();
    }

    function bindToggle(btn, getter, setter) {
      btn.addEventListener('click', () => {
        setter(!getter());
        btn.textContent = `${btn.dataset.label}: ${getter() ? 'ON' : 'OFF'}`;
        draw();
      });
    }
    boxBtn.dataset.label = t('esp_box');
    linesBtn.dataset.label = t('esp_lines');
    labelsBtn.dataset.label = t('esp_labels');
    bindToggle(boxBtn, () => showBox, (v) => { showBox = v; });
    bindToggle(linesBtn, () => showLines, (v) => { showLines = v; });
    bindToggle(labelsBtn, () => showLabels, (v) => { showLabels = v; });

    resize();
    resetTargets();
    draw();
    startBtn.addEventListener('click', start);
    canvas.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', onResize);

    aimCleanup = () => {
      running = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('resize', onResize);
    };
  }

  // ---------- HmdTeam Arena (browser mini-game) ----------
  async function viewGame() {
    clearTimers();
    app.innerHTML = `<div class="card"><p class="sub">${esc(t('logging_in'))}</p></div>`;
    const me = await api('/api/me').catch(() => null);
    if (!me || me.status === 401) { location.hash = '#/'; return; }
    if (me.status === 403) {
      app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_blocked'))}</div><button class="btn full" id="gm-out">${esc(t('logout'))}</button></div>`;
      document.getElementById('gm-out').addEventListener('click', logoutUser);
      return;
    }
    if (!me.ok) { app.innerHTML = `<div class="card"><div class="msg error show">${esc(t('err_network'))}</div></div>`; return; }
    const u = me.data.user;

    app.innerHTML = `
      <div class="panel-head">
        <h2>${esc(t('game_title'))} — <span class="neon-cyan">${esc(t('welcome'))} ${esc(u.name || '')}</span></h2>
        <button class="btn ghost small" id="gm-logout">${esc(t('logout'))}</button>
      </div>
      <div class="card aim-card">
        <p class="sub">${esc(t('game_desc'))}</p>
        <div class="chips">
          <span class="chip ok">${esc(t('game_score'))}: <b id="gm-score">0</b></span>
          <span class="chip">${esc(t('game_life'))}: <b id="gm-life">100</b></span>
          <span class="chip">${esc(t('game_wave'))}: <b id="gm-wave">1</b></span>
          <span class="chip">${esc(t('game_best'))}: <b id="gm-best">0</b></span>
        </div>
        <div class="row aim-controls">
          <button class="btn" id="gm-start" style="align-self:flex-end">${esc(t('aim_start'))}</button>
        </div>
        <div class="aim-stage" id="gm-stage">
          <canvas id="gm-canvas"></canvas>
          <div class="aim-ready" id="gm-ready">${esc(t('game_ready'))}</div>
        </div>
      </div>`;

    document.getElementById('gm-logout').addEventListener('click', logoutUser);

    const canvas = document.getElementById('gm-canvas');
    const ctx = canvas.getContext('2d');
    const stage = document.getElementById('gm-stage');
    const scoreEl = document.getElementById('gm-score');
    const lifeEl = document.getElementById('gm-life');
    const waveEl = document.getElementById('gm-wave');
    const bestEl = document.getElementById('gm-best');
    const readyEl = document.getElementById('gm-ready');
    const startBtn = document.getElementById('gm-start');

    const KEY = 'hmd_game_best';
    let best = Number(localStorage.getItem(KEY) || 0) || 0;
    bestEl.textContent = String(best);

    let raf = 0;
    let running = false;
    let W = 0, H = 0, dpr = 1;
    let lastTs = 0, elapsed = 0, wave = 1, score = 0, hp = 100;
    let player = { x: 0, y: 0, r: 14 };
    let enemies = [], bullets = [], parts = [];
    let spawnTimer = 0, fireTimer = 0, hitFlash = 0;
    let joy = { active: false, ox: 0, oy: 0, x: 0, y: 0 };
    const keys = {};

    function resize() {
      const rect = stage.getBoundingClientRect();
      W = Math.max(240, Math.round(rect.width));
      H = Math.max(300, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function reset() {
      player.x = W / 2; player.y = H / 2;
      enemies = []; bullets = []; parts = [];
      elapsed = 0; wave = 1; score = 0; hp = 100;
      spawnTimer = 0.4; fireTimer = 0; hitFlash = 0;
      joy.active = false; joy.x = 0; joy.y = 0;
      scoreEl.textContent = '0'; lifeEl.textContent = '100'; waveEl.textContent = '1';
    }

    function spawnEnemy() {
      const side = Math.floor(Math.random() * 4);
      let x, y;
      if (side === 0) { x = Math.random() * W; y = -20; }
      else if (side === 1) { x = W + 20; y = Math.random() * H; }
      else if (side === 2) { x = Math.random() * W; y = H + 20; }
      else { x = -20; y = Math.random() * H; }
      const roll = Math.random();
      let type = 'basic';
      if (wave >= 3 && roll < 0.18) type = 'tank';
      else if (wave >= 2 && roll < 0.42) type = 'fast';
      const base = type === 'tank' ? { r: 20, spd: 42, hp: 3, col: '#8b5cff', pts: 30 }
        : type === 'fast' ? { r: 9, spd: 135, hp: 1, col: '#ffb020', pts: 15 }
        : { r: 13, spd: 62 + wave * 5, hp: 1, col: '#ff2bd6', pts: 10 };
      enemies.push({ x, y, r: base.r, spd: base.spd, hp: base.hp, maxHp: base.hp, col: base.col, pts: base.pts, dead: false });
    }

    function fire() {
      let nearest = null, bestD = Infinity;
      for (const e of enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - player.x, e.y - player.y);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (!nearest) return;
      const dx = nearest.x - player.x, dy = nearest.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      bullets.push({ x: player.x, y: player.y, vx: (dx / len) * 560, vy: (dy / len) * 560, r: 3.5, life: 1.4 });
    }

    function burst(x, y, col) {
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 120;
        parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.35, max: 0.35, col });
      }
    }

    function gameOver() {
      running = false;
      if (score > best) { best = score; localStorage.setItem(KEY, String(best)); }
      bestEl.textContent = String(best);
      readyEl.textContent = `${t('game_over')} — ${t('game_score')}: ${score}`;
      readyEl.style.display = '';
      startBtn.textContent = t('aim_restart');
      draw();
    }

    function update(dt) {
      elapsed += dt;
      wave = 1 + Math.floor(elapsed / 18);
      waveEl.textContent = String(wave);

      let ix = 0, iy = 0;
      if (keys.KeyA || keys.ArrowLeft) ix -= 1;
      if (keys.KeyD || keys.ArrowRight) ix += 1;
      if (keys.KeyW || keys.ArrowUp) iy -= 1;
      if (keys.KeyS || keys.ArrowDown) iy += 1;
      if (joy.active) { ix = joy.x; iy = joy.y; }
      const il = Math.hypot(ix, iy);
      if (il > 1) { ix /= il; iy /= il; }
      const SPEED = 185;
      player.x = Math.max(player.r, Math.min(W - player.r, player.x + ix * SPEED * dt));
      player.y = Math.max(player.r, Math.min(H - player.r, player.y + iy * SPEED * dt));

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnEnemy();
        spawnTimer = Math.max(0.3, 1.15 - wave * 0.07) * (0.75 + Math.random() * 0.5);
      }

      fireTimer -= dt;
      if (fireTimer <= 0) { fire(); fireTimer = 0.26; }

      for (const e of enemies) {
        if (e.dead) continue;
        const dx = player.x - e.x, dy = player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.x += (dx / d) * e.spd * dt;
        e.y += (dy / d) * e.spd * dt;
        if (d < e.r + player.r) {
          e.dead = true;
          burst(e.x, e.y, e.col);
          hp = Math.max(0, hp - (e.r > 16 ? 15 : 10));
          hitFlash = 0.25;
          lifeEl.textContent = String(hp);
          if (hp <= 0) { gameOver(); return; }
        }
      }

      for (const b of bullets) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || b.x < -10 || b.x > W + 10 || b.y < -10 || b.y > H + 10) { b.dead = true; continue; }
        for (const e of enemies) {
          if (e.dead) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) {
            b.dead = true;
            e.hp -= 1;
            if (e.hp <= 0) {
              e.dead = true;
              score += e.pts;
              scoreEl.textContent = String(score);
              burst(e.x, e.y, e.col);
            }
            break;
          }
        }
      }
      for (const pt of parts) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
      parts = parts.filter((x) => x.life > 0);
      enemies = enemies.filter((e) => !e.dead);
      bullets = bullets.filter((b) => !b.dead);
      if (hitFlash > 0) hitFlash -= dt;
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.07)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.restore();

      if (hitFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 77, 109, ${Math.min(0.35, hitFlash)})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 10;
      for (const e of enemies) {
        ctx.fillStyle = e.col; ctx.strokeStyle = e.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill();
        if (e.maxHp > 1) { ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.restore();

      ctx.save();
      for (const b of bullets) {
        ctx.fillStyle = '#fff7c2';
        ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 8;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      ctx.save();
      for (const pt of parts) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.max);
        ctx.fillStyle = pt.col;
        ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      }
      ctx.restore();

      ctx.save();
      ctx.shadowColor = '#00f0ff'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath(); ctx.arc(player.x, player.y, player.r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      if (joy.active) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(0, 240, 255, 0.25)';
        ctx.beginPath(); ctx.arc(joy.ox + joy.x * 44, joy.oy + joy.y * 44, 18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    function loop(ts) {
      if (!running) return;
      const dt = Math.min(0.05, (ts - (lastTs || ts)) / 1000);
      lastTs = ts;
      update(dt);
      if (!running) return;
      draw();
      raf = requestAnimationFrame(loop);
    }

    function start() {
      resize();
      cancelAnimationFrame(raf);
      reset();
      readyEl.style.display = 'none';
      startBtn.textContent = t('aim_restart');
      running = true;
      lastTs = 0;
      raf = requestAnimationFrame(loop);
    }

    function onPointerDown(ev) {
      if (!running) return;
      const rect = canvas.getBoundingClientRect();
      joy.active = true;
      joy.ox = ev.clientX - rect.left;
      joy.oy = ev.clientY - rect.top;
      joy.x = 0; joy.y = 0;
      canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId);
    }
    function onPointerMove(ev) {
      if (!joy.active) return;
      const rect = canvas.getBoundingClientRect();
      const dx = (ev.clientX - rect.left) - joy.ox;
      const dy = (ev.clientY - rect.top) - joy.oy;
      const len = Math.hypot(dx, dy);
      if (len > 0) { joy.x = dx / Math.max(len, 44); joy.y = dy / Math.max(len, 44); }
    }
    function onPointerUp() { joy.active = false; joy.x = 0; joy.y = 0; }
    function onKey(e) { keys[e.code] = e.type === 'keydown'; }
    function onResize() { resize(); draw(); }

    resize();
    reset();
    draw();
    startBtn.addEventListener('click', start);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('resize', onResize);

    aimCleanup = () => {
      running = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('resize', onResize);
    };
  }

  // ---------- router ----------
  function route() {
    const hash = location.hash || '#/';
    setActiveNav();
    if (hash.startsWith('#/dashboard')) return viewDashboard();
    if (hash.startsWith('#/aim')) return viewAim();
    if (hash.startsWith('#/ff')) return viewFF();
    if (hash.startsWith('#/esp')) return viewESP();
    if (hash.startsWith('#/game')) return viewGame();
    if (hash.startsWith('#/admin')) return viewAdmin();
    return viewHome();
  }

  langSel.addEventListener('change', () => {
    lang = langSel.value;
    applyLang();
    route();
  });
  window.addEventListener('hashchange', route);

  document.getElementById('year').textContent = new Date().getFullYear();
  applyLang();
  route();
})();
