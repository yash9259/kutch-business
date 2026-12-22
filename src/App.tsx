import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import RequireAdminAuth from "@/components/auth/RequireAdminAuth";
import RequireCandidateAuth from "@/components/auth/RequireCandidateAuth";
import { AuthProvider } from "@/hooks/use-auth";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import PostJob from "./pages/PostJob";
import CityJobs from "./pages/CityJobs";
import JobDetail from "./pages/JobDetail";
import Jobs from "./pages/Jobs";
import { CANDIDATE_ACCOUNTS_ENABLED } from "@/lib/siteConfig";
import { initAnalytics, trackPageView } from "@/lib/analytics";

const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const CreateProfile = lazy(() => import("./pages/CreateProfile"));
const FindCandidates = lazy(() => import("./pages/FindCandidates"));
const About = lazy(() => import("./pages/About"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const SeoManagement = lazy(() => import("./pages/admin/SeoManagement"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const DashboardJobs = lazy(() => import("./pages/dashboard/DashboardJobs"));
const DashboardApplications = lazy(() => import("./pages/dashboard/DashboardApplications"));
const DashboardSavedJobs = lazy(() => import("./pages/dashboard/DashboardSavedJobs"));
const DashboardProfile = lazy(() => import("./pages/dashboard/DashboardProfile"));
const DashboardEducation = lazy(() => import("./pages/dashboard/DashboardEducation"));
const DashboardExperience = lazy(() => import("./pages/dashboard/DashboardExperience"));
const DashboardResume = lazy(() => import("./pages/dashboard/DashboardResume"));
const DashboardReferences = lazy(() => import("./pages/dashboard/DashboardReferences"));
const AdminLayout = lazy(() => import("./components/layout/AdminLayout"));
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const JobManagement = lazy(() => import("./pages/admin/JobManagement"));
const JobReview = lazy(() => import("./pages/admin/JobReview"));
const CandidateManagement = lazy(() => import("./pages/admin/CandidateManagement"));
const CandidateProfile = lazy(() => import("./pages/admin/CandidateProfile"));
const ApplicationsManagement = lazy(() => import("./pages/admin/ApplicationsManagement"));
const NotificationsSystem = lazy(() => import("./pages/admin/NotificationsSystem"));
const SystemSettings = lazy(() => import("./pages/admin/SystemSettings"));
const SeekerManagement = lazy(() => import("./pages/admin/SeekerManagement"));
const ResumeViewer = lazy(() => import("./pages/ResumeViewer"));

const queryClient = new QueryClient();

// Every page change (for example opening a job) starts from the top of the page.
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);
  // Analytics is a no-op unless VITE_GTM_ID / VITE_GA_MEASUREMENT_ID / VITE_CLARITY_ID is set.
  useEffect(() => {
    initAnalytics();
    // Wait a tick so <Seo> has set document.title for the new route.
    const t = window.setTimeout(() => trackPageView(pathname), 300);
    return () => window.clearTimeout(t);
  }, [pathname]);
  return null;
};

const App = () => {
  return (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/jobs" element={<Jobs />} />
            <Route path="/jobs/:id" element={<JobDetail />} />
            <Route path="/jobs-in/:city" element={<CityJobs />} />
            <Route path="/about" element={<About />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/page/:page" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            {CANDIDATE_ACCOUNTS_ENABLED ? (
              <>
                <Route path="/register" element={<Register />} />
                <Route path="/login" element={<Login />} />
                <Route path="/reset-password" element={<ResetPassword />} />
              </>
            ) : (
              // Hidden for now: old links and bookmarks go to the home page.
              ["/register", "/login", "/reset-password"].map((path) => (
                <Route key={path} path={path} element={<Navigate to="/" replace />} />
              ))
            )}
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/post-job" element={<PostJob />} />
            <Route path="/create-profile" element={<CreateProfile />} />
            <Route path="/find-candidates" element={<FindCandidates />} />
            <Route path="/r/:file" element={<ResumeViewer />} />

            {!CANDIDATE_ACCOUNTS_ENABLED && <Route path="/dashboard/*" element={<Navigate to="/" replace />} />}
            {CANDIDATE_ACCOUNTS_ENABLED && <Route element={<RequireCandidateAuth />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/dashboard/jobs" element={<DashboardJobs />} />
              <Route path="/dashboard/applications" element={<DashboardApplications />} />
              <Route path="/dashboard/saved-jobs" element={<DashboardSavedJobs />} />
              <Route path="/dashboard/profile" element={<DashboardProfile />} />
              <Route path="/dashboard/education" element={<DashboardEducation />} />
              <Route path="/dashboard/experience" element={<DashboardExperience />} />
              <Route path="/dashboard/resume" element={<DashboardResume />} />
              <Route path="/dashboard/references" element={<DashboardReferences />} />
            </Route>}

            <Route element={<RequireAdminAuth />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboard />} />
                <Route path="jobs" element={<JobManagement />} />
                <Route path="job-review" element={<JobReview />} />
                <Route path="job-review/:jobId" element={<JobReview />} />
                <Route path="candidates" element={<CandidateManagement />} />
                <Route path="candidates/profile" element={<CandidateProfile />} />
                <Route path="candidates/profile/:candidateId" element={<CandidateProfile />} />
                <Route path="applications" element={<ApplicationsManagement />} />
                <Route path="job-seekers" element={<SeekerManagement />} />
                <Route path="notifications" element={<NotificationsSystem />} />
                <Route path="settings" element={<SystemSettings />} />
                <Route path="seo" element={<SeoManagement />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
};

export default App;
