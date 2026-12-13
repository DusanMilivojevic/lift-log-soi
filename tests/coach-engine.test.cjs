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

test("confirms a heavier working load before increasing again",()=>{const r=assessExercise(exercise,[session("2026-12-02",[10,10,10],100),session("2026-11-29",[10,10,10],95)]);assert.equal(r.weight,100);assert.equal(r.reps,10);assert.equal(r.status,"Confirm new load")});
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

test("moves from 150 for three sets of twelve to the next load and resets reps",()=>{
 const pulldown={...exercise,name:"Lat pulldown",weight:150};
 const r=assessExercise(pulldown,[session("2026-12-13",[12,12,12],150)]);
 assert.deepEqual([r.weight,r.reps,r.sets,r.status],[152.5,10,3,"Increase load"]);
});

test("confirms a jump from the planned 150 to 165 before adding weight",()=>{
 const pulldown={...exercise,name:"Lat pulldown",weight:150};
 const first=assessExercise(pulldown,[session("2026-12-13",[10,10,10],165)]);
 const repeated=assessExercise(pulldown,[session("2026-12-16",[10,10,10],165),session("2026-12-13",[10,10,10],165)]);
 assert.deepEqual([first.weight,first.reps,first.sets],[165,10,3]);
 assert.deepEqual([repeated.weight,repeated.reps,repeated.sets],[167.5,10,3]);
});

test("works toward the top of an explicit rep range before adding weight",()=>{
 const ranged={...exercise,range:[8,12]};
 const below=assessExercise(ranged,[session("2026-12-13",[11,11,11]),session("2026-12-10",[11,11,11])]);
 const atTop=assessExercise(ranged,[session("2026-12-13",[12,12,12])]);
 assert.deepEqual([below.weight,below.reps],[80,12]);
 assert.deepEqual([atTop.weight,atTop.reps],[82.5,8]);
});

test("targets one more rep on the lowest set instead of rounding down",()=>{
 const pulldown={...exercise,name:"Lat pulldown",weight:120,reps:12,sets:4};
 const r=assessExercise(pulldown,[session("2026-12-05",[10,10,9,10],160)]);
 assert.deepEqual([r.weight,r.reps,r.sets],[160,10,4]);
});

test("auto progression and the logging wheel use the same configured weight ladder", () => {
 const {weightOptions}=require("../coach-engine.js");
 for(const [step,first,next] of [[2.5,5,122.5],[5,5,125],[10,10,130],[10,2.5,122.5]]){
  const machine={step,first,last:next+step};
  const working=next-step;
  const configured={...exercise,weight:working,machine};
  const goal=assessExercise(configured,[session("2026-12-13",[12,12,12],working)]);
  assert.equal(goal.weight,next);
  assert.equal(weightOptions(configured).find(weight=>weight>working),next);
 }
});

test("a machine at its highest setting keeps the load and holds the top rep goal", () => {
 const machine={step:10,first:10,last:120};
 const configured={...exercise,weight:120,machine};
 const goal=assessExercise(configured,[session("2026-12-13",[12,12,12],120)]);
 assert.deepEqual([goal.weight,goal.reps,goal.status],[120,12,"Maintain load"]);
});
