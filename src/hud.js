import {layer,limit,estimate,REGIONS} from './sim.js'
import {drawMap,distance,depot,target,compass} from './map.js'
import {region} from './world.js'
import {lenses} from './field.js'
export const $=id=>document.getElementById(id);
export const money=v=>(v<0?'−':'')+'$'+Math.round(Math.abs(v)).toLocaleString('en-US');
export const button=(a,v,c='')=>`<button data-a="${a}" class="${c}">${v}</button>`;
export const cap=t=>t[0].toUpperCase()+t.slice(1);
export const bar=(n,color='var(--gold)')=>`<div class="progress"><i style="width:${Math.min(Math.max(n,0),100)}%;background:${color}"></i></div>`;
const key=(k,t)=>`<kbd>${k}</kbd> ${t}`;
const icon=(sym)=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${sym}</svg>`;
const settings=icon('<circle cx="12" cy="12" r="3"/><path d="M9.5 2h5l.6 2.6 2 .9 2.4-1.1 2.6 4.1-2.1 2v3l2.1 2-2.6 4.1-2.4-1.1-2 .9-.6 2.6h-5l-.6-2.6-2-.9-2.4 1.1-2.6-4.1 2.1-2v-3l-2.1-2 2.6-4.1 2.4 1.1 2-.9z"/>')
const pause=icon('<path d="M8 5v14m8-14v14" stroke-width="4"/>'),play=icon('<path d="M6 4v16l14-8z" fill="currentColor"/>')
let signature='',taskKey='',lastPause=null,lastControl='',toastTimer;
export function toast(msg){
 if(!msg)return;
 clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').classList.add('show');
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3250)
}
function objective(g,q,dest){
 const {s,player:p}=g,near=g.depot!=null;
 if(s.cargo)return [6,'Personal delivery',near?'Sell your cargo':'Reach a delivery depot',s.cargo.toFixed(1)+' bbl on board. '+(near?'Transfer the load for payment.':'Follow the amber marker to the blue square. Freight costs $0.45 per barrel.'),near?'do:deliver':'map',near?'Deliver load':'Open route map'];
 if(near)return [0,'Company depot','Fleet yard','Choose a work vehicle or locate another property.','fleet','Open garage',['map','Map']];
 if(!q)return [0,'Navigation',dest.name,Math.round(distance(p,dest))+' m away · Follow the amber waypoint. Stop within 24 m to work at the pad.','map','Open survey map'];
 if(q.exhausted)return [6,'Site restored',q.name,'Production has ended. Pick a new prospect to continue.','map','Find prospect',['site','Property']];
 switch(q.status){
  case 'open':
   if(q.rival)return [1,'Competitor claim',q.owner,'This property is under rival control. Review the offer or find another prospect.','site','View property',['map','Map']];
   if(!q.survey)return [1,'Exploration','Survey the land',`${q.name} · ${q.acres} acres. Test the rock for signs of a reservoir before you commit to a lease.`,'do:survey','Run survey  ·  $150'];
   return [2,'Survey complete','Secure drilling rights',estimate(s,q)+'. A lease costs '+money(q.lease)+' and carries a 15% royalty.','site','Compare rights',['map','Other sites']];
  case 'held':
   if(s.rigId>=0)return [3,'Rig in use','Retrieve your rig','The rig is deployed at '+s.sites[s.rigId].name+'. Pack it or install a pump there.','wells','Manage wells'];
   return [3,'Site secured','Bring in the rig','The survey marker fixes the hole location. Deploy your portable rig and watch the mast rise.','do:rig','Deploy rig  ·  $1,200',['site','Property']];
  case 'setup':case 'installing':return [q.pump?5:3,'Construction',q.pump?'Installing production':'Assembling the rig','',null,null];
  case 'drilling':return [4,'Manual drilling','Operate the rig','',null,null];
  case 'dry':return [4,'Depth limit',q.oil?'Known oil zone':'No oil at this depth',estimate(s,q),q.oil?'do:finish':q.depth<limit(s)?'do:deeper':'equipment',q.oil?'Return to strike':q.depth<limit(s)?'Drill deeper':'Upgrade rig',['site','Well log','do:pack','Pack rig']];
  case 'strike':return [5,'Oil discovery','Oil at '+Math.round(q.oil.top)+' m',estimate(s,q)+'.','pumps','Choose a pump',['do:deeper','Go deeper','cut','Cutaway']];
  case 'producing':{
   const msg=q.spill?'Leak detected':q.service?'Servicing pump':!q.condition?'Broken pump':q.paused?'Pump paused':!q.oil.remaining?'Depleted':q.tank>=q.capacity?'Storage full':q.rate.toFixed(1)+' bbl/day';
   return [6,'Production',msg,'',q.spill||q.service||!q.condition||q.paused||q.auto?'site':'do:sell',q.spill||q.service||!q.condition||q.paused||q.auto?'Manage well':q.pipeline?'Sell via pipeline':'Sell via tanker',['site','Well controls','map','Next site']]
  }
 }
}
function panel(g,q,dest){
 const o=objective(g,q,dest),[i,kind,title,text,action,label,extra]=o;
 g.primary=action;const drilling=kind==='Manual drilling',building=kind==='Construction',production=kind==='Production';
 const id=[q?.id,i,kind,action,label,q?.service>0,extra,g.cam,g.paused,g.s.seed,g.s.cash<0,q?.oil?.top].join();
 if(taskKey!==id){
   taskKey=id;
   const more=x=>`<div class="more">${x.map((v,i)=>i%2?'':button(v,x[i+1])).join('')}</div>`;
   let mid='';
   if(drilling)mid=`<p id="tips"></p><div class="pair"><small>Throttle &nbsp; ↑ ↓</small><b id="power"></b></div><div class="throttle"><input type="range" min="5" max="100" value="${Math.round(g.throttle*100)}" id="throttle" aria-label="Rig throttle"><i class="ideal" id="ideal"></i></div>
   <button id="hold" class="primary">${key('Space','Hold to drill')}</button>${more(['cut',g.cam===7?'Surface':'Cutaway','do:service','Service $650','site','Well log'])}`;
   else if(building)mid=`<p id="progressText"></p><div id="progress"></div>${button('speedBuild',g.s.fastBuild?'Normal build speed':'Speed up build','primary')}`;
   else mid=`<p id="instructions"></p>${production?'<div id="tank"></div>':''}${button(action,key('F',label),'primary')}${extra?more(extra):''}`;
   $('task').innerHTML=`<div class="bar"><span class="tag">${kind}</span><span class="badge">${i?'0'+i+' / 06':'GPS'}</span></div><h2 id="objective"></h2>${mid}`;
   if(drilling){
     $('throttle').oninput=e=>g.throttle=+e.target.value/100;
     $('hold').onpointerdown=e=>{e.preventDefault();e.target.closest('button').setPointerCapture(e.pointerId);g.hold=true};
     $('hold').onlostpointercapture=()=>g.hold=false;
   }
 }
 $('objective').textContent=title;
 if(drilling){
  const l=layer(q),ideal=Math.round(l.ideal*100),diff=g.throttle-l.ideal;
  $('tips').textContent=q.service?'Replacing the bit and restocking pipe…':q.lock||!q.bit||!q.supply||q.issue.includes('cash')?q.issue:`${l.name} · Aim for ${ideal}%. ${diff>.07?'Ease off to reduce heat.':diff<-.1?'Raise the throttle for faster progress.':'Release to pause and cool the bit.'}`;
  $('ideal').style.cssText=`left:${(ideal-10)/95*96}%;width:11%`;
  $('power').textContent=Math.round(g.throttle*100)+'%';$('throttle').value=Math.round(g.throttle*100);
  $('hold').classList.toggle('engaged',q.rpm>0);
 }else if(building){
   $('progressText').textContent=(q.pump?['Preparing foundations','Setting the pumping unit','Connecting storage','Starting the drive']:['Backing into position','Lowering stabilizers','Raising the mast','Connecting pipe'])[Math.min(3,Math.floor(q.build*4))]+' · '+Math.floor(q.build*100)+'%';
   $('progress').innerHTML=bar(q.build*100);
 }else if(production){
   $('instructions').textContent=q.tank.toFixed(1)+' / '+q.capacity+' bbl in storage · '+Math.round(q.condition)+'% condition';
   $('tank').innerHTML=bar(100*q.tank/q.capacity);
 }else $('instructions').textContent=text;
 const show=(drilling||q?.status==='strike'||q?.status==='dry')&&!g.s.cargo;
 $('mapBox').hidden=show;$('telemetry').hidden=!show;
 if(show){
  const gauge=(k,n,v,bad)=>`<div class="pair"><span>${k}</span><strong>${v}</strong></div>${bar(n,bad?'var(--red)':'var(--green)')}`;
  $('telemetry').innerHTML=`<small>Measured depth</small><h1>${q.depth.toFixed(1)} <b>m</b></h1><div class="pair">${layer(q).name}<span>${limit(g.s)} m max</span></div>
   ${gauge('Load',q.load,Math.round(q.load)+'%',q.load>86)}
   ${gauge('Bit life',q.bit,Math.round(q.bit)+'%',q.bit<25)}
   ${gauge('Temperature',q.temp,Math.round(q.temp)+' °C',q.temp>78)}
   <div class="pair">Pipe supply <strong>${Math.floor(q.supply)} m</strong></div>`;
 }
}
export function invalidate(){taskKey='';signature='';lastControl=''}
export function hud(g,q){
 const {s,player:p}=g,dest=target(s,g.dest),r=region(p.x,p.z);
 $('place').title=lenses[g.cam];$('region').textContent=REGIONS[r];$('loc').textContent=q?.name||(g.depot!=null?'Delivery depot':'Open country');
 $('cash').textContent=money(s.cash);$('price').textContent='$'+s.price.toFixed(2);
 const minutes=Math.floor(s.day*1440)%1440;
 $('day').textContent='Day '+(1+Math.floor(s.day));$('hour').innerHTML=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')} <b>${g.paused?'Ⅱ':g.speed+'×'}</b>`;
 if(lastPause!==g.paused){lastPause=g.paused;$('pause').innerHTML=g.paused?play:pause;$('settings').innerHTML=settings}
 const controls=[p.driving,g.cam,g.quality].join();
 if(lastControl!==controls){
  lastControl=controls;
  $('controls').innerHTML=[['guide','WASD',p.driving?'Drive':'Walk','optional'],['vehicle','E',p.driving?'Exit truck':'Enter truck'],['camera','C','Camera'],['map','M','Map'],['overview','B','Company'],['guide','G','Field guide'],['photo','H','Photo','optional']].map(([a,k,t,c])=>button(a,key(k,t),c)).join('');
 }
 $('speed').innerHTML=p.driving?Math.round(Math.abs(p.speed)*2.237)+' <b>MPH</b>':Math.abs(p.speed)>.1?'Walking':'On foot';
 $('vehicle').textContent=p.type+(p.damage?' · '+Math.floor(100-p.damage)+'%':'');
 $('cutUI').hidden=g.cam!==7;
 $('lens').textContent=g.paused?'Paused  ·  P to resume':g.cam===7?'Drag to rotate':g.intro?'Drag to look around':lenses[g.cam]+'   /   V';
 let marker=g.marker;
 const bearing=Math.atan2(dest.x-p.x,p.z-dest.z)*180/Math.PI;
 $('target').hidden=!marker?.visible||g.cam===7||q?.id===dest.id&&(!['held','open'].includes(q.status)||g.cam===3)||distance(dest,p)<3;
 if(!$('target').hidden){
   $('target').style.left=marker.left+'%';$('target').style.top=marker.top+'%';
   $('targetText').innerHTML=`${dest.name} &nbsp; <b>${Math.round(distance(dest,p))} m</b>`
 }
 compass($('compass'),g.heading||0,bearing);
 panel(g,q,dest);
 if(!$('mapBox').hidden)drawMap($('mini'),g);
 const sig=[g.speed,g.paused,g.weather].join();
 if(signature!==sig){
  signature=sig;$('timeBar').innerHTML=`<div class="row">${[1,2,5,10,50,100].map(n=>button('speed:'+n,n+'×',n===g.speed?'active':'')).join('')}</div><div class="row">${button('do:skip:1','Next day')+button('do:skip:30','Next month')}</div>`
 }
}
