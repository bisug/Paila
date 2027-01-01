"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronDown,
  Compass,
  Footprints,
  Hotel,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useUserRoles, type RoleType } from "@/hooks/use-user-roles";

type RoleOption = {
  id: RoleType | "all";
  label: string;
  icon: typeof Footprints;
  description: string;
  includes: string[];
};

const OPTIONS: RoleOption[] = [
  {
    id: "all",
    label: "All access",
    icon: SlidersHorizontal,
    description:
      "The default combined view. It shows everything your account can access across its assigned roles.",
    includes: [
      "All traveller tools (home, map, hotels, scan, talk, transport, impact)",
      "Host, guide, verifier, or admin sections when your account has those roles",
      "Useful when you do not want to switch views often",
    ],
  },
  {
    id: "traveller",
    label: "Traveller",
    icon: Footprints,
    description: "The standard Paila experience for planning and moving around Nepal.",
    includes: [
      "Explore places, events, hotels, transport, map, scan, and talk tools",
      "Save/profile/notifications and manage your own bookings",
      "No host, guide review, or admin management sections",
    ],
  },
  {
    id: "host",
    label: "Host",
    icon: Hotel,
    description: "For people managing stays or listings. This view focuses on host work.",
    includes: [
      "Host stays section in the menu",
      "See reservation requests for your listings",
      "Accept or decline pending host booking requests",
      "Traveller tools remain available",
    ],
  },
  {
    id: "guide",
    label: "Guide",
    icon: Compass,
    description: "For local guides using Paila. This view focuses on guide identity and tools.",
    includes: [
      "Guide verification/profile flow",
      "Guide-related sections tied to your account",
      "Traveller tools remain available",
    ],
  },
  {
    id: "verifier",
    label: "Verifier",
    icon: ShieldCheck,
    description: "For reviewers who check guide submissions. This view focuses on review tasks.",
    includes: [
      "Guide submission review queue",
      "Review/verification actions available to verifiers",
      "Traveller tools remain available",
    ],
  },
  {
    id: "admin",
    label: "Admin",
    icon: ShieldAlert,
    description: "For platform administrators. This view focuses on management and review access.",
    includes: [
      "Admin pages and review tools",
      "Guide submission review access",
      "Platform management sections available to admins",
      "Traveller tools remain available",
    ],
  },
];

function roleLabel(role: RoleType | "all") {
  return OPTIONS.find((option) => option.id === role)?.label ?? "All access";
}

function roleOption(role: RoleType | "all") {
  return OPTIONS.find((option) => option.id === role) ?? OPTIONS[0];
}

function roleAssigned(roles: string[], id: RoleType | "all") {
  if (id === "all" || id === "traveller") return true;
  return roles.includes(id);
}

export function RoleSwitcherFab() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<RoleType | "all" | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const {
    signedIn,
    roles,
    activeRole,
    setActiveRole,
    pendingHostBookingsCount,
    pendingGuideReviewsCount,
  } = useUserRoles();

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  if (!signedIn || roles.length === 0) return null;

  const onMap = pathname === "/map";
  const bottomClass = onMap
    ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-24"
    : "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6";
  const pending = pendingRole ? roleOption(pendingRole) : null;

  return (
    <>
      <div ref={rootRef} className={`fixed right-4 z-30 md:right-6 ${bottomClass}`}>
        {open && (
          <div
            id="role-switcher-menu"
            role="radiogroup"
            aria-label="Switch role view"
            className="absolute bottom-[calc(100%+0.75rem)] right-0 w-[min(15rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-white/96 p-2 shadow-float backdrop-blur-md"
          >
            <div className="px-2 pb-2 pt-1">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                View as
              </p>
              <p className="mt-1 text-sm font-semibold text-stone-900">{roleLabel(activeRole)}</p>
            </div>
            <div className="space-y-1">
              {OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = activeRole === option.id;
                let badgeCount = 0;
                if (option.id === "host") badgeCount = pendingHostBookingsCount;
                if (option.id === "admin" || option.id === "verifier") {
                  badgeCount = pendingGuideReviewsCount;
                }
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setOpen(false);
                      if (option.id === activeRole) return;
                      setPendingRole(option.id);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
                      selected
                        ? "bg-terracotta/10 text-terracotta"
                        : "text-stone-700 hover:bg-stone-100 hover:text-stone-950"
                    }`}
                  >
                    <Icon size={16} className="shrink-0" />
                    <span className="min-w-0 flex-1">{option.label}</span>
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
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={`Switch role view. Current: ${roleLabel(activeRole)}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? "role-switcher-menu" : undefined}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-stone-200 bg-white/95 py-2 pl-3 pr-3.5 text-sm font-semibold text-stone-800 shadow-float backdrop-blur-md transition-colors hover:bg-stone-50 hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
        >
          <span className="relative grid h-7 w-7 place-items-center rounded-full bg-stone-100 text-stone-700">
            <SlidersHorizontal size={14} />
            {activeRole !== "all" && (
              <span
                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-terracotta"
                aria-hidden="true"
              />
            )}
          </span>
          <span className="max-w-[8rem] truncate">{roleLabel(activeRole)}</span>
          <ChevronDown
            size={14}
            className={`shrink-0 text-stone-500 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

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
                      Switch to {pending.label} view?
                    </Dialog.Title>
                    <Dialog.Description className="mt-2 text-sm leading-6 text-stone-600">
                      {pending.description}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close"
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                    >
                      <X size={18} />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                    What this view includes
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
                  <span className="font-medium text-stone-900">Current view:</span>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">
                    {roleLabel(activeRole)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      roleAssigned(roles, pending.id)
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    }`}
                  >
                    {roleAssigned(roles, pending.id)
                      ? "Available on your account"
                      : "Preview view (role not assigned)"}
                  </span>
                </div>

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
                    >
                      Cancel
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
                    Proceed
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
