import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { STATIC_POSTS, loadPublishedPosts, plainText, slugify } from "@/lib/blog";
import { CITY_CONTENT } from "@/lib/siteConfig";
import { supabase } from "@/lib/supabase";
import keywordMap from "@/content/keywordMap.json";
import { Counter, Field, SetupNotice, currentUserId, isMissingTable, selectClass } from "./shared";

interface Row {
  id?: string;
  slug: string;
  title: string;
  seo_title: string;
  meta_description: string;
  focus_keyword: string;
  category: string;
  tags: string;
  author: string;
  featured_image: string;
  body: string;
  faqs: string; // one "Question? | Answer" per line
  canonical_url: string;
  include_in_sitemap: boolean;
  status: "draft" | "published";
  publish_at: string; // datetime-local
  updated_at?: string;
}

const blank = (): Row => ({
  slug: "", title: "", seo_title: "", meta_description: "", focus_keyword: "", category: "Career Advice", tags: "",
  author: "Kutch Business Editorial Team", featured_image: "", body: "## Introduction\n\n", faqs: "",
  canonical_url: "", include_in_sitemap: true, status: "draft", publish_at: "",
});

const toLocalInput = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");

const fromDb = (r: any): Row => ({
  id: r.id, slug: r.slug, title: r.title, seo_title: r.seo_title || "", meta_description: r.meta_description || "",
  focus_keyword: r.focus_keyword || "", category: r.category || "", tags: (r.tags || []).join(", "), author: r.author || "",
  featured_image: r.featured_image || "", body: r.body, faqs: (r.faqs || []).map((f: any) => `${f.q} | ${f.a}`).join("\n"),
  canonical_url: r.canonical_url || "", include_in_sitemap: r.include_in_sitemap !== false, status: r.status,
  publish_at: toLocalInput(r.publish_at), updated_at: r.updated_at,
});

const parseFaqs = (text: string) =>
  text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [q, ...a] = l.split("|");
    return { q: q.trim(), a: a.join("|").trim() };
  }).filter((f) => f.q && f.a);

/** Turn the first plain occurrence of `text` into a markdown link to `path`. */
const linkFirst = (body: string, text: string, path: string) => {
  const esc = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|\\n)((?!#).*?)(?<![\\[\\w])(${esc})(?![\\w\\]])`, "i");
  return re.test(body) ? body.replace(re, (_m, a, b, c) => `${a}${b}[${c}](${path})`) : body;
};

const BlogTab = () => {
  const [rows, setRows] = useState<Row[]>([]);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("blog_posts").select("*").order("updated_at", { ascending: false });
    if (error) {
      setMissing(isMissingTable(error.message));
      if (!isMissingTable(error.message)) toast.error(error.message);
      return;
    }
    setMissing(false);
    setRows((data || []).map(fromDb));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Focus keywords already used by another URL (static map + other posts).
  const usedKeywords = useMemo(() => {
    const m = new Map<string, string>();
    (keywordMap as { pages: { url: string; primary: string; secondary: string[] }[] }).pages.forEach((p) =>
      [p.primary, ...p.secondary].forEach((k) => m.set(k.toLowerCase(), p.url)),
    );
    rows.forEach((r) => r.focus_keyword && r.id !== editing?.id && m.set(r.focus_keyword.toLowerCase(), `/blog/${r.slug}`));
    return m;
  }, [rows, editing?.id]);

  const checks = useMemo(() => {
    if (!editing) return [];
    const words = plainText(editing.body).split(" ").filter(Boolean);
    const kw = editing.focus_keyword.toLowerCase().trim();
    const first100 = words.slice(0, 100).join(" ").toLowerCase();
    const title = (editing.seo_title || editing.title).toLowerCase();
    const links = (editing.body.match(/\]\(\//g) || []).length;
    const dupe = kw ? usedKeywords.get(kw) : undefined;
    return [
      { ok: words.length >= 300, label: `At least 300 words (${words.length})` },
      { ok: (editing.seo_title || editing.title).length >= 30 && (editing.seo_title || editing.title).length <= 60, label: "SEO title 30-60 characters" },
      { ok: editing.meta_description.length >= 110 && editing.meta_description.length <= 160, label: "Meta description 110-160 characters" },
      { ok: !!kw && title.includes(kw), label: "Focus keyword in title" },
      { ok: !!kw && first100.includes(kw), label: "Focus keyword in first 100 words" },
      { ok: !kw || !dupe, label: dupe ? `Focus keyword already targeted by ${dupe} (pick another to avoid cannibalization)` : "Focus keyword is unique" },
      { ok: (editing.body.match(/^##\s/gm) || []).length >= 2, label: "At least two H2 headings" },
      { ok: links >= 3, label: `At least 3 internal links (${links})` },
    ];
  }, [editing, usedKeywords]);

  const suggestions = useMemo(() => {
    if (!editing) return [];
    const out: { text: string; path: string }[] = [];
    CITY_CONTENT.forEach((c) => {
      const path = `/jobs-in/${c.slug}`;
      if (editing.body.includes(`](${path})`)) return;
      const m = editing.body.match(new RegExp(`(?<![\\[\\w])${c.name}(?![\\w\\]])`, "i"));
      if (m) out.push({ text: m[0], path });
    });
    STATIC_POSTS.forEach((p) => {
      const path = `/blog/${p.slug}`;
      if (path === `/blog/${editing.slug}` || editing.body.includes(`](${path})`)) return;
      const kw = p.focusKeyword;
      if (kw && new RegExp(`(?<![\\[\\w])${kw}(?![\\w\\]])`, "i").test(editing.body)) out.push({ text: kw, path });
    });
    return out.slice(0, 8);
  }, [editing]);

  const save = async () => {
    if (!editing) return;
    const slug = editing.slug || slugify(editing.title);
    if (!editing.title.trim() || !editing.body.trim()) return toast.error("Title and body are required");
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return toast.error("Slug can only use lowercase letters, numbers and hyphens");
    if (STATIC_POSTS.some((p) => p.slug === slug) && !editing.id) toast.message("This slug matches a built-in article; your version will replace it.");
    setSaving(true);
    const publishAt = editing.status === "published" ? (editing.publish_at ? new Date(editing.publish_at).toISOString() : new Date().toISOString()) : editing.publish_at ? new Date(editing.publish_at).toISOString() : null;
    const payload: any = {
      slug,
      title: editing.title.trim(),
      seo_title: editing.seo_title.trim() || null,
      meta_description: editing.meta_description.trim() || null,
      focus_keyword: editing.focus_keyword.trim() || null,
      category: editing.category.trim() || null,
      tags: editing.tags.split(",").map((t) => t.trim()).filter(Boolean),
      author: editing.author.trim() || null,
      featured_image: editing.featured_image.trim() || null,
      body: editing.body,
      faqs: parseFaqs(editing.faqs),
      canonical_url: editing.canonical_url.trim() || null,
      include_in_sitemap: editing.include_in_sitemap,
      status: editing.status,
      publish_at: publishAt,
    };
    const res = editing.id
      ? await supabase.from("blog_posts").update(payload).eq("id", editing.id)
      : await supabase.from("blog_posts").insert({ ...payload, created_by: await currentUserId() });
    setSaving(false);
    if (res.error) return toast.error(res.error.code === "23505" ? "That slug is already used by another post" : res.error.message);
    toast.success(editing.status === "published" ? "Saved. Live on the site now (or at the scheduled time); the sitemap updates on the next deploy." : "Draft saved");
    setEditing(null);
    loadPublishedPosts(true);
    load();
  };

  const remove = async (row: Row) => {
    if (!row.id || !window.confirm(`Delete "${row.title}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("blog_posts").delete().eq("id", row.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    loadPublishedPosts(true);
    load();
  };

  if (missing) return <SetupNotice />;

  const state = (r: Row) =>
    r.status === "draft" ? "Draft" : r.publish_at && new Date(r.publish_at) > new Date() ? "Scheduled" : "Published";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {STATIC_POSTS.length} built-in articles ship with the site (edit them in <code>src/content/blogPosts.json</code>). Posts written here appear on <code>/blog</code> alongside them.
        </p>
        <Button onClick={() => setEditing(blank())}>New article</Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Title</TableHead><TableHead>Status</TableHead><TableHead>Focus keyword</TableHead><TableHead>Sitemap</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground">No articles written here yet.</TableCell></TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell><div className="font-medium">{r.title}</div><div className="text-xs text-muted-foreground">/blog/{r.slug}</div></TableCell>
                <TableCell><Badge variant="secondary">{state(r)}</Badge></TableCell>
                <TableCell className="text-xs">{r.focus_keyword || "-"}</TableCell>
                <TableCell className="text-xs">{r.include_in_sitemap ? "Yes" : "No"}</TableCell>
                <TableCell className="space-x-2 text-right">
                  <Button size="sm" variant="outline" onClick={() => setEditing(r)}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(r)}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit article" : "New article"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-4">
              <Field label="Title (becomes the H1)">
                <Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value, slug: editing.id || editing.slug ? editing.slug : slugify(e.target.value) })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Slug (URL)" hint={`/blog/${editing.slug || "your-slug"}`}>
                  <Input value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })} />
                </Field>
                <Field label="Focus keyword"><Input value={editing.focus_keyword} onChange={(e) => setEditing({ ...editing, focus_keyword: e.target.value })} /></Field>
              </div>
              <Field label="SEO title (optional)" hint={<Counter value={editing.seo_title || editing.title} min={30} max={60} />}>
                <Input value={editing.seo_title} onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })} />
              </Field>
              <Field label="Meta description" hint={<Counter value={editing.meta_description} min={110} max={160} />}>
                <Textarea rows={2} value={editing.meta_description} onChange={(e) => setEditing({ ...editing, meta_description: e.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Category"><Input value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></Field>
                <Field label="Tags (comma separated)"><Input value={editing.tags} onChange={(e) => setEditing({ ...editing, tags: e.target.value })} /></Field>
                <Field label="Author"><Input value={editing.author} onChange={(e) => setEditing({ ...editing, author: e.target.value })} /></Field>
              </div>
              <Field label="Featured image URL (optional)" hint="A full https:// image address, ideally 1200x630.">
                <Input value={editing.featured_image} onChange={(e) => setEditing({ ...editing, featured_image: e.target.value })} />
              </Field>
              <Field label="Body" hint="Use ## for headings, - for bullets, 1. for steps, [text](/path) for links and **bold**. Write original, useful content; do not paste text from other sites.">
                <Textarea rows={16} className="font-mono text-sm" value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} />
              </Field>
              <Field label="FAQs (optional)" hint='One per line: Question? | Answer. These appear on the page and as FAQ schema, so they must match visible content.'>
                <Textarea rows={3} value={editing.faqs} onChange={(e) => setEditing({ ...editing, faqs: e.target.value })} />
              </Field>
              <Field label="Canonical URL (optional)"><Input value={editing.canonical_url} onChange={(e) => setEditing({ ...editing, canonical_url: e.target.value })} /></Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Status">
                  <select className={selectClass} value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as Row["status"] })}>
                    <option value="draft">Draft (not public)</option>
                    <option value="published">Published</option>
                  </select>
                </Field>
                <Field label="Publish at (leave empty for now)" hint="A future time schedules the post. It goes live in the browser at that time; the sitemap catches up on the next deploy (the scheduled rebuild handles this).">
                  <Input type="datetime-local" value={editing.publish_at} onChange={(e) => setEditing({ ...editing, publish_at: e.target.value })} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm"><Switch checked={editing.include_in_sitemap} onCheckedChange={(v) => setEditing({ ...editing, include_in_sitemap: v })} />Include in sitemap</label>

              <div className="rounded-xl border border-border p-4">
                <p className="mb-2 text-sm font-semibold">SEO checklist</p>
                <ul className="space-y-1 text-sm">
                  {checks.map((c) => (
                    <li key={c.label} className={c.ok ? "text-emerald-700" : "text-amber-700"}>{c.ok ? "✓" : "•"} {c.label}</li>
                  ))}
                </ul>
              </div>

              {suggestions.length > 0 && (
                <div className="rounded-xl border border-border p-4">
                  <p className="mb-2 text-sm font-semibold">Internal linking suggestions</p>
                  <ul className="space-y-2 text-sm">
                    {suggestions.map((s) => (
                      <li key={s.path} className="flex items-center justify-between gap-3">
                        <span>Link “{s.text}” to <code>{s.path}</code></span>
                        <Button size="sm" variant="outline" onClick={() => setEditing({ ...editing, body: linkFirst(editing.body, s.text, s.path) })}>Apply</Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BlogTab;
