import { trackEvent } from "@/lib/analytics";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CANDIDATE_ACCOUNTS_ENABLED } from "@/lib/siteConfig";
import { applyToJobAsGuest, normalizeIndianPhone } from "@/lib/candidateDashboard";
import { sanitizeMobile, isValidMobile, MOBILE_ERROR } from "@/lib/phone";
import { buildApplicationWhatsAppText, buildEmployerWhatsAppLink } from "@/lib/whatsapp";
import {
  SEEKER_CATEGORIES,
  SEEKER_CITIES,
  SEEKER_EXPERIENCE,
  SEEKER_GENDERS,
  SEEKER_JOB_TYPES,
  saveSeekerProfileFromApplication,
} from "@/lib/jobSeekers";

export interface ApplyTarget {
  id: string;
  position: string;
  companyName: string;
  /** Job provider's contact number. The application details are sent to it by WhatsApp message. */
  interviewContact?: string;
}

interface ApplyDialogProps {
  job: ApplyTarget | null;
  onClose: () => void;
}

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const emptyForm = {
  name: "", phone: "", email: "", city: "", message: "",
  // profile details (saved so other employers can find the candidate)
  gender: "", age: "", desiredJob: "", category: "", qualification: "",
  experience: "", skills: "", expectedSalary: "", jobType: "",
  shareProfile: true,
};

const ApplyDialog = ({ job, onClose }: ApplyDialogProps) => {
  const [form, setForm] = useState(emptyForm);
  const [resume, setResume] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [employerLink, setEmployerLink] = useState<string | null>(null);

  const close = () => {
    setForm(emptyForm);
    setResume(null);
    setDone(false);
    setEmployerLink(null);
    onClose();
  };

  const handleResume = (file: File | null) => {
    if (!file) {
      setResume(null);
      return;
    }
    if (!ALLOWED_RESUME_TYPES.includes(file.type)) {
      toast.error("Resume must be a PDF or Word file");
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      toast.error("Resume must be 5 MB or smaller");
      return;
    }
    setResume(file);
  };

  const handleSubmit = async () => {
    if (!job) return;

    if (form.name.trim().length < 2) {
      toast.error("Please enter your full name");
      return;
    }
    if (!isValidMobile(form.phone)) {
      toast.error(MOBILE_ERROR);
      return;
    }
    if (!form.city) {
      toast.error("Please select your city");
      return;
    }
    if (form.age && (Number(form.age) < 14 || Number(form.age) > 70)) {
      toast.error("Age must be between 14 and 70");
      return;
    }

    try {
      setIsSubmitting(true);
      const { resumeUrl } = await applyToJobAsGuest({
        jobId: job.id,
        jobPosition: job.position,
        companyName: job.companyName,
        name: form.name,
        phone: form.phone,
        email: form.email,
        city: form.city,
        message: form.message,
        resume,
      });

      // Save the profile too, so employers can find this candidate. Never blocks the application.
      await saveSeekerProfileFromApplication({
        fullName: form.name,
        mobile: form.phone,
        gender: form.gender,
        age: form.age,
        city: form.city,
        desiredJob: form.desiredJob.trim() || job.position,
        category: form.category,
        qualification: form.qualification,
        experience: form.experience,
        skills: form.skills,
        expectedSalary: form.expectedSalary,
        jobType: form.jobType,
        about: form.message,
        consent: form.shareProfile,
      });
      // Send the applicant's details to the job provider as a WhatsApp message.
      const link = buildEmployerWhatsAppLink(
        job.interviewContact,
        buildApplicationWhatsAppText({
          jobId: job.id,
          position: job.position,
          companyName: job.companyName,
          name: form.name.trim(),
          phone: normalizeIndianPhone(form.phone),
          email: form.email.trim(),
          city: form.city.trim(),
          message: form.message.trim(),
          qualification: form.qualification.trim(),
          experience: form.experience,
          skills: form.skills.trim(),
          expectedSalary: form.expectedSalary.trim(),
          resumeName: resume?.name,
          resumeUrl,
        }),
      );
      setEmployerLink(link);
      setDone(true);
      trackEvent("job_apply", { job_id: job.id });
      if (link) {
        // If the browser blocks the pop-up, the success screen has a button for the same link.
        window.open(link, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to submit application");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={Boolean(job)} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {done ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
            <DialogTitle>Application submitted</DialogTitle>
            <DialogDescription>
              Your application for {job?.position} at {job?.companyName} has been sent. The employer or our team will contact you on {normalizeIndianPhone(form.phone)}.
            </DialogDescription>
            {employerLink && (
              <div className="space-y-1.5">
                <Button asChild className="w-full">
                  <a href={employerLink} target="_blank" rel="noreferrer">
                    Send your details to the employer on WhatsApp
                  </a>
                </Button>
                <p className="text-xs text-muted-foreground">
                  WhatsApp opens with your name, number and message filled in. Tap Send so the employer gets your details.
                </p>
              </div>
            )}
            <Button variant={employerLink ? "outline" : "default"} onClick={close} className="mt-2">Done</Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Apply for {job?.position}</DialogTitle>
              <DialogDescription>
                {job?.companyName}. No account needed. Fill your details once: they go to this employer and your profile is saved for other employers.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div>
                <Label htmlFor="apply-name">Full name *</Label>
                <Input
                  id="apply-name"
                  className="mt-1.5"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  autoComplete="name"
                />
              </div>
              <div>
                <Label htmlFor="apply-phone">Mobile number *</Label>
                <Input
                  id="apply-phone"
                  className="mt-1.5"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: sanitizeMobile(e.target.value) }))}
                  autoComplete="tel"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="apply-email">Email (optional)</Label>
                  <Input
                    id="apply-email"
                    type="email"
                    className="mt-1.5"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    autoComplete="email"
                  />
                </div>
                <div>
                  <Label>City *</Label>
                  <Select value={form.city} onValueChange={(v) => setForm((f) => ({ ...f, city: v }))}>
                    <SelectTrigger id="apply-city" className="mt-1.5">
                      <SelectValue placeholder="Select city" />
                    </SelectTrigger>
                    <SelectContent>
                      {SEEKER_CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="pt-2 border-t border-border">
                <p className="text-sm font-semibold text-foreground">Your profile</p>
                <p className="text-xs text-muted-foreground">Helps employers find you for other jobs too. All optional.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Gender</Label>
                  <Select value={form.gender} onValueChange={(v) => setForm((f) => ({ ...f, gender: v }))}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {SEEKER_GENDERS.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="apply-age">Age</Label>
                  <Input
                    id="apply-age"
                    className="mt-1.5"
                    inputMode="numeric"
                    placeholder="e.g. 24"
                    value={form.age}
                    onChange={(e) => setForm((f) => ({ ...f, age: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="apply-desired">Job you want</Label>
                  <Input
                    id="apply-desired"
                    className="mt-1.5"
                    placeholder={job?.position || "e.g. Accountant"}
                    maxLength={80}
                    value={form.desiredJob}
                    onChange={(e) => setForm((f) => ({ ...f, desiredJob: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Job category</Label>
                  <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {SEEKER_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="apply-qualification">Qualification</Label>
                  <Input
                    id="apply-qualification"
                    className="mt-1.5"
                    placeholder="e.g. 12th pass, B.Com, ITI"
                    maxLength={80}
                    value={form.qualification}
                    onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Experience</Label>
                  <Select value={form.experience} onValueChange={(v) => setForm((f) => ({ ...f, experience: v }))}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {SEEKER_EXPERIENCE.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="apply-skills">Skills</Label>
                  <Input
                    id="apply-skills"
                    className="mt-1.5"
                    placeholder="e.g. Tally, Excel, Driving"
                    maxLength={200}
                    value={form.skills}
                    onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="apply-salary">Expected salary / month</Label>
                  <Input
                    id="apply-salary"
                    className="mt-1.5"
                    placeholder="e.g. 15000"
                    maxLength={40}
                    value={form.expectedSalary}
                    onChange={(e) => setForm((f) => ({ ...f, expectedSalary: e.target.value }))}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label>Job type</Label>
                  <Select value={form.jobType} onValueChange={(v) => setForm((f) => ({ ...f, jobType: v }))}>
                    <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      {SEEKER_JOB_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label htmlFor="apply-message">Message (optional)</Label>
                <Textarea
                  id="apply-message"
                  className="mt-1.5"
                  rows={3}
                  placeholder="Experience, qualification, or anything the employer should know"
                  value={form.message}
                  onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                />
              </div>
              <div>
                <Label>Resume (optional, PDF or Word, max 5 MB)</Label>
                <label className="mt-1.5 flex items-center gap-2 rounded-md border border-dashed border-border bg-surface px-3 py-2.5 text-sm text-muted-foreground cursor-pointer hover:bg-accent/40 transition-colors">
                  <Upload className="h-4 w-4 shrink-0" />
                  <span className="truncate">{resume ? resume.name : "Choose a file"}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => handleResume(e.target.files?.[0] || null)}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <Checkbox
                checked={form.shareProfile}
                onCheckedChange={(v) => setForm((f) => ({ ...f, shareProfile: v === true }))}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground leading-relaxed">
                Show my profile (name, city, job details and mobile number) to other employers on Kutch Business so they can contact me about jobs.
              </span>
            </label>

            <DialogFooter className="gap-2 sm:gap-2 sm:items-center">
              {CANDIDATE_ACCOUNTS_ENABLED && (
                <p className="text-xs text-muted-foreground sm:mr-auto">
                  Have an account? <Link to="/login" className="text-primary hover:underline">Log in</Link>
                </p>
              )}
              <Button variant="outline" onClick={close} disabled={isSubmitting}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={isSubmitting}>
                {isSubmitting ? "Submitting..." : "Submit Application"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ApplyDialog;
