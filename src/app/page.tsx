import Header from "@/components/Header";
import Hero from "@/components/Hero";
import SportsStrip from "@/components/SportsStrip";
import HowItWorks from "@/components/HowItWorks";
import RolesTabs from "@/components/RolesTabs";
import ProjectSection from "@/components/ProjectSection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <SportsStrip />
        <HowItWorks />
        <RolesTabs />
        <ProjectSection />
        <CTASection />
      </main>
      <Footer />
    </>
  );
}
