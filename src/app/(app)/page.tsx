"use client";

import { useState } from "react";
import { experiences } from "@/lib/data/experiences";
import { HomeFeed } from "@/components/views/HomeFeed";
import dynamic from "next/dynamic";

const BookingModal = dynamic(
  () => import("@/components/modals/BookingModal").then((m) => m.BookingModal),
  { ssr: false },
);

export default function Index() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedExperience, setSelectedExperience] = useState(experiences[0]);

  return (
    <div className="relative">
      <HomeFeed
        onBook={(experience) => {
          setSelectedExperience(experience);
          setBookingOpen(true);
        }}
      />
      {bookingOpen && (
        <BookingModal experience={selectedExperience} onClose={() => setBookingOpen(false)} />
      )}
    </div>
  );
}
