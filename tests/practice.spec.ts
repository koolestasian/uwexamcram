import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
test("CSE full linked problem, persistence, keyboard and alternate syntax", async ({
  page: p,
}) => {
  await p.goto("/");
  await btn(p, "Start practicing").click();
  const cell = (i: number) =>
    p.getByRole("gridcell", { name: new RegExp("^Byte " + i + ",") });
  await cell(0).focus();
  await p.keyboard.press("Space");
  await p.keyboard.press("ArrowRight");
  await expect(cell(1)).toBeFocused();
  await btn(p, "Undo").click();
  await btn(p, "Range off").click();
  for (const [brush, i, j] of [
    ["p", 0, 7],
    ["c", 8, 8],
    ["internal", 9, 11],
    ["n", 12, 15],
    ["s", 16, 17],
    ["tail", 18, 23],
  ] as const) {
    await btn(p, brush).click();
    await cell(i).click();
    await cell(j).click();
    await expect(cell(j)).toHaveAccessibleName("Byte " + j + ", " + brush);
  }
  await p.getByLabel("Internal bytes").fill("3");
  await p.getByLabel("Tail bytes").fill("6");
  await p.getByLabel("Size in bytes").fill("24");
  await btn(p, "Move c right").click();
  await btn(p, "Move c right").click();
  await p.getByLabel("Minimum bytes").fill("16");
  await p.getByLabel("C assignment").fill("(*items[2]).p = items[1]->p;");
  await p.getByLabel("Hex address").fill("0x51F8");
  await btn(p, "Flag").click();
  await p.reload();
  await expect(p.getByLabel("Hex address")).toHaveValue("0x51F8");
  await expect(btn(p, "Flagged")).toBeVisible();
  await p.keyboard.press("Control+Enter");
  await expect(p.locator(".feedback.correct")).toHaveCount(4);
  await btn(p, "Next problem").click();
  await expect(p.locator(".eyebrow")).toContainText("2 of 4");
  await btn(p, "End session").click();
  await btn(p, "End session").last().click();
  await btn(p, "Study history").click();
  await expect(p.getByRole("dialog")).toContainText("4 of 4 skills");
});
test("mock hides feedback and flags, submits, reviews and restarts", async ({
  page: p,
}) => {
  await p.goto("/phys121/mock");
  await expect(p.locator("figure")).toHaveCount(3);
  await expect(btn(p, "Hint")).toHaveCount(0);
  await p.getByRole("radio").first().check();
  await btn(p, "Flag").click();
  await btn(p, "Next").click();
  await btn(p, "Questions").click();
  await p.getByText(/Question 1 · Flagged/).click();
  await expect(p.getByRole("radio").first()).toBeChecked();
  await expect(p.locator(".feedback")).toHaveCount(0);
  await btn(p, "Study options").click();
  await btn(p, "Submit mock").click();
  await btn(p, "Submit all").click();
  await expect(p.getByText("Session complete")).toBeVisible();
  await p.getByText("Problem 1 · Flagged").click();
  await expect(p.locator(".feedback")).toHaveCount(2);
  await btn(p, "Back to results").click();
  await btn(p, "Practice again").click();
  await expect(p.locator(".feedback")).toHaveCount(0);
});
test("worked example, assisted math and hints", async ({ page: p }) => {
  await p.goto("/math125/practice");
  await btn(p, "Show a worked example").click();
  await btn(p, "Fill the first step").click();
  await expect(p.getByRole("textbox").first()).not.toHaveValue("");
  await btn(p, "Hint").nth(1).click();
  await btn(p, "Check answers").click();
  await expect(p.locator(".feedback.correct")).toHaveCount(1);
  await btn(p, "Next problem").click();
  await expect(p.getByRole("textbox").first()).toHaveValue("");
});
test("self-assessed essay stays ungraded", async ({ page: p }) => {
  await p.goto("/hstaa432/practice");
  await p.getByRole("textbox").fill("A historical argument.");
  await btn(p, "Review rubric").click();
  await expect(p.locator(".ungraded")).toHaveCount(1);
  await expect(p.getByRole("checkbox")).toHaveCount(4);
  await btn(p, "See results").click();
  await expect(p.getByText("Session complete")).toBeVisible();
});
test("offline packs and draft", async ({ page: p, context }) => {
  await p.goto("/");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await p.goto("/math125/practice");
  await p.getByRole("textbox").first().fill("7/3");
  await btn(p, "Flag").click();
  await p.reload();
  await expect(p.getByRole("textbox").first()).toHaveValue("7/3");
});
test("mobile layout and automated WCAG checks", async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 812 });
  for (const path of [
    "/",
    "/cse351/practice",
    "/math125/practice",
    "/phys121/practice",
    "/hstaa432/practice",
  ]) {
    await p.goto(path);
    await expect(p.locator("h1")).toBeVisible();
    await expect
      .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375);
    if (test.info().project.name === "chromium") {
      const results = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect
        .soft(
          results.violations.map((v) => [
            path,
            v.id,
            v.nodes.slice(0, 2).map((n) => n.target),
          ]),
        )
        .toEqual([]);
    }
  }
});
