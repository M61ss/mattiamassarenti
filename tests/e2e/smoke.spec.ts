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

async function openShell(page: Page) {
  await page.getByRole("button", { name: "Open the assistant" }).click();
  const input = page.getByRole("textbox", { name: "Type a command or a question" });
  await expect(input).toBeVisible();
  return input;
}

test("the assistant opens and help lists the commands", async ({ page }) => {
  await page.goto("/");
  const input = await openShell(page);
  await expect(input).toBeFocused();
  await input.fill("help");
  await input.press("Enter");
  const log = page.locator("[data-log]");
  await expect(log).toContainText("Available commands");
  await expect(log).toContainText("project <id>");
  await expect(log).toContainText("lang <en|it>");
  await page.keyboard.press("Escape");
  await expect(input).toBeHidden();
});

test("the assistant falls back in character when the model is unreachable", async ({ page }) => {
  await page.route("**/api/assistant", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto("/");
  const input = await openShell(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("The neural link appears to be offline, sir.");
});

test("the assistant streams an answer", async ({ page }) => {
  await page.route("**/api/assistant", (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "Artificial Intelligence, in Modena." }),
  );
  await page.goto("/");
  const input = await openShell(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("Artificial Intelligence, in Modena.");
});

test("goto navigates and the terminal stays open", async ({ page }) => {
  await page.goto("/");
  const input = await openShell(page);
  await input.fill("goto projects");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/projects\/?$/);
  await expect(page.getByRole("textbox", { name: "Type a command or a question" })).toBeVisible();
});

test("content is readable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/about");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the assistant" })).toBeHidden();
  await context.close();
});
