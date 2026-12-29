import {REGIONS,SKILLS,GEAR,STAFF,PUMPS,limit,summary,estimate,quote,rental} from './sim.js'
import {button as btn,money as $,cap,bar} from './hud.js'
import {drawMap,distance,target} from './map.js'
import {guide,topics} from './guide.js'
import {presets,lenses,vehicles} from './field.js'
const tabs=['overview','wells','market','credit','equipment','skills','staff','rivals','ledger'];
const box=(title,txt,actions='')=>`<section class="box"><h3>${title}</h3>${txt?'<p>'+txt+'</p>':''}${actions?'<div class="row">'+actions+'</div>':''}</section>`;
const grid=items=>`<div class="grid">${items.join('')}</div>`;
const row=(k,v)=>`<div class="pair"><span>${k}</span><strong>${v}</strong></div>`;
const metrics=items=>`<div class="metrics">${Object.entries(items).map(([k,v])=>`<div class="metric"><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>`;
const sel=(id,label,list,current)=>`<label>${label}<select id="${id}">${list.map((v,i)=>`<option value="${i}" ${i===current?'selected':''}>${v}</option>`).join('')}</select></label>`;
const check=(id,label,on)=>`<label><input id="${id}" type="checkbox" ${on?'checked':''}> ${label}</label>`;
const doBtn=(verb,text,gold=false)=>btn('do:'+verb,text,gold?'primary':'');
const pct=n=>Math.round(n*100)+'%';
const prices=s=>{
 const a=s.history.slice(-90),low=Math.min(...a)-1,high=Math.max(...a)+1;
 if(a.length<2)a.push(a[0]);
 const h=i=>89-(a[i]-low)/(high-low)*78;
 const path=a.map((v,i)=>(i?'L':'M')+(i*800/(a.length-1))+','+h(i)).join(' ');
 return `<svg class="chart" viewBox="0 0 800 100" preserveAspectRatio="none"><path d="${path} L800 100H0Z" fill="#83ebaa12"/><path d="${path}" fill="none" stroke="#85d8aa" stroke-width="3"/></svg><div class="bar"><small>Day ${Math.max(1,Math.floor(s.day)-89+1)}</small><small>Low $${(low+1).toFixed(2)} · High $${(high-1).toFixed(2)}</small><small>Day ${Math.floor(s.day)+1}</small></div>`
}
function company(g){
 const {s,menu:m}=g,v=summary(s),owned=s.sites.filter(q=>q.owner&&!q.rival);
 if(m==='overview')return metrics({Cash:$(s.cash),'Net worth':$(v.worth),Revenue:$(s.revenue),Expenses:$(s.expenses),'Op. profit':$(v.profit),Debt:$(s.debt)})+
 grid([box(v.stage,s.goal+(s.won?' • Goal achieved!':''),btn('wells',v.wells+' wells')+btn('skills',s.xp+' XP · '+s.points+' points','primary')),
 box('Daily operations',v.rate.toFixed(1)+' bbl/day · '+v.inventory.toFixed(1)+' bbl in stock · '+$(v.daily)+'/day in running costs.',btn('market','Market')+btn('ledger','Cash flow'))])+
 `<div class="box" style="margin-top:12px"><h3>Crude benchmark &nbsp; <b>$${s.price.toFixed(2)}</b></h3>${prices(s)}</div>`+
 `<p>Resale value of equipment ${ $(v.equipment)} · Property ${ $(v.property)} · ${s.difficulty} ${s.mode} · Seed ${s.seed}. Inventory is marked to the current price.</p>`;
 if(m==='wells')return (owned.length?grid(owned.map(q=>box(q.name+' · '+cap(q.status),REGIONS[q.region]+' · '+(q.pump?`${q.rate.toFixed(1)} bbl/day · ${q.tank.toFixed(1)} / ${q.capacity} bbl · ${Math.floor(q.condition)}% condition${q.spill?' · LEAK':''}`:estimate(s,q)),btn('inspect:'+q.id,'Manage','primary')+btn('travel:'+q.id,'Visit')+btn('way:'+q.id,'Route')))):box('No drilling rights yet','Survey the marked pad and compare a lease with an outright purchase.',btn('map','Open map','primary')));
 if(m==='market')return `<div class="box"><div class="bar"><h2>$${s.price.toFixed(2)} / bbl</h2><b>${s.market}</b></div>${prices(s)}<p>Daily simulated closing prices. ${s.history.length===1?'History begins after the first midnight. ':''}Personal freight costs $0.45 per barrel. Local tanker rates change with road conditions.</p></div>`+
 box(s.contract?'Price locked at $'+s.contract.toFixed(2):'30-day supply contract',s.contract?'Expires in '+Math.ceil(s.expiry-s.day)+' days.':'Lock in $'+(s.price*(.94+.01*s.skills.business)).toFixed(2)+' per barrel before quality adjustments. You give up the benefit of higher prices.',s.contract?'':doBtn('contract','Lock price',true))+
 box('Delivery queue',v.inventory.toFixed(2)+' barrels in stock, including '+s.cargo.toFixed(2)+' in transit.',owned.filter(q=>q.pump).map(q=>btn('inspect:'+q.id,q.name+' · '+q.tank.toFixed(1)+' bbl')).join('')||btn('map','Find prospects'));
 if(m==='credit')return metrics({'Available credit':$(v.credit),'New annual rate':(100*v.interest).toFixed(2)+'%','Outstanding':$(s.debt),'Recovery share':pct(s.partnerCut)})+
 grid([box('Working capital','26 weekly payments. New credit depends on assets, profits, output and payment history.',`<label>Amount ($)<input type="number" id="amount" value="${Math.min(5000,v.credit)}" min="1000" step="100"></label>`+doBtn('loan','Borrow',true)+doBtn('repay:part','Pay principal')),
 box('Repayment options','Refinancing costs 2% of debt. A two-week extension costs 1.5%.',doBtn('repay','Repay all')+doBtn('refinance','Refinance')+doBtn('extend','Extend'))])+
 `<div class="box" style="margin-top:12px"><h3>Payment schedule</h3>${s.loans.map(l=>row($(l.balance)+' left of '+$(l.principal)+' · '+(l.rate*100).toFixed(1)+'% annual',$(l.payment)+'/week · '+l.term+' left · Next day '+(l.due+1))).join('')||'<p>No active loans.</p>'}</div>`+
 box('Recovery','Field contracts pay $850 once per day. When cash falls to $2,500 or less, a recovery partner can provide financing for 10% of future sales. Restrictions apply in challenge and hardcore.',doBtn('job','Field contract')+doBtn('restructure','Accept partner'));
 if(m==='equipment')return `<div class="bar"><p>Leases charge today and every midnight until returned. Resell purchased upgrades for 60%.</p>${btn('fleet','Garage')}</div>`+grid(Object.entries(GEAR).map(([k,x])=>{
  const n=s.gear[k],cost=quote(s,k),rent=s.rentals[k];
  return box(x.name+' · '+n,'Equipped — '+x.levels[n]+'. '+x.desc+(cost&&!rent?'<br>Next — '+x.levels[n+1]:''),
   rent?doBtn('rent:'+k,'Return rental · '+$(rent)+'/day'):(cost?doBtn('upgrade:'+k,'Buy '+$(cost),true)+doBtn('rent:'+k,'Lease '+$(rental(s,k))+'/day'):'')+(n?doBtn('liquidate:'+k,'Sell tier'):''))
 }));
 if(m==='skills')return `<p>${s.xp} XP · ${s.points} available points. Earn one point every 100 XP from surveys, drilling, sales and other milestones.</p>`+grid(Object.entries(SKILLS).map(([k,x])=>box(x.name+' · '+s.skills[k]+'/5',x.desc,s.skills[k]<5?doBtn('skill:'+k,'Train · 1 point',!!s.points):'')));
 if(m==='staff')return grid(Object.entries(STAFF).map(([k,x])=>box(x.name+' · '+$(x.cost)+'/day',x.desc+(k in s.staff?' · '+s.staff[k]+' days employed · '+Math.round(100*Math.min(1.5,1+s.staff[k]/240))+'% productivity':''),doBtn('hire:'+k,k in s.staff?'Release':'Hire',!(k in s.staff)))));
 if(m==='rivals')return grid(s.rivals.map((r,i)=>box(r.name,r.acquired?'Acquired':r.sites+' plots · '+r.output.toFixed(1)+' bbl/day · Equipment tier '+r.equipment+'. Buy all claims. Drill each new well yourself.',r.acquired?'':doBtn('acquire:'+i,'Acquire for '+$(r.ask)))))+'<p>Bid for individual plots through the survey map. Active rivals claim land, explore, invest in equipment and compete for market share.</p>';
 if(m==='ledger')return metrics({'Operating revenue':$(s.revenue),'Running costs':$(s.expenses),'Operating profit':$(v.profit),'Cash change':$(s.cash-s.opening)})+
 `<div class="box"><h3>Recent transactions</h3><p>Grouped by day. Debt principal, land purchases and equipment trades change cash separately from operating profit.</p>${s.ledger.map(l=>row('Day '+(l.day+1)+' · '+l.label,`<span class="${l.amount>=0?'good':'bad'}">${$(l.amount)}</span>`)).join('')||'No transactions yet.'}</div>`;
}
function site(g,q){
 const {s}=g,isLocal=g.q?.id===q.id;
 const route=btn('way:'+q.id,'Set waypoint')+(q.id>=0&&q.owner&&!q.rival||s.mode==='sandbox'?btn('travel:'+q.id,'Fast travel'):'');
 if(q.id<0)return box(q.name,'Unload a personal delivery here or change your vehicle.',route);
 const info=`<div class="box"><small>${REGIONS[q.region]} · ${q.acres} acres</small><h2>${q.name}</h2><p>${q.rival?q.owner+' · ':''}${estimate(s,q)}</p><div class="row">${route}${isLocal?btn('cut','Cutaway'):''}</div></div>`;
 if(g.menu==='map')return info+box(cap(q.status),Math.round(distance(g.player,q))+' m · '+(q.owner&&!q.rival?'Your property':'Lease '+$(q.lease)+' · Buy '+$(q.buy)),btn('inspect:'+q.id,'View details','primary'));
 if(q.exhausted)return info+box('Restored','Production permanently retired.',q.owner?doBtn('release','Release land'):'');
 let body='';
 if(q.status==='open')body=box('Exploration',q.survey?'A survey narrows the range but cannot prove the presence of oil.':'Test the site in person or accept the risk of buying without a survey.',isLocal?doBtn('survey',q.survey?'Resurvey · up to $150':'Survey · $150'):btn('way:'+q.id,'Travel directions'))+
 box('Choose rights','Lease and pay 15% of sales. A joint venture takes 40%. Freehold removes royalties.',doBtn('lease','Lease '+$(q.lease),true)+doBtn('partner','Partner '+$(q.partner))+doBtn('buy','Buy '+$(q.buy)))+
 (q.bid?box('Land auction','Compete against '+q.bidder+' for ownership. Losing an auction costs nothing.',doBtn('bid','Bid '+$(q.bid))):'');
 else if(q.pump){
   body=metrics({Output:q.rate.toFixed(1)+'/day',Storage:q.tank.toFixed(1)+' bbl',Condition:pct(q.condition/100),'Daily cost':$(q.daily)})+
   box('Dispatch',q.capacity+' bbl capacity · '+(q.pipeline?'$0.75/bbl by pipe':'Base haul $'+q.freight+'/bbl')+' · '+pct(q.royalty)+' royalty. '+(q.auto?'Automatic sales on.':'Hire a driver or buy Fleet dispatch for daily sales.'),
    doBtn('sell','Sell now',true)+(isLocal?doBtn('load','Load tanker'):'')+doBtn('auto',q.auto?'Stop auto sales':'Enable auto sales')+(!q.pipeline?doBtn('pipe','Pipeline $8,500'):'')+(q.capacity===PUMPS[q.pump].capacity?doBtn('tank','Double storage $2,200'):''))+
   box(PUMPS[q.pump].name,q.total.toFixed(1)+' bbl extracted · Pressure index '+pct(q.oil.pressure)+' · '+q.spill.toFixed(1)+' bbl spilled. Retiring restores the site and salvages half its equipment cost.',
    doBtn('pause',q.paused?'Resume':'Pause pump')+doBtn('service','Repair $900')+(q.spill?doBtn('cleanup','Clean spill'):'')+doBtn('retire','Retire site'));
 }else if(q.status==='held')body=box('Drilling rights',pct(q.royalty)+' royalty · '+$(q.cost)+' paid. '+(isLocal?'The equipment truck will back onto the marked site.':'Visit this pad to deploy your rig.'),(isLocal?doBtn('rig','Deploy rig $1,200',true):'')+doBtn('release',q.owner==='own'?'Sell land':'Release rights')+ (isLocal?doBtn('survey','Survey'):''));
 else body=box('Portable drilling rig','Depth '+Math.floor(q.depth)+' m · '+limit(s)+' m reach · '+Math.round(q.bit)+'% bit life. Packing preserves your well log.',(q.status==='strike'&&isLocal?btn('pumps','Choose pump','primary'):'')+(q.oil&&['drilling','dry'].includes(q.status)?doBtn('finish','Return to strike'):'')+doBtn('service','Service $650')+doBtn('pack','Pack rig')+btn('equipment','Upgrade'));
 const log=q.layers.filter(l=>s.mode==='sandbox'||q.depth>=l.top&&q.depth>0).map(l=>row(l.top+' m · '+l.name,l.fluid?cap(l.fluid):'—')).join('');
 return grid([info+(log?`<div class="box"><h3>Well log</h3>${log}</div>`:''),`<div>${body}</div>`])
}
function pumps(g,q){
 const s=g.s;
 return `<p>${q.name} · ${estimate(s,q)} · Water fraction ${pct(q.oil.water)} · Pressure index ${pct(q.oil.pressure)}.</p>`+
 grid(Object.entries(PUMPS).map(([k,x])=>{
  const initial=q.oil.potential*x.factor,net=(s.contract||s.price)*q.oil.quality*(1-q.royalty)-q.freight;
  return box(x.name,`${x.desc} ${initial.toFixed(1)} bbl/day base flow · ${x.capacity} bbl storage · ${$(x.daily)}/day. Estimated opening margin ${$(net*initial-x.daily)}/day.`,doBtn('pump:'+k,'Install '+$(x.cost),k==='small'))
 }))+'<p>Opening margin assumes continuous sales at today’s price and base freight. Actual results depend on decline, upgrades, staff, taxes, route and downtime.</p>'+btn('do:deeper','Keep drilling')
}
const modeNames=['Career','Sandbox','Realistic economy','Relaxed empire','Exploration challenge','Rescue scenario'];
export const modes=['career','sandbox','realistic','relaxed','challenge','scenario'],diffs=['beginner','standard','hardcore'],climates=['auto','clear','clouds','wind','fog','rain','dust','snow'];
function settings(g){
 const {s}=g;
 return grid([`<div class="box"><h3>Rendering</h3><p>${g.field.gpu?'WebGPU · simplified sky and terrain':'WebGL 2 · atmospheric shaders'} · ${g.fps||'–'} fps</p>${sel('quality','Quality',presets,g.quality)}<p>Adaptive resolution is active below Photography.</p><div class="row">${btn('renderer',g.field.gpu?'Use WebGL 2':'Try WebGPU')+btn('full','Fullscreen')}</div></div>`,
 `<div class="box"><h3>Field conditions</h3>${sel('weather','Weather',climates.map(cap),climates.indexOf(g.climate))}<p></p>${check('fast','Accelerated assembly',s.fastBuild)}${check('damage','Vehicle damage on impact',g.damage)}${check('tax','7% sales tax after deductions',s.tax)}<p></p><div class="row">${btn('recover','Recover vehicle')+btn('fleet','Garage')}</div></div>`,
 `<div class="box"><h3>Audio</h3><label>Field volume<input type="range" id="volume" value="${g.vol*100}" min="0" max="100"></label><label>Play local music<input style="max-width:100%;display:block;margin:8px 0" id="music" type="file" accept="audio/*"></label>${btn('stopMusic','Stop music')}</div>`,
 box('Company '+g.slot,modeNames[modes.indexOf(s.mode)]+' · '+cap(s.difficulty)+' · Autosaved on this device.',btn('save','Save now','primary')+btn('saves','Save slots')+btn('new','New game')+btn('guide','Field guide'))])
}
export function display(g){
 const {s,menu:m}=g,q=target(s,g.selected),d=document.getElementById('dialog');
 let title=cap(m),sub='Simulation paused',nav='',content='';
 if(tabs.includes(m)){
  title='Company';sub=summary(s).stage+' · '+$(s.cash);
  nav=tabs.map(t=>btn(t,cap(t),m===t?'active':'')).join('');content=company(g)
 }else if(m==='guide'){
  title='Field guide';nav=topics.map((t,i)=>btn('topic:'+i,t,i===g.topic?'active':'')).join('');content=guide(g)
 }else if(m==='map'){
  title='Survey map';sub='48 properties · 8 regions';
  nav=REGIONS.map((r,i)=>btn('region:'+i,r,q.region===i?'active':'')).join('');
  content=`<div class="mapLayout"><div class="atlas"><canvas id="atlas" width="710" height="710"></canvas><span class="tag">North ↑</span></div><div>${site(g,q)}<p>Choose a plot on the map. White indicates open land, green is yours and orange belongs to a rival. Blue squares mark delivery depots.</p></div></div>`
 }else if(m==='site'){title='Property file';content=site(g,q)}
 else if(m==='pumps'){title='Develop the well';content=pumps(g,q)}
 else if(m==='views'){title='Cameras';content=grid(lenses.map((t,i)=>btn('lens:'+i,t,i===g.cam?'active':'')))+'<p>Drag to orbit. Scroll to zoom. H toggles the interface.</p>'+btn('photo','Photo mode')}
 else if(m==='settings'){title='Settings & saves';content=settings(g)}
 else if(m==='fleet'){
  title='Vehicle garage';content='<p>Switch stationary vehicles at a property or depot. Upgrade the corresponding fleet in Equipment to unlock more machines.</p>'+grid(vehicles.map((t,i)=>{
    const needs=[null,['survey',2],['survey',1],['rig',1],['logistics',1],['fleet',1],['workshop',1],['workshop',2],['survey',5],['fleet',2],['fleet',3],['fleet',4]][i];
    return needs&&s.gear[needs[0]]<needs[1]?btn('equipment',cap(t)+' · '+GEAR[needs[0]].name+' '+needs[1]):btn('truck:'+t,cap(t),g.player.type===t?'active':'')
  }))
 }else if(m==='saves'){
  title='Saved companies';content=g.slots.map((v,i)=>box('Slot '+(i+1)+(g.slot===i+1?' · Active':''),v?cap(v.s.mode)+' · Day '+(1+Math.floor(v.s.day))+' · '+$(v.s.cash)+' · '+new Date(v.time).toLocaleString():'Empty',(v?btn('load:'+i,'Resume','primary'):'')+btn('new:'+i,'New game'))).join('')
 }else if(m==='new'){
  title='New company';content=grid([`<div class="box">${sel('mode','Game mode',modeNames,0)}<p></p>${sel('difficulty','Difficulty',diffs.map(cap),1)}<p></p><label>World seed<input type="number" min="0" max="4294967295" id="seed" value="123"></label><p>Seed 123 starts at a field with a known introductory opportunity. Change the seed to explore untested geology.</p></div>`,
  `<div class="box">${sel('newSlot','Destination slot',g.slots.map((v,i)=>'Slot '+(i+1)+(v?' · '+cap(v.s.mode)+' · '+$(v.s.cash):' · Empty')),g.newSlot)}<p>Career starts with $45,000, $26,000 or $12,500 depending on difficulty. Other modes set their own capital. Sandbox reveals all formations and grants $1 billion. The rescue scenario starts in debt.</p>${btn('start','Start company','primary')}</div>`])
 }
 d.innerHTML=`<header><div><span class="tag">${sub}</span><h1>${title}</h1></div><div class="tools">${['pumps','site'].includes(m)?btn('map','Map'):''}<button data-a="close" aria-label="Close">✕</button></div></header>${nav?'<div class="tabs">'+nav+'</div>':''}<div class="content">${content}</div>`;
 if(m==='map')drawMap(document.getElementById('atlas'),g,true,q.region);
}
