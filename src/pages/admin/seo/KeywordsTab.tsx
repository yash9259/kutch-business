import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import keywordMap from "@/content/keywordMap.json";
import { downloadText, toCsv } from "./shared";

interface Page { url: string; type: string; primary: string; secondary: string[]; longTail: string[]; intent: string; searchVolume: string }

const KeywordsTab = () => {
  const { pages, unassigned } = keywordMap as { pages: Page[]; unassigned: { keyword: string; note: string }[] };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <p className="max-w-2xl">One primary keyword per URL, and no phrase shared by two URLs. Search volume is <strong>unverified</strong> everywhere: no keyword tool data was used, so no numbers are shown. Regenerate with <code>npm run seo:docs</code> after editing city or blog content.</p>
        <Button size="sm" variant="outline" onClick={() => downloadText("keyword-map.csv", toCsv(pages.map((p) => ({ url: p.url, type: p.type, primary: p.primary, secondary: p.secondary.join("; "), long_tail: p.longTail.join("; "), intent: p.intent, volume: p.searchVolume }))))}>Export CSV</Button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader><TableRow><TableHead>URL</TableHead><TableHead>Primary</TableHead><TableHead>Secondary and long-tail</TableHead><TableHead>Intent</TableHead><TableHead>Volume</TableHead></TableRow></TableHeader>
          <TableBody>
            {pages.map((p) => (
              <TableRow key={p.url}>
                <TableCell className="text-xs font-medium">{p.url}</TableCell>
                <TableCell className="text-sm">{p.primary}</TableCell>
                <TableCell className="max-w-md text-xs text-muted-foreground">{[...p.secondary, ...p.longTail].join(" · ") || "-"}</TableCell>
                <TableCell className="text-xs">{p.intent}</TableCell>
                <TableCell className="text-xs">{p.searchVolume}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="mb-1 font-semibold">Keywords deliberately not mapped</p>
        <ul className="list-disc space-y-1 pl-5">{unassigned.map((u) => <li key={u.keyword}><strong>{u.keyword}</strong>: {u.note}</li>)}</ul>
      </div>
    </div>
  );
};

export default KeywordsTab;
