import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Search, MapPin, Briefcase, GraduationCap, Clock, IndianRupee, Phone, MessageCircle, Users,
} from "lucide-react";
import Seo from "@/components/seo/Seo";
import { breadcrumbJsonLd } from "@/lib/structuredData";
import {
  SEEKER_CATEGORIES,
  SEEKER_CITIES,
  SEEKER_EXPERIENCE,
  listJobSeekers,
  seekerRequestContactLink,
  seekerWhatsAppLink,
  type JobSeeker,
} from "@/lib/jobSeekers";

const ITEMS_PER_PAGE = 10;

const SeekerCard = ({ seeker }: { seeker: JobSeeker }) => {
  const whatsapp = seekerWhatsAppLink(seeker);
  const skills = (seeker.skills || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6);

  return (
    <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border/70 shadow-sm hover:border-primary/30 hover:shadow-md transition-all">
      <div className="flex flex-col sm:flex-row sm:justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div>
            <h3 className="text-lg font-bold text-foreground truncate">{seeker.fullName}</h3>
            <p className="text-sm font-semibold text-primary">Looking for: {seeker.desiredJob}</p>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{seeker.city}</span>
            {seeker.experience && <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{seeker.experience}</span>}
            {seeker.qualification && <span className="inline-flex items-center gap-1"><GraduationCap className="h-3.5 w-3.5" />{seeker.qualification}</span>}
            {seeker.jobType && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{seeker.jobType}</span>}
            {seeker.expectedSalary && <span className="inline-flex items-center gap-1"><IndianRupee className="h-3.5 w-3.5" />{seeker.expectedSalary} / month</span>}
            {seeker.age && <span>{seeker.age} yrs{seeker.gender ? `, ${seeker.gender}` : ""}</span>}
          </div>

          {skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {skills.map((s) => <Badge key={s} variant="secondary" className="font-medium">{s}</Badge>)}
            </div>
          )}

          {seeker.about && <p className="text-sm text-muted-foreground line-clamp-2">{seeker.about}</p>}
        </div>

        <div className="flex sm:flex-col gap-2 shrink-0 sm:w-44">
          {seeker.mobile && whatsapp ? (
            <>
              <Button asChild className="flex-1">
                <a href={`tel:+91${seeker.mobile}`}><Phone className="h-4 w-4 mr-2" />Call {seeker.mobile}</a>
              </Button>
              <Button asChild variant="outline" className="flex-1">
                <a href={whatsapp} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4 mr-2" />WhatsApp</a>
              </Button>
            </>
          ) : (
            <Button asChild className="flex-1">
              <a href={seekerRequestContactLink(seeker)} target="_blank" rel="noreferrer">
                <MessageCircle className="h-4 w-4 mr-2" />Get Contact
              </a>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

const FindCandidates = () => {
  const [keyword, setKeyword] = useState("");
  const [debounced, setDebounced] = useState("");
  const [city, setCity] = useState("All Cities");
  const [category, setCategory] = useState("All Categories");
  const [experience, setExperience] = useState("Any Experience");
  const [page, setPage] = useState(1);
  const [seekers, setSeekers] = useState<JobSeeker[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(keyword), 350);
    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    listJobSeekers({ keyword: debounced, city, category, experience })
      .then((rows) => { if (!cancelled) { setSeekers(rows); setPage(1); } })
      .catch((error) => { if (!cancelled) toast.error(error instanceof Error ? error.message : "Failed to load profiles"); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [debounced, city, category, experience]);

  const totalPages = Math.ceil(seekers.length / ITEMS_PER_PAGE);
  const paginated = seekers.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  return (
    <Layout>
      <Seo
        title="Find Candidates in Kutch - Hire Job Seekers Near You"
        description="Search job seeker profiles in Bhuj, Gandhidham, Anjar, Mundra and across Kutch. Filter by job, city, skills and experience and contact candidates directly."
        path="/find-candidates"
        jsonLd={[breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Find Candidates", path: "/find-candidates" }])]}
      />

      <section className="relative overflow-hidden bg-gradient-to-br from-primary/5 via-background to-primary/10 border-b border-border/80 py-14 sm:py-16">
        <div className="container relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">Find Candidates</h1>
              <p className="text-sm font-semibold text-muted-foreground max-w-md">
                Search people in Kutch who are looking for work and contact them directly.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm font-bold text-primary shrink-0 self-start sm:self-auto">
              <Users className="h-4 w-4" />
              <span>{seekers.length} Profiles</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container pb-24">
        <div className="relative z-20 -mt-8 mb-10">
          <div className="bg-card p-4 sm:p-5 rounded-xl shadow-card space-y-3 sm:space-y-0 sm:flex sm:gap-3 sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search job, skill or name..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="pl-9 h-11"
              />
            </div>
            <Select value={city} onValueChange={setCity}>
              <SelectTrigger className="w-full sm:w-40 h-11"><SelectValue placeholder="City" /></SelectTrigger>
              <SelectContent>
                {["All Cities", ...SEEKER_CITIES].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full sm:w-48 h-11"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                {["All Categories", ...SEEKER_CATEGORIES].map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={experience} onValueChange={setExperience}>
              <SelectTrigger className="w-full sm:w-44 h-11"><SelectValue placeholder="Experience" /></SelectTrigger>
              <SelectContent>
                {["Any Experience", ...SEEKER_EXPERIENCE].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-4">
          {isLoading ? (
            [...Array(4)].map((_, i) => <Skeleton key={i} className="h-[130px] rounded-xl" />)
          ) : paginated.length === 0 ? (
            <div className="text-center py-20 rounded-2xl border border-dashed border-border bg-surface text-muted-foreground space-y-4">
              <Users className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <div>
                <p className="font-bold text-foreground text-lg">No profiles found</p>
                <p className="text-xs max-w-xs mx-auto mt-1">Try a different keyword or clear the filters.</p>
              </div>
            </div>
          ) : (
            paginated.map((s) => <SeekerCard key={s.id} seeker={s} />)
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3 mt-10">
            <Button variant="outline" disabled={page <= 1} onClick={() => { setPage((p) => p - 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Previous
            </Button>
            <span className="text-sm font-bold text-muted-foreground tabular-nums">
              Page {page} of {totalPages}
            </span>
            <Button variant="outline" disabled={page >= totalPages} onClick={() => { setPage((p) => p + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Next
            </Button>
          </div>
        )}

        <div className="mt-14 rounded-2xl border border-border bg-card p-6 sm:p-8 text-center">
          <h2 className="text-lg font-bold text-foreground mb-1">Need a job yourself?</h2>
          <p className="text-sm text-muted-foreground mb-4">Apply to any job. Your details are saved as a profile so other employers can find you too.</p>
          <Button asChild>
            <Link to="/jobs"><Briefcase className="h-4 w-4 mr-2" />Browse &amp; Apply for Jobs</Link>
          </Button>
        </div>
      </div>
    </Layout>
  );
};

export default FindCandidates;
