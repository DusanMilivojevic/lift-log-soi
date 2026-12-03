const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test("mobile navigation and wheel tap/keyboard/forward-set behavior work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Workouts" }).click();
  await expect(page.locator("#routine")).toHaveClass(/active/);
  await page.locator("#routineFilters button").filter({ hasText: "Shoulders" }).click();
  await page.locator("#exerciseList .exercise").first().getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#log")).toHaveClass(/active/);

  const rows = page.locator("#sets .set");
  await expect(rows).toHaveCount(3);
  const value = row => row.locator(".wheel-field").first().locator("input").inputValue();
  const firstBefore = await value(rows.nth(0));
  const secondBefore = Number(await value(rows.nth(1)));
  const secondCompact = rows.nth(1).locator(".wheel-field").first().locator(".wheel-compact");

  await secondCompact.press("ArrowUp");
  await expect(rows.nth(1).locator(".wheel-field").first().locator("input")).toHaveValue(String(secondBefore + 5));
  await expect(rows.nth(0).locator(".wheel-field").first().locator("input")).toHaveValue(firstBefore);
  await expect(rows.nth(2).locator(".wheel-field").first().locator("input")).toHaveValue(String(secondBefore + 5));

  await secondCompact.click();
  const field = rows.nth(1).locator(".wheel-field").first();
  const wheel = field.locator(".wheel");
  await expect(field).toHaveClass(/open/);
  await expect(wheel).toBeVisible();

  const dragStart = Number(await value(rows.nth(1)));
  await field.dispatchEvent("pointerdown", { pointerId: 7, pointerType: "touch", button: 0, clientY: 300 });
  await field.dispatchEvent("pointermove", { pointerId: 7, pointerType: "touch", button: 0, clientY: 240 });
  await field.dispatchEvent("pointerup", { pointerId: 7, pointerType: "touch", button: 0, clientY: 240 });
  await expect(rows.nth(1).locator(".wheel-field").first().locator("input")).toHaveValue(String(dragStart + 10));
  await expect(rows.nth(2).locator(".wheel-field").first().locator("input")).toHaveValue(String(dragStart + 10));
  await expect(rows.nth(0).locator(".wheel-field").first().locator("input")).toHaveValue(firstBefore);

  await wheel.locator(".wheel-option.selected").click();
  await expect(field).not.toHaveClass(/open/);
});

test("a completed workout is saved and appears in progress history", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/");
  await page.locator("nav button[data-view='routine']").click();
  await page.locator("#routineFilters button").filter({ hasText: "Shoulders" }).click();
  const start = page.locator("#exerciseList .exercise").first().getByRole("button", { name: "Start" });
  await start.click();
  await page.locator("#log button").filter({ hasText: "Finish workout" }).click();
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("lift-log-soi-v2") || "{}");
    return (data.logs || []).length;
  })).toBe(1);
  await page.locator("nav button[data-view='progress']").click();
  await expect(page.locator("#recentLogs .log-item")).toHaveCount(1);
  await expect(page.locator("#progressDetail")).not.toContainText("undefined");
});

test("malicious backup text is rejected without changing local workout data", async ({ page }) => {
  await page.goto("/");
  const before = await page.evaluate(() => localStorage.getItem("lift-log-soi-v2"));
  const backup = {
    format: "lift-log-soi-backup",
    version: 1,
    data: {
      logs: [],
      custom: [{ name: "<img src=x onerror=alert(1)>", workout: "Chest", sets: 3, reps: 10, weight: 40 }],
      checks: [],
      exerciseOverrides: {}
    },
    theme: "forest",
    timer: null
  };
  await page.locator("#workoutBackupFile").setInputFiles({
    name: "malicious-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator("#backupStatus")).toContainText("unsafe text");
  await expect(page.locator("img[src='x']")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => localStorage.getItem("lift-log-soi-v2"))).toBe(before);
});

test("Coach remembers readiness and shows a usable training plan", async ({ page }) => {
  await page.goto("/");
  const coachTab = page.locator("nav button[data-view='coach']");
  await expect(coachTab).toBeVisible();
  await coachTab.click();
  await expect(page.locator("#coach")).toHaveClass(/active/);
  await expect(page.locator("#coachPlan .coach-ex").first()).toBeVisible();
  await page.locator("#coachSoreness").selectOption("moderate");
  await page.locator("#coachSoreArea").selectOption("chest");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lift-log-soi-readiness-v1") || "{}"));
  expect(saved.soreness).toBe("moderate");
  expect(saved.soreArea).toBe("chest");
});
