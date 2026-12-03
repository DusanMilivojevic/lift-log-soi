(function(root,factory){
 const api=factory();
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 if(root)root.LiftLogCoachEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const avg=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:0;
 const completed=log=>(log&&Array.isArray(log.sets)?log.sets:[]).filter(s=>Number(s.reps)>0&&Number.isFinite(Number(s.weight)));
 function assessExercise(ex,history){
  const targetWeight=Math.max(0,Number(ex.weight)||0),targetReps=Math.max(1,Number(ex.reps)||10),targetSets=Math.max(1,Number(ex.sets)||3);
  const rawSessions=(Array.isArray(history)?history:[]).filter(x=>x&&Array.isArray(x.sets));
  // A second log for the same exercise on the same calendar day is still one training session.
  const byDate=new Map();
  rawSessions.forEach((log,index)=>{
   const key=log.date?String(log.date):"__undated_"+index;
   if(!byDate.has(key))byDate.set(key,{...log,sets:[]});
   byDate.get(key).sets.push(...log.sets);
  });
  const sessions=[...byDate.values()].sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
  // Treat the modal working load as the session load. This prevents lighter warm-up sets
  // from dragging the recommendation down; ties favor the heavier load conservatively.
  const workingSets=session=>{
   const all=completed(session);
   if(!all.length)return[];
   const groups=new Map();
   all.forEach(set=>{const load=Math.max(0,Number(set.weight)||0);if(!groups.has(load))groups.set(load,[]);groups.get(load).push(set)});
   return [...groups.entries()].sort((a,b)=>b[1].length-a[1].length||b[0]-a[0])[0][1];
  };
  const latest=workingSets(sessions[0]),previous=workingSets(sessions[1]);
  const observedLoad=latest.length?latest[0].weight:targetWeight;
  const workingWeight=Number.isFinite(Number(observedLoad))?Number(observedLoad):targetWeight;
  let weight=workingWeight,reps=targetReps,sets=targetSets,status="Build steadily",why="No recent log for this exercise. Start with your planned target and keep 1–3 good reps in reserve.";
  const metTarget=s=>s.length>=targetSets&&s.every(x=>Number(x.reps)>=targetReps);
  if(latest.length){
   const latestAvg=avg(latest.map(x=>Number(x.reps))),previousAvg=avg(previous.map(x=>Number(x.reps)));
   const twoWins=metTarget(latest)&&metTarget(previous);
   if(twoWins){
    if(workingWeight>0){
     const increment=/squat|leg press|deadlift|hip thrust/i.test(ex.name)?5:2.5;
     weight=Math.round((workingWeight+increment)*2)/2;reps=Math.max(6,Math.min(targetReps,10));status="Increase load";why="You met every planned set and rep target in two consecutive sessions. Increase by a small step and keep technique consistent.";
    }else{
     reps=Math.min(20,targetReps+1);status="Add reps";why="You met the target twice. Add one clean rep per set before adding external load.";
    }
   }else if(metTarget(latest)){
    reps=Math.min(weight>0?15:20,targetReps+1);status="Build reps";why="You met the target last session. Add one rep per set; wait for another successful session before increasing load.";
   }else if(previous.length&&latestAvg<=previousAvg-2){
    weight=workingWeight;sets=Math.max(1,targetSets-1);status="Manage fatigue";why="Your average reps dropped by at least two versus the previous session. Keep the load steady and reduce one set today.";
   }else{
    weight=workingWeight;reps=Math.max(5,Math.min(targetReps,Math.floor(latestAvg)||targetReps));status="Repeat and build";why="You did not complete the full target. Keep the load steady and build clean reps before increasing it.";
   }
  }
  return{weight,reps,sets,status,why,history:sessions.length};
 }
 function chooseWorkout(exercises,logs,splitNames){
  if(!Array.isArray(exercises)||!exercises.length)return null;
  const names=(Array.isArray(splitNames)?splitNames:[]).filter(name=>exercises.some(ex=>ex.workout===name));
  if(!names.length)return{name:exercises[0].workout,items:exercises.slice(0,5),last:""};
  const sorted=(Array.isArray(logs)?logs:[]).slice().sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
  // Keep recommending the split already in progress today. Saving one exercise
  // must not make the next least-recently-trained split replace the active plan.
  const now=new Date();
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  const todayLogs=sorted.filter(log=>String(log.date||"")===today);
  const activeName=todayLogs.find(log=>names.includes(log.workout))?.workout;
  if(activeName){
   const completedNames=new Set(todayLogs.filter(log=>log.workout===activeName).map(log=>log.exercise));
   const remaining=exercises.filter(ex=>ex.workout===activeName&&!completedNames.has(ex.name));
   if(remaining.length){
    return{name:activeName,last:sorted.find(log=>log.workout===activeName)?.date||"",items:remaining};
   }
  }
  const ranked=names.map(name=>({name,last:sorted.find(log=>log.workout===name)?.date||""})).sort((a,b)=>a.last.localeCompare(b.last));
  const choice=ranked[0];
  return{name:choice.name,last:choice.last,items:exercises.filter(ex=>ex.workout===choice.name)};
 }
 return{assessExercise,chooseWorkout};
});
