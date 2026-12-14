(() => {
  const Data = window.AdmissionDataService;
  const Meta = window.ADMISSION_PORTAL_META;
  const THEME_STORAGE_KEY = 'admission_scholar_theme';

  const appState = {
    view: 'home', // 'home' | 'listing' | 'detail'
    allColleges: [],
    facets: { totalCount: 0, states: [], ownerships: [], categories: [], streams: [], exams: [] },
    listing: {
      query: '',
      stream: 'All',
      category: '',
      state: '',
      ownership: '',
      exam: '',
      maxFee: 0,
      sort: 'nirf_asc',
      page: 1,
      pageSize: 12,
      total: 0,
      items: [],
      mode: 'table', // 'table' | 'grid'
    },
    home: {
      heroIndex: 0,
      programStream: 'All',
      top10Stream: 'All',
      rankingYear: '2026',
      rankingStream: 'All',
      courseLevel: 'All',
      newsCat: 'All',
    },
    detail: {
      slug: '',
      college: null,
      tab: 'info',
    },
    compareList: [],
    cafList: [],
    preferredStream: 'All',
    preferredState: '',
    parsedImportRows: [],
  };

  // --- Utilities ---
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name, shortName) {
    const src = (shortName || name || 'AS').replace(/[^A-Za-z0-9 ]/g, ' ').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 3).toUpperCase();
  }

  function formatInr(amount) {
    const num = Number(amount);
    if (amount === null || amount === undefined || Number.isNaN(num)) return 'N/A';
    if (num === 0) return 'Free / ₹0';
    if (num >= 100000) {
      const lakhs = num / 100000;
      return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)} Lakh`;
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
    return num ? `₹${num.toFixed(1)} LPA` : 'N/A';
  }

  function computeAsScore(col) {
    const rating = Number(col.rating_avg || 4.3);
    const base = Math.min(10, Math.max(7.2, rating * 2)).toFixed(1);
    return `${base}/10`;
  }

  function iconSvg(name) {
    const icons = {
      gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
      briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
      pulse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>',
      scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v18M5 7h14M5 7l-3 7h6l-3-7zM19 7l-3 7h6l-3-7z"/></svg>',
      book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
      pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg>',
      gate: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 40V18a16 16 0 0 1 32 0v22M4 40h40M18 40V25a6 6 0 0 1 12 0v15M14 14h20"/></svg>',
      tech: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><rect x="10" y="14" width="28" height="26" rx="2"/><path d="M18 14V8h12v6M4 40h40M17 22h4m6 0h4M17 29h4m6 0h4"/></svg>',
      arch: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 40V18l18-10 18 10v22M4 40h40M18 40V27a6 6 0 0 1 12 0v13"/></svg>',
      dome: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 40V24h32v16M14 24a10 10 0 0 1 20 0M24 8v6M4 40h40"/></svg>',
      minar: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 40V16m24 24V16M10 16h28M16 40V24a8 8 0 0 1 16 0v16M12 10v6m24-6v6M4 40h40"/></svg>',
      fort: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 40V14h6v5h6v-5h12v5h6v-5h6v26M4 40h40M20 40V28h8v12"/></svg>',
      temple: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 40V24l14-14 14 14v16M24 6v4M18 26h12M4 40h40"/></svg>',
    };
    return icons[name] || icons.book;
  }

  // --- Theme ---
  const themeToggleBtn = document.getElementById('themeToggle');
  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute('aria-label', `Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`);
      themeToggleBtn.setAttribute('aria-pressed', String(resolved === 'dark'));
    }
  }
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');

  themeToggleBtn?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  });

  // --- View Router ---
  const homeView = document.getElementById('homeView');
  const listingView = document.getElementById('listingView');
  const detailView = document.getElementById('detailView');

  function setView(viewName, hash) {
    appState.view = viewName;
    document.body.classList.remove('view-home', 'view-listing', 'view-detail');
    document.body.classList.add(`view-${viewName}`);
    if (homeView) homeView.hidden = viewName !== 'home';
    if (listingView) listingView.hidden = viewName !== 'listing';
    if (detailView) detailView.hidden = viewName !== 'detail';
    if (hash && window.location.hash !== hash) {
      history.pushState(null, '', hash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openListingWithFilters(partial = {}) {
    Object.assign(appState.listing, {
      query: '',
      stream: 'All',
      state: '',
      ownership: '',
      exam: '',
      maxFee: 0,
      page: 1,
      ...partial,
    });
    syncListingControls();
    setView('listing', '#colleges');
    loadListingData();
  }

  async function openDetailPage(slug, tab = 'info') {
    if (!slug) return;
    appState.detail.slug = slug;
    appState.detail.tab = tab;

    const preview = appState.allColleges.find((c) => c.slug === slug);
    if (preview) {
      document.getElementById('detailBreadcrumbName').textContent = preview.short_name || preview.name;
      document.getElementById('detailLogoMonogram').textContent = getInitials(preview.name, preview.short_name);
      document.getElementById('detailHeroTitle').textContent = preview.name;
      document.getElementById('detailHeroMeta').textContent = `${preview.city}, ${preview.state} • ${preview.ownership}${preview.established_year ? ` • Estd ${preview.established_year}` : ''}`;
      document.getElementById('detailHeroRating').textContent = `${Number(preview.rating_avg || 0).toFixed(1)} ★`;
      document.getElementById('detailHeroReviews').textContent = `(${preview.review_count || 0} Reviews)`;
    } else {
      document.getElementById('detailBreadcrumbName').textContent = 'Loading...';
      document.getElementById('detailHeroTitle').textContent = 'Loading college profile...';
      document.getElementById('detailHeroMeta').textContent = '';
    }

    setView('detail', `#college/${slug}`);
    const mainCol = document.getElementById('detailMainCol');
    if (mainCol) mainCol.innerHTML = '<div class="detail-card"><p class="muted-small">Loading college details...</p></div>';

    try {
      const col = await Data.fetchCollegeDetails(slug);
      if (!col) {
        if (mainCol) mainCol.innerHTML = '<div class="detail-card"><p class="muted-small">College not found.</p></div>';
        return;
      }
      appState.detail.college = col;
      renderDetailPage();
    } catch (err) {
      if (mainCol) mainCol.innerHTML = `<div class="detail-card"><p class="form-feedback error">${escapeHtml(err.message)}</p></div>`;
    }
  }

  async function handleHashRoute() {
    const hash = window.location.hash || '#home';
    if (!hash || hash === '#home') {
      setView('home');
    } else if (hash.startsWith('#college/')) {
      const slug = decodeURIComponent(hash.slice('#college/'.length));
      await openDetailPage(slug);
    } else if (hash === '#colleges') {
      setView('listing');
      await loadListingData();
    } else {
      setView('home');
    }
  }

  window.addEventListener('hashchange', handleHashRoute);

  // --- Data Bootstrap ---
  function updateDataModeBadge() {
    const cfg = Data.getConfig();
    const label = document.getElementById('dataModeLabel');
    const pill = document.getElementById('openImportModalBtn');
    const count = appState.facets.totalCount;
    if (label) {
      label.textContent = cfg.isSupabase
        ? (count > 0 ? `Supabase Live (${count.toLocaleString('en-IN')})` : 'Supabase Live')
        : 'Starter DB';
    }
    if (pill) pill.classList.toggle('live', cfg.isSupabase);
  }

  async function refreshAllData() {
    updateDataModeBadge();
    try {
      const [collegesRes, facets] = await Promise.all([
        Data.fetchColleges({ page: 1, pageSize: 100, sort: 'nirf_asc' }),
        Data.fetchFacets(),
      ]);
      appState.allColleges = collegesRes.items || [];
      appState.facets = facets;
      updateDataModeBadge();

      populateDropdowns();
      renderHomepageSections();
      if (appState.view === 'listing') {
        await loadListingData();
      }
    } catch (err) {
      console.error(err);
    }
  }

  function populateDropdowns() {
    const { states, ownerships, exams } = appState.facets;
    const fill = (id, list, label) => {
      const el = document.getElementById(id);
      if (!el) return;
      const cur = el.value;
      el.innerHTML = `<option value="">${escapeHtml(label)}</option>` +
        list.map((v) => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
      if (list.includes(cur)) el.value = cur;
    };

    fill('listStateFilter', states, 'All States');
    fill('listOwnershipFilter', ownerships, 'Type of College');
    fill('listExamFilter', exams, 'Entrance Exam');
    fill('goalCitySelect', states, 'All India');

    const cafSelect = document.getElementById('cafAddCollegeSelect');
    const revSelect = document.getElementById('quickRevCollege');
    const optionsHtml = appState.allColleges.map((c) => `<option value="${escapeHtml(c.slug)}">${escapeHtml(c.name)} (${escapeHtml(c.city)})</option>`).join('');
    if (cafSelect) cafSelect.innerHTML = `<option value="">Choose a college...</option>${optionsHtml}`;
    if (revSelect) revSelect.innerHTML = optionsHtml;
  }

  // --- HOMEPAGE RENDERING ---
  function renderHomepageSections() {
    renderHeroSlide();
    renderStudyGoals();
    renderExplorePrograms();
    renderTop10Table();
    renderTopUniversities();
    renderRankingTable();
    renderStudyPlaces();
    renderScholarshipsSpotlight();
    renderExploreCourses();
    renderTopExams();
    renderNewsAlerts();
    renderStudyAbroad();
  }

  function renderHeroSlide() {
    const slide = Meta.heroSlides[appState.home.heroIndex % Meta.heroSlides.length];
    const heroEl = document.getElementById('cdHero');
    const titleEl = document.getElementById('heroTitle');
    const capEl = document.getElementById('heroCaption');
    const chipsEl = document.getElementById('heroPopularChips');

    if (heroEl) heroEl.style.background = slide.gradient;
    if (titleEl) {
      if (appState.home.heroIndex === 0 && appState.facets.totalCount > 25) {
        titleEl.textContent = `Search Over ${appState.facets.totalCount.toLocaleString('en-IN')}+ Colleges, Courses & Scholarships`;
      } else {
        titleEl.textContent = slide.title;
      }
    }
    if (capEl) capEl.textContent = slide.caption;
    document.querySelectorAll('#heroDots .hero-dot').forEach((dot, idx) => {
      dot.classList.toggle('active', idx === appState.home.heroIndex);
    });
    if (chipsEl) {
      chipsEl.innerHTML = Meta.trendingSearches.slice(0, 5).map((t) =>
        `<button type="button" class="hero-chip" data-hero-query="${escapeHtml(t.query)}">${escapeHtml(t.label)}</button>`
      ).join('');
    }
  }

  function renderStudyGoals() {
    const el = document.getElementById('studyGoalsGrid');
    if (!el) return;
    el.innerHTML = Meta.studyGoals.map((g) => `
      <article class="goal-card">
        <div class="goal-card-head" data-goal-stream="${escapeHtml(g.stream)}">
          <div class="goal-icon-circle">${iconSvg(g.icon)}</div>
          <div>
            <h3>${escapeHtml(g.stream)}</h3>
            <span>${escapeHtml(g.countLabel)}</span>
          </div>
        </div>
        <div class="goal-sublinks">
          ${g.subLinks.map((sub) => `
            <button type="button" class="goal-sublink" data-goal-stream="${escapeHtml(g.stream)}" data-goal-exam="${escapeHtml(sub.exam)}">
              <span>${escapeHtml(sub.label)}</span>
              <span>&rsaquo;</span>
            </button>
          `).join('')}
        </div>
      </article>
    `).join('');
  }

  function renderExplorePrograms() {
    const el = document.getElementById('exploreProgramsGrid');
    if (!el) return;
    const stream = appState.home.programStream;
    el.innerHTML = Meta.explorePrograms.map((card, i) => `
      <article class="program-feature-card">
        <div class="program-card-top">
          <div>
            <h3>${escapeHtml(card.title)}</h3>
            <p>${escapeHtml(card.subtitle)}</p>
          </div>
          <div class="program-art-badge">0${i + 1}</div>
        </div>
        <div class="program-chips">
          ${card.chips.map((ch) => `<button type="button" class="mini-chip" data-program-chip="${escapeHtml(card.key)}" data-stream="${escapeHtml(stream)}">${escapeHtml(ch)}</button>`).join('')}
        </div>
        <button type="button" class="card-footer-link" data-program-action="${escapeHtml(card.key)}" data-program-target="${escapeHtml(card.targetSection || '')}">
          ${escapeHtml(card.actionText)} &rsaquo;
        </button>
      </article>
    `).join('');
  }

  function renderTop10Table() {
    const tbody = document.getElementById('top10TableBody');
    if (!tbody) return;
    const stream = appState.home.top10Stream;
    const list = appState.allColleges
      .filter((c) => stream === 'All' || (c.streams || []).includes(stream))
      .slice(0, 10);

    tbody.innerHTML = list.map((c, idx) => `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td>
          <div class="table-college-cell">
            <div class="mini-monogram">${escapeHtml(getInitials(c.name, c.short_name))}</div>
            <div>
              <button type="button" class="table-college-link" data-open-detail="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>
              <div class="table-sub">${escapeHtml(c.city)}, ${escapeHtml(c.state)} &bull; &#9733; ${escapeHtml(Number(c.rating_avg || 0).toFixed(1))}</div>
            </div>
          </div>
        </td>
        <td>${c.nirf_rank ? `<span class="rank-pill">NIRF #${escapeHtml(c.nirf_rank)}</span>` : escapeHtml(c.ownership)}</td>
        <td>${escapeHtml((c.exams_accepted || []).slice(0, 2).join(', ') || 'Merit')}</td>
        <td><strong>${escapeHtml(formatPackage(c.avg_package_lpa))}</strong></td>
        <td><span class="fee-green">${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</span></td>
      </tr>
    `).join('');
  }

  function renderTopUniversities() {
    const row = document.getElementById('topUniversitiesRow');
    if (!row) return;
    const top4 = appState.allColleges.slice(0, 4);
    row.innerHTML = top4.map((c) => `
      <article class="uni-card">
        <div class="uni-card-banner">
          <span class="as-score-badge">AS ${escapeHtml(computeAsScore(c))}</span>
          <span class="badge badge-neutral" style="background:rgba(255,255,255,0.14);color:#fff;">${escapeHtml(c.ownership)}</span>
        </div>
        <div class="uni-card-body">
          <button type="button" class="uni-card-title" data-open-detail="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>
          <p class="uni-card-meta">${escapeHtml(c.city)}, ${escapeHtml(c.state)}${c.nirf_rank ? ` &bull; NIRF #${escapeHtml(c.nirf_rank)}` : ''}</p>
          <div class="uni-card-metrics">
            <span class="fee-green">${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</span>
            <strong>&#9733; ${escapeHtml(Number(c.rating_avg || 0).toFixed(1))}</strong>
          </div>
        </div>
        <div class="uni-card-actions">
          <button type="button" class="uni-action-row" data-open-detail="${escapeHtml(c.slug)}" data-open-tab="courses"><span>View All Courses &amp; Fees</span><span>&rsaquo;</span></button>
          <button type="button" class="uni-action-row" data-open-detail="${escapeHtml(c.slug)}" data-open-tab="scholarship"><span>Scholarships &amp; Cutoffs</span><span>&rsaquo;</span></button>
          <button type="button" class="uni-action-row" data-toggle-compare="${escapeHtml(c.slug)}"><span>Compare</span><span>&rsaquo;</span></button>
        </div>
      </article>
    `).join('');
  }

  function renderRankingTable() {
    const tbody = document.getElementById('rankingTableBody');
    if (!tbody) return;
    const stream = appState.home.rankingStream;
    const yr = appState.home.rankingYear;
    const list = appState.allColleges
      .filter((c) => stream === 'All' || (c.streams || []).includes(stream))
      .slice(0, 8);

    tbody.innerHTML = list.map((c) => `
      <tr>
        <td>
          <div class="table-college-cell">
            <div class="mini-monogram">${escapeHtml(getInitials(c.name, c.short_name))}</div>
            <div>
              <button type="button" class="table-college-link" data-open-detail="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>
              <div class="table-sub">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</div>
            </div>
          </div>
        </td>
        <td><span class="rank-pill">#${escapeHtml(c.nirf_rank || '—')} NIRF ${escapeHtml(yr)}</span> <span class="table-sub">${escapeHtml(c.nirf_category || '')}</span></td>
        <td>${escapeHtml((c.streams || []).join(' • '))}</td>
      </tr>
    `).join('');
  }

  function renderStudyPlaces() {
    const row = document.getElementById('studyPlacesRow');
    if (!row) return;
    row.innerHTML = Meta.studyPlaces.map((p) => `
      <button type="button" class="city-card" data-city-state="${escapeHtml(p.state)}">
        <div class="city-art">${iconSvg(p.landmark)}</div>
        <strong>${escapeHtml(p.label)}</strong>
      </button>
    `).join('');
  }

  function renderScholarshipsSpotlight() {
    const grid = document.getElementById('scholarshipsGrid');
    if (!grid) return;
    grid.innerHTML = Meta.scholarshipsSpotlight.map((s) => `
      <article class="scholarship-card">
        <span class="rank-pill">${escapeHtml(s.tag)}</span>
        <h3>${escapeHtml(s.title)}</h3>
        <p class="fee-green">${escapeHtml(s.amount)}</p>
        <p class="muted-small">${escapeHtml(s.eligibility)}</p>
        <p class="table-sub">Provider: ${escapeHtml(s.provider)}</p>
      </article>
    `).join('');
  }

  function renderExploreCourses() {
    const row = document.getElementById('exploreCoursesRow');
    if (!row) return;
    const lvl = appState.home.courseLevel;
    const items = Meta.exploreCourses.filter((c) => lvl === 'All' || c.level === lvl).slice(0, 4);
    row.innerHTML = items.map((c) => `
      <article class="course-info-card">
        <span class="rank-pill">${escapeHtml(c.mode)}</span>
        <h3>${escapeHtml(c.title)}</h3>
        <div class="kv-row"><span>Duration</span><strong>${escapeHtml(c.duration)}</strong></div>
        <div class="kv-row"><span>Total Avg. Fees</span><strong class="fee-green">${escapeHtml(c.avgFees)}</strong></div>
        <div class="kv-row"><span>Institutions</span><strong>${escapeHtml(c.collegesCount)}</strong></div>
        <button type="button" class="card-footer-link" data-open-listing="${escapeHtml(c.stream)}">Explore Colleges &rsaquo;</button>
      </article>
    `).join('');
  }

  function renderTopExams() {
    const row = document.getElementById('topExamsRow');
    if (!row) return;
    row.innerHTML = Meta.topExams.slice(0, 4).map((ex) => `
      <article class="exam-card">
        <span class="rank-pill">${escapeHtml(ex.mode)}</span>
        <h3>${escapeHtml(ex.name)}</h3>
        <div class="kv-row"><span>Participating Colleges</span><strong>${escapeHtml(ex.colleges)}</strong></div>
        <div class="kv-row"><span>Exam Window</span><strong>${escapeHtml(ex.date)}</strong></div>
        <div class="kv-row"><span>Level</span><strong>${escapeHtml(ex.level)}</strong></div>
        <button type="button" class="card-footer-link" data-exam-filter="${escapeHtml(ex.name)}">Accepting Colleges &rsaquo;</button>
      </article>
    `).join('');
  }

  function renderNewsAlerts() {
    const grid = document.getElementById('newsGrid');
    if (!grid) return;
    const cat = appState.home.newsCat;
    const items = Meta.newsAlerts.filter((n) => cat === 'All' || n.category === cat).slice(0, 3);
    grid.innerHTML = items.map((n) => `
      <article class="news-card">
        <span class="rank-pill">${escapeHtml(n.category)}</span>
        <h3>${escapeHtml(n.title)}</h3>
        <p class="muted-small">${escapeHtml(n.summary)}</p>
        <div class="kv-row"><span>${escapeHtml(n.date)}</span><button type="button" class="link-orange" data-open-listing="${escapeHtml(n.stream)}">View Colleges &rsaquo;</button></div>
      </article>
    `).join('');
  }

  function renderStudyAbroad() {
    const grid = document.getElementById('studyAbroadGrid');
    if (!grid) return;
    grid.innerHTML = Meta.studyAbroad.map((ab) => `
      <article class="abroad-card">
        <span class="rank-pill">${escapeHtml(ab.code)}</span>
        <h3>Study in ${escapeHtml(ab.country)}</h3>
        <div class="kv-row"><span>Institutions</span><strong>${escapeHtml(ab.colleges)}</strong></div>
        <div class="kv-row"><span>Avg Annual Cost</span><strong class="fee-green">${escapeHtml(ab.avgCost)}</strong></div>
        <div class="kv-row"><span>Key Exams</span><strong>${escapeHtml(ab.exams)}</strong></div>
        <div class="program-chips">
          ${ab.guides.map((g) => `<span class="mini-chip">${escapeHtml(g)}</span>`).join('')}
        </div>
      </article>
    `).join('');
  }

  // --- LISTING VIEW ---
  function syncListingControls() {
    const L = appState.listing;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('listStreamFilter', L.stream);
    setVal('listCategoryFilter', L.category);
    setVal('listStateFilter', L.state);
    setVal('listOwnershipFilter', L.ownership);
    setVal('listExamFilter', L.exam);
    setVal('listFeeFilter', String(L.maxFee || 0));
    setVal('listSearchInput', L.query);

    document.querySelectorAll('#sortRadios .sort-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-sort') === L.sort);
    });
    document.getElementById('viewModeTableBtn')?.classList.toggle('active', L.mode === 'table');
    document.getElementById('viewModeGridBtn')?.classList.toggle('active', L.mode === 'grid');

    const titleEl = document.getElementById('listingHeading');
    const crumbEl = document.getElementById('listingBreadcrumbCurrent');
    const heading = L.stream && L.stream !== 'All'
      ? `Top ${L.stream} Colleges in ${L.state || 'India'} (2026 Ranking, Fees & Cutoffs)`
      : `List of Top Colleges in ${L.state || 'India'} Based on 2026 Ranking`;
    if (titleEl) titleEl.textContent = heading;
    if (crumbEl) crumbEl.textContent = L.stream && L.stream !== 'All' ? `${L.stream} Colleges` : 'All Colleges';
  }

  async function loadListingData() {
    const wrap = document.getElementById('listingContentWrap');
    const foundEl = document.getElementById('listingFoundCount');
    if (foundEl) foundEl.textContent = 'Loading colleges...';

    try {
      const res = await Data.fetchColleges({
        query: appState.listing.query,
        stream: appState.listing.stream,
        category: appState.listing.category,
        state: appState.listing.state,
        ownership: appState.listing.ownership,
        exam: appState.listing.exam,
        maxFee: appState.listing.maxFee,
        sort: appState.listing.sort,
        page: appState.listing.page,
        pageSize: appState.listing.pageSize,
      });

      appState.listing.items = res.items || [];
      appState.listing.total = res.total || 0;
      renderListingActiveChips();
      renderListingContent();
    } catch (err) {
      if (wrap) wrap.innerHTML = `<div class="detail-card"><p class="form-feedback error">${escapeHtml(err.message)}</p></div>`;
    }
  }

  function renderListingActiveChips() {
    const row = document.getElementById('activeFilterChipsRow');
    if (!row) return;
    const L = appState.listing;
    const chips = [];
    if (L.query) chips.push({ key: 'query', label: `Search: "${L.query}"` });
    if (L.stream && L.stream !== 'All') chips.push({ key: 'stream', label: L.stream });
    if (L.category) chips.push({ key: 'category', label: `Category: ${L.category}` });
    if (L.state) chips.push({ key: 'state', label: L.state });
    if (L.ownership) chips.push({ key: 'ownership', label: L.ownership });
    if (L.exam) chips.push({ key: 'exam', label: L.exam });
    if (L.maxFee > 0) chips.push({ key: 'maxFee', label: `Under ${formatInr(L.maxFee)}` });

    row.innerHTML = chips.length
      ? chips.map((c) => `<span class="filter-chip">${escapeHtml(c.label)} <button type="button" data-clear-chip="${escapeHtml(c.key)}">&times;</button></span>`).join('') +
        `<button type="button" class="link-orange" id="clearAllListingFilters">Clear All</button>`
      : '';
  }

  function renderListingContent() {
    const L = appState.listing;
    const wrap = document.getElementById('listingContentWrap');
    const foundEl = document.getElementById('listingFoundCount');
    const pagBar = document.getElementById('listingPaginationBar');
    const pageInd = document.getElementById('pageIndicator');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');

    if (foundEl) foundEl.textContent = `Found ${L.total} colleges`;
    if (!wrap) return;

    if (L.items.length === 0) {
      wrap.innerHTML = `<div class="detail-card"><p class="muted-small">No colleges match your selected filters. Try clearing filters or importing additional institutions via CSV.</p></div>`;
      if (pagBar) pagBar.hidden = true;
      return;
    }

    if (L.mode === 'grid') {
      const countsByState = {};
      appState.allColleges.forEach((c) => { countsByState[c.state] = (countsByState[c.state] || 0) + 1; });

      wrap.innerHTML = `
        <div class="grid-view-layout">
          <aside class="facet-sidebar">
            <div class="facet-block">
              <h4>Stream</h4>
              <div class="facet-list">
                ${['All', 'Engineering', 'Management', 'Medical', 'Law', 'Arts & Science', 'Design'].map((st) => `
                  <div class="facet-option">
                    <label>
                      <input type="radio" name="sidebarStream" value="${escapeHtml(st)}" ${L.stream === st ? 'checked' : ''} />
                      <span>${escapeHtml(st)}</span>
                    </label>
                  </div>`).join('')}
              </div>
            </div>
            <div class="facet-block">
              <h4>State</h4>
              <div class="facet-list">
                <div class="facet-option"><label><input type="radio" name="sidebarState" value="" ${!L.state ? 'checked' : ''}/><span>All States</span></label></div>
                ${appState.facets.states.map((st) => `
                  <div class="facet-option">
                    <label>
                      <input type="radio" name="sidebarState" value="${escapeHtml(st)}" ${L.state === st ? 'checked' : ''} />
                      <span>${escapeHtml(st)}</span>
                    </label>
                    <span>(${countsByState[st] || 0})</span>
                  </div>`).join('')}
              </div>
            </div>
            <div class="facet-block">
              <h4>Ownership</h4>
              <div class="facet-list">
                <div class="facet-option"><label><input type="radio" name="sidebarOwnership" value="" ${!L.ownership ? 'checked' : ''}/><span>All Types</span></label></div>
                ${appState.facets.ownerships.map((ow) => `
                  <div class="facet-option">
                    <label>
                      <input type="radio" name="sidebarOwnership" value="${escapeHtml(ow)}" ${L.ownership === ow ? 'checked' : ''} />
                      <span>${escapeHtml(ow)}</span>
                    </label>
                  </div>`).join('')}
              </div>
            </div>
          </aside>

          <div class="grid-cards-3">
            ${L.items.map((c) => {
              const inCompare = appState.compareList.some((x) => x.slug === c.slug);
              return `
                <article class="uni-card">
                  <div class="uni-card-banner">
                    <span class="as-score-badge">AS ${escapeHtml(computeAsScore(c))}</span>
                    <span class="badge badge-neutral" style="background:rgba(255,255,255,0.14);color:#fff;">${escapeHtml(c.ownership)}</span>
                  </div>
                  <div class="uni-card-body">
                    <button type="button" class="uni-card-title" data-open-detail="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>
                    <p class="uni-card-meta">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</p>
                    <div class="uni-card-metrics">
                      <span class="fee-green">${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</span>
                      <strong>&#9733; ${escapeHtml(Number(c.rating_avg || 0).toFixed(1))}</strong>
                    </div>
                  </div>
                  <div class="uni-card-actions">
                    <button type="button" class="uni-action-row" data-open-detail="${escapeHtml(c.slug)}"><span>Courses &amp; Cutoffs</span><span>&rsaquo;</span></button>
                    <button type="button" class="uni-action-row" data-apply-college="${escapeHtml(c.slug)}"><span>Apply Now</span><span>&rsaquo;</span></button>
                    <button type="button" class="uni-action-row" data-toggle-compare="${escapeHtml(c.slug)}"><span>${inCompare ? 'Compared ✓' : '+ Add to Compare'}</span><span>&rsaquo;</span></button>
                  </div>
                </article>`;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      // Default Collegedunia 6-Column Teal-Header Comparison Table
      wrap.innerHTML = `
        <div class="cd-table-wrap">
          <table class="cd-table teal-header">
            <thead>
              <tr>
                <th>AS Rank</th>
                <th>Colleges</th>
                <th>Course Fees</th>
                <th>Placement</th>
                <th>User Reviews</th>
                <th>Ranking</th>
              </tr>
            </thead>
            <tbody>
              ${L.items.map((c, idx) => {
                const rankIdx = (L.page - 1) * L.pageSize + idx + 1;
                const inCompare = appState.compareList.some((x) => x.slug === c.slug);
                return `
                  <tr>
                    <td><strong>#${rankIdx}</strong></td>
                    <td>
                      <div class="table-college-cell">
                        <div class="mini-monogram">${escapeHtml(getInitials(c.name, c.short_name))}</div>
                        <div>
                          <button type="button" class="table-college-link" data-open-detail="${escapeHtml(c.slug)}">${escapeHtml(c.name)}</button>
                          <div class="table-sub">${escapeHtml(c.city)}, ${escapeHtml(c.state)} &bull; ${escapeHtml((c.approvals || []).slice(0, 2).join(', ') || c.ownership)}</div>
                          <div class="table-action-links">
                            <button type="button" class="link-orange" data-apply-college="${escapeHtml(c.slug)}">&rarr; Apply Now</button>
                            <button type="button" class="link-green" data-open-detail="${escapeHtml(c.slug)}" data-open-tab="courses">&#8615; Courses &amp; Fees</button>
                            <button type="button" class="link-blue" data-toggle-compare="${escapeHtml(c.slug)}">${inCompare ? '✓ Added to Compare' : '+ Add to Compare'}</button>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div class="fee-green">${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</div>
                      <div class="table-sub">Total Program Fees</div>
                    </td>
                    <td>
                      <div><strong>${escapeHtml(formatPackage(c.avg_package_lpa))}</strong> <span class="table-sub">Avg</span></div>
                      <div class="table-sub">Highest: ${escapeHtml(formatPackage(c.highest_package_lpa))}</div>
                    </td>
                    <td>
                      <div><strong>&#9733; ${escapeHtml(Number(c.rating_avg || 0).toFixed(1))} / 5</strong></div>
                      <div class="table-sub">Based on ${escapeHtml(c.review_count || 1)} reviews</div>
                    </td>
                    <td>
                      ${c.nirf_rank ? `<span class="rank-pill">#${escapeHtml(c.nirf_rank)} NIRF</span>` : '<span class="table-sub">—</span>'}
                      <div class="table-sub">${escapeHtml(c.nirf_category || (c.streams || [])[0] || '')}</div>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    const totalPages = Math.max(1, Math.ceil(L.total / L.pageSize));
    if (pagBar) {
      pagBar.hidden = totalPages <= 1;
      if (pageInd) pageInd.textContent = `Page ${L.page} of ${totalPages}`;
      if (prevBtn) prevBtn.disabled = L.page <= 1;
      if (nextBtn) nextBtn.disabled = L.page >= totalPages;
    }
  }

  // --- FULL COLLEGE DETAIL PAGE ---
  function renderDetailPage() {
    const col = appState.detail.college;
    if (!col) return;

    document.getElementById('detailBreadcrumbName').textContent = col.short_name || col.name;
    document.getElementById('detailLogoMonogram').textContent = getInitials(col.name, col.short_name);
    document.getElementById('detailHeroTitle').textContent = col.name;
    document.getElementById('detailHeroMeta').textContent = `${col.city}, ${col.state} • ${col.ownership}${col.established_year ? ` • Estd ${col.established_year}` : ''}${col.campus_size ? ` • ${col.campus_size}` : ''}`;
    document.getElementById('detailHeroRating').textContent = `${Number(col.rating_avg || 0).toFixed(1)} ★`;
    document.getElementById('detailHeroReviews').textContent = `(${col.review_count || (col.reviews || []).length} Reviews)`;

    const brochureLink = document.getElementById('sidebarBrochureLink');
    if (brochureLink) brochureLink.href = col.brochure_url || col.website || '#';

    const cmpBtn = document.getElementById('sidebarCompareBtn');
    const inCmp = appState.compareList.some((x) => x.slug === col.slug);
    if (cmpBtn) cmpBtn.textContent = inCmp ? '✓ Added to Compare' : '+ Add to Compare';

    // Similar peers in sidebar
    const peersEl = document.getElementById('sidebarPeersList');
    if (peersEl) {
      const mainStream = (col.streams || [])[0];
      const peers = appState.allColleges.filter((p) => p.slug !== col.slug && (!mainStream || (p.streams || []).includes(mainStream))).slice(0, 4);
      peersEl.innerHTML = peers.map((p) => `
        <div class="peer-item">
          <button type="button" class="link-blue" data-open-detail="${escapeHtml(p.slug)}">${escapeHtml(p.short_name || p.name)}</button>
          <span class="fee-green">${escapeHtml(formatPackage(p.avg_package_lpa))}</span>
        </div>
      `).join('');
    }

    document.querySelectorAll('#detailPageTabs .detail-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-detail-tab') === appState.detail.tab);
    });

    renderDetailTabContent();
  }

  function renderDetailTabContent() {
    const col = appState.detail.college;
    const main = document.getElementById('detailMainCol');
    if (!col || !main) return;
    const tab = appState.detail.tab;

    if (tab === 'courses') {
      const courses = col.courses || [];
      main.innerHTML = `
        <div class="detail-card">
          <h2>${escapeHtml(col.short_name || col.name)} Courses &amp; Fee Structure 2026</h2>
          ${courses.length ? `
            <div class="cd-table-wrap">
              <table class="cd-table">
                <thead><tr><th>Course</th><th>Degree</th><th>Duration</th><th>Total Fees</th><th>Intake</th><th>Eligibility &amp; Exam</th></tr></thead>
                <tbody>
                  ${courses.map((cr) => `
                    <tr>
                      <td><strong>${escapeHtml(cr.name)}</strong></td>
                      <td>${escapeHtml(cr.degree)}</td>
                      <td>${escapeHtml(cr.duration)}</td>
                      <td class="fee-green">${escapeHtml(formatInr(cr.total_fees))}</td>
                      <td>${escapeHtml(cr.intake || '—')}</td>
                      <td>${escapeHtml(cr.exam_required || '')}${cr.eligibility ? ` — ${escapeHtml(cr.eligibility)}` : ''}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>` : `<p class="muted-small">Fee Range: ${escapeHtml(formatFeeRange(col.total_fees_min, col.total_fees_max))}</p>`}
        </div>
      `;
    } else if (tab === 'admission') {
      main.innerHTML = `
        <div class="detail-card">
          <h2>Admission Process &amp; Eligibility 2026</h2>
          <p class="muted-small" style="margin-bottom:12px;">Accepted Entrance Exams: <strong>${escapeHtml((col.exams_accepted || []).join(', ') || 'Institute Merit')}</strong></p>
          <ul style="padding-left:18px;display:flex;flex-direction:column;gap:8px;font-size:0.9rem;">
            <li>Appear for the required entrance test (${escapeHtml((col.exams_accepted || []).join(' / ') || 'Entrance Test')}).</li>
            <li>Meet academic 10+2 / Bachelor's eligibility criteria and register for central or institute counselling.</li>
            <li>Check category-wise cutoff trends and submit scholarship/tuition waiver documents at admission.</li>
          </ul>
          <div style="margin-top:16px;">
            <button type="button" class="btn-orange" data-apply-college="${escapeHtml(col.slug)}">Apply via Common Application</button>
          </div>
        </div>
      `;
    } else if (tab === 'cutoff') {
      const cutoffs = col.cutoffs || [];
      main.innerHTML = `
        <div class="detail-card">
          <h2>${escapeHtml(col.short_name || col.name)} CutOffs</h2>
          ${cutoffs.length ? `
            <div class="cd-table-wrap">
              <table class="cd-table">
                <thead><tr><th>Exam</th><th>Program</th><th>Category</th><th>Year</th><th>Closing Rank</th><th>Percentile / Score</th></tr></thead>
                <tbody>
                  ${cutoffs.map((ct) => `
                    <tr>
                      <td><strong>${escapeHtml(ct.exam_name)}</strong></td>
                      <td>${escapeHtml(ct.program)}</td>
                      <td>${escapeHtml(ct.category)}</td>
                      <td>${escapeHtml(ct.year)}</td>
                      <td>${escapeHtml(ct.closing_rank || '—')}</td>
                      <td>${escapeHtml(ct.percentile_or_score || '—')}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>` : `<p class="muted-small">Cutoffs follow ${(col.exams_accepted || []).join(', ')} counselling rounds.</p>`}
        </div>
      `;
    } else if (tab === 'placement') {
      main.innerHTML = `
        <div class="detail-card">
          <h2>Placements &amp; Salary Statistics</h2>
          <div class="predictor-results-grid">
            <div class="predictor-card"><span class="table-sub">Average Package</span><strong class="fee-green" style="font-size:1.3rem;">${escapeHtml(formatPackage(col.avg_package_lpa))}</strong></div>
            <div class="predictor-card"><span class="table-sub">Highest Package</span><strong style="font-size:1.3rem;">${escapeHtml(formatPackage(col.highest_package_lpa))}</strong></div>
            <div class="predictor-card"><span class="table-sub">Campus Facilities</span><strong>${col.hostel_available !== false ? 'Residential Hostels' : 'Day Scholar Campus'}</strong></div>
          </div>
        </div>
      `;
    } else if (tab === 'ranking') {
      main.innerHTML = `
        <div class="detail-card">
          <h2>Rankings &amp; Accreditations</h2>
          <div class="kv-row"><span>NIRF Rank</span><strong>${col.nirf_rank ? `#${escapeHtml(col.nirf_rank)} (${escapeHtml(col.nirf_category || 'Overall')})` : '—'}</strong></div>
          <div class="kv-row"><span>Ownership</span><strong>${escapeHtml(col.ownership)}</strong></div>
          <div class="kv-row"><span>Approvals</span><strong>${escapeHtml((col.approvals || []).join(', ') || 'UGC')}</strong></div>
          <div class="kv-row"><span>Admission Scholar Score</span><strong>${escapeHtml(computeAsScore(col))}</strong></div>
        </div>
      `;
    } else if (tab === 'scholarship') {
      const sch = col.scholarships || [];
      main.innerHTML = `
        <div class="detail-card">
          <h2>Scholarships &amp; Financial Aid</h2>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${sch.length ? sch.map((s) => `
              <div class="updates-cream-box">
                <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <strong>${escapeHtml(s.title)}</strong>
                  <span class="rank-pill">${escapeHtml(s.provider)}</span>
                </div>
                <p class="fee-green" style="margin-top:6px;">${escapeHtml(s.amount_summary)}</p>
                <p class="muted-small">${escapeHtml(s.eligibility || '')} ${s.deadline ? `• Deadline: ${escapeHtml(s.deadline)}` : ''}</p>
                ${s.apply_url ? `<a href="${escapeHtml(s.apply_url)}" target="_blank" rel="noopener noreferrer" class="link-blue" style="display:inline-block;margin-top:6px;">Official Portal &rarr;</a>` : ''}
              </div>`).join('') : '<p class="muted-small">Eligible students can apply for central NSP and institute merit-cum-means waivers.</p>'}
          </div>
        </div>
      `;
    } else if (tab === 'reviews') {
      const reviews = col.reviews || [];
      main.innerHTML = `
        <div class="detail-card">
          <h2>Student &amp; Alumni Reviews (${reviews.length})</h2>
          <form id="inlineReviewForm" class="stacked-form" style="margin-bottom:20px;padding-bottom:18px;border-bottom:1px solid var(--border);">
            <div class="form-grid-2">
              <div class="form-field"><label for="inRevName">Your Name</label><input type="text" id="inRevName" required placeholder="e.g. Priya Verma"/></div>
              <div class="form-field"><label for="inRevProg">Program &amp; Batch</label><input type="text" id="inRevProg" placeholder="e.g. B.Tech CSE '25"/></div>
              <div class="form-field"><label for="inRevRate">Rating</label><select id="inRevRate"><option value="5">5.0</option><option value="4.5">4.5</option><option value="4">4.0</option><option value="3.5">3.5</option><option value="3">3.0</option></select></div>
              <div class="form-field"><label for="inRevTitle">Review Title</label><input type="text" id="inRevTitle" required placeholder="Headline"/></div>
            </div>
            <div class="form-grid-2">
              <div class="form-field"><label for="inRevPros">Pros</label><input type="text" id="inRevPros" placeholder="Placements, faculty..."/></div>
              <div class="form-field"><label for="inRevCons">Cons</label><input type="text" id="inRevCons" placeholder="Workload, fees..."/></div>
            </div>
            <div class="btn-row"><button type="submit" class="btn-orange">Publish Review</button><span id="inRevMsg" class="form-feedback"></span></div>
          </form>

          <div style="display:flex;flex-direction:column;gap:12px;">
            ${reviews.length ? reviews.map((r) => `
              <div class="predictor-card">
                <div style="display:flex;justify-content:space-between;gap:8px;">
                  <strong>${escapeHtml(r.title)}</strong>
                  <span class="rank-pill">&#9733; ${escapeHtml(r.overall_rating)}${r.verified ? ' • Verified' : ''}</span>
                </div>
                <p class="table-sub">${escapeHtml(r.author_name)}${r.program ? ` • ${escapeHtml(r.program)}` : ''}</p>
                ${r.pros ? `<p class="muted-small"><strong>Pros:</strong> ${escapeHtml(r.pros)}</p>` : ''}
                ${r.cons ? `<p class="muted-small"><strong>Cons:</strong> ${escapeHtml(r.cons)}</p>` : ''}
              </div>`).join('') : '<p class="muted-small">No reviews yet. Be the first to review!</p>'}
          </div>
        </div>
      `;

      document.getElementById('inlineReviewForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await Data.submitReview(col, {
            author_name: document.getElementById('inRevName').value.trim(),
            program: document.getElementById('inRevProg').value.trim(),
            overall_rating: Number(document.getElementById('inRevRate').value),
            title: document.getElementById('inRevTitle').value.trim(),
            pros: document.getElementById('inRevPros').value.trim(),
            cons: document.getElementById('inRevCons').value.trim(),
          });
          await openDetailPage(col.slug, 'reviews');
          refreshAllData();
        } catch (err) {
          const m = document.getElementById('inRevMsg');
          if (m) { m.textContent = err.message; m.className = 'form-feedback error'; }
        }
      });
    } else if (tab === 'qa') {
      const questions = col.questions || [];
      main.innerHTML = `
        <div class="detail-card">
          <h2>Questions &amp; Answers (${questions.length})</h2>
          <form id="inlineQaForm" class="stacked-form" style="margin-bottom:20px;padding-bottom:18px;border-bottom:1px solid var(--border);">
            <div class="form-field"><label for="inQaAuthor">Your Name</label><input type="text" id="inQaAuthor" required placeholder="e.g. Rohan S."/></div>
            <div class="form-field"><label for="inQaText">Ask a Question</label><textarea id="inQaText" rows="2" required placeholder="Ask about cutoffs, hostel, placements, or scholarships..."></textarea></div>
            <div class="btn-row"><button type="submit" class="btn-orange">Submit Question</button><span id="inQaMsg" class="form-feedback"></span></div>
          </form>
          <div style="display:flex;flex-direction:column;gap:12px;">
            ${questions.length ? questions.map((q) => `
              <div class="predictor-card">
                <strong>Q: ${escapeHtml(q.question)}</strong>
                <p class="table-sub">Asked by ${escapeHtml(q.author_name)}</p>
                ${q.answer ? `<p class="muted-small"><strong>A (${escapeHtml(q.answered_by || 'Counselor')}):</strong> ${escapeHtml(q.answer)}</p>` : '<p class="table-sub">Awaiting counselor response.</p>'}
              </div>`).join('') : '<p class="muted-small">No questions yet.</p>'}
          </div>
        </div>
      `;

      document.getElementById('inlineQaForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try {
          await Data.submitQuestion(col, {
            author_name: document.getElementById('inQaAuthor').value.trim(),
            question: document.getElementById('inQaText').value.trim(),
          });
          await openDetailPage(col.slug, 'qa');
        } catch (err) {
          const m = document.getElementById('inQaMsg');
          if (m) { m.textContent = err.message; m.className = 'form-feedback error'; }
        }
      });
    } else if (tab === 'compare') {
      const mainStream = (col.streams || [])[0];
      const peers = [col, ...appState.allColleges.filter((p) => p.slug !== col.slug && (!mainStream || (p.streams || []).includes(mainStream))).slice(0, 2)];
      main.innerHTML = `<div class="detail-card"><h2>Quick Peer Comparison</h2>${buildCompareTableHtml(peers)}</div>`;
    } else {
      // 'info' default tab (Collegedunia Key Updates + Overview + Institution Metadata + Courses Preview)
      const highlightsHtml = (col.highlights || []).length
        ? `<div class="updates-cream-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong>Key Admission Highlights &amp; Updates</strong>
              <span class="rank-pill">2026 Cycle</span>
            </div>
            <ul style="padding-left:18px;display:flex;flex-direction:column;gap:5px;font-size:0.86rem;">
              ${col.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
            </ul>
          </div>`
        : '';

      main.innerHTML = `
        ${highlightsHtml}

        <div class="detail-card">
          <h2>About ${escapeHtml(col.name)}</h2>
          <p class="muted-small" style="font-size:0.92rem;line-height:1.65;">${escapeHtml(col.overview || '')}</p>
          <div class="predictor-results-grid" style="margin-top:16px;">
            <div class="predictor-card"><span class="table-sub">Total Fee Range</span><strong class="fee-green">${escapeHtml(formatFeeRange(col.total_fees_min, col.total_fees_max))}</strong></div>
            <div class="predictor-card"><span class="table-sub">Average Package</span><strong>${escapeHtml(formatPackage(col.avg_package_lpa))}</strong></div>
            <div class="predictor-card"><span class="table-sub">Highest Package</span><strong>${escapeHtml(formatPackage(col.highest_package_lpa))}</strong></div>
          </div>

          <div style="margin-top:16px;">
            ${col.aishe_code ? `<div class="kv-row"><span>Institution Code</span><strong>${escapeHtml(col.aishe_code)}</strong></div>` : ''}
            ${col.institution_type ? `<div class="kv-row"><span>Institution Type</span><strong>${escapeHtml(col.institution_type)}</strong></div>` : ''}
            ${col.affiliating_university ? `<div class="kv-row"><span>Affiliating University</span><strong>${escapeHtml(col.affiliating_university)}</strong></div>` : ''}
            ${col.location_area ? `<div class="kv-row"><span>Campus Setting</span><strong>${escapeHtml(col.location_area)}</strong></div>` : ''}
            ${col.website ? `<div class="kv-row"><span>Official Website</span><a class="link-blue" href="${escapeHtml(col.website)}" target="_blank" rel="noopener noreferrer">${escapeHtml(col.website)}</a></div>` : ''}
          </div>
        </div>

        ${(col.courses || []).length ? `
          <div class="detail-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h2>Courses Offered</h2>
              <button type="button" class="link-orange" data-switch-detail-tab="courses">View All Courses &rsaquo;</button>
            </div>
            <div class="cd-table-wrap">
              <table class="cd-table">
                <thead><tr><th>Course</th><th>Duration</th><th>Total Fees</th><th>Exam</th></tr></thead>
                <tbody>
                  ${col.courses.slice(0, 3).map((cr) => `
                    <tr><td><strong>${escapeHtml(cr.name)}</strong></td><td>${escapeHtml(cr.duration)}</td><td class="fee-green">${escapeHtml(formatInr(cr.total_fees))}</td><td>${escapeHtml(cr.exam_required || '—')}</td></tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>` : ''}
      `;
    }
  }

  // --- COMPARE LOGIC ---
  function toggleCompare(slug) {
    const col = appState.allColleges.find((c) => c.slug === slug) || appState.listing.items.find((c) => c.slug === slug) || (appState.detail.college?.slug === slug ? appState.detail.college : null);
    if (!col) return;
    const idx = appState.compareList.findIndex((c) => c.slug === slug);
    if (idx >= 0) appState.compareList.splice(idx, 1);
    else {
      if (appState.compareList.length >= 3) appState.compareList.shift();
      appState.compareList.push(col);
    }
    renderCompareTray();
    if (appState.view === 'listing') renderListingContent();
    if (appState.view === 'detail' && appState.detail.college) renderDetailPage();
  }

  function renderCompareTray() {
    const tray = document.getElementById('compareTray');
    const items = document.getElementById('compareTrayItems');
    if (!tray || !items) return;
    tray.hidden = appState.compareList.length === 0;
    items.innerHTML = appState.compareList.map((c) => `
      <span class="caf-chip">${escapeHtml(c.short_name || c.name)} <button type="button" data-remove-compare="${escapeHtml(c.slug)}">&times;</button></span>
    `).join('');
  }

  function buildCompareTableHtml(cols) {
    const rows = [
      ['Location', (c) => `${c.city}, ${c.state}`],
      ['Ownership', (c) => c.ownership],
      ['NIRF Rank', (c) => (c.nirf_rank ? `#${c.nirf_rank}` : '—')],
      ['Total Fees', (c) => formatFeeRange(c.total_fees_min, c.total_fees_max)],
      ['Avg Package', (c) => formatPackage(c.avg_package_lpa)],
      ['Highest Package', (c) => formatPackage(c.highest_package_lpa)],
      ['Rating', (c) => `${Number(c.rating_avg || 0).toFixed(1)} / 5`],
      ['Exams', (c) => (c.exams_accepted || []).join(', ')],
      ['Hostel', (c) => (c.hostel_available !== false ? 'Yes' : 'No')],
    ];
    return `
      <div class="cd-table-wrap">
        <table class="cd-table">
          <thead><tr><th>Parameter</th>${cols.map((c) => `<th>${escapeHtml(c.short_name || c.name)}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(([lbl, fn]) => `<tr><td><strong>${escapeHtml(lbl)}</strong></td>${cols.map((c) => `<td>${escapeHtml(fn(c))}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
    `;
  }

  // --- CAF SHORTLIST ---
  function addToCafAndOpen(slug) {
    const col = appState.allColleges.find((c) => c.slug === slug) || appState.detail.college;
    if (col && !appState.cafList.some((c) => c.slug === col.slug) && appState.cafList.length < 5) {
      appState.cafList.push({ slug: col.slug, name: col.short_name || col.name });
    }
    renderCafShortlist();
    document.getElementById('cafModal').hidden = false;
  }

  function renderCafShortlist() {
    const countEl = document.getElementById('cafCount');
    const chipsEl = document.getElementById('cafChips');
    if (countEl) countEl.textContent = String(appState.cafList.length);
    if (!chipsEl) return;
    chipsEl.innerHTML = appState.cafList.length
      ? appState.cafList.map((c) => `<span class="caf-chip">${escapeHtml(c.name)} <button type="button" data-remove-caf="${escapeHtml(c.slug)}">&times;</button></span>`).join('')
      : '<span class="muted-small">No colleges shortlisted yet.</span>';
  }

  // --- GLOBAL EVENT WIRING ---
  document.addEventListener('click', (e) => {
    const t = e.target;

    const detailBtn = t.closest('[data-open-detail]');
    if (detailBtn) {
      e.preventDefault();
      openDetailPage(detailBtn.getAttribute('data-open-detail'), detailBtn.getAttribute('data-open-tab') || 'info');
      return;
    }

    const cmpBtn = t.closest('[data-toggle-compare]');
    if (cmpBtn) {
      toggleCompare(cmpBtn.getAttribute('data-toggle-compare'));
      return;
    }

    const applyBtn = t.closest('[data-apply-college]');
    if (applyBtn) {
      addToCafAndOpen(applyBtn.getAttribute('data-apply-college'));
      return;
    }

    const listBtn = t.closest('[data-open-listing]');
    if (listBtn) {
      openListingWithFilters({ stream: listBtn.getAttribute('data-open-listing') || 'All' });
      return;
    }

    const subStream = t.closest('[data-subnav-stream]');
    if (subStream) {
      document.querySelectorAll('#subnavLinks .subnav-item').forEach((b) => b.classList.remove('active'));
      subStream.classList.add('active');
      openListingWithFilters({ stream: subStream.getAttribute('data-subnav-stream') || 'All' });
      return;
    }

    const subExam = t.closest('[data-subnav-exam]');
    if (subExam) {
      openListingWithFilters({ exam: subExam.getAttribute('data-subnav-exam') });
      return;
    }

    const goalEl = t.closest('[data-goal-stream]');
    if (goalEl) {
      openListingWithFilters({
        stream: goalEl.getAttribute('data-goal-stream') || 'All',
        exam: goalEl.getAttribute('data-goal-exam') || '',
      });
      return;
    }

    const cityBtn = t.closest('[data-city-state]');
    if (cityBtn) {
      openListingWithFilters({ state: cityBtn.getAttribute('data-city-state') });
      return;
    }

    const examBtn = t.closest('[data-exam-filter]');
    if (examBtn) {
      openListingWithFilters({ exam: examBtn.getAttribute('data-exam-filter') });
      return;
    }

    const heroChip = t.closest('[data-hero-query]');
    if (heroChip) {
      openListingWithFilters({ query: heroChip.getAttribute('data-hero-query') });
      return;
    }

    const progAction = t.closest('[data-program-action]');
    if (progAction) {
      const act = progAction.getAttribute('data-program-action');
      const target = progAction.getAttribute('data-program-target');
      if (act === 'compare') {
        if (appState.compareList.length === 0 && appState.allColleges.length >= 2) {
          appState.compareList = appState.allColleges.slice(0, 2);
          renderCompareTray();
        }
        document.getElementById('openCompareModalBtn')?.click();
      } else if (act === 'counselling') {
        addToCafAndOpen('');
      } else if (act === 'directory') {
        openListingWithFilters({ stream: appState.home.programStream });
      } else if (target) {
        document.querySelector(target)?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const progChip = t.closest('[data-program-chip]');
    if (progChip) {
      const key = progChip.getAttribute('data-program-chip');
      if (key === 'compare') {
        appState.compareList = appState.allColleges.slice(0, 2);
        renderCompareTray();
        document.getElementById('openCompareModalBtn')?.click();
      } else {
        openListingWithFilters({ stream: progChip.getAttribute('data-stream') || 'All' });
      }
      return;
    }

    const switchDetTab = t.closest('[data-switch-detail-tab]');
    if (switchDetTab) {
      appState.detail.tab = switchDetTab.getAttribute('data-switch-detail-tab');
      renderDetailPage();
      return;
    }

    const navAnchor = t.closest('[data-nav-anchor]');
    if (navAnchor) {
      e.preventDefault();
      document.getElementById('explorePopover').hidden = true;
      setView('home', '#home');
      setTimeout(() => {
        document.querySelector(navAnchor.getAttribute('data-nav-anchor'))?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }

    const footerStream = t.closest('[data-footer-stream]');
    if (footerStream) {
      e.preventDefault();
      openListingWithFilters({ stream: footerStream.getAttribute('data-footer-stream') });
      return;
    }

    const footerExam = t.closest('[data-footer-exam]');
    if (footerExam) {
      e.preventDefault();
      openListingWithFilters({ exam: footerExam.getAttribute('data-footer-exam') });
      return;
    }

    const footerState = t.closest('[data-footer-state]');
    if (footerState) {
      e.preventDefault();
      openListingWithFilters({ state: footerState.getAttribute('data-footer-state') });
      return;
    }

    const closeModalBtn = t.closest('[data-close-modal]');
    if (closeModalBtn) {
      const m = document.getElementById(closeModalBtn.getAttribute('data-close-modal'));
      if (m) m.hidden = true;
      return;
    }

    const clearChip = t.closest('[data-clear-chip]');
    if (clearChip) {
      const k = clearChip.getAttribute('data-clear-chip');
      if (k === 'stream') appState.listing.stream = 'All';
      else if (k === 'maxFee') appState.listing.maxFee = 0;
      else appState.listing[k] = '';
      appState.listing.page = 1;
      syncListingControls();
      loadListingData();
      return;
    }

    if (t.id === 'clearAllListingFilters') {
      openListingWithFilters({});
      return;
    }

    const rmCmp = t.closest('[data-remove-compare]');
    if (rmCmp) {
      const slug = rmCmp.getAttribute('data-remove-compare');
      appState.compareList = appState.compareList.filter((c) => c.slug !== slug);
      renderCompareTray();
      if (appState.view === 'listing') renderListingContent();
      return;
    }

    const rmCaf = t.closest('[data-remove-caf]');
    if (rmCaf) {
      const slug = rmCaf.getAttribute('data-remove-caf');
      appState.cafList = appState.cafList.filter((c) => c.slug !== slug);
      renderCafShortlist();
      return;
    }
  });

  // Homepage interactive tabs
  document.getElementById('heroDots')?.addEventListener('click', (e) => {
    const dot = e.target.closest('[data-slide]');
    if (!dot) return;
    appState.home.heroIndex = Number(dot.getAttribute('data-slide')) || 0;
    renderHeroSlide();
  });

  setInterval(() => {
    if (appState.view === 'home') {
      appState.home.heroIndex = (appState.home.heroIndex + 1) % Meta.heroSlides.length;
      renderHeroSlide();
    }
  }, 6000);

  document.getElementById('heroSearchBtn')?.addEventListener('click', () => {
    const q = document.getElementById('heroSearchInput')?.value.trim() || '';
    openListingWithFilters({ query: q });
  });

  document.getElementById('heroSearchInput')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      openListingWithFilters({ query: e.target.value.trim() });
    }
  });

  document.getElementById('exploreProgramTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-program-stream]');
    if (!btn) return;
    e.currentTarget.querySelectorAll('.pill-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appState.home.programStream = btn.getAttribute('data-program-stream') || 'All';
    renderExplorePrograms();
  });

  document.getElementById('top10Tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-top10-stream]');
    if (!btn) return;
    e.currentTarget.querySelectorAll('.pill-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appState.home.top10Stream = btn.getAttribute('data-top10-stream') || 'All';
    renderTop10Table();
  });

  document.querySelectorAll('.year-pill[data-rank-year]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.year-pill').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      appState.home.rankingYear = btn.getAttribute('data-rank-year') || '2026';
      renderRankingTable();
    });
  });

  document.getElementById('rankingAgencyTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rank-stream]');
    if (!btn) return;
    e.currentTarget.querySelectorAll('.pill-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appState.home.rankingStream = btn.getAttribute('data-rank-stream') || 'All';
    renderRankingTable();
  });

  document.getElementById('courseLevelTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-course-level]');
    if (!btn) return;
    e.currentTarget.querySelectorAll('.pill-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appState.home.courseLevel = btn.getAttribute('data-course-level') || 'All';
    renderExploreCourses();
  });

  document.getElementById('newsCategoryTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-news-cat]');
    if (!btn) return;
    e.currentTarget.querySelectorAll('.pill-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    appState.home.newsCat = btn.getAttribute('data-news-cat') || 'All';
    renderNewsAlerts();
  });

  // Predictor form
  document.getElementById('predictorForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = document.getElementById('predictorResults');
    if (!out) return;
    const exam = document.getElementById('predictorExam').value;
    const maxFee = Number(document.getElementById('predictorBudget').value) || 0;
    const ownership = document.getElementById('predictorOwnership').value;
    out.innerHTML = '<p class="muted-small">Finding matching colleges...</p>';
    const res = await Data.fetchColleges({ exam, maxFee, ownership, sort: 'nirf_asc', page: 1, pageSize: 9 });
    out.innerHTML = res.items.length
      ? res.items.map((c) => `
          <article class="predictor-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="rank-pill">${escapeHtml(exam)}</span>
              <span class="table-sub">${c.nirf_rank ? `NIRF #${escapeHtml(c.nirf_rank)}` : escapeHtml(c.ownership)}</span>
            </div>
            <strong>${escapeHtml(c.name)}</strong>
            <p class="table-sub">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</p>
            <p class="muted-small">Fees: <span class="fee-green">${escapeHtml(formatFeeRange(c.total_fees_min, c.total_fees_max))}</span> &bull; Avg: <strong>${escapeHtml(formatPackage(c.avg_package_lpa))}</strong></p>
            <button type="button" class="btn-outline btn-sm" data-open-detail="${escapeHtml(c.slug)}" data-open-tab="cutoff">Check Cutoffs &amp; Details</button>
          </article>
        `).join('')
      : '<div class="detail-card"><p class="muted-small">No colleges matched that exam & budget combination.</p></div>';
  });

  // Listing View Controls
  [
    ['listStreamFilter', 'stream'],
    ['listCategoryFilter', 'category'],
    ['listStateFilter', 'state'],
    ['listOwnershipFilter', 'ownership'],
    ['listExamFilter', 'exam'],
  ].forEach(([id, key]) => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      appState.listing[key] = e.target.value;
      appState.listing.page = 1;
      syncListingControls();
      loadListingData();
    });
  });

  document.getElementById('listFeeFilter')?.addEventListener('change', (e) => {
    appState.listing.maxFee = Number(e.target.value) || 0;
    appState.listing.page = 1;
    syncListingControls();
    loadListingData();
  });

  let listDebounce = null;
  document.getElementById('listSearchInput')?.addEventListener('input', (e) => {
    clearTimeout(listDebounce);
    listDebounce = setTimeout(() => {
      appState.listing.query = e.target.value.trim();
      appState.listing.page = 1;
      loadListingData();
    }, 240);
  });

  document.getElementById('sortRadios')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sort]');
    if (!btn) return;
    appState.listing.sort = btn.getAttribute('data-sort') || 'nirf_asc';
    appState.listing.page = 1;
    syncListingControls();
    loadListingData();
  });

  document.querySelectorAll('[data-view-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.listing.mode = btn.getAttribute('data-view-mode') || 'table';
      syncListingControls();
      renderListingContent();
    });
  });

  document.getElementById('listingContentWrap')?.addEventListener('change', (e) => {
    if (e.target.name === 'sidebarStream') {
      appState.listing.stream = e.target.value;
      appState.listing.page = 1;
      syncListingControls();
      loadListingData();
    } else if (e.target.name === 'sidebarState') {
      appState.listing.state = e.target.value;
      appState.listing.page = 1;
      syncListingControls();
      loadListingData();
    } else if (e.target.name === 'sidebarOwnership') {
      appState.listing.ownership = e.target.value;
      appState.listing.page = 1;
      syncListingControls();
      loadListingData();
    }
  });

  document.getElementById('prevPageBtn')?.addEventListener('click', () => {
    if (appState.listing.page > 1) {
      appState.listing.page -= 1;
      loadListingData();
    }
  });

  document.getElementById('nextPageBtn')?.addEventListener('click', () => {
    const maxP = Math.ceil(appState.listing.total / appState.listing.pageSize);
    if (appState.listing.page < maxP) {
      appState.listing.page += 1;
      loadListingData();
    }
  });

  // Detail Page Tabs & Sidebar
  document.getElementById('detailPageTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-detail-tab]');
    if (!btn) return;
    appState.detail.tab = btn.getAttribute('data-detail-tab') || 'info';
    renderDetailPage();
  });

  document.getElementById('sidebarApplyBtn')?.addEventListener('click', () => {
    if (appState.detail.college) addToCafAndOpen(appState.detail.college.slug);
  });
  document.getElementById('detailHeroContactBtn')?.addEventListener('click', () => {
    if (appState.detail.college) addToCafAndOpen(appState.detail.college.slug);
  });
  document.getElementById('sidebarCompareBtn')?.addEventListener('click', () => {
    if (appState.detail.college) toggleCompare(appState.detail.college.slug);
  });
  document.getElementById('sidebarWriteReviewBtn')?.addEventListener('click', () => {
    appState.detail.tab = 'reviews';
    renderDetailPage();
    document.getElementById('detailMainCol')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Global Header & Overlays
  document.getElementById('brandHomeLink')?.addEventListener('click', (e) => {
    e.preventDefault();
    setView('home', '#home');
  });
  document.getElementById('listingBackHome')?.addEventListener('click', (e) => {
    e.preventDefault();
    setView('home', '#home');
  });
  document.getElementById('detailBackHome')?.addEventListener('click', (e) => {
    e.preventDefault();
    setView('home', '#home');
  });
  document.getElementById('detailBackListing')?.addEventListener('click', (e) => {
    e.preventDefault();
    openListingWithFilters({});
  });

  const explorePopover = document.getElementById('explorePopover');
  document.getElementById('exploreMenuBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    explorePopover.hidden = !explorePopover.hidden;
  });
  document.addEventListener('click', (e) => {
    if (explorePopover && !explorePopover.hidden && !e.target.closest('.explore-wrap')) {
      explorePopover.hidden = true;
    }
  });

  // Search Overlay
  const searchOverlay = document.getElementById('searchOverlay');
  const overlaySearchInput = document.getElementById('overlaySearchInput');
  const overlayTrendingList = document.getElementById('overlayTrendingList');
  const overlayInstantResults = document.getElementById('overlayInstantResults');

  document.getElementById('headerSearchBtn')?.addEventListener('click', () => {
    searchOverlay.hidden = false;
    overlayTrendingList.innerHTML = Meta.trendingSearches.map((t) =>
      `<button type="button" class="mini-chip" data-overlay-q="${escapeHtml(t.query)}">${escapeHtml(t.label)}</button>`
    ).join('');
    overlaySearchInput?.focus();
  });

  document.getElementById('closeSearchOverlay')?.addEventListener('click', () => { searchOverlay.hidden = true; });
  searchOverlay?.addEventListener('click', (e) => { if (e.target === searchOverlay) searchOverlay.hidden = true; });

  overlayTrendingList?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-overlay-q]');
    if (!btn) return;
    searchOverlay.hidden = true;
    openListingWithFilters({ query: btn.getAttribute('data-overlay-q') });
  });

  let overlayDebounce = null;
  overlaySearchInput?.addEventListener('input', () => {
    clearTimeout(overlayDebounce);
    overlayDebounce = setTimeout(async () => {
      const q = overlaySearchInput.value.trim();
      if (!q) {
        overlayInstantResults.innerHTML = '';
        return;
      }
      const res = await Data.fetchColleges({ query: q, page: 1, pageSize: 6 });
      overlayInstantResults.innerHTML = res.items.map((c) => `
        <button type="button" class="predictor-card" style="text-align:left;cursor:pointer;" data-instant-slug="${escapeHtml(c.slug)}">
          <strong>${escapeHtml(c.short_name || c.name)}</strong>
          <span class="table-sub">${escapeHtml(c.city)}, ${escapeHtml(c.state)}</span>
        </button>
      `).join('');
    }, 180);
  });

  overlayInstantResults?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-instant-slug]');
    if (!btn) return;
    searchOverlay.hidden = true;
    openDetailPage(btn.getAttribute('data-instant-slug'));
  });

  document.getElementById('overlaySearchSubmit')?.addEventListener('click', () => {
    const q = overlaySearchInput.value.trim();
    searchOverlay.hidden = true;
    openListingWithFilters({ query: q });
  });

  overlaySearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = overlaySearchInput.value.trim();
      searchOverlay.hidden = true;
      openListingWithFilters({ query: q });
    }
  });

  // Goal Modal
  const goalModal = document.getElementById('goalModal');
  const goalModalGrid = document.getElementById('goalModalGrid');
  let tempGoalStream = 'All';

  document.getElementById('goalTriggerBtn')?.addEventListener('click', () => {
    tempGoalStream = appState.preferredStream;
    goalModalGrid.innerHTML = Meta.studyGoals.map((g) => `
      <div class="goal-modal-card ${tempGoalStream === g.stream ? 'active' : ''}" data-pick-goal="${escapeHtml(g.stream)}">
        <strong>${escapeHtml(g.stream)}</strong>
        <p class="table-sub">${escapeHtml(g.countLabel)}</p>
      </div>
    `).join('');
    goalModal.hidden = false;
  });

  goalModalGrid?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick-goal]');
    if (!card) return;
    tempGoalStream = card.getAttribute('data-pick-goal');
    goalModalGrid.querySelectorAll('.goal-modal-card').forEach((c) => c.classList.toggle('active', c === card));
  });

  document.getElementById('applyGoalPreferenceBtn')?.addEventListener('click', () => {
    const st = document.getElementById('goalCitySelect').value;
    appState.preferredStream = tempGoalStream;
    appState.preferredState = st;
    document.getElementById('selectedGoalLabel').textContent = `${tempGoalStream === 'All' ? 'All Streams' : tempGoalStream} • ${st || 'India'}`;
    goalModal.hidden = true;
    openListingWithFilters({ stream: tempGoalStream, state: st });
  });

  document.getElementById('skipGoalPreferenceBtn')?.addEventListener('click', () => {
    appState.preferredStream = 'All';
    appState.preferredState = '';
    document.getElementById('selectedGoalLabel').textContent = 'All Streams • India';
    goalModal.hidden = true;
  });

  // CAF, Counselling & Newsletter Submissions
  ['heroCounsellingBtn', 'counsellingDrawerBtn', 'popoverCafBtn', 'popoverApplyNowBtn', 'openCafFromScholarships', 'footerCafBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      if (explorePopover) explorePopover.hidden = true;
      addToCafAndOpen('');
    });
  });

  document.getElementById('subnavCourseFinderBtn')?.addEventListener('click', () => {
    setView('home', '#home');
    document.getElementById('predictor-section')?.scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('cafAddCollegeSelect')?.addEventListener('change', (e) => {
    const slug = e.target.value;
    if (!slug) return;
    const col = appState.allColleges.find((c) => c.slug === slug);
    if (col && !appState.cafList.some((x) => x.slug === col.slug) && appState.cafList.length < 5) {
      appState.cafList.push({ slug: col.slug, name: col.short_name || col.name });
      renderCafShortlist();
    }
    e.target.value = '';
  });

  document.getElementById('cafForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('cafMessage');
    const fullName = document.getElementById('cafName').value.trim();
    const email = document.getElementById('cafEmail').value.trim();
    const phone = document.getElementById('cafPhone').value.trim();
    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 7) {
      msgEl.textContent = 'Please enter valid name, email, and mobile number.';
      msgEl.className = 'form-feedback error';
      return;
    }
    try {
      const res = await Data.submitApplication({
        full_name: fullName,
        email,
        phone,
        target_stream: document.getElementById('cafStream').value,
        exam_score: document.getElementById('cafExamScore').value.trim(),
        preferred_city: document.getElementById('cafCity').value.trim(),
        college_slugs: appState.cafList.map((c) => c.slug),
        notes: document.getElementById('cafNotes').value.trim(),
      });
      e.target.reset();
      msgEl.textContent = res.mode === 'supabase' ? 'Application saved to Supabase!' : 'Application recorded in Starter DB!';
      msgEl.className = 'form-feedback success';
    } catch (err) {
      msgEl.textContent = err.message;
      msgEl.className = 'form-feedback error';
    }
  });

  document.getElementById('newsletterForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('newsletterMsg');
    const email = document.getElementById('newsEmail').value.trim();
    const phone = document.getElementById('newsPhone').value.trim();
    const stream = document.getElementById('newsStream').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.length < 7) {
      msgEl.textContent = 'Please enter a valid email and mobile number.';
      msgEl.className = 'form-feedback error';
      return;
    }
    try {
      await Data.submitApplication({
        full_name: 'Newsletter Subscriber',
        email,
        phone,
        target_stream: stream,
        notes: 'Subscribed via Homepage Alerts Bar',
      });
      e.target.reset();
      msgEl.textContent = 'Subscribed! Admission alerts & scholarship updates will be sent to you.';
      msgEl.className = 'form-feedback success';
    } catch (err) {
      msgEl.textContent = err.message;
      msgEl.className = 'form-feedback error';
    }
  });

  // Compare Tray & Modal
  document.getElementById('clearCompareBtn')?.addEventListener('click', () => {
    appState.compareList = [];
    renderCompareTray();
    if (appState.view === 'listing') renderListingContent();
  });

  document.getElementById('openCompareModalBtn')?.addEventListener('click', () => {
    const body = document.getElementById('compareModalBody');
    if (body) body.innerHTML = appState.compareList.length ? buildCompareTableHtml(appState.compareList) : '<p class="muted-small">Select up to 3 colleges to compare.</p>';
    document.getElementById('compareModal').hidden = false;
  });

  // Quick Write Review Modal
  document.getElementById('headerWriteReviewBtn')?.addEventListener('click', () => {
    document.getElementById('quickReviewModal').hidden = false;
  });

  document.getElementById('quickReviewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msgEl = document.getElementById('quickRevMsg');
    const slug = document.getElementById('quickRevCollege').value;
    const col = appState.allColleges.find((c) => c.slug === slug);
    if (!col) return;
    try {
      await Data.submitReview(col, {
        author_name: document.getElementById('quickRevAuthor').value.trim(),
        program: document.getElementById('quickRevProgram').value.trim(),
        overall_rating: Number(document.getElementById('quickRevRating').value),
        title: document.getElementById('quickRevTitle').value.trim(),
        pros: document.getElementById('quickRevPros').value.trim(),
        cons: document.getElementById('quickRevCons').value.trim(),
      });
      e.target.reset();
      msgEl.textContent = 'Review published!';
      msgEl.className = 'form-feedback success';
      refreshAllData();
    } catch (err) {
      msgEl.textContent = err.message;
      msgEl.className = 'form-feedback error';
    }
  });

  // Supabase, CSV & ScholarDB Importer Modal
  const importModal = document.getElementById('importModal');
  ['openImportModalBtn', 'footerImportBtn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      const cfg = Data.getConfig();
      document.getElementById('supabaseUrlInput').value = cfg.url;
      document.getElementById('supabaseKeyInput').value = cfg.anonKey;
      const sdbInput = document.getElementById('scholarDbKeyInput');
      if (sdbInput) sdbInput.value = Data.getScholarDbKey();
      importModal.hidden = false;
    });
  });

  document.getElementById('importTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-import-tab]');
    if (!btn) return;
    const t = btn.getAttribute('data-import-tab');
    document.querySelectorAll('#importTabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.getElementById('importTabSupabase').hidden = t !== 'supabase';
    document.getElementById('importTabCsv').hidden = t !== 'csv';
    const sdbPane = document.getElementById('importTabScholarDb');
    if (sdbPane) sdbPane.hidden = t !== 'scholardb';
  });

  document.getElementById('saveScholarDbKeyBtn')?.addEventListener('click', () => {
    const key = document.getElementById('scholarDbKeyInput')?.value.trim() || '';
    Data.saveRuntimeScholarDbKey(key);
    const msg = document.getElementById('scholarDbMsg');
    if (msg) {
      msg.textContent = key ? 'ScholarDB API key saved in browser storage.' : 'Cleared ScholarDB API key.';
      msg.className = 'form-feedback success';
    }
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
    msg.textContent = 'Syncing institutions from ScholarDB...';
    msg.className = 'form-feedback';
    try {
      const res = await Data.syncScholarDbToSupabase({
        apiKey,
        category: document.getElementById('scholarDbCategory').value,
        state: document.getElementById('scholarDbState').value.trim(),
        page: Number(document.getElementById('scholarDbPage').value) || 1,
        limit: Number(document.getElementById('scholarDbLimit').value) || 250,
        supabaseAdminToken: document.getElementById('scholarDbSupaToken').value.trim(),
      });
      const rem = res.rate && res.rate.remaining ? ` (${res.rate.remaining} daily ScholarDB requests remaining)` : '';
      msg.textContent = `Synced ${res.imported} institutions into ${res.mode === 'supabase' ? 'Supabase PostgreSQL' : 'Starter storage'}${rem}.`;
      msg.className = 'form-feedback success';
      await refreshAllData();
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'form-feedback error';
    }
  });

  document.getElementById('supabaseConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = document.getElementById('supabaseUrlInput').value.trim();
    const key = document.getElementById('supabaseKeyInput').value.trim();
    Data.saveRuntimeSupabaseConfig(url, key);
    document.getElementById('supabaseConfigMsg').textContent = 'Updated! Refreshing directory...';
    document.getElementById('supabaseConfigMsg').className = 'form-feedback success';
    await refreshAllData();
  });

  document.getElementById('resetSupabaseBtn')?.addEventListener('click', async () => {
    Data.saveRuntimeSupabaseConfig('', '');
    document.getElementById('supabaseConfigMsg').textContent = 'Cleared browser override.';
    document.getElementById('supabaseConfigMsg').className = 'form-feedback success';
    await refreshAllData();
  });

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
    appState.parsedImportRows = rows;
    preview.hidden = false;
    preview.innerHTML = rows.length
      ? `<strong>${rows.length} colleges parsed</strong> — ${rows.slice(0, 3).map((r) => escapeHtml(r.name)).join(', ')}`
      : 'No valid rows found (requires name, city, state).';
  });

  document.getElementById('csvImportForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('importResultMsg');
    if (!appState.parsedImportRows.length) {
      msg.textContent = 'Select a valid CSV/JSON file first.';
      msg.className = 'form-feedback error';
      return;
    }
    try {
      const token = document.getElementById('importAuthTokenInput').value.trim();
      const res = await Data.bulkImportColleges(appState.parsedImportRows, token);
      msg.textContent = `Imported ${res.count} colleges (${res.mode}).`;
      msg.className = 'form-feedback success';
      await refreshAllData();
    } catch (err) {
      msg.textContent = err.message;
      msg.className = 'form-feedback error';
    }
  });

  // Scroll to top & modal backdrop close
  const scrollBtn = document.getElementById('scrollTopBtn');
  window.addEventListener('scroll', () => {
    if (scrollBtn) scrollBtn.hidden = window.scrollY < 320;
  });
  scrollBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.hidden = true; });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop, .search-overlay').forEach((el) => { el.hidden = true; });
    }
  });

  document.getElementById('year').textContent = String(new Date().getFullYear());

  // --- INIT ---
  (async () => {
    await refreshAllData();
    await handleHashRoute();
  })();
})();
