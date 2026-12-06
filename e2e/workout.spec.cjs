const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test("mobile navigation and wheel tap/keyboard/forward-set behavior work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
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
  await expect(rows.nth(1).locator(".wheel-field").first()).toHaveClass(/open/);
  await expect(rows.nth(1).locator(".wheel-field").first().locator(".wheel")).toBeVisible();
});

test("a completed workout is saved and appears in progress history", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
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
});

test("malicious backup text is rejected without changing local workout data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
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
  await page.getByRole("button", { name: "Current Workouts" }).click();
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

test("offline Ask Coach opens and answers from saved local workout history", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
  await page.evaluate(() => localStorage.setItem("lift-log-soi-v2", JSON.stringify({
    logs: [
      { exercise: "Bench Press", date: "2026-12-02", sets: [
        { weight: 135, reps: 10 }, { weight: 135, reps: 9 }, { weight: 135, reps: 8 }
      ] }
    ],
    custom: [], checks: [], exerciseOverrides: {}
  })));
  const launcher = page.getByRole("button", { name: "Ask Coach" });
  await expect(launcher).toBeVisible();
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "Ask Coach" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".ac-result")).toContainText("Last workout");
  await dialog.getByRole("button", { name: "Which lifts are stalling?" }).click();
  await expect(dialog.locator(".ac-result")).toContainText("No clear plateau found");
  const input = dialog.getByRole("textbox", { name: "Ask Coach a question" });
  await input.fill("How did I do last session?");
  await dialog.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(dialog.locator(".ac-result")).toContainText("135 lb × 10");
});

test("Ask Coach handles overview questions and asks for a lift before prescribing weight", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
  await page.evaluate(() => localStorage.setItem("lift-log-soi-v2", JSON.stringify({
    logs: [
      { exercise: "Chest press", date: "2026-12-02", sets: [{ weight: 135, reps: 10 }, { weight: 135, reps: 9 }] },
      { exercise: "Squats", date: "2026-12-02", sets: [{ weight: 185, reps: 8 }, { weight: 185, reps: 8 }] }
    ],
    custom: [], checks: [], exerciseOverrides: {}
  })));
  await page.getByRole("button", { name: "Ask Coach" }).click();
  const dialog = page.getByRole("dialog", { name: "Ask Coach" });
  const input = dialog.getByRole("textbox", { name: "Ask Coach a question" });
  await input.fill("How did I do last session?");
  await dialog.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(dialog.locator(".ac-result")).toContainText("Chest press");
  await expect(dialog.locator(".ac-result")).toContainText("Squats");
  await input.fill("What weight should I use today?");
  await dialog.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(dialog.locator(".ac-result")).toContainText("Which exercise?");
  await input.fill("What weight should I use today for Chest press?");
  await dialog.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(dialog.locator(".ac-result")).toContainText("Target weight");
});


test("Ask Coach input and send control stay usable when the mobile keyboard resizes the viewport", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Current Workouts" }).click();
  await page.evaluate(() => localStorage.setItem("lift-log-soi-v2", JSON.stringify({
    logs: [{ exercise: "Chest press", date: "2026-12-02", sets: [{ weight: 135, reps: 10 }] }],
    custom: [], checks: [], exerciseOverrides: {}
  })));
  await page.getByRole("button", { name: "Ask Coach" }).click();
  const dialog = page.getByRole("dialog", { name: "Ask Coach" });
  const input = dialog.getByRole("textbox", { name: "Ask Coach a question" });
  await input.fill("How did I do last session?");
  await page.setViewportSize({ width: 390, height: 430 });
  await expect(input).toBeVisible();
  const send = dialog.getByRole("button", { name: "Ask", exact: true });
  await expect(send).toBeVisible();
  const inputBox = await input.boundingBox();
  const sendBox = await send.boundingBox();
  expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(430);
  expect(sendBox.y + sendBox.height).toBeLessThanOrEqual(430);
  await send.click();
  await expect(dialog.locator(".ac-result")).toContainText("135 lb × 10");
});
