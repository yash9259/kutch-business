import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { STATIC_POSTS } from "@/lib/blog";
import { CITY_CONTENT } from "@/lib/siteConfig";
import { loadPageOverrides, type PageSeoOverride } from "@/lib/seo/overrides";
import { supabase } from "@/lib/supabase";
import { Counter, Field, SetupNotice, currentUserId, isMissingTable, selectClass } from "./shared";

export const CHECKLIST: [string, string][] = [
  ["title", "Unique SEO title (about 50-60 characters, keyword near the start)"],
  ["description", "Unique meta description (about 120-160 characters, ends with a reason to click)"],
  ["h1", "Exactly one H1 that matches the search intent"],
  ["keyword", "Focus keyword appears naturally in title, H1 and first paragraph"],
  ["links", "At least 3 relevant internal links in, and 3 internal links to, this page"],
  ["alt", "Images have descriptive alt text and sensible file names"],
  ["faq", "FAQ added where it genuinely helps (and matches visible text)"],
  ["schema", "Structured data validated in Rich Results Test"],
  ["mobile", "Checked on a phone: readable, no sideways scroll"],
  ["indexed", "Confirmed indexed in Google Search Console (URL Inspection)"],
];

const KNOWN_PAGES: [string, string][] = [
  ["/", "Home"],
  ["/jobs", "Browse jobs"],
  ["/post-job", "Post a job"],
  ["/find-candidates", "Find candidates"],
  ["/blog", "Blog index"],
  ...CITY_CONTENT.map((c) => [`/jobs-in/${c.slug}`, c.h1] as [string, string]),
  ...STATIC_POSTS.map((p) => [`/blog/${p.slug}`, p.title] as [string, string]),
];

const empty = (path: string): PageSeoOverride => ({
  path, seo_title: "", meta_description: "", canonical_url: "", focus_keyword: "", noindex: false,
  include_in_sitemap: true, audit_status: "not_started", checklist: {}, notes: "",
});

const statusColor: Record<string, string> = {
  not_started: "bg-muted text-muted-foreground",
  in_progress: "bg-blue-100 text-blue-800",
  needs_work: "bg-amber-100 text-amber-900",
  done: "bg-emerald-100 text-emerald-800",
};

const PagesTab = () => {
  const [rows, setRows] = useState<Map<string, PageSeoOverride>>(new Map());
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<PageSeoOverride | null>(null);
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("seo_page_settings").select("*");
    if (error) {
      setMissing(isMissingTable(error.message));
      if (!isMissingTable(error.message)) toast.error(error.message);
      return;
    }
    setMissing(false);
    setRows(new Map((data as PageSeoOverride[]).map((r) => [r.path, r])));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allPaths = useMemo(() => {
    const known = new Map(KNOWN_PAGES);
    rows.forEach((_v, p) => !known.has(p) && known.set(p, "Custom path"));
    return [...known.entries()];
  }, [rows]);

  const save = async () => {
    if (!editing) return;
    if (editing.canonical_url && !/^https?:\/\//.test(editing.canonical_url)) {
      toast.error("Canonical URL must start with https://");
      return;
    }
    setSaving(true);
    const payload = {
      ...editing,
      seo_title: editing.seo_title || null,
      meta_description: editing.meta_description || null,
      canonical_url: editing.canonical_url || null,
      focus_keyword: editing.focus_keyword || null,
      notes: editing.notes || null,
      updated_by: await currentUserId(),
    };
    const { error } = await supabase.from("seo_page_settings").upsert(payload, { onConflict: "path" });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("SEO settings saved");
    setEditing(null);
    await loadPageOverrides(true);
    load();
  };

  const reset = async (path: string) => {
    const { error } = await supabase.from("seo_page_settings").delete().eq("path", path);
    if (error) return toast.error(error.message);
    toast.success("Override removed");
    setEditing(null);
    await loadPageOverrides(true);
    load();
  };

  if (missing) return <SetupNotice />;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Overrides apply instantly for visitors and for Google (which runs JavaScript). Search engines that do not run JavaScript pick them up on the next deploy, because the prerender step reads this table at build time.
      </p>
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="/custom-path" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <Button variant="outline" onClick={() => custom.startsWith("/") ? (setEditing(rows.get(custom) || empty(custom)), setCustom("")) : toast.error("Path must start with /")}>
          Add a path
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Page</TableHead>
              <TableHead>Override</TableHead>
              <TableHead>Focus keyword</TableHead>
              <TableHead>Audit</TableHead>
              <TableHead>Indexing</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {allPaths.map(([path, name]) => {
              const r = rows.get(path);
              const done = r ? Object.values(r.checklist || {}).filter(Boolean).length : 0;
              return (
                <TableRow key={path}>
                  <TableCell>
                    <div className="font-medium">{name}</div>
                    <div className="text-xs text-muted-foreground">{path}</div>
                  </TableCell>
                  <TableCell className="text-xs">{r?.seo_title || r?.meta_description || r?.canonical_url ? "Custom" : "Default"}</TableCell>
                  <TableCell className="text-xs">{r?.focus_keyword || "-"}</TableCell>
                  <TableCell>
                    <Badge className={statusColor[r?.audit_status || "not_started"]} variant="secondary">
                      {(r?.audit_status || "not_started").replace("_", " ")} · {done}/{CHECKLIST.length}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs">{r?.noindex ? "noindex" : r?.include_in_sitemap === false ? "not in sitemap" : "indexable"}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditing(r || empty(path))}>Edit</Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>SEO for {editing?.path}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <Field label="SEO title" hint={<Counter value={editing.seo_title || ""} min={30} max={60} />}>
                <Input value={editing.seo_title || ""} onChange={(e) => setEditing({ ...editing, seo_title: e.target.value })} placeholder="Leave empty to keep the built-in title" />
              </Field>
              <Field label="Meta description" hint={<Counter value={editing.meta_description || ""} min={110} max={160} />}>
                <Textarea rows={3} value={editing.meta_description || ""} onChange={(e) => setEditing({ ...editing, meta_description: e.target.value })} />
              </Field>
              <Field label="Canonical URL" hint="Leave empty for the page's own URL. Must be a full https:// address.">
                <Input value={editing.canonical_url || ""} onChange={(e) => setEditing({ ...editing, canonical_url: e.target.value })} />
              </Field>
              <Field label="Focus keyword">
                <Input value={editing.focus_keyword || ""} onChange={(e) => setEditing({ ...editing, focus_keyword: e.target.value })} />
              </Field>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 text-sm"><Switch checked={!!editing.noindex} onCheckedChange={(v) => setEditing({ ...editing, noindex: v })} />noindex this page</label>
                <label className="flex items-center gap-2 text-sm"><Switch checked={editing.include_in_sitemap !== false} onCheckedChange={(v) => setEditing({ ...editing, include_in_sitemap: v })} />Include in sitemap</label>
              </div>
              <Field label="Audit status">
                <select className={selectClass} value={editing.audit_status || "not_started"} onChange={(e) => setEditing({ ...editing, audit_status: e.target.value })}>
                  <option value="not_started">Not started</option>
                  <option value="in_progress">In progress</option>
                  <option value="needs_work">Needs work</option>
                  <option value="done">Done</option>
                </select>
              </Field>
              <div className="space-y-2">
                <p className="text-sm font-medium">SEO content checklist</p>
                {CHECKLIST.map(([key, label]) => (
                  <label key={key} className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={!!editing.checklist?.[key]}
                      onCheckedChange={(v) => setEditing({ ...editing, checklist: { ...(editing.checklist || {}), [key]: !!v } })}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <Field label="Notes">
                <Textarea rows={2} value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
              </Field>
              <div className="flex justify-between">
                <Button variant="ghost" onClick={() => reset(editing.path)}>Remove override</Button>
                <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PagesTab;
