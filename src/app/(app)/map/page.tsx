"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

function MapPageFallback() {
  return (
    <div className="px-4 py-6 md:px-8" aria-busy="true" aria-label="Loading map">
      <div className="h-[min(70dvh,560px)] rounded-card border border-stone-100 bg-stone-200 animate-pulse" />
    </div>
  );
}

// MapLibre is heavy; load the map chunk after the shell paints.
const FootprintMap = dynamic(
  () => import("@/components/views/FootprintMap").then((m) => m.FootprintMap),
  { ssr: false, loading: () => <MapPageFallback /> },
);

function MapPageContent() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view");
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <FootprintMap defaultView={view === "journey" ? "journey" : "pins"} />
    </QueryClientProvider>
  );
}

export default function MapPage() {
  return (
    <Suspense fallback={<MapPageFallback />}>
      <MapPageContent />
    </Suspense>
  );
}
