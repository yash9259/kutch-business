import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { CITY_CONTENT, JOB_VALID_DAYS } from "@/lib/siteConfig";
import { plainText } from "@/lib/blog";
import { supabase } from "@/lib/supabase";
import { Field, currentUserId } from "./shared";

interface SeoSettings { jobValidDays: number; excludePaths: string[]; includeBlog: boolean }
const DEFAULTS: SeoSettings = { jobValidDays: JOB_VALID_DAYS, excludePaths: [], includeBlog: true };

const env = import.meta.env as Record<string, string | undefined>;
const integrations: [string, string | undefined, string][] = [
  ["Google Tag Manager", env.VITE_GTM_ID, "VITE_GTM_ID"],
  ["Google Analytics 4", env.VITE_GA_MEASUREMENT_ID, "VITE_GA_MEASUREMENT_ID"],
  ["Microsoft Clarity", env.VITE_CLARITY_ID, "VITE_CLARITY_ID"],
];

const OverviewTab = () => {
  const [settings, setSettings] = useState<SeoSettings>(DEFAULTS);
  const [excludeText, setExcludeText] = useState("");
  const [jobCounts, setJobCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    supabase.from("site_settings").select("setting_value").eq("setting_key", "seo").maybeSingle().then(({ data }) => {
      if (data?.setting_value) {
        const v = { ...DEFAULTS, ...(data.setting_value as Partial<SeoSettings>) };
        setSettings(v);
        setExcludeText(v.excludePaths.join("\n"));
      }
    });
    supabase.from("job_posts").select("location, created_at").eq("status", "approved").then(({ data }) => {
      if (!data) return;
      const cutoff = Date.now() - JOB_VALID_DAYS * 864e5;
      const counts: Record<string, number> = {};
      CITY_CONTENT.forEach((c) => {
        counts[c.slug] = data.filter((j: any) => new Date(j.created_at).getTime() >= cutoff && (c.isDistrict || j.location.toLowerCase().includes(c.name.toLowerCase()))).length;
      });
      setJobCounts(counts);
    });
  }, []);

  const save = async () => {
    const value: SeoSettings = {
      jobValidDays: Math.min(180, Math.max(7, Number(settings.jobValidDays) || JOB_VALID_DAYS)),
      excludePaths: excludeText.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("/")),
      includeBlog: settings.includeBlog,
    };
    const { error } = await supabase.from("site_settings").upsert({ setting_key: "seo", setting_value: value, updated_by: await currentUserId() }, { onConflict: "setting_key" });
    if (error) return toast.error(error.message);
    toast.success("Sitemap settings saved. They apply on the next deploy.");
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Location landing pages</h2>
        <p className="text-sm text-muted-foreground">Each page has its own written content (industries, roles, tips, FAQs). Edit the copy in <code>src/content/cities.json</code>. Live-job counts below are real rows from your database (open jobs only), not estimates.</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <Table>
            <TableHeader><TableRow><TableHead>Page</TableHead><TableHead>Words of unique copy</TableHead><TableHead>Open jobs</TableHead><TableHead>Primary keyword</TableHead></TableRow></TableHeader>
            <TableBody>
              {CITY_CONTENT.map((c) => (
                <TableRow key={c.slug}>
                  <TableCell><Link className="text-primary underline" to={`/jobs-in/${c.slug}`} target="_blank">/jobs-in/{c.slug}</Link></TableCell>
                  <TableCell className="text-sm">{plainText([...c.intro, ...c.industries.map((i) => i.note), ...c.tips, ...c.faqs.map((f) => f.a)].join(" ")).split(" ").length}</TableCell>
                  <TableCell className="text-sm">{jobCounts ? jobCounts[c.slug] : "..."}</TableCell>
                  <TableCell className="text-xs">{c.primaryKeyword}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Sitemap settings</h2>
        <p className="text-sm text-muted-foreground">The sitemap is generated on every deploy (and by the scheduled rebuild) from live data. Expired jobs are left out automatically.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Days a job counts as open" hint="After this many days a job drops out of the sitemap and loses JobPosting markup. The site code uses 45 unless you change JOB_VALID_DAYS in siteConfig.ts, so keep both in step.">
            <Input type="number" min={7} max={180} value={settings.jobValidDays} onChange={(e) => setSettings({ ...settings, jobValidDays: Number(e.target.value) })} />
          </Field>
          <label className="flex items-center gap-2 self-end text-sm"><Switch checked={settings.includeBlog} onCheckedChange={(v) => setSettings({ ...settings, includeBlog: v })} />Include blog in sitemap</label>
        </div>
        <Field label="Paths to exclude from the sitemap (one per line)">
          <Textarea rows={3} value={excludeText} onChange={(e) => setExcludeText(e.target.value)} placeholder="/find-candidates" />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save}>Save sitemap settings</Button>
          <Button variant="outline" asChild><a href="/sitemap.xml" target="_blank" rel="noopener noreferrer">Open sitemap.xml</a></Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Analytics and webmaster tools</h2>
        <p className="text-sm text-muted-foreground">Nothing is tracked until you add the IDs. This site never shows made-up traffic: real numbers live in Search Console and GA4. Setup steps are in <code>docs/GOOGLE_SETUP_GUIDE.md</code>.</p>
        <ul className="space-y-1.5 text-sm">
          {integrations.map(([name, value, key]) => (
            <li key={name}>{value ? "✓" : "•"} {name}: {value ? "configured" : <>not configured (set <code>{key}</code> and redeploy)</>}</li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default OverviewTab;
