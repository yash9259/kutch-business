import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import Seo from "@/components/seo/Seo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import { Button } from "@/components/ui/button";
import { BLOG_PAGE_SIZE, STATIC_POSTS, formatPostDate, loadPublishedPosts, readingMinutes, type BlogPost } from "@/lib/blog";
import { blogJsonLd, breadcrumbJsonLd, webPageJsonLd } from "@/lib/structuredData";
import NotFound from "@/pages/NotFound";

/** /blog and /blog/page/<n>: crawlable pagination, one canonical per page. */
const Blog = () => {
  const { page: pageParam } = useParams();
  const page = pageParam ? Number.parseInt(pageParam, 10) : 1;
  const [posts, setPosts] = useState<BlogPost[]>(STATIC_POSTS);

  useEffect(() => {
    let cancelled = false;
    loadPublishedPosts().then((p) => !cancelled && setPosts(p));
    return () => {
      cancelled = true;
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(posts.length / BLOG_PAGE_SIZE));
  if (pageParam && (!Number.isInteger(page) || String(page) !== pageParam || page < 1)) return <NotFound />;
  if (page === 1 && pageParam) return <Navigate to="/blog" replace />;
  if (page > totalPages) return <NotFound />;

  const path = page === 1 ? "/blog" : `/blog/page/${page}`;
  const shown = posts.slice((page - 1) * BLOG_PAGE_SIZE, page * BLOG_PAGE_SIZE);
  const title = page === 1 ? "Job Search & Hiring Guides for Kutch, Gujarat" : `Job Search & Hiring Guides, Page ${page}`;
  const baseDesc = "Practical guides for job seekers and employers in Kutch, Gujarat: finding jobs in Bhuj and Gandhidham, resumes, interviews, careers and local hiring.";
  const description = page === 1 ? baseDesc : `Page ${page} of ${totalPages}. ${baseDesc}`;

  return (
    <Layout>
      <Seo
        title={title}
        description={description}
        path={path}
        jsonLd={[
          webPageJsonLd({ path, name: title, description, type: "CollectionPage" }),
          breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, ...(page > 1 ? [{ name: `Page ${page}`, path }] : [])]),
          ...(page === 1 ? [blogJsonLd(shown)] : []),
        ]}
      />
      <section className="container max-w-4xl py-10 sm:py-14">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, ...(page > 1 ? [{ name: `Page ${page}`, path }] : [])]} />
        <h1 className="mb-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">Job search and hiring guides for Kutch</h1>
        <p className="mb-8 leading-relaxed text-muted-foreground">
          Practical advice for people looking for work in Kutch and for employers hiring locally. Looking for vacancies instead? Open{" "}
          <Link to="/jobs-in/kutch" className="text-primary underline underline-offset-2">jobs in Kutch</Link> or pick a town such as{" "}
          <Link to="/jobs-in/bhuj" className="text-primary underline underline-offset-2">Bhuj</Link> or{" "}
          <Link to="/jobs-in/gandhidham" className="text-primary underline underline-offset-2">Gandhidham</Link>.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          {shown.map((p) => (
            <article key={p.slug} className="flex flex-col rounded-2xl border border-border bg-card p-5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">{p.category}</p>
              <h2 className="mb-2 text-lg font-bold leading-snug text-foreground">
                <Link to={`/blog/${p.slug}`} className="hover:text-primary transition-colors">{p.title}</Link>
              </h2>
              <p className="mb-4 flex-1 text-sm leading-relaxed text-muted-foreground">{p.metaDescription}</p>
              <p className="text-xs text-muted-foreground">
                <time dateTime={p.publishedAt}>{formatPostDate(p.publishedAt)}</time> · {readingMinutes(p.body)} min read
              </p>
            </article>
          ))}
        </div>

        {totalPages > 1 && (
          <nav aria-label="Blog pages" className="mt-10 flex items-center justify-center gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm"><Link to={page === 2 ? "/blog" : `/blog/page/${page - 1}`} rel="prev">Previous</Link></Button>
            )}
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
              <Button key={n} asChild variant={n === page ? "default" : "outline"} size="sm">
                <Link to={n === 1 ? "/blog" : `/blog/page/${n}`} aria-current={n === page ? "page" : undefined}>{n}</Link>
              </Button>
            ))}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm"><Link to={`/blog/page/${page + 1}`} rel="next">Next</Link></Button>
            )}
          </nav>
        )}
      </section>
    </Layout>
  );
};

export default Blog;
