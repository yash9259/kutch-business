import { Fragment } from "react";
import { Link } from "react-router-dom";
import type { Block } from "@/lib/blog";

// Inline markup: [text](/path or https://...) and **bold**. Keep in sync with inline() in scripts/generate-seo.mjs.
const renderInline = (text: string) => {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const [, label, href] = link;
      return /^https?:\/\//.test(href) ? (
        <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{label}</a>
      ) : (
        <Link key={i} to={href} className="text-primary underline underline-offset-2">{label}</Link>
      );
    }
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
};

const BlogBody = ({ blocks }: { blocks: Block[] }) => (
  <div className="space-y-4 leading-relaxed text-foreground/90">
    {blocks.map((b, i) => {
      switch (b.type) {
        case "h2":
          return <h2 key={i} id={b.id} className="scroll-mt-24 pt-4 text-2xl font-bold text-foreground">{b.text}</h2>;
        case "h3":
          return <h3 key={i} id={b.id} className="scroll-mt-24 pt-2 text-xl font-semibold text-foreground">{b.text}</h3>;
        case "ul":
          return <ul key={i} className="list-disc space-y-1.5 pl-6">{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ul>;
        case "ol":
          return <ol key={i} className="list-decimal space-y-1.5 pl-6">{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ol>;
        default:
          return <p key={i}>{renderInline(b.text)}</p>;
      }
    })}
  </div>
);

export default BlogBody;
