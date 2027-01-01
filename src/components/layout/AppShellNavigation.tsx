"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { TFunction } from "i18next";
import {
  BadgeCheck,
  Bell,
  Building2,
  Footprints,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User,
} from "lucide-react";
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
import { RoleViewControl } from "@/components/layout/RoleViewControl";
import { useUserRoles } from "@/hooks/use-user-roles";
import { supabase } from "@/integrations/supabase/client";
import { exploreNavItems, mobileTabItems, navKeyFor, toolNavItems } from "@/lib/data/nav";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/lib/notifications";

type SyncState = {
  isOffline: boolean;
  onOpenSync: () => void;
};

type ShellNavProps = {
  pathname: string;
  t: TFunction;
};

type AppSidebarProps = ShellNavProps & SyncState;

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
      className="relative grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-muted transition-colors"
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
        className="grid h-11 w-11 place-items-center rounded-xl transition-colors hover:bg-muted text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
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

type WorkspaceItem = {
  href: string;
  label: string;
  icon: typeof Building2;
  badge?: { text: string; tone: "amber" | "pine" | "red" | "terracotta" };
};

function toneClasses(tone: NonNullable<WorkspaceItem["badge"]>["tone"]) {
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

function useWorkspaceItems(t: TFunction) {
  const {
    signedIn,
    isGuide,
    isAdmin,
    isHost,
    activeRole,
    verificationStatus,
    pendingGuideReviewsCount,
    pendingHostBookingsCount,
  } = useUserRoles();

  const items: WorkspaceItem[] = [];

  if (isHost) {
    items.push({
      href: "/profile/bookings?tab=host",
      label: t("nav.hostBookings", "Host bookings"),
      icon: Building2,
      badge:
        pendingHostBookingsCount > 0
          ? { text: String(pendingHostBookingsCount), tone: "terracotta" }
          : undefined,
    });
  }

  const showGuideVerification =
    signedIn &&
    (isGuide || activeRole === "all" || activeRole === "traveller" || activeRole === "guide");
  if (showGuideVerification) {
    const verifBadge: WorkspaceItem["badge"] | undefined =
      isGuide && verificationStatus === "pending"
        ? { text: t("status.pending", "Pending"), tone: "amber" }
        : isGuide && verificationStatus === "approved"
          ? { text: t("status.approved", "Approved"), tone: "pine" }
          : isGuide && verificationStatus === "rejected"
            ? { text: t("status.rejected", "Rejected"), tone: "red" }
            : undefined;
    items.push({
      href: "/guide/verify",
      label: t("nav.guideVerification", "Guide verification"),
      icon: BadgeCheck,
      badge: verifBadge,
    });
  }

  if (isAdmin) {
    items.push({
      href: "/admin/guides",
      label: t("nav.reviewGuideSubmissions", "Review guide submissions"),
      icon: ShieldCheck,
      badge:
        pendingGuideReviewsCount > 0
          ? { text: String(pendingGuideReviewsCount), tone: "terracotta" }
          : undefined,
    });
  }

  return items;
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
        </div>
      )}
      {!isMobile && (
        <button
          type="button"
          onClick={() => toggleSidebar()}
          className={`${collapsed ? "" : "ml-auto"} grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta`}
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
  const { isVerifier } = useUserRoles();
  const workspaceItems = useWorkspaceItems(t);
  const visibleToolItems = toolNavItems.filter((item) => item.key !== "scan" || isVerifier);

  return (
    <AnimatedSidebarContent>
      <AnimatedSidebarGroup>
        <AnimatedSidebarGroupLabel>{t("nav.explore", "Explore")}</AnimatedSidebarGroupLabel>
        <AnimatedSidebarGroupContent>
          <AnimatedSidebarMenu>
            {exploreNavItems.map((item) => {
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

      <AnimatedSidebarGroup>
        <AnimatedSidebarGroupLabel>{t("nav.tools", "Tools")}</AnimatedSidebarGroupLabel>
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

      {workspaceItems.length > 0 && (
        <AnimatedSidebarGroup>
          <AnimatedSidebarGroupLabel>{t("nav.workspace", "Workspace")}</AnimatedSidebarGroupLabel>
          <AnimatedSidebarGroupContent>
            <AnimatedSidebarMenu>
              {workspaceItems.map((item) => {
                const Icon = item.icon;
                const active = routeActive(pathname, item.href);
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
      )}
    </AnimatedSidebarContent>
  );
}

function SidebarFooterActions({ t, isOffline, onOpenSync }: SyncState & { t: TFunction }) {
  const { collapsed } = useAnimatedSidebarPanel();
  const statusLabel = isOffline ? t("status.offline", "Offline") : t("status.online", "Online");

  return (
    <AnimatedSidebarFooter
      className={collapsed ? "items-center gap-1 px-2 pb-2" : "gap-1.5 px-3 pb-3"}
    >
      {!collapsed && <RoleViewControl variant="sidebar" />}
      <div
        className={
          collapsed
            ? "mt-1 border-t border-border/80 pt-2"
            : "mt-1 border-t border-border/80 px-1 pt-3"
        }
      >
        <button
          type="button"
          onClick={onOpenSync}
          className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-sm text-muted-foreground transition-colors hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
            collapsed ? "h-9 w-9 justify-center px-0" : "px-1.5"
          }`}
          aria-label={statusLabel}
          title={statusLabel}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${isOffline ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`}
          />
          {!collapsed && <span>{statusLabel}</span>}
        </button>
      </div>
    </AnimatedSidebarFooter>
  );
}

export function AppSidebar({ pathname, t, isOffline, onOpenSync }: AppSidebarProps) {
  return (
    <AnimatedSidebar collapsible="icon" variant="sidebar" panelClassName="bg-card">
      <AnimatedSidebarHeader className="border-b border-border">
        <SidebarBrand />
      </AnimatedSidebarHeader>
      <SidebarNav pathname={pathname} t={t} />
      <SidebarFooterActions t={t} isOffline={isOffline} onOpenSync={onOpenSync} />
      <AnimatedSidebarRail />
    </AnimatedSidebar>
  );
}

export function LandscapeRail({
  pathname,
  t,
  onOpenMenu,
}: ShellNavProps & { onOpenMenu: () => void }) {
  const { isVerifier } = useUserRoles();
  const quickItems = mobileTabItems; // same muscle memory as bottom nav
  const showScan = isVerifier;
  const scanItem = toolNavItems.find((item) => item.key === "scan");

  return (
    <aside className="landscape-rail hidden flex-col w-14 bg-card border-r border-border z-40 fixed top-0 left-0 h-full shrink-0">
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
      <nav
        className="flex-1 flex flex-col items-center py-1.5 gap-1 overflow-y-auto no-scrollbar"
        aria-label={t("nav.primary", "Primary navigation")}
      >
        {quickItems.map((item) => {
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
                active ? "bg-terracotta/10 text-terracotta" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.5 : 1.8} />
            </Link>
          );
        })}
        {showScan && scanItem && (
          <>
            <div className="my-1 h-px w-8 bg-stone-200" />
            <Link
              href={scanItem.href}
              title={navLabel(t, scanItem.href, scanItem.label)}
              aria-label={navLabel(t, scanItem.href, scanItem.label)}
              aria-current={routeActive(pathname, scanItem.href) ? "page" : undefined}
              className={`flex items-center justify-center w-11 h-11 rounded-xl transition-colors ${
                routeActive(pathname, scanItem.href)
                  ? "bg-terracotta/10 text-terracotta"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <scanItem.icon
                size={18}
                strokeWidth={routeActive(pathname, scanItem.href) ? 2.5 : 1.8}
              />
            </Link>
          </>
        )}
      </nav>
      <div className="flex flex-col items-center pb-2 gap-1 shrink-0 border-t border-stone-100 pt-1.5">
        <button
          type="button"
          onClick={onOpenMenu}
          title={t("nav.more", "More")}
          aria-label={t("nav.more", "More")}
          aria-haspopup="dialog"
          className="flex items-center justify-center w-11 h-11 rounded-xl text-muted-foreground hover:bg-muted transition-colors"
        >
          <Menu size={18} strokeWidth={1.8} />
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
          {title && title !== t("nav.home", "Home") && (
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
          className="hidden md:flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          aria-label={t("nav.profile", "Profile")}
          title={t("nav.profile", "Profile")}
        >
          <User size={20} />
        </Link>
      </div>
    </header>
  );
}

export function MobileBottomNav({ pathname, t }: ShellNavProps) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 bg-card/95 backdrop-blur-md border-t border-border md:hidden landscape-hide"
      aria-label={t("nav.primary", "Primary navigation")}
      style={{ paddingBottom: "max(0px, env(safe-area-inset-bottom))" }}
    >
      <div className="grid h-16 grid-cols-5 items-center">
        {mobileTabItems.map((item) => {
          const Icon = item.icon;
          const active = routeActive(pathname, item.href);
          const label = navLabel(t, item.href, item.label);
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
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
