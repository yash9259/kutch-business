import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export interface Crumb {
  name: string;
  path: string;
}

/** Visible breadcrumb trail built from real <a> links. Pair with breadcrumbJsonLd() in <Seo>. */
const Breadcrumbs = ({ items }: { items: Crumb[] }) => (
  <nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted-foreground">
    <ol className="flex flex-wrap items-center gap-1.5">
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <li key={c.path} className="flex items-center gap-1.5">
            {last ? (
              <span aria-current="page" className="font-medium text-foreground">{c.name}</span>
            ) : (
              <>
                <Link to={c.path} className="hover:text-primary transition-colors">{c.name}</Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </li>
        );
      })}
    </ol>
  </nav>
);

export default Breadcrumbs;
