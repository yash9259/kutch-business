import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2 } from "lucide-react";
import Layout from "@/components/layout/Layout";
import Seo from "@/components/seo/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sanitizeMobile } from "@/lib/phone";
import {
  SEEKER_CATEGORIES, SEEKER_CITIES, SEEKER_EXPERIENCE, SEEKER_GENDERS, SEEKER_JOB_TYPES,
  submitSeekerProfile,
} from "@/lib/jobSeekers";

const emptyForm = {
  name: "", phone: "", city: "", gender: "", age: "", desiredJob: "", category: "",
  qualification: "", experience: "", skills: "", expectedSalary: "", jobType: "",
  message: "", shareProfile: false,
};

const CreateProfile = () => {
  // Name, mobile and city are carried over when coming from the apply form.
  const { state } = useLocation();
  const [form, setForm] = useState(() => ({ ...emptyForm, ...(state as Partial<typeof emptyForm> | null) }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      await submitSeekerProfile({
        ...form,
        fullName: form.name,
        mobile: form.phone,
        about: form.message,
        consent: form.shareProfile,
      });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save your profile");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Layout>
      <Seo
        title="Create Your Job Profile - Kutch Business"
        description="Add your details so employers in Kutch can find you and contact you about jobs."
        path="/create-profile"
      />
      <div className="container max-w-2xl py-12">
        {done ? (
          <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-3">
            <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
            <h1 className="text-2xl font-bold text-foreground">Profile saved</h1>
            <p className="text-sm text-muted-foreground">Employers can now find you and contact you.</p>
            <Button asChild><Link to="/jobs">Browse jobs</Link></Button>
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-card p-5 sm:p-8 space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Candidate information</h1>
              <p className="text-sm text-muted-foreground">Fill this once so employers can find you. Fields with * are required.</p>
            </div>
          <div>
            <Label htmlFor="profile-name">Full name *</Label>
            <Input id="profile-name" className="mt-1.5" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} autoComplete="name" />
          </div>
          <div>
            <Label htmlFor="profile-phone">Mobile number *</Label>
            <Input id="profile-phone" className="mt-1.5" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: sanitizeMobile(e.target.value) }))} inputMode="numeric" maxLength={10} autoComplete="tel" />
          </div>
          <div>
            <Label>City *</Label>
            <Select value={form.city} onValueChange={(v) => setForm((f) => ({ ...f, city: v }))}>
              <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select city" /></SelectTrigger>
              <SelectContent>
                {SEEKER_CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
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
                  <Label htmlFor="profile-age">Age</Label>
                  <Input
                    id="profile-age"
                    className="mt-1.5"
                    inputMode="numeric"
                    placeholder="e.g. 24"
                    value={form.age}
                    onChange={(e) => setForm((f) => ({ ...f, age: e.target.value.replace(/\D/g, "").slice(0, 2) }))}
                  />
                </div>
                <div>
                  <Label htmlFor="profile-desired">Job you want *</Label>
                  <Input
                    id="profile-desired"
                    className="mt-1.5"
                    placeholder="e.g. Accountant"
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
                  <Label htmlFor="profile-qualification">Qualification</Label>
                  <Input
                    id="profile-qualification"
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
                  <Label htmlFor="profile-skills">Skills</Label>
                  <Input
                    id="profile-skills"
                    className="mt-1.5"
                    placeholder="e.g. Tally, Excel, Driving"
                    maxLength={200}
                    value={form.skills}
                    onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))}
                  />
                </div>
                <div>
                  <Label htmlFor="profile-salary">Expected salary / month</Label>
                  <Input
                    id="profile-salary"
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
            <Label htmlFor="profile-about">About you</Label>
            <Textarea id="profile-about" className="mt-1.5" rows={3} maxLength={600} value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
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

            <Button className="w-full" onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Save profile"}
            </Button>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default CreateProfile;
