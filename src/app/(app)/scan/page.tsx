import type { Metadata } from "next";
import { ScannerView } from "@/components/views/ScannerView";

export const metadata: Metadata = { title: "ID Scanner" };

export default function Page() {
  return <ScannerView />;
}
