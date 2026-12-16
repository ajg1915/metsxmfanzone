import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { METSXMFANZONE_SOCIALS } from "@/components/SocialLinksSection";

// The handful of links most fans want. Everything else lives in the site menu.
const QUICK_LINKS: { label: string; to: string; file?: boolean }[] = [
  { label: "Live", to: "/metsxmfanzone" },
  { label: "News", to: "/blog" },
  { label: "Podcast", to: "/podcast" },
  { label: "Community", to: "/community" },
  { label: "Schedule", to: "/mets-schedule-2027" },
  { label: "Scores", to: "/mets-scores" },
  { label: "RSS", to: "/rss.xml", file: true },
  { label: "Highlights", to: "/highlights" },
  { label: "Merch", to: "/merch" },
  { label: "Plans", to: "/pricing" },
  { label: "Help", to: "/help-center" },
];

// MetsXMFanZone's parent company. Business, sponsor and partner contact goes here, not fan support.
const ORANGE_AND_BLUE_MEDIA_URL = "https://ajg1915.github.io/orangeandbluemedia/";

const Footer = () => {
  const navigate = useNavigate();

  return (
    <motion.footer
      initial={{ opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6 }}
      className="relative border-t border-border/60 bg-card/80 backdrop-blur-md"
    >
      <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-10 pb-24 md:py-14">
        {/* Brand, socials, app */}
        <div className="flex flex-col items-center gap-3 text-center md:gap-6 md:flex-row md:justify-between md:text-left">
          <div>
            <h3 className="text-lg font-bold text-primary">MetsXMFanZone</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">Fan-run coverage of the New York Mets</p>
          </div>

          <div className="flex items-center gap-1" aria-label="Follow MetsXMFanZone">
            {METSXMFANZONE_SOCIALS.map(({ name, url, Icon }) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`MetsXMFanZone on ${name}`}
                className="flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-muted hover:text-primary"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        {/* Quick links */}
        <nav aria-label="Footer" className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-y border-border/50 py-3 md:mt-8 md:gap-x-6 md:py-5">
          {QUICK_LINKS.map((l) =>
            l.file ? (
              // The feed is a file from the server, so it needs a plain link, not an in-app route.
              <a key={l.to} href={l.to} target="_blank" rel="noopener" title="MetsXMFanZone news feed (RSS)" className="text-sm text-foreground/80 transition-colors hover:text-primary">
                {l.label}
              </a>
            ) : (
              <Link key={l.to} to={l.to} className="text-sm text-foreground/80 transition-colors hover:text-primary">
                {l.label}
              </Link>
            ),
          )}
        </nav>

        {/* Legal */}
        <div className="mt-3 flex flex-col items-center gap-1.5 text-xs md:mt-5 md:gap-2 text-muted-foreground">
          <div className="flex w-full flex-nowrap items-center justify-between gap-2 whitespace-nowrap text-[11px] sm:w-auto sm:justify-center sm:gap-4 sm:text-xs">
            <Link to="/privacy" className="transition-colors hover:text-primary">Privacy</Link>
            <Link to="/terms" className="transition-colors hover:text-primary">Terms</Link>
            <Link to="/help/cookies-data" className="transition-colors hover:text-primary">Cookies &amp; Data</Link>
            <Link to="/help/vpn" className="transition-colors hover:text-primary">VPN</Link>
            <Link to="/responsible-gambling" className="transition-colors hover:text-primary">Gambling<span className="hidden sm:inline"> Disclosure</span></Link>
            <Link to="/contact" className="transition-colors hover:text-primary">Contact</Link>
          </div>

          {/* Parent company: business, sponsors and partners go through Orange and Blue Media */}
          <div className="mt-2 flex flex-col items-center gap-1.5">
            <a
              href={ORANGE_AND_BLUE_MEDIA_URL}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2.5 rounded-xl border border-[#2F6BFF]/45 bg-[#12294A] px-3.5 py-2 text-left transition-colors hover:border-[#2F6BFF]"
            >
              <img
                src={`${ORANGE_AND_BLUE_MEDIA_URL}assets/icon-192.png`}
                alt=""
                width={32}
                height={32}
                loading="lazy"
                className="h-8 w-8 rounded-lg"
              />
              <span className="leading-tight">
                <span className="block text-[11px] text-muted-foreground">A production of</span>
                <span className="block text-sm font-bold text-foreground">
                  <span className="text-[#F58A3C]">Orange</span> and <span className="text-[#7FA5FF]">Blue</span> Media
                </span>
              </span>
              <span aria-hidden="true" className="ml-1 font-bold text-[#7FA5FF]">&rarr;</span>
            </a>
            <a
              href={`${ORANGE_AND_BLUE_MEDIA_URL}#contact`}
              target="_blank"
              rel="noopener"
              className="text-[11px] text-[#7FA5FF] transition-colors hover:text-primary sm:text-xs"
            >
              Sponsorships, partnerships and business inquiries
            </a>
          </div>
          <p
            onClick={() => navigate("/admin-portal")}
            className="cursor-pointer select-none whitespace-nowrap text-center text-[10px] leading-relaxed opacity-70 sm:whitespace-normal sm:text-[11px]"
            aria-hidden="true"
          >
            &copy; {new Date().getFullYear()} MetsXMFanZone. Not affiliated with MLB or the New York Mets.
          </p>
        </div>
      </div>
    </motion.footer>
  );
};

export default Footer;
