import { Link } from "react-router-dom";
import { CANDIDATE_ACCOUNTS_ENABLED } from "@/lib/siteConfig";
import { Facebook, Instagram, Linkedin } from "lucide-react";

const Footer = () => (
  <footer className="border-t border-border bg-surface">
    <div className="container py-12">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <img
              src="/logo.png"
              alt="kutch business"
              className="h-12 w-12 sm:h-14 sm:w-14 rounded-lg object-cover"
            />
            <span className="text-base font-bold text-foreground">kutch business</span>
          </div>
          <p className="text-sm text-muted-foreground max-w-xs">
            Helping people connect with trusted local opportunities.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-3">For Candidates</h4>
          <ul className="space-y-2">
            <li><Link to="/jobs" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Browse Jobs</Link></li>
            <li><Link to="/jobs-in/kutch" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Jobs in Kutch</Link></li>
            <li><Link to="/jobs-in/bhuj" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Jobs in Bhuj</Link></li>
            <li><Link to="/jobs-in/gandhidham" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Jobs in Gandhidham</Link></li>
            <li><Link to="/blog" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Career Blog</Link></li>
            <li><Link to="/about" className="text-sm text-muted-foreground hover:text-foreground transition-colors">About Us</Link></li>
            {CANDIDATE_ACCOUNTS_ENABLED && (
              <>
            <li><Link to="/register" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Register</Link></li>
            <li><Link to="/login" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Login</Link></li>
              </>
            )}
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-3">For Employers</h4>
          <ul className="space-y-2">
            <li><Link to="/post-job" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Post a Job</Link></li>
            <li><Link to="/find-candidates" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Find Candidates</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-3">Contact Us</h4>
          <div className="space-y-2.5">
            <p className="text-sm text-muted-foreground">
              Phone:{" "}
              <a
                href="tel:+918780254591"
                className="hover:text-foreground transition-colors"
              >
                87802 54591
              </a>
            </p>

            <p className="text-sm text-muted-foreground break-all">
              Email:{" "}
              <a
                href="mailto:kutchbusiness1@gmail.com"
                className="hover:text-foreground transition-colors"
              >
                kutchbusiness1@gmail.com
              </a>
            </p>



            <div className="flex items-center gap-4 pt-1">
              <a
                href="https://www.facebook.com/share/16GoJDMm55/"
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Facebook"
                title="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://www.instagram.com/harekrishnajobplacement?utm_source=qr&igsh=MTUwYTZhbjRzYm1jbQ=="
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Instagram"
                title="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
              <a
                href="https://www.linkedin.com/in/hare-krishna-job-placement-a2066435a?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app"
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="LinkedIn"
                title="LinkedIn"
              >
                <Linkedin className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-10 pt-6 border-t border-border text-center text-xs text-muted-foreground">
        <p>© {new Date().getFullYear()} kutch business. All rights reserved.</p>
        <p className="mt-1.5">
          Developed by{" "}
          <a
            href="https://codinghunters.in/"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-foreground hover:text-primary transition-colors"
          >
            CodingHunters
          </a>
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
