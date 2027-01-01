"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { TFunction } from "i18next";
import {
  BadgeCheck,
  Bell,
  Building2,
  Footprints,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  ShieldCheck,
  User,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { RoleBadge } from "@/components/layout/RoleBadge";
import {
  AnimatedSidebar,
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarGroupContent,
  AnimatedSidebarGroupLabel,
  AnimatedSidebarHeader,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
  AnimatedSidebarRail,
  useAnimatedSidebar,
  useAnimatedSidebarPanel,
} from "@/components/motion/animated-sidebar";
import { useUserRoles } from "@/hooks/use-user-roles";
import { supabase } from "@/integrations/supabase/client";
import { navItems, navKeyFor, primaryNavItems, toolNavItems } from "@/lib/data/nav";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications";

type SyncState = {
  isOffline: boolean;
  onOpenSync: () => void;
};

type ShellNavProps = {
  pathname: string;
  t: TFunction;
};

type AppSidebarProps = ShellNavProps &
  SyncState & {
    onOpenSos: () => void;
  };

type MobileHeaderProps = SyncState & {
  title: string;
  t: TFunction;
};

function routeActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function navLabel(t: TFunction, href: string, fallback: string) {
  return t(`nav.${navKeyFor(href)}`, fallback);
}

function useUnreadCount() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { count } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("read", false);
      if (!cancelled) setUnread(count ?? 0);
    };
    void load();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    };
  }, []);
  return unread;
}

function NotificationsBell({ t, label }: { t: TFunction; label?: string }) {
  const unread = useUnreadCount();
  return (
    <Link
      href="/notifications"
      aria-label={t("nav.notifications", "Notifications")}
      title={label ?? t("nav.notifications", "Notifications")}
      className="relative grid h-11 w-11 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 transition-colors"
    >
      <Bell size={20} strokeWidth={1.8} />
      {unread > 0 && (
        <span className="absolute top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-xs font-bold leading-none text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

function SyncStatusBadge({
  isOffline,
  label,
  onOpenSync,
  compact = false,
}: SyncState & { compact?: boolean; label: string }) {
  if (compact) {
    return (
      <button
        onClick={onOpenSync}
        aria-label={label}
        title={label}
        className="grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-stone-100 text-stone-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
      >
        <span
          className={`h-2.5 w-2.5 rounded-full ${isOffline ? "bg-amber-600 animate-pulse" : "bg-pine"}`}
        />
      </button>
    );
  }
  return (
    <button
      onClick={onOpenSync}
      className={`flex min-h-[44px] items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold uppercase tracking-wider transition-all select-none ${
        isOffline
          ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
          : "bg-pine-tint border-pine/20 text-pine hover:bg-pine-tint/80"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${isOffline ? "bg-amber-600 animate-pulse" : "bg-pine"}`}
      />
      {label}
    </button>
  );
}

type GuideItem = {
  href: string;
  label: string;
  icon: typeof Map;
  show: boolean;
  badge?: { text: string; tone: "amber" | "pine" | "red" | "terracotta" };
};

function toneClasses(tone: NonNullable<GuideItem["badge"]>["tone"]) {
  switch (tone) {
    case "amber":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "pine":
      return "bg-pine-tint text-pine border-pine/20";
    case "red":
      return "bg-red-50 text-red-700 border-red-200";
    case "terracotta":
      return "bg-terracotta/10 text-terracotta border-terracotta/30";
  }
}

function useGuideItems() {
  const {
    signedIn,
    isGuide,
    isAdmin,
    isTraveller,
    activeRole,
    verificationStatus,
    pendingGuideReviewsCount,
  } = useUserRoles();

  const verifBadge: GuideItem["badge"] | undefined =
    verificationStatus === "pending"
      ? { text: "Pending", tone: "amber" }
      : verificationStatus === "approved"
        ? { text: "Approved", tone: "pine" }
        : verificationStatus === "rejected"
          ? { text: "Rejected", tone: "red" }
          : undefined;

  const showGuideEntry = signedIn && (isGuide || isTraveller || activeRole === "all");

  return [
    { href: "/guides", label: "Browse Guides", icon: Map, show: true },
    {
      href: "/guide/verify",
      label: isGuide ? "Verification" : "Become a Guide",
      icon: BadgeCheck,
      show: showGuideEntry,
      badge: isGuide ? verifBadge : undefined,
    },
    {
      href: "/admin/guides",
      label: "Review Submissions",
      icon: ShieldCheck,
      show: isAdmin,
      badge:
        isAdmin && pendingGuideReviewsCount > 0
          ? { text: String(pendingGuideReviewsCount), tone: "terracotta" as const }
          : undefined,
    },
  ].filter((i) => i.show) as GuideItem[];
}

export function SidebarGuidesGroup({
  variant,
  minimized,
  onNavigate,
}: {
  variant: "full" | "rail" | "drawer";
  minimized?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = useGuideItems();
  if (items.length === 0) return null;

  if (variant === "rail") {
    return (
      <>
        <div className="my-2 h-px w-8 bg-stone-200" />
        {items.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              onClick={onNavigate}
              className={`relative flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${
                active
                  ? "bg-terracotta/15 text-terracotta"
                  : "text-terracotta/70 hover:bg-terracotta/10"
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.5 : 1.8} />
              {item.badge && (
                <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-terracotta" />
              )}
            </Link>
          );
        })}
      </>
    );
  }

  // legacy fallback (not used by new sidebar, kept harmless)
  return (
    <>
      {!minimized && (
        <p className="px-3 pb-1 pt-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Guides
        </p>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={minimized ? item.label : undefined}
            onClick={onNavigate}
            className={`relative flex items-center ${minimized ? "justify-center w-11 h-11 mx-auto" : "gap-3 px-3"} py-2.5 min-h-[44px] rounded-xl text-sm font-semibold transition-all group ${
              active
                ? "bg-terracotta/10 text-terracotta"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
            }`}
          >
            <Icon
              size={20}
              strokeWidth={active ? 2.5 : 1.8}
              className={active ? "text-terracotta" : "text-stone-600 group-hover:text-stone-600"}
            />
            {!minimized && (
              <>
                <span className="truncate">{item.label}</span>
                {item.badge && (
                  <span
                    className={`ml-auto text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${toneClasses(item.badge.tone)}`}
                  >
                    {item.badge.text}
                  </span>
                )}
              </>
            )}
            {minimized && item.badge && (
              <span className="absolute top-0 right-0 h-2 w-2 rounded-full bg-terracotta" />
            )}
          </Link>
        );
      })}
    </>
  );
}

function SidebarBrand() {
  const { isMobile, setOpenMobile, toggleSidebar } = useAnimatedSidebar();
  const { collapsed } = useAnimatedSidebarPanel();
  return (
    <div
      className={`flex items-center ${collapsed ? "min-h-10 flex-col justify-center gap-2 px-0 py-1" : "min-h-10 gap-3 px-2"}`}
    >
      <Link
        href="/"
        onClick={() => {
          if (isMobile) setOpenMobile(false);
        }}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-terracotta shadow-xs"
        aria-label="Paila home"
        title="Paila"
      >
        <Footprints size={18} className="text-white" />
      </Link>
      {!collapsed && (
        <div className="flex min-w-0 flex-col">
          <span className="text-lg font-bold leading-none tracking-tight text-foreground">
            Paila
          </span>
          <span className="mt-0.5 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Nepal
          </span>
        </div>
      )}
      {!isMobile && (
        <button
          type="button"
          onClick={() => toggleSidebar()}
          className={`${collapsed ? "" : "ml-auto"} grid h-10 w-10 place-items-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta`}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      )}
    </div>
  );
}

function SidebarNav({ pathname, t }: ShellNavProps) {
  const { isHost, isVerifier, pendingHostBookingsCount } = useUserRoles();
  const { isMobile } = useAnimatedSidebar();
  const items = useGuideItems();
  const isHostBookingsActive = pathname.startsWith("/profile/bookings");
  const visibleToolItems = toolNavItems.filter((item) => item.href !== "/scan" || isVerifier);

  return (
    <AnimatedSidebarContent>
      {!isMobile && (
        <AnimatedSidebarGroup>
          <AnimatedSidebarGroupLabel>Explore</AnimatedSidebarGroupLabel>
          <AnimatedSidebarGroupContent>
            <AnimatedSidebarMenu>
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                const active = routeActive(pathname, item.href);
                const label = navLabel(t, item.href, item.label);
                return (
                  <AnimatedSidebarMenuItem key={item.href}>
                    <AnimatedSidebarMenuButton
                      href={item.href}
                      isActive={active}
                      icon={<Icon size={18} strokeWidth={active ? 2.4 : 1.8} />}
                    >
                      {label}
                    </AnimatedSidebarMenuButton>
                  </AnimatedSidebarMenuItem>
                );
              })}
            </AnimatedSidebarMenu>
          </AnimatedSidebarGroupContent>
        </AnimatedSidebarGroup>
      )}

      <AnimatedSidebarGroup>
        <AnimatedSidebarGroupLabel>Tools</AnimatedSidebarGroupLabel>
        <AnimatedSidebarGroupContent>
          <AnimatedSidebarMenu>
            {visibleToolItems.map((item) => {
              const Icon = item.icon;
              const active = routeActive(pathname, item.href);
              const label = navLabel(t, item.href, item.label);
              return (
                <AnimatedSidebarMenuItem key={item.href}>
                  <AnimatedSidebarMenuButton
                    href={item.href}
                    isActive={active}
                    icon={<Icon size={18} strokeWidth={active ? 2.4 : 1.8} />}
                  >
                    {label}
                  </AnimatedSidebarMenuButton>
                </AnimatedSidebarMenuItem>
              );
            })}
          </AnimatedSidebarMenu>
        </AnimatedSidebarGroupContent>
      </AnimatedSidebarGroup>

      {isHost && (
        <AnimatedSidebarGroup>
          <AnimatedSidebarGroupContent>
            <AnimatedSidebarMenu>
              <AnimatedSidebarMenuItem>
                <AnimatedSidebarMenuButton
                  href="/profile/bookings?tab=host"
                  isActive={isHostBookingsActive}
                  icon={<Building2 size={18} strokeWidth={isHostBookingsActive ? 2.4 : 1.8} />}
                  badge={
                    pendingHostBookingsCount > 0 ? (
                      <span className="rounded-full bg-terracotta text-white text-xs font-bold px-1.5 py-0.5">
                        {pendingHostBookingsCount}
                      </span>
                    ) : undefined
                  }
                >
                  Host Stays
                </AnimatedSidebarMenuButton>
              </AnimatedSidebarMenuItem>
            </AnimatedSidebarMenu>
          </AnimatedSidebarGroupContent>
        </AnimatedSidebarGroup>
      )}

      <AnimatedSidebarGroup>
        <AnimatedSidebarGroupLabel>Guides</AnimatedSidebarGroupLabel>
        <AnimatedSidebarGroupContent>
          <AnimatedSidebarMenu>
            {items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <AnimatedSidebarMenuItem key={item.href}>
                  <AnimatedSidebarMenuButton
                    href={item.href}
                    isActive={active}
                    icon={<Icon size={18} strokeWidth={active ? 2.4 : 1.8} />}
                    badge={
                      item.badge ? (
                        <span
                          className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${toneClasses(item.badge.tone)}`}
                        >
                          {item.badge.text}
                        </span>
                      ) : undefined
                    }
                  >
                    {item.label}
                  </AnimatedSidebarMenuButton>
                </AnimatedSidebarMenuItem>
              );
            })}
          </AnimatedSidebarMenu>
        </AnimatedSidebarGroupContent>
      </AnimatedSidebarGroup>
    </AnimatedSidebarContent>
  );
}

function SidebarFooterActions({
  t,
  isOffline,
  onOpenSync,
  onOpenSos,
}: SyncState & { t: TFunction; onOpenSos: () => void }) {
  const { collapsed } = useAnimatedSidebarPanel();
  const { isMobile, setOpenMobile } = useAnimatedSidebar();
  const { roles, activeRole } = useUserRoles();
  const currentRole = activeRole === "all" ? roles[0] || "traveller" : activeRole;
  const showRole = roles.length > 1 || currentRole !== "traveller";
  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
  const statusLabel = isOffline ? t("status.offline", "Offline") : t("status.online", "Online");

  return (
    <AnimatedSidebarFooter
      className={collapsed ? "items-center gap-1 px-2 pb-2" : "gap-1.5 px-3 pb-3"}
    >
      <button
        onClick={() => {
          onOpenSos();
          closeMobile();
        }}
        title={t("actions.sos", "Emergency SOS")}
        aria-label={t("actions.sos", "Emergency SOS")}
        className={`flex items-center rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
          collapsed
            ? "h-10 w-10 justify-center bg-red-50 text-red-700 hover:bg-red-100 ring-1 ring-red-200"
            : "min-h-[44px] w-full gap-3 px-3 py-2 text-red-700 hover:bg-red-50"
        }`}
      >
        <Shield size={18} strokeWidth={2} className="shrink-0" />
        {!collapsed && <span className="text-sm">{t("actions.sos", "Emergency SOS")}</span>}
      </button>

      <Link
        href="/profile"
        onClick={closeMobile}
        title={t("nav.profile", "Profile")}
        aria-label={t("nav.profile", "Profile")}
        className={`flex items-center rounded-xl font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-950 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
          collapsed ? "h-10 w-10 justify-center" : "min-h-[44px] w-full gap-3 px-3 py-2"
        }`}
      >
        <User size={18} strokeWidth={1.8} className="shrink-0" />
        {!collapsed && <span className="text-sm">{t("nav.profile", "Profile")}</span>}
      </Link>

      {!collapsed ? (
        <div className="mt-1 border-t border-stone-200/80 pt-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={onOpenSync}
              className="inline-flex min-h-[36px] items-center gap-2 rounded-lg px-2 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
              aria-label={statusLabel}
              title={statusLabel}
            >
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${isOffline ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`}
              />
              <span>{statusLabel}</span>
            </button>
            <LanguageSwitcher compact menuUp />
          </div>
          {showRole && (
            <div className="mt-2 flex items-center justify-between gap-2 px-2">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">
                Role
              </span>
              <RoleBadge role={currentRole} size="sm" />
            </div>
          )}
        </div>
      ) : (
        <div className="mt-1 flex flex-col items-center gap-1 border-t border-stone-200/80 pt-2">
          <button
            type="button"
            onClick={onOpenSync}
            className="grid h-9 w-9 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            aria-label={statusLabel}
            title={statusLabel}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${isOffline ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`}
            />
          </button>
          <LanguageSwitcher compact menuUp />
        </div>
      )}
    </AnimatedSidebarFooter>
  );
}

export function AppSidebar({ pathname, t, isOffline, onOpenSync, onOpenSos }: AppSidebarProps) {
  return (
    <AnimatedSidebar collapsible="icon" variant="sidebar" panelClassName="bg-card">
      <AnimatedSidebarHeader className="border-b border-border">
        <SidebarBrand />
      </AnimatedSidebarHeader>
      <SidebarNav pathname={pathname} t={t} />
      <SidebarFooterActions
        t={t}
        isOffline={isOffline}
        onOpenSync={onOpenSync}
        onOpenSos={onOpenSos}
      />
      <AnimatedSidebarRail />
    </AnimatedSidebar>
  );
}

export function LandscapeRail({
  pathname,
  t,
  onOpenSos,
  onOpenMenu,
}: ShellNavProps & { onOpenSos: () => void; onOpenMenu: () => void }) {
  const { isVerifier } = useUserRoles();
  const visibleNavItems = navItems.filter((item) => item.href !== "/scan" || isVerifier);

  return (
    <aside className="landscape-rail hidden flex-col w-14 bg-white border-r border-stone-200 z-40 fixed top-0 left-0 h-full shrink-0">
      <div className="flex items-center justify-center h-11 border-b border-stone-100 shrink-0">
        <Link
          href="/"
          className="flex h-11 w-11 items-center justify-center rounded-lg bg-terracotta hover:bg-terracotta/90 transition-all shadow-xs"
          title="Paila Home"
          aria-label="Paila Home"
        >
          <Footprints size={14} className="text-white" />
        </Link>
      </div>
      <nav className="flex-1 flex flex-col items-center py-1.5 gap-1 overflow-y-auto no-scrollbar">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = routeActive(pathname, item.href);
          const label = navLabel(t, item.href, item.label);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={label}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${
                active ? "bg-terracotta/10 text-terracotta" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.5 : 1.8} />
            </Link>
          );
        })}
        <SidebarGuidesGroup variant="rail" />
      </nav>
      <div className="flex flex-col items-center pb-2 gap-1 shrink-0 border-t border-stone-100 pt-1.5">
        <button
          type="button"
          onClick={onOpenMenu}
          title={t("actions.menu", "Menu")}
          aria-label={t("actions.menu", "Menu")}
          aria-haspopup="dialog"
          className="flex items-center justify-center w-11 h-11 rounded-xl text-stone-600 hover:bg-stone-100 transition-colors"
        >
          <Menu size={18} strokeWidth={1.8} />
        </button>
        <button
          onClick={onOpenSos}
          title={t("actions.sos", "Emergency SOS")}
          aria-label={t("actions.sos", "Emergency SOS")}
          className="flex items-center justify-center w-11 h-11 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 ring-1 ring-red-200 transition-colors"
        >
          <Shield size={18} strokeWidth={2.2} />
        </button>
      </div>
    </aside>
  );
}

export function MobileHeader({ title, t, isOffline, onOpenSync }: MobileHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border flex items-center px-4 h-14 landscape-header md:h-16 md:px-6">
      <div className="flex items-center gap-2 md:hidden min-w-0 landscape-hide">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-terracotta shadow-xs">
          <Footprints size={14} className="text-white" />
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base font-bold text-foreground tracking-tight shrink-0">Paila</span>
          {title && title !== "Home" && (
            <>
              <span className="text-muted-foreground/40">/</span>
              <span className="text-xs font-semibold text-muted-foreground truncate">{title}</span>
            </>
          )}
        </div>
        <SyncStatusBadge
          isOffline={isOffline}
          label={isOffline ? t("status.offline") : t("status.online")}
          onOpenSync={onOpenSync}
          compact
        />
      </div>

      <div className="hidden md:flex landscape-show-flex items-center gap-2 min-w-0">
        <span className="text-sm md:text-base font-bold text-foreground truncate">
          {title || "Paila"}
        </span>
        <div className="md:hidden landscape-show-flex">
          <SyncStatusBadge
            isOffline={isOffline}
            label={isOffline ? t("status.offline") : t("status.online")}
            onOpenSync={onOpenSync}
            compact
          />
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <NotificationsBell t={t} />
        <Link
          href="/profile"
          className="md:hidden landscape-show-flex h-11 w-11 flex items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 transition-colors"
          aria-label={t("nav.profile", "Profile")}
          title={t("nav.profile", "Profile")}
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  pathname,
  t,
  onOpenMenu,
}: ShellNavProps & { onOpenMenu: () => void }) {
  const items = [
    { href: "/", label: "Home", icon: navItems[0].icon },
    { href: "/map", label: "Map", icon: navItems[1].icon },
    { href: "/hotels", label: "Hotels", icon: navItems[2].icon },
    {
      href: "/impact",
      label: "Impact",
      icon: primaryNavItems.find((i) => i.href === "/impact")?.icon ?? navItems[3].icon,
    },
  ];
  const moreActive = !items.some((item) => routeActive(pathname, item.href));

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 bg-card/95 backdrop-blur-md border-t border-border md:hidden landscape-hide"
      aria-label={t("actions.menu", "Menu")}
      style={{ paddingBottom: "max(0px, env(safe-area-inset-bottom))" }}
    >
      <div className="grid h-16 grid-cols-5 items-center">
        {items.map((item) => {
          const Icon = item.icon;
          const active = routeActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 transition-all ${
                active ? "text-terracotta" : "text-muted-foreground hover:text-foreground"
              }`}
              aria-current={active ? "page" : undefined}
            >
              <div
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-all ${
                  active ? "bg-terracotta/12 text-terracotta" : "text-muted-foreground"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.4 : 1.8} />
              </div>
              <span
                className={`max-w-full text-center text-xs leading-[1.15] font-semibold tracking-tight ${
                  active ? "text-terracotta font-bold" : "text-muted-foreground"
                }`}
              >
                {navLabel(t, item.href, item.label)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMenu}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 px-1 transition-all ${
            moreActive ? "text-terracotta" : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label={t("actions.menu", "Menu")}
          aria-haspopup="dialog"
        >
          <div
            className={`flex h-7 w-11 items-center justify-center rounded-full transition-all ${
              moreActive ? "bg-terracotta/12 text-terracotta" : "text-muted-foreground"
            }`}
          >
            <Menu size={20} strokeWidth={moreActive ? 2.4 : 1.8} />
          </div>
          <span
            className={`max-w-full text-center text-xs leading-[1.15] font-semibold tracking-tight ${
              moreActive ? "text-terracotta font-bold" : "text-muted-foreground"
            }`}
          >
            {t("actions.menu", "Menu")}
          </span>
        </button>
      </div>
    </nav>
  );
}
