import {create,tick,action} from './sim.js';
import {spawn,field,lenses} from './field.js';
import {region} from './world.js';
import {distance,target,depot} from './map.js';
import {save,read,unlock,chime} from './services.js';
import {hud,$,invalidate,toast} from './hud.js';
import {display,modes,diffs,climates} from './menus.js';
import {illustrate} from './guide.js';

const g={s:create(),slot:1,player:spawn(),speed:1,paused:false,menu:'',cam:0,dest:0,selected:0,keys:{},hold:false,
  throttle:.65,quality:1,climate:'auto',weather:'clear',vol:.36,damage:false,topic:0,toast,open,intro:true,started:false};
let music=null,autotime=0,uiTime=0,last=0,needsSave=false,renderOnce=true,locked=false,hasWarning=false;
const persist=async(notify=false)=>{
 const {s,slot,player,quality,climate,vol,damage,dest}=g;
 const ok=await save({s,slot,player,quality,climate,vol,damage,dest});
 if(!ok&&!hasWarning){toast('Saving unavailable. Allow site storage to keep this company.');hasWarning=true}
 if(ok&&notify)toast('Saved to company slot '+slot);
 g.slots[slot-1]={s,slot,player,quality,climate,vol,damage,dest,time:Date.now()};
 return ok
}
function sync(){
 const p=g.player,i=region(p.x,p.z);
 g.depot=distance(p,depot(i))<28?i:null;
 g.q=g.s.sites.find(a=>distance(a,p)<24);
 if(g.s.cargo)g.dest=depot(i).id;
 if(g.cam===7&&!g.q)g.field.lens(0)
}
function restore(v){
 const {s,slot,player,quality,climate,vol,damage,dest}=v;
 Object.assign(g,{s,slot,player,quality,climate,vol,damage,dest,selected:dest,intro:false,started:true,speed:1,paused:false});
 // JSON snapshots preserve values but lose references. Rejoin the known zones.
 for(const q of s.sites){
   if(q.oil)q.oil=q.layers.find(l=>l.top===q.oil.top)||q.oil;
   q.found=q.found.map(l=>q.layers.find(a=>a.top===l.top)||l);
   q.rpm=0;q.load=0
 }
 player.speed=0;g.field?.start();sync();
 if(g.q&&!['open','held'].includes(g.q.status))g.field?.lens(2);
 if(!s.xp&&!s.rigId&&g.q?.id===0)g.intro=true;
 if(s.day===.7&&s.sites[0].status==='open'&&distance(player,spawn())<.1){g.intro=true;g.started=false}
 invalidate();renderOnce=true
}
g.slots=await Promise.all([1,2,3].map(read));
const recent=g.slots.filter(Boolean).sort((a,b)=>b.time-a.time)[0];
g.field=await field(g);if(recent)restore(recent);
sync();
function stopInput(){g.hold=false;g.keys={}}
function open(m){
 const prev=g.menu;stopInput();g.menu=m;$('sheet').hidden=!m;$('timeBar').hidden=true;
 if(!m){$('dialog').innerHTML='';invalidate();renderOnce=true;uiTime=1;return}
 if(m==='map'&&prev!=='map')g.selected=g.dest;
 if(m==='site'&&(!prev||prev==='guide')&&g.q)g.selected=g.q.id;
 if(m==='pumps'&&g.q)g.selected=g.q.id;
 if(m==='new'&&g.newSlot==null)g.newSlot=Math.max(0,g.slots.findIndex(v=>!v));
 const top=prev===m?document.querySelector('.content')?.scrollTop:0;
 display(g);if(top)document.querySelector('.content').scrollTop=top;
 renderOnce=true;
}
function travel(id){
 const p=target(g.s,id);
 if(g.s.cargo)return toast('Drive the tanker to the depot to complete delivery.');
 if(g.s.mode!=='sandbox'&&(!p.owner||p.rival))return toast('Fast travel is available for your properties.');
 const type=g.player.type;g.player=spawn();g.player.type=type;
 Object.assign(g.player,{x:p.x-5,z:p.z+7,yaw:0});Object.assign(g.player.car,{x:p.x-5,z:p.z+7,yaw:0});
 g.dest=id;g.field.lens(0);sync();open('');g.started=true;toast('Arrived at '+p.name)
}
function operate(verb,arg){
 const s=g.s,q=g.menu?target(s,g.selected):g.q,id=q?.id??0;
 if(['rig','survey','pump','load','deeper','finish'].includes(verb)&&(!g.q||g.q.id!==id))return toast('Visit the pad to do this.');
 if(verb==='deliver'&&(g.depot==null||!g.player.driving))return toast('Drive the tanker into the depot.');
 if(verb==='load'&&(!g.player.driving||Math.abs(g.player.speed)>1))return toast('Park your vehicle at this pad to load oil.');
 if(verb==='rig'&&(distance(g.player.car,q)>25||Math.abs(g.player.speed)>1))return toast('Park the truck within 25 m of the pad first.');
 if(verb==='loan'||arg==='part')arg=+$('amount').value;
 if(['repay','skip','acquire'].includes(verb)&&arg!==undefined)arg=+arg;
 if(verb==='retire'&&!confirm('Retire this well permanently and restore the site?'))return;
 if(verb==='release'&&!confirm('Release drilling rights at this property?'))return;
 const before=q?.status,sold=s.sold,cargo=s.cargo,msg=action(s,verb,id,arg);
 toast(msg);invalidate();uiTime=1;renderOnce=true;needsSave=true;
 if(verb==='survey'&&q.survey){chime();g.dest=id}
 if(verb==='rig'&&q.status==='setup'||verb==='pump'&&q.status==='installing'){
  g.player.speed=0;
  if(Math.abs(g.player.car.x-q.x)<8&&g.player.car.z<q.z+6&&g.player.car.z>q.z-12){
    Object.assign(g.player.car,{x:q.x-7,z:q.z+8,yaw:-1.8});
    if(g.player.driving)Object.assign(g.player,g.player.car)
  }
  g.started=true;g.paused=false;g.speed=1;g.field.lens(2);g.dest=id;
 }
 if(verb==='load'&&!cargo&&s.cargo){g.player.type='tanker';g.field.lens(0);g.started=true}
 if(verb==='deliver'&&cargo&&!s.cargo){g.dest=id>=0?id:0;g.player.type='pickup';chime()}
 if(verb==='sell'&&s.sold>sold){chime();if(!q.pipeline&&g.q===q)g.field.haul(q)}
 if(verb==='pack'||verb==='retire')g.field.lens(0);
 if(before==='open'&&q.status==='held'){g.dest=id;chime()}
 if(verb==='service'&&q.service)g.paused=false;
 if(verb==='skip')g.started=true;
 if(g.menu){
  const leave=['rig','pump','deeper','load','pack','finish','retire','release'].includes(verb)&&
    (before!==q?.status||cargo!==s.cargo||verb==='release')||before==='open'&&q.status==='held'||verb==='service'&&q.service;
  open(leave?'':g.menu)
 }
 if(verb==='skip')$('timeBar').hidden=true;
}
async function command(value){
 if(!value||locked)return;
 const [a,b,c]=value.split(':'),index=Number(b);
 const {s,player:p}=g;
 if(a!=='clock')$('timeBar').hidden=true;
 if(a==='do')return operate(b,c);
 if(a==='close')return open('');
 if(a==='pause'){g.paused=!g.paused;g.started=true;stopInput();return}
 if(a==='clock'){$('timeBar').hidden=!$('timeBar').hidden;return}
 if(a==='speed'){g.speed=index;g.started=true;g.paused=false;return}
 if(a==='speedBuild'){s.fastBuild=!s.fastBuild;invalidate();return}
 if(a==='camera'||a==='lens'||a==='cut'){
  const n=a==='camera'?(g.cam+1)%(g.q?8:7):a==='cut'?g.cam===7?2:7:index;
  if(n===7&&!g.q)return toast('Approach a property to see its rock layers.');
  g.field.lens(n);open('');toast(lenses[n]);return
 }
 if(a==='photo'){open('');$('hud').hidden=!$('hud').hidden;if($('hud').hidden)toast('Press H or Esc to restore controls');return}
 if(a==='vehicle'){g.field.toggleVehicle();sync();return}
 if(a==='recover'){
  if(s.cargo)return toast('Unload the tanker before relocating.');
  const q=s.sites.reduce((a,b)=>distance(a,p)<distance(b,p)?a:b);
  Object.assign(p,{x:q.x-6,z:q.z+10,speed:0,driving:true,yaw:0,damage:0});Object.assign(p.car,{x:p.x,z:p.z,yaw:0});
  g.field.lens(0);open('');sync();return
 }
 if(a==='truck'){
  if(s.cargo||Math.abs(p.speed)>1||!p.driving||!g.q&&g.depot==null)return toast('Park an empty vehicle at a property or depot.');
  p.type=b;open('');g.field.lens(0);return
 }
 if(a==='topic'){g.topic=index;open('guide');return}
 if(a==='region'){g.selected=index*6;open('map');return}
 if(a==='way'){g.dest=index;open('');toast('Waypoint set · '+target(s,index).name);return}
 if(a==='inspect'){g.selected=index;open('site');return}
 if(a==='travel')return travel(index);
 if(a==='save')return persist(true);
 if(a==='renderer'){
   if(!g.field.gpu&&!navigator.gpu)return toast('WebGPU is unavailable in this browser.');
   if(await persist())location.search=g.field.gpu?'':'gpu=1';return
 }
 if(a==='full'){try{await(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}catch{toast('Fullscreen access is unavailable.')}return}
 if(a==='stopMusic'){music?.pause();return}
 if(a==='new')g.newSlot=b==null?Math.max(0,g.slots.findIndex(v=>!v)):index;
 if(a==='load'||a==='start'){
   const i=a==='load'?index:+$('newSlot').value;
   if(a==='start'&&g.slots[i]&&!confirm('Replace the existing company in slot '+(i+1)+'?'))return;
   locked=true;
   try{
    if(i!==g.slot-1)await persist();
    const v=a==='load'?g.slots[i]:{slot:i+1,s:create(+$('seed').value,modes[+$('mode').value],diffs[+$('difficulty').value]),quality:g.quality,player:spawn(),dest:0,vol:g.vol,climate:g.climate,damage:g.damage};
    restore(structuredClone(v));open('');await persist();toast('Company '+(i+1)+' · '+g.s.goal)
   }finally{locked=false}
   return
 }
 if(a==='site'&&!g.menu)g.selected=g.q?.id??g.dest;
 open(a)
}
document.addEventListener('change',e=>{
 const el=e.target,v=el.value;
 if(el.id==='quality')g.quality=+v;
 if(el.id==='volume')g.vol=+v/100;
 if(el.id==='weather')g.climate=climates[+v];
 if(el.id==='damage')g.damage=el.checked;
 if(el.id==='tax')g.s.tax=el.checked;
 if(el.id==='fast')g.s.fastBuild=el.checked;
 if(el.id==='music'&&el.files[0]){
   if(music){music.pause();URL.revokeObjectURL(music.src)}
   music=new Audio(URL.createObjectURL(el.files[0]));music.volume=.35;music.loop=true;music.play().catch(()=>toast('Could not play this audio file.'))
 }
 renderOnce=true;needsSave=true;
});
document.addEventListener('pointerdown',e=>{
 unlock();
 const k=e.target.dataset.key;
 if(k){g.keys[k]=true;e.target.setPointerCapture(e.pointerId)}
 if(!e.target.closest('#timeBar,[data-a="clock"]'))$('timeBar').hidden=true
});
document.addEventListener('lostpointercapture',e=>{if(e.target.dataset?.key)g.keys[e.target.dataset.key]=false});
document.addEventListener('pointerup',()=>g.hold=false);
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(b){b.blur();command(b.dataset.a)}
 if(e.target===$('sheet'))open('')
});
const keys={KeyM:'map',KeyB:'overview',KeyG:'guide',KeyV:'views',KeyC:'camera',KeyH:'photo',KeyE:'vehicle',KeyP:'pause',KeyX:'cut'};
addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey)return;
 unlock();
 const k=e.code;
 if(k==='Escape'){
  if($('hud').hidden)$('hud').hidden=false;else if(!$('timeBar').hidden)$('timeBar').hidden=true;else open(g.menu?'':'settings');return
 }
 if(g.menu){if(!e.repeat&&keys[k]===g.menu&&e.target.tagName==='BODY')open('');return}
 if(['Space','ArrowUp','ArrowDown'].includes(k))e.preventDefault();
 g.keys[k]=true;
 if(k==='ArrowUp'||k==='ArrowDown'){g.throttle=Math.min(1,Math.max(.05,g.throttle+(k==='ArrowUp'?.03:-.03)));return}
 if(e.repeat)return;
 if(k==='KeyF')command(g.primary);else if(keys[k])command(keys[k])
});
addEventListener('keyup',e=>g.keys[e.code]=false);
addEventListener('blur',stopInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopInput();persist()}last=performance.now()});
addEventListener('pagehide',()=>persist());
if(matchMedia('(pointer: coarse)').matches){
 $('wheel').hidden=false;$('wheel').innerHTML=['A','W','S','D'].map((v,i)=>`<button data-key="Key${v}">${['◀','▲','▼','▶'][i]}</button>`).join('')
}
function frame(now){
 const dt=Math.min(.2,Math.max(.001,(now-(last||now-16))/1000));last=now;
 if(document.hidden){requestAnimationFrame(frame);return}
 if(g.menu==='guide')illustrate(dt,g.topic);
 const run=!g.paused&&!g.menu;
 if(run)g.field.movement(dt);
 sync();
 const {s,q}=g,drill=!!(run&&(g.keys.Space||g.hold)&&q?.status==='drilling'&&Math.abs(g.player.speed)<1);
 if(run&&g.started){
   const was=q?.status,prev=s.sold,win=s.won;
   const msg=tick(s,dt,g.speed,{id:q?.id,drill,throttle:g.throttle});
   if(msg)toast(msg);
   if(q&&was!==q.status){
    needsSave=true;invalidate();uiTime=1;stopInput();
    if(q.status==='strike'){chime(true);if(g.cam!==7)g.field.lens(5)}
    if(q.status==='producing'){chime();g.field.lens(2)}
   }
   if(q?.auto&&!q.pipeline&&s.sold>prev)g.field.haul(q);
   if(!win&&s.won){chime(true);toast('Goal reached! Keep building your company.')}
 }
 g.weather=g.climate==='auto'?(region(g.player.x,g.player.z)===5?'snow':s.storm>1?'dust':['clear','clouds','clear','wind','rain','clear','fog'][Math.floor(s.day/2)%7]):g.climate;
 if(!g.menu||renderOnce){
  g.field.draw(dt,run?dt:0,q);renderOnce=false
 }
 uiTime+=dt;
 if(uiTime>.075&&!g.menu){hud(g,q);uiTime=0}
 if(!g.menu&&g.started)autotime+=dt;
 if(autotime>=10||needsSave){autotime=0;needsSave=false;persist()}
 $('loading').hidden=true;
 requestAnimationFrame(frame)
}
hud(g,g.q);frame(performance.now());
