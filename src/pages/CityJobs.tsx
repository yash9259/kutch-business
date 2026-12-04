import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Building2, Briefcase, Lightbulb, MapPin, Search } from "lucide-react";
import Layout from "@/components/layout/Layout";
import JobCard from "@/components/jobs/JobCard";
import Seo from "@/components/seo/Seo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import FaqSection from "@/components/seo/FaqSection";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Job } from "@/lib/mockData";
import { listApprovedJobs } from "@/lib/candidateDashboard";
import { useJobApply } from "@/hooks/use-job-apply";
import { CITY_CONTENT, findCityContent, isJobExpired } from "@/lib/siteConfig";
import { breadcrumbJsonLd, faqJsonLd, jobListJsonLd, webPageJsonLd } from "@/lib/structuredData";
import { loadPublishedPosts, type BlogPost } from "@/lib/blog";
import NotFound from "@/pages/NotFound";

/**
 * SEO landing page: /jobs-in/<city>.
 * Copy comes from src/content/cities.json (unique per city, no invented employers or vacancies).
 * Job lists only show vacancies that are still open and that really exist in the database.
 */
const CityJobs = () => {
  const { city: citySlug } = useParams();
  const city = findCityContent(citySlug);
  const { startApply, applyDialog } = useJobApply();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [posts, setPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    if (!city) return;
    let cancelled = false;
    const load = async () => {
      try {
        setIsLoading(true);
        const all = await listApprovedJobs({ keyword: "", city: "All Cities", experience: "Any Experience", category: "All Categories" });
        if (cancelled) return;
        const open = all.filter((j) => !isJobExpired(j.postedAtISO));
        setJobs(city.isDistrict ? open : open.filter((j) => j.location.toLowerCase().includes(city.name.toLowerCase())));
      } catch {
        if (!cancelled) setJobs([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    load();
    loadPublishedPosts().then((p) => !cancelled && setPosts(p));
    return () => {
      cancelled = true;
    };
  }, [city]);

  const guides = useMemo(
    () => (city ? posts.filter((p) => p.body.includes(`/jobs-in/${city.slug}`)).slice(0, 3) : []),
    [posts, city],
  );

  if (!city) return <NotFound />;

  const path = `/jobs-in/${city.slug}`;
  const nearby = city.nearby.map((slug) => CITY_CONTENT.find((c) => c.slug === slug)).filter(Boolean);
  const where = city.isDistrict ? "Kutch" : `${city.name}, Kutch`;

  return (
    <Layout>
      <Seo
        title={city.title}
        description={city.metaDescription}
        path={path}
        jsonLd={[
          webPageJsonLd({ path, name: city.title, description: city.metaDescription, type: "CollectionPage", about: where }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Jobs", path: "/jobs" },
            { name: city.h1, path },
          ]),
          jobListJsonLd(city.h1, jobs),
          faqJsonLd(city.faqs),
        ]}
      />

      <section className="container max-w-4xl py-10 sm:py-14">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Jobs", path: "/jobs" }, { name: city.h1, path }]} />

        <h1 className="mb-4 text-3xl font-black tracking-tight text-foreground sm:text-4xl">{city.h1}</h1>
        {city.intro.map((para) => (
          <p key={para.slice(0, 24)} className="mb-4 leading-relaxed text-muted-foreground">{para}</p>
        ))}

        <div className="mb-10 mt-6 flex flex-wrap gap-3">
          <Button asChild><Link to="/jobs"><Search className="mr-1.5 h-4 w-4" />Browse all jobs in Kutch</Link></Button>
          <Button asChild variant="outline"><Link to="/post-job"><Building2 className="mr-1.5 h-4 w-4" />Hiring in {city.name}? Post a job</Link></Button>
        </div>

        <h2 className="mb-4 text-2xl font-bold text-foreground">Current job openings in {city.name}</h2>
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
        ) : jobs.length ? (
          <div className="space-y-4">
            {jobs.map((job) => (
              <JobCard
                key={job.id}
                job={job}
                onApply={() => startApply({ id: job.id, position: job.position, companyName: job.companyName, interviewContact: job.interviewContact })}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-8">
            <p className="mb-1 font-semibold text-foreground">No open jobs in {city.name} right now</p>
            <p className="mb-4 text-sm text-muted-foreground">
              We only show vacancies that employers have actually posted. New openings appear here as soon as they are listed. In the meantime you can:
            </p>
            <ul className="mb-5 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li><Link className="text-primary underline" to="/jobs">Browse all current jobs in Kutch</Link></li>
              {nearby.slice(0, 3).map((c) => (
                <li key={c!.slug}><Link className="text-primary underline" to={`/jobs-in/${c!.slug}`}>See jobs in {c!.name}</Link></li>
              ))}
              <li><Link className="text-primary underline" to="/post-job">Post a job if you are an employer</Link></li>
            </ul>
          </div>
        )}

        <h2 className="mb-2 mt-12 text-2xl font-bold text-foreground">Industries hiring in {city.name}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {city.industries.map((i) => (
            <div key={i.name} className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-1 flex items-center gap-2 font-semibold text-foreground"><Briefcase className="h-4 w-4 text-primary" />{i.name}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{i.note}</p>
            </div>
          ))}
        </div>

        <h2 className="mb-3 mt-12 text-2xl font-bold text-foreground">Popular job roles in {city.name}</h2>
        <div className="flex flex-wrap gap-2">
          {city.roles.map((r) => (
            <Link
              key={r.label}
              to={`/jobs?keyword=${encodeURIComponent(r.keyword)}`}
              className="inline-flex items-center rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:border-primary/40 hover:text-primary transition-colors"
            >
              {r.label} jobs
            </Link>
          ))}
        </div>

        <h2 className="mb-3 mt-12 text-2xl font-bold text-foreground">Tips for job seekers in {city.name}</h2>
        <ul className="space-y-2">
          {city.tips.map((t) => (
            <li key={t} className="flex gap-2 text-muted-foreground"><Lightbulb className="mt-1 h-4 w-4 shrink-0 text-primary" /><span>{t}</span></li>
          ))}
        </ul>

        <div className="mt-12 rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-2 text-xl font-bold text-foreground">Hiring in {city.name}?</h2>
          <p className="mb-4 text-sm leading-relaxed text-muted-foreground">{city.employerNote}</p>
          <Button asChild><Link to="/post-job">Post a job on Kutch Business</Link></Button>
        </div>

        {guides.length > 0 && (
          <>
            <h2 className="mb-3 mt-12 text-2xl font-bold text-foreground">Guides for job seekers in {city.isDistrict ? "Kutch" : city.name}</h2>
            <ul className="space-y-2">
              {guides.map((g) => (
                <li key={g.slug}><Link className="text-primary underline underline-offset-2" to={`/blog/${g.slug}`}>{g.title}</Link></li>
              ))}
            </ul>
          </>
        )}

        <h2 className="mb-3 mt-12 text-lg font-bold text-foreground">{city.isDistrict ? "Jobs by town in Kutch" : "Jobs in nearby places"}</h2>
        <div className="flex flex-wrap gap-2">
          {nearby.map((c) => (
            <Link
              key={c!.slug}
              to={`/jobs-in/${c!.slug}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:border-primary/40 hover:text-primary transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" />Jobs in {c!.name}
            </Link>
          ))}
        </div>
      </section>

      <FaqSection title={`Jobs in ${city.name}: FAQs`} faqs={city.faqs} />
      {applyDialog}
    </Layout>
  );
};

export default CityJobs;
