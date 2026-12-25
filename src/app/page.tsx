import { Cta } from "@/components/landing/cta";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { OrderStory } from "@/components/landing/order-story";
import { SarvamStack } from "@/components/landing/sarvam-stack";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <OrderStory />
        <Features />
        <SarvamStack />
        <Cta />
      </main>
      <SiteFooter />
    </>
  );
}
