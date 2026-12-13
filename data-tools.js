(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.LiftLogDataTools=api;
  if(typeof document!=="undefined")api.mount();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const {validMachineWeights}=globalThis.LiftLogCoachEngine||require('./coach-engine.js');
  const DATA_KEY="lift-log-soi-v2",THEME_KEY="lift-log-soi-theme",TIMER_KEY="lift-log-soi-stopwatch-v1";
  function isObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value)}
  function validText(value,max,identifier=false,workout=false){
    if(typeof value!=="string"||value.length>max||/[<>]/.test(value)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))return false;
    if(identifier&&(/["\\]/.test(value)||(workout&&/'/.test(value))))return false;
    return true;
  }
  function validDate(value){
    if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const timestamp=Date.parse(value+"T00:00:00Z");
    return Number.isFinite(timestamp)&&new Date(timestamp).toISOString().slice(0,10)===value;
  }
  function validPlan(value){
    if(!isObject(value))return false;
    if(value.sets!==undefined&&(!Number.isInteger(Number(value.sets))||Number(value.sets)<1||Number(value.sets)>20))return false;
    if(value.reps!==undefined&&(!Number.isInteger(Number(value.reps))||Number(value.reps)<1||Number(value.reps)>100))return false;
    if(value.weight!==undefined&&(!Number.isFinite(Number(value.weight))||Number(value.weight)<0||Number(value.weight)>2000))return false;
    if(value.notes!==undefined&&!validText(value.notes,2000))return false;
    if(value.machine!=null&&!validMachineWeights(value.machine))return false;
    if(value.nextGoal!=null){
      const goal=value.nextGoal;
      if(!isObject(goal)||!Number.isFinite(goal.weight)||goal.weight<0||goal.weight>2000||
        !Number.isInteger(goal.reps)||goal.reps<1||goal.reps>1000||
        !Number.isInteger(goal.sets)||goal.sets<1||goal.sets>20)return false;
    }
    return true;
  }
  function validateData(data){
    if(!isObject(data)||!Array.isArray(data.logs)||!Array.isArray(data.custom)||!Array.isArray(data.checks))return{ok:false,error:"Backup data is incomplete or has an unsupported format."};
    if(data.logs.length>20000||data.custom.length>500||data.checks.length>20000)return{ok:false,error:"This backup contains more records than Lift Log can safely import."};
    for(const log of data.logs){
      if(!isObject(log)||!validText(log.exercise,120,true)||!validDate(log.date)||!Array.isArray(log.sets)||log.sets.length>40||
        (log.workout!==undefined&&!validText(log.workout,80,true,true))||
        (log.notes!==undefined&&!validText(log.notes,2000))||
        !log.sets.every(s=>isObject(s)&&Number.isFinite(Number(s.weight))&&Number(s.weight)>=0&&Number(s.weight)<=2000&&Number.isInteger(Number(s.reps))&&Number(s.reps)>=0&&Number(s.reps)<=1000))
      return{ok:false,error:"A workout entry is invalid or contains unsafe text. Nothing was imported."};
    }
    if(!data.custom.every(x=>isObject(x)&&validText(x.name,120,true)&&validText(x.workout,80,true,true)&&validPlan(x)))
      return{ok:false,error:"A custom exercise entry is invalid or contains unsafe text. Nothing was imported."};
    if(!data.checks.every(x=>isObject(x)&&validText(x.type,80,true,true)&&validDate(x.date)&&
      (x.notes===undefined||validText(x.notes,2000))))
      return{ok:false,error:"A check-in entry is invalid or contains unsafe text. Nothing was imported."};
    const result={logs:data.logs,custom:data.custom,checks:data.checks,exerciseOverrides:{}};
    for(const field of ["exerciseOverrides","enduroExerciseOverrides"]){
      const plans=data[field];
      if(plans===undefined)continue;
      if(!isObject(plans)||Object.keys(plans).length>500||
        !Object.entries(plans).every(([name,plan])=>validText(name,128,true)&&validPlan(plan)))
        return{ok:false,error:"Exercise settings in this backup are invalid. Nothing was imported."};
      result[field]=plans;
    }
    if(data.logsByProgram!==undefined||data.checksByProgram!==undefined){
      const logs=data.logsByProgram,checks=data.checksByProgram;
      if((logs!==undefined&&!isObject(logs))||(checks!==undefined&&!isObject(checks)))
        return{ok:false,error:"Program history in this backup is invalid. Nothing was imported."};
      result.logsByProgram={};
      result.checksByProgram={};
      for(const program of ["current","enduro","hybrid"]){
        if(program==="hybrid"&&!Object.hasOwn(logs||{},program)&&!Object.hasOwn(checks||{},program))continue;
        const history=validateData({
          logs:logs&&Object.hasOwn(logs,program)?logs[program]:program==="current"?data.logs:[],
          checks:checks&&Object.hasOwn(checks,program)?checks[program]:program==="current"?data.checks:[],
          custom:[]
        });
        if(!history.ok)return history;
        result.logsByProgram[program]=history.data.logs;
        result.checksByProgram[program]=history.data.checks;
      }
    }
    return{ok:true,data:result};
  }
  function validateBackup(backup){
    if(!isObject(backup)||backup.format!=="lift-log-soi-backup"||backup.version!==1)return{ok:false,error:"This file is not a supported Lift Log backup."};
    const result=validateData(backup.data);
    if(!result.ok)return result;
    return{ok:true,backup:{...backup,data:result.data}};
  }
  function makeBackup(data,theme,timer,now){
    const checked=validateData(data);
    if(!checked.ok)throw new Error(checked.error);
    return{format:"lift-log-soi-backup",version:1,exportedAt:(now||new Date()).toISOString(),app:"Lift Log SOI",data:checked.data,theme:theme||"forest",timer:isObject(timer)?timer:null};
  }
  function download(){
    const data=JSON.parse(localStorage.getItem(DATA_KEY)||'{"logs":[],"custom":[],"checks":[]}');
    let timer=null;try{timer=JSON.parse(localStorage.getItem(TIMER_KEY)||"null")}catch(_){timer=null}
    const backup=makeBackup(data,localStorage.getItem(THEME_KEY)||"forest",timer);
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="lift-log-backup-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    const status=document.getElementById("backupStatus");if(status)status.textContent="Backup downloaded. Keep a copy somewhere safe.";
  }
  function restore(file){
    const status=document.getElementById("backupStatus");
    if(!file)return;
    if(file.size>5*1024*1024){if(status)status.textContent="That backup is too large. Choose a file under 5 MB.";return}
    const reader=new FileReader();
    reader.onerror=()=>{if(status)status.textContent="Could not read that file."};
    reader.onload=()=>{
      let parsed;try{parsed=JSON.parse(String(reader.result))}catch(_){if(status)status.textContent="That file is not valid JSON.";return}
      const checked=validateBackup(parsed);if(!checked.ok){if(status)status.textContent=checked.error;return}
      const backupData=checked.backup.data;
      const count=backupData.logsByProgram?Object.values(backupData.logsByProgram).reduce((sum,rows)=>sum+rows.length,0):backupData.logs.length;
      if(!confirm("Restore "+count+" exercise logs from this backup? This replaces the workout data currently on this device. Export your current data first if you want to keep it."))return;
      const keys=[DATA_KEY,THEME_KEY,TIMER_KEY],before=keys.map(key=>localStorage.getItem(key));
      try{
        localStorage.setItem(DATA_KEY,JSON.stringify(checked.backup.data));
        if(["forest","ocean","sunset","purple"].includes(checked.backup.theme))localStorage.setItem(THEME_KEY,checked.backup.theme);
        if(checked.backup.timer)localStorage.setItem(TIMER_KEY,JSON.stringify(checked.backup.timer));else localStorage.removeItem(TIMER_KEY);
      }catch(error){
        keys.forEach((key,index)=>{try{if(before[index]===null)localStorage.removeItem(key);else localStorage.setItem(key,before[index])}catch(_){}});
        if(status)status.textContent="Restore failed because this browser could not save the backup. Your existing data was kept.";
        return;
      }
      location.reload();
    };
    reader.readAsText(file);
  }
  function loadHybridTargets(file,status){
    if(!file)return;
    if(file.size>100000){status.textContent="Choose a Lift Log hybrid targets file under 100 KB.";return}
    file.text().then(text=>{
      const profile=JSON.parse(text);
      if(!isObject(profile)||profile.format!=="lift-log-hybrid-targets"||profile.version!==1||!isObject(profile.targets))throw new Error("Invalid profile");
      const eligible=Object.values(globalThis.LiftLogHybrid.workouts).flat().filter(row=>!row[5]).map(row=>row[0]);
      const entries=Object.entries(profile.targets);
      const fields=["sets","reps","weight"];
      if(!entries.length||!entries.every(([name,plan])=>eligible.includes(name)&&validPlan(plan)&&Object.keys(plan).length===3&&fields.every(field=>typeof plan[field]==="number")))throw new Error("Invalid targets");
      globalThis.applyHybridTargets(profile.targets);
      status.textContent="Loaded "+entries.length+" starting targets for Hybrid Enduro.";
    }).catch(()=>{status.textContent="Could not load these targets. Choose a valid Lift Log hybrid targets file and try again."});
  }
  function mount(){
    if(!document.querySelector(".theme-picker")||document.getElementById("dataBackupCard"))return;
    const card=document.createElement("section");card.id="dataBackupCard";card.className="card";card.style.cssText="margin-top:14px";
    card.innerHTML='<div class="eyebrow">Your training data</div><h2 style="margin:6px 0">Backup & restore</h2><p class="inline">Your workout history is stored in this browser. Export a backup regularly, especially before changing phones or browsers.</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button type="button" class="btn" id="exportWorkoutBackup">Export backup</button><button type="button" class="btn alt" id="importWorkoutBackup">Restore backup</button><input type="file" id="workoutBackupFile" accept="application/json,.json" hidden><button type="button" class="btn alt" id="loadHybridTargets">Load hybrid targets</button><input type="file" id="hybridTargetsFile" accept="application/json,.json" hidden></div><p id="backupStatus" class="inline" role="status" aria-live="polite" style="margin:10px 0 0"></p>';
    document.querySelector(".theme-picker").after(card);
    document.getElementById("exportWorkoutBackup").addEventListener("click",download);
    const input=document.getElementById("workoutBackupFile");
    document.getElementById("importWorkoutBackup").addEventListener("click",()=>input.click());
    input.addEventListener("change",()=>{if(input.files&&input.files[0])restore(input.files[0]);input.value=""});
    const targetsInput=document.getElementById("hybridTargetsFile");
    document.getElementById("loadHybridTargets").addEventListener("click",()=>targetsInput.click());
    targetsInput.addEventListener("change",()=>{
      loadHybridTargets(targetsInput.files[0],document.getElementById("backupStatus"));
      targetsInput.value="";
    });
  }
  return{validateData,validateBackup,makeBackup,mount};
});
