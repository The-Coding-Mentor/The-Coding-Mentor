# Admission Scholar — College Directory & Admissions Platform

A GitHub Pages + Supabase PostgreSQL platform for discovering Indian colleges, courses, fee structures, entrance cutoffs, scholarships, student reviews, Q&A, side-by-side comparison, and a single-window Common Application Form (CAF).

## Architecture (Zero Build Step, Scales to 10,000+ Colleges)

- **`index.html` / `styles.css` / `script.js`** — Responsive directory UI with dark & light mode, search, multi-facet filters, pagination, college detail modal (Overview, Courses & Fees, Cutoffs, Scholarships, Reviews, Q&A), side-by-side comparison, Exam & Budget Predictor, and Common Application Form.
- **`config.js`** — Runtime configuration for Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`). Runs in **Starter DB Mode** (`data/colleges-starter.json` + `localStorage`) when left blank.
- **`services/dataService.js`** — Unified data layer switching transparently between Supabase REST API (PostgreSQL with full-text search & server-side pagination) and the local starter dataset, plus RFC-4180 CSV/JSON bulk importer.
- **`supabase/schema.sql`** — PostgreSQL schema (`colleges`, `courses`, `cutoffs`, `scholarships`, `reviews`, `questions`, `applications`), GIN full-text search index, rating trigger, and Row Level Security (RLS) policies.
- **`data/colleges-starter.json`** — Curated starter dataset of 20 premier Indian institutions across Engineering, Management, Medical, Law, and Arts & Science.

## Connecting Supabase for 10,000+ Colleges (Option B)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. Copy your **Project URL** and **anon public key** from **Settings → API**.
4. Either paste them into `config.js` and push to GitHub, or click **Starter DB** in the site header to connect from the browser.
5. Use the **Bulk CSV / JSON Import** tab in the importer modal to upload NIRF / AISHE datasets in batches of 200.
