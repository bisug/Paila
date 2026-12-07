import type { Metadata } from "next";
import { TransportView } from "@/components/views/TransportView";

export const metadata: Metadata = { title: "Transport" };

export default function Page() {
  return <TransportView />;
}
