const { test, expect } = require("@playwright/test");

// Each Playwright test has an isolated browser context. Keep storage across reloads.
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
  await expect(page.locator("#log .set-column-head span:visible")).toHaveText(["SET", "SECONDS"]);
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

test("Enduro Day C logs the steady bike in minutes", async ({ page }) => {
  page.on("dialog", dialog => dialog.accept());
  await page.goto("/");
  await page.getByRole("button", { name: "New Enduro Program" }).click();
  await page.locator("nav button[data-view='routine']").click();

  const day = "C · Aerobic Base + Balance";
  await page.locator("#routineFilters").getByRole("button", { name: day }).click();
  const exercises = page.locator("#exerciseList .exercise").filter({
    has: page.getByRole("button", { name: "Start", exact: true })
  });
  await expect(exercises.locator(".name")).toHaveText([
    "Single-leg hold (gym)", "Stationary bike (steady)", "Dead bug", "Mobility flow"
  ]);

  await exercises.nth(1).getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#log .lead")).toContainText("minutes");
  await expect(page.locator("#log .set-column-head span:visible")).toHaveText(["SET", "MINUTES"]);
  const minutes = page.locator("#sets").getByRole("button", { name: "Tap to change minutes" });
  await expect(minutes).toHaveText("35min");
  await minutes.press("ArrowDown");
  await page.locator("#log button[onclick='saveLog()']").click();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lift-log-soi-v2")));
  expect(saved.logsByProgram.enduro).toMatchObject([
    { workout: day, exercise: "Stationary bike (steady)", sets: [{ weight: 0, reps: 34 }] }
  ]);
  await page.locator("nav button[data-view='progress']").click();
  await expect(page.locator("#recentLogs")).toContainText("34 min");
});

test("six Enduro days keep separate targets, prior logs and optional home workouts", async ({page})=>{
  page.on("dialog", dialog=>dialog.accept());
  await page.goto("/");
  await page.evaluate(()=>{
    const old={date:"2026-01-01",id:1,exercise:"Leg extension",workout:"C · Lower Endurance",sets:[{weight:40,reps:15}],notes:"existing"};
    localStorage.setItem("lift-log-soi-v2",JSON.stringify({logsByProgram:{current:[{...old,id:2,exercise:"Chest press"}],enduro:[old]}}));
  });
  await page.reload();
  await page.locator(".program-choice.enduro").click();
  const names=await page.locator("#homeWorkouts h3").allTextContents();
  expect(names.map(n=>n.split(" · ")[0])).toEqual(["A","B","C","D","E","F","Home","Home","Home"]);
  const exercises=await page.evaluate(()=>allExercises().map(e=>e.name));
  expect(new Set(exercises).size).toBe(exercises.length);
  await page.locator("nav button[data-view='routine']").click();
  for(const [index,drill,unit] of [[1,"Hand gripper hold","seconds"],[3,"Seated bike accelerations","seconds"],[5,"Stationary bike intervals","rounds"]]){
    await page.locator("#routineFilters").getByRole("button",{name:names[index]}).click();
    const card=page.locator("#exerciseList .exercise").filter({has:page.getByText(drill,{exact:true})});
    await card.getByRole("button",{name:"Start"}).click();
    await expect(page.locator("#sets").getByRole("button",{name:"Tap to change "+unit}).first()).toBeVisible();
    await page.locator("#log button[onclick='saveLog()']").click();
  }
  const logs=await page.evaluate(()=>JSON.parse(localStorage.getItem("lift-log-soi-v2")).logsByProgram);
  expect(logs.current[0].exercise).toBe("Chest press");
  expect(logs.enduro.at(-1)).toMatchObject({exercise:"Leg extension",notes:"existing"});
  expect(logs.enduro.map(l=>l.sets.length)).toEqual([1,5,2,1]);
});

test("Hybrid Enduro has seven pictured days and uses private starting targets", async ({ page }) => {
  await page.addInitScript(() => {
    const chest = {id:1,date:"2026-12-10",exercise:"Chest press",workout:"Chest & Biceps",sets:[{weight:100,reps:10},{weight:100,reps:10},{weight:100,reps:10}]};
    if(!localStorage.getItem("lift-log-soi-v2")){
      localStorage.setItem("lift-log-soi-v2",JSON.stringify({logs:[chest],checks:[],custom:[]}));
    }
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Hybrid Enduro" }).click();
  await page.locator("nav button[data-view='routine']").click();
  await expect(page.locator("#routineFilters button")).toHaveCount(8);
  const cards = page.locator("#exerciseList .exercise");
  await expect(cards).toHaveCount(35);
  await expect(page.locator("#exerciseList .exercise .exercise-thumb")).toHaveCount(35);
  for(const name of ["Low step-ups","Supported split squat","Finger band extensions","Inner-thigh stretch"]){
    await expect(cards.filter({has:page.locator(".name",{hasText:name})})).toBeVisible();
  }
  const chest = cards.filter({has:page.getByText("Chest press",{exact:true})});
  await expect(chest).toContainText("3 sets × 8–12 reps · 100 lb");
  await page.locator("nav button[data-view='home']").click();
  await page.locator("#hybridTargetsFile").setInputFiles({
    name:"hybrid-targets.json",
    mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({
      format:"lift-log-hybrid-targets",version:1,
      targets:{"Chest press (endurance)":{sets:3,reps:15,weight:75}}
    }))
  });
  await expect(page.locator("#backupStatus")).toContainText("Loaded 1 starting targets");
  await page.locator("nav button[data-view='routine']").click();
  const endurancePress=cards.filter({has:page.getByText("Chest press (endurance)",{exact:true})});
  await expect(endurancePress).toContainText("3 sets × 12–15 reps · 75 lb");
  await endurancePress.getByRole("button",{name:"Start"}).click();
  await expect(page.locator("#sets .set").first().locator("input").first()).toHaveValue("75");
  await expect(page.locator("#sets .set").first().locator("input").last()).toHaveValue("15");
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("lift-log-soi-v2")));
  expect(saved.logsByProgram.current).toHaveLength(1);
  expect(saved.logsByProgram.hybrid).toHaveLength(0);
  expect(saved.exerciseOverrides["Hybrid: Chest press (endurance)"].weight).toBe(75);
});


test("set headings follow visible logging fields when changing exercises", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Hybrid Enduro" }).click();
  await page.locator("nav button[data-view='log']").click();

  const exercise = page.locator("#logExercise");
  const header = page.locator("#log .set-column-head");
  const headings = header.locator("span:visible");
  await exercise.selectOption("Riding-stance weight shifts (gym)");
  await expect(headings).toHaveText(["SET", "REPS"]);

  const removeSet = page.getByRole("button", { name: "Remove set" });
  await removeSet.first().click();
  await removeSet.first().click();
  await expect(header).toBeHidden();
  await page.getByRole("button", { name: "Add set" }).click();
  await expect(headings).toHaveText(["SET", "REPS"]);

  await exercise.selectOption("Chest press");
  await expect(headings).toHaveText(["SET", "WEIGHT", "REPS"]);
});
