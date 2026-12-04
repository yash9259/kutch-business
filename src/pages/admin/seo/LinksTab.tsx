import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadInternalLinkRules, type InternalLinkRule } from "@/lib/seo/overrides";
import { supabase } from "@/lib/supabase";
import { SetupNotice, isMissingTable } from "./shared";

/** Admin-managed anchor-text rules. The first plain mention of the anchor in each blog article becomes a link. */
const LinksTab = () => {
  const [rules, setRules] = useState<(InternalLinkRule & { note?: string })[]>([]);
  const [missing, setMissing] = useState(false);
  const [anchor, setAnchor] = useState("");
  const [target, setTarget] = useState("/jobs-in/bhuj");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("seo_internal_links").select("*").order("created_at", { ascending: false });
    if (error) {
      setMissing(isMissingTable(error.message));
      if (!isMissingTable(error.message)) toast.error(error.message);
      return;
    }
    setMissing(false);
    setRules((data || []) as InternalLinkRule[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    if (!anchor.trim() || !target.startsWith("/")) return toast.error("Enter anchor text and a target path that starts with /");
    const { error } = await supabase.from("seo_internal_links").insert({ anchor_text: anchor.trim(), target_path: target.trim(), source_scope: "blog" });
    if (error) return toast.error(error.message);
    setAnchor("");
    await loadInternalLinkRules(true);
    load();
  };

  const toggle = async (r: InternalLinkRule, v: boolean) => {
    const { error } = await supabase.from("seo_internal_links").update({ is_active: v }).eq("id", r.id);
    if (error) return toast.error(error.message);
    await loadInternalLinkRules(true);
    load();
  };

  const remove = async (r: InternalLinkRule) => {
    const { error } = await supabase.from("seo_internal_links").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    await loadInternalLinkRules(true);
    load();
  };

  if (missing) return <SetupNotice />;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <p className="mb-1 font-semibold text-foreground">How the link structure works</p>
        <p>Home → city pages → live job listings → job pages. Blog articles → city pages → jobs. City pages → nearby cities. Job pages → their city page. Rules below add extra natural links inside blog text: the first plain mention of the anchor is linked, once per target per article, and never inside headings or existing links.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-xs" placeholder="Anchor text, e.g. jobs in Bhuj" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        <Input className="max-w-xs" placeholder="/jobs-in/bhuj" value={target} onChange={(e) => setTarget(e.target.value)} />
        <Button onClick={add}>Add rule</Button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader><TableRow><TableHead>Anchor text</TableHead><TableHead>Target</TableHead><TableHead>Active</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {rules.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground">No rules yet.</TableCell></TableRow>}
            {rules.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.anchor_text}</TableCell>
                <TableCell className="text-xs">{r.target_path}</TableCell>
                <TableCell><Switch checked={r.is_active} onCheckedChange={(v) => toggle(r, v)} /></TableCell>
                <TableCell className="text-right"><Button size="sm" variant="ghost" onClick={() => remove(r)}>Delete</Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default LinksTab;
