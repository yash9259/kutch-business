import { describe, expect, it } from "vitest";
import cities from "@/content/cities.json";
import posts from "@/content/blogPosts.json";
import { parseBody, slugify, tableOfContents } from "@/lib/blog";
import { applyInternalLinkRules } from "@/lib/seo/overrides";
import { isJobExpired, JOB_VALID_DAYS, jobValidThrough } from "@/lib/siteConfig";
import { jobPostingJsonLdIfActive } from "@/lib/structuredData";

const REQUIRED = ["bhuj", "gandhidham", "anjar", "mundra", "adipur", "mandvi", "bhachau", "rapar", "kutch"];

describe("city landing content", () => {
  it("covers every required location with unique copy", () => {
    expect(cities.map((c) => c.slug).sort()).toEqual([...REQUIRED].sort());
    const intros = new Set(cities.map((c) => c.intro.join(" ")));
    expect(intros.size).toBe(cities.length);
    const titles = new Set(cities.map((c) => c.title));
    expect(titles.size).toBe(cities.length);
  });
  it("only links to cities that exist", () => {
    const slugs = new Set(cities.map((c) => c.slug));
    cities.forEach((c) => c.nearby.forEach((n) => expect(slugs.has(n)).toBe(true)));
  });
});

describe("blog content", () => {
  it("has 15 posts with unique slugs and focus keywords", () => {
    expect(posts.length).toBe(15);
    expect(new Set(posts.map((p) => p.slug)).size).toBe(15);
    expect(new Set(posts.map((p) => p.focusKeyword)).size).toBe(15);
  });
  it("keeps meta descriptions search-friendly", () => {
    posts.forEach((p) => {
      expect(p.metaDescription.length).toBeGreaterThan(80);
      expect(p.metaDescription.length).toBeLessThanOrEqual(175);
    });
  });
  it("only links internally to real paths", () => {
    const valid = new Set([...cities.map((c) => `/jobs-in/${c.slug}`), ...posts.map((p) => `/blog/${p.slug}`), "/jobs", "/post-job", "/find-candidates", "/blog"]);
    posts.forEach((p) => {
      for (const m of p.body.matchAll(/\]\((\/[^)]*)\)/g)) expect(valid.has(m[1]), `${p.slug} -> ${m[1]}`).toBe(true);
    });
  });
});

describe("blog markup", () => {
  it("parses headings, lists and paragraphs with unique ids", () => {
    const blocks = parseBody("## A\n\ntext\n\n- one\n- two\n\n## A\n\n1. x");
    expect(blocks.map((b) => b.type)).toEqual(["h2", "p", "ul", "h2", "ol"]);
    const ids = tableOfContents(blocks).map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
  });
  it("slugifies safely", () => {
    expect(slugify("Jobs in Bhuj & Kutch!")).toBe("jobs-in-bhuj-and-kutch");
  });
  it("links the first plain mention once and skips headings and existing links", () => {
    const out = applyInternalLinkRules("## Jobs in Bhuj\n\nSee jobs in Bhuj today. More jobs in Bhuj.", [
      { id: "1", anchor_text: "jobs in Bhuj", target_path: "/jobs-in/bhuj", source_scope: "blog", is_active: true },
    ], "/blog/x");
    expect(out).toBe("## Jobs in Bhuj\n\nSee [jobs in Bhuj](/jobs-in/bhuj) today. More jobs in Bhuj.");
  });
});

describe("job expiry", () => {
  const iso = (daysAgo: number) => new Date(Date.now() - daysAgo * 864e5).toISOString();
  it("expires after JOB_VALID_DAYS", () => {
    expect(isJobExpired(iso(JOB_VALID_DAYS - 1))).toBe(false);
    expect(isJobExpired(iso(JOB_VALID_DAYS + 1))).toBe(true);
    expect(jobValidThrough(iso(0)).getTime()).toBeGreaterThan(Date.now());
  });
  it("drops JobPosting markup for expired jobs", () => {
    const base: any = { id: "1", position: "Clerk", location: "Bhuj", salaryRange: "10,000", experience: "Any", qualification: "12th", vacancy: 1, gender: "Any", jobTime: "Full Time", responsibilities: "", status: "approved", companyName: "X", companyEmail: "", interviewContact: "", postedAt: "", industry: "General", skills: [], description: "d", benefits: [] };
    expect(jobPostingJsonLdIfActive({ ...base, postedAtISO: iso(100) })).toBeNull();
    expect(jobPostingJsonLdIfActive({ ...base, postedAtISO: iso(1) })).not.toBeNull();
  });
});
