import type { Locator, Page } from "@playwright/test";
import { apiGet, money } from "./api";
import { allowConsoleError, expect, test } from "./fixtures";

interface Deal {
  id: number;
  name: string;
  stage: string;
  value: number;
  probability: number;
  close_date: string | null;
  is_late: boolean;
}

const column = (page: Page, stage: string) => page.getByTestId(`column-${stage}`);
const card = (page: Page, name: string) => page.getByTestId("deal-card").filter({ hasText: name });
const namesIn = (page: Page, stage: string) =>
  column(page, stage).locator("[data-testid=deal-card] .card-name").allTextContents();
const MOVE_URL = /\/api\/deals\/\d+\/move$/;
const isMove = (url: string) => MOVE_URL.test(url);

/**
 * The middle of `target` where the page lays it out, leaving out the shift dnd-kit gives cards
 * while sorting: dnd-kit decides where a card lands from these places, not the shifted ones.
 */
const layoutMiddle = (target: Locator) =>
  target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const transform = getComputedStyle(el).transform;
    const shift = transform === "none" ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
    return { x: box.left + box.width / 2 - shift.e, y: box.top + box.height / 2 - shift.f };
  });

const nextFrame = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );

/**
 * Drag with the mouse in small steps, as dnd-kit needs real pointer movement (risk 1).
 * The card is grabbed in its middle and dropped with the pointer on `target`'s middle.
 * Holding a card near an edge of the window makes dnd-kit scroll the page, so the pointer
 * follows the target until it stops moving before the drop.
 */
async function drag(page: Page, source: Locator, target: Locator) {
  const from = (await source.boundingBox())!;
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 8, y + 8, { steps: 4 });
  let to = await layoutMiddle(target);
  await page.mouse.move(to.x, to.y, { steps: 25 });
  for (let tries = 0; tries < 20; tries++) {
    await nextFrame(page);
    const now = await layoutMiddle(target);
    if (Math.abs(now.x - to.x) < 1 && Math.abs(now.y - to.y) < 1) break;
    to = now;
    await page.mouse.move(to.x, to.y, { steps: 2 });
  }
  await page.mouse.move(to.x, to.y + 1, { steps: 2 });
  await page.mouse.up();
}

async function openBoard(page: Page) {
  await page.goto("/pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
}

test.describe("pipeline board (criterion 4, R18)", () => {
  test("drag to Won: totals change before the save finishes, then stage, probability and close date are saved", async ({
    page,
  }) => {
    const meta = await apiGet<{ today: string }>("/meta");
    const deals = await apiGet<Deal[]>("/deals");
    const deal = deals.find((d) => d.name === "Compliance reporting suite")!;
    const openValue = deals
      .filter((d) => !["won", "lost"].includes(d.stage))
      .reduce((t, d) => t + d.value, 0);
    await openBoard(page);
    await expect(page.getByTestId("board-open-value")).toHaveText(money(openValue));
    const negotiationValue = deals
      .filter((d) => d.stage === "negotiation")
      .reduce((t, d) => t + d.value, 0);
    await expect(column(page, "negotiation").getByTestId("column-value")).toHaveText(
      money(negotiationValue),
    );

    // Hold the save until the totals have been checked
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(MOVE_URL, async (route) => {
      await held;
      await route.continue();
    });
    const saved = page.waitForResponse((r) => isMove(r.url()));

    await drag(page, card(page, deal.name), column(page, "won").getByTestId("deal-card").first());
    await expect(page.getByTestId("board-open-value")).toHaveText(money(openValue - deal.value));
    await expect(column(page, "negotiation").getByTestId("column-value")).toHaveText(
      money(negotiationValue - deal.value),
    );
    await expect(column(page, "won").getByTestId("deal-card").first()).toContainText(deal.name);
    const ribbon = page.getByTestId("stage-ribbon").locator("[data-stage=negotiation]");
    await expect(ribbon).toHaveAttribute("data-value", String(negotiationValue - deal.value));

    release();
    expect((await saved).status()).toBe(200);
    await page.unroute(MOVE_URL);

    const after = await apiGet<Deal>(`/deals/${deal.id}`);
    expect(after.stage).toBe("won");
    expect(after.probability).toBe(100);
    expect(after.close_date).toBe(meta.today);

    await page.reload();
    await expect(column(page, "won").getByTestId("deal-card").first()).toContainText(deal.name);

    await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
    const row = page.getByRole("region", { name: "Deals" }).locator("tbody tr").first();
    await expect(row).toContainText("Won");
    await expect(row).toContainText("100%");
  });

  test("drop higher and lower within a column, and the order is kept after a refresh", async ({
    page,
  }) => {
    await openBoard(page);
    const before = await namesIn(page, "new");
    expect(before.length).toBeGreaterThanOrEqual(5);
    const [a, b, c, , e] = before;

    // The last card to the top
    let saved = page.waitForResponse((r) => isMove(r.url()));
    await drag(page, card(page, e), card(page, a));
    await saved;
    await expect.poll(() => namesIn(page, "new")).toEqual([e, ...before.slice(0, 4)]);

    // The card now second, down to just after the fourth (between two cards)
    saved = page.waitForResponse((r) => isMove(r.url()));
    await drag(page, card(page, a), card(page, c));
    await saved;
    const expected = [e, b, c, a, before[3]];
    await expect.poll(() => namesIn(page, "new")).toEqual(expected);

    await page.reload();
    await expect.poll(() => namesIn(page, "new")).toEqual(expected);
  });

  test("a card can be moved with the keyboard", async ({ page }) => {
    const deal = (await apiGet<Deal[]>("/deals")).find((d) => d.name === "Warehouse analytics")!;
    await openBoard(page);
    const saved = page.waitForResponse((r) => isMove(r.url()));
    await card(page, deal.name).focus();
    await page.keyboard.press("Space");
    // Wait for each step to show before the next key (the sensor listens from the next tick)
    await expect(column(page, "qualified").locator(".deal-card.placeholder")).toHaveCount(1);
    await page.keyboard.press("ArrowRight");
    await expect(column(page, "proposal").locator(".deal-card.placeholder")).toHaveCount(1);
    await page.keyboard.press("Space");
    await saved;
    await expect(
      column(page, "proposal").getByTestId("deal-card").filter({ hasText: deal.name }),
    ).toBeVisible();
    const after = await apiGet<Deal>(`/deals/${deal.id}`);
    expect(after.stage).toBe("proposal");
    expect(after.probability).toBe(40);
  });

  test("when the server fails the save, the card goes back and a message says why", async ({
    page,
  }) => {
    allowConsoleError(/status of 500/);
    const deal = (await apiGet<Deal[]>("/deals")).find((d) => d.name === "Menu planning tool")!;
    await openBoard(page);
    const before = await namesIn(page, "proposal");
    await page.route(MOVE_URL, (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: '{"detail":"Server error"}',
      }),
    );
    const failed = page.waitForResponse((r) => isMove(r.url()));
    await drag(
      page,
      card(page, deal.name),
      column(page, "negotiation").getByTestId("deal-card").first(),
    );
    await failed;
    await expect(page.getByText("Couldn't move the deal. Try again.")).toBeVisible();
    await expect.poll(() => namesIn(page, "proposal")).toEqual(before);
    await page.unroute(MOVE_URL);
    expect((await apiGet<Deal>(`/deals/${deal.id}`)).stage).toBe("proposal");
  });

  test("Add deal in a column starts the deal at that stage, at the top", async ({ page }) => {
    await openBoard(page);
    await column(page, "proposal").getByRole("button", { name: "Add deal" }).click();
    const dialog = page.getByRole("dialog", { name: "New deal" });
    await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
    await expect(dialog.getByLabel("Probability of close (%)")).toHaveValue("40");
    await dialog.getByLabel("Name").fill("Board-added proposal");
    await dialog.getByLabel("Value (USD)").fill("12000");
    await dialog.getByRole("button", { name: "Add deal" }).click();
    await expect(dialog).toBeHidden();
    await expect(column(page, "proposal").getByTestId("deal-card").first()).toContainText(
      "Board-added proposal",
    );
    await page.reload();
    await expect(column(page, "proposal").getByTestId("deal-card").first()).toContainText(
      "Board-added proposal",
    );
  });

  test("late cards stand out, and clicking a card opens the deal (R8)", async ({ page }) => {
    const late = (await apiGet<Deal[]>("/deals")).filter((d) => d.is_late);
    await openBoard(page);
    await expect(page.locator("[data-testid=deal-card][data-late]")).toHaveCount(late.length);
    const lateCard = card(page, late[0].name);
    await expect(lateCard.getByText("Late", { exact: true })).toBeVisible();
    await expect(lateCard).toHaveCSS("box-shadow", /rgb\(239, 71, 111\)/);

    await lateCard.locator(".card-foot").click();
    await expect(page).toHaveURL(new RegExp(`/deals/${late[0].id}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(late[0].name);
  });
});
