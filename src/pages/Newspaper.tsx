import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import BlogTabs from "@/components/blog/BlogTabs";
import { cleanArticleHtml } from "@/components/blog/ArticleBody";
import { getPublishedArticle, listPublishedArticles, type Article } from "@/lib/articlesApi";
import "@/styles/newspaper.css";

// The blog as an old newspaper: newest article on the front page, every article as a cut-out clipping.
// Articles and photos come from the articles service (Cloudflare), so new posts show up here on their own.

const ET = "America/New_York";
const FONTS =
  "https://fonts.googleapis.com/css2?family=League+Gothic&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;0,6..72,800;1,6..72,500&family=UnifrakturCook:wght@700&display=swap";
const FIRST_SPRING_GAME = new Date("2027-02-19T00:00:00-05:00");
const PAGE = 60;

const when = (p: Article) => new Date(p.published_at || p.created_at);
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { timeZone: ET, ...o });
const longDate = (d: Date) => fmt(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const monthOf = (p: Article) => fmt(when(p), { month: "long", year: "numeric" });
const summary = (p: Article) => (p.excerpt || p.meta_description || "").trim();
const isHtml = (s: string) => /<\/?[a-z][\s\S]*>/i.test(s);

const paragraphs = (content: string) => {
  if (!isHtml(content)) return content.split(/\n+/).map((t) => t.trim()).filter(Boolean);
  const doc = new DOMParser().parseFromString(cleanArticleHtml(content), "text/html");
  return [...doc.querySelectorAll("p")].map((p) => (p.textContent || "").trim()).filter(Boolean);
};

/** A slightly uneven, scissor-cut outline. The same number always gives the same cut. */
const cut = (k: number) => {
  const r = (n: number) => {
    const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5;
    return ((x - Math.floor(x)) * 5).toFixed(1);
  };
  const a: string[] = [];
  const m = 7;
  for (let i = 0; i <= m; i++) a.push(`${(i / m) * 100}% ${r(i)}px`);
  for (let i = 1; i < m; i++) a.push(`calc(100% - ${r(i + 20)}px) ${(i / m) * 100}%`);
  for (let i = m; i >= 0; i--) a.push(`${(i / m) * 100}% calc(100% - ${r(i + 40)}px)`);
  for (let i = m - 1; i > 0; i--) a.push(`${r(i + 60)}px ${(i / m) * 100}%`);
  return `polygon(${a.join()})`;
};

/** Older articles sit on darker paper. */
const tone = (p: Article) => {
  const n = Math.max(0, Math.min(12, (Date.now() - when(p).getTime()) / 2.63e9));
  return `hsl(${42 - n * 0.4} ${50 + n * 0.6}% ${82 - n * 0.9}%)`;
};

function Photo({ post, className = "", eager = false }: { post: Article; className?: string; eager?: boolean }) {
  const [bad, setBad] = useState(false);
  if (!post.featured_image_url || bad) return null;
  return (
    <span className={`np-photo ${className}`}>
      <img src={post.featured_image_url} alt="" loading={eager ? undefined : "lazy"} decoding="async" onError={() => setBad(true)} />
    </span>
  );
}

export default function Newspaper() {
  const [posts, setPosts] = useState<Article[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [leadText, setLeadText] = useState<string[]>([]);
  const [month, setMonth] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [params, setParams] = useSearchParams();
  const slug = params.get("story");
  const openedHere = useRef(false);

  useEffect(() => {
    if (document.getElementById("np-fonts")) return;
    const l = document.createElement("link");
    l.id = "np-fonts";
    l.rel = "stylesheet";
    l.href = FONTS;
    document.head.appendChild(l);
  }, []);

  useEffect(() => {
    let live = true;
    listPublishedArticles({ limit: 500 })
      .then((list) => {
        if (!live) return;
        const sorted = [...list].sort((a, b) => when(b).getTime() - when(a).getTime());
        setPosts(sorted);
        setMonth(sorted[0] ? monthOf(sorted[0]) : "");
        setState("ready");
        if (sorted[0])
          getPublishedArticle(sorted[0].slug)
            .then((a) => live && setLeadText(paragraphs(a?.content || "").slice(0, 5)))
            .catch(() => {});
      })
      .catch(() => live && setState("error"));
    return () => {
      live = false;
    };
  }, []);

  const months = useMemo(() => {
    const m = new Map<string, number>();
    posts.forEach((p) => m.set(monthOf(p), (m.get(monthOf(p)) || 0) + 1));
    return [...m];
  }, [posts]);

  const term = q.trim().toLowerCase();
  const list = useMemo(
    () =>
      posts
        .map((p, i) => [p, i] as const)
        .filter(([p]) => (term ? `${p.title} ${summary(p)} ${(p.tags || []).join(" ")}`.toLowerCase().includes(term) : monthOf(p) === month)),
    [posts, term, month],
  );

  const open = (p: Article) => {
    openedHere.current = true;
    setParams({ story: p.slug });
  };
  const swap = (p: Article) => setParams({ story: p.slug }, { replace: true });
  const close = useCallback(() => {
    if (openedHere.current) {
      openedHere.current = false;
      window.history.back(); // so the phone's Back button and Close do the same thing
    } else setParams({}, { replace: true });
  }, [setParams]);

  const at = slug ? posts.findIndex((p) => p.slug === slug) : -1;
  const daysLeft = Math.ceil((FIRST_SPRING_GAME.getTime() - Date.now()) / 864e5);
  const [lead, ...rest] = posts;
  const head = (p: Article) => (
    <button type="button" className="np-open" onClick={() => open(p)}>
      {p.title}
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SEOHead
        title="Mets Newspaper: Every Article, Old-School | MetsXMFanZone"
        description="Read every MetsXMFanZone Mets article the old way: a front page with today's lead story and a wall of newspaper clippings going back through the archive."
        canonical="https://metsxmfanzone.com/newspaper"
      />
      <Navigation />
      <main className="np flex-1 pb-24 pt-16 md:pt-24">
        <div className="np-wrap">
          <BlogTabs className="np-tabs" />

          <div className="np-sheet" role="region" aria-label="Front page">
            <div className="np-paper np-front">
              <header className="np-plate">
                <p className="np-ear">
                  <b>
                    By fans,
                    <br />
                    for fans
                  </b>
                </p>
                <h1>
                  <span>MetsXMFanZone</span>Newspaper
                </h1>
                <p className="np-ear np-right">
                  {daysLeft > 0 ? (
                    <>
                      <b>{daysLeft === 1 ? "1 day" : `${daysLeft} days`}</b>to the first spring game, Feb. 19 against the Marlins
                    </>
                  ) : (
                    <b>Let's go Mets</b>
                  )}
                </p>
              </header>
              <p className="np-date">
                <span>{longDate(new Date())}</span>
                <span>{posts.length > 0 && `${posts.length} stories in the archive`}</span>
                <span>Mets news and opinion by Anthony Gennaro</span>
              </p>

              {state === "loading" && <p className="np-wait">Setting the type...</p>}
              {state === "error" && <p className="np-wait">The stories did not load. Refresh the page to try again.</p>}
              {state === "ready" && !lead && <p className="np-wait">No stories yet. Check back soon.</p>}

              {lead && (
                <div className="np-news">
                  <article className="np-lead">
                    <h2>{head(lead)}</h2>
                    <p className="np-deck">{summary(lead)}</p>
                    <p className="np-by">By Anthony Gennaro, {fmt(when(lead), { month: "long", day: "numeric" })}</p>
                    <Photo post={lead} className="np-wide" eager />
                    <div className="np-cols">
                      {leadText.map((t, i) => (
                        <p key={i} className={i ? undefined : "np-first"}>
                          {t}
                        </p>
                      ))}
                      <button type="button" className="np-jump" onClick={() => open(lead)}>
                        Continue this story
                      </button>
                    </div>
                  </article>
                  <div className="np-side">
                    {rest.slice(0, 3).map((p) => (
                      <article key={p.id}>
                        <Photo post={p} />
                        <h3>{head(p)}</h3>
                        <p>{summary(p)}</p>
                      </article>
                    ))}
                  </div>
                  <div className="np-row">
                    {rest.slice(3, 7).map((p) => (
                      <article key={p.id}>
                        <Photo post={p} />
                        <h3>{head(p)}</h3>
                        <p className="np-by">{fmt(when(p), { month: "long", day: "numeric" })}</p>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {posts.length > 0 && (
            <div className="np-clips" role="region" aria-label="Clippings">
              <div className="np-head">
                <h2>{term ? `${list.length} ${list.length === 1 ? "clipping" : "clippings"} found` : "The clippings"}</h2>
                <label>
                  Search every story
                  <input
                    type="search"
                    value={q}
                    placeholder="Skubal, lockout, Lindor"
                    autoComplete="off"
                    onChange={(e) => {
                      setQ(e.target.value);
                      setShown(PAGE);
                    }}
                  />
                </label>
              </div>
              <div className="np-months" role="group" aria-label="Pick a month">
                {months.map(([m, n]) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={!term && m === month}
                    onClick={() => {
                      setMonth(m);
                      setQ("");
                      setShown(PAGE);
                    }}
                  >
                    {m} ({n})
                  </button>
                ))}
              </div>
              {list.length === 0 && <p className="np-none">No clipping matches that. Try a player's last name.</p>}
              <div className="np-board">
                {list.slice(0, shown).map(([p, i]) => {
                  const fresh = Date.now() - when(p).getTime() < 3 * 864e5;
                  return (
                    <div
                      key={p.id}
                      className={`np-clip ${["", "g", "", "k", "g", ""][i % 6]} ${fresh ? "new" : ""} ${i % 4 === 1 ? "tape" : ""}`}
                      style={
                        {
                          "--r": `${[-0.9, 0.6, -0.3, 1.1, -0.6, 0.4, 0.9][i % 7]}deg`,
                          "--tone": tone(p),
                          "--at": `${-(i * 137) % 900}px ${-(i * 211) % 900}px`,
                        } as CSSProperties
                      }
                    >
                      <button type="button" style={{ clipPath: cut(i + 1) }} onClick={() => open(p)}>
                        <time dateTime={p.published_at || p.created_at}>
                          {fmt(when(p), { month: "long", day: "numeric", year: "numeric" })}
                          {fresh && (
                            <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                              <path d="M12 9C40-3 96 2 97 20 98 38 6 42 3 22 1 8 50 1 88 7" fill="none" stroke="#ff5910" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                            </svg>
                          )}
                        </time>
                        <strong>{p.title}</strong>
                        <Photo post={p} />
                        <span className="np-sum">{summary(p)}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
              {list.length > shown && (
                <button type="button" className="np-more" onClick={() => setShown((n) => n + PAGE)}>
                  Show more clippings
                </button>
              )}
            </div>
          )}
        </div>
      </main>
      {at >= 0 && (
        <Reader
          post={posts[at]}
          index={at}
          onClose={close}
          onNewer={at > 0 ? () => swap(posts[at - 1]) : undefined}
          onOlder={at < posts.length - 1 ? () => swap(posts[at + 1]) : undefined}
        />
      )}
      <Footer />
    </div>
  );
}

function Reader({ post, index, onClose, onNewer, onOlder }: { post: Article; index: number; onClose: () => void; onNewer?: () => void; onOlder?: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [full, setFull] = useState<{ slug: string; content: string } | "error" | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const d = box.current;
    if (d && !d.open) d.showModal();
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = was;
    };
  }, []);

  useEffect(() => {
    let live = true;
    setFull(null);
    box.current?.scrollTo(0, 0);
    getPublishedArticle(post.slug)
      .then((a) => live && setFull(a ? { slug: post.slug, content: a.content || "" } : "error"))
      .catch(() => live && setFull("error"));
    return () => {
      live = false;
    };
  }, [post.slug]);

  const html = useMemo(() => {
    if (!full || full === "error") return "";
    if (isHtml(full.content)) return cleanArticleHtml(full.content);
    const d = document.createElement("div");
    paragraphs(full.content).forEach((t) => {
      const p = document.createElement("p");
      p.textContent = t;
      d.appendChild(p);
    });
    return d.innerHTML;
  }, [full]);

  // Keep swipes inside the reader, so pulling down at the top doesn't reload the whole site.
  const hold = (e: React.TouchEvent) => e.stopPropagation();

  return (
    <dialog
      ref={box}
      className="np np-reader"
      aria-labelledby="np-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onNewer?.();
        if (e.key === "ArrowRight") onOlder?.();
      }}
      onTouchStart={hold}
      onTouchMove={hold}
      onTouchEnd={hold}
    >
      <div className="np-tools">
        <button type="button" disabled={!onNewer} onClick={onNewer}>Newer</button>
        <button type="button" className="np-older" disabled={!onOlder} onClick={onOlder}>Older</button>
        <button type="button" aria-label="Smaller text" onClick={() => setZoom((z) => Math.max(0.9, z - 0.15))}>A−</button>
        <button type="button" aria-label="Larger text" onClick={() => setZoom((z) => Math.min(1.5, z + 0.15))}>A+</button>
        <button type="button" className="np-x" autoFocus onClick={onClose}>Close</button>
      </div>
      <div className="np-page" key={post.slug} style={{ "--z": zoom, "--tone": tone(post) } as CSSProperties}>
        <div className="np-sheet">
          <article className="np-paper" style={{ clipPath: cut(index + 1) }}>
            <p className="np-run">
              <span>MetsXMFanZone Newspaper</span>
              <span>{longDate(when(post))}</span>
            </p>
            <h2 id="np-title">{post.title}</h2>
            <p className="np-deck">{summary(post)}</p>
            <p className="np-by">By Anthony Gennaro</p>
            <Photo post={post} className="np-whole" eager />
            {full === null && <p className="np-wait">Unfolding the story...</p>}
            {full === "error" && <p className="np-wait">This story did not load. Try again from the blog page below.</p>}
            {html && <div className="np-cols np-story" dangerouslySetInnerHTML={{ __html: html }} />}
            <Link className="np-full" to={`/blog/${post.slug}`}>Listen or share on the blog page</Link>
          </article>
        </div>
      </div>
    </dialog>
  );
}
