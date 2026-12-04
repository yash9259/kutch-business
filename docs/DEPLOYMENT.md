# Deployment instructions

## 1. Database (once)
1. Supabase dashboard, SQL editor, run `supabase/seo_module.sql`. It only adds `blog_posts`, `seo_page_settings`, `seo_internal_links`, `seo_backlinks` and one `site_settings` row. Safe to re-run.
2. Open `/admin/seo` while logged in as admin. If a tab says the tables are missing, the SQL did not run.

## 2. Environment variables (Vercel, Project Settings, Environment Variables)
Already required: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (also used at build time to prerender jobs and blog posts).
Optional: `VITE_GTM_ID`, or `VITE_GA_MEASUREMENT_ID` (not both), and `VITE_CLARITY_ID`.

## 3. Deploy
Push to the branch Vercel builds. The build command is `npm run build`, which regenerates the keyword map, builds the app, then prerenders pages and `sitemap.xml`.
If Supabase is unreachable during the build the deploy still succeeds, but job pages and database blog posts are skipped. Check the build log for lines starting `[seo]`.

## 4. Scheduled rebuild (recommended)
Vercel, Settings, Git, Deploy Hooks, create a hook. In GitHub, repository secret `VERCEL_DEPLOY_HOOK_URL` = that URL. The workflow `.github/workflows/seo-rebuild.yml` then redeploys every 6 hours so new/expired jobs and scheduled posts reach the sitemap.

## 5. After the first deploy: quick checks
```
curl -I https://www.kutchbusiness.com/does-not-exist     # expect 404
curl -I https://www.kutchbusiness.com/admin               # expect X-Robots-Tag: noindex
curl -s https://www.kutchbusiness.com/jobs-in/bhuj | grep -c "<h1"   # expect 1
curl -s https://www.kutchbusiness.com/sitemap.xml | head
```
Then follow `GOOGLE_SETUP_GUIDE.md`.

## 6. Local commands
`npm run build` · `npm run seo:verify` (needs a build first) · `npm run seo:docs` · `npx vitest run`
Offline test of job pages: `SEO_JOBS_FIXTURE=scripts/fixtures/jobs.sample.json SEO_BLOG_FIXTURE=scripts/fixtures/blog.sample.json node scripts/generate-seo.mjs`

## 7. Rollback
Redeploy the previous Vercel deployment. The SQL is additive; dropping the four new tables is the only database rollback needed.
