(() => {
  const SUPABASE_CFG_KEY = 'admission_scholar_supabase_config';
  const LOCAL_REVIEWS_KEY = 'admission_scholar_local_reviews';
  const LOCAL_QUESTIONS_KEY = 'admission_scholar_local_questions';
  const LOCAL_APPLICATIONS_KEY = 'admission_scholar_local_applications';
  const LOCAL_IMPORTED_COLLEGES_KEY = 'admission_scholar_imported_colleges';

  let starterCache = null;

  function readStorageJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorageJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  function getConfig() {
    const fileCfg = window.ADMISSION_SCHOLAR_CONFIG || {};
    const savedCfg = readStorageJson(SUPABASE_CFG_KEY, {});
    const url = (savedCfg.SUPABASE_URL || fileCfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const anonKey = (savedCfg.SUPABASE_ANON_KEY || fileCfg.SUPABASE_ANON_KEY || '').trim();
    const pageSize = Number(fileCfg.PAGE_SIZE) || 12;
    return {
      url,
      anonKey,
      pageSize,
      isSupabase: Boolean(url && anonKey),
    };
  }

  function saveRuntimeSupabaseConfig(url, anonKey) {
    const cleanedUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanedKey = String(anonKey || '').trim();
    if (!cleanedUrl || !cleanedKey) {
      try {
        localStorage.removeItem(SUPABASE_CFG_KEY);
      } catch {
        // Ignore
      }
      return getConfig();
    }
    writeStorageJson(SUPABASE_CFG_KEY, {
      SUPABASE_URL: cleanedUrl,
      SUPABASE_ANON_KEY: cleanedKey,
    });
    return getConfig();
  }

  async function supabaseFetch(path, options = {}) {
    const cfg = getConfig();
    if (!cfg.isSupabase) {
      throw new Error('Supabase is not configured.');
    }

    const token = options.bearerToken || cfg.anonKey;
    const headers = {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    // Only attach Bearer header for JWTs (eyJ...); sb_publishable_/sb_secret_ keys authenticate via apikey.
    if (token && token.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
      ...options,
      headers,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Supabase error (${res.status}): ${text}`);
    }

    const contentRange = res.headers.get('content-range');
    let total = null;
    if (contentRange && contentRange.includes('/')) {
      const totalPart = contentRange.split('/')[1];
      if (totalPart !== '*') total = Number(totalPart);
    }

    const data = res.status === 204 ? null : await res.json();
    return { data, total };
  }

  async function loadStarterColleges() {
    if (!starterCache) {
      const res = await fetch('data/colleges-starter.json');
      if (!res.ok) {
        throw new Error('Failed to load starter college dataset.');
      }
      starterCache = await res.json();
    }

    const imported = readStorageJson(LOCAL_IMPORTED_COLLEGES_KEY, []);
    const reviewsBySlug = readStorageJson(LOCAL_REVIEWS_KEY, {});
    const questionsBySlug = readStorageJson(LOCAL_QUESTIONS_KEY, {});

    const mergedMap = new Map();
    for (const col of starterCache) {
      mergedMap.set(col.slug, col);
    }
    for (const col of imported) {
      if (col && col.slug) mergedMap.set(col.slug, col);
    }

    return Array.from(mergedMap.values()).map((col) => {
      const baseReviews = Array.isArray(col.reviews) ? col.reviews : [];
      const extraReviews = Array.isArray(reviewsBySlug[col.slug]) ? reviewsBySlug[col.slug] : [];
      const allReviews = [...extraReviews, ...baseReviews];

      const baseQuestions = Array.isArray(col.questions) ? col.questions : [];
      const extraQuestions = Array.isArray(questionsBySlug[col.slug]) ? questionsBySlug[col.slug] : [];
      const allQuestions = [...extraQuestions, ...baseQuestions];

      const ratingAvg = allReviews.length
        ? Number((allReviews.reduce((sum, r) => sum + Number(r.overall_rating || 0), 0) / allReviews.length).toFixed(2))
        : Number(col.rating_avg || 0);

      return {
        ...col,
        id: col.id || col.slug,
        reviews: allReviews,
        questions: allQuestions,
        rating_avg: ratingAvg,
        review_count: allReviews.length || Number(col.review_count || 0),
      };
    });
  }

  function applySort(list, sortKey) {
    const copy = [...list];
    switch (sortKey) {
      case 'package_desc':
        return copy.sort((a, b) => (Number(b.avg_package_lpa) || 0) - (Number(a.avg_package_lpa) || 0));
      case 'fees_asc':
        return copy.sort((a, b) => (Number(a.total_fees_min) || Infinity) - (Number(b.total_fees_min) || Infinity));
      case 'rating_desc':
        return copy.sort((a, b) => (Number(b.rating_avg) || 0) - (Number(a.rating_avg) || 0));
      case 'nirf_asc':
      default:
        return copy.sort((a, b) => (Number(a.nirf_rank) || 9999) - (Number(b.nirf_rank) || 9999));
    }
  }

  function buildSupabaseOrder(sortKey) {
    switch (sortKey) {
      case 'package_desc':
        return 'avg_package_lpa.desc.nullslast';
      case 'fees_asc':
        return 'total_fees_min.asc.nullslast';
      case 'rating_desc':
        return 'rating_avg.desc.nullslast';
      case 'nirf_asc':
      default:
        return 'nirf_rank.asc.nullslast,rating_avg.desc';
    }
  }

  async function fetchColleges(filters = {}) {
    const cfg = getConfig();
    const page = Math.max(1, Number(filters.page) || 1);
    const pageSize = Math.max(1, Number(filters.pageSize) || cfg.pageSize);
    const query = (filters.query || '').trim();
    const stream = (filters.stream || '').trim();
    const state = (filters.state || '').trim();
    const ownership = (filters.ownership || '').trim();
    const exam = (filters.exam || '').trim();
    const maxFee = Number(filters.maxFee) || 0;
    const sort = filters.sort || 'nirf_asc';

    if (cfg.isSupabase) {
      const params = new URLSearchParams();
      params.set('select', '*');
      params.set('order', buildSupabaseOrder(sort));
      params.set('limit', String(pageSize));
      params.set('offset', String((page - 1) * pageSize));

      if (query) {
        const cleanQ = query.replace(/[,()]/g, ' ').trim();
        params.set('or', `(name.ilike.*${cleanQ}*,short_name.ilike.*${cleanQ}*,city.ilike.*${cleanQ}*,state.ilike.*${cleanQ}*)`);
      }
      if (stream && stream !== 'All') {
        params.set('streams', `cs.{"${stream.replace(/"/g, '\\"')}"}`);
      }
      if (state) {
        params.set('state', `eq.${state}`);
      }
      if (ownership) {
        params.set('ownership', `eq.${ownership}`);
      }
      if (exam) {
        params.set('exams_accepted', `cs.{"${exam.replace(/"/g, '\\"')}"}`);
      }
      if (maxFee > 0) {
        params.set('total_fees_min', `lte.${maxFee}`);
      }

      const { data, total } = await supabaseFetch(`colleges?${params.toString()}`, {
        headers: { Prefer: 'count=exact' },
      });

      return {
        items: data || [],
        total: total !== null ? total : (data || []).length,
        page,
        pageSize,
        mode: 'supabase',
      };
    }

    // Starter Dataset Mode
    const all = await loadStarterColleges();
    const qLower = query.toLowerCase();

    const filtered = all.filter((col) => {
      if (qLower) {
        const haystack = [
          col.name,
          col.short_name,
          col.city,
          col.state,
          ...(col.streams || []),
          ...(col.exams_accepted || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(qLower)) return false;
      }
      if (stream && stream !== 'All' && !(col.streams || []).includes(stream)) return false;
      if (state && col.state !== state) return false;
      if (ownership && col.ownership !== ownership) return false;
      if (exam && !(col.exams_accepted || []).includes(exam)) return false;
      if (maxFee > 0 && Number(col.total_fees_min || 0) > maxFee) return false;
      return true;
    });

    const sorted = applySort(filtered, sort);
    const start = (page - 1) * pageSize;
    return {
      items: sorted.slice(start, start + pageSize),
      total: sorted.length,
      page,
      pageSize,
      mode: 'starter',
      allFacetsSource: all,
    };
  }

  async function fetchFacets() {
    const cfg = getConfig();
    if (cfg.isSupabase) {
      const { data } = await supabaseFetch('colleges?select=state,ownership,streams,exams_accepted&limit=2000');
      return extractFacets(data || []);
    }
    const all = await loadStarterColleges();
    return extractFacets(all);
  }

  function extractFacets(rows) {
    const states = new Set();
    const ownerships = new Set();
    const streams = new Set();
    const exams = new Set();

    for (const row of rows) {
      if (row.state) states.add(row.state);
      if (row.ownership) ownerships.add(row.ownership);
      (row.streams || []).forEach((s) => streams.add(s));
      (row.exams_accepted || []).forEach((e) => exams.add(e));
    }

    return {
      states: Array.from(states).sort(),
      ownerships: Array.from(ownerships).sort(),
      streams: Array.from(streams).sort(),
      exams: Array.from(exams).sort(),
    };
  }

  async function fetchCollegeDetails(slug) {
    const cfg = getConfig();
    if (cfg.isSupabase) {
      const { data: colleges } = await supabaseFetch(`colleges?slug=eq.${encodeURIComponent(slug)}&limit=1`);
      const college = colleges && colleges[0];
      if (!college) return null;

      const [coursesRes, cutoffsRes, scholarshipsRes, reviewsRes, questionsRes] = await Promise.all([
        supabaseFetch(`courses?college_id=eq.${college.id}&order=total_fees.asc.nullslast`),
        supabaseFetch(`cutoffs?college_id=eq.${college.id}&order=year.desc`),
        supabaseFetch(`scholarships?college_id=eq.${college.id}`),
        supabaseFetch(`reviews?college_id=eq.${college.id}&order=created_at.desc`),
        supabaseFetch(`questions?college_id=eq.${college.id}&order=created_at.desc`),
      ]);

      return {
        ...college,
        courses: coursesRes.data || [],
        cutoffs: cutoffsRes.data || [],
        scholarships: scholarshipsRes.data || [],
        reviews: reviewsRes.data || [],
        questions: questionsRes.data || [],
      };
    }

    const all = await loadStarterColleges();
    return all.find((c) => c.slug === slug || c.id === slug) || null;
  }

  async function submitReview(college, payload) {
    const cfg = getConfig();
    if (cfg.isSupabase) {
      const { data } = await supabaseFetch('reviews', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          college_id: college.id,
          author_name: payload.author_name,
          program: payload.program || 'Student',
          graduation_year: payload.graduation_year ? Number(payload.graduation_year) : null,
          overall_rating: Number(payload.overall_rating),
          academics_rating: Number(payload.academics_rating || payload.overall_rating),
          placements_rating: Number(payload.placements_rating || payload.overall_rating),
          infra_rating: Number(payload.infra_rating || payload.overall_rating),
          campus_rating: Number(payload.campus_rating || payload.overall_rating),
          title: payload.title,
          pros: payload.pros,
          cons: payload.cons,
        }),
      });
      return data && data[0];
    }

    const allReviews = readStorageJson(LOCAL_REVIEWS_KEY, {});
    const list = Array.isArray(allReviews[college.slug]) ? allReviews[college.slug] : [];
    const entry = {
      ...payload,
      overall_rating: Number(payload.overall_rating),
      academics_rating: Number(payload.academics_rating || payload.overall_rating),
      placements_rating: Number(payload.placements_rating || payload.overall_rating),
      infra_rating: Number(payload.infra_rating || payload.overall_rating),
      campus_rating: Number(payload.campus_rating || payload.overall_rating),
      verified: false,
      created_at: new Date().toISOString(),
    };
    allReviews[college.slug] = [entry, ...list];
    writeStorageJson(LOCAL_REVIEWS_KEY, allReviews);
    return entry;
  }

  async function submitQuestion(college, payload) {
    const cfg = getConfig();
    if (cfg.isSupabase) {
      const { data } = await supabaseFetch('questions', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          college_id: college.id,
          author_name: payload.author_name,
          question: payload.question,
        }),
      });
      return data && data[0];
    }

    const allQuestions = readStorageJson(LOCAL_QUESTIONS_KEY, {});
    const list = Array.isArray(allQuestions[college.slug]) ? allQuestions[college.slug] : [];
    const entry = {
      author_name: payload.author_name,
      question: payload.question,
      answer: null,
      answered_by: null,
      created_at: new Date().toISOString(),
    };
    allQuestions[college.slug] = [entry, ...list];
    writeStorageJson(LOCAL_QUESTIONS_KEY, allQuestions);
    return entry;
  }

  async function submitApplication(payload) {
    const cfg = getConfig();
    if (cfg.isSupabase) {
      const { data } = await supabaseFetch('applications', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      });
      return { record: data && data[0], mode: 'supabase' };
    }

    const existing = readStorageJson(LOCAL_APPLICATIONS_KEY, []);
    const record = {
      ...payload,
      id: `local-${Date.now()}`,
      status: 'submitted (starter mode)',
      created_at: new Date().toISOString(),
    };
    writeStorageJson(LOCAL_APPLICATIONS_KEY, [record, ...existing]);
    return { record, mode: 'starter' };
  }

  // RFC-4180 CSV parser supporting quoted fields & newlines
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
    }

    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));

    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] !== undefined ? cols[idx] : '';
      });
      return normalizeImportedCollege(obj);
    }).filter((c) => c.name && c.city && c.state);
  }

  function slugify(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }

  function splitList(value) {
    if (Array.isArray(value)) return value.map((s) => String(s).trim()).filter(Boolean);
    return String(value || '')
      .split(/[|;,]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function normalizeOwnership(val) {
    const lower = String(val || '').toLowerCase();
    if (lower.includes('deemed')) return 'Deemed';
    if (lower.includes('priv')) return 'Private';
    if (lower.includes('auto')) return 'Autonomous';
    return 'Government';
  }

  function normalizeImportedCollege(raw) {
    const name = raw.name || raw.institute_name || raw.college_name || '';
    const city = raw.city || raw.district || '';
    const state = raw.state || '';
    const slug = raw.slug || slugify(`${name}-${city}`);
    const streams = splitList(raw.streams || raw.stream || raw.discipline || 'Engineering');
    const exams = splitList(raw.exams_accepted || raw.exams || raw.exam || '');

    return {
      slug,
      name,
      short_name: raw.short_name || raw.alias || name.slice(0, 32),
      city,
      state,
      country: raw.country || 'India',
      ownership: normalizeOwnership(raw.ownership || raw.type || raw.management),
      established_year: raw.established_year ? Number(raw.established_year) : null,
      nirf_rank: raw.nirf_rank || raw.rank ? Number(raw.nirf_rank || raw.rank) : null,
      nirf_category: raw.nirf_category || streams[0] || 'Overall',
      rating_avg: raw.rating_avg ? Number(raw.rating_avg) : 4.2,
      review_count: raw.review_count ? Number(raw.review_count) : 0,
      streams: streams.length ? streams : ['General'],
      exams_accepted: exams,
      total_fees_min: raw.total_fees_min || raw.fees_min ? Number(raw.total_fees_min || raw.fees_min) : null,
      total_fees_max: raw.total_fees_max || raw.fees_max ? Number(raw.total_fees_max || raw.fees_max) : null,
      avg_package_lpa: raw.avg_package_lpa || raw.avg_package ? Number(raw.avg_package_lpa || raw.avg_package) : null,
      highest_package_lpa: raw.highest_package_lpa ? Number(raw.highest_package_lpa) : null,
      website: raw.website || '',
      brochure_url: raw.brochure_url || raw.website || '',
      approvals: splitList(raw.approvals || 'UGC'),
      highlights: splitList(raw.highlights || ''),
      overview: raw.overview || `${name} is located in ${city}, ${state}.`,
      aishe_code: raw.aishe_code || raw.aishe_id || null,
      hostel_available: raw.hostel_available !== 'false',
      scholarship_available: raw.scholarship_available !== 'false',
    };
  }

  async function bulkImportColleges(records, bearerToken) {
    const cfg = getConfig();
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('No valid college rows found to import.');
    }

    if (cfg.isSupabase) {
      const BATCH_SIZE = 200;
      let importedCount = 0;

      for (let i = 0; i < records.length; i += BATCH_SIZE) {
        const batch = records.slice(i, i + BATCH_SIZE).map((r) => ({
          slug: r.slug,
          name: r.name,
          short_name: r.short_name,
          city: r.city,
          state: r.state,
          country: r.country || 'India',
          ownership: r.ownership,
          established_year: r.established_year,
          nirf_rank: r.nirf_rank,
          nirf_category: r.nirf_category,
          rating_avg: r.rating_avg || 0,
          review_count: r.review_count || 0,
          streams: r.streams || [],
          exams_accepted: r.exams_accepted || [],
          total_fees_min: r.total_fees_min,
          total_fees_max: r.total_fees_max,
          avg_package_lpa: r.avg_package_lpa,
          highest_package_lpa: r.highest_package_lpa,
          website: r.website,
          brochure_url: r.brochure_url,
          approvals: r.approvals || [],
          highlights: r.highlights || [],
          overview: r.overview,
          aishe_code: r.aishe_code,
        }));

        await supabaseFetch('colleges?on_conflict=slug', {
          method: 'POST',
          bearerToken: bearerToken || cfg.anonKey,
          headers: {
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify(batch),
        });
        importedCount += batch.length;
      }

      return { count: importedCount, mode: 'supabase' };
    }

    // Local Starter Mode import (persisted in localStorage for instant testing)
    const existing = readStorageJson(LOCAL_IMPORTED_COLLEGES_KEY, []);
    const bySlug = new Map(existing.map((c) => [c.slug, c]));
    records.forEach((r) => bySlug.set(r.slug, r));
    writeStorageJson(LOCAL_IMPORTED_COLLEGES_KEY, Array.from(bySlug.values()));
    return { count: records.length, mode: 'starter' };
  }

  function getSampleCsv() {
    return [
      'aishe_code,name,short_name,city,state,ownership,established_year,nirf_rank,streams,exams_accepted,total_fees_min,total_fees_max,avg_package_lpa,website,overview',
      'U-0456,Indian Institute of Technology Kanpur,IIT Kanpur,Kanpur,Uttar Pradesh,Government,1959,4,Engineering|Science|Management,JEE Advanced|GATE|CAT,850000,1000000,22.8,https://www.iitk.ac.in,Premier engineering and research institute in Uttar Pradesh.',
      'U-0234,Manipal Institute of Technology,MIT Manipal,Manipal,Karnataka,Deemed,1957,56,Engineering|Data Science,MET|JEE Main,1600000,1950000,12.6,https://manipal.edu/mit.html,Leading private engineering institute in Manipal university town.'
    ].join('\n');
  }

  window.AdmissionDataService = {
    getConfig,
    saveRuntimeSupabaseConfig,
    fetchColleges,
    fetchFacets,
    fetchCollegeDetails,
    submitReview,
    submitQuestion,
    submitApplication,
    parseCsv,
    normalizeImportedCollege,
    bulkImportColleges,
    getSampleCsv,
  };
})();
