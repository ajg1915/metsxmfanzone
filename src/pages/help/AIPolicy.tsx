import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, X } from "lucide-react";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Everything here has to stay true. If the way the site uses AI changes, change this page too.
const USED = [
  ["Articles", "AI helps with research and first drafts. Anthony Gennaro reviews and approves every article before it goes up."],
  ["Newsletter", "AI helps put together the weekly newsletter from our own articles, shows and Mets news."],
  ["Game summaries", "Some short game highlights and recaps are written with AI from the official game stats."],
  ["Artwork", "Some graphics and backgrounds are made or touched up with AI."],
  ["Building the website", "AI tools help us write code, test new features and find problems."],
  ["Office work", "AI tools help us spot things like billing mistakes. A person decides what to do about them."],
];
const NOT_USED = [
  ["Making decisions", "Anthony Gennaro and his team decide what gets published, what comes down and which accounts are removed."],
  ["The community", "We don't run AI members or AI accounts that post as if they were people."],
  ["Mets player projections", "These are worked out from real MLB stats with our own formula, not written by AI."],
  ["Selling your information", "We don't sell member information to AI companies or anyone else."],
  ["Training AI on your account", "We don't use your private account information to train AI of our own."],
];
const RULES = [
  "No accounts created or run by bots or AI",
  "No AI spam, and no using AI to pretend to be someone else",
  "No fake photos, videos, voices, quotes or news passed off as real",
  "No scraping the site with automated tools",
  "No using our articles, podcast, videos, images or member posts to train or test an AI system",
];
const H = ({ children }: { children: string }) => <h2 className="mb-3 text-xl font-semibold text-foreground sm:text-2xl">{children}</h2>;
const link = "font-semibold text-primary hover:underline";

const AIPolicy = () => (
  <div className="min-h-screen bg-background">
    <Helmet>
      <title>AI Policy: How We Use AI | MetsXMFanZone Help Center</title>
      <meta name="description" content="Where MetsXMFanZone uses AI, where it doesn't, our rules on bots and AI accounts, and how we protect members." />
      <link rel="canonical" href="https://metsxmfanzone.com/help/ai-policy" />
    </Helmet>
    <Navigation />
    <main className="pt-12">
      <div className="container mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <Link to="/help-center" className="mb-6 inline-flex min-h-[44px] items-center text-muted-foreground hover:text-primary"><ArrowLeft className="mr-2 h-4 w-4" />Back to Help Center</Link>
        <Card>
          <CardHeader><CardTitle className="text-2xl text-primary sm:text-3xl">AI Policy</CardTitle></CardHeader>
          <CardContent className="space-y-9 text-base leading-relaxed text-muted-foreground">
            <div className="rounded-xl bg-primary/10 p-4">
              <p className="text-lg font-semibold text-foreground">We take AI very seriously. It helps us with some of the work. People make every decision.</p>
            </div>
            <section>
              <H>Where we use AI</H>
              <ul className="space-y-4">{USED.map(([t, d]) => <li key={t} className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" /><span><strong className="block text-foreground">{t}</strong>{d}</span></li>)}</ul>
            </section>
            <section>
              <H>Where we don't</H>
              <ul className="space-y-4">{NOT_USED.map(([t, d]) => <li key={t} className="flex gap-3"><X className="mt-1 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" /><span><strong className="block text-foreground">{t}</strong>{d}</span></li>)}</ul>
            </section>
            <section id="rules" className="scroll-mt-24">
              <H>Rules for everyone on the site</H>
              <ul className="list-disc space-y-2 pl-6">{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
            </section>
            <section>
              <H>How we watch for it</H>
              <p>Sign-up has a built-in bot check, throwaway emails are blocked, and every new account has to confirm its email. Our system flags accounts that act like bots, and a person on our team reviews each one. Members can report a post or comment by tapping the flag on it.</p>
            </section>
            <section>
              <H>What happens if you break the rules</H>
              <p>We can remove your posts and close your account without notice, including any new account you make. We can report illegal activity to law enforcement or the right government agency. Our <Link to="/terms#enforcement" className={link}>Terms of Service</Link> explain this in full.</p>
            </section>
            <section id="research" className="scroll-mt-24">
              <H>How we study the site to improve it</H>
              <p>We look at how people use MetsXMFanZone, such as which pages and features they use, what they tap and where they get stuck, to fix problems and decide what to build next. We don't sell it. See <Link to="/privacy#research" className={link}>how this works and your choices</Link>.</p>
            </section>
            <section>
              <H>Found a mistake or have a question?</H>
              <p>If something on the site looks wrong, or your account was removed by mistake, email <a href="mailto:support@metsxmfanzone.com" className={link}>support@metsxmfanzone.com</a>. We'll look at it and fix it if we got it wrong.</p>
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
    <Footer />
  </div>
);

export default AIPolicy;
