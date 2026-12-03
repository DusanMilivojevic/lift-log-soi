const test=require("node:test");
const assert=require("node:assert/strict");
const {assessExercise,chooseWorkout}=require("../coach-engine.js");
const exercise={name:"Chest press",workout:"Chest",sets:3,reps:10,weight:80};
const session=(date,reps,weight=80)=>({date,sets:reps.map(r=>({weight,reps:r}))});
test("starts from the exercise plan when no history exists",()=>{const r=assessExercise(exercise,[]);assert.equal(r.weight,80);assert.equal(r.reps,10);assert.equal(r.sets,3)});
test("adds reps after one successful session but does not jump load",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10,10])]);assert.equal(r.weight,80);assert.equal(r.reps,11)});
test("increases upper-body load only after two successful sessions",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,11,10]),session("2026-11-29",[10,10,10])]);assert.equal(r.weight,82.5);assert.equal(r.status,"Increase load")});
test("uses a larger conservative increment for squat patterns",()=>{const r=assessExercise({...exercise,name:"Squats"},[session("2026-12-02",[10,10,10]),session("2026-11-29",[10,10,10])]);assert.equal(r.weight,85)});
test("bodyweight exercises progress by reps",()=>{const r=assessExercise({...exercise,name:"Pull ups",weight:0},[session("2026-12-02",[10,10,10],0),session("2026-11-29",[10,10,10],0)]);assert.equal(r.weight,0);assert.equal(r.reps,11)});
test("holds load and reduces volume after a meaningful performance drop",()=>{const r=assessExercise(exercise,[session("2026-12-02",[7,7,8]),session("2026-11-29",[10,10,10])]);assert.equal(r.weight,80);assert.equal(r.sets,2);assert.equal(r.status,"Manage fatigue")});
test("recommends the least recently trained split",()=>{const xs=[{name:"Bench",workout:"Chest"},{name:"Squat",workout:"Legs"}];const r=chooseWorkout(xs,[{workout:"Chest",date:"2026-12-02"},{workout:"Legs",date:"2026-11-28"}],["Chest","Legs"]);assert.equal(r.name,"Legs")});

test("calibrates above an outdated plan when recent sets used more weight",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10,10],100),session("2026-11-29",[10,10,10],95)]);assert.equal(r.weight,102.5)});
test("does not lower the target below the load actually used after a missed target",()=>{const r=assessExercise(exercise,[session("2026-12-02",[8,8,7],100)]);assert.equal(r.weight,100);assert.equal(r.status,"Repeat and build")});

test("does not add a set when a one-set exercise needs fatigue adjustment",()=>{const one={...exercise,sets:1};const r=assessExercise(one,[session("2026-12-02",[7]),session("2026-11-29",[10])]);assert.equal(r.sets,1)});

test("does not count two logs on the same date as two successful sessions",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10,10]),session("2026-12-02",[10,10,10])]);assert.equal(r.weight,80);assert.equal(r.reps,11);assert.equal(r.status,"Build reps");assert.equal(r.history,1)});
test("combines same-day partial logs before assessing a session",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10]),session("2026-12-02",[10])]);assert.equal(r.reps,11);assert.equal(r.history,1)});
test("still increases load after two successful sessions on different dates",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10,10]),session("2026-12-01",[10,10,10])]);assert.equal(r.weight,82.5);assert.equal(r.status,"Increase load")});

test("ignores lighter warm-up sets when choosing the working load",()=>{
 const mixed={date:"2026-12-02",sets:[{weight:40,reps:10},{weight:60,reps:8},{weight:80,reps:10},{weight:80,reps:10},{weight:80,reps:10}]};
 const r=assessExercise(exercise,[mixed]);
 assert.equal(r.weight,80);
 assert.equal(r.reps,11);
});
test("uses the heavier load when working-set counts are tied",()=>{
 const mixed={date:"2026-12-02",sets:[{weight:70,reps:10},{weight:80,reps:10},{weight:70,reps:10},{weight:80,reps:10}]};
 const r=assessExercise(exercise,[mixed]);
 assert.equal(r.weight,80);
});
test("does not progress from warm-up reps alone",()=>{
 const mixed={date:"2026-12-02",sets:[{weight:40,reps:15},{weight:60,reps:12},{weight:80,reps:7},{weight:80,reps:8},{weight:80,reps:8}]};
 const r=assessExercise(exercise,[mixed]);
 assert.equal(r.weight,80);
 assert.equal(r.status,"Repeat and build");
});

test("keeps the same split recommended after the first exercise is logged today",()=>{
 const today=new Date(),date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const xs=[{name:"Squat",workout:"Legs"},{name:"Leg press",workout:"Legs"},{name:"Bench",workout:"Chest"},{name:"Triceps pushdown",workout:"Back and Triceps"}];
 const logs=[{date,workout:"Legs",exercise:"Squat",sets:[{weight:100,reps:8}]},{date:"2026-11-28",workout:"Back and Triceps",exercise:"Row",sets:[{weight:80,reps:10}]}];
 const r=chooseWorkout(xs,logs,["Legs","Chest","Back and Triceps"]);
 assert.equal(r.name,"Legs");
 assert.deepEqual(r.items.map(x=>x.name),["Leg press"]);
});
test("moves to the next least-recent split only after today's split is fully logged",()=>{
 const today=new Date(),date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,"0"),String(today.getDate()).padStart(2,"0")].join("-");
 const xs=[{name:"Squat",workout:"Legs"},{name:"Leg press",workout:"Legs"},{name:"Bench",workout:"Chest"}];
 const logs=[{date,workout:"Legs",exercise:"Squat",sets:[{weight:100,reps:8}]},{date,workout:"Legs",exercise:"Leg press",sets:[{weight:80,reps:10}]}];
 const r=chooseWorkout(xs,logs,["Legs","Chest"]);
 assert.equal(r.name,"Chest");
});
