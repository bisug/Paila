"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Calendar, Users, MapPin } from "lucide-react";
import { getBooking } from "@/lib/actions/bookings";
import { supabase } from "@/integrations/supabase/client";

type Booking = Awaited<ReturnType<typeof getBooking>>;

export default function SuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh grid place-items-center">
          <Loader2 className="animate-spin text-stone-600" />
        </div>
      }
    >
      <SuccessContent />
    </Suspense>
  );
}

function SuccessContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");
  const router = useRouter();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!id) {
        setError("This link is missing a booking reference.");
        return;
      }
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const b = await getBooking({ data: { id, token: session?.access_token } });
        if (!cancelled) setBooking(b);
      } catch (e) {
        if (!cancelled) {
          if (e instanceof Error && e.message.toLowerCase().includes("unauthorized")) {
            router.push(`/login?next=${encodeURIComponent(`/booking/success?id=${id}`)}`);
          } else {
            console.error("load booking failed", e);
            setError(
              "We couldn't load this booking. It may have been removed or belongs to a different account.",
            );
          }
        }
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (error) {
    return (
      <div className="min-h-dvh bg-background px-4 py-10">
        <div className="mx-auto max-w-md rounded-card border border-border bg-card p-6 text-center shadow-card">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-terracotta-tint text-terracotta">
            <Calendar size={28} />
          </div>
          <h1 className="mt-4 text-h2 font-bold text-foreground">We couldn’t open this booking</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <div className="mt-6 flex flex-col gap-2">
            <Link
              href="/profile/bookings"
              className="rounded-xl bg-terracotta px-4 py-3 text-sm font-bold text-white hover:bg-terracotta/90"
            >
              My bookings
            </Link>
            <Link
              href="/hotels"
              className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-bold text-foreground hover:bg-muted"
            >
              Browse stays
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!booking) {
    if (loaded) {
      return (
        <div className="min-h-dvh bg-background px-4 py-10">
          <div className="mx-auto max-w-md rounded-card border border-border bg-card p-6 text-center shadow-card">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-terracotta-tint text-terracotta">
              <MapPin size={28} />
            </div>
            <h1 className="mt-4 text-h2 font-bold text-foreground">Booking not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This booking link may be incomplete, expired, or belong to a different account.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link
                href="/profile/bookings"
                className="rounded-xl bg-terracotta px-4 py-3 text-sm font-bold text-white hover:bg-terracotta/90"
              >
                My bookings
              </Link>
              <Link
                href="/hotels"
                className="rounded-xl border border-border bg-background px-4 py-3 text-sm font-bold text-foreground hover:bg-muted"
              >
                Browse stays
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div
        className="min-h-dvh grid place-items-center bg-background"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="animate-spin" />
          <span className="text-sm font-medium">Loading booking…</span>
        </div>
      </div>
    );
  }

  const confirmed = booking.status === "confirmed";

  return (
    <div className="min-h-dvh bg-stone-50 px-4 pt-8 pb-20">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-pine/10 text-pine">
          <CheckCircle2 size={36} />
        </div>
        <h1 className="mt-5 text-h1 font-bold text-stone-900">
          {confirmed ? "Booking confirmed" : "Booking requested"}
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          {confirmed
            ? "Your stay is locked in. We've also added a notification to your inbox."
            : "Your booking is saved and pending confirmation. We'll notify you once it's confirmed."}
        </p>

        <div className="mt-6 rounded-card bg-white border border-border shadow-card overflow-hidden text-left">
          {booking.hotel_image && (
            <img
              src={booking.hotel_image}
              alt={booking.hotel_name}
              loading="lazy"
              className="h-32 w-full object-cover"
            />
          )}
          <div className="p-4 space-y-2">
            <h2 className="text-lg font-bold text-stone-900">{booking.hotel_name}</h2>
            <p className="flex items-center gap-1 text-xs text-stone-600">
              <MapPin size={12} /> {booking.hotel_location}
            </p>
            <p className="flex items-center gap-1 text-xs text-stone-600 pt-2 border-t border-stone-100">
              <Calendar size={12} /> {booking.check_in} → {booking.check_out} · {booking.nights}{" "}
              night{booking.nights === 1 ? "" : "s"}
            </p>
            <p className="flex items-center gap-1 text-xs text-stone-600">
              <Users size={12} /> {booking.guests} guest{booking.guests === 1 ? "" : "s"}
            </p>
            <div className="flex justify-between pt-3 border-t border-stone-100">
              <span className="text-sm font-medium text-stone-600">
                {confirmed ? "Total paid" : "Total (due at check-in)"}
              </span>
              <span className="text-sm font-bold text-stone-900">
                NPR {booking.total_npr.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <Link
            href="/profile/bookings"
            className="rounded-xl bg-terracotta px-4 py-3 text-sm font-bold text-white hover:bg-terracotta/90"
          >
            View all bookings
          </Link>
          <Link
            href="/hotels"
            className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold text-stone-700 hover:bg-stone-50"
          >
            Browse more stays
          </Link>
        </div>
      </div>
    </div>
  );
}
