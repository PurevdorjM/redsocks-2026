import { expect, test } from "@playwright/test";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Mock the RSVP API so e2e never touches the real spreadsheet.
async function mockRsvp(page, { availability = "open", post } = {}) {
  const posted = [];
  await page.route("**/api/rsvp", async route => {
    const request = route.request();
    if (request.method() === "GET") return route.fulfill({ json: { ready: availability === "open", availability } });
    const body = request.postDataJSON();
    posted.push(body);
    const reply = post ? post(body, posted.length) : { status: 200, json: { ok: true, code: "saved", submissionId: body.submissionId } };
    return route.fulfill(reply);
  });
  return posted;
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
});

async function fill(page) {
  await page.getByLabel("Өдөр, байршил").selectOption("ukhaa-khudag-24");
  await page.getByLabel("Эхний 2 кирилл үсэг").fill("аб");
  await page.getByLabel("Дараагийн 8 цифр").fill("12345678");
  await page.getByLabel("Ажилтны ID (6 цифр)").fill("000123");
}

test("loads without console errors or hydration mismatches", async ({ page }) => {
  const problems = [];
  page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", e => problems.push(e.message));
  await mockRsvp(page);
  await page.goto("/");
  await expect(page.locator("#rsvp-session")).toBeVisible();
  await expect(page.locator(".rsvp-deadline")).toHaveText("Бүртгэл хаах: 2026 оны 12-р сарын 24 16:00");
  expect(problems).toEqual([]);
});

test("page has no horizontal overflow", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("'Урилга үзэх' skips the opening and focuses the invitation", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Урилга үзэх" }).click();
  await expect(page.locator("#invitation")).toBeFocused();
});

test("reduced motion opens the gift straight to the invitation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await expect(page.locator("#invitation")).toBeFocused();
});

test("three events show date, time, map and calendar links", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const cards = page.locator(".detail-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.locator("time")).toHaveCount(3);
  for (const href of ["ukhaa-khudag-24", "ukhaa-khudag-25", "tsagaan-khad-24"]) {
    await expect(page.locator(`a[href="/api/calendar/${href}"]`)).toHaveCount(1);
  }
  await expect(cards.locator('a[href^="https://www.google.com/maps/"]')).toHaveCount(3);
});

test("music is not requested until the guest acts", async ({ page }) => {
  const audio = [];
  page.on("request", r => { if (r.url().endsWith(".mp3")) audio.push(r.url()); });
  await mockRsvp(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(audio).toEqual([]);
  await expect(page.getByRole("button", { name: "Дуу асаах" })).toBeVisible();
});

test("invalid form shows field errors and sends nothing", async ({ page }) => {
  const posted = await mockRsvp(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Бүртгүүлэх" })).toBeEnabled();
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".field-error").first()).toBeVisible();
  expect(posted).toEqual([]);
});

test("successful registration sends a UUID, shows the receipt and clears sensitive fields", async ({ page }) => {
  const posted = await mockRsvp(page);
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Таны бүртгэлийг хүлээн авлаа.");
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({ employeeId: "000123", registerNumber: "АБ12345678", sessionId: "ukhaa-khudag-24" });
  expect(posted[0].submissionId).toMatch(UUID);
  await expect(page.getByLabel("Ажилтны ID (6 цифр)")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Бүртгэгдсэн" })).toBeDisabled();
});

test("uncertain result keeps the values and retries with the same UUID", async ({ page }) => {
  const posted = await mockRsvp(page, { post: (body, n) => n === 1 ? { status: 503, json: { ok: false, code: "uncertain" } } : { status: 200, json: { ok: true, code: "saved", submissionId: body.submissionId } } });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.getByRole("button", { name: "Бүртгэлийг дахин шалгах" })).toBeEnabled();
  await expect(page.getByLabel("Ажилтны ID (6 цифр)")).toHaveValue("000123");
  await page.getByRole("button", { name: "Бүртгэлийг дахин шалгах" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Таны бүртгэлийг хүлээн авлаа.");
  expect(posted).toHaveLength(2);
  expect(posted[1].submissionId).toBe(posted[0].submissionId);
});

test("already registered and closed states are explained", async ({ page }) => {
  await mockRsvp(page, { post: () => ({ status: 409, json: { ok: false, code: "already_registered" } }) });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Та аль хэдийн бүртгүүлсэн байна.");
});

test("closed registration disables the form without an error tone", async ({ page }) => {
  await mockRsvp(page, { availability: "closed" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Бүртгэл хаалттай" })).toBeDisabled();
  await expect(page.locator(".form-feedback")).toContainText("хаалттай");
});

test("service outage offers a status re-check", async ({ page }) => {
  await mockRsvp(page, { availability: "unavailable" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Төлөв дахин шалгах" })).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("event details and links remain visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".detail-card")).toHaveCount(3);
    await expect(page.locator(".detail-card").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Урилга үзэх" })).toBeVisible();
  });
});

// Runs against the default (preview) build. For a SITE_MODE=public build, set E2E_SITE_MODE=public.
test("site mode: robots meta, robots.txt and footer label agree", async ({ page, request }) => {
  const isPublic = process.env.E2E_SITE_MODE === "public";
  await mockRsvp(page);
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", isPublic ? "index, follow" : "noindex, nofollow");
  await expect(page.locator(".preview-note")).toHaveCount(isPublic ? 0 : 1);
  const txt = await (await request.get("/robots.txt")).text();
  expect(txt.includes("Disallow: /\n") || txt.trimEnd().endsWith("Disallow: /")).toBe(!isPublic);
});
