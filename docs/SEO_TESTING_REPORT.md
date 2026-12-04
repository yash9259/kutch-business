# SEO testing report

Run date: 3 December 2026. Environment: Linux sandbox, Node 22, Chromium (Playwright). **The sandbox could not reach Supabase**, so live job and blog data was not available. Job, expired-job, database-blog-post and SEO-override behaviour was tested with fixture data and mocked Supabase responses (`scripts/fixtures/`). Fixture jobs are labelled "(test data)" and are not shipped in `dist`.

## Results

| Check | How | Result |
|---|---|---|
| TypeScript | `tsc -p tsconfig.app.json --noEmit` | Pass, no errors |
| Unit tests | `npx vitest run` (11 tests: city content, blog content, markup parser, internal-link rules, job expiry) | 11/11 pass |
| Production build | `npm run build` | Pass. Entry JS about 396 KB (was 1,267 KB). 46 JS chunks |
| Static crawl checks, no data | `npm run seo:verify` | 239/239 pass (30 pages) |
| Static crawl checks, fixture data | same, with 3 fixture jobs + 1 database blog post | 274/274 pass (34 pages, 33 in sitemap) |
| Browser smoke test, 15 routes at 390 px, 3 routes at 1280 px | Chromium against `dist` served with Vercel-style rewrites | No page errors. Titles, single H1, canonical and robots correct after JavaScript runs |
| City pages with data | Mocked Supabase | Gandhidham shows only its open job; Mundra (only job expired) shows the empty state with alternatives; Kutch shows all open jobs |
| Dynamic job metadata | Mocked Supabase | Active job: JobPosting + Breadcrumb, indexable. 80-day-old job: `noindex`, no JobPosting, expiry notice |
| Admin-written blog post | Mocked Supabase | Renders with Article schema, indexable |
| SEO override | Mocked `seo_page_settings` | `/post-job` title replaced as configured |
| Unknown URLs | HTTP check | `/nope` returns 404 (`404.html`, noindex); unknown city, out-of-range blog page and unknown job render a noindex 404 view |
| Mobile overflow | Chromium 390 px | Found sideways scroll on job pages caused by decorative blobs in existing design; fixed with `overflow-x: clip` on `body` |

What `seo:verify` covers: one title and one H1 per page, unique titles and meta descriptions, canonical equals the expected URL, Open Graph/Twitter tags, JSON-LD parses, city-page uniqueness and word count, sitemap well-formed with no duplicates / private paths / noindex pages and every URL backed by a file, robots.txt rules, JobPosting required fields and future `validThrough`, expired-job handling, broken internal links, no candidate data in prerendered HTML, 404 and SPA shell, Vercel config.

## Not tested (be clear about these)

- **Live Supabase.** `supabase/seo_module.sql` has not been run against your database, and the admin SEO screens were type-checked and built but not exercised against real data or a real admin login.
- **Google Rich Results Test and Schema Markup Validator.** Not run (no external network). JSON-LD is syntactically valid and the JobPosting required fields are checked, but please validate a live job URL and a city URL after deploying.
- **Core Web Vitals / Lighthouse.** Not measured. Bundle splitting and non-blocking fonts are expected to help LCP, but real numbers need PageSpeed Insights or Search Console field data.
- **Vercel behaviour** (404.html status, rewrites, X-Robots-Tag header) was emulated locally, not tested on Vercel. Check after the first deploy using the commands in `DEPLOYMENT.md`.
- **Rankings, indexing, backlinks, GBP:** nothing external has been submitted or verified.

## Known limitations

- Jobs and blog posts created after a deploy are served through the SPA shell until the next rebuild (every 6 hours with the workflow). Google renders JavaScript, so they can still be indexed; non-JavaScript bots see them after the rebuild.
- If the database is unreachable in a visitor's browser, a database-only blog post or job page shows the not-found view (existing behaviour for jobs).
