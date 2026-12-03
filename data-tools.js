(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.LiftLogDataTools=api;
  if(typeof document!=="undefined")api.mount();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const DATA_KEY="lift-log-soi-v2",THEME_KEY="lift-log-soi-theme",TIMER_KEY="lift-log-soi-stopwatch-v1";
  function isObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value)}
  function validateData(data){
    if(!isObject(data)||!Array.isArray(data.logs)||!Array.isArray(data.custom)||!Array.isArray(data.checks))return{ok:false,error:"Backup data is incomplete or has an unsupported format."};
    for(const log of data.logs){
      if(!isObject(log)||typeof log.exercise!=="string"||!Array.isArray(log.sets)||!log.sets.every(s=>isObject(s)&&Number.isFinite(Number(s.weight))&&Number.isFinite(Number(s.reps))))return{ok:false,error:"A workout entry is invalid. Nothing was imported."};
    }
    if(!data.custom.every(x=>isObject(x)&&typeof x.name==="string"&&typeof x.workout==="string"))return{ok:false,error:"A custom exercise entry is invalid. Nothing was imported."};
    if(!data.checks.every(x=>isObject(x)&&typeof x.type==="string"&&typeof x.date==="string"))return{ok:false,error:"A check-in entry is invalid. Nothing was imported."};
    if(data.exerciseOverrides!==undefined&&!isObject(data.exerciseOverrides))return{ok:false,error:"Exercise settings in this backup are invalid."};
    return{ok:true,data:{logs:data.logs,custom:data.custom,checks:data.checks,exerciseOverrides:isObject(data.exerciseOverrides)?data.exerciseOverrides:{}}};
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
    const status=document.getElementById("backupStatus"),reader=new FileReader();
    reader.onerror=()=>{if(status)status.textContent="Could not read that file."};
    reader.onload=()=>{
      let parsed;try{parsed=JSON.parse(String(reader.result))}catch(_){if(status)status.textContent="That file is not valid JSON.";return}
      const checked=validateBackup(parsed);if(!checked.ok){if(status)status.textContent=checked.error;return}
      const count=checked.backup.data.logs.length;
      if(!confirm("Restore "+count+" exercise logs from this backup? This replaces the workout data currently on this device. Export your current data first if you want to keep it."))return;
      localStorage.setItem(DATA_KEY,JSON.stringify(checked.backup.data));
      if(["forest","ocean","sunset","purple"].includes(checked.backup.theme))localStorage.setItem(THEME_KEY,checked.backup.theme);
      if(checked.backup.timer)localStorage.setItem(TIMER_KEY,JSON.stringify(checked.backup.timer));else localStorage.removeItem(TIMER_KEY);
      location.reload();
    };
    reader.readAsText(file);
  }
  function mount(){
    if(!document.querySelector(".theme-picker")||document.getElementById("dataBackupCard"))return;
    const card=document.createElement("section");card.id="dataBackupCard";card.className="card";card.style.cssText="margin-top:14px";
    card.innerHTML='<div class="eyebrow">Your training data</div><h2 style="margin:6px 0">Backup & restore</h2><p class="inline">Your workout history is stored in this browser. Export a backup regularly, especially before changing phones or browsers.</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><button type="button" class="btn" id="exportWorkoutBackup">Export backup</button><button type="button" class="btn alt" id="importWorkoutBackup">Restore backup</button><input type="file" id="workoutBackupFile" accept="application/json,.json" hidden></div><p id="backupStatus" class="inline" role="status" aria-live="polite" style="margin:10px 0 0"></p>';
    document.querySelector(".theme-picker").after(card);
    document.getElementById("exportWorkoutBackup").addEventListener("click",download);
    const input=document.getElementById("workoutBackupFile");
    document.getElementById("importWorkoutBackup").addEventListener("click",()=>input.click());
    input.addEventListener("change",()=>{if(input.files&&input.files[0])restore(input.files[0]);input.value=""});
  }
  return{validateData,validateBackup,makeBackup,mount};
});
