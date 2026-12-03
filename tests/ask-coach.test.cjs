const test=require("node:test");const assert=require("node:assert/strict");const {answer,exerciseData}=require("../ask-coach-engine.js");
const names=["Bench Press","Squats","Lat Pulldown"];const log=(exercise,date,sets)=>({exercise,date,sets:sets.map(([weight,reps])=>({weight,reps}))});
const bench=[log("Bench Press","2026-12-02",[[135,10],[135,10],[135,10]]),log("Bench Press","2026-11-29",[[135,10],[135,10],[135,10]]),log("Bench Press","2026-11-26",[[135,10],[135,10],[135,10]])];
test("last-session answer uses actual sets and volume",()=>{const r=answer("How did I do last session?",bench,names,"Bench Press");assert.match(r.body,/135 lb × 10/);assert.equal(r.metrics.find(x=>x.label==="Session volume").value,"4,050 lb")});
test("flags stable three-session plateau",()=>{const r=answer("Am I plateauing on this lift?",bench,names,"Bench Press");assert.equal(r.status,"Review")});
test("next-session target comes from progression engine",()=>{const r=answer("What weight should I use today?",bench,names,"Bench Press",()=>({weight:137.5,reps:10,sets:3,status:"Increase load",why:"Two successful sessions."}));assert.equal(r.metrics.find(x=>x.label==="Target weight").value,"137.5 lb")});
test("does not claim plateau with only two sessions",()=>{const r=answer("Am I plateauing?",bench.slice(0,2),names,"Bench Press");assert.equal(r.status,"Progressing / unclear")});
test("handles empty history safely",()=>assert.equal(answer("next weight",[],names,"Bench Press").status,"Need workout data"));
test("merges same-day partial logs into one session",()=>{const x=[log("Bench Press","2026-12-02",[[135,10]]),log("Bench Press","2026-12-02",[[135,9]])];assert.equal(exerciseData("Bench Press",x).sessions.length,1)});
test("finds stalling lifts without exercise context",()=>assert.match(answer("Which lifts are stalling?",bench,names,null).body,/Bench Press/));
test("calculates personal best from the complete exercise history",()=>{const x=[log("Bench Press","2026-12-02",[[135,10]]),log("Bench Press","2026-11-29",[[140,8]])];assert.equal(exerciseData("Bench Press",x).pr.weight,140)});
test("ranks fastest gains by improvement over time, not absolute load",()=>{const x=[log("Bench Press","2026-12-02",[[145,8]]),log("Bench Press","2026-11-26",[[135,8]]),log("Squats","2026-12-02",[[205,8]]),log("Squats","2026-11-26",[[200,8]])];const r=answer("Where am I making the fastest gains?",x,names,null);assert.match(r.title,/Bench Press/);assert.match(r.body,/improved an estimated/)});

test("overview last-session question summarizes the complete workout",()=>{
 const x=[log("Bench Press","2026-12-02",[[135,10],[135,9]]),log("Squats","2026-12-02",[[185,8],[185,8]])];
 const r=answer("How did I do last session?",x,names,null);
 assert.match(r.title,/Last workout/);
 assert.match(r.body,/Bench Press/);
 assert.match(r.body,/Squats/);
 assert.equal(r.metrics.find(m=>m.label==="Exercises").value,2);
});
test("asks which exercise before giving a weight recommendation without context",()=>{
 const r=answer("What weight should I use today?",bench,names,null);
 assert.equal(r.status,"Need exercise context");
 assert.match(r.body,/Which exercise|lift you mean/i);
});
test("asks which exercise before judging a plateau without context",()=>{
 const r=answer("Am I plateauing on this lift?",bench,names,null);
 assert.equal(r.status,"Need exercise context");
});
test("uses an explicitly named exercise even when no screen context is supplied",()=>{
 const r=answer("What weight should I use today for Bench Press?",bench,names,null,()=>({weight:137.5,reps:10,sets:3,status:"Increase load",why:"Two successful sessions."}));
 assert.equal(r.metrics.find(m=>m.label==="Target weight").value,"137.5 lb");
});

test("answers a general muscle cramp question without exercise context or workout logs",()=>{
 const r=answer("What should I do when I have a cramp?",[],names,null);
 assert.equal(r.status,"General training guidance");
 assert.match(r.title,/cramp/i);
 assert.match(r.body,/Stop the set/);
 assert.match(r.body,/urgent medical help/i);
});
test("answers general warm-up and hydration questions without a selected lift",()=>{
 assert.match(answer("How should I warm up?",[],names,null).body,/gradually heavier warm-up sets/);
 assert.match(answer("How much water should I drink?",[],names,null).body,/drink to thirst/);
});
