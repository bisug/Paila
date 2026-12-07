import { describe, expect, test } from "bun:test";
import {
  createDefaultSafetyCheckIn,
  createSosIncident,
  emergencyContacts,
  getCheckInStatus,
  parseSafetyCheckIn,
  parseSosIncidents,
  sanitizePhoneNumber,
} from "@/lib/sos";

describe("sanitizePhoneNumber", () => {
  test("keeps digits and leading +, strips formatting", () => {
    expect(sanitizePhoneNumber("+977 1-4440292")).toBe("+97714440292");
    expect(sanitizePhoneNumber("1144")).toBe("1144");
  });
});

describe("getCheckInStatus", () => {
  test("reports remaining time before the window expires", () => {
    const checkIn = createDefaultSafetyCheckIn(0);
    const status = getCheckInStatus(checkIn, 60 * 60 * 1000);
    expect(status.overdue).toBe(false);
    expect(status.remainingMs).toBe(23 * 60 * 60 * 1000);
    expect(status.label).toContain("remaining");
  });

  test("flags overdue once the window passes", () => {
    const checkIn = createDefaultSafetyCheckIn(0);
    const status = getCheckInStatus(checkIn, 24 * 60 * 60 * 1000);
    expect(status.overdue).toBe(true);
    expect(status.remainingMs).toBe(0);
  });

  test("treats an unparseable check-in timestamp as starting now", () => {
    const checkIn = { ...createDefaultSafetyCheckIn(0), lastCheckedInAt: "not-a-date" };
    const status = getCheckInStatus(checkIn, 1000);
    expect(status.overdue).toBe(false);
  });
});

describe("createSosIncident", () => {
  const contact = emergencyContacts[0];

  test("offline incidents are queued with an offline-queue message", () => {
    const incident = createSosIncident({
      isOffline: true,
      contact,
      location: { label: "Lukla" },
      checkIn: createDefaultSafetyCheckIn(0),
      now: 1000,
    });
    expect(incident.mode).toBe("offline");
    expect(incident.status).toBe("queued-offline");
    expect(incident.message).toContain("offline queue");
    expect(incident.message).not.toContain("Coordinates:");
  });

  test("online incidents include coordinates and a map link", () => {
    const incident = createSosIncident({
      isOffline: false,
      contact,
      location: { label: "Namche Bazaar", lat: 27.8069, lng: 86.714, accuracyMeters: 12 },
      checkIn: createDefaultSafetyCheckIn(0),
      now: 1000,
    });
    expect(incident.status).toBe("ready-to-send");
    expect(incident.message).toContain("Coordinates: 27.8069, 86.714");
    expect(incident.message).toContain("https://maps.google.com/?q=27.8069,86.714");
    expect(incident.message).toContain("GPS accuracy: about 12 m");
  });
});

describe("parseSafetyCheckIn", () => {
  test("round-trips a valid check-in", () => {
    const original = createDefaultSafetyCheckIn(1000);
    expect(parseSafetyCheckIn(JSON.stringify(original))).toEqual(original);
  });

  test("rejects null, garbage, and invalid windows", () => {
    expect(parseSafetyCheckIn(null)).toBeNull();
    expect(parseSafetyCheckIn("not json")).toBeNull();
    expect(
      parseSafetyCheckIn(JSON.stringify({ ...createDefaultSafetyCheckIn(0), windowHours: 0 })),
    ).toBeNull();
  });
});

describe("parseSosIncidents", () => {
  function validIncident(id: string) {
    return {
      id,
      createdAt: "2026-06-01T00:00:00.000Z",
      mode: "offline",
      status: "queued-offline",
      contactId: "police",
      contactLabel: "Police",
      contactNumber: "100",
      locationLabel: "Pokhara",
      message: "help",
    };
  }

  test("drops malformed entries and caps the list at 10", () => {
    const stored = JSON.stringify([
      { bogus: true },
      ...Array.from({ length: 12 }, (_, i) => validIncident(`sos-${i}`)),
    ]);
    const parsed = parseSosIncidents(stored);
    expect(parsed).toHaveLength(10);
    expect(parsed[0].id).toBe("sos-0");
  });

  test("returns [] for null or non-array payloads", () => {
    expect(parseSosIncidents(null)).toEqual([]);
    expect(parseSosIncidents("{}")).toEqual([]);
  });
});
