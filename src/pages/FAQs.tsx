import { Link } from "react-router-dom";
import SEOHead, { generateFAQSchema } from "@/components/SEOHead";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Send, MessageCircle } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const FAQs = () => {
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("contact_submissions").insert({
        name: contactForm.name.trim(),
        email: contactForm.email.trim(),
        subject: contactForm.subject.trim() || null,
        message: contactForm.message.trim(),
        user_id: user?.id || null,
      } as any);
      if (error) throw error;
      toast.success("Your question has been submitted! We'll get back to you soon.");
      setContactForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      toast.error("Failed to submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const faqs = [
    {
      question: "What is MetsXMFanZone?",
      answer: "MetsXMFanZone is your ultimate destination for exclusive New York Mets content, including live streams, game highlights, community discussions, and in-depth analysis.",
    },
    {
      question: "How do I watch live streams?",
      answer: "Navigate to the Live section from the main menu or click on any live stream card on the homepage. Premium subscribers get access to all live content.",
    },
    {
      question: "What's the difference between Free and Premium plans?",
      answer: "Weekly ($3.99) includes MetsXMFanZone and Spring Training streams in standard quality on 1 device, with no premium features. Monthly ($9.99) includes everything: every stream, Apple TV, Prime Video and Peacock game events, highlights, HD quality, ad-free viewing, up to 2 devices and the apps. Annual plan ($119.88/year) includes everything in Premium plus 2 months free savings.",
    },
    {
      question: "Can I switch between monthly and yearly billing?",
      answer: "Yes! You can switch between monthly and annual billing anytime from your account settings. When you switch to annual, you'll save the equivalent of 2 months compared to monthly billing.",
    },
    {
      question: "What payment methods do you accept?",
      answer: "We accept PayPal and all major credit/debit cards through our secure payment processing partners.",
    },
    {
      question: "Can I cancel my subscription anytime?",
      answer: "Yes! You can cancel your subscription at any time from your account settings. Your access will continue until the end of your billing period.",
    },
    {
      question: "How do I join the community?",
      answer: "Sign in with your membership and head to the Community section. You can post, comment, and engage with other MetsXMFanZone members instantly.",
    },
    {
      question: "Is there a mobile app?",
      answer: "Yes! Our website is fully responsive and works great on mobile browsers. You can also add it to your home screen for an app-like experience using PWA technology.",
    },
    {
      question: "How often is new content added?",
      answer: "We add new content daily, including game highlights, analysis videos, blog posts, and live streams during the baseball season.",
    },
    {
      question: "Can I watch on multiple devices?",
      answer: "Weekly allows 1 device at a time. Monthly and Yearly allow streaming on up to 2 devices simultaneously. Accounts found accessing from more than 2 devices may face restrictions.",
    },
    {
      question: "What happens to my unused access?",
      answer: "Your subscription access remains valid until the end of your billing period. If you cancel, you can continue using premium features until that date.",
    },
    {
      question: "How do I report inappropriate content?",
      answer: "Tap the flag on any post or comment and pick a reason. Our moderation team reviews all reports within 24 hours.",
    },
    {
      question: "Are there any blackouts on MetsXMFanZone streams?",
      answer: "No! There are absolutely no blackouts on any of our streams. You can watch every game without restrictions. If there is ever a rare schedule change or stream update, we will announce it on our Social Wall or on our official social media channels — so make sure to follow us to stay informed.",
    },
  ];

  // AI and bots. Only say what the site really does: sign-up has a hidden bot trap, new accounts confirm
  // their email, and posting is for members.
  const aiFaqs = [
    {
      question: "Are your articles written by AI?",
      answer: "AI helps with research and first drafts. Anthony Gennaro reviews and approves every article before it goes up.",
    },
    {
      question: "Who makes the decisions at MetsXMFanZone?",
      answer: "People do. Anthony Gennaro and his team make every decision about the website: what gets published, what comes down, and which accounts are removed. AI never makes that call.",
    },
    {
      question: "Are bots or AI-made accounts allowed?",
      answer: "No. MetsXMFanZone is for real people. Accounts created or run by bots or AI are not allowed, and we take them down when we find them.",
    },
    {
      question: "Is AI being watched on the website?",
      answer: "Yes. We watch sign-ups, posts and comments for bots and AI-made accounts. Sign-up has a built-in bot check, throwaway emails are blocked, and every new account has to confirm its email. Our system flags accounts that act like bots, and a person on our team reviews each one.",
    },
    {
      question: "What happens if someone tries it?",
      answer: "We take AI very seriously. Anything that breaks our policies gives us the right to remove your posts and close your account without notice. Trying again with a new account gets that one removed too.",
    },
    {
      question: "Will you report me?",
      answer: "If it breaks the law, yes. We can report fraud, scams, threats, hacking or pretending to be someone else to law enforcement and the right government agency, such as the FTC or the FBI's Internet Crime Complaint Center, and we'll share what they legally ask for.",
    },
    {
      question: "Can I use AI in my posts or comments?",
      answer: "Don't use AI to spam, to pretend to be someone else, or to pass off fake photos, quotes or news as real. We remove posts like that, and repeat offenders lose their account.",
    },
    {
      question: "How do I report a bot or a fake account?",
      answer: "Tap the flag on any post or comment in the community and pick a reason. You can also email support@metsxmfanzone.com with the name on the account and what you saw.",
    },
    {
      question: "What if my account was removed by mistake?",
      answer: "Email support@metsxmfanzone.com from the address on your account. A real person will look at it, and if we got it wrong we'll fix it.",
    },
  ];

  const list = (items: typeof faqs, prefix: string) => (
    <Accordion type="single" collapsible className="w-full space-y-0">
      {items.map((faq, index) => (
        <AccordionItem key={index} value={`${prefix}-${index}`} className="border-b border-border py-1">
          <AccordionTrigger className="text-left text-base sm:text-lg font-medium text-foreground hover:no-underline py-4">
            {faq.question}
          </AccordionTrigger>
          <AccordionContent className="text-muted-foreground text-base pb-4">{faq.answer}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Frequently Asked Questions - Help & Support"
        description="Find answers to common questions about MetsXMFanZone subscriptions, live streams, content access, and more. Get help with your account and features."
        keywords="Mets FAQs, MetsXM help, support questions, streaming help, subscription FAQ"
        canonical="https://www.metsxmfanzone.com/faqs"
        structuredData={generateFAQSchema([...faqs, ...aiFaqs])}
        pageType="faq"
      />
      <Navigation />
      <main className="pt-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-4xl">
          <div className="text-center mb-8 sm:mb-12">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-foreground mb-3">
              Frequently Asked Questions
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto">
              Find quick answers to common questions about MetsXMFanZone
            </p>
          </div>

          <div className="w-full">{list(faqs, "item")}</div>

          <section id="ai" aria-labelledby="ai-heading" className="mt-12 scroll-mt-24">
            <h2 id="ai-heading" className="text-2xl sm:text-3xl font-bold text-foreground">AI and bots</h2>
            <p className="mt-2 mb-3 text-base text-muted-foreground">MetsXMFanZone is a place for real people. We take AI seriously, and here is how we keep it that way. <Link to="/help/ai-policy" className="font-semibold text-primary hover:underline">Read our full AI Policy</Link>.</p>
            {list(aiFaqs, "ai")}
          </section>

          {/* Contact Form Section */}
          <Card className="mt-12 border-primary/20">
            <CardHeader className="text-center">
              <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <MessageCircle className="w-7 h-7 text-primary" />
              </div>
              <CardTitle className="text-xl sm:text-2xl text-primary">Still Have Questions?</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">Send us a message and we'll get back to you as soon as possible.</p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleContactSubmit} className="space-y-4 max-w-lg mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="contact-name">Name *</Label>
                    <Input
                      id="contact-name"
                      placeholder="Your name"
                      value={contactForm.name}
                      onChange={(e) => setContactForm(prev => ({ ...prev, name: e.target.value }))}
                      maxLength={100}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact-email">Email *</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      placeholder="your@email.com"
                      value={contactForm.email}
                      onChange={(e) => setContactForm(prev => ({ ...prev, email: e.target.value }))}
                      maxLength={255}
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-subject">Subject</Label>
                  <Input
                    id="contact-subject"
                    placeholder="What's this about?"
                    value={contactForm.subject}
                    onChange={(e) => setContactForm(prev => ({ ...prev, subject: e.target.value }))}
                    maxLength={200}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-message">Message *</Label>
                  <Textarea
                    id="contact-message"
                    placeholder="Tell us your question or concern..."
                    value={contactForm.message}
                    onChange={(e) => setContactForm(prev => ({ ...prev, message: e.target.value }))}
                    maxLength={1000}
                    rows={5}
                    required
                  />
                </div>
                <Button type="submit" disabled={submitting} className="w-full">
                  <Send className="w-4 h-4 mr-2" />
                  {submitting ? "Sending..." : "Submit Question"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default FAQs;