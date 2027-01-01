"use client";

import { useMemo, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { navItems, navKeyFor } from "@/lib/data/nav";
import dynamic from "next/dynamic";

const SosPanel = dynamic(() => import("@/components/modals/SosPanel").then((m) => m.SosPanel), {
  ssr: false,
});
const OfflineSyncModal = dynamic(
  () => import("@/components/layout/OfflineSyncModal").then((m) => m.OfflineSyncModal),
  { ssr: false },
);
import {
  AppSidebar,
  LandscapeRail,
  MobileBottomNav,
  MobileHeader,
} from "@/components/layout/AppShellNavigation";
import { RoleSwitcherFab } from "@/components/layout/RoleSwitcherFab";
import { AnimatedSidebarProvider } from "@/components/motion/animated-sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const [sosOpen, setSosOpen] = useState(false);
  const [sosInitialAms, setSosInitialAms] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarMinimized, setSidebarMinimized] = useState(false);

  // Start synced with the server render ("online"), then adopt the real value
  // after mount. Reading navigator.onLine during first client render caused a
  // hydration mismatch for offline users (server Online vs client Offline).
  const [isOnline, setIsOnline] = useState(true);
  const [forceOffline, setForceOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedForce = localStorage.getItem("force_offline") === "true";
    setForceOffline(savedForce);
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleOpenSos = () => {
      setSosInitialAms(false);
      setSosOpen(true);
    };
    const handleOpenAms = () => {
      setSosInitialAms(true);
      setSosOpen(true);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("paila_open_sos", handleOpenSos);
    window.addEventListener("paila_open_sos_ams", handleOpenAms);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("paila_open_sos", handleOpenSos);
      window.removeEventListener("paila_open_sos_ams", handleOpenAms);
    };
  }, []);

  const isOffline = forceOffline || !isOnline;

  const handleForceOfflineToggle = () => {
    const nextVal = !forceOffline;
    setForceOffline(nextVal);
    localStorage.setItem("force_offline", String(nextVal));
    window.dispatchEvent(new CustomEvent("offline_toggle", { detail: nextVal }));
  };

  const handleSyncNow = () => {
    setIsSyncing(true);
    setTimeout(() => setIsSyncing(false), 1500);
  };

  const activeTitle = useMemo(() => {
    const item = navItems.find((i) =>
      i.href === "/" ? pathname === "/" : pathname === i.href || pathname.startsWith(`${i.href}/`),
    );
    if (item) return t(`nav.${navKeyFor(item.href)}`, item.label);
    if (pathname.startsWith("/hotels") || pathname.startsWith("/booking")) {
      return t("nav.hotels", "Hotels");
    }
    if (pathname.startsWith("/guides") || pathname.startsWith("/guide")) {
      return t("nav.guides", "Guides");
    }
    if (pathname.startsWith("/impact")) return t("nav.impact", "Impact");
    if (pathname.startsWith("/notifications")) return t("nav.notifications", "Notifications");
    if (pathname.startsWith("/admin")) return t("nav.admin", "Admin");
    if (pathname.startsWith("/profile")) return t("nav.profile", "Profile");
    return "";
  }, [pathname, t]);

  return (
    <AnimatedSidebarProvider
      open={!sidebarMinimized}
      onOpenChange={(open) => setSidebarMinimized(!open)}
      openMobile={sidebarOpen}
      onOpenMobileChange={setSidebarOpen}
      className="bg-stone-100 font-sans flex-col md:flex-row"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-card-md"
      >
        {t("actions.skipToContent", "Skip to content")}
      </a>
      <AppSidebar
        pathname={pathname}
        t={t}
        isOffline={isOffline}
        onOpenSync={() => setSyncModalOpen(true)}
        onOpenSos={() => {
          setSosInitialAms(false);
          setSosOpen(true);
        }}
      />

      <LandscapeRail
        pathname={pathname}
        t={t}
        onOpenSos={() => {
          setSosInitialAms(false);
          setSosOpen(true);
        }}
        onOpenMenu={() => setSidebarOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0 landscape-content-offset">
        <MobileHeader
          title={activeTitle}
          t={t}
          isOffline={isOffline}
          onOpenSync={() => setSyncModalOpen(true)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-h-0 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-6"
        >
          <div className="w-full h-full md:max-w-5xl xl:max-w-6xl md:mx-auto">{children}</div>
        </main>
      </div>

      <MobileBottomNav pathname={pathname} t={t} onOpenMenu={() => setSidebarOpen(true)} />
      <RoleSwitcherFab />

      {sosOpen && (
        <SosPanel
          isOffline={isOffline}
          initialAmsOpen={sosInitialAms}
          onClose={() => {
            setSosOpen(false);
            setSosInitialAms(false);
          }}
        />
      )}

      {syncModalOpen && (
        <OfflineSyncModal
          forceOffline={forceOffline}
          isOffline={isOffline}
          isSyncing={isSyncing}
          onClose={() => setSyncModalOpen(false)}
          onForceOfflineToggle={handleForceOfflineToggle}
          onSyncNow={handleSyncNow}
        />
      )}
    </AnimatedSidebarProvider>
  );
}
