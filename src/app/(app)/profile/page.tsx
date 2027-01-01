"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  User as UserIcon,
  Settings,
  LogOut,
  ChevronRight,
  BookOpen,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Bell,
  ShieldAlert,
  Hotel as HotelIcon,
  Building2,
  Compass,
  QrCode,
  Bus,
  HeartHandshake,
  Languages,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRoles } from "@/hooks/use-user-roles";
import { RoleBadge } from "@/components/layout/RoleBadge";
import { RoleViewControl } from "@/components/layout/RoleViewControl";
import dynamic from "next/dynamic";

const PermitQrModal = dynamic(
  () => import("@/components/modals/PermitQrModal").then((m) => m.PermitQrModal),
  { ssr: false },
);
import { SEED_PERMITS, type TrekkingPermit } from "@/lib/permits";

export default function ProfileMenu() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    user,
    loading: rolesLoading,
    roles,
    activeRole,
    isAdmin,
    isHost,
    isGuide,
    isVerifier,
    pendingHostBookingsCount,
    pendingGuideReviewsCount,
    verificationStatus,
  } = useUserRoles();

  const [unread, setUnread] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  const [selectedPermit, setSelectedPermit] = useState<TrekkingPermit | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const { count } = await supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("read", false);

        if (mounted) setUnread(count ?? 0);
      } catch (err) {
        console.error("Notifications count error:", err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      router.refresh();
      router.push("/login");
    } catch (err) {
      console.error("Logout error:", err);
      setLoggingOut(false);
    }
  }

  if (rolesLoading) {
    return (
      <div className="min-h-dvh grid place-items-center">
        <span
          role="status"
          aria-label={t("profile.loading", "Loading profile")}
          className="grid place-items-center"
        >
          <Loader2 className="animate-spin text-muted-foreground" aria-hidden="true" />
        </span>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="min-h-dvh bg-background px-4 pt-16 pb-28 md:mx-auto md:max-w-2xl">
        <h1 className="text-h1 font-bold text-foreground">{t("nav.profile", "Profile")}</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {t("profile.signInPrompt", "Sign in to see your profile, permits, and bookings.")}
        </p>
        <Link
          href="/login?next=/profile"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          {t("actions.signIn", "Sign in")}
        </Link>
      </div>
    );
  }

  const identifier = user.email || user.phone || t("profile.traveller", "Traveller");
  const meta = user.user_metadata || {};
  const isProfileIncomplete = !meta.first_name;

  return (
    <div className="min-h-dvh bg-background px-4 pt-5 pb-28 md:max-w-2xl md:mx-auto">
      {selectedPermit && (
        <PermitQrModal permit={selectedPermit} open onClose={() => setSelectedPermit(null)} />
      )}
      {isProfileIncomplete && (
        <Link
          href="/profile/account"
          className="mb-6 flex items-start gap-3 rounded-xl bg-orange-50 p-4 border border-orange-200 hover:bg-orange-100 transition-colors shadow-sm"
        >
          <AlertTriangle size={18} className="text-orange-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-orange-900 leading-snug">
              {t("profile.incompleteTitle", "Your profile is incomplete")}
            </p>
            <p className="text-xs font-medium text-orange-700 mt-0.5">
              {t("profile.incompleteBody", "Add your name, age and details.")}
            </p>
          </div>
          <ChevronRight size={16} className="text-orange-400 ml-auto mt-2" />
        </Link>
      )}

      <div className="mb-6">
        <h1 className="text-h1 font-bold text-foreground">{t("nav.profile", "Profile")}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("profile.signedInAs", "Signed in as {{identifier}}", { identifier })}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
          {roles.map((r) => (
            <RoleBadge key={r} role={r} size="sm" />
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {roles.length > 0 && (
          <div>
            <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
              {t("roles.roleView", "Role view")}
            </h2>
            <RoleViewControl variant="page" />
          </div>
        )}

        {(() => {
          const showGuideWorkspace =
            isGuide || activeRole === "all" || activeRole === "traveller" || activeRole === "guide";
          const showWorkspace = isHost || showGuideWorkspace || isVerifier || isAdmin;
          if (!showWorkspace) return null;
          return (
            <div>
              <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
                {t("nav.workspace", "Workspace")}
              </h2>
              <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
                {isHost && (
                  <Link
                    href="/profile/bookings?tab=host"
                    className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border last:border-b-0"
                  >
                    <div className="h-10 w-10 rounded-xl bg-pine/10 text-pine grid place-items-center shrink-0">
                      <Building2 size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {t("nav.hostBookings", "Host bookings")}
                        </p>
                        {pendingHostBookingsCount > 0 && (
                          <span className="rounded-full bg-terracotta text-white text-xs font-bold px-1.5 py-0.5">
                            {pendingHostBookingsCount} {t("status.pending", "pending")}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t(
                          "workspace.hostBookingsHint",
                          "Review and confirm guest stays at your listings",
                        )}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-stone-300" />
                  </Link>
                )}

                {showGuideWorkspace && (
                  <Link
                    href="/guide/verify"
                    className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border last:border-b-0"
                  >
                    <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-700 grid place-items-center shrink-0">
                      <Compass size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {t("nav.guideVerification", "Guide verification")}
                        </p>
                        {isGuide && verificationStatus && (
                          <span
                            className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full border ${
                              verificationStatus === "approved"
                                ? "bg-pine/10 text-pine border-pine/30"
                                : verificationStatus === "pending"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-red-50 text-red-700 border-red-200"
                            }`}
                          >
                            {t(`status.${verificationStatus}`, verificationStatus)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t(
                          "workspace.guideVerificationHint",
                          "NTB credentials, guiding regions and status",
                        )}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-stone-300" />
                  </Link>
                )}

                {isVerifier && (
                  <Link
                    href="/scan"
                    className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border last:border-b-0"
                  >
                    <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 grid place-items-center shrink-0">
                      <QrCode size={18} />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-foreground">
                        {t("nav.scan", "Scan permits")}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t("workspace.scanHint", "Scan trekker permits and guide QR codes")}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-stone-300" />
                  </Link>
                )}

                {isAdmin && (
                  <Link
                    href="/admin/guides"
                    className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border last:border-b-0"
                  >
                    <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 grid place-items-center shrink-0">
                      <ShieldAlert size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-foreground">
                          {t("nav.reviewGuideSubmissions", "Review guide submissions")}
                        </p>
                        {pendingGuideReviewsCount > 0 && (
                          <span className="rounded-full bg-terracotta text-white text-xs font-bold px-1.5 py-0.5">
                            {pendingGuideReviewsCount} {t("status.pending", "pending")}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {t(
                          "workspace.reviewGuidesHint",
                          "Approve or reject guide license submissions",
                        )}
                      </p>
                    </div>
                    <ChevronRight size={18} className="text-stone-300" />
                  </Link>
                )}
              </div>
            </div>
          );
        })()}

        <div>
          <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
            {t("profile.myTrip", "My trip")}
          </h2>
          <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
            <Link
              href="/profile/bookings"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border"
            >
              <div className="h-10 w-10 rounded-xl bg-terracotta/10 text-terracotta grid place-items-center shrink-0">
                <HotelIcon size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("nav.myBookings", "My bookings")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.myBookingsHint", "Your booked stays")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
            <button
              type="button"
              onClick={() => setSelectedPermit(SEED_PERMITS[0])}
              className="w-full flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border text-left"
            >
              <div className="h-10 w-10 rounded-xl bg-pine/10 text-pine grid place-items-center shrink-0">
                <QrCode size={18} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-foreground">
                    {t("profile.digitalPermits", "Digital permits (sample)")}
                  </p>
                  <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-pine/10 text-pine border border-pine/30">
                    {t("status.offlineValid", "Offline valid")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.digitalPermitsHint", "Show QR pass for trail checkpoints")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </button>
            <Link
              href="/notifications"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-pine/10 text-pine grid place-items-center shrink-0">
                <Bell size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("nav.notifications", "Notifications")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {unread > 0
                    ? t("profile.unreadCount", "{{count}} unread", { count: unread })
                    : t("profile.allCaughtUp", "All caught up")}
                </p>
              </div>
              {unread > 0 && (
                <span className="rounded-full bg-terracotta text-white text-xs font-bold px-2 py-0.5">
                  {unread}
                </span>
              )}
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
            {t("profile.exploreTools", "Explore & tools")}
          </h2>
          <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
            <Link
              href="/guides"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border"
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <Compass size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">{t("nav.guides", "Guides")}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.guidesHint", "Find and connect with local guides")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
            <Link
              href="/transport"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border"
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <Bus size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("nav.transport", "Transport")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.transportHint", "Find local routes and travel options")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
            <Link
              href="/talk"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border"
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <Languages size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">{t("nav.talk", "Talk")}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.talkHint", "Translate and use travel phrases")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
            <Link
              href="/impact"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <HeartHandshake size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">{t("nav.impact", "Impact")}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.impactHint", "See how travel supports local communities")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
            {t("profile.account", "Account")}
          </h2>
          <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
            <Link
              href="/profile/account"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors border-b border-border"
            >
              <div className="h-10 w-10 rounded-xl bg-terracotta/10 text-terracotta grid place-items-center shrink-0">
                <UserIcon size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("profile.details", "Profile & details")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.detailsHint", "Your personal info, roles and impact")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
            <Link
              href="/profile/settings"
              className="flex items-center gap-3 p-4 hover:bg-muted transition-colors"
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <Settings size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("profile.settings", "Settings")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.settingsHint", "Language, preferences and security")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300" />
            </Link>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold text-foreground mb-3 ml-2">
            {t("profile.safetyOffline", "Safety & offline")}
          </h2>
          <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("paila_open_sos"))}
              className="w-full flex items-start gap-3 p-4 border-b border-border hover:bg-muted transition-colors text-left"
            >
              <div className="h-10 w-10 rounded-xl bg-red-50 text-red-700 grid place-items-center shrink-0">
                <ShieldCheck size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("profile.safetyTitle", "Emergency SOS")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t("profile.safetyHint", "Open emergency contacts and share your location.")}
                </p>
              </div>
              <ChevronRight size={18} className="text-stone-300 mt-1" />
            </button>
            <div className="flex items-start gap-3 p-4">
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center shrink-0">
                <BookOpen size={18} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-foreground">
                  {t("profile.offlineGuide", "Offline guide")}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t(
                    "profile.offlineGuideHint",
                    "Maps, bookings and phrases stay available offline once loaded.",
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4">
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 text-red-700 px-4 py-3.5 text-sm font-bold hover:bg-red-100 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
            {loggingOut
              ? t("profile.loggingOut", "Logging out...")
              : t("profile.logOut", "Log out")}
          </button>
        </div>
      </div>
    </div>
  );
}
