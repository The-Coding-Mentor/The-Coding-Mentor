(() => {
  const Data = window.AdmissionDataService;
  const THEME_STORAGE_KEY = 'admission_scholar_theme';

  const state = {
    query: '',
    stream: 'All',
    state: '',
    ownership: '',
    exam: '',
    maxFee: 0,
    sort: 'nirf_asc',
    page: 1,
    total: 0,
    pageSize: 12,
    items: [],
    compareList: [], // array of college summary objects (max 3)
    cafList: [], // array of { slug, name }
    activeCollege: null,
    activeDetailTab: 'overview',
    parsedImportRows: [],
  };

  // --- Theme toggle ---
  const themeToggleBtn = document.getElementById('themeToggle');
  const themeToggleText = document.getElementById('themeToggleText');
  const colorSchemeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-label', `Switch to ${resolved === 'light' ? 'dark' : 'light'} mode`);
      themeToggleBtn.setAttribute('aria-pressed', String(resolved === 'light'));
    }
    if (themeToggleText) {
      themeToggleText.textContent = resolved === 'light' ? 'Dark' : 'Light';
    }
  }

  applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
    });
  }

  if (colorSchemeMedia && typeof colorSchemeMedia.addEventListener === 'function') {
    colorSchemeMedia.addEventListener('change', (event) => {
      try {
        if (localStorage.getItem(THEME_STORAGE_KEY)) return;
      } catch {
        // Ignore
      }
      applyTheme(event.matches ? 'light' : 'dark');
    });
  }

  // --- Helpers ---
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInr(amount) {
    const num = Number(amount);
    if (amount === null || amount === undefined || Number.isNaN(num)) return 'N/A';
    if (num === 0) return 'Free / ₹0';
    if (num >= 100000) {
      const lakhs = num / 100000;
      return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
    }
    return `₹${num.toLocaleString('en-IN')}`;
  }

  function formatFeeRange(min, max) {
    if (min === 0 && (!max || max <= 50000)) return 'Nominal / Free';
    if (min && max && min !== max) return `${formatInr(min)} – ${formatInr(max)}`;
    return formatInr(min || max);
  }

  function formatPackage(lpa) {
    const num = Number(lpa);
    if (!num) return 'N/A';
    return `₹${num.toFixed(1)} LPA`;
  }

  // --- DOM Elements ---
  const yearEl = document.getElementById('year');
  const dataModeLabel = document.getElementById('dataModeLabel');
  const openImportModalBtn = document.getElementById('openImportModalBtn');
  const searchInput = document.getElementById('searchInput');
  const searchBtn = document.getElementById('searchBtn');
  const streamPills = document.getElementById('streamPills');
  const stateFilter = document.getElementById('stateFilter');
  const ownershipFilter = document.getElementById('ownershipFilter');
  const examFilter = document.getElementById('examFilter');
  const maxFeeFilter = document.getElementById('maxFeeFilter');
  const sortSelect = document.getElementById('sortSelect');
  const resetFiltersBtn = document.getElementById('resetFiltersBtn');
  const resultsSummary = document.getElementById('resultsSummary');
  const collegeGrid = document.getElementById('collegeGrid');
  const paginationBar = document.getElementById('paginationBar');
  const prevPageBtn = document.getElementById('prevPageBtn');
  const nextPageBtn = document.getElementById('nextPageBtn');
  const pageIndicator = document.getElementById('pageIndicator');

  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  function updateDataModeBadge() {
    const cfg = Data.getConfig();
    if (dataModeLabel) {
      dataModeLabel.textContent = cfg.isSupabase ? 'Supabase Live' : 'Starter DB';
    }
    if (openImportModalBtn) {
      openImportModalBtn.classList.toggle('live', cfg.isSupabase);
    }
  }

  async function populateFacets() {
    try {
      const facets = await Data.fetchFacets();
      fillSelect(stateFilter, facets.states, 'All States');
      fillSelect(ownershipFilter, facets.ownerships, 'All Types');
      fillSelect(examFilter, facets.exams, 'All Exams');

      // Populate CAF college dropdown from current starter/first batch
      const allRes = await Data.fetchColleges({ page: 1, pageSize: 100 });
      const cafSelect = document.getElementById('cafAddCollegeSelect');
      if (cafSelect) {
        cafSelect.innerHTML = '<option value="">Choose a college...</option>' +
          allRes.items.map((c) => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.short_name || c.name)} (${escapeHtml(c.city)})</option>`).join('');
      }
    } catch (err) {
      console.error(err);
    }
  }

  function fillSelect(selectEl, items, defaultLabel) {
    if (!selectEl) return;
    const current = selectEl.value;
    selectEl.innerHTML = `<option value="">${escapeHtml(defaultLabel)}</option>` +
      items.map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('');
    if (items.includes(current)) {
      selectEl.value = current;
    }
  }

  async function loadDirectory() {
    if (resultsSummary) resultsSummary.textContent = 'Loading colleges...';
    try {
      const res = await Data.fetchColleges({
        query: state.query,
        stream: state.stream,
        state: state.state,
        ownership: state.ownership,
        exam: state.exam,
        maxFee: state.maxFee,
        sort: state.sort,
        page: state.page,
      });

      state.items = res.items;
      state.total = res.total;
      state.pageSize = res.pageSize;

      renderDirectory();
    } catch (err) {
      if (collegeGrid) {
        collegeGrid.innerHTML = `<div class="empty-state">Unable to load colleges: ${escapeHtml(err.message)}</div>`;
      }
      if (resultsSummary) resultsSummary.textContent = 'Error loading directory';
    }
  }

  function renderDirectory() {
    if (!collegeGrid) return;
    const start = state.total === 0 ? 0 : (state.page - 1) * state.pageSize + 1;
    const end = Math.min(state.total, state.page * state.pageSize);
    if (resultsSummary) {
      resultsSummary.textContent = state.total === 0
        ? 'No colleges match these filters.'
        : `Showing ${start}–${end} of ${state.total} colleges`;
    }

    if (state.items.length === 0) {
      collegeGrid.innerHTML = `<div class="empty-state">No colleges matched your filters. Try clearing one or more filters or importing more institutions via CSV.</div>`;
      if (paginationBar) paginationBar.hidden = true;
      return;
    }

    collegeGrid.innerHTML = state.items.map((col) => {
      const inCompare = state.compareList.some((c) => c.slug === col.slug);
      const inCaf = state.cafList.some((c) => c.slug === col.slug);
      const nirfBadge = col.nirf_rank ? `<span class="badge">NIRF #${escapeHtml(col.nirf_rank)}</span>` : '';
      const chips = [...(col.streams || []).slice(0, 2), ...(col.exams_accepted || []).slice(0, 2)];

      return `
        <article class="college-card">
          <div class="card-top">
            <div class="badge-row">
              ${nirfBadge}
              <span class="badge badge-neutral">${escapeHtml(col.ownership)}</span>
            </div>
            <span class="rating-pill">&#9733; ${escapeHtml(Number(col.rating_avg || 0).toFixed(1))}</span>
          </div>

          <div>
            <h3 class="college-title">${escapeHtml(col.name)}</h3>
            <p class="college-location">${escapeHtml(col.city)}, ${escapeHtml(col.state)}${col.established_year ? ` &middot; Est. ${escapeHtml(col.established_year)}` : ''}</p>
          </div>

          <div class="card-metrics">
            <div>
              <span class="metric-label">Total Fees</span>
              <span class="metric-value">${escapeHtml(formatFeeRange(col.total_fees_min, col.total_fees_max))}</span>
            </div>
            <div>
              <span class="metric-label">Avg Package</span>
              <span class="metric-value">${escapeHtml(formatPackage(col.avg_package_lpa))}</span>
            </div>
            <div>
              <span class="metric-label">Scholarships</span>
              <span class="metric-value">${col.scholarship_available !== false ? 'Available' : 'Limited'}</span>
            </div>
          </div>

          <div class="chip-list">
            ${chips.map((tag) => `<span class="chip">${escapeHtml(tag)}</span>`).join('')}
          </div>

          <div class="card-actions">
            <button type="button" class="btn-primary" data-action="details" data-slug="${escapeHtml(col.slug)}">View Details</button>
            <button type="button" class="btn-secondary ${inCompare ? 'active' : ''}" data-action="compare" data-slug="${escapeHtml(col.slug)}">${inCompare ? 'Compared' : '+ Compare'}</button>
            <button type="button" class="btn-secondary ${inCaf ? 'active' : ''}" data-action="apply" data-slug="${escapeHtml(col.slug)}">${inCaf ? 'Shortlisted' : 'Apply'}</button>
          </div>
        </article>
      `;
    }).join('');

    const totalPages = Math.max(1, Math.ceil(state.total / state.pageSize));
    if (paginationBar) {
      paginationBar.hidden = totalPages <= 1;
      if (pageIndicator) pageIndicator.textContent = `Page ${state.page} of ${totalPages}`;
      if (prevPageBtn) prevPageBtn.disabled = state.page <= 1;
      if (nextPageBtn) nextPageBtn.disabled = state.page >= totalPages;
    }
  }

  // --- Search & Filters Events ---
  let searchDebounce = null;
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.query = searchInput.value;
        state.page = 1;
        loadDirectory();
      }, 220);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        clearTimeout(searchDebounce);
        state.query = searchInput.value;
        state.page = 1;
        loadDirectory();
      }
    });
  }

  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      state.query = searchInput ? searchInput.value : '';
      state.page = 1;
      loadDirectory();
      document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (streamPills) {
    streamPills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-stream]');
      if (!btn) return;
      streamPills.querySelectorAll('.stream-pill').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      state.stream = btn.getAttribute('data-stream') || 'All';
      state.page = 1;
      loadDirectory();
    });
  }

  [
    [stateFilter, 'state'],
    [ownershipFilter, 'ownership'],
    [examFilter, 'exam'],
    [sortSelect, 'sort'],
  ].forEach(([el, key]) => {
    if (!el) return;
    el.addEventListener('change', () => {
      state[key] = el.value;
      state.page = 1;
      loadDirectory();
    });
  });

  if (maxFeeFilter) {
    maxFeeFilter.addEventListener('change', () => {
      state.maxFee = Number(maxFeeFilter.value) || 0;
      state.page = 1;
      loadDirectory();
    });
  }

  if (resetFiltersBtn) {
    resetFiltersBtn.addEventListener('click', () => {
      state.query = '';
      state.stream = 'All';
      state.state = '';
      state.ownership = '';
      state.exam = '';
      state.maxFee = 0;
      state.sort = 'nirf_asc';
      state.page = 1;

      if (searchInput) searchInput.value = '';
      if (stateFilter) stateFilter.value = '';
      if (ownershipFilter) ownershipFilter.value = '';
      if (examFilter) examFilter.value = '';
      if (maxFeeFilter) maxFeeFilter.value = '0';
      if (sortSelect) sortSelect.value = 'nirf_asc';
      streamPills?.querySelectorAll('.stream-pill').forEach((p) => {
        p.classList.toggle('active', p.getAttribute('data-stream') === 'All');
      });

      loadDirectory();
    });
  }

  if (prevPageBtn) {
    prevPageBtn.addEventListener('click', () => {
      if (state.page > 1) {
        state.page -= 1;
        loadDirectory();
      }
    });
  }

  if (nextPageBtn) {
    nextPageBtn.addEventListener('click', () => {
      const totalPages = Math.ceil(state.total / state.pageSize);
      if (state.page < totalPages) {
        state.page += 1;
        loadDirectory();
      }
    });
  }

  // --- Card Action Delegation ---
  if (collegeGrid) {
    collegeGrid.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const slug = btn.getAttribute('data-slug');
      const summary = state.items.find((c) => c.slug === slug);
      if (!slug || !summary) return;

      if (action === 'details') {
        await openCollegeDetail(slug);
      } else if (action === 'compare') {
        toggleCompare(summary);
      } else if (action === 'apply') {
        addToCaf(summary);
        document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  // --- College Detail Modal ---
  const collegeModal = document.getElementById('collegeModal');
  const detailTabs = document.getElementById('detailTabs');
  const modalCollegeTitle = document.getElementById('modalCollegeTitle');
  const modalCollegeLocation = document.getElementById('modalCollegeLocation');
  const modalBadges = document.getElementById('modalBadges');
  const modalCollegeBody = document.getElementById('modalCollegeBody');

  async function openCollegeDetail(slug, tab = 'overview') {
    if (!collegeModal || !modalCollegeBody) return;
    collegeModal.hidden = false;
    modalCollegeBody.innerHTML = '<p class="muted-small">Loading college profile...</p>';

    try {
      const detail = await Data.fetchCollegeDetails(slug);
      if (!detail) {
        modalCollegeBody.innerHTML = '<p class="muted-small">College details not found.</p>';
        return;
      }
      state.activeCollege = detail;
      state.activeDetailTab = tab;

      if (modalCollegeTitle) modalCollegeTitle.textContent = detail.name;
      if (modalCollegeLocation) {
        modalCollegeLocation.textContent = `${detail.city}, ${detail.state} • ${detail.ownership}${detail.campus_size ? ` • ${detail.campus_size}` : ''}`;
      }
      if (modalBadges) {
        modalBadges.innerHTML = [
          detail.nirf_rank ? `<span class="badge">NIRF #${escapeHtml(detail.nirf_rank)}${detail.nirf_category ? ` (${escapeHtml(detail.nirf_category)})` : ''}</span>` : '',
          `<span class="badge badge-neutral">&#9733; ${escapeHtml(Number(detail.rating_avg || 0).toFixed(1))} (${escapeHtml(detail.review_count || (detail.reviews || []).length)} reviews)</span>`,
          ...(detail.approvals || []).slice(0, 3).map((a) => `<span class="badge badge-neutral">${escapeHtml(a)}</span>`),
        ].join('');
      }

      detailTabs?.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
      });

      renderDetailTab();
    } catch (err) {
      modalCollegeBody.innerHTML = `<p class="form-message error">Error loading details: ${escapeHtml(err.message)}</p>`;
    }
  }

  if (detailTabs) {
    detailTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tab]');
      if (!btn || !state.activeCollege) return;
      state.activeDetailTab = btn.getAttribute('data-tab') || 'overview';
      detailTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderDetailTab();
    });
  }

  function renderDetailTab() {
    const col = state.activeCollege;
    if (!col || !modalCollegeBody) return;

    switch (state.activeDetailTab) {
      case 'courses': {
        const courses = col.courses || [];
        modalCollegeBody.innerHTML = courses.length
          ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Course</th><th>Degree</th><th>Duration</th><th>Total Fees</th><th>Intake</th><th>Exam &amp; Eligibility</th></tr></thead><tbody>${courses.map((c) => `
              <tr>
                <td><strong>${escapeHtml(c.name)}</strong></td>
                <td>${escapeHtml(c.degree)}</td>
                <td>${escapeHtml(c.duration)}</td>
                <td>${escapeHtml(formatInr(c.total_fees))}</td>
                <td>${escapeHtml(c.intake || '—')}</td>
                <td>${escapeHtml(c.exam_required || '')}${c.eligibility ? ` — ${escapeHtml(c.eligibility)}` : ''}</td>
              </tr>`).join('')}</tbody></table></div>`
          : `<p class="muted-small">Course-level table is not yet populated for this institution. Total fee range: ${escapeHtml(formatFeeRange(col.total_fees_min, col.total_fees_max))}.</p>`;
        break;
      }

      case 'cutoffs': {
        const cutoffs = col.cutoffs || [];
        modalCollegeBody.innerHTML = cutoffs.length
          ? `<div class="data-table-wrap"><table class="data-table"><thead><tr><th>Exam</th><th>Program</th><th>Category</th><th>Year</th><th>Closing Rank</th><th>Score / Percentile</th></tr></thead><tbody>${cutoffs.map((c) => `
              <tr>
                <td><strong>${escapeHtml(c.exam_name)}</strong></td>
                <td>${escapeHtml(c.program)}</td>
                <td>${escapeHtml(c.category)}</td>
                <td>${escapeHtml(c.year)}</td>
                <td>${escapeHtml(c.closing_rank || '—')}</td>
                <td>${escapeHtml(c.percentile_or_score || '—')}</td>
              </tr>`).join('')}</tbody></table></div>`
          : `<p class="muted-small">Accepted exams: ${escapeHtml((col.exams_accepted || []).join(', ') || 'See official website')}.</p>`;
        break;
      }

      case 'scholarships': {
        const scholarships = col.scholarships || [];
        modalCollegeBody.innerHTML = scholarships.length
          ? `<div class="detail-section">${scholarships.map((s) => `
              <div class="subcard">
                <div class="card-top">
                  <strong>${escapeHtml(s.title)}</strong>
                  <span class="badge">${escapeHtml(s.provider)}</span>
                </div>
                <p class="muted-small"><strong>Award:</strong> ${escapeHtml(s.amount_summary)}</p>
                <p class="muted-small"><strong>Eligibility:</strong> ${escapeHtml(s.eligibility || 'Merit / Need based')} ${s.deadline ? `&middot; <strong>Deadline:</strong> ${escapeHtml(s.deadline)}` : ''}</p>
                ${s.apply_url ? `<div><a class="btn-link" href="${escapeHtml(s.apply_url)}" target="_blank" rel="noopener noreferrer">Official Scholarship Portal &rarr;</a></div>` : ''}
              </div>`).join('')}</div>`
          : `<p class="muted-small">Institute and Government of India (NSP) scholarships are available for eligible students.</p>`;
        break;
      }

      case 'reviews': {
        const reviews = col.reviews || [];
        modalCollegeBody.innerHTML = `
          <div class="detail-section">
            <div class="subcard">
              <h3>Write a Student / Alumni Review</h3>
              <form id="reviewSubmitForm" class="stacked-form">
                <div class="form-grid-2">
                  <div class="form-field">
                    <label for="revAuthor">Your Name</label>
                    <input type="text" id="revAuthor" required placeholder="e.g. Priya Verma" />
                  </div>
                  <div class="form-field">
                    <label for="revProgram">Program &amp; Batch</label>
                    <input type="text" id="revProgram" placeholder="e.g. B.Tech CSE '25" />
                  </div>
                  <div class="form-field">
                    <label for="revRating">Overall Rating (1–5)</label>
                    <select id="revRating">
                      <option value="5">5.0 — Excellent</option>
                      <option value="4.5">4.5 — Very Good</option>
                      <option value="4">4.0 — Good</option>
                      <option value="3.5">3.5 — Decent</option>
                      <option value="3">3.0 — Average</option>
                    </select>
                  </div>
                  <div class="form-field">
                    <label for="revTitle">Headline</label>
                    <input type="text" id="revTitle" required placeholder="Summarize your experience" />
                  </div>
                </div>
                <div class="form-grid-2">
                  <div class="form-field">
                    <label for="revPros">Pros</label>
                    <input type="text" id="revPros" placeholder="Placements, faculty, campus life..." />
                  </div>
                  <div class="form-field">
                    <label for="revCons">Cons</label>
                    <input type="text" id="revCons" placeholder="Hostel, fees, workload..." />
                  </div>
                </div>
                <div class="btn-row">
                  <button type="submit" class="btn-primary">Post Review</button>
                  <span class="form-message" id="reviewFormMsg"></span>
                </div>
              </form>
            </div>

            ${reviews.length ? reviews.map((r) => `
              <div class="subcard">
                <div class="card-top">
                  <strong>${escapeHtml(r.title)}</strong>
                  <span class="badge">&#9733; ${escapeHtml(r.overall_rating)}${r.verified ? ' &middot; Verified' : ''}</span>
                </div>
                <p class="muted-small">${escapeHtml(r.author_name)}${r.program ? ` &middot; ${escapeHtml(r.program)}` : ''}${r.graduation_year ? ` (${escapeHtml(r.graduation_year)})` : ''}</p>
                ${r.pros ? `<p class="muted-small"><strong>Pros:</strong> ${escapeHtml(r.pros)}</p>` : ''}
                ${r.cons ? `<p class="muted-small"><strong>Cons:</strong> ${escapeHtml(r.cons)}</p>` : ''}
              </div>`).join('') : '<p class="muted-small">No reviews yet. Be the first to review!</p>'}
          </div>
        `;

        document.getElementById('reviewSubmitForm')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const msgEl = document.getElementById('reviewFormMsg');
          try {
            await Data.submitReview(col, {
              author_name: document.getElementById('revAuthor').value.trim(),
              program: document.getElementById('revProgram').value.trim(),
              overall_rating: Number(document.getElementById('revRating').value),
              title: document.getElementById('revTitle').value.trim(),
              pros: document.getElementById('revPros').value.trim(),
              cons: document.getElementById('revCons').value.trim(),
            });
            await openCollegeDetail(col.slug, 'reviews');
            loadDirectory();
          } catch (err) {
            if (msgEl) {
              msgEl.textContent = err.message;
              msgEl.className = 'form-message error';
            }
          }
        });
        break;
      }

      case 'qa': {
        const questions = col.questions || [];
        modalCollegeBody.innerHTML = `
          <div class="detail-section">
            <div class="subcard">
              <h3>Ask a Question</h3>
              <form id="qaSubmitForm" class="stacked-form">
                <div class="form-field">
                  <label for="qaAuthor">Your Name</label>
                  <input type="text" id="qaAuthor" required placeholder="e.g. Rohan S." />
                </div>
                <div class="form-field">
                  <label for="qaQuestion">Your Question</label>
                  <textarea id="qaQuestion" rows="2" required placeholder="Ask about cutoffs, hostel, scholarships, or placements..."></textarea>
                </div>
                <div class="btn-row">
                  <button type="submit" class="btn-primary">Submit Question</button>
                  <span class="form-message" id="qaFormMsg"></span>
                </div>
              </form>
            </div>

            ${questions.length ? questions.map((q) => `
              <div class="subcard">
                <strong>Q: ${escapeHtml(q.question)}</strong>
                <p class="muted-small">Asked by ${escapeHtml(q.author_name)}</p>
                ${q.answer
                  ? `<p class="muted-small"><strong>A (${escapeHtml(q.answered_by || 'Counselor')}):</strong> ${escapeHtml(q.answer)}</p>`
                  : `<p class="muted-small"><em>Awaiting counselor / alumni answer.</em></p>`}
              </div>`).join('') : '<p class="muted-small">No questions yet. Ask the first question above!</p>'}
          </div>
        `;

        document.getElementById('qaSubmitForm')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const msgEl = document.getElementById('qaFormMsg');
          try {
            await Data.submitQuestion(col, {
              author_name: document.getElementById('qaAuthor').value.trim(),
              question: document.getElementById('qaQuestion').value.trim(),
            });
            await openCollegeDetail(col.slug, 'qa');
          } catch (err) {
            if (msgEl) {
              msgEl.textContent = err.message;
              msgEl.className = 'form-message error';
            }
          }
        });
        break;
      }

      case 'overview':
      default: {
        modalCollegeBody.innerHTML = `
          <div class="detail-section">
            <p>${escapeHtml(col.overview || '')}</p>

            <div class="card-metrics">
              <div>
                <span class="metric-label">Total Fees Range</span>
                <span class="metric-value">${escapeHtml(formatFeeRange(col.total_fees_min, col.total_fees_max))}</span>
              </div>
              <div>
                <span class="metric-label">Average Package</span>
                <span class="metric-value">${escapeHtml(formatPackage(col.avg_package_lpa))}</span>
              </div>
              <div>
                <span class="metric-label">Highest Package</span>
                <span class="metric-value">${escapeHtml(formatPackage(col.highest_package_lpa))}</span>
              </div>
            </div>

            ${(col.highlights || []).length ? `
              <div>
                <h3 style="margin-bottom: 8px; font-size: 0.96rem;">Key Highlights</h3>
                <ul class="highlight-list">
                  ${col.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
                </ul>
              </div>` : ''}

            <div class="btn-row">
              ${col.website ? `<a class="btn-secondary" style="text-decoration:none" href="${escapeHtml(col.website)}" target="_blank" rel="noopener noreferrer">Official Website</a>` : ''}
              ${col.brochure_url ? `<a class="btn-secondary" style="text-decoration:none" href="${escapeHtml(col.brochure_url)}" target="_blank" rel="noopener noreferrer">Admissions Brochure</a>` : ''}
              <button type="button" class="btn-primary" id="modalApplyBtn">Add to Common Application</button>
            </div>
          </div>
        `;

        document.getElementById('modalApplyBtn')?.addEventListener('click', () => {
          addToCaf(col);
          collegeModal.hidden = true;
          document.getElementById('apply')?.scrollIntoView({ behavior: 'smooth' });
        });
        break;
      }
    }
  }

  // --- Side-by-Side Compare ---
  const compareTray = document.getElementById('compareTray');
  const compareTrayItems = document.getElementById('compareTrayItems');
  const clearCompareBtn = document.getElementById('clearCompareBtn');
  const openCompareModalBtn = document.getElementById('openCompareModalBtn');
  const compareModal = document.getElementById('compareModal');
  const compareModalBody = document.getElementById('compareModalBody');

  function toggleCompare(col) {
    const idx = state.compareList.findIndex((c) => c.slug === col.slug);
    if (idx >= 0) {
      state.compareList.splice(idx, 1);
    } else {
      if (state.compareList.length >= 3) {
        state.compareList.shift();
      }
      state.compareList.push(col);
    }
    renderCompareTray();
    renderDirectory();
  }

  function renderCompareTray() {
    if (!compareTray || !compareTrayItems) return;
    compareTray.hidden = state.compareList.length === 0;
    compareTrayItems.innerHTML = state.compareList.map((c) => `
      <span class="caf-chip">
        <span>${escapeHtml(c.short_name || c.name)}</span>
        <button type="button" data-remove-compare="${escapeHtml(c.slug)}" aria-label="Remove ${escapeHtml(c.name)}">&times;</button>
      </span>
    `).join('');
  }

  compareTrayItems?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-compare]');
    if (!btn) return;
    const slug = btn.getAttribute('data-remove-compare');
    state.compareList = state.compareList.filter((c) => c.slug !== slug);
    renderCompareTray();
    renderDirectory();
  });

  clearCompareBtn?.addEventListener('click', () => {
    state.compareList = [];
    renderCompareTray();
    renderDirectory();
  });

  openCompareModalBtn?.addEventListener('click', () => {
    if (!compareModal || !compareModalBody || state.compareList.length === 0) return;
    const cols = state.compareList;
    const rows = [
      ['Location', (c) => `${c.city}, ${c.state}`],
      ['Ownership', (c) => c.ownership],
      ['Established', (c) => c.established_year || '—'],
      ['NIRF Rank', (c) => (c.nirf_rank ? `#${c.nirf_rank}` : '—')],
      ['Total Fees', (c) => formatFeeRange(c.total_fees_min, c.total_fees_max)],
      ['Avg Package', (c) => formatPackage(c.avg_package_lpa)],
      ['Highest Package', (c) => formatPackage(c.highest_package_lpa)],
      ['Student Rating', (c) => `${Number(c.rating_avg || 0).toFixed(1)} / 5`],
      ['Streams', (c) => (c.streams || []).join(', ')],
      ['Exams Accepted', (c) => (c.exams_accepted || []).join(', ')],
      ['Hostel', (c) => (c.hostel_available !== false ? 'Yes' : 'No')],
    ];

    compareModalBody.innerHTML = `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Parameter</th>
              ${cols.map((c) => `<th>${escapeHtml(c.short_name || c.name)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${rows.map(([label, getter]) => `
              <tr>
                <td><strong>${escapeHtml(label)}</strong></td>
                ${cols.map((c) => `<td>${escapeHtml(getter(c))}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    compareModal.hidden = false;
  });

  // --- Predictor ---
  const predictorForm = document.getElementById('predictorForm');
  const predictorResults = document.getElementById('predictorResults');

  predictorForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!predictorResults) return;
    const exam = document.getElementById('predictorExam').value;
    const maxFee = Number(document.getElementById('predictorBudget').value) || 0;
    const ownership = document.getElementById('predictorOwnership').value;

    predictorResults.innerHTML = '<p class="muted-small">Finding matching colleges...</p>';

    try {
      const res = await Data.fetchColleges({ exam, maxFee, ownership, sort: 'nirf_asc', page: 1, pageSize: 12 });
      if (res.items.length === 0) {
        predictorResults.innerHTML = '<div class="empty-state">No colleges matched that exam and budget filter. Try increasing your budget limit.</div>';
        return;
      }
      predictorResults.innerHTML = res.items.map((c) => `
        <article class="predictor-card">
          <div class="card-top">
            <span class="badge">${escapeHtml(exam)}</span>
            <span class="rating-pill">${c.nirf_rank ? `NIRF #${escapeHtml(c.nirf_rank)}` : escapeHtml(c.ownership)}</span>
          </div>
          <strong>${escapeHtml(c.name)}</strong>
          <p class="muted-small">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</p>
          <p class="muted-small">Fees: <strong>${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</strong> &middot; Avg: <strong>${escapeHtml(formatPackage(c.avg_package_lpa))}</strong></p>
          <button type="button" class="btn-secondary" data-predictor-detail="${escapeHtml(c.slug)}">Check Cutoffs &amp; Details</button>
        </article>
      `).join('');
    } catch (err) {
      predictorResults.innerHTML = `<p class="form-message error">${escapeHtml(err.message)}</p>`;
    }
  });

  predictorResults?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-predictor-detail]');
    if (!btn) return;
    openCollegeDetail(btn.getAttribute('data-predictor-detail'), 'cutoffs');
  });

  // --- Common Application Form (CAF) ---
  const cafChips = document.getElementById('cafChips');
  const cafCount = document.getElementById('cafCount');
  const cafAddCollegeSelect = document.getElementById('cafAddCollegeSelect');
  const cafForm = document.getElementById('cafForm');
  const cafMessage = document.getElementById('cafMessage');

  function addToCaf(col) {
    if (!col || state.cafList.some((c) => c.slug === col.slug)) return;
    if (state.cafList.length >= 5) {
      if (cafMessage) {
        cafMessage.textContent = 'You can shortlist up to 5 colleges per Common Application submission.';
        cafMessage.className = 'form-message error';
      }
      return;
    }
    state.cafList.push({ slug: col.slug, name: col.short_name || col.name });
    renderCafList();
    renderDirectory();
  }

  function renderCafList() {
    if (cafCount) cafCount.textContent = String(state.cafList.length);
    if (!cafChips) return;
    cafChips.innerHTML = state.cafList.length
      ? state.cafList.map((c) => `
          <span class="caf-chip">
            <span>${escapeHtml(c.name)}</span>
            <button type="button" data-remove-caf="${escapeHtml(c.slug)}" aria-label="Remove ${escapeHtml(c.name)}">&times;</button>
          </span>
        `).join('')
      : '<span class="muted-small">No colleges shortlisted yet.</span>';
  }

  cafChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-caf]');
    if (!btn) return;
    const slug = btn.getAttribute('data-remove-caf');
    state.cafList = state.cafList.filter((c) => c.slug !== slug);
    renderCafList();
    renderDirectory();
  });

  cafAddCollegeSelect?.addEventListener('change', async () => {
    const slug = cafAddCollegeSelect.value;
    if (!slug) return;
    const found = state.items.find((c) => c.slug === slug) || await Data.fetchCollegeDetails(slug);
    if (found) addToCaf(found);
    cafAddCollegeSelect.value = '';
  });

  cafForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('cafName').value.trim();
    const email = document.getElementById('cafEmail').value.trim();
    const phone = document.getElementById('cafPhone').value.trim();
    const targetStream = document.getElementById('cafStream').value;
    const examScore = document.getElementById('cafExamScore').value.trim();
    const preferredCity = document.getElementById('cafCity').value.trim();
    const notes = document.getElementById('cafNotes').value.trim();

    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 7) {
      if (cafMessage) {
        cafMessage.textContent = 'Please provide a valid name, email, and phone number.';
        cafMessage.className = 'form-message error';
      }
      return;
    }

    try {
      const result = await Data.submitApplication({
        full_name: fullName,
        email,
        phone,
        target_stream: targetStream,
        exam_score: examScore,
        preferred_city: preferredCity,
        college_slugs: state.cafList.map((c) => c.slug),
        notes,
      });

      cafForm.reset();
      if (cafMessage) {
        cafMessage.textContent = result.mode === 'supabase'
          ? 'Application saved to Supabase PostgreSQL! A counselor will reach out shortly.'
          : 'Application recorded in Starter Mode! Connect Supabase to store applications in PostgreSQL.';
        cafMessage.className = 'form-message success';
      }
    } catch (err) {
      if (cafMessage) {
        cafMessage.textContent = err.message;
        cafMessage.className = 'form-message error';
      }
    }
  });

  // --- Supabase & CSV Importer Modal ---
  const importModal = document.getElementById('importModal');
  const sidebarImportBtn = document.getElementById('sidebarImportBtn');
  const importTabs = document.getElementById('importTabs');
  const importTabSupabase = document.getElementById('importTabSupabase');
  const importTabCsv = document.getElementById('importTabCsv');
  const supabaseConfigForm = document.getElementById('supabaseConfigForm');
  const supabaseUrlInput = document.getElementById('supabaseUrlInput');
  const supabaseKeyInput = document.getElementById('supabaseKeyInput');
  const resetSupabaseBtn = document.getElementById('resetSupabaseBtn');
  const supabaseConfigMsg = document.getElementById('supabaseConfigMsg');
  const downloadSampleCsvBtn = document.getElementById('downloadSampleCsvBtn');
  const importFileInput = document.getElementById('importFileInput');
  const importPreviewBox = document.getElementById('importPreviewBox');
  const csvImportForm = document.getElementById('csvImportForm');
  const importResultMsg = document.getElementById('importResultMsg');

  function openImportModal() {
    if (!importModal) return;
    const cfg = Data.getConfig();
    if (supabaseUrlInput) supabaseUrlInput.value = cfg.url;
    if (supabaseKeyInput) supabaseKeyInput.value = cfg.anonKey;
    importModal.hidden = false;
  }

  openImportModalBtn?.addEventListener('click', openImportModal);
  sidebarImportBtn?.addEventListener('click', openImportModal);

  importTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-import-tab]');
    if (!btn) return;
    const tab = btn.getAttribute('data-import-tab');
    importTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    if (importTabSupabase) importTabSupabase.hidden = tab !== 'supabase';
    if (importTabCsv) importTabCsv.hidden = tab !== 'csv';
  });

  supabaseConfigForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = supabaseUrlInput.value.trim();
    const key = supabaseKeyInput.value.trim();
    Data.saveRuntimeSupabaseConfig(url, key);
    updateDataModeBadge();
    if (supabaseConfigMsg) {
      supabaseConfigMsg.textContent = url && key ? 'Connected to Supabase! Reloading directory...' : 'Reverted to Starter Dataset.';
      supabaseConfigMsg.className = 'form-message success';
    }
    state.page = 1;
    await populateFacets();
    await loadDirectory();
  });

  resetSupabaseBtn?.addEventListener('click', async () => {
    Data.saveRuntimeSupabaseConfig('', '');
    if (supabaseUrlInput) supabaseUrlInput.value = '';
    if (supabaseKeyInput) supabaseKeyInput.value = '';
    updateDataModeBadge();
    if (supabaseConfigMsg) {
      supabaseConfigMsg.textContent = 'Switched back to Starter Dataset mode.';
      supabaseConfigMsg.className = 'form-message success';
    }
    state.page = 1;
    await populateFacets();
    await loadDirectory();
  });

  downloadSampleCsvBtn?.addEventListener('click', () => {
    const blob = new Blob([Data.getSampleCsv()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'admission-scholar-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  });

  importFileInput?.addEventListener('change', async () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file || !importPreviewBox) return;
    const text = await file.text();

    let rows = [];
    if (file.name.toLowerCase().endsWith('.json')) {
      const parsed = JSON.parse(text);
      rows = (Array.isArray(parsed) ? parsed : []).map(Data.normalizeImportedCollege).filter((c) => c.name && c.city && c.state);
    } else {
      rows = Data.parseCsv(text);
    }

    state.parsedImportRows = rows;
    importPreviewBox.hidden = false;
    importPreviewBox.innerHTML = rows.length
      ? `<strong>${rows.length} colleges parsed</strong> — Preview: ${rows.slice(0, 3).map((r) => escapeHtml(r.name)).join(', ')}${rows.length > 3 ? '...' : ''}`
      : 'No valid rows found. Ensure columns include <code>name</code>, <code>city</code>, and <code>state</code>.';
  });

  csvImportForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.parsedImportRows.length) {
      if (importResultMsg) {
        importResultMsg.textContent = 'Please select a valid CSV or JSON file first.';
        importResultMsg.className = 'form-message error';
      }
      return;
    }

    const token = document.getElementById('importAuthTokenInput')?.value.trim();
    try {
      const res = await Data.bulkImportColleges(state.parsedImportRows, token);
      if (importResultMsg) {
        importResultMsg.textContent = `Imported ${res.count} colleges (${res.mode === 'supabase' ? 'Supabase PostgreSQL' : 'Browser Starter Storage'}).`;
        importResultMsg.className = 'form-message success';
      }
      state.page = 1;
      await populateFacets();
      await loadDirectory();
    } catch (err) {
      if (importResultMsg) {
        importResultMsg.textContent = err.message;
        importResultMsg.className = 'form-message error';
      }
    }
  });

  // --- Modal Close Handlers ---
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-close-modal');
      const modal = document.getElementById(id);
      if (modal) modal.hidden = true;
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach((m) => {
        m.hidden = true;
      });
    }
  });

  // --- Init ---
  updateDataModeBadge();
  renderCafList();
  populateFacets();
  loadDirectory();
})();
