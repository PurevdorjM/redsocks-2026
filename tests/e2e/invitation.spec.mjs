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
  await expect(page.getByRole("button", { name: "Бүртгүүлэх" })).toBeEnabled();
  await page.getByLabel("Өдөр, байршил").selectOption("ukhaa-khudag-24");
  await page.getByLabel("Эхний 2 кирилл үсэг").fill("аб");
  await page.getByLabel("Дараагийн 8 цифр").fill("12345678");
  await page.getByLabel("Ажилтны ID").fill("000123");
}

test("loads without console errors or hydration mismatches", async ({ page }) => {
  const problems = [];
  page.on("console", m => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", e => problems.push(e.message));
  await mockRsvp(page);
  await page.goto("/");
  await expect(page.locator("#rsvp-session")).toBeVisible();
  await expect(page.locator(".rsvp-deadline")).toHaveText("Бүртгэлийн эцсийн хугацаа: 2026 оны 12 дугаар сарын 24-ний 17:00");
  expect(problems).toEqual([]);
});

test("page has no horizontal overflow", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("'Урилгыг үзэх' skips the opening and focuses the invitation", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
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
    await expect(cards.locator(`a[href="/api/calendar/${href}"]`)).toHaveCount(1); // the footer repeats these links, so scope to the cards
  }
  await expect(cards.locator('a[href^="#location-"]')).toHaveCount(3); // cards open the on-page map, not a new tab
});

test("venue map: tap-to-load, tabs, hash links, copy and fallback", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await mockRsvp(page);
  const googleRequests = [];
  page.on("request", r => { if (r.url().includes("google.com/maps")) googleRequests.push(r.url()); });
  await page.route("https://www.google.com/maps?**", route => route.fulfill({ contentType: "text/html", body: "<title>map</title>" }));
  await page.goto("/#location-tsagaan-khad");
  const tab = name => page.getByRole("tab", { name });
  await expect(tab("Цагаан хад")).toHaveAttribute("aria-selected", "true"); // hash picks the tab
  expect(googleRequests).toEqual([]); // nothing is fetched from Google until the guest asks
  await page.getByRole("button", { name: "Газрын зургийг нээх" }).click();
  await expect(page.locator(".venue-iframe")).toHaveAttribute("src", /q=42\.58748/);
  await page.getByRole("button", { name: "Хиймэл дагуул" }).click();
  await expect(page.locator(".venue-iframe")).toHaveAttribute("src", /t=k/);
  await tab("Ухаа худаг").click();
  await expect(page.locator(".venue-sessions li")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Чиглэл авах" })).toHaveAttribute("href", /dir\/\?api=1&destination=43\.717/);
  await expect(page.getByRole("button", { name: "Газрын зургийг нээх" })).toBeVisible(); // each place loads on its own tap
  await tab("Ухаа худаг").press("ArrowRight");
  await expect(tab("Цагаан хад")).toBeFocused();
  await page.getByRole("button", { name: "Координат хуулах" }).click();
  await expect(page.locator(".venue-status")).toContainText("42.58748");
});

test("music is not requested until the guest acts", async ({ page }) => {
  const audio = [];
  page.on("request", r => { if (r.url().endsWith(".mp3")) audio.push(r.url()); });
  await mockRsvp(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(audio).toEqual([]);
  await expect(page.getByRole("button", { name: "Хөгжим тоглуулах" })).toBeVisible();
});

test("invalid form shows field errors and sends nothing", async ({ page }) => {
  const posted = await mockRsvp(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Бүртгүүлэх" })).toBeEnabled();
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".field-error").first()).toBeVisible();
  expect(posted).toEqual([]);
});

test("errors are specific, appear after blur and clear live", async ({ page }) => {
  const posted = await mockRsvp(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Бүртгүүлэх" })).toBeEnabled();
  const id = page.getByLabel("Ажилтны ID");
  await id.fill("12a3");
  await expect(page.locator("#employee-error")).toHaveCount(0);
  await id.blur();
  await expect(id).toHaveValue("123");
  await expect(page.locator("#employee-error")).toContainText("6 цифр оруулаарай. Одоогоор 3 цифр байна. 3 цифр дутуу байна.");
  await id.fill("000123");
  await expect(page.locator("#employee-error")).toHaveCount(0);
  await page.getByLabel("Эхний 2 кирилл үсэг").fill("ab");
  await expect(page.getByLabel("Эхний 2 кирилл үсэг")).toHaveValue("");
  await expect(page.getByText("Кириллээс бусад тэмдэгтийг хаслаа")).toBeVisible();
  await page.getByLabel("Эхний 2 кирилл үсэг").blur();
  await expect(page.locator("#letters-error")).toBeVisible();
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".error-summary li")).toHaveCount(3);
  expect(posted).toEqual([]);
});

test("mismatch marks the register fields and keeps focus on them", async ({ page }) => {
  await mockRsvp(page, { post: () => ({ status: 400, json: { ok: false, code: "mismatch", message: "Регистрийн дугаар эсвэл ажилтны ID тохирохгүй байна. Мэдээллээ шалгана уу." } }) });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator("#register-error")).toContainText("мэдээлэлтэй тохирохгүй байна");
  await expect(page.getByLabel("Ажилтны ID")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Эхний 2 кирилл үсэг")).toBeFocused();
  await page.getByLabel("Ажилтны ID").fill("000124");
  await expect(page.locator("#register-error")).toHaveCount(0);
});

test("rate limit disables the button with a countdown", async ({ page }) => {
  await mockRsvp(page, { post: () => ({ status: 429, json: { ok: false, code: "rate_limited", message: "Олон удаа оролдсон байна. Нэг минутын дараа дахин оролдоно уу." } }) });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.getByRole("button", { name: /Дахин оролдох: \d+ сек/ })).toBeDisabled();
});

test("successful registration sends a UUID, shows the receipt and clears sensitive fields", async ({ page }) => {
  const posted = await mockRsvp(page);
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Бүртгэл амжилттай боллоо. Баярын үдэш уулзацгаая!");
  expect(posted).toHaveLength(1);
  expect(posted[0]).toMatchObject({ employeeId: "000123", registerNumber: "АБ12345678", sessionId: "ukhaa-khudag-24" });
  expect(posted[0].submissionId).toMatch(UUID);
  await expect(page.getByLabel("Ажилтны ID")).toHaveValue("");
  await expect(page.getByRole("button", { name: "Бүртгэл амжилттай" })).toBeDisabled();
});

test("uncertain result keeps the values and retries with the same UUID", async ({ page }) => {
  const posted = await mockRsvp(page, { post: (body, n) => n === 1 ? { status: 503, json: { ok: false, code: "uncertain" } } : { status: 200, json: { ok: true, code: "saved", submissionId: body.submissionId } } });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.getByRole("button", { name: "Бүртгэлийг дахин шалгах" })).toBeEnabled();
  await expect(page.getByLabel("Ажилтны ID")).toHaveValue("000123");
  await page.getByRole("button", { name: "Бүртгэлийг дахин шалгах" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Бүртгэл амжилттай боллоо. Баярын үдэш уулзацгаая!");
  expect(posted).toHaveLength(2);
  expect(posted[1].submissionId).toBe(posted[0].submissionId);
});

test("already registered and closed states are explained", async ({ page }) => {
  await mockRsvp(page, { post: () => ({ status: 409, json: { ok: false, code: "already_registered" } }) });
  await page.goto("/");
  await fill(page);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click();
  await expect(page.locator(".form-feedback")).toHaveText("Та өмнө нь бүртгүүлсэн байна. Баярын үдэш уулзацгаая!");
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
  await expect(page.getByRole("button", { name: "Бүртгэлийн төлөвийг дахин шалгах" })).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("event details and links remain visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".detail-card")).toHaveCount(3);
    await expect(page.locator(".detail-card").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Урилгыг үзэх" })).toBeVisible();
  });
});

// Runs against the default (preview) build. For a SITE_MODE=public build, set E2E_SITE_MODE=public.
test("site mode: robots meta and robots.txt agree", async ({ page, request }) => {
  const isPublic = process.env.E2E_SITE_MODE === "public";
  await mockRsvp(page);
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", isPublic ? "index, follow" : "noindex, nofollow");
  const txt = await (await request.get("/robots.txt")).text();
  expect(txt.includes("Disallow: /\n") || txt.trimEnd().endsWith("Disallow: /")).toBe(!isPublic);
});

test.describe("automatic tour", () => {
  // Automatic reading switched off: the tour is not held back by the voice.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("red-socks:narration", "off"));
  });

  test("starts after the invitation opens, pauses on touch and stops at the RSVP form", async ({ page }) => {
    test.setTimeout(240000);
    await mockRsvp(page);
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Автоматаар үзэх" })).toHaveCount(0);
    await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
    const toggle = page.locator(".journey-toggle");
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "true", { timeout: 5000 });
    const before = await page.evaluate(() => scrollY);
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5000 }).toBeGreaterThan(before + 20);
    await expect(page.locator(".journey-where")).toContainText("/7");
    // The guest takes over: the tour holds still.
    await page.mouse.move(100, 300);
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(400);
    const held = await page.evaluate(() => scrollY);
    await page.waitForTimeout(800);
    expect(Math.abs((await page.evaluate(() => scrollY)) - held)).toBeLessThanOrEqual(3);
    // Reaches the form and stops there.
    await expect(toggle).toHaveAttribute("aria-pressed", "false", { timeout: 180000 });
    const top = await page.locator("#rsvp").evaluate(element => element.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(400);
  });

  test("manual pause button stops the tour", async ({ page }) => {
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
    const toggle = page.locator(".journey-toggle");
    await expect(toggle).toHaveAttribute("aria-pressed", "true", { timeout: 5000 });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    const y = await page.evaluate(() => scrollY);
    await page.waitForTimeout(800);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
  });

  test("reduced motion shows no tour button and no moving sock", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
    await expect(page.locator("#invitation")).toBeFocused();
    await expect(page.locator(".journey-toggle")).toHaveCount(0);
    await expect(page.locator(".sock-companion")).toHaveCount(0);
  });

  test("sock companion appears once the invitation is open", async ({ page }) => {
    await mockRsvp(page);
    await page.goto("/");
    await expect(page.locator(".sock-companion")).toHaveCount(0);
    await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
    await expect(page.locator(".sock-companion")).toBeVisible();
  });

  test("the opening button plays the main theme", async ({ page }) => {
    await mockRsvp(page);
    await page.goto("/");
    await expect(page.locator('audio[src="/media/red-socks-main-theme.mp3"]')).toHaveCount(1);
  });
});

// ── Winter world picture ────────────────────────────────────────────────────
test("the winter world opens full screen, zooms and closes back to where the guest was", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  const trigger = page.getByRole("button", { name: /Томруулж үзэх/ });
  const viewer = page.getByRole("dialog", { name: "Өвлийн ертөнцийн зураг" });
  const width = () => page.locator(".world-picture").evaluate(element => element.offsetWidth);
  await trigger.click();
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Хаах" })).toBeFocused();
  const before = await width();
  const y = await page.evaluate(() => scrollY);
  await viewer.getByRole("button", { name: "Томруулах" }).click();
  expect(await width()).toBeGreaterThan(before);
  await page.waitForTimeout(3000); // longer than the tour's resume delay: the page behind must not move
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await viewer.getByRole("button", { name: "Хаах" }).click();
  await expect(viewer).toBeHidden();
});

// ── Narrated invitation ──────────────────────────────────────────────────────
const voice = page => page.locator(".narration-control audio");
const MUSIC = 'audio[src="/media/red-socks-main-theme.mp3"]';
const wordsSpoken = page => page.locator('.nw[data-state="past"], .nw[data-state="active"]').count();

test("welcome text is plain readable words before anything happens", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  await expect(page.locator(".nw")).toHaveCount(89);
  await expect(page.locator("#welcome h2")).toContainText("Энержи Ресурс компанийн эрхэм хүндэт гишүүн");
  await expect(page.locator("#welcome h2 em")).toHaveText("Таныг урьж байна!");
  await expect(page.locator(".nw[data-state]")).toHaveCount(0);
});

test("opening the gift reads the invitation word by word, then the tour carries on", async ({ page, isMobile }) => {
  test.setTimeout(60000);
  if (!isMobile) await page.setViewportSize({ width: 1440, height: 1100 }); // tall enough that the text fits: the page then stays put
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await expect(page.locator("#welcome .narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
  await expect(page.locator('.nw[data-state="active"]')).toHaveCount(1, { timeout: 10000 });
  // The one background tune keeps playing, only quieter; the page holds still while the voice reads.
  await expect.poll(() => page.evaluate(sel => { const m = document.querySelector(sel); return !m.paused && Number(m.dataset.level) < 0.3; }, MUSIC), { timeout: 5000 }).toBe(true);
  if (!isMobile) {
    await page.waitForTimeout(1500); // the text is first eased into view
    const y = await page.evaluate(() => scrollY);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => scrollY)).toBe(y);
  }
  // Jump near the end: all words end up read, the tour resumes and the music returns.
  await voice(page).evaluate(a => { a.currentTime = a.duration - 1.2; });
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "done", { timeout: 10000 });
  await expect(page.getByRole("button", { name: "Дахин сонсох" })).toBeVisible();
  await expect(page.locator(".nw[data-state]")).toHaveCount(0);
  await expect(page.locator(".journey-toggle")).toHaveAttribute("aria-pressed", "true", { timeout: 10000 });
  await expect.poll(() => page.evaluate(sel => { const m = document.querySelector(sel); return !m.paused && Number(m.dataset.level) === 1; }, MUSIC), { timeout: 5000 }).toBe(true);
});

test("highlight follows the audio clock, can pause, skip and replay", async ({ page }) => {
  test.setTimeout(60000);
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
  await page.getByRole("button", { name: "Түр зогсоох", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Үргэлжлүүлэх" })).toBeVisible();
  await voice(page).evaluate(a => { a.currentTime = 25; });
  await page.waitForTimeout(300);
  const count = await wordsSpoken(page);
  expect(count).toBeGreaterThan(30); expect(count).toBeLessThan(60);
  await page.getByRole("button", { name: "Алгасах" }).click();
  await expect(page.getByRole("button", { name: "Дахин сонсох" })).toBeVisible();
  await page.getByRole("button", { name: "Дахин сонсох" }).click();
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing");
});

test("reduced motion never starts the voice by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockRsvp(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await page.waitForTimeout(2500);
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "idle");
  await expect(page.getByRole("button", { name: "Урилгыг сонсох" })).toBeVisible();
});

test("the dev sync page does not exist in production", async ({ request }) => {
  const response = await request.get("/dev/narration-sync");
  expect(response.status()).toBe(404);
});

test("safety guidelines sit between the programme and the RSVP, and the footer links to them", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const section = page.locator("#safety");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Баяраа аюулгүй");
  await expect(section.getByRole("heading", { level: 3 })).toHaveCount(8);
  const order = await page.evaluate(() => ["programme", "safety", "rsvp"].map(id => document.getElementById(id).getBoundingClientRect().top + scrollY));
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);
  await expect(page.locator('footer a[href="#safety"]')).toHaveCount(1);
});

test("the raffle notice sits between the programme and the safety notes, and the footer links to it", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const section = page.locator("#lottery");
  await expect(section.getByRole("heading", { level: 2 })).toContainText("Сугалаанд");
  await expect(section.locator("time")).toHaveText(["17:30", "20:00"]);
  await expect(section.getByRole("listitem")).toHaveCount(6);
  const order = await page.evaluate(() => ["programme", "lottery", "safety"].map(id => document.getElementById(id).getBoundingClientRect().top + scrollY));
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);
  await expect(page.locator('footer a[href="#lottery"]')).toHaveCount(1);
});

test("phone: sticky bar appears after the cover, jumps to the form, and hides there", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the bar is phone-only");
  await mockRsvp(page);
  await page.goto("/");
  const bar = page.locator(".sticky-rsvp");
  await expect(bar).not.toHaveClass(/is-visible/);
  await page.locator("#event-details").scrollIntoViewIfNeeded();
  await expect(bar).toHaveClass(/is-visible/);
  await bar.click();
  await expect(page.locator("#rsvp")).toBeInViewport();
  await expect(bar).not.toHaveClass(/is-visible/);
});

test("section numbers run 01 to 08 without gaps", async ({ page }) => {
  await mockRsvp(page);
  await page.goto("/");
  const numbers = await page.locator(".eyebrow").evaluateAll(list => list.map(e => (e.textContent.match(/^\s*(\d\d) \//) ?? [])[1]).filter(Boolean));
  expect(numbers).toEqual(["01", "02", "03", "04", "05", "06", "07", "08"]);
});

test("phone: safety notes fold into an accordion, emphasised ones start open; wide screens show all", async ({ page }, testInfo) => {
  await mockRsvp(page);
  await page.goto("/");
  const cards = page.locator("#safety .safety-card");
  await expect(cards).toHaveCount(8);
  if (testInfo.project.name.startsWith("desktop")) {
    await expect(page.locator("#safety .safety-toggle")).toHaveCount(0);
    await expect(page.locator("#safety .safety-card ul:visible")).toHaveCount(8);
    return;
  }
  const toggles = page.locator("#safety .safety-toggle");
  await expect(toggles).toHaveCount(8);
  await expect(page.locator('#safety .safety-card[data-emphasis="true"] .safety-toggle[aria-expanded="true"]')).toHaveCount(2);
  const first = toggles.first();
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await first.scrollIntoViewIfNeeded();
  await first.click();
  await expect(first).toHaveAttribute("aria-expanded", "true");
  await expect(cards.first().locator("ul")).toBeVisible();
  await first.press("Enter");
  await expect(first).toHaveAttribute("aria-expanded", "false");
  await expect(cards.first().locator("ul")).toBeHidden();
});

// ── Automatic gift opening and one continuous soundtrack ─────────────────────
const countOpens = page => page.addInitScript(() => { window.__opens = 0; window.addEventListener("invitation:open", () => { window.__opens++; }); });
const opens = page => page.evaluate(() => window.__opens);

test.describe("automatic opening", () => {
  test("opens by itself after 3 s, exactly once", async ({ page }) => {
    test.setTimeout(60000);
    await countOpens(page);
    await page.addInitScript(() => sessionStorage.setItem("red-socks:narration", "off"));
    await mockRsvp(page);
    await page.goto("/");
    await page.waitForTimeout(2300);
    await expect(page.locator(".cover")).toHaveClass(/cover-closed/);
    await expect(page.locator(".cover")).toHaveClass(/cover-opening|cover-opened/, { timeout: 2500 }); // 3 s mark
    await expect(page.locator("#invitation")).toBeFocused({ timeout: 8000 });
    await page.waitForTimeout(1500);
    expect(await opens(page)).toBe(1);
  });

  test("a tap before 3 s opens at once and the timer never opens a second time", async ({ page }) => {
    test.setTimeout(60000);
    await countOpens(page);
    await page.addInitScript(() => sessionStorage.setItem("red-socks:narration", "off"));
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
    await expect(page.locator(".cover")).toHaveClass(/cover-opening/);
    await expect(page.locator("#invitation")).toBeFocused({ timeout: 6000 });
    await page.waitForTimeout(4000);
    expect(await opens(page)).toBe(1);
  });

  test("a guest already typing in the form is not pulled away by the timer", async ({ page }) => {
    test.setTimeout(30000);
    await countOpens(page);
    await mockRsvp(page);
    await page.goto("/");
    await page.locator("#rsvp form input").first().focus();
    await page.waitForTimeout(4000);
    expect(await opens(page)).toBe(0);
    await expect(page.locator("#rsvp form input").first()).toBeFocused();
  });

  test("the skip link also cancels the timer", async ({ page }) => {
    test.setTimeout(30000);
    await countOpens(page);
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
    await page.waitForTimeout(4000);
    expect(await opens(page)).toBe(1);
  });
});

test.describe("one continuous soundtrack", () => {
  test("music is never paused or restarted by the reading and returns to full level; a stopped music stays stopped", async ({ page }) => {
    test.setTimeout(90000);
    await mockRsvp(page);
    await page.goto("/");
    await page.evaluate(sel => {
      const m = document.querySelector(sel);
      window.__m = { pauses: 0, seeks: 0, last: 0, backwards: 0 };
      m.addEventListener("pause", () => window.__m.pauses++);
      m.addEventListener("seeking", () => window.__m.seeks++);
      m.addEventListener("timeupdate", () => { if (m.currentTime + 0.3 < window.__m.last) window.__m.backwards++; window.__m.last = m.currentTime; });
    }, MUSIC);
    await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
    await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
    const t1 = await page.evaluate(sel => document.querySelector(sel).currentTime, MUSIC);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(sel => document.querySelector(sel).currentTime, MUSIC)).toBeGreaterThan(t1 + 1);
    await voice(page).evaluate(a => { a.currentTime = a.duration - 1.2; });
    await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "done", { timeout: 10000 });
    await expect.poll(() => page.evaluate(sel => Number(document.querySelector(sel).dataset.level), MUSIC), { timeout: 5000 }).toBe(1);
    const m = await page.evaluate(() => window.__m);
    expect(m).toMatchObject({ pauses: 0, seeks: 0, backwards: 0 });
  });

  test("music the guest switched off is not switched on again when the reading ends", async ({ page }) => {
    test.setTimeout(90000);
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
    await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
    await page.getByRole("button", { name: "Хөгжим түр зогсоох" }).click();
    await expect.poll(() => page.evaluate(sel => document.querySelector(sel).paused, MUSIC)).toBe(true);
    await page.getByRole("button", { name: "Алгасах" }).click();
    await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "done");
    await page.waitForTimeout(2200);
    expect(await page.evaluate(sel => document.querySelector(sel).paused, MUSIC)).toBe(true);
  });

  test("skipping eases the music back up from where it is, and a replay ducks it again", async ({ page }) => {
    test.setTimeout(90000);
    await mockRsvp(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
    await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
    await page.getByRole("button", { name: "Алгасах" }).click();
    await expect.poll(() => page.evaluate(sel => Number(document.querySelector(sel).dataset.level), MUSIC), { timeout: 4000 }).toBe(1);
    await page.getByRole("button", { name: "Дахин сонсох" }).click();
    await expect.poll(() => page.evaluate(sel => Number(document.querySelector(sel).dataset.level), MUSIC), { timeout: 4000 }).toBeLessThan(0.3);
    expect(await page.evaluate(sel => document.querySelector(sel).paused, MUSIC)).toBe(false);
  });
});
