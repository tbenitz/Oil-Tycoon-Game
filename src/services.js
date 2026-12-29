import * as T from 'three';

// Both stores hold self-contained snapshots. Newer valid data wins after an interrupted save.
let dbPromise,queue=Promise.resolve();
function db(){
 return dbPromise??=new Promise((resolve,reject)=>{
   const req=indexedDB.open('black-gold-companies',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('saves');
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
 });
}
async function transact(key,val){
 const d=await db();
 return new Promise((resolve,reject)=>{
  const tx=d.transaction('saves',val?'readwrite':'readonly'),store=tx.objectStore('saves');
  const q=val?store.put(val,key):store.get(key);
  tx.oncomplete=()=>resolve(q.result);tx.onabort=()=>reject(tx.error)
 });
}
async function disk(key,val){
 const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('black-gold',{create:true});
 const file=await dir.getFileHandle('company-'+key+'.json',{create:!!val});
 if(!val)return JSON.parse(await (await file.getFile()).text());
 const out=await file.createWritable();await out.write(JSON.stringify(val));await out.close();
}
export async function read(slot){
 const rows=await Promise.allSettled([transact(slot),disk(slot)]);
 return rows.map(r=>r.value).filter(v=>v?.version===1&&v?.s?.sites?.length===48&&v?.player).sort((a,b)=>b.time-a.time)[0];
}
export function save(data){
 const v=structuredClone({...data,version:1,time:Date.now()});
 return queue=queue.then(async()=>{
 const ok=await Promise.allSettled([transact(v.slot,v),disk(v.slot,v)]);
 return ok.some(r=>r.status==='fulfilled');
 });
}

// Bob exports static, single-primitive GLB meshes with accessor-aligned vectors.
export async function model(name){
 const b=await (await fetch('assets/'+name+'.glb')).arrayBuffer(), size=new DataView(b).getUint32(12,true);
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,size))), group=new T.Group();
 function attr(i){
  const a=d.accessors[i],v=d.bufferViews[a.bufferView],n=a.type==='VEC3'?3:1;
  const ArrayType={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType];
  return new T.BufferAttribute(new ArrayType(b,28+size+(v.byteOffset||0)+(a.byteOffset||0),n*a.count),n)
 }
 const mats=d.materials.map(({pbrMetallicRoughness:m})=>new T.MeshStandardMaterial({
    color:new T.Color(...m.baseColorFactor.slice(0,3)),metalness:m.metallicFactor,roughness:m.roughnessFactor}));
 for(const node of d.nodes){
  const p=d.meshes[node.mesh].primitives[0],g=new T.BufferGeometry();
  g.setAttribute('position',attr(p.attributes.POSITION));g.setAttribute('normal',attr(p.attributes.NORMAL));g.setIndex(attr(p.indices));
  const m=new T.Mesh(g,mats[p.material]);m.castShadow=m.receiveShadow=true;m.name=node.name;group.add(m);
 }
 return group
}

let ac,master,noise,drone,rotor,wind,rumble,gravel,lastHit=0;
function channel(hz,shape,q=.6){
 const src=shape?ac.createOscillator():ac.createBufferSource(),vol=ac.createGain(),filter=ac.createBiquadFilter();
 if(shape){src.type=shape;src.frequency.value=hz;filter.frequency.value=300}
 else{src.buffer=noise;src.loop=true;filter.type='bandpass';filter.frequency.value=hz}
 filter.Q.value=q;vol.gain.value=0;src.connect(filter).connect(vol).connect(master);src.start();
 return (gain,frequency)=>{vol.gain.setTargetAtTime(gain,ac.currentTime,.09);if(frequency)(shape?src:filter).frequency.setTargetAtTime(frequency,ac.currentTime,.04)}
}
export function unlock(){
 if(ac){if(ac.state==='suspended')ac.resume();return}
 ac=new AudioContext();master=ac.createGain();master.connect(ac.destination);master.gain.value=.34;
 noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);
 const buf=noise.getChannelData(0);for(let i=0;i<buf.length;i++)buf[i]=Math.random()*2-1;
 drone=channel(48,'sawtooth');rotor=channel(120,'triangle');wind=channel(420);rumble=channel(150,0,2);gravel=channel(1600);
}
export function chime(strike=false,metal=false){
 if(!ac)return;
 (strike?[220,330,440,554,660]:metal?[111,617,1234]:[523,784]).forEach((hz,i)=>{
 const t=ac.currentTime+i*(metal?.006:.092),o=ac.createOscillator(),g=ac.createGain();
 o.type=metal?'triangle':'sine';o.frequency.value=hz;g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.15,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+(strike?1:.32));
 o.connect(g).connect(master);o.start(t);o.stop(t+1.1)
 })
}
export function audio({speed,driving,rpm,pump,build,weather,vol,t}){
 if(!ac)return;
 const v=Math.min(1,Math.abs(speed)*.05),cycle=.5+.5*Math.sin(t*2);
 master.gain.setTargetAtTime(vol,ac.currentTime,.1);
 drone(.14*rpm+(driving?.046+v*.085:0)+.034*pump,36+v*63+rpm*57);
 rotor(.09*rpm+.05*pump*cycle+.067*build,97+rpm*112+cycle*60*build);
 wind(.042+.016*Math.sin(t*.83)+(['dust','wind','rain'].includes(weather)?.13:0),390+98*Math.sin(t*.34));
 gravel(.14*v+(weather==='rain'?.17:0)+.09*build,1800+200*cycle);
 rumble(.13*pump*cycle+.5*rpm+.22*v+.14*build,100+rpm*74);
 if((build||rpm>.3||pump>.2&&cycle>.992)&&t-lastHit>(build?.85:rpm>.3?1.8:2.5)){lastHit=t;chime(false,true)}
}

