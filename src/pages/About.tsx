import { Link } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import Seo from "@/components/seo/Seo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import FaqSection from "@/components/seo/FaqSection";
import { Button } from "@/components/ui/button";
import about from "@/content/about.json";
import { CITY_CONTENT } from "@/lib/siteConfig";
import { breadcrumbJsonLd, faqJsonLd, webPageJsonLd } from "@/lib/structuredData";

const About = () => {
  const crumbs = [{ name: "Home", path: "/" }, { name: "About Us", path: "/about" }];
  return (
    <Layout>
      <Seo
        title={about.title}
        description={about.metaDescription}
        path="/about"
        jsonLd={[
          webPageJsonLd({ path: "/about", name: about.title, description: about.metaDescription, type: "AboutPage" }),
          breadcrumbJsonLd(crumbs),
          faqJsonLd(about.faqs),
        ]}
      />
      <section className="container max-w-3xl py-10 sm:py-14">
        <Breadcrumbs items={crumbs} />
        <h1 className="mb-4 text-3xl font-black tracking-tight text-foreground sm:text-4xl">{about.h1}</h1>
        {about.intro.map((t) => <p key={t.slice(0, 20)} className="mb-4 leading-relaxed text-muted-foreground">{t}</p>)}

        {about.sections.map((s) => (
          <div key={s.h} className="mt-8">
            <h2 className="mb-3 text-2xl font-bold text-foreground">{s.h}</h2>
            {s.p?.map((t) => <p key={t.slice(0, 20)} className="mb-3 leading-relaxed text-muted-foreground">{t}</p>)}
            {s.list && <ul className="list-disc space-y-1.5 pl-6 text-muted-foreground">{s.list.map((i) => <li key={i}>{i}</li>)}</ul>}
          </div>
        ))}

        <div className="mt-6 flex flex-wrap gap-2">
          {CITY_CONTENT.map((c) => (
            <Link key={c.slug} to={`/jobs-in/${c.slug}`} className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-semibold hover:border-primary/40 hover:text-primary transition-colors">
              Jobs in {c.name}
            </Link>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild><Link to="/jobs">Browse jobs</Link></Button>
          <Button asChild variant="outline"><Link to="/post-job">Post a job</Link></Button>
          <Button asChild variant="outline"><Link to="/blog">Read our guides</Link></Button>
        </div>
      </section>
      <FaqSection title="About Kutch Business: FAQs" faqs={about.faqs} />
    </Layout>
  );
};

export default About;
