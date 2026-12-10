import { expect, test, type Page } from "@playwright/test";

// Skip the once-per-session start-up so tests start on the page itself.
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
 * Open an app as a visitor would: from the dock while it shows, else from
 * its desktop icon (on phones, the home screen), putting J.A.R.V.I.S.'s
 * drawer away or going back home first.
 */
async function launch(page: Page, id: string) {
  await expect(page.locator("html")).not.toHaveClass(/booting/);
  // J.A.R.V.I.S.'s drawer, if open, lies over the lower icons.
  if (await page.locator(".is-drawer").isVisible()) await page.keyboard.press("Escape");
  const home = page.getByRole("button", { name: "Home" });
  if (await home.isVisible()) await home.click();
  // While the dock shows the icons may be under windows: it has them all.
  const inDock = page.locator(`.dock [data-open="${id}"]`);
  await ((await inDock.isVisible()) ? inDock : page.locator(`.desk-icons [data-open="${id}"]`)).click();
}
/**
 * Ask J.A.R.V.I.S. from the "Ask" bar a visitor can see (the dock's while it
 * shows, else the one under the core, or on phones the search bar), unless he
 * is already there.
 */
async function askJarvis(page: Page) {
  await expect(page.locator("html")).not.toHaveClass(/booting/);
  if (await terminalInput(page).isVisible()) return;
  const inDock = page.locator(".dock-ask");
  await ((await inDock.isVisible()) ? inDock : page.locator("[data-ask]:visible").first()).click();
  await expect(terminalInput(page)).toBeVisible();
}
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
type Box = { x: number; y: number; width: number; height: number };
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

test("J.A.R.V.I.S. waits to be called, then answers commands", async ({ page }) => {
  await page.goto("/");
  // He never opens by himself: he says he is there.
  await expect(page.getByRole("status").filter({ hasText: "should you need me" })).toBeVisible();
  await expect(win(page, "jarvis")).toBeHidden();
  await askJarvis(page);
  const input = terminalInput(page);
  await input.fill("help");
  await input.press("Enter");
  const log = page.locator("[data-log]");
  await expect(log).toContainText("At your disposal");
  await expect(log).toContainText("project <id>");
});

test("his greeting lasts three seconds, under the Ask bar on a desktop", async ({ page, isMobile }) => {
  await page.goto("/");
  const greeting = page.locator("[data-toast]");
  await expect(greeting).toHaveClass(/is-visible/);
  if (!isMobile) {
    const [bar, box] = [(await page.locator(".desk-ask").boundingBox())!, (await greeting.boundingBox())!];
    expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    expect(Math.abs(box.x + box.width / 2 - (bar.x + bar.width / 2))).toBeLessThan(2);
  }
  await expect(greeting).not.toHaveClass(/is-visible/, { timeout: 3600 });
});

test("on phones the back button goes back: from an app home, past J.A.R.V.I.S.", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phones only");
  await page.goto("/");
  const html = page.locator("html");
  // Home from an app returns to the entry it was opened from, not a copy of it.
  await launch(page, "about");
  await expect(html).toHaveClass(/has-app/);
  await page.getByRole("button", { name: "Home" }).click();
  await expect(html).not.toHaveClass(/has-app/);
  await expect.poll(() => page.evaluate(() => (history.state as { depth?: number }).depth)).toBe(0);
  // Back from an app goes home.
  await launch(page, "projects");
  await expect(page).toHaveURL(/\/projects\/?$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(html).not.toHaveClass(/has-app/);
  // Back closes J.A.R.V.I.S.'s dialog and stays on the site...
  await askJarvis(page);
  await expect(html).toHaveClass(/jarvis-dialog/);
  await page.goBack();
  await expect(html).not.toHaveClass(/jarvis-dialog/);
  await expect(page).toHaveURL(/\/$/);
  // ...and closing it leaves no entry behind.
  await askJarvis(page);
  await page.keyboard.press("Escape");
  await expect(html).not.toHaveClass(/jarvis-dialog/);
  await expect.poll(() => page.evaluate(() => (history.state as { depth?: number }).depth)).toBe(0);
});

test("goto from the terminal opens the window and keeps the terminal", async ({ page }) => {
  await page.goto("/");
  await askJarvis(page);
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
  await askJarvis(page);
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
  await askJarvis(page);
  const input = terminalInput(page);
  await input.fill("What is Mattia studying?");
  await input.press("Enter");
  await expect(page.locator("[data-log]")).toContainText("Artificial Intelligence, in Modena.");
});

test("windows can be dragged, maximized, minimized to their icon and restored", async ({ page, isMobile }) => {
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
  // With nothing on screen the dock goes away: the desktop icon brings it back.
  await expect(page.locator(".dock")).toBeHidden();
  const icon = page.locator('.desk-icons [data-open="about"]');
  await expect(icon).toHaveAttribute("data-state", "minimized");
  await icon.click();
  await expect(about).toBeVisible();
  await expect(icon).toHaveAttribute("data-state", "active");
});

test("the dock comes up only when the windows need it", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no dock");
  await page.goto("/");
  const dock = page.locator(".dock");
  await expect(dock).toBeHidden();
  await launch(page, "settings");
  const settings = win(page, "settings");
  await settled(page, "settings");
  await expect(dock).toBeHidden();
  const icon = page.locator('.desk-icons [data-app="trash"]');
  await expect(icon).toBeVisible();
  await settings.getByRole("button", { name: "Maximize" }).click();
  await expect(dock).toBeVisible();
  // The desktop icons step back while the dock has them all.
  await expect(icon).toBeHidden();
  // J.A.R.V.I.S. is a small "Ask" bar beside the dock, to its left, not in it.
  const ask = dock.locator(".dock-ask");
  await expect(ask).toBeVisible();
  await expect(dock.locator(".dock-list .dock-ask")).toHaveCount(0);
  const [askBox, listBox] = [(await ask.boundingBox())!, (await dock.locator(".dock-list").boundingBox())!];
  expect(askBox.x + askBox.width).toBeLessThanOrEqual(listBox.x);
  await settings.getByRole("button", { name: "Restore" }).click();
  await expect(dock).toBeHidden();
  await expect(icon).toBeVisible();
  // Half the screen under windows brings it up too.
  await page.locator('.desk-icons [data-open="about"]').click();
  await expect(win(page, "about")).toBeVisible();
  await expect(dock).toBeVisible();
});

test("the icons make way for a window and come back after it", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones show apps full screen");
  await page.goto("/");
  const icon = page.locator('.desk-icons [data-app="about"]');
  const home = (await icon.boundingBox())!;
  await launch(page, "settings");
  const settings = win(page, "settings");
  await settled(page, "settings");
  // Drag the window's middle onto the icon.
  const start = (await settings.boundingBox())!;
  await settings.locator("[data-win-bar]").hover({ position: { x: 150, y: 15 } });
  await page.mouse.down();
  const [toX, toY] = [home.x + home.width / 2 - start.width / 2, home.y + home.height / 2 - start.height / 2];
  await page.mouse.move(toX + 150, toY + 15, { steps: 8 });
  await page.mouse.up();
  const box = (await settings.boundingBox())!;
  expect(overlap(box, home)).toBe(true);
  await expect.poll(async () => overlap((await icon.boundingBox())!, box)).toBe(false);
  await settings.getByRole("button", { name: "Close" }).click();
  await expect.poll(async () => (await icon.boundingBox())!.x).toBeCloseTo(home.x, 0);
});

test("J.A.R.V.I.S. slides up from the bar, comes off as a window, and stays one terminal", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "on phones he is a dialog");
  await page.goto("/");
  const jarvis = win(page, "jarvis");
  const ask = page.locator(".desk-ask");
  await expect(jarvis).toBeHidden();
  await expect(ask).not.toHaveClass(/is-away/);

  await ask.click();
  await expect(jarvis).toHaveClass(/is-drawer/);
  await expect(ask).toHaveAttribute("aria-expanded", "true");
  // The bar grows into the terminal: while the drawer is open it is the terminal.
  await expect(ask).toHaveClass(/is-away/);
  await settled(page, "jarvis");
  const drawer = (await jarvis.boundingBox())!;
  const bar = (await ask.boundingBox())!;
  // It covers the bar it grew from: the two share their bottom edge, and the drawer is wider.
  expect(Math.abs(drawer.y + drawer.height - (bar.y + bar.height))).toBeLessThanOrEqual(2);
  expect(drawer.x).toBeLessThanOrEqual(bar.x);
  expect(drawer.x + drawer.width).toBeGreaterThanOrEqual(bar.x + bar.width);

  // Pulled by its title bar, it becomes a window that follows the pointer.
  await jarvis.locator("[data-win-bar]").hover({ position: { x: 120, y: 15 } });
  await page.mouse.down();
  await page.mouse.move(drawer.x + 120 - 200, drawer.y + 15 - 60, { steps: 8 });
  await page.mouse.up();
  await expect(jarvis).not.toHaveClass(/is-drawer/);
  // Pulled off, the terminal leaves the bar behind, back as it was.
  await expect(ask).not.toHaveClass(/is-away/);
  const detached = (await jarvis.boundingBox())!;
  expect(Math.round(detached.x)).toBe(Math.round(drawer.x - 200));
  await expect(jarvis.getByRole("button", { name: "Maximize" })).toBeVisible();

  // Asking again brings that window forward: never a second terminal.
  await launch(page, "about");
  await expect(jarvis).not.toHaveClass(/is-active/);
  await page.keyboard.press("Control+k");
  await expect(jarvis).toHaveClass(/is-active/);
  await expect(page.locator('section[data-window="jarvis"]')).toHaveCount(1);
  await expect(jarvis).not.toHaveClass(/is-drawer/);
  expect(Math.round((await jarvis.boundingBox())!.x)).toBe(Math.round(detached.x));

  // Once the window is closed, the drawer is back.
  await jarvis.getByRole("button", { name: "Close" }).click();
  await expect(jarvis).toBeHidden();
  await page.keyboard.press("Control+k");
  await expect(jarvis).toHaveClass(/is-drawer/);
  await expect(terminalInput(page)).toBeFocused();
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

test("the apps stand round J.A.R.V.I.S.'s core, the same distance away, each with its name", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await page.keyboard.press("Escape");
  const core = (await page.locator(".wall-core").boundingBox())!;
  const [cx, cy] = [core.x + core.width / 2, core.y + core.height / 2];
  const icons = page.locator(".desk-icons");
  const ids = ["about", "projects", "resume", "settings", "trash"];
  const spots = [];
  for (const id of ids) {
    const box = (await icons.locator(`[data-open="${id}"] .app-icon`).boundingBox())!;
    spots.push({ x: box.x + box.width / 2 - cx, y: box.y + box.height / 2 - cy });
  }
  const radius = Math.hypot(spots[0]!.x, spots[0]!.y);
  for (const spot of spots) expect(Math.abs(Math.hypot(spot.x, spot.y) - radius)).toBeLessThan(2);
  // Clockwise from the lower left, 60° apart, leaving the gap under the core.
  const angles = spots.map((spot) => Math.round((Math.atan2(spot.x, -spot.y) * 180) / Math.PI));
  expect(angles).toEqual([-120, -60, 0, 60, 120]);
  for (const name of ["About me", "Projects", "Résumé", "Settings", "Recycle bin"]) {
    await expect(icons.getByText(name, { exact: true })).toBeVisible();
  }
  // On phones the ring sits below the name card, not far from it.
  if (isMobile) {
    const card = (await page.locator(".identity").boundingBox())!;
    const top = (await icons.locator('[data-app="resume"]').boundingBox())!;
    expect(top.y).toBeGreaterThan(card.y + card.height);
    expect(top.y - (card.y + card.height)).toBeLessThan(120);
  }
  // The terminal has no icon: the "Ask J.A.R.V.I.S." bar is under the core.
  await expect(page.locator('.desk-icons [data-open="jarvis"]')).toHaveCount(0);
  const ask = (await page.locator("[data-ask]:visible").first().boundingBox())!;
  expect(ask.y).toBeGreaterThan(cy + radius * 0.5);
  expect(Math.abs(ask.x + ask.width / 2 - cx)).toBeLessThan(ask.width / 2);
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
  await askJarvis(page);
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

test("the desktop switches on in pieces once per session, and a key skips it", async ({ page }) => {
  // A first visit: undo the beforeEach that marks the session as started.
  await page.addInitScript(() => sessionStorage.removeItem("booted"));
  await page.goto("/");
  const html = page.locator("html");
  await expect(html).toHaveClass(/booting/);
  await expect(page.locator(".boot-status")).toBeVisible();
  // It ends by itself, with every piece in place.
  await expect(html).not.toHaveClass(/booting/, { timeout: 5000 });
  await expect(page.locator(".boot")).toBeHidden();
  await expect(page.locator('.desk-icons [data-open="about"]')).toBeVisible();
  expect(await page.locator(".hologram").evaluate((el) => el.getAnimations().length)).toBe(0);

  // "Restart" plays it again; a key brings everything up at once.
  await page.evaluate(() => document.dispatchEvent(new CustomEvent("desktop:boot")));
  await expect(html).toHaveClass(/booting/);
  await page.waitForTimeout(100);
  await page.keyboard.press("Space");
  await expect(html).not.toHaveClass(/booting/, { timeout: 1000 });
  await expect(page.locator(".identity-name")).toHaveCSS("opacity", "1");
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
