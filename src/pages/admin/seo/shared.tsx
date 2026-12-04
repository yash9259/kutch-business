import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";

export const selectClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export const Field = ({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
    {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
  </div>
);

/** Length counter with a good/over colour, used for titles and meta descriptions. */
export const Counter = ({ value, min, max }: { value: string; min: number; max: number }) => {
  const n = value.length;
  const ok = n >= min && n <= max;
  return <span className={ok ? "text-emerald-600" : n === 0 ? "text-muted-foreground" : "text-amber-600"}>{n} chars (aim {min}-{max})</span>;
};

export const currentUserId = async () => (await supabase.auth.getUser()).data.user?.id ?? null;

export const isMissingTable = (message?: string) => !!message && /does not exist|schema cache|relation/i.test(message);

export const SetupNotice = () => (
  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
    The SEO tables are not in your Supabase project yet. Run <code className="rounded bg-amber-100 px-1">supabase/seo_module.sql</code> in the Supabase SQL editor, then reload this page.
  </div>
);

export const toCsv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
};

export const downloadText = (name: string, text: string, mime = "text/csv") => {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};
