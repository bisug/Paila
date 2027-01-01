"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronRight,
  Compass,
  Footprints,
  Hotel,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUserRoles, type RoleType } from "@/hooks/use-user-roles";

type RoleOption = {
  id: RoleType | "all";
  labelKey: string;
  fallback: string;
  icon: typeof Footprints;
  description: string;
  includes: string[];
};

const OPTIONS: RoleOption[] = [
  {
    id: "all",
    labelKey: "roles.all",
    fallback: "All access",
    icon: SlidersHorizontal,
    description:
      "The default combined view. It shows everything your account can access across its assigned roles.",
    includes: [
      "Traveller tools (home, map, stays, talk, transport, impact, guides)",
      "Host, guide, verifier, or admin sections that your account has",
      "Best when you do not want to switch views often",
    ],
  },
  {
    id: "traveller",
    labelKey: "roles.traveller",
    fallback: "Traveller",
    icon: Footprints,
    description: "The standard Paila experience for planning and moving around Nepal.",
    includes: [
      "Explore places, stays, transport, map, talk, and guides",
      "Manage your profile, notifications, and your own bookings",
      "No host, guide-management, checkpoint, or admin workspace sections",
    ],
  },
  {
    id: "host",
    labelKey: "roles.host",
    fallback: "Host",
    icon: Hotel,
    description: "For people managing stays or listings. This view focuses on host work.",
    includes: [
      "Host bookings for your own listings",
      "Accept or decline pending guest booking requests",
      "Traveller tools remain available",
      "No guide-review, checkpoint, or admin management sections",
    ],
  },
  {
    id: "guide",
    labelKey: "roles.guide",
    fallback: "Guide",
    icon: Compass,
    description:
      "For local guides using Paila. This view focuses on guide identity and verification.",
    includes: [
      "Guide verification and license/status details",
      "Guide-related sections tied to your account",
      "Traveller tools remain available",
      "No host bookings, checkpoint, or admin management sections",
    ],
  },
  {
    id: "verifier",
    labelKey: "roles.verifier",
    fallback: "Verifier",
    icon: ShieldCheck,
    description:
      "For checkpoint staff verifying permits and IDs. This view focuses on checkpoint tools.",
    includes: [
      "Checkpoint permit/ID scanner tools",
      "Verification actions available to checkpoint verifiers",
      "Traveller tools remain available",
      "No host bookings, guide submission review, or admin settings",
    ],
  },
  {
    id: "admin",
    labelKey: "roles.admin",
    fallback: "Admin",
    icon: ShieldAlert,
    description: "For platform administrators. This view focuses on moderation and admin tools.",
    includes: [
      "Guide submission review and moderation",
      "Admin settings available to administrators",
      "Traveller tools remain available",
      "Host/guide/checkpoint sections appear only if you also have those roles",
    ],
  },
];

function roleOption(role: RoleType | "all") {
  return OPTIONS.find((option) => option.id === role) ?? OPTIONS[0];
}

type RoleViewControlProps = {
  variant?: "sidebar" | "page";
};

export function RoleViewControl({ variant = "page" }: RoleViewControlProps) {
  const { t } = useTranslation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<RoleType | "all" | null>(null);
  const {
    signedIn,
    roles,
    activeRole,
    canViewRole,
    setActiveRole,
    pendingHostBookingsCount,
    pendingGuideReviewsCount,
  } = useUserRoles();

  if (!signedIn || roles.length === 0) return null;

  const current = roleOption(activeRole);
  const pending = pendingRole ? roleOption(pendingRole) : null;
  const CurrentIcon = current.icon;
  const labelFor = (option: RoleOption) => t(option.labelKey, option.fallback);
  const available = OPTIONS.filter((option) => canViewRole(option.id));

  const choose = (id: RoleType | "all") => {
    if (id === activeRole) return;
    setPickerOpen(false);
    setPendingRole(id);
  };

  const optionsList = (
    <div className="space-y-1">
      {available.map((option) => {
        const Icon = option.icon;
        const selected = activeRole === option.id;
        let badgeCount = 0;
        if (option.id === "host") badgeCount = pendingHostBookingsCount;
        if (option.id === "admin") badgeCount = pendingGuideReviewsCount;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => choose(option.id)}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
              selected
                ? "bg-terracotta/10 text-terracotta"
                : "text-stone-700 hover:bg-stone-100 hover:text-stone-950"
            }`}
          >
            <Icon size={16} className="shrink-0" />
            <span className="min-w-0 flex-1">{labelFor(option)}</span>
            {badgeCount > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-terracotta px-1.5 text-xs font-bold text-white">
                {badgeCount}
              </span>
            )}
            {selected && <Check size={15} className="shrink-0" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {variant === "sidebar" ? (
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          aria-label={t("roles.switchView", "Switch role view")}
          title={t("roles.switchView", "Switch role view")}
        >
          <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-700">
            <SlidersHorizontal size={16} />
            {activeRole !== "all" && (
              <span
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-terracotta"
                aria-hidden="true"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-stone-900">
              {labelFor(current)}
            </span>
            <span className="block truncate text-xs text-stone-500">
              {t("roles.viewingAs", "Viewing as")}
            </span>
          </span>
          <ChevronRight size={16} className="shrink-0 text-stone-400" />
        </button>
      ) : (
        <div className="rounded-card bg-card border border-border shadow-card overflow-hidden">
          <div className="flex items-start gap-3 p-4 border-b border-border">
            <div className="h-10 w-10 rounded-xl bg-terracotta/10 text-terracotta grid place-items-center shrink-0">
              <SlidersHorizontal size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-foreground">
                {t("roles.viewingAs", "Viewing as")}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t(
                  "roles.viewHint",
                  "Switch the app view for your assigned roles. This does not change permissions.",
                )}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700">
              <CurrentIcon size={13} />
              {labelFor(current)}
            </span>
          </div>
          <div className="p-2">{optionsList}</div>
        </div>
      )}

      <Dialog.Root open={pickerOpen && variant === "sidebar"} onOpenChange={setPickerOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(calc(100vw-2rem),28rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-200 bg-white p-5 shadow-float focus:outline-none">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="text-lg font-semibold tracking-tight text-stone-950">
                  {t("roles.switchView", "Switch role view")}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-stone-600">
                  {t(
                    "roles.viewHint",
                    "Switch the app view for your assigned roles. This does not change permissions.",
                  )}
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label={t("actions.close", "Close")}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                >
                  <X size={18} />
                </button>
              </Dialog.Close>
            </div>
            <div className="mt-4">{optionsList}</div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <Dialog.Root open={pending !== null} onOpenChange={(next) => !next && setPendingRole(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-stone-950/45 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(calc(100vw-2rem),32rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-200 bg-white p-5 shadow-float focus:outline-none">
            {pending && (
              <>
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-terracotta/10 text-terracotta">
                    <pending.icon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Dialog.Title className="text-lg font-semibold tracking-tight text-stone-950">
                      {t("roles.switchTitle", "Switch to {{role}} view?", {
                        role: labelFor(pending),
                      })}
                    </Dialog.Title>
                    <Dialog.Description className="mt-2 text-sm leading-6 text-stone-600">
                      {pending.description}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label={t("actions.close", "Close")}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                    >
                      <X size={18} />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                    {t("roles.includes", "What this view includes")}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {pending.includes.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-stone-700">
                        <Check size={15} className="mt-0.5 shrink-0 text-pine" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-stone-900">
                    {t("roles.currentView", "Current view:")}
                  </span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">
                    {labelFor(current)}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    {t("roles.availableOnAccount", "Available on your account")}
                  </span>
                </div>
                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                    >
                      {t("actions.cancel", "Cancel")}
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRole(pending.id);
                      setPendingRole(null);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-terracotta/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
                  >
                    {t("actions.continue", "Continue")}
                  </button>
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
