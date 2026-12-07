import type { Metadata } from "next";
import { ImpactDashboard } from "@/components/views/ImpactDashboard";

export const metadata: Metadata = { title: "Community Impact" };

export default function Page() {
  return <ImpactDashboard />;
}
