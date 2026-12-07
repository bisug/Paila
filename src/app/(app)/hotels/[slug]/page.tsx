import Link from "next/link";
import { HotelDetail } from "@/components/views/HotelDetail";
import { getHotel, hotels } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const hotel = getHotel((await params).slug);
  return { title: hotel ? hotel.name : "Stay not found" };
}

export function generateStaticParams() {
  return hotels.map((hotel) => ({ slug: hotel.slug }));
}

export default async function HotelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hotel = getHotel(slug);

  if (!hotel) {
    return (
      <div className="min-h-dvh grid place-items-center px-4 text-center">
        <div>
          <h1 className="text-xl font-bold text-foreground">Stay not found</h1>
          <Link
            href="/hotels"
            className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Browse all stays
          </Link>
        </div>
      </div>
    );
  }

  return <HotelDetail hotel={hotel} />;
}
