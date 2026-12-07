import type { Metadata } from "next";
import { HotelsList } from "@/components/views/HotelsList";

export const metadata: Metadata = { title: "Hotels & Homestays" };

export default function Page() {
  return <HotelsList />;
}
