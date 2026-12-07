"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";
import { dismissToast, subscribeToasts, type ToastItem } from "@/lib/toast";

export function Toaster({ mobileOffset }: { mobileOffset?: string }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => subscribeToasts(setItems), []);

  return (
    <ol
      aria-live="polite"
      className="fixed right-4 z-[100] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      style={{ bottom: mobileOffset ?? "1rem" }}
    >
      {items.map((item) => (
        <li
          key={item.id}
          className="animate-slide-up flex items-start gap-2 rounded-card border border-border bg-background px-4 py-3 text-foreground shadow-float"
        >
          {item.kind === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          ) : item.kind === "error" ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
          <span className="flex-1 text-sm">{item.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(item.id)}
            className="shrink-0 rounded p-0.5 hover:bg-muted"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  );
}
