# SEO work on Kutch Business: audit findings and what changed

Nothing here claims rankings, indexing or backlinks. Those can only be confirmed in Google Search Console over weeks. Everything below is what the code now does and what was tested.

## 1. What already existed (kept and extended, not duplicated)

- `<Seo>` component (title, description, canonical, robots, Open Graph, Twitter, JSON-LD).
- Post-build prerender script (`scripts/generate-seo.mjs`) writing static HTML for home, jobs, post-job, find-candidates, 8 city pages and every job, plus `sitemap.xml`.
- Organization / EmploymentAgency / WebSite schema, JobPosting schema, FAQPage, BreadcrumbList, ItemList.
- `robots.txt`, `llms.txt`, `noindex` on admin and dashboard layouts.

## 2. Issues found in the audit, and the fix

| # | Issue | Fix |
|---|---|---|
| 1 | Prerender FAQ text differed from the on-page FAQ text (prerender said jobs publish "after a quick review", the page says "immediately"). FAQ schema must match visible text. | FAQs moved to one shared file, `src/content/faqs.json`, used by both. |
| 2 | City pages were the same template with one sentence swapped, and `/jobs-in/kutch` did not exist. | 9 city pages with separately written content in `src/content/cities.json` (industries, roles, tips, FAQs, employer note, nearby links). Tested: no two city pages share more than 30% of sentences. |
| 3 | Vercel rewrote every URL to `index.html`, so unknown URLs returned HTTP 200 (soft 404) and carried the home page canonical. | No catch-all rewrite any more. Only real dynamic routes go to a neutral `_spa.html` (no canonical, no robots tag). Everything else gets `404.html` with a real 404 status and `noindex`. |
| 4 | Expired jobs stayed in the sitemap with a JobPosting whose `validThrough` was in the past. | Jobs older than 45 days are `noindex`, have no JobPosting markup, are not in the sitemap, and show a notice with links to current openings. |
| 5 | Sitemap `lastmod` was the build date for everything (inaccurate, so ignored by Google), plus unused `priority`/`changefreq`. | `lastmod` only where a real date exists (newest job or post). |
| 6 | One 1.27 MB JavaScript file (363 KB gzip) loaded on every page, including admin and candidate dashboards. | Routes are lazy-loaded and vendor code is split. Entry file is now about 396 KB (about 120 KB gzip); admin code only loads for admins. |
| 7 | Google Fonts stylesheet was render-blocking. | Loaded with `media="print"` swap plus a `<noscript>` fallback. |
| 8 | No visible breadcrumbs, no breadcrumb on job pages for the city. | Visible `Breadcrumbs` on city, blog and job pages, matching BreadcrumbList schema. |
| 9 | Default share image was the square logo. | `public/og-default.png` (1200x630). |
| 10 | Private routes relied only on `robots.txt` and a client-side meta tag. | Also an `X-Robots-Tag: noindex` header from Vercel for `/admin`, `/dashboard`, `/login`, `/register`, `/reset-password`, `/r/`. `/register` added to robots.txt. |
| 11 | No pagination for any list that needs it. | Blog pagination with crawlable `/blog/page/N` links and unique titles/descriptions. The jobs list (5 per page) paginates in the browser only; all jobs are still linked from prerendered HTML and the sitemap. |

## 3. What was added

- **About Us page** at `/about` (AboutPage schema, written only from facts in the project: no invented founding year or team).
- **Blog:** `/blog`, `/blog/page/N`, `/blog/<slug>`. 15 original articles (about 3,200 words total) written from general local knowledge, without invented companies, salaries or statistics. Table of contents, author, dates, FAQ, related posts, share links, Article schema.
- **Admin SEO module** at `/admin/seo` (behind the existing admin login; every table protected by `is_admin()` RLS): page SEO overrides, audit status and content checklist, blog editor with scheduling and SEO checklist, internal-link rules, keyword map, backlink tracker, sitemap settings, integration status.
- **Keyword map** with a cannibalization guard (`npm run seo:docs`): 30 URLs, 172 keywords, search volume marked unverified.
- **Analytics hooks** for GTM / GA4 / Clarity, inactive until you add IDs.
- **Scheduled rebuild** workflow so new jobs, expired jobs and scheduled posts reach the sitemap.
- **Verification script** (`npm run seo:verify`), unit tests, deployment and Google setup guides.

## 4. Things that need a human decision (not guessed)

1. **Entity identity.** The site-wide schema lists Facebook, Instagram and LinkedIn pages named "Hare Krishna Job Placement" as `sameAs` for Kutch Business. If that is a different business, remove those links from `src/lib/siteConfig.ts` and `index.html`; if they are the same business, say so on the About/Contact content. I did not change this because I cannot verify it.
2. **No street address exists in the project.** Local SEO (Google Business Profile) needs a real, eligible address or service-area setup. Nothing was invented. See `LOCAL_SEO_AND_BACKLINKS.md`.
3. **"Placement agency" / "recruitment agency" keywords** are deliberately not mapped to any page. Only target them if Kutch Business really operates that service.
4. **Job validity of 45 days** is an assumption carried from the previous code. Change `JOB_VALID_DAYS` (siteConfig.ts and generate-seo.mjs) if you want a different window.
5. **Old jobs still appear on `/jobs` and the home page** (they are still "approved" in the database). I did not change listing behaviour; city pages, sitemap and schema only use open jobs. Consider auto-closing jobs after 45 days.
