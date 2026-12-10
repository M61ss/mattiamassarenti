import { expect, test, type Page } from "@playwright/test";

// Skip the once-per-session boot overlay so tests start on the page itself.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("booted", "1"));
});

const pages = ["/", "/about", "/projects", "/projects/gpu-correlation", "/resume"];

for (const [locale, prefix] of [
  ["en", ""],
  ["it", "/it"],
] as const) {
  for (const path of pages) {
    const url = prefix ? (path === "/" ? `${prefix}/` : `${prefix}${path}`) : path;
    test(`${url} loads in ${locale}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        new RegExp(`${url.replace(/\/$/, "")}/?$`),
      );
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      expect(errors).toEqual([]);
    });
  }
}

const win = (page: Page, id: string) => page.locator(`section[data-window="${id}"]`);
const terminalInput = (page: Page) => page.getByRole("textbox", { name: "Type a command or a question" });
/**
 * Open an app from the first launcher a visitor can see: a desktop icon, or on
 * phones the home screen or the favourites row, going back home first.
 */
async function launch(page: Page, id: string) {
  const home = page.getByRole("button", { name: "Home" });
  if (await home.isVisible()) await home.click();
  await page.locator(`.desk-icons [data-open="${id}"]:visible, .dock [data-open="${id}"]:visible`).first().click();
}
/** Settle open and close animations before measuring. */
const settled = (page: Page, id: string) =>
  expect.poll(() => win(page, id).evaluate((el) => el.getAnimations().length)).toBe(0);

test("the language switch keeps the open window and remembers the choice", async ({ page }) => {
  await page.goto("/projects/eye-tracking");
  await page.locator(".topbar").getByRole("link", { name: /^IT/ }).click();
  await expect(page).toHaveURL(/\/it\/projects\/eye-tracking\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  await expect(win(page, "project:eye-tracking")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("preferred-locale"))).toBe("it");
  await page.locator(".topbar").getByRole("link", { name: /^EN/ }).click();
  await expect(page).toHaveURL(/\/projects\/eye-tracking\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("desktop icons open windows, the address follows, and back closes them", async ({ page }) => {
  await page.goto("/");
  await launch(page, "about");
  await expect(win(page, "about")).toBeVisible();
  await expect(page).toHaveURL(/\/about\/?$/);
  await expect(page).toHaveTitle(/^About me ·/);

  await launch(page, "projects");
  await win(page, "projects").getByRole("link", { name: /eye/i }).first().click();
  await expect(win(page, "project:eye-tracking")).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/eye-tracking\/?$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/projects\/?$/);
  await expect(win(page, "project:eye-tracking")).toHaveCount(0);
  await expect(win(page, "projects")).toBeVisible();
});

test("windows close, and the address goes back to the desktop", async ({ page }) => {
  await page.goto("/about");
  await win(page, "about").getByRole("button", { name: "Close" }).click();
  await expect(win(page, "about")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("J.A.R.V.I.S. opens on the first visit and answers commands", async ({ page, isMobile }) => {
  test.skip(isMobile, "on phones he waits to be called");
  await page.goto("/");
  const input = terminalInput(page);
  await expect(input).toBeVisible();
  await input.fill("help");
  await input.press("Enter");
  const log = page.locator("[data-log]");
  await expect(log).toContainText("At your disposal");
  await expect(log).toContainText("project <id>");
});

test("goto from the terminal opens the window and keeps the terminal", async ({ page }) => {
  await page.goto("/");
  await launch(page, "jarvis");
  const input = terminalInput(page);
  await input.fill("goto projects");
  await input.press("Enter");
  await expect(win(page, "projects")).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/?$/);
  await expect(win(page, "jarvis")).toBeVisible();
});

test("the assistant falls back in character when the model is unreachable", async ({ page }) => {
  await page.route("**/api/assistant", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto("/");
  await launch(page, "jarvis");
  const input = terminalInput(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("The neural link appears to be offline, sir.");
});

test("the assistant streams an answer", async ({ page }) => {
  await page.route("**/api/assistant", (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "Artificial Intelligence, in Modena." }),
  );
  await page.goto("/projects");
  await launch(page, "jarvis");
  const input = terminalInput(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("Artificial Intelligence, in Modena.");
});

test("windows can be dragged, maximized, minimized to the dock and restored", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones show apps full screen");
  await page.goto("/about");
  const about = win(page, "about");
  await settled(page, "about");
  const before = (await about.boundingBox())!;
  const bar = about.locator("[data-win-bar]");
  await bar.hover({ position: { x: 200, y: 15 } });
  await page.mouse.down();
  await page.mouse.move(before.x + 260, before.y + 75, { steps: 6 });
  await page.mouse.up();
  const after = (await about.boundingBox())!;
  expect(Math.round(after.x - before.x)).toBe(60);
  expect(Math.round(after.y - before.y)).toBe(60);

  await about.getByRole("button", { name: "Maximize" }).click();
  await expect(about).toHaveClass(/is-maximized/);
  await about.getByRole("button", { name: "Restore" }).click();
  await expect(about).not.toHaveClass(/is-maximized/);

  await about.getByRole("button", { name: "Minimize" }).click();
  await expect(about).toBeHidden();
  const dockItem = page.locator('.dock [data-open="about"]');
  await expect(dockItem).toHaveAttribute("data-state", "minimized");
  await dockItem.click();
  await expect(about).toBeVisible();
  await expect(dockItem).toHaveAttribute("data-state", "active");
});

test("the layout survives a reload", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones show apps full screen");
  await page.goto("/");
  await launch(page, "settings");
  await settled(page, "settings");
  await page.reload();
  await expect(win(page, "settings")).toBeVisible();
});

test("settings apply at once and are remembered", async ({ page }) => {
  await page.goto("/");
  await launch(page, "settings");
  await win(page, "settings").getByText("Low", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-glow", "low");
  await page.goto("/about");
  await expect(page.locator("html")).toHaveAttribute("data-glow", "low");
});

test("the recycle bin has notes and refuses to be emptied", async ({ page }) => {
  await page.goto("/");
  await launch(page, "trash");
  const trash = win(page, "trash");
  await trash.getByRole("button", { name: "Empty" }).click();
  await expect(trash.locator("[data-trash-text]")).toContainText("irreversible");
});

test("on phones apps fill the screen and the home bar goes back", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  await page.locator('.desk-icons [data-open="about"]').click();
  const about = win(page, "about");
  await settled(page, "about");
  const box = (await about.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(Math.round(box.width)).toBe(viewport.width);
  await page.getByRole("button", { name: "Home" }).click();
  await expect(about).toBeHidden();
  await expect(page.getByRole("button", { name: "Home" })).toBeHidden();
});

test("on phones the five apps form a pyramid, each with its name", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  const icons = page.locator(".desk-icons");
  const centre = async (id: string) => {
    const box = (await icons.locator(`[data-open="${id}"] .app-icon`).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y };
  };
  const [about, projects] = [await centre("about"), await centre("projects")];
  const [resume, settings, trash] = [await centre("resume"), await centre("settings"), await centre("trash")];
  // About and Projects above, in that order; Résumé, Settings and the bin below.
  expect(about.y).toBe(projects.y);
  expect(resume.y).toBe(settings.y);
  expect(settings.y).toBe(trash.y);
  expect(resume.y).toBeGreaterThan(about.y);
  // The two above sit halfway between the three below.
  expect(Math.abs(about.x - (resume.x + settings.x) / 2)).toBeLessThan(2);
  expect(Math.abs(projects.x - (settings.x + trash.x) / 2)).toBeLessThan(2);
  for (const name of ["About me", "Projects", "Résumé", "Settings", "Recycle bin"]) {
    await expect(icons.getByText(name, { exact: true })).toBeVisible();
  }
});

test("on phones the home screen comes first, whatever was open before", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  // A session that had J.A.R.V.I.S. open, for example on a wider screen.
  await page.addInitScript(() =>
    sessionStorage.setItem(
      "desktop:v1",
      JSON.stringify({
        windows: [
          { id: "jarvis", rect: { x: 80, y: 80, width: 560, height: 460 }, maximized: false, minimized: false, z: 11 },
        ],
      }),
    ),
  );
  await page.goto("/");
  await expect(page.locator(".dock-search")).toBeVisible();
  await expect(win(page, "jarvis")).toBeHidden();
  await page.locator(".dock-search").click();
  await expect(terminalInput(page)).toBeVisible();
});

test("J.A.R.V.I.S. waits to be called on touch screens", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: "should you need me" })).toBeVisible();
  await expect(win(page, "jarvis")).toBeHidden();
});

test("on phones J.A.R.V.I.S. is a dialog, and a button in the corner over apps", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  const ask = page.locator(".dock-search");
  // No app icon for him: the "Ask J.A.R.V.I.S." bar is the way in.
  await expect(page.locator('.desk-icons [data-open="jarvis"]')).toBeHidden();
  const bar = (await ask.boundingBox())!;
  expect(bar.width).toBeGreaterThan(200);

  await ask.click();
  const jarvis = win(page, "jarvis");
  await expect(jarvis).toHaveAttribute("aria-modal", "true");
  await expect(page.locator(".topbar")).toHaveJSProperty("inert", true);
  await settled(page, "jarvis");
  // Tapping the blurred page closes him and gives the page back.
  await page.mouse.click(bar.x + bar.width / 2, bar.y - 80);
  await expect(jarvis).toBeHidden();
  await expect(page.locator(".topbar")).toHaveJSProperty("inert", false);

  // Over an app the bar shrinks into a round button, and he says he is still there.
  await page.locator('.desk-icons [data-open="about"]').click();
  await expect(page.locator("[data-nudge]")).toContainText("should you need me");
  await expect(page.locator("[data-nudge]")).toHaveClass(/is-visible/);
  // Never twice at once: the welcome message makes way for the bubble.
  await expect(page.locator("[data-toast]")).not.toHaveClass(/is-visible/);
  await expect.poll(async () => Math.round((await ask.boundingBox())!.width)).toBeLessThan(60);
  await ask.click();
  await expect(terminalInput(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(jarvis).toBeHidden();
  await expect(win(page, "about")).toBeVisible();
});

test("on phones the terminal stays above the keyboard", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  await launch(page, "jarvis");
  const input = terminalInput(page);
  await expect(input).toBeVisible();
  await settled(page, "jarvis");
  const layoutHeight = await page.evaluate(() => window.innerHeight);
  const keyboard = Math.round(layoutHeight * 0.5);
  // Fake an on-screen keyboard: browsers report it by shrinking the visual viewport.
  await page.evaluate((visibleHeight) => {
    const visual = window.visualViewport!;
    Object.defineProperty(visual, "height", { configurable: true, get: () => visibleHeight });
    Object.defineProperty(visual, "offsetTop", { configurable: true, get: () => 0 });
    visual.dispatchEvent(new Event("resize"));
  }, layoutHeight - keyboard);
  await expect(page.locator("html")).toHaveClass(/has-keyboard/);
  const field = (await input.boundingBox())!;
  expect(field.y).toBeGreaterThanOrEqual(0);
  expect(field.y + field.height).toBeLessThanOrEqual(layoutHeight - keyboard);
});

test("content is readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close" })).toBeHidden();
  await expect(page.locator(".desk-icons").getByRole("link", { name: "Projects" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Mattia");
  await context.close();
});
