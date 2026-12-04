import { supabase } from "@/lib/supabase";
import { isValidMobile, MOBILE_ERROR } from "@/lib/phone";
import { SITE, CITY_LANDINGS } from "@/lib/siteConfig";
import { buildWhatsAppLink } from "@/lib/whatsapp";

// Run JOB_SEEKER_PROFILES.sql in Supabase once before using these functions.

export const SEEKER_CITIES = [...CITY_LANDINGS.map((c) => c.name), "Other (Kutch)"];

export const SEEKER_CATEGORIES = [
  "Sales & Marketing",
  "Accounts & Finance",
  "Office / Admin",
  "Computer / IT",
  "Teaching",
  "Healthcare",
  "Hotel & Tourism",
  "Driver / Delivery",
  "Factory / Production",
  "Warehouse / Logistics",
  "Electrician / Technician",
  "Helper / Security",
  "Other",
];

export const SEEKER_EXPERIENCE = ["Fresher", "0-1 years", "1-3 years", "3-5 years", "5+ years"];
export const SEEKER_JOB_TYPES = ["Full Time", "Part Time", "Shift Based", "Any"];
export const SEEKER_GENDERS = ["Male", "Female", "Other"];

export interface SeekerProfileInput {
  fullName: string;
  mobile: string;
  gender: string;
  age: string;
  city: string;
  desiredJob: string;
  category: string;
  qualification: string;
  experience: string;
  skills: string;
  expectedSalary: string;
  jobType: string;
  about: string;
  consent: boolean;
}

export interface JobSeeker {
  id: string;
  fullName: string;
  /** null when the contact switch is off (payment mode) */
  mobile: string | null;
  contactOpen: boolean;
  gender: string | null;
  age: number | null;
  city: string;
  desiredJob: string;
  category: string | null;
  qualification: string | null;
  experience: string | null;
  skills: string | null;
  expectedSalary: string | null;
  jobType: string | null;
  about: string | null;
  createdAt: string;
}

const clean = (value: string) => value.trim().replace(/\s+/g, " ");
const orNull = (value: string) => clean(value) || null;

export const submitSeekerProfile = async (input: SeekerProfileInput): Promise<void> => {
  const fullName = clean(input.fullName);
  if (fullName.length < 2) throw new Error("Please enter your full name");
  if (!isValidMobile(input.mobile)) throw new Error(MOBILE_ERROR);
  if (!input.city) throw new Error("Please select your city");
  if (clean(input.desiredJob).length < 2) throw new Error("Please enter the job you are looking for");
  if (!input.consent) throw new Error("Please tick the consent box to continue");

  let age: number | null = null;
  if (input.age) {
    age = Number.parseInt(input.age, 10);
    if (!Number.isFinite(age) || age < 14 || age > 70) throw new Error("Age must be between 14 and 70");
  }

  // No .select() here on purpose: the raw table is not readable by visitors.
  const { error } = await supabase.from("job_seeker_profiles").insert({
    full_name: fullName,
    mobile: input.mobile,
    gender: orNull(input.gender),
    age,
    city: input.city,
    desired_job: clean(input.desiredJob),
    category: orNull(input.category),
    qualification: orNull(input.qualification),
    experience: orNull(input.experience),
    skills: orNull(input.skills),
    expected_salary: orNull(input.expectedSalary),
    job_type: orNull(input.jobType),
    about: input.about.trim().slice(0, 600) || null,
    consent: true,
    is_active: true,
  });

  if (error) {
    if (error.code === "23505") {
      throw new Error(
        `A profile with this mobile number already exists. To change it, WhatsApp us on ${SITE.phoneDisplay}.`,
      );
    }
    throw new Error(error.message || "Unable to save your profile");
  }
};

/**
 * Used by the apply form: saves the applicant's profile so employers can find them later.
 * Never throws (the job application must not fail because of this). Returns true if a new
 * profile was created; false if skipped, already existing, or on any error.
 */
export const saveSeekerProfileFromApplication = async (input: SeekerProfileInput): Promise<boolean> => {
  if (!input.consent) return false;
  try {
    await submitSeekerProfile(input);
    return true;
  } catch (error) {
    console.warn("Seeker profile not saved:", error);
    return false;
  }
};

export interface SeekerSearch {
  keyword?: string;
  city?: string;
  category?: string;
  experience?: string;
}

// Characters that would break a PostgREST .or() filter.
const safeTerm = (value: string) => value.replace(/[%,()*\\]/g, " ").trim();

type DirectoryRow = {
  id: string;
  full_name: string;
  mobile: string | null;
  contact_open: boolean | null;
  gender: string | null;
  age: number | null;
  city: string;
  desired_job: string;
  category: string | null;
  qualification: string | null;
  experience: string | null;
  skills: string | null;
  expected_salary: string | null;
  job_type: string | null;
  about: string | null;
  created_at: string;
};

export const listJobSeekers = async (search: SeekerSearch = {}): Promise<JobSeeker[]> => {
  let query = supabase
    .from("job_seeker_directory")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  const keyword = safeTerm(search.keyword || "");
  if (keyword) {
    const like = `%${keyword}%`;
    query = query.or(
      ["desired_job", "skills", "qualification", "full_name", "category"]
        .map((column) => `${column}.ilike.${like}`)
        .join(","),
    );
  }
  if (search.city && search.city !== "All Cities") query = query.eq("city", search.city);
  if (search.category && search.category !== "All Categories") query = query.eq("category", search.category);
  if (search.experience && search.experience !== "Any Experience") query = query.eq("experience", search.experience);

  const { data, error } = await query;
  if (error) throw new Error(error.message || "Unable to load profiles");

  return ((data || []) as DirectoryRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    mobile: row.mobile,
    contactOpen: row.contact_open !== false,
    gender: row.gender,
    age: row.age,
    city: row.city,
    desiredJob: row.desired_job,
    category: row.category,
    qualification: row.qualification,
    experience: row.experience,
    skills: row.skills,
    expectedSalary: row.expected_salary,
    jobType: row.job_type,
    about: row.about,
    createdAt: row.created_at,
  }));
};

/** WhatsApp chat straight to the job seeker (only possible while contact numbers are open). */
export const seekerWhatsAppLink = (seeker: JobSeeker): string | null => {
  if (!seeker.mobile) return null;
  const text = `Hello ${seeker.fullName}, I found your job profile on Kutch Business (${SITE.url}). We have a job opening for ${seeker.desiredJob}. Are you still looking for a job?`;
  return buildWhatsAppLink(text, `91${seeker.mobile}`);
};

/** When numbers are hidden: employer asks Kutch Business for the contact instead. */
export const seekerRequestContactLink = (seeker: JobSeeker): string =>
  buildWhatsAppLink(
    [
      "*CONTACT REQUEST - Kutch Business*",
      "",
      `I want the contact details of this job seeker:`,
      `*Name:* ${seeker.fullName}`,
      `*Looking for:* ${seeker.desiredJob}`,
      `*City:* ${seeker.city}`,
      `*Profile ID:* ${seeker.id}`,
    ].join("\n"),
  );

// ---- Admin helpers (need an admin login; RLS enforces it) -------------------

export interface AdminSeekerRow {
  id: string;
  fullName: string;
  mobile: string;
  city: string;
  desiredJob: string;
  category: string | null;
  experience: string | null;
  qualification: string | null;
  isActive: boolean;
  createdAt: string;
}

export const adminListSeekers = async (): Promise<AdminSeekerRow[]> => {
  const { data, error } = await supabase
    .from("job_seeker_profiles")
    .select("id, full_name, mobile, city, desired_job, category, experience, qualification, is_active, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data || []).map((r) => ({
    id: r.id,
    fullName: r.full_name,
    mobile: r.mobile,
    city: r.city,
    desiredJob: r.desired_job,
    category: r.category,
    experience: r.experience,
    qualification: r.qualification,
    isActive: r.is_active,
    createdAt: r.created_at,
  }));
};

export const adminSetSeekerActive = async (id: string, isActive: boolean) => {
  const { error } = await supabase
    .from("job_seeker_profiles")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
};

export const adminDeleteSeeker = async (id: string) => {
  const { error } = await supabase.from("job_seeker_profiles").delete().eq("id", id);
  if (error) throw new Error(error.message);
};

export const adminGetContactOpen = async (): Promise<boolean> => {
  const { data, error } = await supabase
    .from("site_settings")
    .select("setting_value")
    .eq("setting_key", "seeker_contact")
    .maybeSingle();
  if (error) throw new Error(error.message);
  const open = (data?.setting_value as { open?: boolean } | null)?.open;
  return open !== false;
};

export const adminSetContactOpen = async (open: boolean) => {
  const { error } = await supabase
    .from("site_settings")
    .upsert({ setting_key: "seeker_contact", setting_value: { open }, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
};
