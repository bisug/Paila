import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const routes = [
  "/",
  "/guides",
  "/guides/guide-pokhara-anil",
  "/hotels",
  "/hotels/phewa-shore-retreat",
  "/impact",
  "/login",
  "/map",
  "/notifications",
  "/onboarding/account-type",
  "/onboarding/interests",
  "/preferences",
  "/profile",
  "/profile/account",
  "/profile/bookings",
  "/profile/settings",
  "/scan",
  "/talk",
  "/transport",
  "/guide/verify",
  "/booking/success",
  "/update-password",
  "/admin/guides",
];

async function scrollThrough(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(innerHeight * 0.8));
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 110));
    }
    scrollTo(0, 0);
  });
}

test.describe("layout guards (mobile)", () => {
  for (const route of routes) {
    test(`${route} has no overflow, one h1, main landmark, loaded images, clean console`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name === "desktop-chrome", "mobile guards only");

      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() !== "error") return;
        const text = msg.text();
        if (text.includes("openfreemap") || text.includes("tiles")) return;
        consoleErrors.push(text.slice(0, 200));
      });
      page.on("pageerror", (err) => consoleErrors.push(String(err).slice(0, 200)));

      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      await scrollThrough(page);
      await page.waitForTimeout(800);
      // Auth-gated pages render a spinner first; wait for real content.
      await page.waitForSelector("h1", { timeout: 10000 }).catch(() => {});

      const state = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        h1: document.querySelectorAll("h1").length,
        mains: document.querySelectorAll("main").length,
        brokenImgs: [...document.querySelectorAll("img")].filter(
          (i) => i.complete && i.naturalWidth === 0,
        ).length,
      }));

      expect(state.overflow, `${route} horizontal overflow`).toBeLessThanOrEqual(1);
      expect(state.h1, `${route} h1 count`).toBe(1);
      expect(state.mains, `${route} main landmark`).toBeGreaterThanOrEqual(1);
      expect(state.brokenImgs, `${route} broken images`).toBe(0);
      expect(consoleErrors, `${route} console errors`).toEqual([]);
    });
  }
});

test.describe("axe WCAG 2.2 AA (mobile)", () => {
  const axeRoutes = ["/", "/login", "/hotels", "/guides", "/talk", "/transport", "/impact"];
  for (const route of axeRoutes) {
    test(`${route} has no serious/critical axe violations`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "desktop-chrome", "mobile axe only");
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        blocking.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s)`),
        `${route} serious/critical violations`,
      ).toEqual([]);
    });
  }
});
