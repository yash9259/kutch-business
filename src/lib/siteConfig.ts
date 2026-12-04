import citiesData from "@/content/cities.json";
import faqsData from "@/content/faqs.json";

// Single source of truth for brand / contact / SEO constants.
// Used by the React app AND mirrored in scripts/generate-seo.mjs (keep both in sync).

// Candidate login / register / dashboard are hidden for now.
// Set to true to bring them all back (links, pages and the one-tap apply for logged-in candidates).
export const CANDIDATE_ACCOUNTS_ENABLED = false;

export const SITE = {
  name: "Kutch Business",
  legalName: "Kutch Business",
  url: "https://www.kutchbusiness.com",
  logo: "https://www.kutchbusiness.com/logo.png",
  tagline: "Jobs & hiring in Kutch, Gujarat",
  description:
    "Kutch Business is a local job portal for Kutch, Gujarat. Browse verified jobs in Bhuj, Gandhidham, Anjar, Mundra and across Kutch, or post a job and hire faster.",
  // WhatsApp / phone (international format, digits only)
  whatsappNumber: "918780254591",
  phoneDisplay: "+91 87802 54591",
  email: "kutchbusiness1@gmail.com",
  region: "Gujarat",
  country: "IN",
  locale: "en_IN",
  ogImage: "https://www.kutchbusiness.com/og-default.png",
  sameAs: [
    "https://www.facebook.com/share/16GoJDMm55/",
    "https://www.instagram.com/harekrishnajobplacement",
    "https://www.linkedin.com/in/hare-krishna-job-placement-a2066435a",
  ],
} as const;

export const absoluteUrl = (path = "/") =>
  `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`;

// Cities that get their own SEO landing page: /jobs-in/<slug>
export interface CityLanding {
  slug: string;
  name: string;
  blurb: string;
}

export const CITY_LANDINGS: CityLanding[] = (citiesData as CityContent[])
  // The district page (/jobs-in/kutch) is listed last in the "by city" chips.
  .map((c) => ({ slug: c.slug, name: c.name, blurb: c.blurb }));

export interface CityContent extends CityLanding {
  isDistrict?: boolean;
  nearby: string[];
  title: string;
  metaDescription: string;
  h1: string;
  intro: string[];
  industries: { name: string; note: string }[];
  roles: { label: string; keyword: string }[];
  tips: string[];
  employerNote: string;
  faqs: { q: string; a: string }[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  longTail: string[];
}

export const CITY_CONTENT = citiesData as CityContent[];

export const findCity = (slug?: string) =>
  CITY_LANDINGS.find((c) => c.slug === (slug || "").toLowerCase());

export const findCityContent = (slug?: string) =>
  CITY_CONTENT.find((c) => c.slug === (slug || "").toLowerCase());

/** Jobs are treated as open for this many days after posting (JobPosting validThrough + sitemap). Mirrored in scripts/generate-seo.mjs. */
export const JOB_VALID_DAYS = 45;

export const jobValidThrough = (postedISO: string) =>
  new Date(new Date(postedISO).getTime() + JOB_VALID_DAYS * 24 * 60 * 60 * 1000);

export const isJobExpired = (postedISO?: string, now = Date.now()) =>
  !!postedISO && jobValidThrough(postedISO).getTime() < now;

// FAQs are shown on-page AND emitted as FAQPage JSON-LD (answer-engine friendly).
export interface FaqItem {
  q: string;
  a: string;
}

// Shared with scripts/generate-seo.mjs through src/content/faqs.json, so page text and prerendered JSON-LD never disagree.
export const HOME_FAQS: FaqItem[] = faqsData.home;
export const POST_JOB_FAQS: FaqItem[] = faqsData.postJob;
export const JOBS_FAQS: FaqItem[] = faqsData.jobs;
