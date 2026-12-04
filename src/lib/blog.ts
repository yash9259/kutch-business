import blogData from "@/content/blogPosts.json";
import { supabase } from "@/lib/supabase";

/** One blog article. Static posts live in src/content/blogPosts.json; admin-written posts live in Supabase (blog_posts). */
export interface BlogPost {
  slug: string;
  title: string;
  metaDescription: string;
  category: string;
  tags: string[];
  publishedAt: string; // ISO
  updatedAt: string; // ISO
  author: string;
  focusKeyword: string;
  body: string; // light markup: "## Heading", "### Sub", "- bullet", "1. step", [text](/path), **bold**
  faqs: { q: string; a: string }[];
  featuredImage?: string;
  seoTitle?: string;
  canonicalUrl?: string;
  includeInSitemap?: boolean;
  source: "static" | "db";
}

export const BLOG_PAGE_SIZE = 12;

export const STATIC_POSTS: BlogPost[] = (blogData as Omit<BlogPost, "source">[]).map((p) => ({ ...p, source: "static" as const }));

// ---------------------------------------------------------------- body markup
export type Block =
  | { type: "h2"; text: string; id: string }
  | { type: "h3"; text: string; id: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

export const slugify = (v: string) =>
  v
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** Keep in sync with parseBody() in scripts/generate-seo.mjs. */
export const parseBody = (body: string): Block[] => {
  const blocks: Block[] = [];
  const used = new Set<string>();
  const uid = (t: string) => {
    let id = slugify(t) || "section";
    let n = 2;
    while (used.has(id)) id = `${slugify(t)}-${n++}`;
    used.add(id);
    return id;
  };
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  const flush = () => {
    if (list) blocks.push(list);
    list = null;
  };
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^###\s+(.*)$/))) {
      flush();
      blocks.push({ type: "h3", text: m[1], id: uid(m[1]) });
    } else if ((m = line.match(/^##\s+(.*)$/))) {
      flush();
      blocks.push({ type: "h2", text: m[1], id: uid(m[1]) });
    } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      if (!list || list.type !== "ul") {
        flush();
        list = { type: "ul", items: [] };
      }
      list.items.push(m[1]);
    } else if ((m = line.match(/^\d+\.\s+(.*)$/))) {
      if (!list || list.type !== "ol") {
        flush();
        list = { type: "ol", items: [] };
      }
      list.items.push(m[1]);
    } else {
      flush();
      blocks.push({ type: "p", text: line });
    }
  }
  flush();
  return blocks;
};

export const plainText = (body: string) =>
  body
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#*]/g, "")
    .replace(/\s+/g, " ")
    .trim();

export const readingMinutes = (body: string) => Math.max(1, Math.round(plainText(body).split(" ").length / 200));

export const tableOfContents = (blocks: Block[]) =>
  blocks.filter((b): b is Extract<Block, { type: "h2" }> => b.type === "h2").map((b) => ({ id: b.id, text: b.text }));

// ---------------------------------------------------------------- data access
interface BlogRow {
  slug: string;
  title: string;
  seo_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
  category: string | null;
  tags: string[] | null;
  author: string | null;
  featured_image: string | null;
  body: string;
  faqs: { q: string; a: string }[] | null;
  canonical_url: string | null;
  include_in_sitemap: boolean | null;
  publish_at: string | null;
  created_at: string;
  updated_at: string;
}

export const mapBlogRow = (r: BlogRow): BlogPost => ({
  slug: r.slug,
  title: r.title,
  seoTitle: r.seo_title || undefined,
  metaDescription: r.meta_description || plainText(r.body).slice(0, 155),
  focusKeyword: r.focus_keyword || "",
  category: r.category || "Career Advice",
  tags: r.tags || [],
  author: r.author || "Kutch Business Editorial Team",
  featuredImage: r.featured_image || undefined,
  body: r.body,
  faqs: r.faqs || [],
  canonicalUrl: r.canonical_url || undefined,
  includeInSitemap: r.include_in_sitemap !== false,
  publishedAt: r.publish_at || r.created_at,
  updatedAt: r.updated_at,
  source: "db",
});

let postsPromise: Promise<BlogPost[]> | null = null;

/** Static posts plus published admin posts. A failing database never hides the static posts. */
export const loadPublishedPosts = (force = false): Promise<BlogPost[]> => {
  if (!postsPromise || force) {
    postsPromise = (async () => {
      let dbPosts: BlogPost[] = [];
      try {
        const { data, error } = await supabase
          .from("blog_posts")
          .select("*")
          .eq("status", "published")
          .lte("publish_at", new Date().toISOString());
        if (!error && data) dbPosts = (data as BlogRow[]).map(mapBlogRow);
      } catch {
        /* table missing or offline: fall back to static posts */
      }
      const bySlug = new Map<string, BlogPost>();
      [...STATIC_POSTS, ...dbPosts].forEach((p) => bySlug.set(p.slug, p)); // DB post with same slug overrides static
      return [...bySlug.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    })();
  }
  return postsPromise;
};

export const relatedPosts = (all: BlogPost[], post: BlogPost, limit = 3) =>
  all
    .filter((p) => p.slug !== post.slug)
    .map((p) => ({
      p,
      score: (p.category === post.category ? 2 : 0) + p.tags.filter((t) => post.tags.includes(t)).length,
    }))
    .sort((a, b) => b.score - a.score || b.p.publishedAt.localeCompare(a.p.publishedAt))
    .slice(0, limit)
    .map((x) => x.p);

export const formatPostDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" });
