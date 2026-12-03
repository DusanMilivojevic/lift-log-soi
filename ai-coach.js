(()=>{try{
const $=s=>document.querySelector(s);
const escapeHTML=value=>String(value??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const style=document.createElement('style');style.textContent=`
#coach .coach-hero{background:linear-gradient(135deg,#263b2a,#17231d);border:1px solid #526946}
#coach .coach-plan{display:grid;gap:11px;margin-top:14px}
#coach .coach-ex{padding:15px;border:1px solid var(--line);background:var(--panel2);border-radius:14px}
#coach .coach-ex-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
#coach .coach-ex h3{margin:0 0 5px}
#coach .coach-target{font-weight:900;color:var(--lime);white-space:nowrap}
#coach .coach-why{font-size:13px;line-height:1.45;margin:8px 0 0;color:var(--muted)}
#coach .coach-tag{display:inline-block;font-size:11px;font-weight:800;padding:5px 8px;border-radius:99px;background:#29372f;color:var(--lime);margin:7px 5px 0 0}
#coach .coach-controls{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#coach .coach-controls>div{min-width:0}
#coach .coach-note{font-size:13px;line-height:1.5;color:var(--muted)}\nnav button[data-view=\"coach\"]:before{content:\"✦\"}\n#coach .coach-hero{border-radius:20px;padding:22px;background:linear-gradient(140deg,color-mix(in srgb,var(--lime) 15%,var(--panel)),var(--panel));border-color:color-mix(in srgb,var(--lime) 35%,var(--line))}\n#coach .coach-plan{gap:12px}\n#coach .coach-ex{border-radius:16px;padding:16px;box-shadow:0 5px 18px rgba(0,0,0,.10)}\n#coach .coach-ex-head{align-items:center}\n#coach .coach-target{font-size:15px;text-align:right}\n#coach .coach-ex .btn{min-height:44px}\n#coach .coach-controls select{min-height:46px}\n#coach .coach-hero .badge{flex:0 0 auto}\n@media(max-width:500px){#coach .coach-ex-head{align-items:flex-start}#coach .coach-target{font-size:14px}#coach .coach-hero{padding:18px}}
@media(max-width:500px){#coach .coach-controls{grid-template-columns:1fr}}
`;document.head.appendChild(style);
const nav=document.querySelector('nav');if(!nav||$('#coach'))return;
const button=document.createElement('button');button.dataset.view='coach';button.textContent='Coach';button.onclick=()=>window.showView('coach');nav.appendChild(button);
const view=document.createElement('section');view.id='coach';view.className='view';view.innerHTML=`<div class="sectionhead"><div class="eyebrow">Offline training intelligence</div><h1>Your coach</h1><p class="lead">A free, on-device training planner that learns from your workout log. No account, API key, subscription or internet required.</p></div><div class="card coach-hero"><div class="row"><div><div class="eyebrow">Recommended next session</div><h2 id="coachTitle" style="margin:6px 0">Building your plan…</h2></div><span class="badge">Offline</span></div><p id="coachSummary" class="lead"></p><div id="coachReason" class="coach-note" style="margin-top:12px"></div></div><div class="card" style="margin-top:14px"><h2>How are you feeling today?</h2><div class="coach-controls"><div><label for="coachEnergy">Energy</label><select id="coachEnergy"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div><div><label for="coachSoreness">Muscle soreness</label><select id="coachSoreness"><option value="low">Low / none</option><option value="moderate">Moderate</option><option value="high">High</option></select></div><div><label for="coachSoreArea">Sore muscle group</label><select id="coachSoreArea"><option value="none">No specific area</option><option value="chest">Chest</option><option value="back">Back</option><option value="shoulders">Shoulders</option><option value="arms">Arms</option><option value="legs">Legs</option><option value="core">Core</option></select></div></div><p class="coach-note" style="margin:12px 0 0">This check-in is optional and stays on this device. It helps adjust today's volume; it is not a medical assessment.</p><button class="btn" style="margin-top:13px;width:100%" id="coachRefresh">Update my workout</button></div><div class="card" style="margin-top:14px"><div class="row"><h2 style="margin:0">Today's plan</h2><span id="coachFocus" class="meta"></span></div><div id="coachPlan" class="coach-plan"></div></div><div class="card" style="margin-top:14px"><h2>Why this recommendation?</h2><div id="coachInsights" class="coach-note"></div></div><p class="coach-note" style="margin:14px 4px">This is an evidence-informed rules engine, not a generative AI model. It uses your saved logs, exercise targets, training frequency and today's check-in. It cannot know your sleep, injuries or true effort unless you record them.</p>`;
const app=document.querySelector('main.app');
const themeFooter=app.querySelector('.theme-picker');
if(themeFooter)app.insertBefore(view,themeFooter);else app.appendChild(view);
const allLogs=()=>((JSON.parse(localStorage.getItem('lift-log-soi-v2')||'{}').logs)||[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
const readinessKey='lift-log-soi-readiness-v1';
const savedReadiness=(()=>{try{return JSON.parse(localStorage.getItem(readinessKey)||'{}')}catch(_){return{}}})();
if(['normal','high','low'].includes(savedReadiness.energy))$('#coachEnergy').value=savedReadiness.energy;
if(['low','moderate','high'].includes(savedReadiness.soreness))$('#coachSoreness').value=savedReadiness.soreness;
if(['none','chest','back','shoulders','arms','legs','core'].includes(savedReadiness.soreArea))$('#coachSoreArea').value=savedReadiness.soreArea;
const historyFor=name=>allLogs().filter(l=>l.exercise===name).slice(0,5);
const engine=window.LiftLogCoachEngine;if(!engine)throw new Error("Coach engine did not load.");
function assess(ex){return engine.assessExercise(ex,historyFor(ex.name))}
function chooseWorkout(){return engine.chooseWorkout(allExercises(),allLogs(),allWorkoutNames().filter(n=>!['Abs','Stretching'].includes(n)))}
function build(){let choice=chooseWorkout();if(!choice){$('#coachTitle').textContent='Add exercises first';$('#coachSummary').textContent='Your routine is empty.';return}
const energy=$('#coachEnergy')?.value||'normal',soreness=$('#coachSoreness')?.value||'low',soreArea=$('#coachSoreArea')?.value||'none';let days=allLogs().map(l=>l.date).filter(Boolean),unique=[...new Set(days)],gap=unique.length?Math.floor((Date.now()-new Date(unique[0]+'T12:00:00').getTime())/86400000):null;
let title=choice.name,summary='A balanced session based on the least recently trained workout in your current split.';let items=choice.items.map(ex=>({ex,...assess(ex)}));let note='';if(gap!==null&&gap>=4)note='You have had '+gap+' days without a logged strength session. Ease back in rather than making up missed volume. ';
const sorePatterns={chest:/chest|pec/i,back:/back|lat|row|pulldown|pull.?up|chin.?up/i,shoulders:/shoulder|deltoid/i,arms:/biceps|triceps|curl|arm/i,legs:/leg|quad|hamstring|glute|calf|squat|lunge|deadlift/i,core:/abs|core|plank/i};
const affected=x=>soreArea!=='none'&&sorePatterns[soreArea]?.test((x.ex.workout||'')+' '+(x.ex.name||''));
const reduceVolume=(x,reason)=>({...x,sets:Math.max(1,x.sets-1),status:'Recovery-adjusted',why:reason+' '+x.why});
if(energy==='low'){items=items.map(x=>reduceVolume(x,'Low energy check-in: reduce one set today.'));note+='Low energy: one fewer set across today’s session; keep effort controlled.'}
else if(soreness==='high'&&soreArea==='none'){items=items.map(x=>reduceVolume(x,'High overall soreness: reduce one set today.'));note+='High overall soreness: one fewer set per exercise. Consider an easier session.'}
else if(soreness!=='low'&&soreArea!=='none'){const count=items.filter(affected).length;items=items.map(x=>affected(x)?reduceVolume(x,'Soreness in '+soreArea+': reduce one set for the affected muscle group.') : x);note+=count?'Only exercises matching '+soreArea+' are volume-adjusted; other muscle groups keep their normal plan.':'No exercises in this split match the selected sore area, so the plan is unchanged.'}
else if(soreness==='moderate'){note+='Moderate soreness: keep the planned volume, use controlled reps and avoid painful ranges.'}
if(energy==='high'&&soreness==='low')note+='You reported good readiness; follow the plan, but do not add extra sets just because energy is high.';
$('#coachTitle').textContent=title;$('#coachSummary').textContent=summary;$('#coachReason').textContent=note||'No readiness adjustment needed. Keep 1–3 reps in reserve on working sets and stop if you feel pain.';$('#coachFocus').textContent=items.length+' exercises';$('#coachPlan').innerHTML=items.map((x,i)=>'<article class="coach-ex"><div class="coach-ex-head"><div><h3>'+escapeHTML(x.ex.name)+'</h3><div class="meta">'+escapeHTML(x.ex.workout)+'</div></div><div class="coach-target">'+(x.weight?x.weight+' lb':'Bodyweight')+' × '+x.reps+'</div></div><span class="coach-tag">'+x.sets+' sets</span><span class="coach-tag">Rest '+(x.reps<=6?'2–3 min':'90–120 sec')+'</span><span class="coach-tag">'+escapeHTML(x.status)+'</span><p class="coach-why">'+escapeHTML(x.why)+'</p><button type="button" class="btn small" style="margin-top:10px" aria-label="Log '+escapeHTML(x.ex.name)+'" data-start="'+encodeURIComponent(x.ex.name)+'" data-weight="'+x.weight+'" data-reps="'+x.reps+'" data-sets="'+x.sets+'">Log this exercise</button></article>').join('');
let sessions=unique.length,exerciseCount=allExercises().length,historyCount=allLogs().length;$('#coachInsights').innerHTML='<p><strong>'+historyCount+'</strong> exercise logs across <strong>'+sessions+'</strong> training dates and <strong>'+exerciseCount+'</strong> exercises in your routine.</p><p>Workout order is based on which split has gone longest without a logged session. Exercise targets use recent set-by-set results. Load increases require two consecutive sessions meeting every planned working set and rep target. Warm-up sets are excluded by using the most frequent working load (heavier load wins ties); bodyweight movements progress through reps first. A missed target means repeat or reduce, not force a jump.</p><p>Strength and muscle endurance are combined by keeping your existing rep ranges, using heavier lower-rep work where your routine already calls for it, and moderate-to-higher reps for accessory movements. Rest periods are longer for lower-rep sets.</p>';
}
function saveReadiness(){localStorage.setItem(readinessKey,JSON.stringify({energy:$('#coachEnergy').value,soreness:$('#coachSoreness').value,soreArea:$('#coachSoreArea').value,updatedAt:new Date().toISOString()}));build()}
$('#coachRefresh').addEventListener('click',build);$('#coachEnergy').addEventListener('change',saveReadiness);$('#coachSoreness').addEventListener('change',saveReadiness);$('#coachSoreArea').addEventListener('change',saveReadiness);
$('#coachPlan').addEventListener('click',e=>{const b=e.target.closest('[data-start]');if(!b)return;const name=decodeURIComponent(b.dataset.start);window.prefillLog(name);const rows=[...document.querySelectorAll('#sets .set')];const weight=Number(b.dataset.weight),reps=Number(b.dataset.reps),sets=Number(b.dataset.sets);while(rows.length<sets){addSet();rows.push(document.querySelector('#sets .set:last-child'))}while(rows.length>sets){rows.pop().remove()}rows.forEach(row=>{const fields=row.querySelectorAll('.wheel-field');[[weight,0],[reps,1]].forEach(([value,index])=>{const f=fields[index],input=f.querySelector('input'),wheel=f.querySelector('.wheel');if(input&&wheel)setWheelValue(wheel,input,value)})});renumberSets();});
const oldShow=window.showView;
window.showView=function(id){
  if(typeof oldShow==='function')oldShow(id);
  else { document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id===id)); document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('active',x.dataset.view===id)); }
  const footer=document.querySelector('.theme-picker');
  if(footer)footer.style.display=id==='coach'?'none':'';
  if(id==='coach'){build();window.scrollTo({top:0,behavior:'instant'});}
};
build();
}catch(err){
  let view=document.getElementById('coach');
  if(!view){view=document.createElement('section');view.id='coach';view.className='view';const app=document.querySelector('main.app')||document.body;const footer=app.querySelector('.theme-picker');if(footer)app.insertBefore(view,footer);else app.appendChild(view);}
  view.innerHTML='<div class="card"><h1>Coach is temporarily unavailable</h1><p class="lead">Your workout log is safe. Return to another tab and try again, or reload the app if the problem continues.</p></div>';
  const nav=document.querySelector('nav');if(nav&&!nav.querySelector('[data-view="coach"]')){const b=document.createElement('button');b.dataset.view='coach';b.textContent='Coach';b.onclick=()=>window.showView('coach');nav.appendChild(b);}
}
})();