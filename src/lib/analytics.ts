/**
 * Optional GA4 / GTM / Microsoft Clarity loader. Nothing loads unless the matching env var is set, so
 * no analytics (and no data) exist until you configure them. See docs/GOOGLE_SETUP_GUIDE.md.
 *   VITE_GTM_ID=GTM-XXXXXXX   VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX   VITE_CLARITY_ID=xxxxxxxxxx
 * Use either GTM (and configure GA4 inside it) or the direct GA4 id, not both.
 */
type DataLayerWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };

const env = import.meta.env as Record<string, string | undefined>;
const GTM_ID = env.VITE_GTM_ID;
const GA_ID = env.VITE_GA_MEASUREMENT_ID;
const CLARITY_ID = env.VITE_CLARITY_ID;

let started = false;

const addScript = (src: string) => {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
};

export const initAnalytics = () => {
  if (started || typeof window === "undefined" || (!GTM_ID && !GA_ID && !CLARITY_ID)) return;
  started = true;
  const w = window as DataLayerWindow;
  w.dataLayer = w.dataLayer || [];
  if (GTM_ID) {
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`);
  } else if (GA_ID) {
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    w.gtag("js", new Date());
    w.gtag("config", GA_ID, { send_page_view: false });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
  }
  if (CLARITY_ID) {
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`);
  }
};

export const trackPageView = (path: string) => {
  if (!started) return;
  const w = window as DataLayerWindow;
  if (GTM_ID) w.dataLayer?.push({ event: "page_view", page_path: path, page_title: document.title });
  else if (GA_ID) w.gtag?.("event", "page_view", { page_path: path, page_title: document.title, page_location: window.location.href });
};

/** Conversion events: job_apply, job_post, employer_enquiry, whatsapp_click. */
export const trackEvent = (name: string, params: Record<string, unknown> = {}) => {
  if (!started) return;
  const w = window as DataLayerWindow;
  if (GTM_ID) w.dataLayer?.push({ event: name, ...params });
  else if (GA_ID) w.gtag?.("event", name, params);
};
