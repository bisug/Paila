import type { Metadata } from "next";
import { TranslatorView } from "@/components/views/TranslatorView";

export const metadata: Metadata = { title: "AI Concierge" };

export default function Page() {
  return <TranslatorView />;
}
