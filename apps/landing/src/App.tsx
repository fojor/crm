import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import { ComparisonSection } from './components/ComparisonSection';
import { CalculatorSection } from './components/CalculatorSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { BottomCtaSection } from './components/BottomCtaSection';
import { Footer } from './components/Footer';

export function App() {
  const dashboardUrl = 'http://localhost:5174';
  const checkoutDemoUrl = 'http://localhost:5173/k9x2w1';

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-200">
      <Navbar dashboardUrl={dashboardUrl} />
      <main className="flex-grow">
        <HeroSection dashboardUrl={dashboardUrl} checkoutDemoUrl={checkoutDemoUrl} />
        <FeaturesSection />
        <ComparisonSection />
        <CalculatorSection />
        <PricingSection dashboardUrl={dashboardUrl} />
        <FaqSection />
        <BottomCtaSection dashboardUrl={dashboardUrl} />
      </main>
      <Footer dashboardUrl={dashboardUrl} checkoutDemoUrl={checkoutDemoUrl} />
    </div>
  );
}

export default App;
