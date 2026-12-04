import Seo from "@/components/seo/Seo";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import OverviewTab from "./seo/OverviewTab";
import PagesTab from "./seo/PagesTab";
import BlogTab from "./seo/BlogTab";
import LinksTab from "./seo/LinksTab";
import KeywordsTab from "./seo/KeywordsTab";
import BacklinksTab from "./seo/BacklinksTab";

/** Admin-only (route is wrapped in RequireAdminAuth; every table is protected by is_admin() RLS). */
const SeoManagement = () => (
  <section className="space-y-6">
    <Seo title="SEO management" description="Private SEO administration." noindex />
    <div>
      <h1 className="text-2xl font-bold">SEO Management</h1>
      <p className="text-sm text-muted-foreground">Page titles and descriptions, blog, internal links, keyword map, backlink tracker and sitemap settings.</p>
    </div>
    <Tabs defaultValue="overview">
      <TabsList className="flex h-auto flex-wrap justify-start gap-1">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="pages">Pages and audit</TabsTrigger>
        <TabsTrigger value="blog">Blog</TabsTrigger>
        <TabsTrigger value="links">Internal links</TabsTrigger>
        <TabsTrigger value="keywords">Keywords</TabsTrigger>
        <TabsTrigger value="backlinks">Backlinks</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="pt-4"><OverviewTab /></TabsContent>
      <TabsContent value="pages" className="pt-4"><PagesTab /></TabsContent>
      <TabsContent value="blog" className="pt-4"><BlogTab /></TabsContent>
      <TabsContent value="links" className="pt-4"><LinksTab /></TabsContent>
      <TabsContent value="keywords" className="pt-4"><KeywordsTab /></TabsContent>
      <TabsContent value="backlinks" className="pt-4"><BacklinksTab /></TabsContent>
    </Tabs>
  </section>
);

export default SeoManagement;
