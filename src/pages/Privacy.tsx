import { Helmet } from "react-helmet-async";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Link } from "react-router-dom";
import PolicySections, { type PolicySection } from "@/components/PolicySections";
import policyVersions from "@/data/policy-versions.json";

const policyDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

const SECTIONS: PolicySection[] = [
  { id: "collect", title: "What we collect", text: [<>When you have an account, buy something or visit the site, we collect:</>], list: [<><strong>Account details:</strong> your name, email, phone number if you give it, and what you add to your profile</>, <><strong>Membership and orders:</strong> your plan, billing status, PayPal reference numbers, and the shipping details for merchandise</>, <><strong>What you post:</strong> posts, comments, messages, feedback and reports you send us</>, <><strong>How you use the site:</strong> pages you open, buttons and links you click, the page you came in on, the site that sent you here, and when you log in</>, <><strong>Device:</strong> your browser, device type and IP address</>, <><strong>Rough location:</strong> your country, region and city, worked out from your IP address. We don't collect your exact location.</>, <><strong>Notifications:</strong> a token from your browser or phone if you turn alerts on</>] },
  { id: "research", title: "How we study the site to make it better", text: [<>We look at how people use MetsXMFanZone so we can improve it and decide which new features to build. That includes which pages and features get used, what people tap, where they get stuck, which devices they use, how streams perform, and what members tell us in feedback.</>, <>When you are logged in, this activity can be connected to your account, so we can fix a problem you report. We don't sell this research, and we don't use it to build advertising profiles of you.</>, <>To opt out of Google Analytics, use Google's browser add-on or your browser's privacy settings. To ask about the activity connected to your account, email us.</>] },
  { id: "use", title: "How we use your information", text: [<>We use it to:</>], list: [<>Run the site, the streams, the apps and your membership</>, <>Take payments and ship orders</>, <>Send account emails, game alerts, newsletters and offers. You can unsubscribe from the newsletter and turn off alerts.</>, <>Research and improve the site, and build new features</>, <>Find and stop bots, fake accounts, fraud and security problems</>, <>Enforce our <Link to="/terms" className="text-primary hover:underline">Terms</Link> and protect our legal rights</>, <>Follow the law</>] },
  { id: "ai", title: "AI and your information", text: [<>We may use AI tools to help with office work, such as spotting a billing mistake or an account that acts like a bot. Those tools may see limited account details, like your name, email and plan, only to do that job. A person makes the final decision about your account.</>, <>We don't sell your information to AI companies, and we don't use your private account information to train AI of our own. Read our <Link to="/help/ai-policy" className="text-primary hover:underline">AI Policy</Link> for more.</>] },
  { id: "share", title: "Who helps us run the site", text: [<>These services receive only what they need to do their job. They have their own privacy policies:</>], list: [<><strong>PayPal</strong> takes payments. We never see or store your full card or bank details.</>, <><strong>Google Analytics</strong> counts visits and shows which pages are popular</>, <><strong>Hosting, database and storage companies</strong> keep the site and its data online</>, <><strong>Email and notification companies</strong> deliver our emails and alerts</>, <><strong>An IP lookup service</strong> turns your IP address into a rough location</>, <><strong>AI tools</strong> help us as described above</>], after: [<>We can also share information when the law requires it, to report illegal activity, to protect someone's safety, to defend our legal rights, or if the business is ever sold or merged.</>] },
  { id: "keep", title: "How long we keep it", text: [<>We keep your information while you have an account and as long as we need it for the reasons above. After you close your account we may keep some records, such as payments, for taxes, disputes and the law.</>] },
  { id: "security", title: "Keeping it safe", text: [<>We use encrypted connections, limited admin access and trusted providers to protect your information. No website can promise perfect security, so please use a strong password you don't use anywhere else.</>] },
  { id: "rights", title: "Your choices and rights", text: [<>You can ask us to:</>], list: [<>Show you the information we have about you</>, <>Fix it</>, <>Delete it</>, <>Send you a copy</>, <>Stop marketing emails</>], after: [<>Email us from the address on your account. Depending on where you live, you may have more rights, and we will honor them.</>] },
  { id: "children", title: "Children", text: [<>MetsXMFanZone is not for children under 13, and we don't knowingly collect their information. If you think a child gave us information, email us and we will delete it.</>] },
  { id: "changes", title: "Changes to this policy", text: [<>When we change this policy, we update the date at the top and email members.</>] },
  { id: "contact", title: "Contact us", text: [<>Questions about your privacy: <a href="mailto:support@metsxmfanzone.com" className="text-primary hover:underline">support@metsxmfanzone.com</a>.</>] },
];

const Privacy = () => {
  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Privacy Policy - MetsXMFanZone Data Protection & Privacy</title>
        <meta name="description" content="Read MetsXMFanZone's privacy policy to understand how we collect, use, and protect your personal information and data." />
        <meta name="keywords" content="privacy policy, data protection, user privacy, terms and conditions" />
        <link rel="canonical" href="https://metsxmfanzone.com/privacy" />
        <meta property="og:title" content="Privacy Policy — MetsXMFanZone" />
        <meta property="og:description" content="How MetsXMFanZone collects, uses, and protects your personal information and data." />
        <meta property="og:url" content="https://metsxmfanzone.com/privacy" />
        <meta property="og:type" content="website" />
        <meta name="twitter:title" content="Privacy Policy — MetsXMFanZone" />
        <meta name="twitter:description" content="How MetsXMFanZone collects, uses, and protects your personal information and data." />
      </Helmet>
      <Navigation />
      <main className="pt-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-4xl mx-auto prose prose-lg dark:prose-invert">
            <h1 className="text-2xl sm:text-3xl font-bold text-primary mb-3 sm:mb-4">Privacy Policy</h1>
            <p className="text-muted-foreground mb-8">Last updated: {policyDate(policyVersions.privacy.updated)}</p>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Introduction</h2>
              <p className="text-muted-foreground">
                Welcome to MetsXMFanZone. We respect your privacy and are committed to protecting your personal data. 
                This privacy policy explains how we collect, use, and safeguard your information when you use our platform.
              </p>
            </section>

            <section className="mb-8 rounded-lg border border-primary/30 bg-primary/5 p-4">
              <h2 className="text-2xl font-semibold text-foreground mb-4">We Do Not Sell Your Data</h2>
              <p className="text-muted-foreground">
                We do not sell, rent or trade your personal information to anyone, and we do not share it with advertisers
                or data brokers. The only outside services that receive information are those that help us run the site,
                such as payments, analytics, hosting and email, and they may use it only to provide that service to us.
              </p>
              <p className="text-muted-foreground mt-4">
                See <Link to="/help/cookies-data" className="text-primary hover:underline">Cookies &amp; Your Data</Link> for
                a plain-language explanation of what we collect and how cookies are used.
              </p>
            </section>

            <PolicySections sections={SECTIONS} />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Privacy;
