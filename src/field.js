import * as T from 'three';
import {RGBELoader} from '../vendor/RGBELoader.js';
import {world,region,height} from './world.js';
import {pickup,rig,pump,person} from './machines.js';
import {model,audio} from './services.js';
import {cutaway} from './cutaway.js';
import {target,distance} from './map.js';
import {PUMPS} from './sim.js';
const {cos,sin,abs,min,max,PI}=Math,clamp=(x,a,b)=>max(a,min(b,x)),V=(...a)=>new T.Vector3(...a);
export const lenses=['Chase','First person','Inspection','Rig floor','Drone','Cinematic','Overview','Cutaway'];
export const presets=['Low','Balanced','High','Ultra','Photography'];
export const vehicles=['pickup','survey','exploration','equipment','tanker','flatbed','utility','service','seismic','crane','bulldozer','excavator'];
export const spawn=()=>({x:-5,z:6.6,yaw:-1.8,driving:true,car:{x:-5,z:6.6,yaw:-1.8},type:'pickup',speed:0,steer:0,damage:0});
const local=(p,x,z)=>({x:p.x+x,z:p.z+z});
function flat(m,p,y=0){m.position.set(p.x,height(p.x,p.z)+y,p.z);return m}
function remove(m,scene){scene.remove(m);m.traverse(c=>{if(c.isMesh&&!c.userData.shared)c.geometry.dispose()})}
export async function field(g){
 const canvas=document.getElementById('view'),scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.075,1800);
 const params={canvas,antialias:true,alpha:false,powerPreference:'high-performance'};
 const renderer=T.WebGPURenderer?new T.WebGPURenderer(params):new T.WebGLRenderer(params);
 if(renderer.isWebGPURenderer)await renderer.init();
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
 renderer.outputColorSpace=T.SRGBColorSpace;
 const landscape=world(scene,renderer,g.quality),cut=cutaway();
 const [tripod,valves]=await Promise.all(['station','manifold'].map(model));
 new RGBELoader().load('assets/sunset.hdr',tex=>{tex.mapping=T.EquirectangularReflectionMapping;scene.environment?.dispose();scene.environment=tex;scene.environmentIntensity=.52});
 const worker=person(),units=new Map(),markers=new Map(),fleet=new Map();
 let car,current='',az=.55,el=.22,zoom=1,drag,prevQ=-1,scale=1,t=0,frames=0,interval=0,snap=true,delivery=null;
 const position=V(),focus=V(),look=V(),goal=V(),spot=V(),dir=V(),up=V(0,1,0);
 const adjacent=[{x:-24,z:-8,m:pump('standard')},{x:3,z:-33,m:rig()}];
 for(const a of adjacent)scene.add(flat(a.m,a));
 const light=new T.SpotLight(0xffe6b9,0,47,.6,.48,1.4);scene.add(light,light.target);
 function resize(){
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio,[.76,1,1.24,1.6,2][g.quality])*scale);renderer.setSize(innerWidth,innerHeight,false);
 }
 addEventListener('resize',resize);
 function lens(n){
  g.cam=n;g.intro=false;snap=true;az=[0,0,.55,.45,.38,.5,0,.3][n];el=[.26,.01,.25,.06,.75,.17,1.42,.15][n];zoom=1;
 }
 function start(){snap=true;g.cam=0;az=0;el=.26;zoom=1}
 canvas.onpointerdown=e=>{if(g.menu)return;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;if(g.intro)lens(0);
   az-=(e.clientX-drag[0])*.006;el=clamp(el+(e.clientY-drag[1])*.005,g.cam===1?-.85:.015,1.51);
   drag=[e.clientX,e.clientY]
 };
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onwheel=e=>{if(g.intro)lens(0);zoom=clamp(zoom*Math.exp(e.deltaY*.001),.43,3.8)};
 function collision(x,z,r){
  if(landscape.blocked(x,z,r))return true;
  const p=g.player;
  if(!p.driving&&Math.hypot(x-p.car.x,z-p.car.z)<1.5)return true;
  for(const q of [...g.s.sites,...adjacent]){
   if(!q.m&&['open','held'].includes(q.status)&&!q.rivalRate)continue;
   const production=q.pump||q.rivalRate||q===adjacent[0];
   if(x>q.x-(production?5.8:2.4)-r&&x<q.x+(production?7.2:2.4)+r&&z>q.z-(production?5.2:9.1)-r&&z<q.z+2+r)return true
  }
  return false
 }
 function toggleVehicle(){
  const p=g.player;
  if(p.driving){
   if(abs(p.speed)>2){g.toast('Brake before leaving the vehicle.');return}
   const place=[1,-1].map(s=>local(p,s*2.6*cos(p.yaw),-s*2.6*sin(p.yaw))).find(q=>!landscape.blocked(q.x,q.z,.35));
   if(!place)return g.toast('Move the truck to clear ground.');
   p.driving=false;Object.assign(p,place);p.speed=0;
  }else{
   if(distance(p,p.car)>5)return g.toast('Walk within 5 m of the truck. It is the white square on the map.');
   Object.assign(p,p.car);p.driving=true;p.speed=0
  }
  lens(0)
 }
 function movement(dt){
  const p=g.player,k=g.keys;
  const move=Number(!!k.KeyW)-Number(!!k.KeyS),steer=Number(!!k.KeyA)-Number(!!k.KeyD);
  if(move||steer){if(g.intro||![0,1,4,6].includes(g.cam))lens(0);g.started=true}
  if(!drag&&move&&g.cam===0)az*=Math.exp(-dt*3.4);
  const r=region(p.x,p.z);
  if(p.driving){
   const traction=(r===5?.65:r===6?.8:1)*(g.weather==='rain'?.82:1);
   p.steer+=(steer-p.steer)*(1-Math.exp(-6*dt));
   if(move)p.speed+=move*dt*(p.speed*move<0?18:9*traction);
   else p.speed*=Math.exp(-1.45*dt);
   if(k.Space)p.speed*=Math.exp(-6*dt);
   if(abs(p.speed)<.04)p.speed=0;
   p.speed=clamp(p.speed,-8,(['bulldozer','excavator'].includes(p.type)?5:p.type==='crane'?14:26)*traction*(1-p.damage*.004));
   p.yaw+=p.steer*clamp(p.speed/5,-1,1)*dt*(1.85-.021*abs(p.speed));
  }else{
   p.yaw+=steer*dt*2.35;p.speed=move*(k.ShiftLeft||k.ShiftRight?5.7:2.65)
  }
  if(!p.speed)return;
  const n=Math.ceil(dt*abs(p.speed)/.55),r0=p.driving?1.1:.34;
  for(let i=0;i<n;i++){
   const dx=-sin(p.yaw)*p.speed*dt/n,dz=-cos(p.yaw)*p.speed*dt/n;
   const hit=(x,z)=>collision(x,z,r0)||(p.driving&&collision(x-sin(p.yaw)*Math.sign(p.speed)*1.55,z-cos(p.yaw)*Math.sign(p.speed)*1.55,r0));
   if(!hit(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz}
   else if(abs(dx)>.02&&!hit(p.x+dx,p.z))p.x+=dx;
   else if(abs(dz)>.02&&!hit(p.x,p.z+dz))p.z+=dz;
   else{if(g.damage&&p.driving)p.damage=min(100,p.damage+abs(p.speed)*.52);p.speed=0;break}
  }
  if(p.driving)Object.assign(p.car,{x:p.x,z:p.z,yaw:p.yaw});
 }
 function equipment(dt,night){
  const {s,player:p}=g;
  let pumping=0;
  for(const a of adjacent){
   a.m.visible=distance(a,p)<223;
   if(a.m.visible){if(a===adjacent[0])a.m.userData.animate(t,1,.83,night);else a.m.userData.animate(t,1,.42,t*.1%1,0,night)}
  }
  for(const q of s.sites){
   const d=distance(q,p),type=d>182?'':q.rivalRate?'standard':q.pump||(['open','held'].includes(q.status)?'':'rig');
   let item=units.get(q.id);
   if(item&&(item.type!==type||type==='rig'&&item.level!==s.gear.rig)){remove(item.m,scene);scene.remove(item.parts);units.delete(q.id);item=null}
   const show=d<80&&(!type||type==='rig');
   if(show&&!markers.has(q.id)){
    const m=flat(tripod.clone(),local(q,type?4.7:0,type?-5:0));markers.set(q.id,m);scene.add(m)
   }
   if(markers.has(q.id)){
    const m=markers.get(q.id);
    if(!show){scene.remove(m);markers.delete(q.id)}
    else{
      flat(m,local(q,type?4.7:0,type?-5:0));
      m.rotation.y=q.survey?.12*sin(1.8*t):.15;
    }
   }
   if(!type)continue;
   if(!item){
    const m=flat(type==='rig'?rig(s.gear.rig):pump(type),q),parts=flat(valves.clone(),local(q,-4.8,2.7));
    units.set(q.id,item={m,parts,type,level:s.gear.rig});scene.add(m,parts)
   }
   item.parts.visible=type!=='rig'&&(q.build>.82||q.rival);
   if(type==='rig')item.m.userData.animate(t,q.build,q.rpm,q.depth/27%1,q.service,night);
   else{
    const rate=q.rivalRate?.68:q.rate?clamp(q.rate/90,.28,1):0;
    item.m.userData.animate(t,q.rival?1:q.build,rate,night,q.service,q.spill,q.pipeline,q.capacity?q.tank/q.capacity:0);
    pumping=max(pumping,rate/(1+d*.06))
   }
  }
  if(delivery){
   const a=t-delivery.start;
   if(a>8){scene.remove(delivery.m);delivery=null}
   else{
    const x=delivery.q.x+(a<3?a-3:a>5?a-5:0)*10;
    flat(delivery.m,{x,z:delivery.q.z+12});delivery.m.rotation.y=-PI/2;
    delivery.m.userData.animate(t,a<3||a>5?10:0,0,night)
   }
  }
  return pumping
 }
 function haul(q){
  if(delivery)scene.remove(delivery.m);
  const m=pickup('tanker');scene.add(m);delivery={m,start:t,q}
 }
 function draw(dt,simdt,q){
  const {s,player:p,cam}=g,c=p.car,weather=g.weather;
  if(prevQ!==g.quality){scale=1;prevQ=g.quality;resize()}
  if(!g.menu){
   interval+=dt;frames++;
   if(interval>2){
    const hz=frames/interval,old=scale;
    if(g.quality<4)scale=clamp(scale+(hz<24?-.09:hz>48?.05:0),.68,1);
    if(scale!==old)resize();interval=frames=0;g.fps=Math.round(hz)
   }
  }
  t+=simdt;
  const hour=(s.day%1)*24,night=clamp((abs(hour-12)-5.23)*1.25,0,1);
  landscape.update(p.x,p.z,t,hour,weather,g.quality);
  if(p.type!==current){
    if(car)scene.remove(car);current=p.type;
    if(!fleet.has(current))fleet.set(current,pickup(current));
    car=fleet.get(current);scene.add(car)
  }
  const sx=sin(c.yaw),cz=cos(c.yaw);
  const pitch=Math.atan2(height(c.x+1.6*sx,c.z+1.6*cz)-height(c.x-1.6*sx,c.z-1.6*cz),3.2);
  const roll=Math.atan2(height(c.x+cz,c.z-sx)-height(c.x-cz,c.z+sx),2);
  flat(car,c,.006+.017*sin(t*18)*min(1,abs(p.speed)*.15));car.rotation.set(-pitch,c.yaw,roll,'YXZ');
  car.userData.animate(t,p.driving?p.speed:0,p.steer,night);car.userData.inCab(cam===1&&p.driving);
  worker.visible=!p.driving&&cam!==1;flat(worker,p);worker.rotation.y=p.yaw;worker.userData.animate(t,p.speed);
  const pumpSound=equipment(simdt,night);
  const rigging=['setup','installing'].includes(q?.status)||!!q?.service;
  audio({speed:p.speed,driving:p.driving,rpm:q?.rpm||0,pump:pumpSound,build:+rigging,weather,vol:g.menu||g.paused?0:g.vol,t});
  if(cam===7&&q){cut(renderer,s,q,t,az);return}
  let yaw=az,tilt=el,r=10;
  look.set(p.x,height(p.x,p.z)+(p.driving?1.38:1.4),p.z);
  if(g.intro){
   goal.set(2.15,height(0,0)+3.15,13.25);look.set(-3.55,height(0,0)+1.73,2.25)
  }else if(cam===1){
   if(p.driving){car.updateMatrixWorld();goal.set(...car.userData.cab).applyMatrix4(car.matrixWorld)}
   else goal.set(p.x,height(p.x,p.z)+1.68+.035*sin(t*12)*min(1,abs(p.speed)),p.z);
   yaw+=p.yaw;look.set(-sin(yaw)*cos(el),-sin(el)+(p.driving?pitch:0),-cos(yaw)*cos(el)).add(goal)
  }else{
   if(cam===0){yaw+=p.yaw;r=p.driving?(current==='pickup'?8.6:12):5.3}
   if(cam===4)r=53;
   if(cam===6)r=180;
   if(q&&[2,3,5].includes(cam)){
    const well=q.pump||q.rivalRate,isRig=['setup','drilling','strike','dry'].includes(q.status);
    look.set(q.x+(well?1:0),height(q.x,q.z)+(isRig?6.2:well?2.9:1),q.z-(isRig?1.6:well?1.1:0));
    r=isRig?18.8:well?15:6.5;
    if(cam===3){r=6;look.y=height(q.x,q.z)+2.55;look.z=q.z-.3}
    if(cam===5){yaw+=t*.093;tilt+=.08*sin(t*.23);r*=1.22}
   }else if(cam===5)yaw+=t*.11;
   goal.set(sin(yaw)*cos(tilt),sin(tilt),cos(yaw)*cos(tilt)).multiplyScalar(r*zoom).add(look);
   goal.y=max(goal.y,height(goal.x,goal.z)+.42);
  }
  const k=snap||cam===1||g.intro?1:1-Math.exp(-dt*(cam===0?13:7));
  position.lerp(goal,k);focus.lerp(look,k);snap=false;
  camera.position.copy(position);camera.lookAt(focus);camera.updateMatrixWorld();
  camera.getWorldDirection(dir);g.heading=Math.atan2(dir.x,-dir.z)*180/PI;
  light.position.copy(car.position).add(V(-sx*2,1.25,-cz*2));light.target.position.copy(car.position).add(V(-sx*20,0,-cz*20));light.intensity=night*104;
  const mark=target(s,g.dest);
  spot.set(mark.x,height(mark.x,mark.z)+2.6,mark.z).project(camera);
  g.marker={left:(spot.x+1)*50,top:(1-spot.y)*50,visible:spot.z<1&&spot.z>0&&abs(spot.x)<.91&&abs(spot.y)<.68};
  renderer.render(scene,camera)
 }
 return {movement,draw,toggleVehicle,lens,haul,start,gpu:!!renderer.isWebGPURenderer}
}
