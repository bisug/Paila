import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const context = await browser.newContext();
const page = await context.newPage();
for (const [w, h, name] of [
  [1440, 900, "1440"],
  [768, 1024, "768"],
  [375, 812, "375"],
]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `tmp-screens/audit-home-${name}.png`, fullPage: false });
}
await page.setViewportSize({ width: 375, height: 812 });
await page.goto("http://localhost:3000/login", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: "tmp-screens/audit-login-375.png", fullPage: false });
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto("http://localhost:3000/login", { waitUntil: "domcontentloaded", timeout: 45000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: "tmp-screens/audit-login-1440.png", fullPage: false });
await browser.close();
console.log("ok");
