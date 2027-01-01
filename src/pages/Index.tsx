import { Suspense, useEffect, useState } from "react";
import SEOHead from "@/components/SEOHead";
import Navigation from "@/components/Navigation";
import Hero from "@/components/Hero";
import LightsOn from "@/components/landing/LightsOn";
import { HolidayRibbon } from "@/components/HolidayRibbon";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import SportsNetworksStrip from "@/components/tv/SportsNetworksStrip";


import Footer from "@/components/Footer";
import MemberGearSection from "@/components/MemberGearSection";
import MemberVideoSections from "@/components/podcast/MemberVideoSections";
import ServiceFeedbackCard from "@/components/ServiceFeedbackCard";
import { Skeleton } from "@/components/ui/skeleton";
import LazySection from "@/components/LazySection";
import { isGameDayPreview } from "@/lib/gameDayPreview";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { detectDevice } from "@/hooks/useGuideItems";

import { SHOW_METS_GAME_CENTER } from "@/config/season";

// Lazy load heavy components that are below the fold
const ImmersiveBackground = lazyWithRetry(() => import("@/components/ImmersiveBackground"), "home-immersive-background");
const FreeTrialExpiryBanner = lazyWithRetry(() => import("@/components/FreeTrialExpiryBanner"), "home-free-trial-expiry-banner");
const RegularSeasonSeriesSection = lazyWithRetry(() => import("@/components/RegularSeasonSeriesSection"), "home-game-series-section");
const LiveStreamsSection = lazyWithRetry(() => import("@/components/LiveStreamsSection"), "home-live-streams-section-v2");
const HomePicksRow = lazyWithRetry(() => import("@/components/lineup/HomePicksRow"), "home-picks-row");
const GameDayPreviewBar = lazyWithRetry(() => import("@/components/lineup/GameDayPreviewBar"), "game-day-preview-bar");
const HomeLineupRow = lazyWithRetry(() => import("@/components/lineup/HomeLineupRow"), "home-lineup-row");
const RelatedStreamsSection = lazyWithRetry(() => import("@/components/RelatedStreamsSection"), "home-related-streams-section");

const PlayerOfTheMonthSection = lazyWithRetry(() => import("@/components/PlayerOfTheMonthSection"), "home-player-of-the-month-section");

const SpringTrainingSection = lazyWithRetry(() => import("@/components/HomeSpringTrackerSection").then((m) => ({ default: m.SpringTrainingSection })), "home-spring-training-section");
const BlogSection = lazyWithRetry(() => import("@/components/BlogSection"), "home-blog-section");
const PodcastLivePlayer = lazyWithRetry(() => import("@/components/podcast/PodcastLivePlayer"), "home-podcast-live-player");


const GamecastBanner = lazyWithRetry(() => import("@/components/GamecastBanner"), "home-gamecast-banner");
const AppInstallSection = lazyWithRetry(() => import("@/components/AppInstallSection"), "home-app-install-section");
const PastShowsSection = lazyWithRetry(() => import("@/components/landing/PastShowsSection"), "home-past-shows-section");
const PlansSection = lazyWithRetry(() => import("@/components/landing/PlansSection"), "home-plans-section");
const NewsletterSection = lazyWithRetry(() => import("@/components/NewsletterSection"), "home-newsletter-section");
const OffseasonTracker = lazyWithRetry(() => import("@/components/OffseasonTracker"), "home-offseason-tracker");
const SignedOutLanding = lazyWithRetry(() => import("@/components/landing/SignedOutLanding"), "home-signed-out-landing");
const GetTheAppStrip = lazyWithRetry(() => import("@/components/GetTheAppStrip"), "home-get-the-app-strip");
const OnboardingWalkthrough = lazyWithRetry(() => import("@/components/OnboardingWalkthrough"), "home-onboarding-walkthrough");
const NotificationPrompt = lazyWithRetry(() => import("@/components/NotificationPrompt"), "home-notification-prompt");


// Phones get their own, shorter home page (components/home/PhoneHome.tsx).
const PhoneVisitorHome = lazyWithRetry(() => import("@/components/home/PhoneHome").then((m) => ({ default: m.PhoneVisitorHome })), "home-phone-visitor");
const PhoneMemberHome = lazyWithRetry(() => import("@/components/home/PhoneHome").then((m) => ({ default: m.PhoneMemberHome })), "home-phone-member");

// Section loading skeleton
const SectionSkeleton = ({ height = "h-64" }: { height?: string }) => (
  <div className={`w-full ${height} px-4`}>
    <div className="container mx-auto max-w-7xl">
      <Skeleton className="h-8 w-48 mb-4" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  </div>
);

// Homepage structured data with AEO optimization
const homepageSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": "https://metsxmfanzone.com/#webpage",
  url: "https://metsxmfanzone.com/",
  name: "MetsXMFanZone Podcasts, Live Shows & News",
  description:
    "The ultimate destination where the fans go for podcasts, live shows, news and analysis. Built by MetsXMFanZone.",
  isPartOf: {
    "@id": "https://metsxmfanzone.com/#website",
  },
  about: {
    "@type": "SportsTeam",
    name: "New York Mets",
    sport: "Baseball",
    memberOf: {
      "@type": "SportsOrganization",
      name: "Major League Baseball",
    },
  },
  primaryImageOfPage: {
    "@type": "ImageObject",
    url: "https://metsxmfanzone.com/og-image.png?v=5",
  },
  speakable: {
    "@type": "SpeakableSpecification",
    cssSelector: ["h1", ".hero-description", "section h2"],
  },
};

// AEO: Organization Schema for AI assistants
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://metsxmfanzone.com/#organization",
  name: "MetsXMFanZone",
  alternateName: "MetsXMFanZone.com",
  url: "https://metsxmfanzone.com",
  logo: "https://metsxmfanzone.com/logo-512.png",
  description: "The ultimate destination for the New York Mets, featuring live streams, podcasts, news, and community.",
  foundingDate: "2024",
  sameAs: [
    "https://x.com/metsxmfanzone",
    "https://www.facebook.com/metsxmfanzoneofficial",
    "https://www.instagram.com/metsxmfanzone",
    "https://www.youtube.com/@MetsXMFanZonePodcast",
    "https://www.tiktok.com/@metsxmfanzone"
  ],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    url: "https://metsxmfanzone.com/contact"
  }
};

// AEO: WebSite schema for sitelinks search
const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://metsxmfanzone.com/#website",
  url: "https://metsxmfanzone.com",
  name: "MetsXMFanZone",
  description: "The ultimate destination for the New York Mets - live streams, podcasts, news, and community.",
  publisher: {
    "@id": "https://metsxmfanzone.com/#organization"
  },
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://metsxmfanzone.com/blog?search={search_term_string}"
    },
    "query-input": "required name=search_term_string"
  }
};

// Combined schemas for AEO
const combinedSchemas = [homepageSchema, organizationSchema, websiteSchema];

const Index = () => {
  // Auto lineup fetch removed from homepage to reduce load — triggered by admin instead
  const { user, loading: authLoading } = useAuth();
  const { tier, isAdmin, loading: subLoading } = useSubscription();
  // The wall (like the community) is for paid and trial members; Free is Spring Training streams only
  const canSeeWall = !!user && !subLoading && (isAdmin || tier !== "free");
  // The new signed-out front page is for computers and tablets; phones keep the original home page.
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const signedOut = !authLoading && !user && wide;
  const phoneVisitor = !authLoading && !user && !wide;
  // Stream sections (live streams, game series, premium services) are for signed-in members only.
  const member = !authLoading && !!user;
  const phone = !wide && detectDevice() !== "tv";

  return (
    <div className="min-h-screen bg-background relative">

      {/* Immersive animated background - lazy loaded */}
      <Suspense fallback={null}>
        <ImmersiveBackground />
      </Suspense>

      <SEOHead
        title="MetsXMFanZone Podcasts, Live Shows & News"
        description="The ultimate destination where the fans go for podcasts, live shows, news and analysis. Built by MetsXMFanZone."
        keywords="Mets live streams, New York Mets, Mets highlights, Mets podcast, Mets fan community, MLB streams, Mets games, baseball live stream, Spring Training, Francisco Lindor, Pete Alonso, Citi Field"
        canonical="https://metsxmfanzone.com/"
        ogType="website"
        ogImage="https://metsxmfanzone.com/share/home.jpg?v=6"
        ogImageAlt="MetsXMFanZone - The Ultimate Destination Where The Fans Go"
        structuredData={combinedSchemas}
        pageType="home"
        breadcrumbs={[{ name: "Home", url: "/" }]}
      />
      <Navigation />
      <Suspense fallback={null}>
          <div data-guide="trial-banner"><FreeTrialExpiryBanner /></div>
        </Suspense>
      {phone ? (
        authLoading ? <div className="h-[calc(100svh-8.5rem)] min-h-[460px] bg-[#040a19]" aria-busy="true" /> : (
          <Suspense fallback={<div className="h-[calc(100svh-8.5rem)] min-h-[460px] bg-[#040a19]" aria-busy="true" />}>
            {user ? <PhoneMemberHome /> : <PhoneVisitorHome />}
          </Suspense>
        )
      ) : signedOut ? (
        <main className="relative z-10">
          <Suspense fallback={<SectionSkeleton height="h-screen" />}>
            <SignedOutLanding />
          </Suspense>
        </main>
      ) : (
      <main className="relative z-10 homepage-broadcast-feed">
        {user && <div className="hidden sm:block sm:h-[72px]" aria-hidden="true" />}
        {/* Members keep the article slider; visitors get the "Lights On" opening */}
        <div data-guide="home-hero">
          {user ? <Hero /> : authLoading ? <div className="h-[calc(100svh-8.5rem)] min-h-[460px] bg-[#040a19]" aria-busy="true" /> : <LightsOn variant="home" />}
        </div>
        <HolidayRibbon />

        {/* "How is the service?" for members after 3 days (hides itself otherwise) */}
        {member && (
          <div className="container mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
            <ServiceFeedbackCard />
          </div>
        )}

        {/* Sports networks: shown in TV mode only (see .sports-networks in index.css) */}
        {member && <div data-guide="sports-networks"><SportsNetworksStrip /></div>}

        {/* Live & upcoming */}
        {SHOW_METS_GAME_CENTER && (
          <div data-guide="gamecast">
            <Suspense fallback={<SectionSkeleton height="h-16" />}>
              <GamecastBanner />
            </Suspense>
          </div>
        )}

        {member && (
          <div data-guide="live-streams">
            <Suspense fallback={<SectionSkeleton />}>
              <LiveStreamsSection />
            </Suspense>
          </div>
        )}

        {/* Latest articles, right under Live Streams (visitors have no Live Streams, so right under the opening) */}
        <div data-guide="blog">
          <LazySection fallback={<SectionSkeleton />}>
            <Suspense fallback={<SectionSkeleton />}>
              <BlogSection />
            </Suspense>
          </LazySection>
        </div>

        {/* Today's lineup (hidden until turned on in Admin > Lineup Card) */}
        <div data-guide="lineup-row">
          <Suspense fallback={null}>
            <HomeLineupRow />
            {isGameDayPreview() && <><HomePicksRow /><GameDayPreviewBar /></>}
          </Suspense>
        </div>

        {/* Spring Training, then the premium services */}
        <div data-guide="spring-training">
          <Suspense fallback={<SectionSkeleton />}>
            <SpringTrainingSection />
          </Suspense>
        </div>

        {/* Included Premium Services, under Spring Training; it takes that spot once Spring Training is over */}
        {member && (
          <div data-guide="related-streams">
            <LazySection fallback={<SectionSkeleton />}>
              <Suspense fallback={<SectionSkeleton />}>
                <RelatedStreamsSection />
              </Suspense>
            </LazySection>
          </div>
        )}

        {/* Offseason tracker: signed-out visitors only */}
        {!authLoading && !user && (
          <div data-guide="offseason-tracker">
            <Suspense fallback={<SectionSkeleton />}>
              <OffseasonTracker />
            </Suspense>
          </div>
        )}

        {/* Game series: every Mets series, one card each */}
        {member && (
          <div data-guide="game-series">
            <LazySection fallback={<SectionSkeleton />}>
              <Suspense fallback={<SectionSkeleton />}>
                <RegularSeasonSeriesSection title="Game Series" />
              </Suspense>
            </LazySection>
          </div>
        )}

        {/* Phone visitors who aren't signed in see the plans right on the home page */}
        {phoneVisitor && (
          <div data-guide="plans">
            <Suspense fallback={<SectionSkeleton />}>
              <PlansSection />
            </Suspense>
          </div>
        )}

        <div className="section-divider my-1" />

        {/* Podcasts */}
        <div data-guide="podcast">
          <LazySection fallback={<SectionSkeleton />}>
            <Suspense fallback={<SectionSkeleton />}>
              <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <PodcastLivePlayer showPageLink />
              </div>
            </Suspense>
          </LazySection>
        </div>

        {/* Our YouTube, right under the podcast: signed-in members only (hides itself for visitors) */}
        <div data-guide="member-videos">
          <MemberVideoSections />
        </div>

        {/* MetsXMFanZone gear, right under the podcast section: signed-in members only (hides itself for visitors) */}
        <div data-guide="gear" className="container mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
          <MemberGearSection />
        </div>

        <div className="section-divider my-1" />

        {/* Join or install, with the follow links */}
        {/* Phone visitors already see the plans above; they get the past shows instead */}
        {phoneVisitor && (
          <div data-guide="past-shows" className="px-4">
            <Suspense fallback={null}>
              <PastShowsSection />
            </Suspense>
          </div>
        )}
        {!phoneVisitor && (
          <div data-guide="app-install">
            <LazySection fallback={<SectionSkeleton height="h-48" />}>
              <Suspense fallback={<SectionSkeleton height="h-48" />}>
                <AppInstallSection />
              </Suspense>
            </LazySection>
          </div>
        )}

      </main>
      )}
      {/* Newsletter signup, above the footer for everyone (the phone page has its own, email only) */}
      {!phone && <div className="relative z-10">
        <div data-guide="newsletter">
          <LazySection fallback={<SectionSkeleton height="h-48" />}>
            <Suspense fallback={<SectionSkeleton height="h-48" />}>
              <NewsletterSection />
            </Suspense>
          </LazySection>
        </div>
      </div>}
      {/* How to get the app (a strip, never a popup) */}
      {/* Members find the app in their Account, so the strip is for visitors only */}
      {!user && !phone && (
        <Suspense fallback={null}>
          <div data-guide="app-strip"><GetTheAppStrip /></div>
        </Suspense>
      )}
      <div data-guide="footer"><Footer /></div>
      
      
    </div>
  );
};

export default Index;
