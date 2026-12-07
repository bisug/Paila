import type { Metadata } from "next";

export const metadata: Metadata = { title: "ID Scanner" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
