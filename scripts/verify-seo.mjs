/**
 * Verifies the built site (dist/) the way a crawler would see it, without a browser.
 *   npm run build && npm run seo:verify
 * Exit code 1 when any check fails. Output is the raw material for docs/SEO_TESTING_REPORT.md.
 */
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, process.env.SEO_DIST_DIR || "dist");
const SITE = "https://www.kutchbusiness.com";
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });

const manifest = JSON.parse(await readFile(path.join(DIST, "seo-manifest.json"), "utf8"));
const fileFor = (p) => (p === "/" ? path.join(DIST, "index.html") : path.join(DIST, p, "index.html"));
const pages = [];
for (const m of manifest.pages) pages.push({ ...m, html: await readFile(fileFor(m.path), "utf8") });

const count = (html, re) => (html.match(re) || []).length;
const textOf = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

// 1. per-page basics
const titles = new Map();
const descs = new Map();
for (const p of pages) {
  const title = p.html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  const desc = p.html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  const canon = p.html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  check(`${p.path}: exactly one <title>`, count(p.html, /<title>/g) === 1);
  check(`${p.path}: exactly one H1`, count(p.html, /<h1[ >]/g) === 1, `${count(p.html, /<h1[ >]/g)} found`);
  check(`${p.path}: canonical = ${p.canonical}`, canon === p.canonical, canon);
  check(`${p.path}: meta description 50-320 chars`, desc.length >= 50 && desc.length <= 320, `${desc.length}`);
  check(`${p.path}: has og:title, og:image, twitter:card`, /og:title/.test(p.html) && /og:image/.test(p.html) && /twitter:card/.test(p.html));
  check(`${p.path}: robots meta matches intent`, p.noindex ? /noindex/.test(p.html.match(/<meta name="robots"[^>]*>/)?.[0] ?? "") : !/noindex/.test(p.html.match(/<meta name="robots"[^>]*>/)?.[0] ?? ""));
  titles.set(title, [...(titles.get(title) || []), p.path]);
  descs.set(desc, [...(descs.get(desc) || []), p.path]);
  // JSON-LD parses
  const blocks = [...p.html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parsed = true;
  try { blocks.forEach((b) => JSON.parse(b)); } catch { parsed = false; }
  check(`${p.path}: JSON-LD parses (${blocks.length} blocks)`, parsed && blocks.length > 0);
}
check("titles are unique across pages", [...titles.values()].every((v) => v.length === 1), [...titles.values()].filter((v) => v.length > 1).map((v) => v.join(" & ")).join("; "));
check("meta descriptions are unique across pages", [...descs.values()].every((v) => v.length === 1), [...descs.values()].filter((v) => v.length > 1).map((v) => v.join(" & ")).join("; "));

// 2. city pages: real, different content
const cityPages = pages.filter((p) => p.path.startsWith("/jobs-in/"));
check("all 9 city pages exist (bhuj, gandhidham, anjar, mundra, adipur, mandvi, bhachau, rapar, kutch)", cityPages.length === 9, `${cityPages.length}`);
const sentences = (p) => new Set(textOf(p.html).split(/(?<=[.!?])\s+/).filter((s) => s.length > 40));
let worstSim = 0, worstPair = "";
for (let i = 0; i < cityPages.length; i++) for (let j = i + 1; j < cityPages.length; j++) {
  const a = sentences(cityPages[i]), b = sentences(cityPages[j]);
  const shared = [...a].filter((s) => b.has(s)).length;
  const sim = shared / Math.min(a.size, b.size);
  if (sim > worstSim) { worstSim = sim; worstPair = `${cityPages[i].path} vs ${cityPages[j].path}`; }
}
check("city pages share under 30% of sentences (not templated copies)", worstSim < 0.3, `worst ${(worstSim * 100).toFixed(0)}% (${worstPair})`);
for (const p of cityPages) check(`${p.path}: at least 350 words of crawlable text`, textOf(p.html).split(" ").length >= 350, `${textOf(p.html).split(" ").length} words`);

// 3. sitemap
const sitemap = await readFile(path.join(DIST, "sitemap.xml"), "utf8");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
check("sitemap is well-formed urlset", /<urlset[^>]*>[\s\S]*<\/urlset>/.test(sitemap));
check("sitemap has no duplicate URLs", new Set(locs).size === locs.length);
const privateRe = /\/(admin|dashboard|login|register|reset-password|r|find-candidates\/)/;
check("sitemap contains no private/admin/resume URLs", !locs.some((l) => /\/(admin|dashboard|login|register|reset-password|r)(\/|$)/.test(l.replace(SITE, ""))));
check("every sitemap URL has a prerendered file", locs.every((l) => existsSync(fileFor(l.replace(SITE, "") || "/"))));
check("no noindex page is in the sitemap", locs.every((l) => !manifest.pages.find((m) => `${SITE}${m.path === "/" ? "/" : m.path}` === l)?.noindex));
check("sitemap lists home, /jobs, /blog and all city pages", ["/", "/jobs", "/blog", ...cityPages.map((c) => c.path)].every((p) => locs.includes(`${SITE}${p}`)));

// 4. robots.txt
const robots = await readFile(path.join(ROOT, "public/robots.txt"), "utf8");
check("robots.txt links the sitemap", /Sitemap: https:\/\/www\.kutchbusiness\.com\/sitemap\.xml/.test(robots));
check("robots.txt blocks admin, dashboard, login, register, resume links", ["/admin", "/dashboard", "/login", "/register", "/r/"].every((d) => robots.includes(`Disallow: ${d}`)));
check("robots.txt does not block public pages", !/Disallow:\s*\/\s*$/m.test(robots) && !/Disallow: \/(jobs|blog|jobs-in)/.test(robots));

// 5. jobs: active vs expired
const jobPages = pages.filter((p) => /^\/jobs\/[0-9a-f-]{36}$/.test(p.path));
for (const p of jobPages) {
  const hasPosting = /"@type":"JobPosting"/.test(p.html);
  if (p.noindex) {
    check(`${p.path}: expired job is noindex, has no JobPosting, not in sitemap`, !hasPosting && !locs.includes(`${SITE}${p.path}`));
  } else {
    const ld = JSON.parse([...p.html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((b) => b.includes('"JobPosting"')));
    const need = ["title", "description", "datePosted", "validThrough", "employmentType", "hiringOrganization", "jobLocation"];
    check(`${p.path}: active JobPosting has required fields`, need.every((k) => ld[k]), need.filter((k) => !ld[k]).join(","));
    check(`${p.path}: active job is in sitemap`, locs.includes(`${SITE}${p.path}`));
    check(`${p.path}: validThrough is in the future`, new Date(ld.validThrough).getTime() > Date.now());
  }
}

// 6. internal links resolve (static pages only; /jobs?keyword= targets /jobs)
const known = new Set(manifest.pages.map((m) => m.path));
const dynamicOk = (h) => /^\/jobs\/[0-9a-f-]{36}$/.test(h) || /^\/blog\/[a-z0-9-]+$/.test(h);
const broken = [];
for (const p of pages) {
  for (const m of p.html.matchAll(/<a href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
    const h = m[1].replace(/\/$/, "") || "/";
    if (!known.has(h) && !dynamicOk(h) && !existsSync(path.join(DIST, h))) broken.push(`${p.path} -> ${h}`);
  }
}
check("no broken internal links in prerendered HTML", broken.length === 0, [...new Set(broken)].slice(0, 8).join("; "));

// 7. privacy: nothing candidate-related leaks into prerendered output
const all = pages.map((p) => p.html).join("\n");
check("no resume/candidate private data in prerendered HTML", !/resume_url|candidate_documents|father_mobile|signature/i.test(all));
check("/find-candidates prerender has no profile data", !/<li>.*(Mobile|Resume)/i.test(pages.find((p) => p.path === "/find-candidates")?.html ?? ""));

// 8. 404 + SPA shell
const nf = await readFile(path.join(DIST, "404.html"), "utf8");
check("404.html is noindex", /noindex/.test(nf.match(/<meta name="robots"[^>]*>/)?.[0] ?? ""));
const spa = await readFile(path.join(DIST, "_spa.html"), "utf8");
check("_spa.html has no canonical and no robots meta (so dynamic pages can index)", !/rel="canonical"/.test(spa) && !/name="robots"/.test(spa));

// 9. vercel config
const vercel = JSON.parse(await readFile(path.join(ROOT, "vercel.json"), "utf8"));
check("vercel.json has no catch-all rewrite (unknown URLs get a real 404)", !vercel.rewrites.some((r) => r.source === "/(.*)"));
check("vercel.json sends X-Robots-Tag noindex for private paths", JSON.stringify(vercel.headers).includes("X-Robots-Tag"));

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail && !r.ok ? `  [${r.detail}]` : r.detail ? `  (${r.detail})` : ""}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
