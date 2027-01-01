"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  MapPin,
  Users,
  ChevronLeft,
  Calendar,
  Loader2,
  Wifi,
  Coffee,
  Bed,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { type Hotel, nprToUsdCents } from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import { checkoutHotel } from "@/lib/actions/bookings";
import { toast } from "@/lib/toast";

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function diffDays(a: string, b: string): number {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.max(0, Math.round(ms / 86_400_000));
}

export function HotelDetail({ hotel }: { hotel: Hotel }) {
  const { t } = useTranslation();
  const router = useRouter();
  const checkout = checkoutHotel;

  // Dates seed after mount: computing "today" during SSR mismatches the
  // client's timezone-aware value and trips hydration warnings.
  const [today, setToday] = useState("");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [guests, setGuests] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [activeImg, setActiveImg] = useState(0);

  useEffect(() => {
    setToday(todayPlus(0));
    setCheckIn(todayPlus(1));
    setCheckOut(todayPlus(3));
  }, []);

  const nights = checkIn && checkOut ? diffDays(checkIn, checkOut) : 0;
  const totalNpr = nights * hotel.pricePerNight;
  const totalUsd = (nprToUsdCents(totalNpr) / 100).toFixed(2);

  async function handleBook() {
    if (nights < 1) {
      toast.error(t("hotels.errorDates", "Check-out must be after check-in"));
      return;
    }
    if (guests > hotel.maxGuests) {
      toast.error(
        t("hotels.errorGuests", { defaultValue: "Max {{n}} guests", n: hotel.maxGuests }),
      );
      return;
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      toast.info(t("hotels.signInToBook", "Sign in to complete your booking"));
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    setSubmitting(true);
    try {
      const { bookingId } = await checkout({
        data: { hotelSlug: hotel.slug, checkIn, checkOut, guests, token: session.access_token },
      });
      router.push("/booking/success?id=" + bookingId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Booking failed";
      toast.error(msg);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-dvh bg-background pb-40 md:pb-10">
      {/* Gallery */}
      <div className="relative">
        <div className="relative aspect-[16/10] md:aspect-[16/7] overflow-hidden bg-muted">
          <Image
            src={hotel.images[activeImg]}
            alt={`${hotel.name} in ${hotel.location}, photo ${activeImg + 1} of ${hotel.images.length}`}
            fill
            sizes="100vw"
            priority={activeImg === 0}
            className="object-cover"
          />
        </div>
        <Link
          href="/hotels"
          className="absolute top-4 left-4 grid h-11 w-11 place-items-center rounded-full bg-card/90 backdrop-blur shadow-card-md text-foreground hover:bg-card transition-all active:scale-95"
          aria-label="Back"
        >
          <ChevronLeft size={18} />
        </Link>
        <div className="absolute top-4 right-4 rounded-full bg-stone-950/75 backdrop-blur px-3 py-1 text-xs font-bold text-white shadow-xs">
          {activeImg + 1} / {hotel.images.length}
        </div>
        {hotel.images.length > 1 && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
            {hotel.images.map((_, i) => (
              <button
                key={i}
                onClick={() => setActiveImg(i)}
                className="grid h-11 min-w-11 place-items-center px-1"
                aria-label={`Image ${i + 1}`}
                aria-current={i === activeImg}
              >
                <span
                  className={`h-1.5 rounded-full transition-[width] ${
                    i === activeImg ? "w-6 bg-card" : "w-1.5 bg-card/60"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="px-4 pt-5 md:grid lg:grid-cols-3 md:gap-6 md:px-6 md:max-w-5xl md:mx-auto">
        {/* Main info */}
        <div className="lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-h1 font-bold text-foreground">{hotel.name}</h1>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin size={14} /> {hotel.location}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700 border border-amber-200">
              <Star size={12} className="fill-amber-500 stroke-amber-500" />
              {hotel.rating}
              <span className="text-amber-700 font-medium">({hotel.reviewCount})</span>
            </div>
          </div>

          <p className="mt-4 max-w-[65ch] text-base leading-relaxed text-foreground">
            {hotel.description}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <Stat
              icon={<Users size={16} />}
              label={t("hotels.guests", "Guests")}
              value={`${hotel.maxGuests}`}
            />
            <Stat icon={<Bed size={16} />} label={t("hotels.bed", "Bed")} value={hotel.bedType} />
            <Stat
              icon={<Coffee size={16} />}
              label={t("hotels.host", "Host")}
              value={hotel.hostName}
            />
          </div>

          <div className="mt-6">
            <h2 className="text-sm font-bold text-foreground uppercase tracking-wide mb-3">
              {t("hotels.amenities", "Amenities")}
            </h2>
            <div className="flex flex-wrap gap-2">
              {hotel.amenities.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 rounded-full bg-card border border-border px-3 py-1.5 text-xs font-medium text-foreground"
                >
                  <Wifi size={11} className="text-pine" /> {a}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-card border border-border bg-card p-4 text-sm text-muted-foreground">
            <p>
              <span className="font-bold text-foreground">
                {t("hotels.checkInTime", "Check-in")}:{" "}
              </span>
              {hotel.checkIn}
            </p>
            <p className="mt-1">
              <span className="font-bold text-foreground">
                {t("hotels.checkOutTime", "Check-out")}:{" "}
              </span>
              {hotel.checkOut}
            </p>
          </div>
        </div>

        {/* Booking card */}
        <aside className="mt-6 lg:mt-0">
          <div className="lg:sticky lg:top-20 rounded-card border border-border bg-card shadow-card-md p-5">
            <p className="text-2xl font-bold text-foreground tabular-nums">
              NPR {hotel.pricePerNight.toLocaleString("en-IN")}
              <span className="text-sm font-medium text-muted-foreground">
                {" "}
                / {t("hotels.night", "night")}
              </span>
            </p>

            <div className="mt-4 space-y-3">
              <div className="block">
                <label
                  htmlFor="checkIn"
                  className="block text-xs font-bold text-muted-foreground mb-1 uppercase tracking-wide"
                >
                  <Calendar size={11} className="inline mr-1" />
                  {t("hotels.checkIn", "Check in")}
                </label>
                <input
                  id="checkIn"
                  type="date"
                  value={checkIn}
                  min={today || undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCheckIn(next);
                    // Keep the range valid instead of letting an existing
                    // check-out sit before the new check-in.
                    if (checkOut <= next) {
                      const d = new Date(next);
                      d.setDate(d.getDate() + 1);
                      setCheckOut(d.toISOString().slice(0, 10));
                    }
                  }}
                  className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground h-11 focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                />
              </div>
              <div className="block">
                <label
                  htmlFor="checkOut"
                  className="block text-xs font-bold text-muted-foreground mb-1 uppercase tracking-wide"
                >
                  <Calendar size={11} className="inline mr-1" />
                  {t("hotels.checkOut", "Check out")}
                </label>
                <input
                  id="checkOut"
                  type="date"
                  value={checkOut}
                  min={checkIn}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground h-11 focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                />
              </div>
              <div className="block">
                <label
                  htmlFor="guests"
                  className="block text-xs font-bold text-muted-foreground mb-1 uppercase tracking-wide"
                >
                  <Users size={11} className="inline mr-1" />
                  {t("hotels.guests", "Guests")}
                </label>
                <select
                  id="guests"
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm font-medium text-foreground h-11 focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                >
                  {Array.from({ length: hotel.maxGuests }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 space-y-1.5 text-sm border-t border-border pt-4">
              <div className="flex justify-between text-muted-foreground">
                <span>
                  NPR {hotel.pricePerNight.toLocaleString("en-IN")} × {nights}{" "}
                  {nights === 1 ? t("hotels.nightOne", "night") : t("hotels.night", "nights")}
                </span>
                <span className="tabular-nums">NPR {totalNpr.toLocaleString("en-IN")}</span>
              </div>
              <div className="flex justify-between font-bold text-foreground text-base pt-2 border-t border-border">
                <span>{t("hotels.total", "Total")}</span>
                <span className="tabular-nums">NPR {totalNpr.toLocaleString("en-IN")}</span>
              </div>
              <p className="text-xs text-muted-foreground">≈ ${totalUsd} USD</p>
            </div>

            <button
              onClick={handleBook}
              disabled={submitting || nights < 1}
              className="mt-5 hidden w-full rounded-lg bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors md:flex md:items-center md:justify-center md:gap-2"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {submitting
                ? t("hotels.processing", "Processing…")
                : t("hotels.requestBooking", "Request booking")}
            </button>
            <p className="mt-3 text-xs text-center text-muted-foreground">
              {t(
                "hotels.pendingNotice",
                "Payment is not connected yet. Requests stay pending until the hotel confirms.",
              )}
            </p>
          </div>
        </aside>
      </div>

      {/* Mobile booking dock */}
      <div className="landscape-dock fixed bottom-[calc(4rem+max(0px,env(safe-area-inset-bottom)))] left-0 right-0 z-30 flex items-center justify-between gap-4 border-t border-border bg-card/95 px-4 py-3 shadow-float backdrop-blur-md md:hidden">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">
            {nights > 0
              ? `${nights} ${nights === 1 ? t("hotels.nightOne", "night") : t("hotels.night", "nights")}`
              : t("hotels.perNight", "Per night")}
          </p>
          <p className="text-base font-bold leading-tight text-foreground tabular-nums">
            NPR {(nights > 0 ? totalNpr : hotel.pricePerNight).toLocaleString("en-IN")}
          </p>
        </div>
        <button
          onClick={handleBook}
          disabled={submitting || nights < 1}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 size={15} className="animate-spin" />}
          {submitting
            ? t("hotels.processing", "Processing…")
            : t("hotels.requestBooking", "Request booking")}
        </button>
      </div>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card border border-border p-3">
      <div className="grid place-items-center text-terracotta mb-1">{icon}</div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground font-bold">{label}</p>
      <p className="text-sm font-bold text-foreground break-words" title={value}>
        {value}
      </p>
    </div>
  );
}
