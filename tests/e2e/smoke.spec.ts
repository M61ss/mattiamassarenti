import { expect, test, type Page } from "@playwright/test";

// Skip the once-per-session boot overlay so tests start on the page itself.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem("booted", "1"));
});

const pages = ["/", "/about", "/projects", "/projects/gpu-correlation"];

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
      await expect(page.locator("h1")).toBeVisible();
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

test("the language switch keeps the page and remembers the choice", async ({ page }) => {
  await page.goto("/projects/eye-tracking");
  await page
    .getByRole("link", { name: /italiano/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/it\/projects\/eye-tracking\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
  expect(await page.evaluate(() => localStorage.getItem("preferred-locale"))).toBe("it");
  await page
    .getByRole("link", { name: /english/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects\/eye-tracking\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

const terminalInput = (page: Page) => page.getByRole("textbox", { name: "Type a command or a question" });

async function openShell(page: Page) {
  await page.getByRole("button", { name: "Open the assistant" }).click();
  const input = terminalInput(page);
  await expect(input).toBeVisible();
  return input;
}

test("the home page docks the terminal in place of the launcher", async ({ page }) => {
  await page.goto("/");
  const input = terminalInput(page);
  await expect(input).toBeVisible();
  await expect(page.locator("[data-assistant-dock] [data-panel]")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the assistant" })).toBeHidden();
  await input.fill("help");
  await input.press("Enter");
  const log = page.locator("[data-log]");
  await expect(log).toContainText("At your disposal");
  await expect(log).toContainText("project <id>");
  await expect(log).toContainText("lang <en|it>");
});

test("leaving the home page sends the terminal to the corner with a word", async ({ page }) => {
  await page.goto("/");
  await expect(terminalInput(page)).toBeVisible();
  await page.getByRole("navigation", { name: /main/i }).getByRole("link", { name: /about/i }).click();
  await expect(page).toHaveURL(/\/about\/?$/);
  await expect(terminalInput(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Open the assistant" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "should you need me" })).toBeVisible();
});

test("the floating terminal opens and closes on other pages", async ({ page }) => {
  await page.goto("/about");
  const input = await openShell(page);
  await expect(input).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
});

test("the assistant falls back in character when the model is unreachable", async ({ page }) => {
  await page.route("**/api/assistant", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto("/");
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
  const input = await openShell(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("Artificial Intelligence, in Modena.");
});

test("goto from the docked terminal navigates and keeps it open", async ({ page }) => {
  await page.goto("/");
  const input = terminalInput(page);
  await input.fill("goto projects");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/projects\/?$/);
  await expect(terminalInput(page)).toBeVisible();
  await expect(page.locator("[data-assistant-dock]")).toHaveCount(0);
});

test("on phones the terminal is a dialog that stays above the keyboard", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/about");
  const input = await openShell(page);
  const panel = page.locator("[data-panel]");
  await expect(panel).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("main")).toHaveJSProperty("inert", true);
  const layoutHeight = await page.evaluate(() => window.innerHeight);
  const keyboard = Math.round(layoutHeight * 0.5);
  // Fake an on-screen keyboard: browsers report it by shrinking the visual viewport.
  await page.evaluate((visibleHeight) => {
    const visual = window.visualViewport!;
    Object.defineProperty(visual, "height", { configurable: true, get: () => visibleHeight });
    Object.defineProperty(visual, "offsetTop", { configurable: true, get: () => 0 });
    visual.dispatchEvent(new Event("resize"));
  }, layoutHeight - keyboard);
  await expect(panel).toHaveClass(/has-keyboard/);
  await expect.poll(() => panel.evaluate((el) => el.getAnimations().length)).toBe(0);
  const box = await panel.boundingBox();
  const field = await input.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(field!.y + field!.height).toBeLessThanOrEqual(layoutHeight - keyboard);

  // Tapping the blurred page closes it and gives the page back.
  await page.mouse.click(box!.x + box!.width / 2, layoutHeight - 40);
  await expect(input).toBeHidden();
  await expect(page.locator("main")).toHaveJSProperty("inert", false);
});

test("content is readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the assistant" })).toBeHidden();
  await context.close();
});
