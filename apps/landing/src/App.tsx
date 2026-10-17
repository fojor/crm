import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { InteractiveDemoSection } from './components/InteractiveDemoSection';
import { FeaturesSection } from './components/FeaturesSection';
import { ComparisonSection } from './components/ComparisonSection';
import { CalculatorSection } from './components/CalculatorSection';
import { PricingSection } from './components/PricingSection';
import { FaqSection } from './components/FaqSection';
import { BottomCtaSection } from './components/BottomCtaSection';
import { Footer } from './components/Footer';
import { FeedbackModal } from './components/FeedbackModal';
import { FeedbackType } from '@crm/validation';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { DataDeletionPage } from './pages/DataDeletionPage';

export function App() {
  const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost';
  const defaultDashboard = isLocal ? 'http://localhost:5174' : 'https://app.indirect.biz';
  const defaultCheckout = isLocal ? 'http://localhost:5173' : 'https://pay.indirect.biz';
  const defaultApi = isLocal ? 'http://localhost:3000' : 'https://api.indirect.biz';

  const dashboardUrl = (import.meta as any).env?.VITE_DASHBOARD_URL || defaultDashboard;
  const dashboardDemoUrl = `${dashboardUrl}?demo=true`;
  const checkoutUrl = (import.meta as any).env?.VITE_CHECKOUT_URL || defaultCheckout;
  const checkoutDemoUrl = `${checkoutUrl}/k9x2w1`;
  const apiUrl = (import.meta as any).env?.VITE_API_URL || defaultApi;

  // Lightweight SPA Routing
  const normalizePath = (path: string): string => {
    const clean = path.replace(/\/+$/, '');
    return clean === '' ? '/' : clean;
  };

  const [currentPath, setCurrentPath] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return normalizePath(window.location.pathname);
    }
    return '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = (path: string) => {
    if (typeof window === 'undefined') return;

    if (path.startsWith('#')) {
      const targetElement = document.querySelector(path);
      if (targetElement) {
        targetElement.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const normalized = normalizePath(path);
    if (normalized !== currentPath) {
      window.history.pushState({}, '', path);
      setCurrentPath(normalized);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  // Керування модалкою зворотного зв'язку / листа очікування PRO
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackInitialType, setFeedbackInitialType] = useState<FeedbackType>('PRO_WAITLIST');

  const handleOpenFeedback = (type: FeedbackType = 'GENERAL_FEEDBACK') => {
    setFeedbackInitialType(type);
    setIsFeedbackOpen(true);
  };

  const handleOpenProWaitlist = () => {
    setFeedbackInitialType('PRO_WAITLIST');
    setIsFeedbackOpen(true);
  };

  // Render individual legal pages if matched
  if (currentPath === '/terms') {
    return <TermsPage onNavigate={handleNavigate} />;
  }

  if (currentPath === '/privacy') {
    return <PrivacyPage onNavigate={handleNavigate} />;
  }

  if (currentPath === '/data-deletion') {
    return <DataDeletionPage onNavigate={handleNavigate} />;
  }

  // Default: Landing Page
  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-200">
      <Navbar
        dashboardUrl={dashboardUrl}
        checkoutDemoUrl={checkoutDemoUrl}
        onOpenFeedback={handleOpenFeedback}
      />
      <main className="flex-grow">
        <HeroSection
          dashboardUrl={dashboardUrl}
          checkoutDemoUrl={checkoutDemoUrl}
          dashboardDemoUrl={dashboardDemoUrl}
        />
        <InteractiveDemoSection
          checkoutDemoUrl={checkoutDemoUrl}
          dashboardDemoUrl={dashboardDemoUrl}
        />
        <FeaturesSection />
        <ComparisonSection />
        <CalculatorSection />
        <PricingSection
          dashboardUrl={dashboardUrl}
          onOpenProWaitlist={handleOpenProWaitlist}
        />
        <FaqSection />
        <BottomCtaSection dashboardUrl={dashboardUrl} />
      </main>
      <Footer
        dashboardUrl={dashboardUrl}
        checkoutDemoUrl={checkoutDemoUrl}
        onOpenFeedback={handleOpenFeedback}
        onNavigate={handleNavigate}
      />

      {/* Модальне вікно заявки на PRO або зворотного зв'язку */}
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        initialType={feedbackInitialType}
        apiUrl={apiUrl}
      />
    </div>
  );
}

export default App;
