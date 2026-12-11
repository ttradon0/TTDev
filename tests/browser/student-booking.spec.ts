import { test, expect, type Route } from "@playwright/test";
import { fromZonedTime } from "date-fns-tz";

const supabaseReady = process.env.NEXT_PUBLIC_SUPABASE_URL &&
  (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

test("A guest books and cancels a room without signing in", async ({ page }) => {
  test.skip(!supabaseReady, "Set the Supabase URL and publishable key in .env.local.");
  await page.goto("/rooms");
  await expect(page).toHaveURL(/\/rooms$/);
  if (await page.getByRole("heading", { name: "Your current booking" }).count()) {
    test.skip(true, "Cancel or finish the browser’s existing guest booking before running the browser flow.");
  }

  await page.getByRole("link", { name: "View room schedule" }).first().click();
  await expect(page.getByRole("heading", { name: "Booking details" })).toBeVisible();

  const dateField = page.locator('input[name="date"]');
  let selectedDate = await dateField.inputValue();
  let available = page.locator('button[aria-label$=", available"]:not(:disabled)');
  const pickSafeStart = async () => {
    const buttons = await available.all();
    const now = Date.now();
    for (const button of buttons) {
      const label = await button.getAttribute("aria-label");
      const time = label?.split(",")[0];
      if (!time) continue;
      const start = fromZonedTime(selectedDate + "T" + time + ":00", "Asia/Bangkok").getTime();
      if (start - now >= 60 * 60_000 && start <= now + 24 * 60 * 60_000) return button;
    }
    return null;
  };
  let slot = await pickSafeStart();
  if (!slot) {
    const base = new Date(selectedDate + "T12:00:00.000Z");
    base.setUTCDate(base.getUTCDate() + 1);
    selectedDate = base.toISOString().slice(0, 10);
    await dateField.fill(selectedDate);
    await page.getByRole("button", { name: "Go" }).click();
    available = page.locator('button[aria-label$=", available"]:not(:disabled)');
    slot = await pickSafeStart();
  }
  expect(slot, "there should be a future slot at least an hour away").not.toBeNull();
  await slot!.click();
  await page.getByLabel("Your name").fill("Guest Browser Test");
  await page.getByLabel("Meeting name").fill("Student browser verification");
  await page.getByLabel("Number of people").fill("2");
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByRole("heading", { name: "Confirm your booking" })).toBeVisible();

  const failServerAction = async (route: Route) => {
    const request = route.request();
    if (request.method() === "POST" && request.headers()["next-action"]) {
      await route.abort("failed");
      return;
    }
    await route.continue();
  };
  await page.route("**/*", failServerAction);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  const confirmation = page.getByRole("dialog");
  await expect(confirmation.getByRole("alert")).toContainText(/connection/i);
  await expect(confirmation.getByRole("button", { name: "Confirm booking" })).toBeEnabled();
  await page.unroute("**/*", failServerAction);
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("heading", { name: "You’re all set." })).toBeVisible();

  await page.getByRole("link", { name: "View your booking" }).click();
  await expect(page.getByRole("heading", { name: "Your current booking" })).toBeVisible();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Cancel booking" }).click();
  const cancelDialog = page.getByRole("dialog");
  const dialogBox = await cancelDialog.boundingBox();
  const footerBox = await cancelDialog.locator('[data-slot="dialog-footer"]').boundingBox();
  if (!dialogBox || !footerBox) throw new Error("The cancellation dialog and footer should be visible.");
  expect(footerBox.x).toBeGreaterThanOrEqual(dialogBox.x);
  expect(footerBox.x + footerBox.width).toBeLessThanOrEqual(dialogBox.x + dialogBox.width);
  await page.getByRole("button", { name: "Yes, cancel booking" }).click();
  await expect(page.getByRole("heading", { name: "Your current booking" })).toHaveCount(0);
});
