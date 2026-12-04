import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  adminDeleteSeeker,
  adminGetContactOpen,
  adminListSeekers,
  adminSetContactOpen,
  adminSetSeekerActive,
  type AdminSeekerRow,
} from "@/lib/jobSeekers";

const SeekerManagement = () => {
  const [rows, setRows] = useState<AdminSeekerRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [contactOpen, setContactOpen] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const load = async () => {
    try {
      const [list, open] = await Promise.all([adminListSeekers(), adminGetContactOpen()]);
      setRows(list);
      setContactOpen(open);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load job seekers");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    if (!k) return rows;
    return rows.filter((r) =>
      [r.fullName, r.mobile, r.city, r.desiredJob, r.category || ""].some((v) => v.toLowerCase().includes(k)),
    );
  }, [rows, keyword]);

  const toggleContact = async (open: boolean) => {
    try {
      setSwitching(true);
      await adminSetContactOpen(open);
      setContactOpen(open);
      toast.success(open ? "Contact numbers are now visible to employers" : "Contact numbers are now hidden");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to change setting");
    } finally {
      setSwitching(false);
    }
  };

  const toggleActive = async (row: AdminSeekerRow) => {
    try {
      setBusyId(row.id);
      await adminSetSeekerActive(row.id, !row.isActive);
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, isActive: !r.isActive } : r)));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update failed");
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (row: AdminSeekerRow) => {
    if (!window.confirm(`Delete the profile of ${row.fullName}? This cannot be undone.`)) return;
    try {
      setBusyId(row.id);
      await adminDeleteSeeker(row.id);
      setRows((prev) => prev.filter((r) => r.id !== row.id));
      toast.success("Profile deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Job Seekers</h1>
        <p className="text-sm text-muted-foreground">Profiles are saved when candidates apply for a job, and searched on /find-candidates.</p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:p-5">
        <div>
          <p className="font-semibold text-foreground">Show contact numbers to employers</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {contactOpen
              ? "ON: employers can call / WhatsApp candidates directly (free period)."
              : "OFF: numbers are hidden. Employers must request the contact from Kutch Business on WhatsApp (payment mode)."}
          </p>
        </div>
        <Switch checked={contactOpen} disabled={switching || isLoading} onCheckedChange={toggleContact} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <Input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Search name, mobile, city or job..."
          className="max-w-sm h-10"
        />
        <span className="text-sm text-muted-foreground shrink-0">{filtered.length} of {rows.length}</span>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
        ) : filtered.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-12">No job seeker profiles yet.</p>
        ) : (
          filtered.map((row) => (
            <div key={row.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
              <div className="min-w-0">
                <p className="font-semibold text-foreground truncate">
                  {row.fullName} <span className="text-muted-foreground font-normal">- {row.mobile}</span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {row.desiredJob} · {row.city}
                  {row.experience ? ` · ${row.experience}` : ""}
                  {row.qualification ? ` · ${row.qualification}` : ""}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(row.createdAt).toLocaleDateString("en-IN")} · {row.isActive ? "Visible" : "Hidden from search"}
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => toggleActive(row)}>
                  {row.isActive ? "Hide" : "Show"}
                </Button>
                <Button size="sm" variant="destructive" disabled={busyId === row.id} onClick={() => remove(row)}>
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default SeekerManagement;
