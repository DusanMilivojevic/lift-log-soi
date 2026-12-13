const test=require("node:test");
const assert=require("node:assert/strict");
const tools=require("../data-tools.js");
const validData={logs:[{id:1,date:"2026-12-02",exercise:"Squat",sets:[{weight:100,reps:8}],workout:"Legs",notes:""}],custom:[{name:"Cable row",workout:"Back",sets:3,reps:12,weight:40,notes:""}],checks:[{type:"Abs",date:"2026-12-02"}],exerciseOverrides:{Squat:{sets:4,weight:105}}};
test("accepts a complete current data payload",()=>assert.equal(tools.validateData(validData).ok,true));
test("rejects missing required collections",()=>assert.equal(tools.validateData({logs:[]}).ok,false));
test("rejects malformed workout sets",()=>assert.equal(tools.validateData({...validData,logs:[{exercise:"Squat",sets:[{weight:"heavy",reps:8}]}]}).ok,false));
test("rejects malformed custom exercises",()=>assert.equal(tools.validateData({...validData,custom:[{name:"Curl"}]}).ok,false));
test("rejects malformed exercise overrides",()=>assert.equal(tools.validateData({...validData,exerciseOverrides:[]}).ok,false));
test("creates and validates a versioned backup",()=>{const backup=tools.makeBackup(validData,"forest",{elapsedMs:10,startedAt:null},new Date("2026-12-02T12:00:00Z"));const result=tools.validateBackup(backup);assert.equal(result.ok,true);assert.equal(result.backup.data.logs.length,1);assert.equal(result.backup.version,1)});
test("rejects unknown backup format and version",()=>{assert.equal(tools.validateBackup({...tools.makeBackup(validData),version:99}).ok,false);assert.equal(tools.validateBackup({format:"other",version:1,data:validData}).ok,false)});
test("does not mutate source data",()=>{const before=JSON.stringify(validData);tools.makeBackup(validData);assert.equal(JSON.stringify(validData),before)});

test("rejects HTML and event-handler payloads in imported exercise names",()=>{
 for(const name of ["<img src=x onerror=alert(1)>","Bench\" onclick=alert(1)","Bench\\\\'"]) {
  assert.equal(tools.validateData({...validData,custom:[{name,workout:"Chest",sets:3,reps:10,weight:40}]}).ok,false);
 }
});
test("rejects markup in imported workout notes",()=>{
 assert.equal(tools.validateData({...validData,logs:[{...validData.logs[0],notes:"<svg onload=alert(1)>"}]}).ok,false);
});
test("rejects invalid dates and out-of-range sets",()=>{
 assert.equal(tools.validateData({...validData,logs:[{...validData.logs[0],date:"not-a-date"}]}).ok,false);
 assert.equal(tools.validateData({...validData,logs:[{...validData.logs[0],sets:[{weight:99999,reps:8}]}]}).ok,false);
});
test("rejects invalid custom exercise plans",()=>{
 assert.equal(tools.validateData({...validData,custom:[{name:"Curl",workout:"Back",sets:0,reps:10,weight:40}]}).ok,false);
});

test("preserves Enduro exercise logs and home-session check-ins through backup validation",()=>{
 const data={
  ...validData,
  logsByProgram:{current:validData.logs,enduro:[{...validData.logs[0],workout:"A · Lower Strength"}]},
  checksByProgram:{current:validData.checks,enduro:[{type:"Home · Trunk Control",date:"2026-12-02"}]}
 };
 const backup=tools.makeBackup(data);
 assert.deepEqual(tools.validateBackup(backup).backup.data,data);
 assert.equal(tools.validateData({
  ...data,checksByProgram:{...data.checksByProgram,enduro:[{type:"<img>",date:"2026-12-02"}]}
 }).ok,false);
});

test("round-trips separate Hybrid Enduro logs and target overrides",()=>{
 const entry={...validData.logs[0],workout:"Mon · Lower Strength"};
 const data={...validData,logsByProgram:{current:validData.logs,enduro:[],hybrid:[entry]},checksByProgram:{current:validData.checks,enduro:[],hybrid:[]},exerciseOverrides:{"Hybrid: Leg press":{sets:3,reps:10,weight:95}}};
 assert.deepEqual(tools.validateBackup(tools.makeBackup(data)).backup.data,data);
});

test("round-trips program-specific machine settings and custom goals without changing legacy plans", () => {
 const enduroExerciseOverrides={
  Squat:{sets:3,weight:100,machine:{first:10,step:10,last:140},nextGoal:{weight:120,reps:8,sets:3}}
 };
 const backup=tools.makeBackup({...validData,enduroExerciseOverrides});
 const restored=tools.validateBackup(backup);
 assert.equal(restored.ok,true);
 assert.deepEqual(restored.backup.data.enduroExerciseOverrides,enduroExerciseOverrides);
 assert.deepEqual(restored.backup.data.exerciseOverrides,validData.exerciseOverrides);
 assert.equal(tools.validateData({...validData,enduroExerciseOverrides:{Squat:{machine:{first:10,step:0}}}}).ok,false);
});
