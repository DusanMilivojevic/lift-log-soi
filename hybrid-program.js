(function(root){
  const workouts = {
    'Mon · Lower Strength': [
      ['Leg press',3,10,0,'Keep your hips against the pad. Use the same machine and a comfortable depth.',null,false,[8,12]],
      ['Dumbbell Romanian deadlift',3,10,0,'Weight is per hand. Hinge at the hips and keep the dumbbells close.',null,false,[8,12]],
      ['Single-leg press',2,10,0,'Log reps per leg. Keep your hips level and use a steady range.',null,true],
      ['Standing calf raise',2,15,0,'Pause at the top and lower slowly.','reps'],
      ['Pallof press',2,10,0,'Log reps per side. Keep your chest and belt buckle facing forward.',null,true]
    ],
    'Tue · Upper Strength': [
      ['Chest press',3,10,0,'Use your familiar machine and a comfortable, stable range.',null,false,[8,12]],
      ['Neutral-grip lat pulldown',3,10,0,'Use palms-in handles and pull smoothly without leaning back.',null,false,[8,12]],
      ['ISO lateral row',3,10,0,'Use your familiar machine and the same loading convention as your log.',null,false,[8,12]],
      ['Cable lateral raises',2,12,0,'Use a controlled, stable range. Log reps per side.',null,true,[12,15]],
      ['Rope triceps pushdown',2,12,0,'Keep your upper arms still and control the return.',null,false,[12,15]]
    ],
    'Wed · Easy Cardio & Balance': [
      ['Low step-ups',2,8,0,'Use a low, sturdy step and a rail. Step down slowly. Start with bodyweight and keep it easy.','reps',true,[6,8]],
      ['Riding-stance weight shifts (gym)',2,8,0,'Use a rail and shift forward and back with soft knees.','reps'],
      ['Stationary bike (steady)',1,35,0,'Ride at a conversational pace. Start and finish easy.','min',false,[30,35]]
    ],
    'Thu · Lower Endurance & Power': [
      ['Seated bike accelerations',4,6,0,'Warm up for 5 minutes. Accelerate briskly for 6 seconds, then spin easy for 90 seconds.','sec'],
      ['Supported split squat',2,10,0,'Hold a rail. Use single-leg press if the split squat feels unstable.','reps',true,[8,10]],
      ['Seated hamstring curl (endurance)',2,15,0,'Use a lighter load than your strength work and control the return.'],
      ['Hip adduction machine',2,15,0,'Start at the lightest selectable load. Bring your knees together smoothly.'],
      ['Hip abduction machine',2,15,0,'Start at the lightest selectable load. Keep your hips steady.'],
      ['Seated calf raises',2,20,0,'Pause at the top and use the same loading convention as your log.',null,false,[15,20]],
      ['Tibialis raises (Hammer Strength)',3,15,5,"Sit with heels supported and ankles aligned with the pivot. Lift toes toward shins, pause, and lower slowly. Log added plate weight per side (not the 3 lb unloaded resistance). Increase by 2.5 lb per side when all 3 sets reach 20 clean reps; follow the machine's posted load limit.",null,false,[15,20]]
    ],
    'Fri · Upper Endurance & Muscle': [
      ['Chest press (endurance)',3,15,0,'Use a lighter load than in Upper Strength and stop before shoulder discomfort.',null,false,[12,15]],
      ['Seated cable row (endurance)',3,15,0,'Keep the reps smooth and leave room for a few more reps.',null,false,[12,15]],
      ['Fly machine',2,12,0,'Use a comfortable range. If the fly feels unstable, use the familiar vertical chest press instead.',null,false,[12,15]],
      ['Reverse cable fly (endurance)',2,15,0,'Use a light load and keep the motion controlled.',null,false,[12,15]],
      ['Hammer curls',2,12,0,'Weight is per hand. The biceps curl machine is an alternate.',null,false,[12,15]]
    ],
    'Sat · Intervals, Grip & Trunk': [
      ['Stationary bike intervals',1,6,0,'Warm up for 5 minutes, then do 6 rounds of 1 minute hard and 2 easy. Cool down for 5 minutes. A hard trail ride replaces this session.','rounds'],
      ['Kettlebell around the world',2,20,35,'Count 20 total circles per set, 10 each direction. Keep the bell close and each handoff smooth.'],
      ['Dead bug',2,8,0,'Log reps per side. Lower one heel at a time without arching your back.','reps',true],
      ['Finger band extensions',2,15,0,'Open your fingers against a light band and return slowly. Do these after the kettlebell work.','reps',true,[15,20]]
    ],
    'Sun · Mobility or Rest': [
      ['Ankle rocks',2,8,0,'Move your knee forward gently while keeping the front heel down.','reps',true],
      ['Calf stretch',2,20,0,'Hold a gentle stretch and keep your back heel down.','sec',true],
      ['Standing hip-flexor stretch',2,20,0,'Use a short split stance and tuck your pelvis slightly.','sec',true],
      ['Hip rotations',2,6,0,'Use a comfortable seated range and support yourself with your hands.','reps',true],
      ['Side-lying upper-back rotation',2,8,0,'Keep your knees together and rotate through a comfortable range.','reps',true],
      ['Inner-thigh stretch',2,20,0,'Shift your hips to one side and keep the other leg comfortably straight.','sec',true]
    ]
  };
  const guidance = {
    Mon:'40–45 min · Warm up first. Leave about two clean reps in reserve on the main lifts.',
    Tue:'40–45 min · Use a stable range. Start with the press, pulldown and row.',
    Wed:'35–45 min · Do the balance drills first and keep the bike easy.',
    Thu:'40–45 min · If time runs short, alternate the two hip machines by week.',
    Fri:'35–45 min · Use lighter loads than in Upper Strength and leave a few good reps in reserve.',
    Sat:'35–45 min · A hard trail ride replaces this session.',
    Sun:'10–15 min · Keep mobility easy or take full rest.'
  };
  const variants = {
    'Chest press (endurance)':'Chest press',
    'Seated cable row (endurance)':'Seated cable row',
    'Reverse cable fly (endurance)':'Reverse cable fly',
    'Seated hamstring curl (endurance)':'Seated hamstring curl'
  };
  const names = new Set(Object.values(workouts).flat().map(row=>row[0]));
  const normalized = value=>value.trim().toLowerCase();
  function startingTargets(histories){
    const records=Object.values(histories).flat().filter(row=>typeof row.exercise==='string');
    records.sort((a,b)=>b.date.localeCompare(a.date)||(Number(b.id)||0)-(Number(a.id)||0));
    const results={};
    for(const [name,sets,reps,weight,,unit,,range] of Object.values(workouts).flat()){
      if(unit||weight)continue;
      const exact=records.find(row=>normalized(row.exercise)===normalized(name)&&row.sets.some(set=>Number(set.weight)>0&&Number(set.reps)>0));
      const alternate=variants[name]&&records.find(row=>normalized(row.exercise)===normalized(variants[name])&&row.sets.some(set=>Number(set.weight)>0&&Number(set.reps)>0));
      const record=exact||alternate;
      if(!record)continue;
      const groups=new Map();
      for(const set of record.sets){
        const load=Number(set.weight), count=Number(set.reps);
        if(load>0&&count>0)groups.set(load,[...(groups.get(load)||[]),count]);
      }
      const [load,counts]=[...groups].sort((a,b)=>b[1].length-a[1].length||b[0]-a[0])[0];
      const [min,max]=range||[reps,reps];
      const done=Math.min(...counts);
      const older=(Date.parse(records[0].date)-Date.parse(record.date))/86400000>60;
      const factor=exact?(done<min||older?0.9:counts.length<sets?0.95:1):0.85;
      const step=load<50?2.5:5;
      const weightTarget=factor===1?load:Math.max(Math.min(load,step),Math.floor(load*factor/step)*step);
      results[name]={weight:weightTarget,reps:Math.max(min,Math.min(max,done)),sets};
    }
    return results;
  }
  const api={workouts,guidance,names,startingTargets};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.LiftLogHybrid=api;
})(typeof globalThis!=='undefined'?globalThis:this);
