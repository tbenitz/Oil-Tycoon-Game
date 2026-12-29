import {height,region} from './world.js';
import {REGIONS} from './sim.js';
export const depot=i=>({id:-1-i,x:i%4*900,z:Math.floor(i/4)*900-230,name:REGIONS[i]+' depot',region:i});
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const target=(s,id)=>id<0?depot(-1-id):s.sites[id];
const c=document.createElement('canvas');c.width=1440;c.height=720;
const ctx=c.getContext('2d');
let drawn=false;
function base(){
 const data=ctx.createImageData(1440,720),levels=[];
 for(let y=0;y<720;y++){
  let prev;
  for(let x=0;x<1440;x++){
   const wx=x*2.5-450,wz=y*2.5-450,h=height(wx,wz),k=region(wx,wz),i=(x+y*1440)*4;
   const tier=Math.floor(h/1.6),ridge=(tier!==prev||levels[x]!==tier)?12:0;
   prev=levels[x]=tier;
   const color=h< -2.68?[33,66,77]:[[52,61,51],[83,60,43],[45,60,57],[38,61,49],[61,74,69],[86,96,100],[42,68,65],[71,62,47]][k];
   for(let j=0;j<3;j++)data.data[i+j]=color[j]+ridge+h*.4+Math.sin(999*i)*3;
   data.data[i+3]=255
  }
 }
 ctx.putImageData(data,0,0);ctx.setTransform(.4,0,0,.4,180,180);
 function line(x,z,x2,z2,w,color){
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x2,z2);ctx.stroke()
 }
 for(let i=0;i<8;i++){
  const u=i%4*900,v=Math.floor(i/4)*900;
  for(let n=-450;n<=450;n+=100){
   line(u+n,v-450,u+n,v+450,1.4,'#eaf8ee16');line(u-450,v+n,u+450,v+n,1.4,'#eaf8ee16')
  }
  for(const x of [-280,0,280])for(let n=-450;n<450;n+=10){
   const f=z=>u+x-12+5*Math.sin(z*.021);
   line(f(v+n),v+n,f(v+n+10),v+n+10,6,'#dbd5bc92')
  }
  for(const n of [12,292,-218])line(u-450,v+n,u+450,v+n,n<0?12:6,'#e2d8bd9e');
 }
 drawn=true
}
export function drawMap(canvas,g,big=false,i=0){
 if(!drawn)base();
 const {s,player:p}=g,w=canvas.width,h=canvas.height,k=w/(big?900:750),x0=big?i%4*900:p.x,z0=big?Math.floor(i/4)*900:p.z;
 const x=v=>w/2+(v-x0)*k,y=v=>h/2+(v-z0)*k,pen=canvas.getContext('2d');
 pen.fillStyle='#1b282c';pen.fillRect(0,0,w,h);
 pen.drawImage(c,x(-450),y(-450),k*3600,k*1800);
 const dest=target(s,g.dest);
 pen.beginPath();pen.moveTo(x(p.x),y(p.z));pen.lineTo(x(dest.x),y(dest.z));
 pen.strokeStyle='#ffbf3d';pen.lineWidth=3;pen.setLineDash([8,7]);pen.stroke();pen.setLineDash([]);
 const sites=[...s.sites,...REGIONS.map((_,i)=>depot(i))];
 for(const q of sites){
  if(big&&q.region!==i)continue;
  const a=x(q.x),b=y(q.z),color=q.id<0?'#9bd6ff':q.rival?'#fa9368':q.owner?'#6adead':q.survey?'#fbe7ab':'#cfd8d6';
  if(Math.abs(a-w/2)>w/2+40||Math.abs(b-h/2)>h/2+40)continue;
  const sel=big?g.selected===q.id:g.dest===q.id;
  if(big&&q.id>=0){
   const l=62*Math.sqrt(q.acres/100);
   pen.fillStyle=color+'19';pen.strokeStyle=color+'80';pen.lineWidth=1.5;
   pen.fillRect(a-l,b-l,l*2,l*2);pen.strokeRect(a-l,b-l,l*2,l*2)
  }
  pen.save();pen.translate(a,b);pen.rotate(q.id<0?0:Math.PI/4);
  pen.fillStyle=sel?'#ffbd3e':color;pen.strokeStyle='#172322';pen.lineWidth=3;
  const r=big?14:10;pen.fillRect(-r,-r,2*r,2*r);pen.strokeRect(-r,-r,2*r,2*r);
  if(sel){pen.strokeStyle='#ffbd3e';pen.lineWidth=2;pen.strokeRect(-r-5,-r-5,2*r+10,2*r+10)}
  pen.restore();
  if(big){
   pen.font='bold 19px Arial';pen.textAlign='center';pen.fillStyle='#0b151ce8';const label=q.id<0?'Delivery depot':q.name;
   const ww=pen.measureText(label).width+19;
   pen.fillRect(a-ww/2,b+30,ww,32);pen.fillStyle='#fff';pen.fillText(label,a,b+53);
  }
 }
 if(!p.driving){pen.fillStyle='#fff';pen.fillRect(x(p.car.x)-6,y(p.car.z)-6,12,12)}
 pen.save();pen.translate(x(p.x),y(p.z));pen.rotate(-p.yaw);pen.fillStyle='white';pen.strokeStyle='#122b35';pen.lineWidth=3;pen.beginPath();pen.moveTo(0,-17);pen.lineTo(12,13);pen.lineTo(0,8);pen.lineTo(-12,13);pen.closePath();pen.fill();pen.stroke();pen.restore();
 pen.fillStyle='#0c171bbd';pen.beginPath();pen.arc(w-32,32,22,0,2*Math.PI);pen.fill();pen.fillStyle='white';pen.font='bold 22px Arial';pen.textAlign='center';pen.fillText('N',w-32,40);
 if(!big){pen.fillStyle='#111b';pen.fillRect(10,h-42,92,31);pen.fillStyle='#fff';pen.font='bold 18px Arial';pen.fillText('100 m',56,h-20);pen.fillRect(24,h-13,64,2)}
 if(big)canvas.onclick=e=>{
  const px=(e.offsetX/canvas.clientWidth-.5)*900+x0,pz=(e.offsetY/canvas.clientHeight-.5)*900+z0;
  const q=sites.find(q=>q.region===i&&Math.hypot(q.x-px,q.z-pz)<108);
  if(q){g.selected=q.id;g.open('map')}
 }
}
export function compass(canvas,angle,heading){
 const p=canvas.getContext('2d');p.clearRect(0,0,540,94);p.textAlign='center';
 for(let i=-12;i<=12;i++){
  const degrees=5*(Math.round(angle/5)+i),k=((degrees%360)+360)%360,x=270+(degrees-angle)*5.3;
  p.globalAlpha=Math.min(1,Math.max(0,(270-Math.abs(270-x))/70));
  p.fillStyle='#fff';p.fillRect(x,46,2,k%15?8:16);
  if(k%15===0){p.font=k%45?'18px Arial':'26px Barlow';p.fillText(k%45?k:['N','NE','E','SE','S','SW','W','NW'][k/45],x,36)}
 }
 p.globalAlpha=1;p.fillStyle='#ffbd3e';p.beginPath();p.moveTo(260,80);p.lineTo(270,65);p.lineTo(280,80);p.fill();
 const delta=((heading-angle+540)%360+360)%360-180;
 p.save();p.translate(270+Math.max(-248,Math.min(248,delta*5.3)),53);p.rotate(.785);p.fillRect(-7,-7,14,14);p.restore()
}
