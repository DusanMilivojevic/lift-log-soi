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
  const [latest = [], previous = []] = sessions.map(workingSets).filter(sets=>sets.length);
  const workingWeight=latest.length?Number(latest[0].weight):targetWeight;
  let weight=workingWeight,reps=targetReps,sets=targetSets,status="Build steadily",why="No recent log for this exercise. Start with your planned target and keep 1–3 good reps in reserve.";
  if(latest.length){
   const repFloor=Number(ex.range?.[0])||targetReps;
   const repCeiling=Number(ex.range?.[1])||targetReps+2;
   const plannedReps=s=>s.map(set=>Number(set.reps)).sort((a,b)=>b-a).slice(0,targetSets);
   const latestReps=plannedReps(latest),previousReps=plannedReps(previous);
   const lowest=Math.min(...latestReps);
   const meets=(values,goal)=>values.length===targetSets&&values.every(value=>value>=goal);
   const previousWeight=previous.length?Number(previous[0].weight):targetWeight;
   const sameLoad=previous.length>0&&workingWeight===previousWeight;
   const raisedLoad=workingWeight>previousWeight&&(previous.length>0||targetWeight>0);
   const repeatedTarget=!ex.range&&sameLoad&&meets(latestReps,targetReps)&&meets(previousReps,targetReps);
   if(raisedLoad&&meets(latestReps,repFloor)){
    reps=Math.max(repFloor,lowest);status="Confirm new load";
    why="You moved up in weight and completed all planned sets. Repeat this performance with clean form before increasing again.";
   }else if((workingWeight>0||Array.isArray(ex.weightOptions)&&ex.weightOptions.includes(0))&&(meets(latestReps,repCeiling)||repeatedTarget)){
    const increment=/squat|leg press|deadlift|hip thrust/i.test(ex.name)?5:2.5;
    const options=Array.isArray(ex.weightOptions)?ex.weightOptions:null;
    const next=options?options.find(v=>v>workingWeight):workingWeight+increment;
    if(next===undefined){
     weight=options.at(-1);reps=Math.max(repCeiling,lowest);status="Maintain top load";
     why="You reached the top available machine weight. Maintain clean reps and controlled form instead of increasing the load.";
    }else{
     weight=next;reps=repFloor;status="Increase load";
     why="You reached the top rep target or repeated the planned reps at this weight. Try the smallest available increase you can control.";
    }
   }else if(meets(latestReps,repFloor)){
    reps=workingWeight>0?Math.min(repCeiling,lowest+1):lowest+(lowest<Math.max(20,repCeiling)?1:0);
    status=workingWeight>0?"Build reps":"Add reps";
    why="Use the same load and try to add a clean rep to your lowest-rep set.";
   }else if(sameLoad&&avg(latestReps)<=avg(previousReps)-2){
    sets=Math.max(1,targetSets-1);status="Manage fatigue";
    why="Your average reps dropped by at least two at the same weight. Keep the load steady and do one fewer set if the plan allows it.";
   }else{
    reps=Math.min(repFloor,Math.max(1,lowest+1));status="Repeat and build";
    why="Keep the load steady and build toward completing all planned sets with clean reps.";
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
