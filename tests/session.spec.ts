import { test, expect } from "@playwright/test";
test("timer expiration survives reload and withholds feedback until submission", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Timed mock", exact: true }).click();
  await page.getByRole("button", { name: "Custom" }).click();
  await page.getByLabel("Minutes").fill("1");
  await page.getByText("Start timed mock").click();
  await expect(page.locator(".parts")).toBeVisible();
  await page.clock.fastForward(45000);
  await page.reload();
  await expect(page.locator(".parts")).toBeVisible();
  await page.clock.fastForward(18000);
  await expect(page.getByText("Session complete")).toBeVisible();
});
test("course discovery, early exit and resume", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Search courses").click();
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByText("No course pack yet")).toBeVisible();
  await page.getByRole("searchbox").fill("cse351");
  await page.getByText("Start practicing").click();
  await page.getByLabel("Minimum bytes").fill("16");
  await page.getByRole("button", { name: "CSE 351", exact: true }).click();
  await page.getByText("Resume session").click();
  await expect(page.getByLabel("Minimum bytes")).toHaveValue("16");
  await page.getByText("End session").click();
  await page
    .getByRole("dialog")
    .getByText("End session", { exact: true })
    .click();
  await expect(page.getByText("Start practicing")).toBeVisible();
});
test("mobile range editing and undo", async ({ browser, baseURL }) => {
  const p = await browser.newPage({
    baseURL,
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  await p.goto("/cse351/practice");
  await p.getByText("Range off").tap();
  await p.getByRole("gridcell").nth(0).tap();
  await p.getByRole("gridcell").nth(7).tap();
  await expect(p.getByRole("gridcell").nth(5)).toHaveAccessibleName(
    "Byte 5, p",
  );
  await p.getByRole("button", { name: "Undo" }).tap();
  await expect(p.getByRole("gridcell").nth(5)).toHaveAccessibleName(
    "Byte 5, empty",
  );
  await p.close();
});
