/**
 * Post-build SEO step:  vite build && node scripts/generate-seo.mjs
 *
 * Writes static, crawlable HTML (title, meta, canonical, Open Graph, JSON-LD and readable content) for every
 * public page, plus sitemap.xml, 404.html and _spa.html. React still mounts on top, so visitors see no difference,
 * but crawlers that do not run JavaScript (most AI / answer-engine bots) get real content.
 *
 * Pages: /, /jobs, /post-job, /find-candidates, /jobs-in/<city>, /blog, /blog/page/<n>, /blog/<slug>, /jobs/<id>.
 * Data: src/content/*.json (cities, FAQs, blog) + Supabase REST (approved jobs, published blog posts, page SEO
 * overrides, sitemap settings). Private data (candidates, resumes, applications) is never read.
 *
 * It never fails the build: if Supabase is unreachable it still emits every static page + sitemap.
 * Test without network:  SEO_JOBS_FIXTURE=path/to/jobs.json node scripts/generate-seo.mjs
 * Keep SITE and JOB_VALID_DAYS in sync with src/lib/siteConfig.ts; parseBody/inline in sync with src/lib/blog.ts.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, process.env.SEO_DIST_DIR || "dist");
const readJson = async (p) => JSON.parse(await readFile(path.join(ROOT, p), "utf8"));

const SITE = {
  name: "Kutch Business",
  url: "https://www.kutchbusiness.com",
  ogImage: "https://www.kutchbusiness.com/og-default.png",
  description:
    "Kutch Business is a local job portal for Kutch, Gujarat. Browse verified jobs in Bhuj, Gandhidham, Anjar, Mundra and across Kutch, or post a job and hire faster.",
  region: "Gujarat",
  country: "IN",
};
const DEFAULT_JOB_VALID_DAYS = 45;
const BLOG_PAGE_SIZE = 12;

const CITIES = await readJson("src/content/cities.json");
const STATIC_POSTS = await readJson("src/content/blogPosts.json");
const FAQS = await readJson("src/content/faqs.json");
const ABOUT = await readJson("src/content/about.json");
const KNOWN_GUJARAT = ["bhuj", "gandhidham", "adipur", "anjar", "mundra", "mandvi", "bhachau", "rapar", "kutch", "kachchh", "ahmedabad", "gandhinagar", "rajkot", "surat", "vadodara"];

// ---------------------------------------------------------------- helpers
const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (v, n) => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};
const abs = (p) => `${SITE.url}${p === "/" ? "/" : p}`;

const loadEnv = async () => {
  const env = { ...process.env };
  const file = path.join(ROOT, ".env");
  if (existsSync(file)) {
    for (const line of (await readFile(file, "utf8")).split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return env;
};

const rest = async (env, pathAndQuery) => {
  const url = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase env vars missing");
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const safe = async (label, fn, fallback) => {
  try {
    const out = await fn();
    console.log(`[seo] ${label}: ${Array.isArray(out) ? out.length : "ok"}`);
    return out;
  } catch (err) {
    console.warn(`[seo] ${label} unavailable (${err.message}) - using fallback.`);
    return fallback;
  }
};

const JOB_SELECT = "id,position,company_name,location,salary_min,salary_max,salary_range_text,experience,qualification,vacancy,gender,job_time,responsibilities,description,industry,skills,created_at,updated_at";

const salaryText = (j) => {
  if (j.salary_range_text) return /month/i.test(j.salary_range_text) ? j.salary_range_text : `${j.salary_range_text} / month`;
  const f = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  if (j.salary_min && j.salary_max) return `${f(j.salary_min)} - ${f(j.salary_max)} / month`;
  if (j.salary_min) return `From ${f(j.salary_min)} / month`;
  if (j.salary_max) return `Up to ${f(j.salary_max)} / month`;
  return "Not specified";
};

const employmentTypes = (t = "") => {
  const s = t.toLowerCase();
  const out = [];
  if (s.includes("part")) out.push("PART_TIME");
  if (s.includes("contract")) out.push("CONTRACTOR");
  if (s.includes("intern")) out.push("INTERN");
  if (s.includes("temp")) out.push("TEMPORARY");
  return out.length ? out : ["FULL_TIME"];
};

// ---------------------------------------------------------------- blog markup (mirror of src/lib/blog.ts)
const slugify = (v) => v.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const plainText = (b) => b.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[#*]/g, "").replace(/\s+/g, " ").trim();

const parseBody = (body) => {
  const blocks = [];
  const used = new Set();
  const uid = (t) => {
    let id = slugify(t) || "section";
    let n = 2;
    while (used.has(id)) id = `${slugify(t)}-${n++}`;
    used.add(id);
    return id;
  };
  let list = null;
  const flush = () => { if (list) blocks.push(list); list = null; };
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    let m;
    if (!line) flush();
    else if ((m = line.match(/^###\s+(.*)$/))) { flush(); blocks.push({ type: "h3", text: m[1], id: uid(m[1]) }); }
    else if ((m = line.match(/^##\s+(.*)$/))) { flush(); blocks.push({ type: "h2", text: m[1], id: uid(m[1]) }); }
    else if ((m = line.match(/^[-*]\s+(.*)$/))) { if (!list || list.type !== "ul") { flush(); list = { type: "ul", items: [] }; } list.items.push(m[1]); }
    else if ((m = line.match(/^\d+\.\s+(.*)$/))) { if (!list || list.type !== "ol") { flush(); list = { type: "ol", items: [] }; } list.items.push(m[1]); }
    else { flush(); blocks.push({ type: "p", text: line }); }
  }
  flush();
  return blocks;
};

const inline = (text) =>
  esc(text)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => `<a href="${href}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

const blocksHtml = (blocks) =>
  blocks.map((b) => {
    if (b.type === "h2") return `<h2 id="${b.id}">${esc(b.text)}</h2>`;
    if (b.type === "h3") return `<h3 id="${b.id}">${esc(b.text)}</h3>`;
    if (b.type === "ul" || b.type === "ol") return `<${b.type}>${b.items.map((i) => `<li>${inline(i)}</li>`).join("")}</${b.type}>`;
    return `<p>${inline(b.text)}</p>`;
  }).join("");

const readingMinutes = (body) => Math.max(1, Math.round(plainText(body).split(" ").length / 200));
const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });

// ---------------------------------------------------------------- JSON-LD
const breadcrumbLd = (items) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(p) })),
});
const faqLd = (faqs) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});
const itemListLd = (name, jobs) => ({
  "@context": "https://schema.org", "@type": "ItemList", name,
  itemListElement: jobs.slice(0, 50).map((j, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/jobs/${j.id}`), name: j.position })),
});
const webPageLd = (p, name, description, type = "WebPage", about) => ({
  "@context": "https://schema.org", "@type": type, "@id": `${abs(p)}#webpage`, url: abs(p), name, description, inLanguage: "en-IN",
  isPartOf: { "@id": `${SITE.url}/#website` }, publisher: { "@id": `${SITE.url}/#organization` },
  ...(about ? { about: { "@type": "Place", name: about } } : {}),
});
const articleLd = (post) => ({
  "@context": "https://schema.org", "@type": "Article", "@id": `${abs(`/blog/${post.slug}`)}#article`,
  headline: post.title.slice(0, 110), description: post.metaDescription, mainEntityOfPage: abs(`/blog/${post.slug}`),
  image: [post.featuredImage || SITE.ogImage], datePublished: post.publishedAt, dateModified: post.updatedAt, inLanguage: "en-IN",
  articleSection: post.category, keywords: [post.focusKeyword, ...post.tags].filter(Boolean).join(", "),
  wordCount: plainText(post.body).split(" ").length,
  author: /editorial team|kutch business/i.test(post.author) ? { "@type": "Organization", name: SITE.name, url: SITE.url } : { "@type": "Person", name: post.author },
  publisher: { "@id": `${SITE.url}/#organization` },
});
const blogLd = (posts) => ({
  "@context": "https://schema.org", "@type": "Blog", "@id": `${SITE.url}/blog#blog`, url: abs("/blog"),
  name: "Kutch Business Blog: job search and hiring guides", inLanguage: "en-IN", publisher: { "@id": `${SITE.url}/#organization` },
  blogPost: posts.slice(0, 20).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: abs(`/blog/${p.slug}`) })),
});

const jobPostingLd = (j, validDays) => {
  const posted = j.created_at;
  const validThrough = new Date(new Date(posted).getTime() + validDays * 864e5).toISOString();
  const amounts = (salaryText(j).match(/\d[\d,]*(?:\.\d+)?/g) || []).map((n) => parseFloat(n.replace(/,/g, ""))).filter((n) => n > 0);
  const desc = [
    j.description || j.responsibilities,
    j.responsibilities && j.responsibilities !== j.description ? `Responsibilities: ${j.responsibilities}` : "",
    `Vacancies: ${j.vacancy || 1}.`,
    j.experience ? `Experience: ${j.experience}.` : "",
    j.qualification ? `Qualification: ${j.qualification}.` : "",
    j.job_time ? `Timings: ${j.job_time}.` : "",
  ].filter(Boolean).join(" ");
  const inGujarat = KNOWN_GUJARAT.some((c) => (j.location || "").toLowerCase().includes(c));
  const ld = {
    "@context": "https://schema.org", "@type": "JobPosting", title: j.position, description: `<p>${esc(desc)}</p>`,
    datePosted: posted, validThrough, employmentType: employmentTypes(j.job_time), directApply: false, totalJobOpenings: j.vacancy || 1,
    identifier: { "@type": "PropertyValue", name: j.company_name, value: j.id }, url: abs(`/jobs/${j.id}`),
    hiringOrganization: { "@type": "Organization", name: j.company_name },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: j.location, ...(inGujarat ? { addressRegion: SITE.region } : {}), addressCountry: SITE.country } },
  };
  if (j.experience) ld.experienceRequirements = j.experience;
  if (j.qualification) ld.educationRequirements = j.qualification;
  if (j.skills?.length) ld.skills = j.skills.join(", ");
  if (j.industry && j.industry !== "General") ld.industry = j.industry;
  if (amounts.length) {
    ld.baseSalary = { "@type": "MonetaryAmount", currency: "INR", value: { "@type": "QuantitativeValue", ...(amounts.length > 1 ? { minValue: Math.min(...amounts), maxValue: Math.max(...amounts) } : { value: amounts[0] }), unitText: "MONTH" } };
  }
  return ld;
};

// ---------------------------------------------------------------- HTML fragments
const navHtml = `<nav aria-label="Main"><a href="/">Home</a> · <a href="/jobs">Browse jobs</a> · <a href="/find-candidates">Find candidates</a> · <a href="/post-job">Post a job</a> · <a href="/blog">Blog</a> · <a href="/about">About</a> · ${CITIES.map((c) => `<a href="/jobs-in/${c.slug}">Jobs in ${esc(c.name)}</a>`).join(" · ")}</nav>`;
const crumbsHtml = (items) => `<nav aria-label="Breadcrumb"><ol>${items.map(([n, p], i) => `<li>${i === items.length - 1 ? esc(n) : `<a href="${p}">${esc(n)}</a>`}</li>`).join("")}</ol></nav>`;
const faqHtml = (faqs, title = "Frequently asked questions") => `<section><h2>${esc(title)}</h2>${faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join("")}</section>`;
const jobListHtml = (jobs) =>
  jobs.length
    ? `<ul>${jobs.slice(0, 100).map((j) => `<li><a href="/jobs/${esc(j.id)}">${esc(j.position)}</a> - ${esc(j.company_name)}, ${esc(j.location)} (${esc(salaryText(j))})</li>`).join("")}</ul>`
    : "<p>No open jobs are listed right now. New openings appear here as soon as employers post them.</p>";

// ---------------------------------------------------------------- page rendering
const renderPage = (template, { path: p, title, description, jsonLd = [], body, noindex = false, ogType = "website", image = SITE.ogImage, canonical, ovr }) => {
  const effTitle = ovr?.seo_title || title;
  const effDesc = ovr?.meta_description || description;
  const effNoindex = noindex || !!ovr?.noindex;
  const fullTitle = effTitle.includes(SITE.name) ? effTitle : `${effTitle} | ${SITE.name}`;
  const canon = ovr?.canonical_url || canonical || abs(p);
  let html = template;
  const set = (re, tag) => { html = re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`); };
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(fullTitle)}</title>`);
  set(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(effDesc)}" />`);
  set(/<meta name="robots"[^>]*>/, `<meta name="robots" content="${effNoindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"}" />`);
  set(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(canon)}" />`);
  set(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(canon)}" />`);
  set(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${ogType}" />`);
  set(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(fullTitle)}" />`);
  set(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(effDesc)}" />`);
  set(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${esc(image)}" />`);
  set(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(fullTitle)}" />`);
  set(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(effDesc)}" />`);
  set(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${esc(image)}" />`);
  const ld = jsonLd.map((o) => `    <script type="application/ld+json" data-seo-jsonld="true">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n");
  if (ld) html = html.replace("</head>", `${ld}\n  </head>`);
  html = html.replace(/<div id="root"[^>]*>[\s\S]*?<\/div>(?=\s*<noscript>)/, `<div id="root" class="prerender">${body}</div>`);
  return { html, noindex: effNoindex, canonical: canon };
};

const writePage = async (p, html) => {
  const file = p === "/" ? path.join(DIST, "index.html") : path.join(DIST, p, "index.html");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
};

// ---------------------------------------------------------------- main
const main = async () => {
  const templatePath = path.join(DIST, "index.html");
  if (!existsSync(templatePath)) {
    console.warn(`[seo] ${templatePath} not found - run "vite build" first. Skipping.`);
    return;
  }
  const template = (await readFile(templatePath, "utf8")).replace(/\s*<script type="application\/ld\+json" data-seo-jsonld[\s\S]*?<\/script>/g, "");
  const env = await loadEnv();

  // ---- data
  const jobs = process.env.SEO_JOBS_FIXTURE
    ? JSON.parse(await readFile(process.env.SEO_JOBS_FIXTURE, "utf8"))
    : await safe("approved jobs", () => rest(env, `job_posts?select=${JOB_SELECT}&status=eq.approved&order=created_at.desc&limit=1000`), []);
  const dbPostsRaw = process.env.SEO_BLOG_FIXTURE
    ? JSON.parse(await readFile(process.env.SEO_BLOG_FIXTURE, "utf8"))
    : await safe("published blog posts", () => rest(env, `blog_posts?select=*&status=eq.published&publish_at=lte.${encodeURIComponent(new Date().toISOString())}`), []);
  const overridesRaw = await safe("page SEO overrides", () => rest(env, "seo_page_settings?select=*"), []);
  const settingsRows = await safe("seo settings", () => rest(env, "site_settings?select=setting_value&setting_key=eq.seo"), []);
  const settings = { jobValidDays: DEFAULT_JOB_VALID_DAYS, excludePaths: [], includeBlog: true, ...(settingsRows[0]?.setting_value || {}) };
  const ovrMap = new Map(overridesRaw.map((r) => [r.path, r]));
  const ovr = (p) => ovrMap.get(p);

  const now = Date.now();
  const isExpired = (j) => new Date(j.created_at).getTime() + settings.jobValidDays * 864e5 < now;
  const activeJobs = jobs.filter((j) => !isExpired(j));
  const expiredJobs = jobs.filter(isExpired);

  const dbPosts = dbPostsRaw.map((r) => ({
    slug: r.slug, title: r.title, seoTitle: r.seo_title || undefined, metaDescription: r.meta_description || plainText(r.body).slice(0, 155),
    category: r.category || "Career Advice", tags: r.tags || [], author: r.author || "Kutch Business Editorial Team",
    focusKeyword: r.focus_keyword || "", body: r.body, faqs: r.faqs || [], featuredImage: r.featured_image || undefined,
    canonicalUrl: r.canonical_url || undefined, includeInSitemap: r.include_in_sitemap !== false,
    publishedAt: r.publish_at || r.created_at, updatedAt: r.updated_at,
  }));
  const bySlug = new Map();
  [...STATIC_POSTS, ...dbPosts].forEach((p) => bySlug.set(p.slug, p));
  const posts = [...bySlug.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  const urls = [];
  const emitted = [];
  const add = async (p, page, { lastmod, sitemap = true } = {}) => {
    const out = renderPage(template, { ...page, path: p, ovr: ovr(p) });
    await writePage(p, out.html);
    emitted.push({ path: p, noindex: out.noindex, canonical: out.canonical });
    const o = ovr(p);
    const excluded = settings.excludePaths.includes(p) || o?.include_in_sitemap === false;
    if (sitemap && !out.noindex && !excluded && out.canonical === abs(p)) urls.push({ loc: abs(p), lastmod });
  };
  const newest = (list) => list.map((j) => j.updated_at || j.created_at).filter(Boolean).sort().pop()?.slice(0, 10);

  // ---- home
  await add("/", {
    title: "Jobs in Kutch, Gujarat - Find Jobs in Bhuj, Gandhidham, Anjar & Mundra",
    description: SITE.description,
    jsonLd: [faqLd(FAQS.home)],
    body: `<header><h1>Kutch Business - Jobs in Kutch, Gujarat</h1><p>${esc(SITE.description)}</p>${navHtml}</header><main><h2>Latest jobs in Kutch</h2>${jobListHtml(activeJobs.slice(0, 20))}<h2>Jobs in Kutch by city</h2><p>${CITIES.map((c) => `<a href="/jobs-in/${c.slug}">Jobs in ${esc(c.name)}</a>`).join(" · ")}</p><h2>Job search guides for Kutch</h2><ul>${posts.slice(0, 4).map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></li>`).join("")}</ul></main>${faqHtml(FAQS.home)}`,
  }, { lastmod: newest(activeJobs) });

  // ---- jobs index
  await add("/jobs", {
    title: "Browse Jobs in Kutch, Gujarat - Latest Openings",
    description: "Browse the latest verified job openings in Kutch, Gujarat. Filter by city and experience and find jobs in Bhuj, Gandhidham, Anjar, Mundra and more.",
    jsonLd: [breadcrumbLd([["Home", "/"], ["Jobs", "/jobs"]]), itemListLd("Latest jobs in Kutch", activeJobs), faqLd(FAQS.jobs)],
    body: `<header>${navHtml}</header><main>${crumbsHtml([["Home", "/"], ["Jobs", "/jobs"]])}<h1>Browse jobs in Kutch, Gujarat</h1>${jobListHtml(activeJobs)}</main>${faqHtml(FAQS.jobs)}`,
  }, { lastmod: newest(activeJobs) });

  // ---- employer pages
  await add("/post-job", {
    title: "Post a Job in Kutch - Hire Local Talent Fast",
    description: "Post your job vacancy on Kutch Business and reach job seekers in Bhuj, Gandhidham, Anjar, Mundra and across Kutch, Gujarat.",
    jsonLd: [breadcrumbLd([["Home", "/"], ["Post a Job", "/post-job"]]), faqLd(FAQS.postJob)],
    body: `<header>${navHtml}</header><main>${crumbsHtml([["Home", "/"], ["Post a Job", "/post-job"]])}<h1>Post a job in Kutch</h1><p>Fill in your company, position, vacancies, salary, timings, location and interview contact. Our team is notified instantly.</p></main>${faqHtml(FAQS.postJob)}`,
  });
  await add("/find-candidates", {
    title: "Find Candidates in Kutch - Hire Job Seekers Near You",
    description: "Search job seeker profiles in Bhuj, Gandhidham, Anjar, Mundra and across Kutch. Filter by job, city, skills and experience and contact candidates directly.",
    jsonLd: [breadcrumbLd([["Home", "/"], ["Find Candidates", "/find-candidates"]])],
    // Candidate profiles are private and are never prerendered or listed in the sitemap.
    body: `<header>${navHtml}</header><main>${crumbsHtml([["Home", "/"], ["Find Candidates", "/find-candidates"]])}<h1>Find candidates in Kutch</h1><p>Employers can search people in Kutch who are looking for work by job, city, skills and experience.</p></main>`,
  });

  // ---- about
  await add("/about", {
    title: ABOUT.title,
    description: ABOUT.metaDescription,
    jsonLd: [webPageLd("/about", ABOUT.title, ABOUT.metaDescription, "AboutPage"), breadcrumbLd([["Home", "/"], ["About Us", "/about"]]), faqLd(ABOUT.faqs)],
    body: `<header>${navHtml}</header><main>${crumbsHtml([["Home", "/"], ["About Us", "/about"]])}<h1>${esc(ABOUT.h1)}</h1>${ABOUT.intro.map((t) => `<p>${esc(t)}</p>`).join("")}${ABOUT.sections.map((x) => `<h2>${esc(x.h)}</h2>${(x.p || []).map((t) => `<p>${esc(t)}</p>`).join("")}${x.list ? `<ul>${x.list.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}`).join("")}<p>${CITIES.map((c) => `<a href="/jobs-in/${c.slug}">Jobs in ${esc(c.name)}</a>`).join(" · ")}</p></main>${faqHtml(ABOUT.faqs, "About Kutch Business: FAQs")}`,
  });

  // ---- city pages
  for (const c of CITIES) {
    const p = `/jobs-in/${c.slug}`;
    const cityJobs = c.isDistrict ? activeJobs : activeJobs.filter((j) => (j.location || "").toLowerCase().includes(c.name.toLowerCase()));
    const nearby = c.nearby.map((s) => CITIES.find((x) => x.slug === s)).filter(Boolean);
    const guides = posts.filter((x) => x.body.includes(`/jobs-in/${c.slug}`)).slice(0, 3);
    const crumbs = [["Home", "/"], ["Jobs", "/jobs"], [c.h1, p]];
    const emptyState = `<p>No open jobs in ${esc(c.name)} right now. We only show vacancies employers have posted.</p><ul><li><a href="/jobs">Browse all current jobs in Kutch</a></li>${nearby.slice(0, 3).map((n) => `<li><a href="/jobs-in/${n.slug}">See jobs in ${esc(n.name)}</a></li>`).join("")}<li><a href="/post-job">Post a job if you are an employer</a></li></ul>`;
    await add(p, {
      title: c.title,
      description: c.metaDescription,
      jsonLd: [webPageLd(p, c.title, c.metaDescription, "CollectionPage", c.isDistrict ? "Kutch" : `${c.name}, Kutch`), breadcrumbLd(crumbs), itemListLd(c.h1, cityJobs), faqLd(c.faqs)],
      body: `<header>${navHtml}</header><main>${crumbsHtml(crumbs)}<h1>${esc(c.h1)}</h1>${c.intro.map((t) => `<p>${esc(t)}</p>`).join("")}<p><a href="/jobs">Browse all jobs in Kutch</a> · <a href="/post-job">Hiring in ${esc(c.name)}? Post a job</a></p><h2>Current job openings in ${esc(c.name)}</h2>${cityJobs.length ? jobListHtml(cityJobs) : emptyState}<h2>Industries hiring in ${esc(c.name)}</h2>${c.industries.map((i) => `<h3>${esc(i.name)}</h3><p>${esc(i.note)}</p>`).join("")}<h2>Popular job roles in ${esc(c.name)}</h2><ul>${c.roles.map((r) => `<li><a href="/jobs?keyword=${encodeURIComponent(r.keyword)}">${esc(r.label)} jobs</a></li>`).join("")}</ul><h2>Tips for job seekers in ${esc(c.name)}</h2><ul>${c.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><h2>Hiring in ${esc(c.name)}?</h2><p>${esc(c.employerNote)}</p><p><a href="/post-job">Post a job on Kutch Business</a></p>${guides.length ? `<h2>Guides for job seekers in ${esc(c.name)}</h2><ul>${guides.map((g) => `<li><a href="/blog/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("")}</ul>` : ""}<h2>${c.isDistrict ? "Jobs by town in Kutch" : "Jobs in nearby places"}</h2><p>${nearby.map((n) => `<a href="/jobs-in/${n.slug}">Jobs in ${esc(n.name)}</a>`).join(" · ")}</p></main>${faqHtml(c.faqs, `Jobs in ${c.name}: FAQs`)}`,
    }, { lastmod: newest(cityJobs) });
  }

  // ---- blog index + pagination
  const totalPages = Math.max(1, Math.ceil(posts.length / BLOG_PAGE_SIZE));
  for (let page = 1; page <= totalPages; page++) {
    const p = page === 1 ? "/blog" : `/blog/page/${page}`;
    const shown = posts.slice((page - 1) * BLOG_PAGE_SIZE, page * BLOG_PAGE_SIZE);
    const title = page === 1 ? "Job Search & Hiring Guides for Kutch, Gujarat" : `Job Search & Hiring Guides, Page ${page}`;
    const baseDesc = "Practical guides for job seekers and employers in Kutch, Gujarat: finding jobs in Bhuj and Gandhidham, resumes, interviews, careers and local hiring.";
    const description = page === 1 ? baseDesc : `Page ${page} of ${totalPages}. ${baseDesc}`;
    const crumbs = [["Home", "/"], ["Blog", "/blog"], ...(page > 1 ? [[`Page ${page}`, p]] : [])];
    const pager = totalPages > 1 ? `<nav aria-label="Blog pages">${Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => `<a href="${n === 1 ? "/blog" : `/blog/page/${n}`}">${n}</a>`).join(" ")}</nav>` : "";
    await add(p, {
      title, description,
      jsonLd: [webPageLd(p, title, description, "CollectionPage"), breadcrumbLd(crumbs), ...(page === 1 ? [blogLd(shown)] : [])],
      body: `<header>${navHtml}</header><main>${crumbsHtml(crumbs)}<h1>Job search and hiring guides for Kutch</h1>${shown.map((x) => `<article><h2><a href="/blog/${esc(x.slug)}">${esc(x.title)}</a></h2><p>${esc(x.metaDescription)}</p></article>`).join("")}${pager}</main>`,
    }, { lastmod: shown.map((x) => x.updatedAt).sort().pop()?.slice(0, 10) });
  }

  // ---- blog posts
  for (const post of posts) {
    const p = `/blog/${post.slug}`;
    const blocks = parseBody(post.body);
    const toc = blocks.filter((b) => b.type === "h2");
    const related = posts.filter((x) => x.slug !== post.slug).map((x) => ({ x, s: (x.category === post.category ? 2 : 0) + x.tags.filter((t) => post.tags.includes(t)).length })).sort((a, b) => b.s - a.s || b.x.publishedAt.localeCompare(a.x.publishedAt)).slice(0, 3).map((r) => r.x);
    const crumbs = [["Home", "/"], ["Blog", "/blog"], [post.title, p]];
    await add(p, {
      title: post.seoTitle || post.title, description: post.metaDescription, ogType: "article", image: post.featuredImage || SITE.ogImage,
      canonical: post.canonicalUrl,
      jsonLd: [articleLd(post), breadcrumbLd(crumbs), ...(post.faqs.length ? [faqLd(post.faqs)] : [])],
      body: `<header>${navHtml}</header><main><article>${crumbsHtml(crumbs)}<h1>${esc(post.title)}</h1><p>By ${esc(post.author)} · Published <time datetime="${esc(post.publishedAt)}">${fmtDate(post.publishedAt)}</time> · ${readingMinutes(post.body)} min read</p>${toc.length > 2 ? `<nav aria-label="Table of contents"><ol>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join("")}</ol></nav>` : ""}${blocksHtml(blocks)}${post.faqs.length ? faqHtml(post.faqs) : ""}${related.length ? `<h2>Related articles</h2><ul>${related.map((r) => `<li><a href="/blog/${esc(r.slug)}">${esc(r.title)}</a></li>`).join("")}</ul>` : ""}</article></main>`,
    }, { lastmod: post.updatedAt.slice(0, 10), sitemap: settings.includeBlog && post.includeInSitemap !== false });
  }

  // ---- jobs: active pages are indexable; expired pages stay readable but are noindex, have no JobPosting and are not in the sitemap
  for (const j of jobs) {
    const p = `/jobs/${j.id}`;
    const expired = isExpired(j);
    const cityMatch = CITIES.find((c) => !c.isDistrict && (j.location || "").toLowerCase().includes(c.name.toLowerCase()));
    const crumbs = [["Home", "/"], ["Jobs", "/jobs"], ...(cityMatch ? [[`Jobs in ${cityMatch.name}`, `/jobs-in/${cityMatch.slug}`]] : []), [j.position, p]];
    const details = [["Company", j.company_name], ["Location", j.location], ["Salary", salaryText(j)], ["Experience", j.experience], ["Qualification", j.qualification], ["Vacancies", j.vacancy], ["Gender", j.gender], ["Timings", j.job_time]].filter(([, v]) => v);
    await add(p, {
      title: `${j.position} at ${j.company_name} - ${j.location}`,
      description: clip(`${j.company_name} is hiring a ${j.position} in ${j.location}. Salary: ${salaryText(j)}. Experience: ${j.experience || "Any"}. Vacancies: ${j.vacancy || 1}. Apply on Kutch Business.`, 300),
      ogType: "article", noindex: expired,
      jsonLd: [...(expired ? [] : [jobPostingLd(j, settings.jobValidDays)]), breadcrumbLd(crumbs)],
      body: `<header>${navHtml}</header><main><article>${crumbsHtml(crumbs)}<h1>${esc(j.position)} at ${esc(j.company_name)} - ${esc(j.location)}</h1>${expired ? `<p>This vacancy was posted more than ${settings.jobValidDays} days ago and may already be filled. <a href="${cityMatch ? `/jobs-in/${cityMatch.slug}` : "/jobs"}">See current openings</a>.</p>` : ""}<ul>${details.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join("")}</ul>${j.responsibilities || j.description ? `<h2>Job description</h2><p>${esc(j.responsibilities || j.description)}</p>` : ""}</article></main>`,
    }, { lastmod: String(j.updated_at || j.created_at).slice(0, 10) });
  }

  // ---- 404.html (served with a real 404 status for unknown URLs) and _spa.html (neutral shell for dynamic routes)
  const notFound = renderPage(template, {
    path: "/404", title: "Page not found", description: "The page you are looking for does not exist.", noindex: true,
    body: `<header>${navHtml}</header><main><h1>Page not found</h1><p>The page you asked for does not exist. <a href="/">Go to the home page</a> or <a href="/jobs">browse jobs in Kutch</a>.</p></main>`,
  }).html.replace(/\s*<link rel="canonical"[^>]*>/, "").replace(/\s*<meta property="og:url"[^>]*>/, "");
  await writeFile(path.join(DIST, "404.html"), notFound, "utf8");

  // Neutral shell: no canonical, no robots meta, no page-specific title. <Seo> sets everything after JS runs,
  // and Google is never told "noindex" before it has a chance to render a brand-new job or blog URL.
  const shell = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${SITE.name}</title>`)
    .replace(/\s*<link rel="canonical"[^>]*>/, "")
    .replace(/\s*<meta name="robots"[^>]*>/, "")
    .replace(/\s*<meta property="og:url"[^>]*>/, "")
    .replace(/<div id="root"[^>]*>[\s\S]*?<\/div>(?=\s*<noscript>)/, `<div id="root" class="prerender"><p><a href="/jobs">Browse jobs in Kutch</a></p></div>`);
  await writeFile(path.join(DIST, "_spa.html"), shell, "utf8");

  // ---- sitemap (indexable URLs only)
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`;
  await writeFile(path.join(DIST, "sitemap.xml"), xml, "utf8");
  await writeFile(path.join(DIST, "seo-manifest.json"), JSON.stringify({ generatedAt: new Date().toISOString(), jobValidDays: settings.jobValidDays, activeJobs: activeJobs.length, expiredJobs: expiredJobs.length, pages: emitted }, null, 2));
  console.log(`[seo] wrote ${emitted.length} pages (${urls.length} in sitemap; ${activeJobs.length} open jobs, ${expiredJobs.length} expired) + sitemap.xml, 404.html, _spa.html`);
};

main().catch((err) => {
  // Never break the deploy because of SEO generation.
  console.warn("[seo] generation failed:", err);
});
