import { supabase } from "@/lib/supabase";

/** Admin-managed SEO data (tables created by supabase/seo_module.sql). Every call degrades to "no overrides". */
export interface PageSeoOverride {
  path: string;
  seo_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  focus_keyword: string | null;
  noindex: boolean | null;
  include_in_sitemap: boolean | null;
  audit_status: string | null;
  checklist: Record<string, boolean> | null;
  notes: string | null;
}

export interface InternalLinkRule {
  id: string;
  anchor_text: string;
  target_path: string;
  source_scope: string | null; // "blog" or null for everywhere in blog bodies
  is_active: boolean;
}

let overridesPromise: Promise<Map<string, PageSeoOverride>> | null = null;
let rulesPromise: Promise<InternalLinkRule[]> | null = null;

export const loadPageOverrides = (force = false) => {
  if (!overridesPromise || force) {
    overridesPromise = (async () => {
      try {
        const { data, error } = await supabase.from("seo_page_settings").select("*");
        if (error || !data) return new Map<string, PageSeoOverride>();
        return new Map((data as PageSeoOverride[]).map((r) => [r.path, r]));
      } catch {
        return new Map<string, PageSeoOverride>();
      }
    })();
  }
  return overridesPromise;
};

export const loadInternalLinkRules = (force = false) => {
  if (!rulesPromise || force) {
    rulesPromise = (async () => {
      try {
        const { data, error } = await supabase.from("seo_internal_links").select("*").eq("is_active", true);
        return error || !data ? [] : (data as InternalLinkRule[]);
      } catch {
        return [] as InternalLinkRule[];
      }
    })();
  }
  return rulesPromise;
};

/** Link the first plain-text occurrence of each rule's anchor to its target (blog bodies only). */
export const applyInternalLinkRules = (body: string, rules: InternalLinkRule[], selfPath: string) => {
  let out = body;
  const used = new Set<string>();
  for (const r of rules) {
    if (r.target_path === selfPath || used.has(r.target_path) || !r.anchor_text.trim()) continue;
    if (out.includes(`](${r.target_path})`)) continue; // already linked to that page
    const escaped = r.anchor_text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Only match text that is not already inside a markdown link and not in a heading line.
    const re = new RegExp(`(^|\\n)((?![#]).*?)(?<![\\[\\w])(${escaped})(?![\\w\\]])`, "i");
    const m = out.match(re);
    if (!m || m[2].includes("](") && m[2].lastIndexOf("[") > m[2].lastIndexOf("]")) continue;
    out = out.replace(re, (_all, a, b, c) => `${a}${b}[${c}](${r.target_path})`);
    used.add(r.target_path);
  }
  return out;
};
