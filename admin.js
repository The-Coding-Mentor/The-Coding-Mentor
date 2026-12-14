(() => {
  const Data = window.AdmissionDataService;
  const ADMIN_SESSION_KEY = 'admission_scholar_admin_session';
  const THEME_STORAGE_KEY = 'admission_scholar_theme';

  const state = {
    session: null, // { access_token, refresh_token, expires_at, user }
    activeTab: 'applications',
    apps: [],
    colleges: [],
    collegesTotal: 0,
    collegesPage: 1,
    collegesQuery: '',
    parsedImportRows: [],
  };

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInr(val) {
    const n = Number(val);
    if (!val && val !== 0) return '—';
    if (n === 0) return '₹0';
    if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
    return `₹${n.toLocaleString('en-IN')}`;
  }

  // --- Theme ---
  const themeBtn = document.getElementById('themeToggle');
  themeBtn?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* ignore */ }
  });

  // --- Supabase Auth & Admin API Helpers ---
  function getSupaCfg() {
    const cfg = Data.getConfig();
    if (!cfg.isSupabase) throw new Error('Supabase URL and key are not configured in config.js.');
    return cfg;
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    state.session = session;
    try {
      if (session) sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore
    }
  }

  async function authSignIn(email, password) {
    const cfg = getSupaCfg();
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error_description || json.msg || 'Invalid email or password.');
    }
    return {
      access_token: json.access_token,
      refresh_token: json.refresh_token,
      expires_at: Date.now() + (Number(json.expires_in || 3600) * 1000) - 30000,
      user: json.user,
    };
  }

  async function refreshSessionIfNeeded(session) {
    if (!session) return null;
    if (Date.now() < Number(session.expires_at || 0)) return session;
    if (!session.refresh_token) return null;

    const cfg = getSupaCfg();
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const next = {
      access_token: json.access_token,
      refresh_token: json.refresh_token,
      expires_at: Date.now() + (Number(json.expires_in || 3600) * 1000) - 30000,
      user: json.user,
    };
    saveSession(next);
    return next;
  }

  async function adminRest(path, options = {}) {
    const cfg = getSupaCfg();
    const session = await refreshSessionIfNeeded(state.session);
    if (!session || !session.access_token) {
      showLoginScreen('Session expired. Please sign in again.');
      throw new Error('Authentication required.');
    }

    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: cfg.anonKey,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      throw new Error((data && data.message) || `Request failed (${res.status})`);
    }

    const cr = res.headers.get('content-range');
    let total = null;
    if (cr && cr.includes('/')) {
      const part = cr.split('/')[1];
      if (part !== '*') total = Number(part);
    }
    return { data, total };
  }

  async function verifyAdminRole() {
    const { data } = await adminRest('rpc/is_admin', { method: 'POST', body: '{}' });
    return data === true;
  }

  // --- Screen Switching ---
  const loginView = document.getElementById('adminLoginView');
  const dashboardView = document.getElementById('adminDashboard');
  const signOutBtn = document.getElementById('adminSignOutBtn');
  const emailBadge = document.getElementById('adminUserEmail');

  function showLoginScreen(errorMsg = '') {
    saveSession(null);
    if (loginView) loginView.hidden = false;
    if (dashboardView) dashboardView.hidden = true;
    if (signOutBtn) signOutBtn.hidden = true;
    if (emailBadge) emailBadge.hidden = true;
    const msgEl = document.getElementById('adminLoginMsg');
    if (msgEl) {
      msgEl.textContent = errorMsg;
      msgEl.className = errorMsg ? 'form-feedback error' : 'form-feedback';
    }
  }

  async function showDashboard() {
    if (loginView) loginView.hidden = true;
    if (dashboardView) dashboardView.hidden = false;
    if (signOutBtn) signOutBtn.hidden = false;
    if (emailBadge) {
      emailBadge.textContent = state.session?.user?.email || '';
      emailBadge.hidden = false;
    }
    await loadAllAdminData();
  }

  // --- Login & Sign Out ---
  document.getElementById('adminLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('adminLoginMsg');
    const submitBtn = document.getElementById('adminLoginSubmitBtn');
    const email = document.getElementById('adminEmailInput').value.trim();
    const password = document.getElementById('adminPasswordInput').value;

    msgEl.textContent = 'Signing in...';
    msgEl.className = 'form-feedback';
    submitBtn.disabled = true;

    try {
      const session = await authSignIn(email, password);
      saveSession(session);
      const isAdmin = await verifyAdminRole();
      if (!isAdmin) {
        showLoginScreen('Access denied: this account is not authorized in public.admin_users.');
        return;
      }
      e.target.reset();
      await showDashboard();
    } catch (err) {
      showLoginScreen(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  signOutBtn?.addEventListener('click', async () => {
    try {
      const cfg = getSupaCfg();
      if (state.session?.access_token) {
        await fetch(`${cfg.url}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            apikey: cfg.anonKey,
            Authorization: `Bearer ${state.session.access_token}`,
          },
        });
      }
    } catch {
      // Ignore logout network error
    }
    showLoginScreen();
  });

  // --- Dashboard Loaders ---
  async function loadAllAdminData() {
    await Promise.all([
      loadKpis(),
      loadApplications(),
      loadAdminColleges(),
      loadModeration(),
    ]);
  }

  async function loadKpis() {
    try {
      const [facets, appsRes, qaRes, revRes] = await Promise.all([
        Data.fetchFacets(),
        adminRest('applications?select=id&limit=1', { headers: { Prefer: 'count=exact' } }),
        adminRest('questions?select=id&answer=is.null&limit=1', { headers: { Prefer: 'count=exact' } }),
        adminRest('reviews?select=id&limit=1', { headers: { Prefer: 'count=exact' } }),
      ]);
      document.getElementById('kpiColleges').textContent = Number(facets.totalCount || 0).toLocaleString('en-IN');
      document.getElementById('kpiApplications').textContent = String(appsRes.total ?? 0);
      document.getElementById('kpiPendingQa').textContent = String(qaRes.total ?? 0);
      document.getElementById('kpiReviews').textContent = String(revRes.total ?? 0);
    } catch (err) {
      console.error(err);
    }
  }

  // --- Tab 1: Applications ---
  async function loadApplications() {
    const tbody = document.getElementById('adminAppsBody');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="7" class="muted-small">Loading applications...</td></tr>';
    try {
      const { data } = await adminRest('applications?select=*&order=created_at.desc&limit=100');
      state.apps = data || [];
      if (!state.apps.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="muted-small">No student applications yet.</td></tr>';
        return;
      }
      tbody.innerHTML = state.apps.map((a) => `
        <tr>
          <td><strong>${escapeHtml(a.full_name)}</strong><div class="table-sub">${escapeHtml(new Date(a.created_at).toLocaleDateString())}</div></td>
          <td><div>${escapeHtml(a.email)}</div><div class="table-sub">${escapeHtml(a.phone)}</div></td>
          <td><div>${escapeHtml(a.target_stream)}</div><div class="table-sub">${escapeHtml(a.exam_score || a.preferred_city || '—')}</div></td>
          <td>${escapeHtml((a.college_slugs || []).join(', ') || 'General Counselling')}</td>
          <td><span class="table-sub">${escapeHtml(a.notes || '—')}</span></td>
          <td>
            <select class="status-select" data-app-status="${escapeHtml(a.id)}">
              ${['submitted', 'contacted', 'shortlisted', 'enrolled', 'archived'].map((st) => `<option value="${st}" ${a.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </td>
          <td><button type="button" class="btn-danger" data-delete-app="${escapeHtml(a.id)}">Delete</button></td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" class="form-feedback error">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  document.getElementById('adminAppsBody')?.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-app-status]');
    if (!sel) return;
    const id = sel.getAttribute('data-app-status');
    try {
      await adminRest(`applications?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ status: sel.value }),
      });
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('adminAppsBody')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-app]');
    if (!btn) return;
    if (!confirm('Delete this application record?')) return;
    const id = btn.getAttribute('data-delete-app');
    try {
      await adminRest(`applications?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadApplications();
      await loadKpis();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('refreshAppsBtn')?.addEventListener('click', loadApplications);

  document.getElementById('exportAppsCsvBtn')?.addEventListener('click', () => {
    if (!state.apps.length) return;
    const headers = ['created_at', 'full_name', 'email', 'phone', 'target_stream', 'exam_score', 'preferred_city', 'college_slugs', 'status', 'notes'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...state.apps.map((a) => headers.map((h) => esc(Array.isArray(a[h]) ? a[h].join('; ') : a[h])).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'admission-scholar-applications.csv';
    link.click();
    URL.revokeObjectURL(url);
  });

  // --- Tab 2: Manage Colleges ---
  async function loadAdminColleges() {
    const tbody = document.getElementById('adminCollegesBody');
    const ind = document.getElementById('adminColPageInd');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="6" class="muted-small">Loading institutions...</td></tr>';
    try {
      const res = await Data.fetchColleges({
        query: state.collegesQuery,
        page: state.collegesPage,
        pageSize: 15,
        sort: 'nirf_asc',
      });
      state.colleges = res.items || [];
      state.collegesTotal = res.total || 0;
      const totalPages = Math.max(1, Math.ceil(state.collegesTotal / 15));
      if (ind) ind.textContent = `Page ${state.collegesPage} of ${totalPages} (${state.collegesTotal.toLocaleString('en-IN')} total)`;

      tbody.innerHTML = state.colleges.map((c) => `
        <tr>
          <td>
            <strong>${escapeHtml(c.aishe_code || '—')}</strong>
            <div class="table-sub">${c.nirf_rank ? `NIRF #${escapeHtml(c.nirf_rank)}` : 'Unranked'}</div>
          </td>
          <td><strong>${escapeHtml(c.name)}</strong><div class="table-sub">${escapeHtml(c.slug)}</div></td>
          <td>${escapeHtml(c.city)}, ${escapeHtml(c.state)}</td>
          <td>${escapeHtml(c.category || '—')} &bull; ${escapeHtml(c.ownership)}</td>
          <td><span class="fee-green">${escapeHtml(formatInr(c.total_fees_min))}</span><div class="table-sub">${c.avg_package_lpa ? `Avg ₹${c.avg_package_lpa}L` : ''}</div></td>
          <td>
            <div class="btn-row">
              <button type="button" class="btn-outline btn-sm" data-edit-college="${escapeHtml(c.slug)}">Edit</button>
              <button type="button" class="btn-danger" data-delete-college="${escapeHtml(c.id)}" data-delete-name="${escapeHtml(c.name)}">Delete</button>
            </div>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="form-feedback error">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  document.getElementById('adminCollegeSearchBtn')?.addEventListener('click', () => {
    state.collegesQuery = document.getElementById('adminCollegeSearch').value.trim();
    state.collegesPage = 1;
    loadAdminColleges();
  });
  document.getElementById('adminCollegeSearch')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      state.collegesQuery = e.target.value.trim();
      state.collegesPage = 1;
      loadAdminColleges();
    }
  });
  document.getElementById('adminPrevColBtn')?.addEventListener('click', () => {
    if (state.collegesPage > 1) { state.collegesPage -= 1; loadAdminColleges(); }
  });
  document.getElementById('adminNextColBtn')?.addEventListener('click', () => {
    const maxP = Math.ceil(state.collegesTotal / 15);
    if (state.collegesPage < maxP) { state.collegesPage += 1; loadAdminColleges(); }
  });

  const colModal = document.getElementById('adminCollegeModal');
  function openCollegeModal(col = null) {
    document.getElementById('adminCollegeModalTitle').textContent = col ? `Edit: ${col.name}` : 'Add New Institution';
    document.getElementById('editCollegeId').value = col ? col.id : '';
    document.getElementById('editColName').value = col ? col.name : '';
    document.getElementById('editColSlug').value = col ? col.slug : '';
    document.getElementById('editColShort').value = col?.short_name || '';
    document.getElementById('editColCode').value = col?.aishe_code || '';
    document.getElementById('editColCity').value = col?.city || '';
    document.getElementById('editColState').value = col?.state || '';
    document.getElementById('editColOwnership').value = col?.ownership || 'Government';
    document.getElementById('editColCategory').value = col?.category || 'college';
    document.getElementById('editColNirf').value = col?.nirf_rank || '';
    document.getElementById('editColFeeMin').value = col?.total_fees_min ?? '';
    document.getElementById('editColFeeMax').value = col?.total_fees_max ?? '';
    document.getElementById('editColAvgPkg').value = col?.avg_package_lpa ?? '';
    document.getElementById('editColStreams').value = (col?.streams || []).join(', ');
    document.getElementById('editColExams').value = (col?.exams_accepted || []).join(', ');
    document.getElementById('editColWebsite').value = col?.website || '';
    document.getElementById('editColOverview').value = col?.overview || '';
    document.getElementById('adminCollegeFormMsg').textContent = '';
    colModal.hidden = false;
  }

  document.getElementById('adminAddCollegeBtn')?.addEventListener('click', () => openCollegeModal(null));

  document.getElementById('adminCollegesBody')?.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-college]');
    if (editBtn) {
      const slug = editBtn.getAttribute('data-edit-college');
      const col = state.colleges.find((c) => c.slug === slug);
      if (col) openCollegeModal(col);
      return;
    }
    const delBtn = e.target.closest('[data-delete-college]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-college');
      const name = delBtn.getAttribute('data-delete-name');
      if (!confirm(`Delete "${name}" permanently?`)) return;
      try {
        await adminRest(`colleges?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
        await loadAdminColleges();
        await loadKpis();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  document.getElementById('adminCollegeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('adminCollegeFormMsg');
    const existingId = document.getElementById('editCollegeId').value.trim();
    const splitCsv = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
    const numOrNull = (v) => (v === '' ? null : Number(v));

    const payload = {
      name: document.getElementById('editColName').value.trim(),
      slug: document.getElementById('editColSlug').value.trim(),
      short_name: document.getElementById('editColShort').value.trim() || null,
      aishe_code: document.getElementById('editColCode').value.trim() || null,
      city: document.getElementById('editColCity').value.trim(),
      state: document.getElementById('editColState').value.trim(),
      ownership: document.getElementById('editColOwnership').value,
      category: document.getElementById('editColCategory').value,
      nirf_rank: numOrNull(document.getElementById('editColNirf').value),
      total_fees_min: numOrNull(document.getElementById('editColFeeMin').value),
      total_fees_max: numOrNull(document.getElementById('editColFeeMax').value),
      avg_package_lpa: numOrNull(document.getElementById('editColAvgPkg').value),
      streams: splitCsv(document.getElementById('editColStreams').value),
      exams_accepted: splitCsv(document.getElementById('editColExams').value),
      website: document.getElementById('editColWebsite').value.trim() || null,
      overview: document.getElementById('editColOverview').value.trim() || null,
    };

    try {
      if (existingId) {
        await adminRest(`colleges?id=eq.${encodeURIComponent(existingId)}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify(payload),
        });
      } else {
        await adminRest('colleges', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify(payload),
        });
      }
      msgEl.textContent = 'Institution saved!';
      msgEl.className = 'form-feedback success';
      await loadAdminColleges();
      await loadKpis();
      setTimeout(() => { colModal.hidden = true; }, 600);
    } catch (err) {
      msgEl.textContent = err.message;
      msgEl.className = 'form-feedback error';
    }
  });

  // --- Tab 3: Q&A & Reviews Moderation ---
  async function loadModeration() {
    const qaWrap = document.getElementById('adminQaList');
    const revWrap = document.getElementById('adminReviewsList');
    if (!qaWrap || !revWrap) return;

    try {
      const [qaRes, revRes] = await Promise.all([
        adminRest('questions?select=id,author_name,question,answer,answered_by,created_at,colleges(name,slug)&order=created_at.desc&limit=25'),
        adminRest('reviews?select=id,author_name,title,overall_rating,verified,created_at,colleges(name,slug)&order=created_at.desc&limit=25'),
      ]);

      const questions = qaRes.data || [];
      qaWrap.innerHTML = questions.length
        ? questions.map((q) => `
          <div class="predictor-card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong>Q: ${escapeHtml(q.question)}</strong>
              <span class="table-sub">${escapeHtml(q.colleges?.name || '')}</span>
            </div>
            <p class="table-sub">Asked by ${escapeHtml(q.author_name)}</p>
            <div class="admin-search-row">
              <input type="text" value="${escapeHtml(q.answer || '')}" placeholder="Type official counselor answer..." data-qa-input="${escapeHtml(q.id)}" style="flex:1;" />
              <button type="button" class="btn-orange btn-sm" data-save-qa="${escapeHtml(q.id)}">Save Answer</button>
              <button type="button" class="btn-danger" data-delete-qa="${escapeHtml(q.id)}">Delete</button>
            </div>
          </div>
        `).join('')
        : '<p class="muted-small">No questions yet.</p>';

      const reviews = revRes.data || [];
      revWrap.innerHTML = reviews.length
        ? reviews.map((r) => `
          <div class="predictor-card">
            <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong>${escapeHtml(r.title)} (&#9733; ${escapeHtml(r.overall_rating)})</strong>
              <span class="table-sub">${escapeHtml(r.colleges?.name || '')}</span>
            </div>
            <p class="table-sub">By ${escapeHtml(r.author_name)} &bull; ${r.verified ? 'Verified' : 'Unverified'}</p>
            <div class="btn-row">
              <button type="button" class="btn-outline btn-sm" data-toggle-verify="${escapeHtml(r.id)}" data-cur="${r.verified}">${r.verified ? 'Mark Unverified' : 'Mark Verified'}</button>
              <button type="button" class="btn-danger" data-delete-rev="${escapeHtml(r.id)}">Delete</button>
            </div>
          </div>
        `).join('')
        : '<p class="muted-small">No reviews yet.</p>';
    } catch (err) {
      qaWrap.innerHTML = `<p class="form-feedback error">${escapeHtml(err.message)}</p>`;
    }
  }

  document.getElementById('refreshModerationBtn')?.addEventListener('click', loadModeration);

  document.getElementById('adminQaList')?.addEventListener('click', async (e) => {
    const saveBtn = e.target.closest('[data-save-qa]');
    if (saveBtn) {
      const id = saveBtn.getAttribute('data-save-qa');
      const input = document.querySelector(`[data-qa-input="${id}"]`);
      const answer = input ? input.value.trim() : '';
      try {
        await adminRest(`questions?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ answer, answered_by: 'Admission Scholar Counselor' }),
        });
        await loadModeration();
        await loadKpis();
      } catch (err) {
        alert(err.message);
      }
      return;
    }
    const delBtn = e.target.closest('[data-delete-qa]');
    if (delBtn && confirm('Delete this question?')) {
      const id = delBtn.getAttribute('data-delete-qa');
      await adminRest(`questions?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadModeration();
      await loadKpis();
    }
  });

  document.getElementById('adminReviewsList')?.addEventListener('click', async (e) => {
    const verBtn = e.target.closest('[data-toggle-verify]');
    if (verBtn) {
      const id = verBtn.getAttribute('data-toggle-verify');
      const cur = verBtn.getAttribute('data-cur') === 'true';
      await adminRest(`reviews?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ verified: !cur }),
      });
      await loadModeration();
      return;
    }
    const delBtn = e.target.closest('[data-delete-rev]');
    if (delBtn && confirm('Delete this review?')) {
      const id = delBtn.getAttribute('data-delete-rev');
      await adminRest(`reviews?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadModeration();
      await loadKpis();
    }
  });

  // --- Tab 4 & 5: Bulk CSV & ScholarDB Sync ---
  document.getElementById('downloadSampleCsvBtn')?.addEventListener('click', () => {
    const blob = new Blob([Data.getSampleCsv()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'admission-scholar-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('importFileInput')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const preview = document.getElementById('importPreviewBox');
    if (!file || !preview) return;
    const text = await file.text();
    const rows = file.name.toLowerCase().endsWith('.json')
      ? (JSON.parse(text) || []).map(Data.normalizeImportedCollege).filter((c) => c.name && c.city && c.state)
      : Data.parseCsv(text);
    state.parsedImportRows = rows;
    preview.hidden = false;
    preview.innerHTML = rows.length
      ? `<strong>${rows.length} colleges parsed</strong> — ${rows.slice(0, 3).map((r) => escapeHtml(r.name)).join(', ')}`
      : 'No valid rows found (requires name, city, state).';
  });

  document.getElementById('csvImportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('importResultMsg');
    if (!state.parsedImportRows.length) {
      msg.textContent = 'Select a valid CSV or JSON file first.';
      msg.className = 'form-feedback error';
      return;
    }
    try {
      const session = await refreshSessionIfNeeded(state.session);
      const res = await Data.bulkImportColleges(state.parsedImportRows, session?.access_token);
      msg.textContent = `Imported ${res.count} colleges into Supabase.`;
      msg.className = 'form-feedback success';
      await loadAdminColleges();
      await loadKpis();
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'form-feedback error';
    }
  });

  document.getElementById('saveScholarDbKeyBtn')?.addEventListener('click', () => {
    const key = document.getElementById('scholarDbKeyInput')?.value.trim() || '';
    Data.saveRuntimeScholarDbKey(key);
    const msg = document.getElementById('scholarDbMsg');
    msg.textContent = key ? 'ScholarDB API key saved locally in browser storage.' : 'Cleared ScholarDB API key.';
    msg.className = 'form-feedback success';
  });

  document.getElementById('scholarDbSyncForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('scholarDbMsg');
    const apiKey = document.getElementById('scholarDbKeyInput')?.value.trim() || '';
    if (!apiKey) {
      msg.textContent = 'Enter your ScholarDB API key (udb_...) first.';
      msg.className = 'form-feedback error';
      return;
    }
    Data.saveRuntimeScholarDbKey(apiKey);
    msg.textContent = 'Syncing from ScholarDB...';
    msg.className = 'form-feedback';
    try {
      const session = await refreshSessionIfNeeded(state.session);
      const res = await Data.syncScholarDbToSupabase({
        apiKey,
        category: document.getElementById('scholarDbCategory').value,
        state: document.getElementById('scholarDbState').value.trim(),
        page: Number(document.getElementById('scholarDbPage').value) || 1,
        limit: Number(document.getElementById('scholarDbLimit').value) || 250,
        supabaseAdminToken: session?.access_token,
      });
      const rem = res.rate && res.rate.remaining ? ` (${res.rate.remaining} daily requests left)` : '';
      msg.textContent = `Synced ${res.imported} institutions into Supabase${rem}.`;
      msg.className = 'form-feedback success';
      await loadAdminColleges();
      await loadKpis();
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'form-feedback error';
    }
  });

  // --- Tabs & Modals ---
  document.getElementById('adminNavTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-admin-tab]');
    if (!btn) return;
    const t = btn.getAttribute('data-admin-tab');
    state.activeTab = t;
    document.querySelectorAll('#adminNavTabs .pill-tab').forEach((b) => b.classList.toggle('active', b === btn));
    document.getElementById('tabPanelApplications').hidden = t !== 'applications';
    document.getElementById('tabPanelColleges').hidden = t !== 'colleges';
    document.getElementById('tabPanelModeration').hidden = t !== 'moderation';
    document.getElementById('tabPanelImport').hidden = t !== 'import';
    document.getElementById('tabPanelScholardb').hidden = t !== 'scholardb';
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = document.getElementById(btn.getAttribute('data-close-modal'));
      if (m) m.hidden = true;
    });
  });

  // --- Init ---
  (async () => {
    const sdbInput = document.getElementById('scholarDbKeyInput');
    if (sdbInput) sdbInput.value = Data.getScholarDbKey();

    const saved = readSession();
    if (saved) {
      state.session = await refreshSessionIfNeeded(saved);
      if (state.session) {
        try {
          if (await verifyAdminRole()) {
            await showDashboard();
            return;
          }
        } catch {
          // Fall through to login screen
        }
      }
    }
    showLoginScreen();
  })();
})();
