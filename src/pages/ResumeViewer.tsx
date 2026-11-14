import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Download, ExternalLink, FileText, AlertCircle } from "lucide-react";
import Layout from "@/components/layout/Layout";
import Seo from "@/components/seo/Seo";
import { Button } from "@/components/ui/button";

// Short resume link: kutchbusiness.com/r/<code>.pdf
// Shows the candidate's resume inside the site (PDF viewer, or Office viewer for Word files)
// with Open / Download buttons. The job provider gets this link in the WhatsApp message.
const ResumeViewer = () => {
  const { file } = useParams();
  const [status, setStatus] = useState<"checking" | "ok" | "missing">("checking");

  const validFile = Boolean(file && /^[a-z0-9]+\.[a-z0-9]+$/i.test(file));
  const fileUrl = validFile
    ? `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/application-resumes/guest/${file}`
    : "";
  const isPdf = file?.toLowerCase().endsWith(".pdf") ?? false;

  useEffect(() => {
    if (!validFile) {
      setStatus("missing");
      return;
    }
    let cancelled = false;
    setStatus("checking");
    fetch(fileUrl, { method: "HEAD" })
      .then((res) => {
        if (!cancelled) setStatus(res.ok ? "ok" : "missing");
      })
      .catch(() => {
        // Network / CORS hiccup: still try to show the file instead of blocking it.
        if (!cancelled) setStatus("ok");
      });
    return () => {
      cancelled = true;
    };
  }, [fileUrl, validFile]);

  const viewerSrc = isPdf
    ? fileUrl
    : `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;

  return (
    <Layout>
      <Seo title="Candidate Resume" description="Resume shared by a candidate on Kutch Business." path={`/r/${file || ""}`} noindex />
      <div className="container py-8 max-w-4xl">
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <FileText className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold text-foreground">Candidate Resume</h1>
          {status === "ok" && (
            <div className="flex gap-2 sm:ml-auto">
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={fileUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open
                </a>
              </Button>
              <Button asChild size="sm" className="gap-1.5">
                <a href={fileUrl} download>
                  <Download className="h-4 w-4" /> Download
                </a>
              </Button>
            </div>
          )}
        </div>

        {status === "checking" && (
          <p className="py-16 text-center text-sm text-muted-foreground">Loading resume...</p>
        )}

        {status === "missing" && (
          <div className="py-16 text-center space-y-3">
            <AlertCircle className="h-12 w-12 text-muted-foreground/50 mx-auto" />
            <p className="font-bold text-foreground">Resume not found</p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              This link is incorrect or the resume is no longer available. Please ask the candidate to apply again.
            </p>
          </div>
        )}

        {status === "ok" && (
          <>
            <iframe
              src={viewerSrc}
              title="Resume"
              className="w-full h-[75vh] rounded-xl border border-border bg-card"
            />
            <p className="mt-3 text-xs text-muted-foreground text-center">
              If the resume does not show on your phone, tap Open or Download above.
            </p>
          </>
        )}
      </div>
    </Layout>
  );
};

export default ResumeViewer;
