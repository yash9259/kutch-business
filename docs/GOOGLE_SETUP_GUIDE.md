# Google Search Console, Analytics and webmaster tools setup

None of this is done yet. These are the steps for you (or whoever owns the Google accounts).

## Google Search Console
1. search.google.com/search-console, Add property, **Domain** (`kutchbusiness.com`) and verify with the DNS TXT record.
2. Sitemaps, submit `https://www.kutchbusiness.com/sitemap.xml`.
3. URL Inspection: inspect `/`, `/jobs-in/bhuj`, `/jobs-in/kutch`, one job, one blog post. Use "Test live URL" and check the rendered HTML and "JobPosting" enhancement.
4. Check weekly: Performance (clicks, impressions, CTR, position, queries, pages), Pages (indexing), Enhancements (Job postings, FAQ, Breadcrumbs).
5. Location-wise traffic: filter Performance by page contains `/jobs-in/bhuj` (and so on).

## Google Analytics 4
1. analytics.google.com, create a property and a Web data stream, copy the `G-XXXXXXXXXX` id.
2. Set `VITE_GA_MEASUREMENT_ID` in Vercel and redeploy. Page views are sent on each route change.
3. Events the site already sends: `job_apply`, `job_post`, `whatsapp_click`. In GA4 Admin, Events, mark `job_apply` and `job_post` as key events.
4. Link GA4 with Search Console (Admin, Product links).
5. Employer enquiries: if you want them counted, add `trackEvent("employer_enquiry")` where the enquiry action happens.

## Google Tag Manager (alternative to direct GA4)
Set `VITE_GTM_ID=GTM-XXXXXXX` instead of the GA4 id (use one, not both), and configure the GA4 tag inside GTM with triggers on the `page_view`, `job_apply`, `job_post` and `whatsapp_click` data layer events.

## Bing Webmaster Tools
Sign in at bing.com/webmasters, import from Google Search Console, then submit the sitemap. Bing data also feeds several AI search products.

## Microsoft Clarity (optional)
Create a project, set `VITE_CLARITY_ID`. It records sessions, so mention it in your privacy policy.

## Privacy
Add a short privacy notice that names the tools you enable. This site never displays analytics numbers itself; read them in the tools above.

## Validating structured data
Test one job URL, one city URL and one blog URL in search.google.com/test/rich-results and validator.schema.org after each deploy.
