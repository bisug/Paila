"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Shield } from "lucide-react";

type SosFabProps = {
  label: string;
  onOpen: () => void;
};

type Pos = { x: number; y: number };

const STORAGE_KEY = "paila_sos_fab_pos";

function clamp(pos: Pos, el?: HTMLElement | null): Pos {
  if (typeof window === "undefined") return pos;
  const w = el?.offsetWidth ?? 140;
  const h = el?.offsetHeight ?? 44;
  const maxX = window.innerWidth - w - 8;
  const maxY = window.innerHeight - h - 8;
  return {
    x: Math.min(Math.max(8, pos.x), Math.max(8, maxX)),
    y: Math.min(Math.max(8, pos.y), Math.max(8, maxY)),
  };
}

function defaultPos(pathname: string, el?: HTMLElement | null): Pos {
  if (typeof window === "undefined") return { x: 16, y: 16 };
  const isMobile = window.innerWidth < 768;
  const onMap = pathname === "/map";
  const bottomOffset = onMap ? (isMobile ? 140 : 96) : isMobile ? 100 : 24;
  const w = el?.offsetWidth ?? 140;
  const h = el?.offsetHeight ?? 44;
  return clamp({ x: window.innerWidth - w - 16, y: window.innerHeight - h - bottomOffset }, el);
}

export function SosFab({ label, onOpen }: SosFabProps) {
  const pathname = usePathname();
  const btnRef = useRef<HTMLButtonElement>(null);
  const skipClickRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [ready, setReady] = useState(false);
  const hasStoredPos = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Pos;
        if (typeof parsed?.x === "number" && typeof parsed?.y === "number") {
          setPos(clamp(parsed, btnRef.current));
          hasStoredPos.current = true;
          setReady(true);
          return;
        }
      }
    } catch {
      // ignore bad stored value
    }
    setPos(defaultPos(pathname, btnRef.current));
    setReady(true);
    // only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (hasStoredPos.current) return;
    setPos(defaultPos(pathname, btnRef.current));
  }, [pathname]);

  useEffect(() => {
    function onResize() {
      setPos((current) => (current ? clamp(current, btnRef.current) : current));
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    function onMove(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      e.preventDefault();
      setPos(clamp({ x: drag.originX + dx, y: drag.originY + dy }, btnRef.current));
    }
    function onUp(e: PointerEvent) {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      if (drag.moved) {
        hasStoredPos.current = true;
        setPos((current) => {
          if (!current) return current;
          const next = clamp(current, btnRef.current);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      } else {
        skipClickRef.current = true;
        onOpen();
      }
      dragRef.current = null;
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [onOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const rect = btnRef.current?.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect?.left ?? pos?.x ?? 0,
      originY: rect?.top ?? pos?.y ?? 0,
      moved: false,
    };
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerDown={handlePointerDown}
      onClick={() => {
        if (skipClickRef.current) {
          skipClickRef.current = false;
          return;
        }
        onOpen();
      }}
      aria-label={label}
      title={label}
      style={{
        position: "fixed",
        left: pos?.x ?? undefined,
        top: pos?.y ?? undefined,
        right: pos ? undefined : 16,
        bottom: pos ? undefined : undefined,
        opacity: ready ? 1 : 0,
        touchAction: "none",
      }}
      className={`z-30 inline-flex min-h-[44px] cursor-grab items-center gap-2 rounded-full border border-destructive/25 bg-card/95 py-2 pl-3 pr-4 text-sm font-semibold text-destructive shadow-float backdrop-blur-md transition-colors hover:bg-destructive/10 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive ${
        !pos ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-6" : ""
      }`}
    >
      <span className="grid h-7 w-7 place-items-center rounded-full bg-destructive/10 text-destructive">
        <Shield size={14} />
      </span>
      <span>{label}</span>
    </button>
  );
}
