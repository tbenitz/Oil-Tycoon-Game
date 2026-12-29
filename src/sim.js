// BLACK GOLD. Distances are metres, oil volumes are barrels and rates are per
// simulated day. The rock response and economics are deliberately fictional.
export const REGIONS = ['Great Plains','Desert Basin','Rocky Mountains','Forest Region','Coastal Region','Arctic Region','Gulf Wetlands','Established Oilfield']
const names = [
  ['Cottonwood','Dry Creek','Prairie Bend','Meadow Run','Willow Fork','Barley Hill'],
  ['Red Mesa','Salt Flat','Coyote Wash','Split Rock','Ochre Ridge','Sage Bluff'],
  ['Aspen Pass','High Divide','Pine Canyon','Elk Saddle','Granite Rim','Sky Basin'],
  ['Cedar Fork','Timberline','Otter Lake','Alder Glade','Sawyer Run','Hemlock'],
  ['Harbor Point','Dune Road','Pelican Bay','Salt Marsh','Grey Cape','Old Jetty'],
  ['North Star','Tundra Pass','Ice Ridge','Blue Shelf','Glacier Run','Frost Line'],
  ['Heron Bend','Cypress Bay','Low Delta','Bayou Cut','Reed Bank','Gator Pass'],
  ['Old Crown','Keystone','East Spur','Red Iron','Cinder Row','Derrick Hill']
]

const item=(name,desc,cost,extra={})=>({name,desc,cost,...extra})
export const PUMPS = {
  small:item('Small pumpjack','Low running cost for marginal wells.',4500,{factor:.73,capacity:200,daily:70}),
  standard:item('Standard pumpjack','Rated for the indicated flow.',9000,{factor:1,capacity:400,daily:112}),
  large:item('Large pumpjack','55% more flow. Higher daily expense.',19000,{factor:1.55,capacity:700,daily:235}),
  electric:item('Electric pump','Twice the rated flow. Efficient at depth.',29000,{factor:2,capacity:1000,daily:280})
}
export const SKILLS = {
  geology:item('Geologist','Reduce survey uncertainty and improve reserve estimates.',1),
  drilling:item('Drilling specialist','Faster progress, less bit wear and lower drilling cost.',1),
  production:item('Production engineer','Increase flow and slow pump wear.',1),
  business:item('Business executive','Negotiate cheaper leases, equipment and better sales.',1),
  finance:item('Financial strategist','Expand credit and reduce new loan rates.',1)
}
export const GEAR = {
  rig:item('Drilling rig','Increase reach, efficiency and drilling speed.',[4300,10200,21800,48500,78000],{levels:['Portable · 600 m','Truck-mounted · 900 m','Commercial · 1,200 m','Industrial · 1,600 m','Deep well · 2,100 m','Directional · 2,600 m']}),
  survey:item('Survey instruments','Improve estimates. Resurvey an existing prospect for a clearer signal.',[1200,3600,6300,12500,26000],{levels:['Field kit','Sampling kit','Survey truck','Ground scanner','Mapping drone','Seismic truck']}),
  logistics:item('Fleet dispatch','Schedule daily oil sales. Reduce fleet freight cost per barrel.',[3200,10600,23000],{levels:['Contract haul','Tanker truck','Tanker fleet','Distribution hub']}),
  workshop:item('Mobile workshop','Decrease bit wear and pump downtime. Final tier restocks supplies.',[2100,6400,12800],{levels:['Hand tools','Service van','Field workshop','Supply depot']}),
  fleet:item('Construction fleet','Quicker construction and larger personal deliveries.',[2900,5600,11000,20000],{levels:['Pickup','Flatbed','Crane','Bulldozer','Excavator']}),
  controls:item('Production controls','Improve pump output and reduce leak risk.',[3600,7800,14600],{levels:['Mechanical','Remote monitor','Well telemetry','Adaptive drive']}),
  tools:item('Drill string','Reduce heat, supply consumption and vibration wear.',[1800,4300,7900],{levels:['Steel bit','Carbide bit','Diamond bit','Damped couplings']})
}
export const STAFF = {
  geo:item('Survey team','Improve readings on new surveys.',95),
  driller:item('Drilling assistant','Faster manual drilling.',87),
  operator:item('Equipment operator','Increase pumping efficiency.',125),
  mechanic:item('Maintenance technician','Automatically service worn pumps for a fee.',85),
  driver:item('Tanker driver','Unlock scheduled collection and reduce freight costs.',73),
  manager:item('Site manager','Reduce field operating expenses.',100),
  admin:item('Administrator','Improve the negotiated sale price.',68)
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const money=n=>'$'+Math.round(n).toLocaleString('en-US')
const owned=p=>p.owner && !p.rival
const rigStatus=p=>['setup','drilling','strike','dry'].includes(p.status)
const staff=(s,k)=>s.staff[k]==null ? 0 : 1+Math.min(.5,s.staff[k]/240)
export const quote=(s,k)=>Math.round((GEAR[k]?.cost[s.gear[k]]||0)*(1-.04*s.skills.business)*s.capex)
export const rental=(s,k)=>s.rentals[k]||Math.ceil(.03*quote(s,k))
export const limit=s=>[600,900,1200,1600,2100,2600][s.gear.rig]
export const layer=(p,depth=p.depth)=>p.layers.find(l=>l.bottom>depth)||p.layers.at(-1)

// Independent deterministic channels keep geology stable across frame rates,
// save/load and decisions elsewhere on the map.
function sample(seed,index,salt=0) {
  let v=(seed|0)^Math.imul(index+917,0x9e3779b9)^Math.imul(salt+43,0x85ebca6b)
  v=Math.imul(v^(v>>>16),0x7feb352d)
  v=Math.imul(v^(v>>>15),0x846ca68b)
  return ((v^(v>>>16))>>>0)/4294967296
}
function relief(s,x,z) {
  const phase=(s.seed%751)/80
  return 23*Math.sin(x/183+phase)+15*Math.cos(z/150+.4*phase)+
    12*Math.sin((x-z)/65+phase)+(Math.sin((x+z*.44)/89+phase)>0?18:0)
}
export function fault(s,p,x) {
  return relief(s,p.x+x,p.z)-relief(s,p.x,p.z)
}
const rocks = {
  soil:['Topsoil','#6b462b',.82], clay:['Clay','#b7764d',.75],
  sand:['Sandstone','#d8a667',.65], shale:['Shale','#545761',.54],
  lime:['Limestone','#b7ab91',.43], seal:['Cap shale','#333846',.49],
  reservoir:['Porous sandstone','#bc8c4d',.67], basement:['Basement rock','#494247',.34]
}
function strata(s,p) {
  const a=[]
  let idx=100
  const r=()=>sample(s.seed,p.id,idx++)
  let top=0
  function band(type,bottom,fluid='',params={}) {
    const [name,color,ideal]=rocks[type]
    bottom=Math.round(Math.max(top+6,bottom))
    a.push({top,bottom,name,color,ideal,fluid,radius:0,offset:0,...params})
    top=bottom
  }
  const lift=relief(s,p.x,p.z)
  const starter=s.seed===123&&p.id===0
  const dry=s.seed===123&&p.id===1
  const tendency=.5+.26*Math.sin(p.x/228+s.seed)+.24*Math.cos(p.z/205+s.seed*.31)
  band('soil',12+r()*11)
  band('clay',56+lift*.3+r()*18)
  band('sand',112+lift*.45+r()*18,!dry&&(starter||r()<.58)?'water':'',{radius:160,offset:0})
  // Alternating seals and sandstone lenses. The same folds and fault throws
  // drive both the centre log and lateral cutaway. Fluids occupy rock pores.
  for(let j=0;j<4;j++) {
    let target=[330,742,1330,2040][j]+lift+r()*[114,230,300,330][j]
    if(starter&&j===0)target=312
    const gap=target-top
    band('shale',top+.42*gap)
    band('lime',target-24-18*r())
    band('seal',target)
    const threshold=.24+.31*tendency+.07*(p.region===7)+.04*(s.difficulty==='beginner')
    const draw=r()
    let fluid=draw<threshold?'oil':draw<threshold+.15?'gas':draw<threshold+.29?'water':''
    if(starter&&j===0)fluid='oil'
    if(dry)fluid=''
    const radius=Math.round(48+r()*84)
    const offset=Math.round((r()-.5)*radius*1.64)||0
    const thickness=Math.round(35+66*r())
    const quality=.54+.56*r(), water=.04+.53*r(), gas=r()*.23
    const pressure=.56+.44*r(), recovery=.18+r()*.38
    const volume=Math.round((4200+Math.pow(r(),3.2)*740000*(1+j*1.65+j*j*.95))*recovery*(1-water))
    const potential=Math.round((9+169*r()*(1+j*.45))*pressure*(1-water))
    const params={radius,offset,quality,water,gas,pressure,initial:pressure,recovery,volume,potential}
    if(starter&&j===0)Object.assign(params,{quality:.98,pressure:.91,initial:.91,volume:22400,potential:76,water:.12,gas:.08})
    params.remaining=params.volume
    band('reservoir',target+thickness,fluid,params)
  }
  band('basement',2800)
  return a
}
function makeSite(s,id) {
  const region=Math.floor(id/6), k=id%6
  const x=region%4*900+[0,-280,280][k%3], z=Math.floor(region/4)*900+280*Math.floor(k/3)
  const r=t=>sample(s.seed,id,t)
  const acres=Math.floor(70+r(10)*130)
  const freight=+(2.8+.004*Math.hypot(x-region%4*900,z%900+230)+[0,1.1,2,1,.5,4,2.5,.2][region]).toFixed(2)
  const p={id,x,z,region,acres,freight,name:names[region][k],owner:'',royalty:0,rival:false,rivalRate:0,
    status:'open',depth:0,build:0,service:0,pump:'',paused:false,pipeline:false,auto:false,
    survey:false,clue:'',found:[],oil:null,bit:100,supply:660,rpm:0,temp:21,load:0,issue:'',
    tank:0,capacity:0,condition:100,rate:0,total:0,spill:0,daily:0,exhausted:false,
    cost:0,asset:0,disturbed:false,lock:false}
  p.layers=strata(s,p)
  const anomaly=p.layers.find(l=>l.fluid==='oil'||l.fluid==='gas')
  p.hint=['Thin shale fragments','Weathered sandstone','Mixed limestone fragments','Tilted shale beds'][Math.floor(r(1)*4)]
  if(region===7)p.hint='Historic workings · '+p.hint
  const trend=anomaly&&anomaly.top<900?1.3:1
  p.base=id===0?11000:Math.round((5000+acres*33+region*850+r(2)*7000)*trend)
  p.markup=1
  return p
}
function prices(s) {
  for(const p of s.sites) {
    let extra=0
    for(const q of s.sites)if(q!==p&&q.region===p.region&&(q.total>0||q.rivalRate>0))
      extra+=.22/(1+Math.hypot(q.x-p.x,q.z-p.z)/320)
    p.buy=Math.round(p.base*(1+extra)*p.markup*s.capex)
    p.lease=Math.round(p.buy*.18*(1-.06*s.skills.business))
    p.partner=Math.round(p.lease*.35)
    const contenders=s.rivals.filter(r=>!r.acquired)
    p.bidder=contenders.length?contenders[(p.id+Math.floor(s.day))%contenders.length].name:''
    p.bid=p.bidder?Math.max(p.counter||0,Math.ceil(p.buy*(.88-.008*s.skills.business))):0
  }
  for(const r of s.rivals){
    const holdings=s.sites.filter(p=>p.rival&&p.owner===r.name)
    r.sites=holdings.length
    r.output=holdings.reduce((sum,p)=>sum+p.rivalRate,0)
    r.ask=r.acquired?0:Math.ceil(6000*r.equipment+
      holdings.reduce((sum,p)=>sum+.86*p.buy,0)+r.output*s.price*1.5)
  }
}
function acquireSite(s,p,type,price) {
  const royalty=type==='lease'?.15:type==='partner'?.4:0
  Object.assign(p,{owner:type,royalty,status:'held',rival:false,rivalRate:0,markup:1,cost:price,counter:0})
  if(!p.acquired){p.acquired=true;award(s,10)}
}
function auction(s,p,amount) {
  if(p.status!=='open'||p.exhausted)return 'This plot is unavailable.'
  if(!p.bidder)return 'No other bidders remain.'
  const bid=amount==null||amount===''?p.bid:Math.floor(Number(amount))
  if(!Number.isFinite(bid)||bid<Math.ceil(.8*p.buy))return 'Opening bid must reach '+money(Math.ceil(.8*p.buy))+'.'
  if(bid>s.cash)return broke(bid)
  // A rival's valuation is fixed for this parcel for one market day.
  const other=Math.floor(p.buy*(.8+.17*sample(s.seed,p.id,810+Math.floor(s.day))))
  if(bid<=other) {
    p.counter=p.bid=other+1
    return p.bidder+' offered '+money(other)+'. Raise to '+money(p.counter)+' to win.'
  }
  record(s,'Land auction',-bid)
  acquireSite(s,p,'own',bid)
  prices(s)
  return p.name+' won for '+money(bid)+' · no royalty'
}
function acquireCompany(s,index) {
  const r=s.rivals[index]
  if(!r||r.acquired)return 'Company unavailable.'
  if(!r.sites)return 'This company holds no field rights.'
  if(!spend(s,r.ask,'Company acquisition','capital'))return broke(r.ask)
  const count=r.sites
  for(const p of s.sites)if(p.rival&&p.owner===r.name)acquireSite(s,p,'own',p.buy)
  r.acquired=true
  r.capital=0
  prices(s)
  return r.name+' acquired · '+count+' plots to drill'
}
function survey(s,p) {
  const level=s.gear.survey+s.skills.geology*.66+staff(s,'geo')
  if(p.survey&&p.detail>=level)return p.clue
  if(!spend(s,150,'Survey'))return broke(150)
  if(!p.survey)award(s,20)
  p.survey=true
  p.detail=level
  const target=p.layers.find(l=>l.fluid==='oil'||l.fluid==='gas')
  const noise=sample(s.seed,p.id,22)
  const error=1/(1+level*.55)
  const signal=(target?.top<1000 ? .67 : target ? .44 : .27)+(noise-.5)*.87*error
  const band=signal>.56?'Strong':signal>.38?'Mixed':'Weak'
  const centre=(target?.top||p.layers[6].top)+(sample(s.seed,p.id,20)-.5)*244*error
  const width=Math.round(160*error+45)
  const lo=Math.max(30,Math.round((centre-width)/10)*10)
  p.clue=band+' anomaly · '+lo+'–'+(lo+2*width)+' m · fluid unknown'
  return p.clue
}
export function estimate(s,p) {
  if(p.exhausted)return 'Restored site · drilling closed'
  const oil=p.oil
  if(oil) {
    const margin=s.mode==='sandbox'?0:.32/(1+s.skills.geology*.4+s.gear.survey*.25)
    const est=oil.remaining*(1+margin*(sample(s.seed,p.id,31)-.5))
    return '~'+Math.round(est).toLocaleString('en-US')+' bbl recoverable · '+oil.potential+' bbl/day rated · '+Math.round(oil.quality*100)+'% of benchmark'
  }
  if(p.status==='dry')return 'No oil to '+Math.floor(p.depth)+' m. Upgrade for deeper rock or move on.'
  if(s.mode==='sandbox'){
    const pockets=p.layers.filter(l=>l.fluid==='oil').map(l=>l.top+' m')
    return pockets.length?'Oil at '+pockets.join(', '):'No oil in range'
  }
  return p.clue||p.hint
}

export function create(seed=123,mode='career',difficulty='standard') {
  const cash=({sandbox:1000000000,relaxed:80000,realistic:22500,challenge:16500,scenario:5500})[mode]||
    ({beginner:45000,standard:26000,hardcore:12500}[difficulty]||26000)
  const goals={
    career:'Reach $1 million in company value.',
    realistic:'Earn $250,000 in operating profit.',
    relaxed:'Operate three producing wells.',
    sandbox:'Explore freely. All reservoir logs are visible.',
    challenge:'Strike oil on two plots with limited starting cash and no loans.',
    scenario:'Rescue a failing company. Repay all debt and sell 1,000 barrels.'
  }
  const s={seed:Number(seed)>>>0,mode,difficulty,cash,day:.7,price:76,history:[76],market:'Balanced supply',storm:1,
    xp:0,points:0,skills:{},staff:{},gear:{},spent:{},rentals:{},capex:mode==='relaxed'?.65:difficulty==='beginner'?.8:difficulty==='hardcore'?1.16:1,
    revenue:0,expenses:0,debt:0,loans:[],ledger:[],fees:{},sites:[],notice:'',goal:goals[mode]||goals.career,won:false,tax:mode==='realistic',
    cargo:0,source:-1,contract:0,expiry:0,fastBuild:false,paid:0,sold:0,jobDay:-1,distress:0,discoveries:0,partnerCut:0,
    rivals:['Juniper Oil','Northstar Energy','Range Resources'].map(name=>({name,capital:52000,output:0,equipment:1,acquired:false})),
    opening:cash,clock:168,rigId:-1}
  for(const key of Object.keys(GEAR)) {
    s.gear[key]=0
    s.spent[key]=[]
  }
  for(const key of Object.keys(SKILLS))s.skills[key]=0
  for(let i=0;i<48;i++)s.sites.push(makeSite(s,i))
  // The established field starts with historic claims. Taking over a claim
  // transfers mineral rights. The new operator must still drill their well.
  if(mode!=='sandbox')s.rivals.forEach((r,i)=>{
    const p=s.sites[42+i*2]
    const hit=p.layers.find(l=>l.fluid==='oil'&&l.top<=900)
    Object.assign(p,{owner:r.name,rival:true,claimed:-7,markup:hit?1.45:1.07,rivalRate:hit?hit.potential*.43:0})
    p.hint=hit?'Historic producer · new bore required':'Old exploration lease'
  })
  prices(s)
  if(mode==='scenario') {
    addLoan(s,18000,.18,18,false)
    s.sites[0].owner='lease'
    s.sites[0].royalty=.15
    s.sites[0].status='held'
    s.cash+=5500
    s.opening=s.cash
  }
  return s
}
const rents=s=>Object.values(s.rentals).reduce((sum,n)=>sum+n,0)
const payroll=s=>Object.keys(s.staff).reduce((sum,k)=>sum+STAFF[k].cost,0)
export function summary(s) {
  let property=0,equipment=6500,inventory=s.cargo,wells=0,rate=0,daily=payroll(s)+rents(s)
  let stock=s.cargo>0?s.cargo*s.sites[s.source].oil.quality*(1-s.sites[s.source].royalty):0
  for(const key of Object.keys(s.gear))for(const cost of s.spent[key])equipment+=cost*.6
  for(const p of s.sites)if(owned(p)) {
    if(p.owner==='own')property+=Math.round(.76*p.buy*(p.exhausted?.57:1))
    equipment+=p.asset*.5
    inventory+=p.tank
    if(p.oil)stock+=p.tank*p.oil.quality*(1-p.royalty)
    if(p.status==='producing') {
      wells++
      rate+=p.rate
      daily+=p.daily
    }
  }
  const profit=s.revenue-s.expenses
  const worth=s.cash+property+equipment+stock*s.price-s.debt
  const creditBase=Math.max(0,worth-s.cash)+Math.max(0,profit)*.17+rate*105+s.paid*125
  const credit=s.mode==='challenge'?0:Math.max(0,Math.floor(((10000+creditBase*.45)*(1+.18*s.skills.finance)-s.debt)/100)*100)
  const interest=clamp(.155-.012*s.skills.finance-.01*Math.min(s.paid,4)-Math.min(.04,rate/4800)+
    .045*s.debt/Math.max(10000,equipment+property)+.005*s.distress,.035,.26)
  const stage=worth>=1e9?'Energy billionaire':worth>=1e7?'Oil magnate':worth>=1e6?'Industrial company':
    wells>=5?'Regional producer':wells>=2?'Local operator':wells?'Small producer':'Independent prospector'
  return {worth,profit,property,equipment,inventory,wells,rate,credit,interest,stage,daily,sold:s.sold}
}
function award(s,xp) {
  const old=Math.floor(s.xp/100)
  s.xp+=xp
  s.points+=Math.floor(s.xp/100)-old
}
function checkGoal(s) {
  if(s.won||s.mode==='sandbox')return
  const v=summary(s)
  s.won=({career:v.worth>=1e6,realistic:v.profit>=250000,relaxed:v.wells>=3,
    challenge:s.discoveries>=2,scenario:s.debt<=0&&s.sold>=1000})[s.mode]||false
  if(s.won){award(s,150);s.notice='Objective complete! Keep building your company.'}
}
// Cash ledger uses signed amounts. Financing and capital transfers are separate
// from operating profit. Each day groups like transactions, including at 100×.
function record(s,label,amount,category='capital') {
  if(!amount)return
  s.cash+=amount
  if(category==='expense') {
    s.expenses-=amount
    s.fees[label]=(s.fees[label]||0)-amount
  }else if(category==='revenue')s.revenue+=amount
  const day=Math.floor(s.day)
  const row=s.ledger.find(r=>r.day===day&&r.label===label)
  if(row)row.amount+=amount
  else s.ledger.unshift({day,label,amount,category})
  if(s.ledger.length>220)s.ledger.pop()
}
function spend(s,cost,label,category='expense') {
  if(cost>s.cash&&s.mode!=='sandbox')return false
  record(s,label,-cost,category)
  return true
}
const broke=cost=>'Need '+money(cost)+'. Review financing or take a contract.'
function addLoan(s,principal,rate,term=26,deposit=true) {
  const weekly=rate/52
  s.loans.push({principal,rate,balance:principal,term,due:Math.floor(s.day)+7,
    payment:principal*weekly/(1-Math.pow(1+weekly,-term))})
  if(deposit)record(s,'Loan proceeds',principal)
  s.debt+=principal
}
function creditUpdate(s) {
  s.loans=s.loans.filter(l=>l.balance>.000001)
  s.debt=s.loans.reduce((sum,l)=>sum+l.balance,0)
}
function installments(s,day) {
  for(const l of s.loans) {
    if(day<l.due)continue
    const interest=l.balance*l.rate/52
    const principal=l.term<=1?l.balance:Math.min(l.balance,l.payment-interest)
    record(s,'Interest',-interest,'expense')
    record(s,'Loan principal',-principal)
    l.balance-=principal
    l.term--
    l.due+=7
    if(l.balance<.000001){s.paid++;award(s,35)}
    if(s.cash<0) {
      s.distress++
      s.notice='Negative cash after loan payment. Sell inventory or restructure.'
    }
  }
  creditUpdate(s)
}
function freight(s,p,route) {
  if(route==='personal')return .45
  if(route==='pipeline')return .75
  return p.freight*s.storm*(1-.13*s.gear.logistics-.19*staff(s,'driver'))
}
function sale(s,p,route='truck') {
  const cargo=route==='personal', barrels=cargo?s.cargo:p.tank
  if(!(barrels>0))return 'No oil available to sell.'
  const price=(s.contract||s.price)*p.oil.quality*(1+.015*s.skills.business+.035*staff(s,'admin'))
  const gross=price*barrels, royalty=gross*p.royalty
  const haul=freight(s,p,route)*barrels
  const partner=gross*s.partnerCut
  const tax=s.tax?Math.max(0,gross-royalty-haul-partner)*.07:0
  record(s,'Oil sales',gross,'revenue')
  record(s,'Royalties',-royalty,'expense')
  record(s,'Freight',-haul,'expense')
  record(s,'Recovery partner',-partner,'expense')
  record(s,'Sales tax',-tax,'expense')
  if(cargo){s.cargo=0;s.source=-1}
  else p.tank=0
  if(s.sold===0)award(s,30)
  if(Math.floor((s.sold+barrels)/1000)>Math.floor(s.sold/1000))award(s,25)
  s.sold+=barrels
  return barrels.toFixed(1)+' bbl sold · '+money(gross-royalty-haul-partner-tax)+' after fees'
}
function canDispatch(s,p){return p.pipeline||s.gear.logistics||staff(s,'driver')}
function refresh(s,p) {
  if(p.status!=='producing')return
  const pump=PUMPS[p.pump],oil=p.oil
  const running=!p.paused&&!p.service&&p.condition>0&&p.tank<p.capacity&&oil.remaining>0&&!p.spill
  const op=(s.mode==='realistic'?1.65:s.mode==='relaxed'?.6:1)*(1-staff(s,'manager')*.16)
  p.daily=(running?pump.daily:12)*(1+(p.freight-4)*.035)*op
  p.rate=running?oil.potential*pump.factor*(.22+.78*oil.pressure/oil.initial)*
    (.52+.48*p.condition/100)*(1+.055*s.skills.production+.09*s.gear.controls+.14*staff(s,'operator')):0
}
const steps=240
function flow(s,p,step) {
  refresh(s,p)
  record(s,'Field operations',-p.daily/steps,'expense')
  if(!p.rate)return
  let oil=p.oil
  // JSON round trips do not preserve object references. Reconnect the active
  // zone so later inspection of the logged layer shows its current pressure.
  const zone=layer(p,oil.top)
  if(oil!==zone) {
    Object.assign(zone,oil)
    oil=p.oil=zone
    const n=p.found.findIndex(l=>l.top===zone.top)
    if(n>=0)p.found[n]=zone
  }
  const amount=Math.min(p.rate/steps,p.oil.remaining,p.capacity-p.tank)
  withdraw(oil,amount)
  p.total+=amount
  p.tank+=amount
  p.condition=Math.max(0,p.condition-(.43+.21*PUMPS[p.pump].factor)*
    (1-.065*s.skills.production-.07*s.gear.workshop)/steps)
  if(p.auto&&p.pipeline&&step%10===0)sale(s,p,'pipeline')
  if(!oil.remaining)s.notice=p.name+' depleted. Sell stored oil and retire the site.'
  else if(!p.condition)s.notice=p.name+' stopped. Service the pump.'
  else if(p.tank>=p.capacity&&!p.auto)s.notice=p.name+' storage full. Sell a load to resume.'
}
function withdraw(oil,amount) {
  oil.remaining-=amount
  oil.pressure=oil.initial*Math.pow(oil.remaining/oil.volume,.63)
}
function rivals(s,day) {
  for(const p of s.sites)p.counter=0
  for(const [i,r] of s.rivals.entries()) {
    if(r.acquired)continue
    r.output=0
    for(const p of s.sites)if(p.owner===r.name) {
      const t=day-p.claimed
      if(t===6) {
        const hit=p.layers.find(l=>l.fluid==='oil'&&l.top<600*r.equipment)
        p.rivalRate=hit?Math.min(90,hit.potential*.55):0
        p.markup=p.rivalRate?1.55:.89
        p.hint=p.rivalRate?'Offset well flowing '+Math.round(p.rivalRate)+' bbl/day':'Abandoned exploration'
      }
      if(p.rivalRate) {
        // Purchased claims inherit the same partially depleted underground rock.
        const oil=p.layers.find(l=>l.fluid==='oil')
        const amount=Math.min(oil.remaining,p.rivalRate)
        withdraw(oil,amount)
        oil.rivalExtracted=(oil.rivalExtracted||0)+amount
        r.capital+=amount*(s.price*oil.quality-18)
        p.rivalRate=Math.min(oil.remaining,p.rivalRate*.997)
        r.output+=p.rivalRate
        p.hint=p.rivalRate?'Offset well flowing '+Math.round(p.rivalRate)+' bbl/day':'Historic zone depleted'
      }
    }
    if(day%23===i*7+3&&r.capital>18000&&s.price>48&&s.mode!=='sandbox') {
      const pool=s.sites.filter(p=>!p.owner&&!p.exhausted&&p.id>2&&!p.survey&&!p.depth)
      const p=pool[Math.floor(sample(s.seed,day,i+321)*pool.length)]
      if(p){p.owner=r.name;p.rival=true;p.claimed=day;p.markup=1.27;r.capital-=p.lease+6000}
    }
    if(r.capital>75000&&r.equipment<4){r.equipment++;r.capital-=34000}
  }
}
function midnight(s,day) {
  for(const p of s.sites)if(p.status==='producing') {
    if(p.auto&&!canDispatch(s,p))p.auto=false
    if(p.auto&&p.tank>0)sale(s,p,p.pipeline?'pipeline':'truck')
    if(staff(s,'mechanic')&&p.spill&&spend(s,Math.round(320+p.spill*150),'Spill cleanup'))p.spill=0
    if(p.condition<31&&!p.service&&staff(s,'mechanic')&&spend(s,740,'Dispatched repairs'))p.service=.001
    if(p.condition<35&&p.rate&&!p.spill&&!p.service&&sample(s.seed,day,p.id+700)<.09/(1+s.gear.controls)) {
      p.spill=Math.min(p.tank,1.5+sample(s.seed,day,p.id+780)*4)
      p.tank-=p.spill
      if(p.spill)s.notice=p.name+' stopped for a leak. Dispatch cleanup.'
    }
  }
  record(s,'Equipment leases',-rents(s),'expense')
  record(s,'Payroll',-payroll(s),'expense')
  for(const k in s.staff)s.staff[k]++
  installments(s,day)
  if(s.contract&&day>=s.expiry)s.contract=0
  rivals(s,day)
  prices(s)
  const phase=Math.floor(day/8),event=sample(s.seed,phase,501)
  s.storm=event<.13?1.75:1
  s.market=event<.13?'Road closures':event<.29?'Refinery outage':event>.83?'Export demand':'Balanced supply'
  const supply=s.rivals.reduce((n,r)=>n+r.output,0)+s.sites.reduce((n,p)=>n+p.rate,0)
  const target=78+11*Math.sin(day*Math.PI/90)+(event<.29?-16:event>.83?20:0)-Math.min(22,supply/180)
  const noise=(sample(s.seed,day,530)-.5)*(s.mode==='realistic'?16:7)
  s.price=+clamp(s.price+(target-s.price)*.15+noise,26,138).toFixed(2)
  s.history.push(s.price)
  if(s.history.length>365)s.history.shift()
  checkGoal(s)
}

function stop(p) {
  p.rpm=0
  p.load=0
}
function drill(s,p,dt,input) {
  const active=input.id===p.id&&input.drill&&p.status==='drilling'&&!p.service
  if(!active||p.lock) {
    stop(p)
    p.temp=Math.max(21,p.temp-14*dt)
    if(p.lock&&p.temp<=57){p.lock=false;p.issue='Cooled. Resume drilling.'}
    return
  }
  const l=layer(p), ideal=l.ideal
  const throttle=clamp(Number.isFinite(input.throttle)?input.throttle:.65,0,1)
  if(p.bit<=0||p.supply<=0) {
    stop(p)
    if(s.gear.workshop>=3&&spend(s,650,'Automatic restock')) {
      p.service=.001
      p.issue='Restocking supplies.'
      return
    }
    p.issue=p.bit<=0?'Worn bit. Service the rig.':'No supplies. Service the rig.'
    return
  }
  if(throttle<.05){stop(p);p.issue='Raise throttle to turn the bit.';return}
  const excess=Math.max(0,throttle-ideal-.055-.012*s.skills.drilling)
  const stress=excess/(1+.18*s.gear.tools)
  const rate=28*throttle*(1+.13*s.gear.rig+.075*s.skills.drilling+.15*staff(s,'driller'))*
    clamp(1-stress*1.55,.28,1)/(1+p.depth/3500)
  const supplyRate=(1+p.depth/3500)*(1-.075*s.gear.tools)
  const amount=Math.min(rate*dt,limit(s)-p.depth,l.bottom-p.depth,p.supply/supplyRate)
  const cost=amount*(2.45+p.depth*.0024)*(1-.045*s.skills.drilling)*(s.mode==='realistic'?1.4:1)
  if(!spend(s,cost,'Drilling')) {
    stop(p)
    p.issue='Out of cash. Raise funds to continue.'
    return
  }
  p.rpm=throttle
  p.load=Math.min(100,throttle/ideal*69)
  p.temp=clamp(p.temp+dt*(2.3+stress*30-.078*(p.temp-21)),21,100)
  p.bit=Math.max(0,p.bit-amount*(.115+stress*.42)*(1-.05*s.skills.drilling-.09*s.gear.workshop))
  p.supply=Math.max(0,p.supply-amount*supplyRate)
  if(p.supply<.00001)p.supply=0
  p.depth+=amount
  p.issue=stress>.07?'High load. Reduce to '+Math.round(ideal*100)+'%.':
    throttle<ideal-.13?'Light load. Try '+Math.round(ideal*100)+'%.':'Stable rotation'
  if(p.temp>=100) {
    p.lock=true
    p.issue='Overheated. Wait for cooling below 58°C.'
    stop(p)
    s.notice=p.issue
  }
  if(p.depth>=l.bottom-.000001) {
    p.depth=l.bottom
    const next=layer(p)
    award(s,5)
    if(next.fluid) {
      p.found.push(next)
      if(next.fluid==='oil') {
        if(!next.remaining) {
          s.notice='Depleted interval at '+p.depth+' m.'
          return
        }
        if(!p.oil)s.discoveries++
        if(!p.oil||next.remaining*next.quality>p.oil.remaining*p.oil.quality)p.oil=next
        p.status='strike'
        stop(p)
        award(s,80)
        p.issue='Oil-bearing sandstone'
        s.notice='Oil strike at '+p.depth+' m · '+p.name
        checkGoal(s)
        return
      }
      s.notice=(next.fluid==='water'?'Water-bearing rock':'Natural gas show')+' at '+p.depth+' m. Continue for oil.'
    }
  }
  if(p.depth>=limit(s)-.000001) {
    p.depth=limit(s)
    p.status=p.oil?'strike':'dry'
    p.issue=p.oil?'Known oil zone available':'No oil to '+p.depth+' m'
    stop(p)
    s.notice=p.issue
  }
}
function progress(s,p,seconds) {
  const mult=s.fastBuild?4:1
  if(p.service) {
    p.service+=seconds*mult/3
    if(p.service>=1) {
      p.service=0
      if(p.pump)p.condition=100
      else Object.assign(p,{temp:21,bit:100,supply:660+130*s.gear.rig,lock:false,issue:''})
      s.notice='Service complete · '+p.name
    }
  }
  if(p.status==='setup'||p.status==='installing') {
    const rig=p.status==='setup'
    p.build=Math.min(1,p.build+seconds*mult*(1+.17*s.gear.fleet)/(rig?6:8))
    if(p.build>1-1e-8) {
      p.build=1
      if(rig) {
        p.status=p.oil?'strike':p.depth>=limit(s)?'dry':'drilling'
        s.notice='Rig ready · '+p.name
      }else{
        p.status='producing'
        award(s,55)
        refresh(s,p)
        s.notice='Pump online · '+p.name
        checkGoal(s)
      }
    }
  }
}
// Every speed and skip uses the same 240 accounting intervals per game day.
// Construction and servicing finish on their own clocks between intervals.
function advance(s,seconds) {
  const end=s.day+seconds/120
  const ops=s.sites.filter(p=>p.status==='producing'||p.status==='installing'||rigStatus(p))
  const boundary=Math.floor(end*steps+1e-8)
  const moveTo=t=>{
    const dt=Math.max(0,(t-s.day)*120)
    for(const p of ops)if(p.build<1||p.service)progress(s,p,dt)
    s.day=t
  }
  while(s.clock<boundary) {
    const step=++s.clock
    moveTo(step/steps)
    for(const p of ops)if(p.status==='producing')flow(s,p,step)
    if(step%steps===0)midnight(s,step/steps)
  }
  moveTo(Math.max(s.day,end))
  for(const p of ops)if(p.status==='producing')refresh(s,p)
}
export function tick(s,dt,speed=1,input={}) {
  if(!(dt>0&&speed>0&&Number.isFinite(dt*speed)))return ''
  const previous=s.notice
  const p=s.sites[s.rigId]
  if(p)drill(s,p,dt,input)
  advance(s,dt*(input.drill&&p&&input.id===p.id?1:speed))
  return previous===s.notice?'':s.notice
}
function purchase(s,p,verb) {
  if(p.status!=='open'||p.exhausted)return 'This plot is unavailable.'
  const type=verb==='buy'?'own':verb
  const price=p[verb]
  if(!spend(s,price,type==='own'?'Land purchase':'Drilling rights',type==='own'?'capital':'expense'))return broke(price)
  acquireSite(s,p,type,price)
  prices(s)
  return p.name+' secured · '+Math.round(100*p.royalty)+'% royalty'
}
function companyAction(s,verb,arg) {
  switch(verb) {
    case 'skill': {
      if(!Object.hasOwn(SKILLS,arg)||s.skills[arg]>=5)return 'Skill already mastered.'
      if(!s.points)return 'Earn 100 XP per skill point.'
      s.points--
      s.skills[arg]++
      prices(s)
      return SKILLS[arg].name+' · level '+s.skills[arg]
    }
    case 'acquire':return acquireCompany(s,Number(arg))
    case 'rent': {
      if(!Object.hasOwn(GEAR,arg))return 'No such equipment.'
      if(s.rentals[arg]) {
        if(arg==='rig'&&s.rigId>=0)return 'Pack your rig first.'
        delete s.rentals[arg]
        s.gear[arg]--
        for(const p of s.sites)if(p.auto&&!canDispatch(s,p))p.auto=false
        return 'Leased equipment returned.'
      }
      const fee=rental(s,arg)
      if(!fee)return 'Top tier equipped.'
      if(!spend(s,fee,'Equipment leases'))return broke(fee)
      s.rentals[arg]=fee
      s.gear[arg]++
      return GEAR[arg].levels[s.gear[arg]]+' rented · '+money(fee)+'/day'
    }
    case 'upgrade': {
      if(s.rentals[arg])return 'Return leased equipment before upgrading.'
      if(!Object.hasOwn(GEAR,arg))return 'No such equipment.'
      const price=quote(s,arg)
      if(!price)return 'Top tier equipped.'
      if(!spend(s,price,GEAR[arg].name,'capital'))return broke(price)
      s.spent[arg].push(price)
      s.gear[arg]++
      return GEAR[arg].levels[s.gear[arg]]+' equipped'
    }
    case 'liquidate': {
      if(s.rentals[arg])return 'Return leased equipment first.'
      if(!s.gear[arg]||!Object.hasOwn(GEAR,arg))return 'No upgrades to sell.'
      if(arg==='rig'&&s.rigId>=0)return 'Pack your rig first.'
      const value=.6*s.spent[arg].pop()
      s.gear[arg]--
      record(s,'Equipment resale',value)
      for(const p of s.sites)if(p.auto&&!canDispatch(s,p))p.auto=false
      return 'Equipment sold for '+money(value)
    }
    case 'hire': {
      if(!Object.hasOwn(STAFF,arg))return 'Unknown role.'
      if(Object.hasOwn(s.staff,arg)) {
        delete s.staff[arg]
        for(const p of s.sites)if(p.auto&&!canDispatch(s,p))p.auto=false
        return STAFF[arg].name+' released'
      }
      if(s.cash<STAFF[arg].cost)return broke(STAFF[arg].cost)
      s.staff[arg]=0
      return STAFF[arg].name+' hired · '+money(STAFF[arg].cost)+'/day'
    }
    case 'loan': {
      const amount=Math.floor(Number(arg)),v=summary(s)
      if(!Number.isFinite(amount)||amount<1000||amount>v.credit)return 'Borrow $1,000 to '+money(v.credit)+' within your credit limit.'
      addLoan(s,amount,v.interest)
      return money(amount)+' borrowed · weekly payments for 26 weeks'
    }
    case 'repay': {
      if(!s.debt)return 'No outstanding debt.'
      const amount=Math.min(Number(arg??s.debt),s.debt)
      if(!Number.isFinite(amount)||amount<=0)return 'Enter a positive amount.'
      if(!spend(s,amount,'Loan principal','capital'))return broke(amount)
      let left=amount
      for(const l of s.loans) {
        if(!left)break
        const paid=Math.min(left,l.balance)
        l.balance-=paid
        left-=paid
        if(l.balance<.000001&&l.term<26){s.paid++;award(s,30)}
      }
      creditUpdate(s)
      return money(amount)+' repaid · '+money(s.debt)+' left'
    }
    case 'extend': {
      if(!s.debt)return 'No outstanding debt.'
      if(s.loans.every(l=>l.extended))return 'Extension already used.'
      const fee=s.debt*.015
      if(!spend(s,fee,'Loan extension'))return broke(fee)
      for(const l of s.loans)if(!l.extended){l.due+=14;l.extended=true}
      return 'Payments deferred by 14 days for '+money(fee)
    }
    case 'refinance': {
      if(!s.debt)return 'No outstanding debt.'
      const amount=s.debt, rate=summary(s).interest
      if(!spend(s,amount*.02,'Refinancing'))return broke(amount*.02)
      s.loans=[]
      s.debt=0
      addLoan(s,amount,rate,26,false)
      return 'Refinanced at '+(rate*100).toFixed(1)+'% for 26 weeks'
    }
    case 'restructure': {
      if(s.mode==='challenge'||s.difficulty==='hardcore')return 'No restructuring in this mode.'
      if(s.cash>2500)return 'Available when cash falls to $2,500.'
      if(s.partnerCut>=.29)return 'Partner limit reached. Try a short contract.'
      const grant=10000-Math.min(0,s.cash)
      record(s,'Recovery partner capital',grant)
      s.partnerCut+=.10
      for(const l of s.loans)l.due+=30
      return 'New capital · partners receive '+Math.round(s.partnerCut*100)+'% of future sales'
    }
    case 'job': {
      const day=Math.floor(s.day)
      if(s.jobDay===day)return 'Next field contract available tomorrow.'
      if(s.mode==='challenge')return 'Field work is disabled in this challenge.'
      s.jobDay=day
      record(s,'Field contract',850,'revenue')
      return 'Survey contract complete · $850 earned'
    }
    case 'contract': {
      if(s.contract)return 'Price locked for '+Math.ceil(s.expiry-s.day)+' more days.'
      s.contract=+(s.price*(.94+.01*s.skills.business)).toFixed(2)
      s.expiry=Math.floor(s.day)+30
      return 'Benchmark locked at $'+s.contract.toFixed(2)+' through day '+s.expiry
    }
    case 'skip': {
      const day=Math.floor(s.day)
      const target=Number(arg)===30?(Math.floor(day/30)+1)*30:day+1
      if(s.rigId>=0)drill(s,s.sites[s.rigId],(target-s.day)*120,{})
      advance(s,(target-s.day)*120)
      return 'Day '+(target+1)+' · '+s.market
    }
  }
}
function operate(s,verb,id,arg) {
  const result=companyAction(s,verb,arg)
  if(result!==undefined)return result
  if(verb==='deliver')return s.cargo?sale(s,s.sites[s.source],'personal'):'Load a tanker first.'
  const p=s.sites[id]
  if(!p)return 'Choose a property.'
  if(verb==='survey')return survey(s,p)
  if(verb==='bid')return auction(s,p,arg)
  if(['lease','buy','partner'].includes(verb))return purchase(s,p,verb)
  if(!owned(p))return 'Secure drilling rights first.'
  switch(verb) {
    case 'release': {
      if(p.status!=='held')return 'Pack or retire the equipment first.'
      const value=p.owner==='own'?Math.round(.76*p.buy*(p.exhausted?.57:1)):0
      if(value)record(s,'Land resale',value)
      Object.assign(p,{owner:'',royalty:0,status:'open',cost:0})
      return 'Rights released · '+money(value)+' recovered'
    }
    case 'rig': {
      if(p.exhausted)return 'Restored land is closed to further drilling.'
      if(p.status!=='held')return 'Choose a vacant property.'
      if(s.rigId>=0)return 'Pack the rig at '+s.sites[s.rigId].name+' first.'
      if(!spend(s,1200,'Rig deployment'))return broke(1200)
      s.rigId=id
      p.status='setup'
      p.build=0
      p.disturbed=true
      p.issue=''
      return 'Rig arriving · '+p.name
    }
    case 'pack': {
      if(!rigStatus(p))return 'No portable rig here.'
      stop(p)
      Object.assign(p,{status:'held',build:0,service:0,issue:''})
      s.rigId=-1
      return 'Rig packed. Well log retained.'
    }
    case 'service': {
      if(!['drilling','dry','strike','producing'].includes(p.status))return 'No active equipment.'
      if(p.service)return 'Service in progress.'
      const fee=p.pump?900:650
      if(!spend(s,fee,'Service'))return broke(fee)
      if(p.pump?p.condition<75:p.bit<40||p.supply<150)award(s,15)
      stop(p)
      p.service=.001
      p.issue='Servicing equipment'
      return 'Service crew on site'
    }
    case 'finish': {
      if(!['dry','drilling'].includes(p.status)||!p.oil)return 'No logged oil zone.'
      if(p.service)return 'Wait for service to finish.'
      stop(p)
      p.status='strike'
      return 'Returning to the best logged oil zone.'
    }
    case 'deeper': {
      if(!['dry','strike'].includes(p.status))return 'No paused drilling here.'
      if(p.depth>=limit(s))return s.gear.rig===5?'Maximum depth reached.':'Upgrade your rig for more reach.'
      p.status='drilling'
      p.issue=''
      return 'Resume manually. The best known oil zone stays logged.'
    }
    case 'pump': {
      if(p.status!=='strike'||!p.oil)return 'Find an oil-bearing formation first.'
      if(p.service)return 'Wait for service to finish.'
      const key=arg??'small'
      if(!Object.hasOwn(PUMPS,key))return 'Select production equipment.'
      const pump=PUMPS[key]
      if(!spend(s,pump.cost,pump.name,'capital'))return broke(pump.cost)
      s.rigId=-1
      Object.assign(p,{status:'installing',build:0,pump:key,capacity:pump.capacity,asset:pump.cost,issue:''})
      return 'Installing '+pump.name.toLowerCase()
    }
  }
  if(p.status!=='producing')return 'Start production first.'
  switch(verb) {
    case 'pause':
      p.paused=!p.paused
      return p.paused?'Pump paused':'Pump enabled'
    case 'load': {
      if(s.cargo)return 'Deliver your existing load first.'
      if(!p.tank)return 'Tank is empty.'
      s.cargo=Math.min(p.tank,120+80*s.gear.fleet)
      s.source=p.id
      p.tank-=s.cargo
      return s.cargo.toFixed(1)+' bbl loaded. Deliver to any depot.'
    }
    case 'sell':return sale(s,p,p.pipeline?'pipeline':'truck')
    case 'auto':
      if(!canDispatch(s,p))return 'Hire a driver or buy fleet dispatch.'
      p.auto=!p.auto
      return p.auto?(p.pipeline?'Hourly pipeline sales':'Daily collection enabled'):'Automatic sales off'
    case 'pipe':
      if(p.pipeline)return 'Already connected.'
      if(!spend(s,8500,'Pipeline','capital'))return broke(8500)
      p.asset+=8500
      p.pipeline=true
      p.auto=true
      return 'Pipeline connected · automatic hourly sales'
    case 'tank':
      if(p.capacity>=PUMPS[p.pump].capacity*2)return 'Maximum storage installed.'
      if(!spend(s,2200,'Storage expansion','capital'))return broke(2200)
      p.capacity*=2
      p.asset+=2200
      return 'Storage expanded to '+p.capacity+' bbl'
    case 'cleanup': {
      if(!p.spill)return 'No spill on site.'
      const cost=Math.round(320+p.spill*150)
      if(!spend(s,cost,'Spill cleanup'))return broke(cost)
      p.spill=0
      award(s,15)
      return 'Spill cleaned for '+money(cost)
    }
    case 'retire': {
      if(p.spill)return 'Clean up the spill before retiring.'
      if(p.tank||s.source===id)return 'Sell all oil before retirement.'
      record(s,'Salvaged equipment',p.asset*.5)
      record(s,'Land restoration',-500,'expense')
      Object.assign(p,{status:'held',pump:'',build:0,rate:0,asset:0,service:0,daily:0,disturbed:false,
        paused:false,capacity:0,pipeline:false,auto:false,exhausted:true})
      return 'Equipment salvaged and land restored'
    }
    default:return 'No action available.'
  }
}
export function action(s,verb,id=0,arg) {
  const result=operate(s,verb,Number(id),arg)
  for(const p of s.sites)if(p.status==='producing')refresh(s,p)
  s.notice=result
  checkGoal(s)
  return s.notice
}
