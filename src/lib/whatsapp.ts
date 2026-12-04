import { SITE } from "@/lib/siteConfig";

export interface JobWhatsAppDetails {
  jobId?: string;
  status?: "pending" | "approved";
  companyName: string;
  position: string;
  vacancy: string;
  gender: string;
  experience: string;
  qualification: string;
  salary: string | null;
  jobTime: string;
  location: string;
  interviewName: string;
  interviewContact: string;
  companyEmail: string;
  responsibilities: string;
}

const v = (value: string | null | undefined, fallback = "Not specified") =>
  value && value.trim() ? value.trim() : fallback;

/** Full job-detail message (same fields the server-side alert sends). */
export const buildJobWhatsAppText = (d: JobWhatsAppDetails): string =>
  [
    "*NEW JOB POSTED - Kutch Business*",
    d.status ? `Status: ${d.status === "approved" ? "LIVE" : "PENDING review"}` : "",
    "",
    `*Position:* ${v(d.position)}`,
    `*Company:* ${v(d.companyName)}`,
    `*Vacancies:* ${v(d.vacancy, "1")}`,
    `*Gender:* ${v(d.gender, "Any")}`,
    `*Experience:* ${v(d.experience)}`,
    `*Qualification:* ${v(d.qualification)}`,
    `*Salary:* ${v(d.salary)}`,
    `*Timing:* ${v(d.jobTime)}`,
    `*Location:* ${v(d.location)}`,
    `*Interview contact:* ${v([d.interviewName, d.interviewContact].filter(Boolean).join(" - "))}`,
    `*Company email:* ${v(d.companyEmail)}`,
    `*Responsibilities:* ${v(d.responsibilities)}`,
    d.jobId ? `\nJob ID: ${d.jobId}` : "",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n");

export const buildWhatsAppLink = (text: string, number: string = SITE.whatsappNumber) =>
  `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

export interface ApplicationWhatsAppDetails {
  jobId?: string;
  position: string;
  companyName: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  message?: string;
  qualification?: string;
  experience?: string;
  skills?: string;
  expectedSalary?: string;
  resumeName?: string | null;
  resumeUrl?: string | null;
}

/** Message the candidate sends to the job provider after applying. */
export const buildApplicationWhatsAppText = (d: ApplicationWhatsAppDetails): string =>
  [
    "*NEW JOB APPLICATION - Kutch Business*",
    "",
    `*Applied for:* ${v(d.position)} at ${v(d.companyName)}`,
    `*Candidate name:* ${v(d.name)}`,
    `*Mobile:* ${v(d.phone)}`,
    `*Email:* ${v(d.email)}`,
    `*City:* ${v(d.city)}`,
    d.qualification ? `*Qualification:* ${d.qualification}` : "",
    d.experience ? `*Experience:* ${d.experience}` : "",
    d.skills ? `*Skills:* ${d.skills}` : "",
    d.expectedSalary ? `*Expected salary:* ${d.expectedSalary}` : "",
    `*Message:* ${v(d.message, "-")}`,
    d.resumeName ? `*Resume:* ${d.resumeName}` : "",
    d.resumeUrl ? `*View resume:* ${d.resumeUrl}` : "",
    d.jobId ? `\nJob ID: ${d.jobId}` : "",
  ]
    .filter((line, i, arr) => !(line === "" && arr[i - 1] === ""))
    .join("\n");

/** Returns a wa.me link to the job provider's number, or null when the number is not a valid 10-digit mobile. */
export const buildEmployerWhatsAppLink = (contact: string | null | undefined, text: string): string | null => {
  const digits = (contact || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return buildWhatsAppLink(text, `91${digits.slice(-10)}`);
};
