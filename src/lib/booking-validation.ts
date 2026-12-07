function parseDateOnly(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Invalid date");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  return date;
}

function todayUtc(today: Date): Date {
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
}

function diffDays(a: string, b: string): number {
  const ms = parseDateOnly(b).getTime() - parseDateOnly(a).getTime();
  return Math.round(ms / 86_400_000);
}

export function validateStayDates(
  checkIn: string,
  checkOut: string,
  guests: number,
  maxGuests: number,
  today: Date = new Date(),
): { nights: number } {
  const checkInDate = parseDateOnly(checkIn);
  const nights = diffDays(checkIn, checkOut);
  if (checkInDate < todayUtc(today)) throw new Error("Check-in cannot be in the past");
  if (nights < 1) throw new Error("Check-out must be after check-in");
  if (nights > 30) throw new Error("Bookings are limited to 30 nights");
  if (!Number.isInteger(guests) || guests < 1) throw new Error("Invalid guest count");
  if (guests > maxGuests) {
    throw new Error(`This hotel hosts up to ${maxGuests} guests`);
  }
  return { nights };
}
