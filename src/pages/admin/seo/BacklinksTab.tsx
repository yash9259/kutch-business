import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase";
import { Field, SetupNotice, currentUserId, downloadText, isMissingTable, selectClass, toCsv } from "./shared";

interface Backlink {
  id?: string;
  referring_domain: string;
  source_url: string;
  target_url: string;
  anchor_text: string;
  link_type: string;
  domain_relevance: string;
  status: string;
  is_follow: boolean | null;
  date_acquired: string;
  follow_up_date: string;
  notes: string;
}

const LINK_TYPES = ["directory", "citation", "guest_post", "partnership", "press", "resource", "social_profile", "other"];
const STATUSES = ["idea", "prepared", "submitted", "pending", "live", "rejected", "lost"];
const blank = (): Backlink => ({ referring_domain: "", source_url: "", target_url: "https://www.kutchbusiness.com/", anchor_text: "", link_type: "directory", domain_relevance: "unknown", status: "idea", is_follow: null, date_acquired: "", follow_up_date: "", notes: "" });

const BacklinksTab = () => {
  const [rows, setRows] = useState<Backlink[]>([]);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState<Backlink | null>(null);
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("seo_backlinks").select("*").order("created_at", { ascending: false });
    if (error) {
      setMissing(isMissingTable(error.message));
      if (!isMissingTable(error.message)) toast.error(error.message);
      return;
    }
    setMissing(false);
    setRows((data || []).map((r: any) => ({ ...r, source_url: r.source_url || "", target_url: r.target_url || "", anchor_text: r.anchor_text || "", date_acquired: r.date_acquired || "", follow_up_date: r.follow_up_date || "", notes: r.notes || "" })));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => STATUSES.reduce<Record<string, number>>((a, s) => ({ ...a, [s]: rows.filter((r) => r.status === s).length }), {}), [rows]);
  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);
  const today = new Date().toISOString().slice(0, 10);

  const save = async () => {
    if (!editing) return;
    if (!editing.referring_domain.trim()) return toast.error("Referring domain is required");
    if (editing.status === "live" && !editing.source_url.trim()) return toast.error("A link can only be marked live with the URL of the page that links to you");
    const payload: any = {
      ...editing,
      referring_domain: editing.referring_domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, ""),
      source_url: editing.source_url.trim() || null,
      target_url: editing.target_url.trim() || null,
      anchor_text: editing.anchor_text.trim() || null,
      date_acquired: editing.date_acquired || null,
      follow_up_date: editing.follow_up_date || null,
      notes: editing.notes.trim() || null,
    };
    delete payload.id;
    const res = editing.id
      ? await supabase.from("seo_backlinks").update(payload).eq("id", editing.id)
      : await supabase.from("seo_backlinks").insert({ ...payload, created_by: await currentUserId() });
    if (res.error) return toast.error(res.error.message);
    toast.success("Saved");
    setEditing(null);
    load();
  };

  const remove = async (r: Backlink) => {
    if (!r.id || !window.confirm(`Delete ${r.referring_domain}?`)) return;
    const { error } = await supabase.from("seo_backlinks").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    load();
  };

  if (missing) return <SetupNotice />;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        Only mark a link <strong>live</strong> after you have opened the linking page and seen the link. Directory forms, outreach emails and approvals are <strong>pending</strong> until the other site confirms. No paid, automated or fake links.
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {["all", ...STATUSES].map((s) => (
          <Button key={s} size="sm" variant={filter === s ? "default" : "outline"} onClick={() => setFilter(s)}>
            {s} {s === "all" ? `(${rows.length})` : `(${counts[s] || 0})`}
          </Button>
        ))}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" disabled={!rows.length} onClick={() => downloadText("backlinks.csv", toCsv(rows as unknown as Record<string, unknown>[]))}>Export CSV</Button>
          <Button size="sm" onClick={() => setEditing(blank())}>Add</Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Referring domain</TableHead><TableHead>Type</TableHead><TableHead>Target</TableHead><TableHead>Anchor</TableHead><TableHead>Status</TableHead><TableHead>Follow-up</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-sm text-muted-foreground">Nothing here yet.</TableCell></TableRow>}
            {shown.map((r) => (
              <TableRow key={r.id}>
                <TableCell><div className="font-medium">{r.referring_domain}</div>{r.source_url && <a className="text-xs text-primary underline" href={r.source_url} target="_blank" rel="noopener noreferrer">source</a>}</TableCell>
                <TableCell className="text-xs">{r.link_type.replace("_", " ")} · {r.domain_relevance}</TableCell>
                <TableCell className="max-w-[180px] truncate text-xs">{r.target_url}</TableCell>
                <TableCell className="text-xs">{r.anchor_text || "-"}</TableCell>
                <TableCell><Badge variant="secondary">{r.status}</Badge></TableCell>
                <TableCell className={`text-xs ${r.follow_up_date && r.follow_up_date <= today && r.status !== "live" ? "font-semibold text-amber-700" : ""}`}>{r.follow_up_date || "-"}</TableCell>
                <TableCell className="space-x-2 text-right"><Button size="sm" variant="outline" onClick={() => setEditing(r)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => remove(r)}>Delete</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editing?.id ? "Edit backlink" : "Add backlink"}</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <Field label="Referring domain"><Input value={editing.referring_domain} onChange={(e) => setEditing({ ...editing, referring_domain: e.target.value })} placeholder="example.com" /></Field>
              <Field label="Source URL (page that links to you)"><Input value={editing.source_url} onChange={(e) => setEditing({ ...editing, source_url: e.target.value })} /></Field>
              <Field label="Target URL (your page)"><Input value={editing.target_url} onChange={(e) => setEditing({ ...editing, target_url: e.target.value })} /></Field>
              <Field label="Anchor text" hint="Prefer your brand name or a natural phrase. Avoid repeating exact-match keywords."><Input value={editing.anchor_text} onChange={(e) => setEditing({ ...editing, anchor_text: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Link type"><select className={selectClass} value={editing.link_type} onChange={(e) => setEditing({ ...editing, link_type: e.target.value })}>{LINK_TYPES.map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}</select></Field>
                <Field label="Domain relevance"><select className={selectClass} value={editing.domain_relevance} onChange={(e) => setEditing({ ...editing, domain_relevance: e.target.value })}>{["unknown", "high", "medium", "low"].map((t) => <option key={t}>{t}</option>)}</select></Field>
                <Field label="Status"><select className={selectClass} value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>{STATUSES.map((t) => <option key={t}>{t}</option>)}</select></Field>
                <Field label="Follow link?"><select className={selectClass} value={editing.is_follow === null ? "" : String(editing.is_follow)} onChange={(e) => setEditing({ ...editing, is_follow: e.target.value === "" ? null : e.target.value === "true" })}><option value="">Unknown</option><option value="true">dofollow</option><option value="false">nofollow</option></select></Field>
                <Field label="Date acquired"><Input type="date" value={editing.date_acquired} onChange={(e) => setEditing({ ...editing, date_acquired: e.target.value })} /></Field>
                <Field label="Follow-up date"><Input type="date" value={editing.follow_up_date} onChange={(e) => setEditing({ ...editing, follow_up_date: e.target.value })} /></Field>
              </div>
              <Field label="Notes (contact, submission details, what is pending)"><Textarea rows={3} value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} /></Field>
              <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BacklinksTab;
