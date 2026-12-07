import { describe, expect, test } from "bun:test";
import { validateStayDates } from "@/lib/booking-validation";

const today = new Date("2026-06-01T00:00:00.000Z");

describe("validateStayDates", () => {
  test("returns night count for a valid stay", () => {
    expect(validateStayDates("2026-06-10", "2026-06-12", 2, 4, today)).toEqual({ nights: 2 });
  });

  test("rejects check-in in the past", () => {
    expect(() => validateStayDates("2026-05-31", "2026-06-02", 1, 4, today)).toThrow(
      "Check-in cannot be in the past",
    );
  });

  test("rejects check-out on or before check-in", () => {
    expect(() => validateStayDates("2026-06-10", "2026-06-10", 1, 4, today)).toThrow(
      "Check-out must be after check-in",
    );
  });

  test("rejects stays over 30 nights", () => {
    expect(() => validateStayDates("2026-06-10", "2026-07-11", 1, 4, today)).toThrow(
      "Bookings are limited to 30 nights",
    );
  });

  test("rejects invalid guest counts", () => {
    expect(() => validateStayDates("2026-06-10", "2026-06-11", 0, 4, today)).toThrow(
      "Invalid guest count",
    );
    expect(() => validateStayDates("2026-06-10", "2026-06-11", 1.5, 4, today)).toThrow(
      "Invalid guest count",
    );
  });

  test("rejects more guests than the hotel hosts", () => {
    expect(() => validateStayDates("2026-06-10", "2026-06-11", 5, 4, today)).toThrow(
      "This hotel hosts up to 4 guests",
    );
  });

  test("rejects malformed dates", () => {
    expect(() => validateStayDates("10/06/2026", "2026-06-11", 1, 4, today)).toThrow(
      "Invalid date",
    );
    expect(() => validateStayDates("2026-06-10", "2026-13-01", 1, 4, today)).toThrow(
      "Invalid date",
    );
  });
});
