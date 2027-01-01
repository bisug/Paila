"use client";

import { usePathname } from "next/navigation";
import { Shield } from "lucide-react";

type SosFabProps = {
  label: string;
  onOpen: () => void;
};

export function SosFab({ label, onOpen }: SosFabProps) {
  const pathname = usePathname();
  const onMap = pathname === "/map";
  const bottomClass = onMap
    ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-24"
    : "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6";

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className={`fixed left-4 z-30 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-red-200 bg-white/95 py-2 pl-3 pr-4 text-sm font-semibold text-red-700 shadow-float backdrop-blur-md transition-colors hover:bg-red-50 hover:text-red-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 md:left-6 ${bottomClass}`}
    >
      <span className="grid h-7 w-7 place-items-center rounded-full bg-red-100 text-red-700">
        <Shield size={14} />
      </span>
      <span>{label}</span>
    </button>
  );
}
