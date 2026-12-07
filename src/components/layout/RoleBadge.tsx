"use client";

import { ShieldAlert, Hotel, Compass, ShieldCheck, Footprints } from "lucide-react";
import type { RoleType } from "@/hooks/use-user-roles";

type RoleBadgeProps = {
  role: RoleType | string;
  size?: "sm" | "md";
  showIcon?: boolean;
  className?: string;
};

export function RoleBadge({ role, size = "sm", showIcon = true, className = "" }: RoleBadgeProps) {
  switch (role) {
    case "admin":
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border bg-amber-50 text-amber-800 border-amber-300 ${
            size === "sm" ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
          } ${className}`}
        >
          {showIcon && (
            <ShieldAlert size={size === "sm" ? 11 : 13} className="shrink-0 text-amber-700" />
          )}
          <span>Platform Admin</span>
        </span>
      );

    case "host":
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border bg-pine/10 text-pine border-pine/30 ${
            size === "sm" ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
          } ${className}`}
        >
          {showIcon && <Hotel size={size === "sm" ? 11 : 13} className="shrink-0" />}
          <span>Lodge Host</span>
        </span>
      );

    case "guide":
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border bg-pine-tint text-pine border-pine/30 ${
            size === "sm" ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
          } ${className}`}
        >
          {showIcon && <Compass size={size === "sm" ? 11 : 13} className="shrink-0" />}
          <span>Certified Guide</span>
        </span>
      );

    case "verifier":
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border bg-terracotta-tint text-terracotta border-terracotta/30 ${
            size === "sm" ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
          } ${className}`}
        >
          {showIcon && <ShieldCheck size={size === "sm" ? 11 : 13} className="shrink-0" />}
          <span>District Verifier</span>
        </span>
      );

    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider rounded-full border bg-stone-100 text-stone-700 border-stone-200 ${
            size === "sm" ? "text-xs px-2 py-0.5" : "text-xs px-2.5 py-1"
          } ${className}`}
        >
          {showIcon && (
            <Footprints size={size === "sm" ? 11 : 13} className="shrink-0 text-stone-500" />
          )}
          <span>Traveller</span>
        </span>
      );
  }
}
