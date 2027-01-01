"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type RoleType = "admin" | "host" | "guide" | "verifier" | "traveller";

type AssignedRole = "admin" | "host" | "guide" | "verifier";

type UserRolesState = {
  loading: boolean;
  signedIn: boolean;
  user: User | null;
  roles: AssignedRole[];
  activeRole: RoleType | "all";
  isAdmin: boolean;
  isHost: boolean;
  isGuide: boolean;
  isVerifier: boolean;
  isTraveller: boolean;
  hasRole: (role: AssignedRole) => boolean;
  canViewRole: (role: RoleType | "all") => boolean;
  pendingHostBookingsCount: number;
  pendingGuideReviewsCount: number;
  verificationStatus: "pending" | "approved" | "rejected" | null;
  setActiveRole: (role: RoleType | "all") => void;
  refresh: () => Promise<void>;
};

type RolesData = {
  signedIn: true;
  user: User;
  roles: AssignedRole[];
  activeRole: RoleType | "all";
  isAdmin: boolean;
  isHost: boolean;
  isGuide: boolean;
  isVerifier: boolean;
  isTraveller: boolean;
  canViewRole: (role: RoleType | "all") => boolean;
  pendingHostBookingsCount: number;
  pendingGuideReviewsCount: number;
  verificationStatus: UserRolesState["verificationStatus"];
};

const initial: UserRolesState = {
  loading: true,
  signedIn: false,
  user: null,
  roles: [],
  activeRole: "all",
  isAdmin: false,
  isHost: false,
  isGuide: false,
  isVerifier: false,
  isTraveller: true,
  hasRole: () => false,
  canViewRole: () => false,
  pendingHostBookingsCount: 0,
  pendingGuideReviewsCount: 0,
  verificationStatus: null,
  setActiveRole: () => {},
  refresh: async () => {},
};

const ROLE_CHANGED_EVENT = "paila_role_changed";

// The shell mounts several hook consumers at once (sidebar, drawer, badges).
// Share one in-flight fetch (plus a short TTL) instead of running the same
// identity + role queries per consumer.
let rolesCache: { promise: Promise<RolesData | null>; at: number } | null = null;
const CACHE_MS = 30_000;

function invalidateRolesCache() {
  rolesCache = null;
}

function loadRolesData(): Promise<RolesData | null> {
  if (rolesCache && Date.now() - rolesCache.at < CACHE_MS) return rolesCache.promise;
  const promise = fetchRolesData();
  rolesCache = { promise, at: Date.now() };
  return promise;
}

async function fetchRolesData(): Promise<RolesData | null> {
  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;

  if (!user) return null;

  // Fetch user profile, roles, and guide verification status in parallel:
  const [{ data: profile }, { data: rolesData }, { data: verification }] = await Promise.all([
    supabase
      .from("profiles")
      .select("account_type,business_type")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", user.id),
    supabase
      .from("guide_verifications")
      .select("status")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const dbRoles = (rolesData?.map((r: { role: string }) => r.role) ?? []) as AssignedRole[];
  const jwtRoles = ((user.app_metadata?.roles as string[] | undefined) ?? []) as AssignedRole[];

  const mergedRolesSet = new Set<AssignedRole>([...dbRoles, ...jwtRoles]);

  // If user profile indicates business/host or guide, reflect that:
  if (profile?.account_type === "business") {
    if (profile.business_type === "guide") {
      mergedRolesSet.add("guide");
    } else if (profile.business_type === "hotel" || profile.business_type === "other") {
      mergedRolesSet.add("host");
    }
  }

  const assignedRoles = Array.from(mergedRolesSet);

  const hasAdmin = assignedRoles.includes("admin");
  const hasHost = assignedRoles.includes("host");
  const hasGuide = assignedRoles.includes("guide");
  const hasVerifier = assignedRoles.includes("verifier");

  const canViewRole = (role: RoleType | "all") => {
    if (role === "all" || role === "traveller") return true;
    return assignedRoles.includes(role);
  };

  // Read active role override (UI view only; never grants server access).
  let activeRole: RoleType | "all" = "all";
  try {
    const stored = localStorage.getItem("paila_active_role");
    if (
      stored &&
      ["all", "admin", "host", "guide", "verifier", "traveller"].includes(stored) &&
      canViewRole(stored as RoleType | "all")
    ) {
      activeRole = stored as RoleType | "all";
    } else if (stored) {
      localStorage.removeItem("paila_active_role");
    }
  } catch {
    // localStorage unavailable in SSR
  }

  // Active role view filtering:
  const isAdmin = hasAdmin && (activeRole === "all" || activeRole === "admin");
  const isHost = hasHost && (activeRole === "all" || activeRole === "host");
  const isGuide = hasGuide && (activeRole === "all" || activeRole === "guide");
  const isVerifier = hasVerifier && (activeRole === "all" || activeRole === "verifier");
  const isTraveller =
    activeRole === "traveller" ||
    activeRole === "all" ||
    (!isAdmin && !isHost && !isGuide && !isVerifier);

  // Async fetch pending review counts
  let pendingGuideReviewsCount = 0;
  let pendingHostBookingsCount = 0;

  const countPromises: Promise<any>[] = [];

  if (hasAdmin) {
    countPromises.push(
      supabase
        .from("guide_verifications")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending")
        .then(({ count }: { count: number | null }) => {
          pendingGuideReviewsCount = count ?? 0;
        }),
    );
  }

  if (hasHost) {
    countPromises.push(
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("host_user_id", user.id)
        .eq("status", "pending")
        .then(({ count }: { count: number | null }) => {
          pendingHostBookingsCount = count ?? 0;
        }),
    );
  }

  await Promise.all(countPromises);

  return {
    signedIn: true,
    user,
    roles: assignedRoles,
    activeRole,
    isAdmin,
    isHost,
    isGuide,
    isVerifier,
    isTraveller,
    canViewRole,
    pendingHostBookingsCount,
    pendingGuideReviewsCount,
    verificationStatus: (verification?.status as UserRolesState["verificationStatus"]) ?? null,
  };
}

export function useUserRoles(): UserRolesState {
  const [state, setState] = useState<UserRolesState>(initial);

  const load = useCallback(async () => {
    try {
      const data = await loadRolesData();
      if (!data) {
        setState({ ...initial, loading: false });
        return;
      }
      setState({
        loading: false,
        ...data,
        hasRole: (r) => data.roles.includes(r),
        canViewRole: data.canViewRole,
        setActiveRole: (role) => {
          if (!data.canViewRole(role)) return;
          try {
            if (role === "all") {
              localStorage.removeItem("paila_active_role");
            } else {
              localStorage.setItem("paila_active_role", role);
            }
          } catch {
            // localStorage unavailable.
          }
          window.dispatchEvent(new CustomEvent(ROLE_CHANGED_EVENT, { detail: { role } }));
        },
        refresh: async () => {
          invalidateRolesCache();
          await load();
        },
      });
    } catch (err) {
      console.error("useUserRoles load error:", err);
      invalidateRolesCache();
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    void load();

    const onChange = () => {
      invalidateRolesCache();
      void load();
    };

    window.addEventListener(ROLE_CHANGED_EVENT, onChange);
    const { data: sub } = supabase.auth.onAuthStateChange(onChange);

    return () => {
      window.removeEventListener(ROLE_CHANGED_EVENT, onChange);
      sub.subscription.unsubscribe();
    };
  }, [load]);

  return state;
}
