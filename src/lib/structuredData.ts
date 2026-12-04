import type { Job } from "@/lib/mockData";
import { SITE, absoluteUrl, jobValidThrough, isJobExpired, type FaqItem } from "@/lib/siteConfig";
import type { BlogPost } from "@/lib/blog";
import { plainText } from "@/lib/blog";

type JsonLd = Record<string, unknown>;

export const organizationJsonLd = (): JsonLd => ({
  "@context": "https://schema.org",
  "@type": ["Organization", "EmploymentAgency"],
  "@id": `${SITE.url}/#organization`,
  name: SITE.name,
  url: SITE.url,
  logo: SITE.logo,
  image: SITE.logo,
  description: SITE.description,
  email: SITE.email,
  telephone: `+${SITE.whatsappNumber}`,
  areaServed: { "@type": "AdministrativeArea", name: "Kutch, Gujarat, India" },
  address: { "@type": "PostalAddress", addressRegion: SITE.region, addressCountry: SITE.country },
  sameAs: SITE.sameAs,
  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: `+${SITE.whatsappNumber}`,
      contactType: "customer support",
      availableLanguage: ["English", "Hindi", "Gujarati"],
      areaServed: SITE.country,
    },
  ],
});

export const websiteJsonLd = (): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE.url}/#website`,
  url: SITE.url,
  name: SITE.name,
  inLanguage: "en-IN",
  publisher: { "@id": `${SITE.url}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/jobs?keyword={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
});

export const breadcrumbJsonLd = (items: { name: string; path: string }[]): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path),
  })),
});

export const faqJsonLd = (faqs: FaqItem[]): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

export const jobListJsonLd = (name: string, jobs: Pick<Job, "id" | "position">[]): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  name,
  itemListElement: jobs.slice(0, 50).map((job, index) => ({
    "@type": "ListItem",
    position: index + 1,
    url: absoluteUrl(`/jobs/${job.id}`),
    name: job.position,
  })),
});

const toEmploymentType = (jobTime: string): string[] => {
  const t = jobTime.toLowerCase();
  const types: string[] = [];
  if (t.includes("part")) types.push("PART_TIME");
  if (t.includes("contract")) types.push("CONTRACTOR");
  if (t.includes("intern")) types.push("INTERN");
  if (t.includes("temp")) types.push("TEMPORARY");
  if (!types.length) types.push("FULL_TIME");
  return types;
};

const parseAmounts = (salary: string): number[] =>
  (salary.match(/\d[\d,]*(?:\.\d+)?/g) || [])
    .map((n) => Number.parseFloat(n.replace(/,/g, "")))
    .filter((n) => Number.isFinite(n) && n > 0);

const KNOWN_GUJARAT = ["bhuj", "gandhidham", "adipur", "anjar", "mundra", "mandvi", "bhachau", "rapar", "kutch", "kachchh", "ahmedabad", "gandhinagar", "rajkot", "surat", "vadodara"];

export const jobPostingJsonLd = (job: Job): JsonLd => {
  const posted = job.postedAtISO || (job.postedAt ? `${job.postedAt}T00:00:00Z` : new Date().toISOString());
  const validThrough = jobValidThrough(posted).toISOString();
  const amounts = parseAmounts(job.salaryRange || "");

  const description = [
    job.description || job.responsibilities,
    job.responsibilities && job.responsibilities !== job.description ? `Responsibilities: ${job.responsibilities}` : "",
    `Vacancies: ${job.vacancy}.`,
    job.experience ? `Experience: ${job.experience}.` : "",
    job.qualification && job.qualification !== "Not specified" ? `Qualification: ${job.qualification}.` : "",
    job.gender && job.gender !== "Any" ? `Preferred gender: ${job.gender}.` : "",
    job.jobTime ? `Timings: ${job.jobTime}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const inGujarat = KNOWN_GUJARAT.some((c) => job.location.toLowerCase().includes(c));

  const ld: JsonLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.position,
    description: `<p>${description.replace(/</g, "&lt;")}</p>`,
    datePosted: posted,
    validThrough,
    employmentType: toEmploymentType(job.jobTime || ""),
    directApply: false,
    totalJobOpenings: job.vacancy,
    identifier: { "@type": "PropertyValue", name: job.companyName, value: job.id },
    url: absoluteUrl(`/jobs/${job.id}`),
    hiringOrganization: { "@type": "Organization", name: job.companyName },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location,
        ...(inGujarat ? { addressRegion: SITE.region } : {}),
        addressCountry: SITE.country,
      },
    },
  };

  if (job.experience) ld.experienceRequirements = job.experience;
  if (job.qualification && job.qualification !== "Not specified") ld.educationRequirements = job.qualification;
  if (job.skills?.length) ld.skills = job.skills.join(", ");
  if (job.industry && job.industry !== "General") ld.industry = job.industry;

  if (amounts.length) {
    ld.baseSalary = {
      "@type": "MonetaryAmount",
      currency: "INR",
      value: {
        "@type": "QuantitativeValue",
        ...(amounts.length > 1
          ? { minValue: Math.min(...amounts), maxValue: Math.max(...amounts) }
          : { value: amounts[0] }),
        unitText: "MONTH",
      },
    };
  }

  return ld;
};

/** Expired jobs must not carry JobPosting markup (Google treats it as stale). */
export const jobPostingJsonLdIfActive = (job: Job): JsonLd | null =>
  isJobExpired(job.postedAtISO) ? null : jobPostingJsonLd(job);

export const webPageJsonLd = (opts: { path: string; name: string; description: string; type?: string; about?: string }): JsonLd => ({
  "@context": "https://schema.org",
  "@type": opts.type || "WebPage",
  "@id": `${absoluteUrl(opts.path)}#webpage`,
  url: absoluteUrl(opts.path),
  name: opts.name,
  description: opts.description,
  inLanguage: "en-IN",
  isPartOf: { "@id": `${SITE.url}/#website` },
  publisher: { "@id": `${SITE.url}/#organization` },
  ...(opts.about ? { about: { "@type": "Place", name: opts.about } } : {}),
});

export const blogJsonLd = (posts: Pick<BlogPost, "slug" | "title">[]): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "Blog",
  "@id": `${SITE.url}/blog#blog`,
  url: absoluteUrl("/blog"),
  name: "Kutch Business Blog: job search and hiring guides",
  inLanguage: "en-IN",
  publisher: { "@id": `${SITE.url}/#organization` },
  blogPost: posts.slice(0, 20).map((p) => ({ "@type": "BlogPosting", headline: p.title, url: absoluteUrl(`/blog/${p.slug}`) })),
});

/** Editorial posts are credited to the organization; a Person is used only when an admin types a personal author name. */
export const articleJsonLd = (post: BlogPost): JsonLd => {
  const isOrgAuthor = /editorial team|kutch business/i.test(post.author);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${absoluteUrl(`/blog/${post.slug}`)}#article`,
    headline: post.title.slice(0, 110),
    description: post.metaDescription,
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    image: [post.featuredImage || SITE.ogImage],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: "en-IN",
    articleSection: post.category,
    keywords: [post.focusKeyword, ...post.tags].filter(Boolean).join(", "),
    wordCount: plainText(post.body).split(" ").length,
    author: isOrgAuthor
      ? { "@type": "Organization", name: SITE.name, url: SITE.url }
      : { "@type": "Person", name: post.author },
    publisher: { "@id": `${SITE.url}/#organization` },
  };
};
