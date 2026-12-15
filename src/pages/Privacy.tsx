import { Helmet } from "react-helmet-async";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Link } from "react-router-dom";
import policyVersions from "@/data/policy-versions.json";

const policyDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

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
                such as payments, analytics and hosting, and they may use it only to provide that service to us.
              </p>
              <p className="text-muted-foreground mt-4">
                See <Link to="/help/cookies-data" className="text-primary hover:underline">Cookies &amp; Your Data</Link> for
                a plain-language explanation of what we collect and how cookies are used.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Information We Collect</h2>
              <p className="text-muted-foreground mb-4">We collect several types of information:</p>
              <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                <li>Personal identification information (name, email address, phone number)</li>
                <li>Payment and billing information</li>
                <li>Usage data (pages visited, features used, time spent)</li>
                <li>Device information (IP address, browser type, operating system)</li>
                <li>Cookies and tracking technologies</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">How We Use Your Information</h2>
              <p className="text-muted-foreground mb-4">We use your information to:</p>
              <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                <li>Provide and maintain our services</li>
                <li>Process payments and subscriptions</li>
                <li>Send you updates, newsletters, and promotional content</li>
                <li>Improve user experience and platform functionality</li>
                <li>Detect and prevent fraud or security issues</li>
                <li>Comply with legal obligations</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Data Security</h2>
              <p className="text-muted-foreground">
                We implement industry-standard security measures to protect your data, including encryption, 
                secure servers, and regular security audits. However, no method of transmission over the internet 
                is 100% secure.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Your Rights</h2>
              <p className="text-muted-foreground mb-4">You have the right to:</p>
              <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                <li>Access your personal data</li>
                <li>Correct inaccurate data</li>
                <li>Request deletion of your data</li>
                <li>Opt-out of marketing communications</li>
                <li>Export your data</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Third-Party Services</h2>
              <p className="text-muted-foreground">
                We use third-party services for analytics (Google Analytics), payment processing (PayPal), push notifications, and hosting. 
                These services have their own privacy policies and we encourage you to review them.
              </p>
              <p className="text-muted-foreground mt-4">
                All memberships are secure plans processed by PayPal. We never see or store your card or bank details; we
                keep only your plan type, billing status and PayPal subscription reference so we can give you access
                on all your devices and let you cancel anytime.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-foreground mb-4">Contact Us</h2>
              <p className="text-muted-foreground">
                If you have questions about this Privacy Policy, please contact us at{" "}
                <a href="mailto:privacy@metsxmfanzone.com" className="text-primary hover:underline">
                  privacy@metsxmfanzone.com
                </a>
              </p>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Privacy;
