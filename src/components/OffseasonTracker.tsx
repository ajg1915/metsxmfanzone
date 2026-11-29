import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Clock, UserPlus, Lock, UserMinus, ClipboardList } from "lucide-react";
import logo from "@/assets/metsxmfanzone-logo.png";
import data from "@/data/offseason-moves.json";

// Mets offseason tracker: every move so far, each linked to the article that covers it.
// Data lives in src/data/offseason-moves.json (add a line there for each new move).

type Move = { player: string; pos: string; detail: string; date: string; slug: string };
type Group = { key: string; label: string; moves: Move[] };

const ICON: Record<string, typeof UserPlus> = { added: UserPlus, kept: Lock, gone: UserMinus, staff: ClipboardList };
const TONE: Record<string, string> = {
  added: "text-emerald-400 bg-emerald-400/10 border-emerald-400/30",
  kept: "text-primary bg-primary/10 border-primary/30",
  gone: "text-red-400 bg-red-400/10 border-red-400/30",
  staff: "text-sky-300 bg-sky-300/10 border-sky-300/30",
};

const shortDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function useCountdown(iso?: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return null;
  const d = Math.floor(ms / 864e5);
  const h = Math.floor((ms % 864e5) / 36e5);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${Math.floor((ms % 36e5) / 6e4)}m`;
}

export default function OffseasonTracker() {
  const groups = data.groups as Group[];
  const [tab, setTab] = useState(groups[0].key);
  const active = groups.find((g) => g.key === tab) || groups[0];
  const countdown = useCountdown(data.keyDate?.date);

  return (
    <section className="relative overflow-hidden py-6 sm:py-12 md:py-16" aria-labelledby="offseason-tracker">
      <div className="container relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="mb-4 sm:mb-6"
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="glass-card shrink-0 rounded-xl p-1.5 sm:p-2">
              <img src={logo} alt="MetsXMFanZone" className="h-6 w-6 object-contain sm:h-8 sm:w-8" />
            </div>
            <h2 id="offseason-tracker" className="truncate font-bold uppercase leading-none tracking-wide text-foreground text-[26px] sm:text-2xl md:text-3xl">
              Offseason Tracker
            </h2>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            Every Mets move of the {data.season} winter so far. Tap any move for our take.
          </p>
        </motion.div>

        {countdown && (
          <div className="glass-card mb-4 flex items-center justify-between gap-3 rounded-xl border border-primary/30 px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="h-4 w-4 text-primary" /> {data.keyDate.label}
            </span>
            <span className="font-mono text-sm font-bold text-primary">{countdown}</span>
          </div>
        )}

        {/* Tabs with counts */}
        <div className="mb-4 grid grid-cols-4 gap-2" role="tablist">
          {groups.map((g) => {
            const Icon = ICON[g.key] || UserPlus;
            const on = g.key === tab;
            return (
              <button
                key={g.key}
                role="tab"
                aria-selected={on}
                onClick={() => setTab(g.key)}
                className={`glass-card flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 transition-colors ${on ? TONE[g.key] : "border-border/30 text-muted-foreground hover:border-primary/40"}`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-lg font-extrabold leading-none">{g.moves.length}</span>
                <span className="text-[11px] font-semibold uppercase tracking-wide">{g.label}</span>
              </button>
            );
          })}
        </div>

        {/* Moves */}
        <div className="grid min-w-0 grid-cols-1 gap-2.5 md:grid-cols-2">
          {active.moves.map((m, i) => (
            <motion.div
              key={`${active.key}-${m.slug}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              className="min-w-0"
            >
              <Link
                to={`/blog/${m.slug}`}
                className="group glass-card hover-lift glow-blue flex min-w-0 items-center gap-3 rounded-xl p-3.5"
              >
                <span className={`shrink-0 rounded-lg border px-2 py-1 text-[11px] font-bold uppercase ${TONE[active.key]}`}>
                  {m.pos}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-foreground transition-colors group-hover:text-primary">{m.player}</p>
                  <p className="truncate text-sm text-muted-foreground">{m.detail}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-xs text-muted-foreground">{shortDate(m.date)}</span>
                  <ArrowRight className="h-4 w-4 text-primary transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
