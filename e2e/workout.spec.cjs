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

test("Enduro home sessions can be completed and stay in the Enduro program", async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto("/");
  await page.getByRole("button", { name: "New Enduro Program" }).click();
  await page.locator("nav button[data-view='routine']").click();

  const filters = page.locator("#routineFilters");
  const workout = page.locator("#specialWorkout");
  await expect(filters.getByRole("button", { name: "A · Lower Strength" })).toBeVisible();
  for (const [name, drill] of [
    ["Home · Trunk Control", "Dead bug"],
    ["Home · Balance & Footwork", "Optional slackboard"],
    ["Home · Mobility & Stretching", "Calf stretch"]
  ]) {
    await filters.getByRole("button", { name }).click();
    await expect(workout.getByRole("heading", { name })).toBeVisible();
    await expect(page.locator("#exerciseList")).toContainText(drill);
    await workout.getByRole("button", { name: "Mark session complete" }).click();
    await expect(workout.getByRole("button", { name: "Completed today" })).toBeDisabled();
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lift-log-soi-v2")));
  expect(saved.checksByProgram.enduro).toHaveLength(3);
  expect(saved.checksByProgram.current).toHaveLength(0);

  await page.locator("nav button[data-view='home']").click();
  await page.getByRole("button", { name: "Switch training program" }).click();
  await page.getByRole("button", { name: "Current Workouts" }).click();
  await page.locator("nav button[data-view='routine']").click();
  await expect(filters.getByRole("button", { name: "Home · Trunk Control" })).toHaveCount(0);
});

test("home exercises log planned repetitions and seconds using the regular set wheel", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "New Enduro Program" }).click();
  await page.locator("nav button[data-view='routine']").click();
  const filters = page.locator("#routineFilters");
  const cards = page.locator("#exerciseList .exercise");
  const rows = page.locator("#sets .set");
  await filters.getByRole("button", { name: "Home · Trunk Control" }).click();
  const deadBug = cards.filter({ hasText: "Dead bug (Home)" });
  await expect(deadBug).toContainText("2 sets × 8 reps per side");
  await deadBug.getByRole("button", { name: "Start" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first().getByText("8reps", { exact: true })).toBeVisible();
  await page.locator("#log button[onclick='saveLog()']").click();

  await filters.getByRole("button", { name: "Home · Mobility & Stretching" }).click();
  const calfStretch = cards.filter({ hasText: "Calf stretch" });
  await expect(calfStretch).toContainText("2 sets × 20 sec per side");
  await calfStretch.getByRole("button", { name: "Start" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first().getByText("Weight (lb)", { exact: true })).toHaveCount(0);
  await rows.first().getByRole("button", { name: "Tap to change seconds" }).press("ArrowUp");
  await expect(rows.last().getByText("21sec", { exact: true })).toBeVisible();
  await page.locator("#log button[onclick='saveLog()']").click();
  await page.locator("nav button[data-view='progress']").click();
  const latest = page.locator("#recentLogs .log-item").first();
  await expect(latest).toContainText("Calf stretch");
  await expect(latest).toContainText("21 sec | 21 sec");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lift-log-soi-v2")));
  expect(saved.logsByProgram.enduro.map(({ exercise, sets }) => [exercise, sets])).toEqual([
    ["Calf stretch", [{ weight: 0, reps: 21 }, { weight: 0, reps: 21 }]],
    ["Dead bug (Home)", [{ weight: 0, reps: 8 }, { weight: 0, reps: 8 }]]
  ]);
});

test("optional Enduro Day E logs the steady bike in minutes", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "New Enduro Program" }).click();
  await page.locator("nav button[data-view='routine']").click();

  const day = "E · Aerobic Base + Strength (Optional)";
  await page.locator("#routineFilters").getByRole("button", { name: day }).click();
  const exercises = page.locator("#exerciseList .exercise").filter({
    has: page.getByRole("button", { name: "Start", exact: true })
  });
  await expect(exercises.locator(".name")).toHaveText([
    "Stationary bike (steady)", "Seated cable row (endurance)", "Back extension (endurance)"
  ]);

  await exercises.first().getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#log .lead")).toContainText("minutes");
  const minutes = page.locator("#sets").getByRole("button", { name: "Tap to change minutes" });
  await expect(minutes).toHaveText("25min");
  await minutes.press("ArrowDown");
  await page.locator("#log button[onclick='saveLog()']").click();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lift-log-soi-v2")));
  expect(saved.logsByProgram.enduro).toMatchObject([
    { workout: day, exercise: "Stationary bike (steady)", sets: [{ weight: 0, reps: 24 }] }
  ]);
  await page.locator("nav button[data-view='progress']").click();
  await expect(page.locator("#recentLogs")).toContainText("24 min");
});
