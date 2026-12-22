import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/blog", label: "All articles" },
  { to: "/newspaper", label: "Newspaper" },
];

/** The two views of the blog: the normal article list and the old-newspaper page. */
export default function BlogTabs({ className }: { className?: string }) {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Blog views" className={cn("flex gap-1 border-b border-border", className)}>
      {TABS.map((t) => {
        const on = pathname.replace(/\/$/, "") === t.to;
        return (
          <Link
            key={t.to}
            to={t.to}
            aria-current={on ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-[44px] items-center border-b-[3px] px-4 text-[15px] font-bold outline-none focus-visible:ring-2 focus-visible:ring-primary",
              on ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
