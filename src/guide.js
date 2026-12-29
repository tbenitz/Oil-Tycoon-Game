export const topics=['First well','Controls','Geology','Drilling','Production','Money'];
const eia='https://www.eia.gov/energyexplained/oil-and-petroleum-products/where-our-oil-comes-from-in-depth.php',
 usgs='https://pubs.usgs.gov/pp/1240c/report.pdf#page=45',
 beam='https://www.osha.gov/etools/oil-and-gas/glossary-of-terms-b';
const lesson=[
 ['Your first shipment',[
 ['Read the land','Start at Cottonwood. Press F to survey. A strong anomaly makes the site interesting, but the signal cannot identify the fluid. Compare the indicated depth with the reach of your rig.'],
 ['Choose your rights','Press F again. Leasing leaves more money for the rig and pump. A partner takes a larger share of every sale. Buying removes royalties.'],
 ['Set up and drill','Deploy the rig at the marked pad. After the mast locks, hold Space and use ↑ and ↓ to follow the green throttle band. Release to cool down. X shows the cutaway.'],
 ['Make a sale','After an oil strike, review pump costs and choose a unit. Watch installation, then let the tank fill. Select Sell via tanker to collect revenue. For regular sales, hire a driver or buy Fleet dispatch and enable daily collection.']
 ]],
 ['Move around the field',[
 ['Drive or walk','Use W / S to accelerate and brake or reverse. A / D steer. On foot, hold Shift to run. Stop and press E to exit. Stand beside the vehicle and press E to return. Use Recover vehicle in Settings if stuck.'],
 ['Look around','Drag the view to orbit and scroll to zoom. C cycles camera angles. V opens camera selection. H hides the interface for photos. X toggles the well cross-section at a site.'],
 ['Find a site','M opens the map. Select a region and a plot, then set a waypoint. The amber line shows direction, not a navigable route. White diamonds are prospects. Green means yours, orange means a rival and blue squares are depots.'],
 ['Manage time','P pauses. Select the clock to change speed or skip time. Menus pause the simulation. Manual drilling runs at 1×. B opens the company and Esc opens saves and settings.']
 ]],
 ['Why wells miss',[
 ['Oil lives in tiny spaces','Crude can collect in connected pores in sandstone beneath a seal such as dense shale. Rock geometry, the availability of migrating oil, and the timing of trapping all matter.'],
 ['Survey signals','Seismic reflections reveal changes underground. The game reduces many kinds of geological evidence to one uncertain depth range. Better instruments narrow the estimate. Water and gas are logged but only crude is saleable here.'],
 ['Read the section','Press X at a pad to see the logged rock and the current depth. Drag to rotate and use Slice to inspect neighboring rock. Blue points indicate water, purple gas, and gold oil. The rod projects onto each slice. Vertical scale is compressed.'],
 ['Dry at this depth','A dry result only applies to the interval tested. A better rig can go deeper at greater expense. Packing preserves the well log.']
 ],[[eia,'EIA · Exploration'],[usgs,'USGS · Reservoir rocks']]],
 ['Read the rig',[
 ['Tune to the layer','The green band is specific to this game. A high throttle in hard rock increases heat and bit wear. Reduce it when load rises. Too little throttle makes progress slow.'],
 ['Manage the stop','Release Space or the drill button to stop. Overheating locks the bit until it cools to 57° in the simulation. Service replaces the bit and replenishes supplies. Maintenance costs cash.'],
 ['Keep what you learn','An oil-bearing layer pauses drilling. Review its estimated value or continue deeper. Well log lists previously encountered fluids. If you run short of cash, open Company → Credit.']
 ]],
 ['From crank to crude',[
 ['Follow the motion','The motor turns a crank. Connecting arms rock a walking beam. Its curved horsehead lifts and lowers a rod string connected to a downhole pump. Check valves let the pump move fluid upward over a cycle.'],
 ['Watch the tank','Your pump runs while you explore. It stops at full storage, a leak, depletion, a service outage or a manual pause. Check the Wells tab for the cause.'],
 ['Decline is normal','Pressure and flow decline as you extract the recoverable fraction. A faster pump brings sales forward and increases daily costs. It cannot create additional oil. Empty the tank, clean any spill and retire exhausted sites.']
 ],[[beam,'OSHA · Beam pumping unit']]],
 ['Know your margin',[
 ['Cash is different from profit','Output goes into inventory until sold. A sale generates revenue. Subtract freight, royalties, payroll, drilling, interest and other running costs for operating profit. Equipment purchases reduce cash and add resale value.'],
 ['Choose a route','A tanker can sell your whole tank for a fee. Load a personal delivery to drive to any blue depot for lower freight. A pipeline has a large upfront cost and low per-barrel charges. A 30-day contract cushions price moves in both directions.'],
 ['Treat time as a cost','Weekly loan installments include principal and interest. Skipping days also pays wages and runs pumps. Sales must cover those drains. Use the ledger, take a short field contract or seek restructuring if available.']
 ]]
];
export function guide(g){
 const [title,items,sources]=lesson[g.topic];
 return `<div class="grid"><div><h2>${title}</h2><p>These controls, costs, readings and rates are fictional. This guide explains the game only.</p>
 <canvas id="diagram" width="640" height="338"></canvas>
 <label>Illustration speed<input type="range" id="demo" value="1" min="0" max="2" step=".1"></label>
 ${sources?.map(([url,name])=>`<a href="${url}" target="_blank" rel="noopener">${name}</a>`).join(' &nbsp; ')||''}
 </div><div>${items.map(([k,v],i)=>`<h3><b>0${i+1}</b> &nbsp; ${k}</h3><p>${v}</p>`).join('')}</div></div>`
}
let phase=0;
export function illustrate(dt,topic){
 const c=document.getElementById('diagram');if(!c)return;
 phase+=dt*Number(document.getElementById('demo').value)*2;
 const pen=c.getContext('2d'),beam=topic===4||topic===5;
 function line(x,y,x2,y2,w,color){pen.strokeStyle=color;pen.lineWidth=w;pen.beginPath();pen.moveTo(x,y);pen.lineTo(x2,y2);pen.stroke()}
 function label(txt,x,y,color='#fff'){pen.font='21px Barlow';pen.fillStyle=color;pen.fillText(txt,x,y)}
 pen.fillStyle='#121b20';pen.fillRect(0,0,640,338);
 const colors=['#896142','#c59b67','#45434a','#976039','#5e463e'];
 for(let j=0;j<5;j++){
  pen.fillStyle=colors[j];pen.beginPath();pen.moveTo(0,338);
  for(let x=0;x<=640;x+=4)pen.lineTo(x,151+j*39-Math.sin(x*.011-1)*j*6);
  pen.lineTo(640,338);pen.fill()
 }
 for(let i=0;i<160;i++){
  pen.fillStyle='#ffbe37';pen.beginPath();const x=164+i*1.83;
  pen.arc(x,274-Math.sin(x*.011-1)*19+Math.sin(i*134.51)*13,2+i%3*.43,0,Math.PI*2);pen.fill()
 }
 const gold='#ffc14e',white='#e8edef',x=320;
 if(beam){
  const a=Math.sin(phase)*22,b=Math.cos(phase)*22;
  line(394,147,440,57,9,white);line(490,147,440,57,9,white);
  line(320,57+a,560,57-a,11,gold);line(560,57-a,560+b,116-a,7,white);
  line(560,116,560+b,116-a,14,gold);line(320,57+a,320,255+a,6,white);
  line(320,245+a,320,266+a,18,gold);
  for(let i=0;i<6;i++){const y=252-((phase*20+i*23)%133);line(304,y,304,y-8,6,gold)}
  label('Walking beam',25,48);label('Rod string',25,96);label('Downhole pump',25,250);
  line(155,42,301,56+a,1,white);line(121,91,313,103,1,white);line(170,245,305,255+a,1,white)
 }else{
  for(const dx of [-1,1]){line(x,24,x+dx*45,151,6,white);for(let i=1;i<=4;i++)line(x+dx*i*9,24+i*25,x-dx*(i+1)*9,49+i*25,3,white)}
  const end=162+(.5-.5*Math.cos(phase*.42))*102;
  line(320,48,320,end,8,white);line(320,end-7,320,end+4,18,gold);
  label('Exploration well',34,79);label('Seal',40,240);label('Oil in rock pores',431,324,gold);line(170,74,286,74,1,white);line(82,234,215,218,1,white);line(418,316,372,273,1,gold)
 }
}
