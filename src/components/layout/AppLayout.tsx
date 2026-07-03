import { useState } from "react";
import { Outlet } from "react-router-dom";
import AppSidebar from "./AppSidebar";
import AppTopBar from "./AppTopBar";
import MobileBottomNav from "./MobileBottomNav";
import { SecondaryNav, SecondaryNavMobile } from "./SecondaryNav";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import SubscriptionGuard from "@/components/shared/SubscriptionGuard";
import { CorporateProvider } from "@/hooks/useCorporateAuth";
import CurrencySync from "@/components/shared/CurrencySync";

const AppLayout = () => {
  // Rail fixado aberto pelo hambúrguer (além do hover). Compartilhado topbar↔rail.
  const [navOpen, setNavOpen] = useState(false);

  return (
    <CorporateProvider>
      <CurrencySync />
      <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
        <AppTopBar navOpen={navOpen} onToggleNav={() => setNavOpen((o) => !o)} />
        <div className="flex min-h-0 flex-1">
          <AppSidebar navOpen={navOpen} setNavOpen={setNavOpen} />
          <SecondaryNav />
          <main className="flex-1 overflow-auto pb-20 lg:pb-0">
            <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              <ErrorBoundary>
                <SubscriptionGuard>
                  <SecondaryNavMobile />
                  <Outlet />
                </SubscriptionGuard>
              </ErrorBoundary>
            </div>
          </main>
        </div>
        <MobileBottomNav />
      </div>
    </CorporateProvider>
  );
};

export default AppLayout;
