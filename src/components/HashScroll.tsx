import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Links like /terms#copyright go to that part of the page, even when the page is still loading. */
export default function HashScroll() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1));
    if (!/^[a-z][a-z0-9-]*$/i.test(id) || pathname.startsWith("/admin")) return;
    let tries = 0;
    const t = window.setInterval(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView();
      if (el || ++tries > 40) window.clearInterval(t);
    }, 100);
    return () => window.clearInterval(t);
  }, [pathname, hash]);
  return null;
}
