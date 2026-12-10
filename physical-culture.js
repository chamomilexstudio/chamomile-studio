(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const key = 'chamomile-physical-culture-v2', legacy = 'chamomile-physical-culture-v1';
  const status = $('status'), form = $('session'), list = $('log');
  const catalogue = {
    'Gymnastics rings': ['Pull-up', 'Chin-up', 'Ring row', 'Ring push-up', 'Ring dip', 'Assisted pull-up-to-dip transition', 'Support hold', 'Hang', 'Knee raise'],
    'Sandbag & bodyweight': ['Bear-hug carry', 'Front carry', 'Shoulder carry', 'Sandbag squat', 'Split squat', 'Lunge', 'Deadlift / hinge', 'Ground-to-shoulder lift', 'Step-up', 'Sandbag drag', 'Controlled clean', 'Squat-to-press technique', 'Push-up'],
    'Endurance': ['Easy run', 'Walk / hike', 'Swim', 'Swim technique', 'Stairs / hills', 'Controlled interval'],
    'Mobility & recovery': ['Shoulder mobility', 'Hip mobility', 'Ankle mobility', 'Balance / coordination', 'Gentle floor mobility', 'Active recovery', 'Rest'],
    'Stretching & gentle yoga': ['Shoulder circles', 'Cat–cow', 'Spinal rotation / knee rolls', 'Hip circles', 'Ankle rocks', 'Doorway chest stretch', 'Cross-body shoulder stretch', 'Hip flexor stretch', 'Hamstring stretch', 'Wall calf stretch', 'Child’s pose / supported reach', 'Supine figure-four', 'Quiet breathing / rest'],
    'Cycling': ['Road ride', 'Gravel / trail ride', 'Hill ride', 'Commute ride', 'Indoor / trainer ride'],
    'Judo & grappling': ['Ukemi (breakfalls)', 'Nage-waza (throws)', 'Ne-waza (groundwork)', 'Uchikomi (entry repetitions)', 'Nage-komi (throwing practice)', 'Kumi-kata (gripping)', 'Randori (free practice)', 'Technique drilling'],
    'Qigong, tai chi & balance': ['Qigong standing practice', 'Baduanjin (eight pieces of brocade)', 'Tai chi form', 'Tai chi push hands', 'Single-leg balance', 'Balance walk / beam', 'Coordination practice'],
    'Other': ['Other movement']
  };
  for (const [label, names] of Object.entries(catalogue)) {
    const group = document.createElement('optgroup'); group.label = label;
    for (const name of names) group.append(new Option(name, name));
    $('exercise').append(group);
  }
  const validNames = new Set(Object.values(catalogue).flat());
  const validKinds = new Set([...$('kind').options].map(o=>o.value).concat(['Easy walk','Movement practice']));
  const dateToday = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  $('date').value=dateToday();
  let entries=[], draft=[];
  function validEntry(x) {
    return x && typeof x.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && validKinds.has(x.kind);
  }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem(legacy) ?? '[]');
    if (!Array.isArray(raw)) throw Error('Bad log');
    entries=raw.filter(validEntry).map(x=>({date:x.date,kind:x.kind,movements:Array.isArray(x.movements)?x.movements.filter(m=>m&&validNames.has(m.name)).map(m=>({name:m.name,sets:m.sets,reps:m.reps,load:m.load,minutes:m.minutes,distance:typeof m.distance==='string'?m.distance.slice(0,40):''})):[],effort:typeof x.effort==='string'?x.effort:'',notes:typeof x.notes==='string'?x.notes.slice(0,500):'',...(typeof x.revisit==='string'&&x.revisit.trim()?{revisit:x.revisit.slice(0,300)}:{})}));
  } catch { status.textContent='Local records could not be read.'; }
  const detail=m=>[m.sets?m.sets+' sets':'',m.reps?m.reps+' reps/set':'',m.load!==''&&m.load!=null?m.load+' lb':'',m.minutes?m.minutes+' min':'',m.distance||''].filter(Boolean).join(' · ');
  function renderDraft() {
    $('exercise-list').replaceChildren();
    draft.forEach((m,i)=>{
      const li=document.createElement('li'), row=document.createElement('div'), info=document.createElement('div'), remove=document.createElement('button');
      row.className='exercise-row'; info.textContent=m.name;
      if(detail(m)){const span=document.createElement('span');span.className='entry-detail';span.textContent=detail(m);info.append(span);}
      remove.type='button';remove.className='training-button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+m.name);remove.addEventListener('click',()=>{draft.splice(i,1);renderDraft();$('add-exercise').focus();});
      row.append(info,remove);li.append(row);$('exercise-list').append(li);
    });
    $('clear-draft').disabled=!draft.length;
  }
  function renderLog() {
    list.replaceChildren();
    for(const x of entries.slice().reverse()) {
      const li=document.createElement('li'), title=document.createElement('strong');title.textContent=x.date+' — '+x.kind;li.append(title);
      if(x.effort){const span=document.createElement('span');span.className='entry-detail';span.textContent='Effort: '+x.effort;li.append(span);}
      for(const m of x.movements||[]){const span=document.createElement('span');span.className='entry-detail';span.textContent=m.name+(detail(m)?' · '+detail(m):'');li.append(span);}
      if(x.revisit){const span=document.createElement('span');span.className='entry-detail';span.textContent='To revisit: '+x.revisit;li.append(span);}
      if(x.notes){const note=document.createElement('p');note.textContent=x.notes;li.append(note);}
      list.append(li);
    }
    if(!entries.length)list.append(Object.assign(document.createElement('li'),{textContent:'No sessions recorded.'}));
    $('export-log').disabled=!entries.length;$('clear').disabled=!entries.length;
  }
  function save(next) {
    try { localStorage.setItem(key,JSON.stringify(next));entries=next;renderLog();status.textContent='Saved on this browser.';return true; }
    catch {status.textContent='Storage unavailable; nothing was saved.';return false;}
  }
  const templates={rings:['Rings / strength','Pull-up'],sandbag:['Sandbag / loaded work','Bear-hug carry'],fire:['Firefighter conditioning','Step-up'],swim:['Swimming','Swim'],run:['Running / aerobic','Easy run'],mobility:['Mobility / movement','Gentle floor mobility'],stretching:['Stretching / yoga','Cat–cow'],cycling:['Cycling','Road ride'],judo:['Judo / grappling','Ukemi (breakfalls)'],qigong:['Qigong / tai chi','Qigong standing practice']};
  // Techniques to revisit belongs to judo and grappling sessions; hide it otherwise.
  const syncRevisit=()=>{const judo=$('kind').value==='Judo / grappling';$('revisit-field').hidden=!judo;};
  $('kind').addEventListener('change',syncRevisit);
  for(const button of document.querySelectorAll('[data-template]'))button.addEventListener('click',()=>{
    const [kind,name]=templates[button.dataset.template];$('kind').value=kind;$('exercise').value=name;syncRevisit();$('exercise').focus();status.textContent='Focus selected. Add the movements you complete.';
  });
  const inputs=['sets','reps','load','minutes','distance'];
  $('add-exercise').addEventListener('click',()=>{
    for(const id of inputs)if(!$(id).reportValidity())return;
    if(draft.length>=100){status.textContent='Session limit reached.';return;}
    const m={name:$('exercise').value};for(const id of inputs)m[id]=$(id).value.trim();
    draft.push(m);for(const id of inputs)$(id).value='';renderDraft();status.textContent='Movement added to this session.';
  });
  $('clear-draft').addEventListener('click',()=>{if(confirm('Clear the current draft movements?')){draft=[];renderDraft();}});
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(inputs.some(id=>$(id).value.trim())){status.textContent='Add the movement before saving, or clear its fields.';$('add-exercise').focus();return;}
    const revisit=$('kind').value==='Judo / grappling'?$('revisit').value.trim():'';
    if(save([...entries,{date:$('date').value,kind:$('kind').value,movements:draft.slice(),effort:$('effort').value,notes:$('notes').value.trim(),...(revisit?{revisit}:{})}])){
      draft=[];renderDraft();$('notes').value='';$('revisit').value='';$('effort').value='';$('date').value=dateToday();
    }
  });
  $('clear').addEventListener('click',()=>{if(confirm('Clear all local training records? Export a copy first if you want to keep them.'))save([]);});
  $('export-log').addEventListener('click',()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(entries,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='physical-culture-'+dateToday()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  syncRevisit();renderDraft();renderLog();
  // Timer uses absolute deadlines rather than counting callbacks.
  let running=false,paused=false,handle=null,phase='ready',round=1,total=1,work=30,rest=60,remaining=30000,deadline=0;
  const timerFields=['work-seconds','rest-seconds','rounds'];
  const format=ms=>{const n=Math.max(0,Math.ceil(ms/1000));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');};
  function renderTimer() {
    $('timer-display').textContent=format(remaining);
    const label=phase==='ready'?'Ready':phase==='done'?'Complete':(phase==='work'?'Work':'Rest')+' · '+round+' / '+total+(paused?' · paused':'');
    if($('timer-phase').textContent!==label)$('timer-phase').textContent=label;
    $('timer-start').disabled=running;$('timer-start').textContent=paused?'Resume':'Start';$('timer-pause').disabled=!running;
    for(const id of timerFields)$(id).disabled=running||paused;
  }
  function stopTick(){if(handle!==null){clearInterval(handle);handle=null;}running=false;}
  function tick(){
    const now=Date.now();
    while(running&&now>=deadline){
      if(phase==='work'&&round===total){stopTick();phase='done';remaining=0;break;}
      if(phase==='work'){phase='rest';deadline+=rest*1000;}
      else {round++;phase='work';deadline+=work*1000;}
    }
    if(running)remaining=Math.max(0,deadline-now);
    renderTimer();
  }
  function readSettings(){for(const id of timerFields)if(!$(id).reportValidity()||!$(id).value)return false;work=Number($('work-seconds').value);rest=Number($('rest-seconds').value);total=Number($('rounds').value);return true;}
  $('timer-start').addEventListener('click',()=>{
    if(running)return;
    if(!paused){if(!readSettings())return;round=1;phase='work';remaining=work*1000;}
    paused=false;running=true;deadline=Date.now()+remaining;handle=setInterval(tick,200);tick();
  });
  $('timer-pause').addEventListener('click',()=>{if(!running)return;tick();if(!running)return;stopTick();paused=true;renderTimer();});
  $('timer-reset').addEventListener('click',()=>{stopTick();paused=false;phase='ready';round=1;remaining=(Number($('work-seconds').value)||30)*1000;renderTimer();});
  for(const id of timerFields)$(id).addEventListener('input',()=>{if(!running&&!paused){phase='ready';remaining=(Number($('work-seconds').value)||30)*1000;renderTimer();}});
  renderTimer();
})();
