import type { Page } from "@playwright/test";
import { apiGet } from "./api";
import { expect, test } from "./fixtures";

/** Window widths from a wide desktop screen down to a narrow window. */
const WIDTHS = [1920, 1440, 1280, 1024, 768];

interface Fit {
  pageScrollsSideways: boolean;
  window: number;
  topbar: { left: number; right: number };
  content: { left: number; right: number };
  pad: number;
}

/** How the page sits in the window: whether it scrolls sideways, and where the top bar and content end. */
function measure(page: Page): Promise<Fit> {
  return page.evaluate(() => {
    const box = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      return { left: r.left, right: r.right };
    };
    const root = document.documentElement;
    return {
      pageScrollsSideways: root.scrollWidth > root.clientWidth,
      window: root.clientWidth,
      topbar: box(".topbar"),
      content: box("main.content"),
      pad: parseFloat(getComputedStyle(document.querySelector(".app")!).paddingLeft),
    };
  });
}

/** The page fills the window between its side padding, and nothing makes the page scroll sideways. */
async function expectFitsWindow(page: Page, where: string) {
  const fit = await measure(page);
  expect(fit.pageScrollsSideways, `${where}: the page scrolls sideways`).toBe(false);
  for (const [name, b] of [
    ["top bar", fit.topbar],
    ["content", fit.content],
  ] as const) {
    expect(Math.abs(b.left - fit.pad), `${where}: ${name} starts at the padding`).toBeLessThan(1);
    expect(
      Math.abs(fit.window - fit.pad - b.right),
      `${where}: ${name} reaches the padding on the right`,
    ).toBeLessThan(1);
  }
}

async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveCount(0);
}

test.describe("pages fit the window at any width", () => {
  const pages: [string, () => Promise<string>][] = [
    ["dashboard", async () => "/"],
    ["pipeline", async () => "/pipeline"],
    ["deals", async () => "/deals"],
    ["contacts", async () => "/contacts"],
    ["organizations", async () => "/organizations"],
    ["a deal", async () => `/deals/${(await apiGet<{ id: number }[]>("/deals"))[0].id}`],
    ["a contact", async () => `/contacts/${(await apiGet<{ id: number }[]>("/contacts"))[0].id}`],
    [
      "an organization",
      async () => `/organizations/${(await apiGet<{ id: number }[]>("/organizations"))[0].id}`,
    ],
  ];

  for (const [name, path] of pages) {
    test(`${name} fills the window from ${WIDTHS[0]} down to ${WIDTHS.at(-1)} px wide`, async ({
      page,
    }) => {
      const url = await path();
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await open(page, url);
        await expectFitsWindow(page, `${name} at ${width} px`);
      }
    });
  }
});

test.describe("resizing the window", () => {
  test("the dashboard follows the window as it changes size, without reloading", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "/");
    const chart = page.getByRole("img", { name: "Revenue won by month" }).locator("svg").first();
    const chartWidth = async () => (await chart.boundingBox())!.width;
    const narrow = await chartWidth();

    // Wider: the chart grows with the window
    await page.setViewportSize({ width: 1920, height: 1000 });
    await expect.poll(chartWidth).toBeGreaterThan(narrow + 300);
    await expectFitsWindow(page, "dashboard after widening");

    // Narrower: the panels rearrange; follow-ups move below the revenue panel
    await page.setViewportSize({ width: 900, height: 900 });
    const follow = page.getByRole("region", { name: "Follow-ups" });
    const revenue = page.getByRole("region", { name: "Revenue won" });
    await expect
      .poll(
        async () =>
          (await follow.boundingBox())!.y >=
          (await revenue.boundingBox())!.y + (await revenue.boundingBox())!.height,
      )
      .toBe(true);
    await expectFitsWindow(page, "dashboard after narrowing");
  });

  test("the pipeline board scrolls by itself when the window is too narrow for its columns", async ({
    page,
  }) => {
    const board = page.getByTestId("board");
    const scrolls = () => board.evaluate((el) => el.scrollWidth > el.clientWidth);

    await page.setViewportSize({ width: 1920, height: 900 });
    await open(page, "/pipeline");
    expect(await scrolls()).toBe(false);
    const lost = (await page.getByTestId("column-lost").boundingBox())!;
    const boardBox = (await board.boundingBox())!;
    expect(Math.abs(boardBox.x + boardBox.width - (lost.x + lost.width))).toBeLessThan(8);

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect.poll(scrolls).toBe(true);
    await expectFitsWindow(page, "pipeline at 1024 px");
    // The columns keep the widths the design asks for (concern 7)
    expect((await page.getByTestId("column-new").boundingBox())!.width).toBeGreaterThanOrEqual(209);
    expect((await page.getByTestId("column-lost").boundingBox())!.width).toBeGreaterThanOrEqual(
      195,
    );
  });

  test("in a narrow window the top bar shows icons, and each still names its section", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await open(page, "/");
    const nav = page.getByRole("navigation");
    // The name is there for screen readers but takes no room on screen
    expect((await nav.getByText("Organizations").boundingBox())!.width).toBeLessThan(2);
    await nav.getByRole("link", { name: "Organizations" }).click();
    await expect(page).toHaveURL(/\/organizations$/);
    await expect(page.getByRole("button", { name: "New deal" })).toBeVisible();
    await expectFitsWindow(page, "organizations at 800 px");
  });
});

/** Every width where the top bar changes, and either side of each change (D5). */
const TOP_BAR_WIDTHS = [1920, 1440, 1360, 1359, 1280, 1279, 1200, 1024, 1023, 900, 768];

/** Where each part of the top bar sits, and whether the tabs are cut off. */
function measureTopBar(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      return { left: r.left, right: r.right };
    };
    const tabs = document.querySelector<HTMLElement>(".tabs")!;
    return {
      tabs: box(".tabs"),
      tabsCutOff: tabs.scrollWidth > tabs.clientWidth + 1,
      lastTab: box(".tabs .tab:last-child"),
      search: box(".search-box"),
      newDeal: box(".topbar-actions .btn.primary"),
      menu: box(".user-button"),
    };
  });
}

test.describe("the top bar at any width (D5, D15)", () => {
  test("the tabs, search box, New deal and user menu never overlap or get cut off", async ({
    page,
  }) => {
    await open(page, "/");
    for (const width of TOP_BAR_WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const at = `at ${width} px`;
      // The charts follow the window a frame later, so wait for the layout to settle
      await expect(async () => {
        const bar = await measureTopBar(page);
        expect(bar.tabsCutOff, `${at}: the tabs are cut off`).toBe(false);
        expect(
          bar.lastTab.right,
          `${at}: the last tab runs under the search box`,
        ).toBeLessThanOrEqual(bar.search.left);
        expect(bar.search.right, `${at}: the search box runs under New deal`).toBeLessThanOrEqual(
          bar.newDeal.left,
        );
        expect(bar.newDeal.right, `${at}: New deal runs under the menu`).toBeLessThanOrEqual(
          bar.menu.left,
        );
        await expectFitsWindow(page, `the dashboard ${at}`);
      }).toPass({ timeout: 3_000 });
    }
  });

  test("the tabs keep their names from 1280 px up", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, "/");
    const nav = page.getByRole("navigation", { name: "Sections" });
    expect((await nav.getByText("Organizations").boundingBox())!.width).toBeGreaterThan(40);
  });

  test("the search results stay inside the window, however narrow", async ({ page }) => {
    await open(page, "/");
    const box = page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
    const panel = page.getByRole("listbox", { name: "Search results" });
    for (const width of [1920, 1280, 1024, 800, 768]) {
      await page.setViewportSize({ width, height: 900 });
      await box.fill("an");
      await expect(panel.getByRole("option").first()).toBeVisible();
      await expect(async () => {
        const r = (await panel.boundingBox())!;
        expect(r.x, `at ${width} px: the panel starts off the window`).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, `at ${width} px: the panel runs off the window`).toBeLessThanOrEqual(
          width,
        );
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
          ),
          `at ${width} px: the page scrolls sideways`,
        ).toBe(false);
      }).toPass({ timeout: 3_000 });
      await box.fill("");
    }
  });
});
