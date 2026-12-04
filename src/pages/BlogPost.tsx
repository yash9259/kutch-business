import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "@/components/layout/Layout";
import Seo from "@/components/seo/Seo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import BlogBody from "@/components/seo/BlogBody";
import FaqSection from "@/components/seo/FaqSection";
import { Button } from "@/components/ui/button";
import {
  STATIC_POSTS,
  formatPostDate,
  loadPublishedPosts,
  parseBody,
  readingMinutes,
  relatedPosts,
  tableOfContents,
  type BlogPost as Post,
} from "@/lib/blog";
import { applyInternalLinkRules, loadInternalLinkRules, type InternalLinkRule } from "@/lib/seo/overrides";
import { SITE, absoluteUrl } from "@/lib/siteConfig";
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd } from "@/lib/structuredData";
import NotFound from "@/pages/NotFound";

const BlogPostPage = () => {
  const { slug } = useParams();
  const [posts, setPosts] = useState<Post[]>(STATIC_POSTS);
  const [loaded, setLoaded] = useState(false);
  const [rules, setRules] = useState<InternalLinkRule[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadPublishedPosts().then((p) => {
      if (!cancelled) {
        setPosts(p);
        setLoaded(true);
      }
    });
    loadInternalLinkRules().then((r) => !cancelled && setRules(r));
    return () => {
      cancelled = true;
    };
  }, []);

  const post = posts.find((p) => p.slug === slug);
  const path = `/blog/${slug}`;

  const body = useMemo(() => (post ? applyInternalLinkRules(post.body, rules, path) : ""), [post, rules, path]);
  const blocks = useMemo(() => parseBody(body), [body]);
  const toc = useMemo(() => tableOfContents(blocks), [blocks]);
  const related = useMemo(() => (post ? relatedPosts(posts, post) : []), [posts, post]);

  if (!post) {
    // Unknown slug: not indexable. Wait for the database lookup before showing the 404.
    return loaded ? <NotFound /> : <Layout><div className="container min-h-[50vh] py-16" aria-busy="true" /></Layout>;
  }

  const shareUrl = encodeURIComponent(absoluteUrl(path));
  const shareText = encodeURIComponent(post.title);

  return (
    <Layout>
      <Seo
        title={post.seoTitle || post.title}
        description={post.metaDescription}
        path={path}
        type="article"
        image={post.featuredImage}
        jsonLd={[
          articleJsonLd(post),
          breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path }]),
          ...(post.faqs.length ? [faqJsonLd(post.faqs)] : []),
        ]}
      />
      <article className="container max-w-3xl py-10 sm:py-14">
        <Breadcrumbs items={[{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path }]} />
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">{post.category}</p>
        <h1 className="mb-3 text-3xl font-black tracking-tight text-foreground sm:text-4xl">{post.title}</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          By {post.author} · Published <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
          {post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10) && (
            <> · Updated <time dateTime={post.updatedAt}>{formatPostDate(post.updatedAt)}</time></>
          )}{" "}
          · {readingMinutes(post.body)} min read
        </p>

        {post.featuredImage && (
          <img src={post.featuredImage} alt={post.title} width={1200} height={630} loading="eager" decoding="async" className="mb-8 h-auto w-full rounded-2xl border border-border object-cover" />
        )}

        {toc.length > 2 && (
          <nav aria-label="Table of contents" className="mb-8 rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-sm font-bold text-foreground">In this article</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {toc.map((t) => (
                <li key={t.id}><a href={`#${t.id}`} className="text-primary hover:underline">{t.text}</a></li>
              ))}
            </ol>
          </nav>
        )}

        <BlogBody blocks={blocks} />

        {post.faqs.length > 0 && <FaqSection title="Frequently asked questions" faqs={post.faqs} />}

        <div className="my-10 rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-2 text-xl font-bold text-foreground">Ready to find work or hire in Kutch?</h2>
          <p className="mb-4 text-sm text-muted-foreground">{SITE.name} lists vacancies posted by employers across Kutch. No registration is needed to apply.</p>
          <div className="flex flex-wrap gap-3">
            <Button asChild><Link to="/jobs-in/kutch">See jobs in Kutch</Link></Button>
            <Button asChild variant="outline"><Link to="/post-job">Post a job</Link></Button>
          </div>
        </div>

        <p className="mb-10 text-sm text-muted-foreground">
          Share:{" "}
          <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${shareText}%20${shareUrl}`}>WhatsApp</a>{" · "}
          <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`}>Facebook</a>{" · "}
          <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`}>LinkedIn</a>
        </p>

        {related.length > 0 && (
          <section aria-labelledby="related-heading">
            <h2 id="related-heading" className="mb-3 text-xl font-bold text-foreground">Related articles</h2>
            <ul className="space-y-2">
              {related.map((r) => (
                <li key={r.slug}><Link to={`/blog/${r.slug}`} className="text-primary underline underline-offset-2">{r.title}</Link></li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </Layout>
  );
};

export default BlogPostPage;
