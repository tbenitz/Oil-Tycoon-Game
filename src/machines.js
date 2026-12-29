// BLACK GOLD | Articulated machinery
// Model space: metres, +Y up, -Z forward. Only joints require separate meshes.
// The atlas supplies steel, enamel, rubber and glass in one PBR material.
import * as T from 'three';

const pi=Math.PI, tau=2*pi, {sin,cos,sqrt}=Math, sides=[-1,1];
const clamp=x=>Math.max(0,Math.min(1,x)), ramp=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const black=0x252628,coal=0x181919,rubber=0x292826,steel=0x52585a,iron=0x393f42,bright=0xbac1bd,chrome=0xd8dfdd,
      white=0xe3dec9, gold=0xf8ad22, orange=0xde5b1a, red=0xb53821, rust=0x884630, petrol=0x146373, glass=0x3f5b6a;
let surface;
function material(){
  if(surface)return surface;
  const size=512, albedo=new Uint8Array(size*size*4), orm=new Uint8Array(size*size*4);
  let seed=839; const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(x+y*size),k=(x>>8)+2*(y>>8),u=x%256,v=y%256,
      scratch=Math.min(u,v,255-u,255-v)<2 && rand()<.45,grain=rand(),
      stain=sin((x+12*cos(y*.09))*.18)*cos(0.071*y)+.5*sin(x*.34+y*.003),
      wear=(stain+grain>2.26||scratch) && k<2, fade= k===3?(.54+.44*v/256):(.87+grain*.11+stain*.037);
    albedo.set(wear?[184,132,97,255]:[255*fade,254*fade,251*fade,255].map(n=>Math.min(255,n)),i);
    orm.set([255,wear?208:[102,63,210,36][k]+grain*17,[51,162,5,94][k],255],i);
  }
  function map(p){const m=new T.DataTexture(p,size,size);m.magFilter=T.LinearFilter;m.minFilter=T.LinearMipMapLinearFilter;m.generateMipmaps=true;m.needsUpdate=true;return m}
  const props=map(orm);
  return surface=new T.MeshStandardMaterial({vertexColors:true,map:map(albedo),roughnessMap:props,metalnessMap:props,metalness:1,roughness:1});
}
const metals=new Set([steel,iron,bright,chrome]), tyres=new Set([black,coal,rubber]);
const cube=new T.BoxGeometry(), axis=V(0,1,0), cylinders=new Map(), spheres=new T.SphereGeometry(1,12,8);
function cylinder(n){if(!cylinders.has(n))cylinders.set(n,new T.CylinderGeometry(1,1,1,n));return cylinders.get(n)}
function joint(root,x=0,y=0,z=0){
  const node=new T.Group();node.position.set(x,y,z);root.add(node);return node;
}
function light(root){
  const g=joint(root);g.lamp=new T.MeshBasicMaterial({vertexColors:true});return g;
}
// Batch each rigid part once. Preserve normals and indices, including beveled edges.
function add(g,geo,color,x,y,z,sx,sy,sz,orient){
  const b=g.buffers??={p:[],n:[],c:[],uv:[],i:[]}, offset=b.p.length/3;
  const {position:p,normal:n,uv}=geo.attributes, c=new T.Color(color);
  const q=orient?.isQuaternion?orient:new T.Quaternion().setFromEuler(new T.Euler(...(orient||[0,0,0])));
  const m=new T.Matrix4().compose(V(x,y,z),q,V(sx,sy,sz)),nm=new T.Matrix3().getNormalMatrix(m),v=V();
  const k=metals.has(color)?1:tyres.has(color)?2:color===glass?3:0;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(m);b.p.push(v.x,v.y,v.z);
    v.fromBufferAttribute(n,i).applyNormalMatrix(nm);b.n.push(v.x,v.y,v.z);
    b.c.push(c.r,c.g,c.b);
    b.uv.push((k%2)*.5+.003+.494*clamp(uv.getX(i)),(k>>1)*.5+.003+.494*clamp(uv.getY(i)));
  }
  if(geo.index) for(const i of geo.index.array)b.i.push(offset+i);
  else for(let i=0;i<p.count;i++)b.i.push(offset+i);
}
const models=new Map();
function finish(group,key){
  let parts=models.get(key),index=0;
  if(!parts){parts=[];models.set(key,parts)}
  group.traverse(g=>{
    const b=g.buffers;
    if(!b)return;
    let geo=parts[index];
    if(!geo){
      geo=parts[index]=new T.BufferGeometry();
      for(const [name,a,count] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['color',b.c,3]])
        geo.setAttribute(name,new T.Float32BufferAttribute(a,count));
      geo.setIndex(b.i);
    }
    const mesh=new T.Mesh(geo,g.lamp||material());
    mesh.userData.shared=true;mesh.castShadow=!g.lamp;mesh.receiveShadow=!g.lamp;g.add(mesh);delete g.buffers;index++;
  });
  return group;
}
function box(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){add(g,cube,c,x,y,z,w,h,d,[rx,ry,rz])}
function ball(g,c,x,y,z,w,h,d){add(g,spheres,c,x,y,z,w,h,d)}
function cyl(g,c,x,y,z,r,length,dir='y',n=12){
  add(g,cylinder(n),c,x,y,z,r,length,r,dir==='x'?[0,0,pi/2]:dir==='z'?[pi/2,0,0]:null);
}
function bar(g,c,a,b,r,square=false){
  const from=V(...a),to=V(...b),center=from.clone().lerp(to,.5),delta=to.sub(from),len=delta.length();
  if(len<.0001)return;
  add(g,square?cube:cylinder(8),c,center.x,center.y,center.z,square?r*2:r,len,square?r*2:r,new T.Quaternion().setFromUnitVectors(axis,delta.normalize()));
}
function hose(g,c,r,...pts){
  const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
  const geo=new T.TubeGeometry(path,pts.length*3,r,6,false);add(g,geo,c,0,0,0,1,1,1);geo.dispose();
}
function plate(g,c,pts,depth,x,y,z,ry=0,bevel=.014){
  const shape=new T.Shape(pts.map(([a,b])=>new T.Vector2(a,b)));
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel});
  geo.translate(0,0,-depth/2);geo.computeBoundingBox();
  const {min,max}=geo.boundingBox,{position:p,uv}=geo.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)-min.x)/(max.x-min.x),(p.getY(i)-min.y)/(max.y-min.y));
  add(g,geo,c,x,y,z,1,1,1,[0,ry,0]);geo.dispose();
}
function hoop(g,c,x,y,z,r,t,dir='z',segments=20){
  const geo=new T.TorusGeometry(r,t,6,segments);
  add(g,geo,c,x,y,z,1,1,1,dir==='y'?[pi/2,0,0]:dir==='x'?[0,pi/2,0]:null);geo.dispose();
}
let contactTexture;
const contactPlane=new T.PlaneGeometry();
function shade(g,x,z,w,d,opacity=.62){
  // Texture alpha works consistently on both WebGPU and WebGL 2.
  if(!contactTexture){
    const k=64,rgba=new Uint8Array(k*k*4);
    for(let i=0;i<k;i++)for(let j=0;j<k;j++){
      const u=2*i/(k-1)-1,v=2*j/(k-1)-1;
      rgba[(i+k*j)*4+3]=255*clamp(1-u**4-v**4);
    }
    contactTexture=new T.DataTexture(rgba,k,k);contactTexture.needsUpdate=true;
    contactTexture.magFilter=contactTexture.minFilter=T.LinearFilter;
  }
  const mesh=new T.Mesh(contactPlane,new T.MeshBasicMaterial({map:contactTexture,opacity,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  mesh.userData.shared=true;mesh.scale.set(w,d,1);mesh.rotation.x=-pi/2;mesh.position.set(x,.052,z);g.add(mesh);
}
function tyre(g,s,x,r,z,duals=false){
  const steering=joint(g,x*s,r,z), rotor=joint(steering);
  const width=r*.72, hub=s*width/2;
  cyl(rotor,rubber,0,0,0,r*.97,width,'x',24);
  if(duals)cyl(rotor,rubber,-s*width*1.06,0,0,r,width,'x',24);
  for(let j=0;j<24;j++){
    const a=j*tau/24;
    box(rotor,black,0,sin(a)*r*.973,cos(a)*r*.973,width*1.014,r*.145,r*.051,-a,0,.15*(j%2?1:-1));
  }
  hoop(rotor,black,hub,0,0,r*.744,r*.044,'x');
  cyl(rotor,bright,hub,0,0,r*.59,.039,'x',24);
  cyl(rotor,iron,hub*1.105,0,0,r*.5,.029,'x',20);
  hoop(rotor,chrome,hub*1.12,0,0,r*.48,.016,'x');
  cyl(rotor,steel,hub*1.22,0,0,r*.34,.059,'x');
  cyl(rotor,bright,hub*1.39,0,0,r*.17,.07,'x');
  for(let i=0;i<6;i++)cyl(rotor,chrome,hub*1.46,r*.26*sin(i*pi/3),r*.26*cos(i*pi/3),.018,.02,'x',6);
  return {steering,rotor,r};
}
function runningGear(g,long,axles){
  const wheels=[],r=long?.5:.423,w=long?1.02:.87;
  for(const z of axles){
    cyl(g,iron,0,r,z,.082,2*w,'x');ball(g,steel,0,r,z,.21,.16,.18);
    for(const s of sides){
      wheels.push(tyre(g,s,w,r,z,long&&z>0));
      for(let j=0;j<3;j++)box(g,steel,s*.52,r+.095+j*.026,z,.11,.022,1.24-j*.22);
      box(g,rubber,s*w,r*.85,z+r+.13,.37,r*1.27,.032);
    }
  }
  let angle=0,last=0;
  return (time,speed,steer)=>{
    angle=(angle-speed*Math.min(.1,Math.max(0,time-last))/r)%tau;last=time;
    for(const [i,t] of wheels.entries()){t.rotor.rotation.x=angle;if(i<2)t.steering.rotation.y=steer*.43}
  }
}
// Raised cast lettering and the fleet plate share the vehicle draw call.
function stamp(g,text,x,y,z,pixel,c){
  const letters={
   A:[2,5,7,5,5],B:[6,5,6,5,6],C:[7,4,4,4,7],G:[7,4,5,5,7],D:[6,5,5,5,6],
   O:[7,5,5,5,7],L:[4,4,4,4,7],K:[5,5,6,5,5],0:[7,5,5,5,7],7:[7,1,2,2,2],1:[2,6,2,2,7],'-':[0,0,7,0,0]
  };
  [...text].forEach((ch,i)=>letters[ch]?.forEach((bits,j)=>{
    for(let k=0;k<3;k++)if(bits&(4>>k))box(g,c,x+((i-(text.length-1)/2)*4+k-1)*pixel,y+(2-j)*pixel,z,pixel,pixel,pixel*.28);
  }));
}
function cabin(body,lights,panels,c,long=false){
  const front=-2.52, wind=long?-.22:-.88, rear=long?.86:.58, top=long?2.04:1.96, sill=1.287;
  box(body,c,0,.813,-.93,1.89,.116,3.15);
  box(body,c,0,1.016,(front+wind)/2,1.89,.49,wind-front);
  for(const sign of sides)box(body,c,.898*sign,1.016,(rear+wind)*.5,.096,.481,rear-wind);
  box(body,c,0,1.24,(front+wind)/2,1.83,.185,wind-front);
  box(body,c,0,1.34,(front+wind)/2,1.38,.054,wind-front-.045);
  box(body,black,0,1.01,front-.018,1.81,.514,.073);
  for(let j=0;j<7;j++)box(body,j===3?chrome:steel,0,.856+j*.058,front-.07,1.17,.022,.056);
  box(body,chrome,0,1.021,front-.102,.25,.111,.039);box(body,red,0,1.021,front-.126,.176,.062,.012);
  box(body,bright,0,.665,front-.045,1.997,.185,.194);
  box(body,black,0,.55,front-.045,1.842,.056,.148);
  box(body,white,0,.638,front-.145,.374,.145,.014);
  const rise=top-sill,slant=.347, roofFront=wind+slant,glassLen=Math.hypot(rise,slant);
  box(panels,glass,0,sill+rise*.5,wind+slant/2,1.774,glassLen,.033,Math.atan2(slant,rise));
  box(body,c,0,top,(rear+roofFront)/2,1.85,.087,rear-roofFront+.12);
  box(body,c,0,top+.045,(rear+roofFront)/2,1.7,.042,rear-roofFront+.015);
  box(body,c,0,(top+.69)/2,rear,1.84,top-.69,.057);
  box(panels,glass,0,top-.318,rear+.035,1.56,.495,.027);
  box(body,black,0,sill-.06,wind+.06,1.82,.16,.42);
  box(body,iron,0,sill+.026,wind+.1,1.78,.049,.346);
  for(const s of sides){
    const x=s*.92;
    box(body,black,s*.479,1.07,rear-.204,.736,.63,.3,.085);
    ball(body,rubber,s*.479,1.51,rear-.209,.232,.159,.103);
    box(body,black,s*.479,.81,rear-.428,.858,.236,.619);
    box(body,chrome,x*1.016,.922,(front+rear)/2,.058,.043,rear-front);
    box(body,rubber,s*.837,1.153,(rear+wind)/2,.069,.231,rear-wind);
    box(body,black,s*.791,1.143,wind+.633,.123,.069,.398);
    box(body,white,x*1.022,1.064,(front+rear)/2,.055,.109,rear-front);
    box(body,black,x*1.025,1.277,(rear+wind)/2,.042,.036,rear-wind);
    for(const a of [wind+.015,rear-.081])box(body,rust,s*.951,.98,a,.015,.567,.014);
    box(body,chrome,s*.968,1.203,rear-.231,.048,.052,.189);
    box(body,black,s*.768,1.047,-2.603,.519,.402,.055);
    box(lights,0xffedc7,s*.768,1.115,-2.635,.368,.171,.034);
    box(lights,orange,s*.768,.919,-2.636,.365,.081,.034);
    box(body,c,x,.811,(wind+rear)/2,.12,.31,rear-wind);
    box(body,bright,s*.94,.56,(wind+rear)/2,.26,.066,rear-wind+.05);
    bar(body,c,[x,sill,wind],[x*.957,top,roofFront],.047,true);
    bar(body,chrome,[x*1.014,sill,wind],[x*.971,top,roofFront],.01,true);
    box(body,c,x*.974,top-rise/2,rear-.062,.082,rise,.17);
    const mid=wind+.437;
    box(body,black,x*.98,sill+rise*.5,mid,.036,rise,.034);
    plate(panels,glass,[[wind,0],[rear-.106,0],[rear-.106,rise],[roofFront,rise]],.022,x*.97,sill,0,-pi/2,0);
    bar(body,bright,[x,1.296,wind+.288],[1.119*s,1.446,wind+.244],.022);
    box(body,black,s*1.145,1.483,wind+.242,.234,.181,.092);
    box(body,bright,s*1.145,1.483,wind+.296,.204,.151,.016);
    box(body,steel,s*.424,1.344,wind-.014,.701,.021,.027,0,.045);
    if(long){
      cyl(body,bright,x*1.11,1.81,rear+.13,.069,1.93);
      cyl(body,steel,x*1.11,1.47,rear+.13,.092,.954);
      cyl(body,coal,x*1.11,2.778,rear+.13,.058,.016);
    }
  }
  const instruments=joint(body),wheel=joint(instruments,-.493,1.27,wind+.471);
  box(instruments,rubber,0,1.181,wind+.151,1.738,.255,.381);
  box(instruments,black,-.491,1.292,wind+.261,.586,.17,.19,-.131);
  box(instruments,steel,-.491,1.292,wind+.353,.543,.137,.014,-.131);
  const needles=[];
  for(const [x,r] of [[-.543,.065],[-.386,.059],[-.671,.042],[-.277,.034]]){
    const y=1.29,z=wind+.374;
    cyl(instruments,chrome,x,y,z,r,.041,'z',20);
    cyl(instruments,coal,x,y,z+.015,r*.924,.021,'z',20);
    for(let i=-5;i<=5;i++){
      const a=i*.458;
      box(instruments,i>3?red:white,x+r*.777*sin(a),y+r*.777*cos(a),z+.028,.004,r*.212,.004,0,0,-a);
    }
    const needle=joint(instruments,x,y,z+.032);
    box(needle,orange,0,r*.38,0,.004,r*.861,.005);needles.push(needle);
    cyl(instruments,bright,x,y,z+.037,.007,.014,'z',8);
  }
  for(const x of [.301,.675,-.816]){
    box(instruments,bright,x,1.233,wind+.35,.117,.066,.016);
    for(let i=0;i<4;i++)box(instruments,black,x,1.209+i*.016,wind+.369,.104,.01,.026);
  }
  box(instruments,black,.013,1.211,wind+.353,.341,.189,.066);
  box(instruments,petrol,.013,1.239,wind+.392,.188,.044,.018);
  for(const x of [-.121,.149])cyl(instruments,steel,x,1.233,wind+.411,.024,.039,'z');
  for(let i=0;i<6;i++)box(instruments,bright,-.091+.042*i,1.154,wind+.389,.031,.014,.016);
  cyl(instruments,iron,-.493,1.27,wind+.372,.048,.21,'z');
  hoop(wheel,black,0,0,0,.179,.019,'z',28);
  for(const a of [pi,1.53,-1.53])bar(wheel,black,[0,0,0],[sin(a)*.174,cos(a)*.174,0],.021,true);
  box(wheel,black,0,0,.022,.126,.067,.032);
  box(wheel,bright,0,0,.042,.063,.023,.007);
  box(wheel,red,0,0,.048,.042,.011,.006);
  const indicator=(speed,steer)=>{
    wheel.rotation.z=steer*2.77;
    needles[0].rotation.z=2.29-4.58*clamp(Math.abs(speed)/36);
    needles[1].rotation.z=1.545-3.399*clamp(Math.abs(speed)%12/12);
    needles[2].rotation.z=-.672;needles[3].rotation.z=.44;
  };
  instruments.visible=false;
  if(long)for(let j=-2;j<=2;j++)box(lights,gold,j*.33,top+.067,roofFront,.111,.054,.16);
  return {instruments,indicator};
}
function fenders(g,c,z){
  for(const s of sides){
    const x=s*.985;
    const pts=[[-.648,.669],[-.578,.935],[-.363,1.065],[.356,1.065],[.58,.935],[.648,.669],[.548,.669],[.462,.872],[.318,.952],[-.318,.952],[-.462,.872],[-.548,.669]];
    plate(g,c,pts,.069,x,0,z,-pi/2,.01);
    for(let i=0;i<5;i++)bar(g,black,[s*1.032,pts[11-i][1],z+pts[11-i][0]],[s*1.032,pts[10-i][1],z+pts[10-i][0]],.026);
  }
}
function tanker(g){
  cyl(g,white,0,1.885,3.318,.949,4.37,'z',28);
  for(const z of [1.141,5.495])ball(g,white,0,1.885,z,.943,.943,.239);
  for(let j=0;j<5;j++)hoop(g,bright,0,1.885,1.226+1.038*j,.95,.041);
  for(const s of sides){
    box(g,red,.947*s,1.885,3.318,.028,.227,4.31);
    box(g,steel,.939*s,1.096,3.318,.159,.065,4.285);
    for(const z of [1.74,4.74])box(g,iron,s*.344,1.054,z,.45,.316,.222);
  }
  for(const z of [2,3.44,4.79])cyl(g,iron,0,2.84,z,.242,.122);
  for(const x of [-.21,.21])cyl(g,bright,x,1.952,5.805,.025,2.135);
  for(let j=0;j<8;j++)cyl(g,bright,0,.987+j*.284,5.804,.022,.438,'x');
  box(g,orange,.489,1.692,5.716,.289,.289,.027,0,0,.785);
}
function hydraulicTruck(g){
  const pivot=joint(g,0,1.257,3.389),arm=joint(pivot,0,.723,0),extension=joint(arm),hook=joint(extension,0,0,-4.624);
  box(g,iron,0,1.058,3.431,2.228,.363,3.868);
  cyl(g,steel,0,1.264,3.389,.963,.203,'y',24);
  box(pivot,gold,0,.378,.329,1.921,.627,1.914);
  box(pivot,iron,.649,1.051,.344,.763,.849,1.131);
  box(pivot,glass,.649,1.119,.344,.789,.67,1.161);
  box(pivot,gold,.649,1.487,.344,.813,.071,1.183);
  for(const x of [-.729,.729])box(pivot,iron,x,.384,1.319,.487,.514,.166);
  box(arm,gold,0,0,-1.559,.471,.469,3.967);
  for(const z of [-.428,-3.405])box(arm,iron,0,0,z,.53,.539,.166);
  box(extension,bright,0,0,-3.462,.34,.329,2.391);
  cyl(extension,iron,0,0,-4.677,.212,.398,'x',16);
  cyl(hook,black,0,-.352,0,.018,.674);box(hook,gold,0,-.658,0,.216,.199,.132);
  hoop(hook,steel,0,-.814,0,.089,.025);
  const hydraulic=linkage(pivot,chrome,.082,.748);
  return (t,speed)=>{
    const lift=clamp(1-Math.abs(speed)/3);
    const angle=.378+lift*(.278+.183*sin(.831*t));
    arm.rotation.x=angle;pivot.rotation.y=lift*.67*sin(.58*t);hook.rotation.x=-angle;
    extension.position.z=-lift*(.461+.45*sin(.623*t));
    hydraulic(0,.13,-.277,0,.723+1.346*sin(angle),-1.346*cos(angle));
  }
}
function crawler(type){
  const g=new T.Group(),dig=type==='excavator',cab=joint(g),panels=joint(cab),lamps=light(cab);
  const x=dig?-.719:0,front=dig?-.908:-.767,back=dig?.368:.684;
  shade(g,0,0,3.196,4.611,.65);
  box(g,iron,0,.539,0,1.714,.462,3.459);
  const tracks=[];
  for(const s of sides){
    const cx=1.122*s;
    box(g,rubber,cx,.471,0,.547,.854,2.814);
    for(const z of [-1.415,1.415])cyl(g,rubber,cx,.47,z,.426,.547,'x',20);
    const hubs=[];
    for(let j=-3;j<=3;j++){
      const z=j*.471,rad=Math.abs(j)===3?.389:.224,cy=Math.abs(j)===3?.469:.342;
      cyl(g,black,cx,cy,z,rad,.563,'x',16);
      cyl(g,gold,cx,cy,z,rad*.8,.612,'x',16);
      cyl(g,iron,cx,cy,z,rad*.42,.676,'x',12);
      if(Math.abs(j)===3){
        const h=joint(g,cx,cy,z);hubs.push(h);
        for(let n=0;n<7;n++)cyl(h,steel,.316*s,.246*sin(n*tau/7),.246*cos(n*tau/7),.042,.028,'x',8);
      }
    }
    // Shared moving shoes travel around two sprockets. An instanced mesh
    // keeps each track at a single draw call as the vehicle turns.
    const track=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:0x383636,metalness:.38,roughness:.811}),54);
    track.userData.shared=true;track.castShadow=true;track.receiveShadow=true;track.instanceMatrix.setUsage(T.DynamicDrawUsage);
    g.add(track);
    const m=new T.Matrix4(),v=V(.633,.056,.124);
    let shift=0;
    tracks.push((dt,speed,steer)=>{
      const D=2.83,R=.436,H=pi*R,perimeter=2*(D+H),ds=dt*speed*(1+s*.47*steer);
      shift=(shift+ds+perimeter)%perimeter;
      for(const h of hubs)h.rotation.x-=ds/R;
      for(let j=0;j<track.count;j++){
        const f=(j*perimeter/track.count+shift)%perimeter;let y,z,a;
        if(f<D){y=.471+R;z=D/2-f;a=0}
        else if(f<D+H){a=-(f-D)/R;y=.471+R*cos(a);z=-D/2+R*sin(a)}
        else if(f<2*D+H){y=.471-R;z=-D/2+(f-D-H);a=-pi}
        else {a=-pi-(f-2*D-H)/R;y=.471+R*cos(a);z=D/2+R*sin(a)}
        m.makeRotationX(a);m.scale(v);m.setPosition(cx,y,z);track.setMatrixAt(j,m);
      }
      track.instanceMatrix.needsUpdate=true;
    });
  }
  cyl(g,iron,0,.934,0,.743,.396,'y',20);
  box(cab,gold,0,1.174,.083,2.507,.293,2.886);
  box(cab,gold,0,1.612,1.162,2.463,.613,.899);
  box(cab,black,0,1.768,1.626,2.084,.278,.048);
  for(let j=0;j<7;j++)box(cab,steel,0,1.662+j*.034,1.655,1.794,.016,.02);
  for(const s of sides){
    box(cab,rubber,x+s*.519,1.54,(front+back)*.5,.092,.337,back-front);
    for(const z of [front,back])box(cab,black,x+s*.519,2.122,z,.096,1.727,.104);
    box(panels,glass,x+s*.519,2.274,(front+back)/2,.032,1.143,back-front);
    box(lamps,0xffedcd,x+s*.431,2.903,front-.087,.191,.11,.111);
    box(lamps,red,s*1.112,1.409,1.618,.188,.094,.048);
    bar(cab,black,[x+.511*s,2.624,front],[x+.776*s,2.581,front+.068],.021);
    box(cab,iron,x+.774*s,2.478,front+.067,.121,.237,.086);
    box(cab,bright,x+.774*s,2.478,front+.119,.098,.209,.021);
  }
  box(cab,gold,x,2.981,(front+back)/2,1.246,.159,back-front+.231);
  box(cab,black,x,1.523,back-.118,.692,.217,.571);
  box(cab,black,x,1.901,back-.036,.678,.77,.214);
  for(const z of [front,back])box(panels,glass,x,2.144,z,1.063,1.56,.036);
  for(const s of sides){
    box(cab,rubber,x+s*.423,1.692,.007,.185,.473,.791);
    bar(cab,steel,[x+s*.391,1.889,-.208],[x+s*.359,2.121,-.292],.024);
    ball(cab,black,x+s*.359,2.136,-.304,.036,.067,.044);
  }
  cyl(cab,iron,.864,2.123,1.054,.087,1.119);cyl(cab,black,.864,2.69,1.054,.108,.057);
  let motion;
  if(dig){
    box(cab,gold,.689,1.568,-.303,.973,.551,1.856);
    const boom=joint(cab,.289,1.719,-.771),elbow=joint(boom,0,1.918,-1.274),bucket=joint(elbow,0,-1.924,-.143);
    for(const s of sides){
      cyl(boom,iron,.177*s,0,0,.196,.074,'x',16);
      cyl(elbow,iron,.177*s,0,0,.202,.074,'x',16);
      cyl(bucket,iron,.184*s,0,0,.162,.088,'x');
    }
    plate(boom,gold,[[.131,-.088],[.009,1.536],[-1.183,2.121],[-1.448,1.884],[-.436,1.263],[-.16,-.053]],.306,0,0,0,-pi/2);
    plate(elbow,gold,[[.177,.324],[-.164,.397],[-.281,-1.914],[-.048,-1.951]],.297,0,0,0,-pi/2);
    plate(bucket,steel,[[.114,.081],[-.222,.077],[-.492,-.202],[-.488,-.616],[-.233,-.854],[.386,-.871],[.193,-.517]],.878,0,0,0,-pi/2);
    for(let j=-2;j<=2;j++)box(bucket,bright,j*.181,-.806,.411,.106,.086,.216);
    const boomRod=linkage(cab,chrome,.059,.551),elbowRod=linkage(boom,chrome,.064,.65),bucketRod=linkage(elbow,chrome,.047,.854);
    motion=(t,v,on)=>{
      const p=on?0:clamp(1-Math.abs(v)*.224),a=.121+p*(.181+.356*sin(t*.93)),b=.336+p*.624*sin(t*.93-.758),c=.248+.62*sin(t*.93+1.971)*p;
      cab.rotation.y=p*.611*sin(t*.696);
      boom.rotation.x=a;elbow.rotation.x=b;bucket.rotation.x=c;
      boomRod(.289,1.479,-1.369,.289,1.719+1.265*cos(a)+.433*sin(a),-.771+1.265*sin(a)-.433*cos(a));
      elbowRod(0,1.679,-.253,0,1.918+.378*cos(b),-1.274+.378*sin(b));
      bucketRod(.204,-.23,-.137,.204,-1.924+.287*sin(c),-.143-.287*cos(c));
    }
  }else{
    box(cab,gold,0,1.59,-1.367,1.621,.92,1.018);box(cab,black,0,1.618,-1.899,1.403,.746,.063);
    for(let j=0;j<11;j++)box(cab,steel,0,1.287+.064*j,-1.935,1.298,.027,.034);
    const blade=joint(cab,0,.719,-2.418);
    plate(blade,gold,[[.109,.683],[-.11,.695],[.021,.15],[-.063,-.296],[-.303,-.61],[-.107,-.664],[.169,-.34]],3.223,0,0,0,-pi/2);
    box(blade,steel,0,-.626,-.213,3.39,.124,.219,.237);
    for(let i=-7;i<=7;i++)cyl(blade,bright,i*.211,-.616,-.332,.03,.027,'z',6);
    const struts=[];
    for(const s of sides){
      box(blade,iron,1.546*s,.008,-.127,.127,1.298,.398);
      struts.push([linkage(cab,chrome,.074,.951),linkage(cab,iron,.108),s]);
    }
    motion=(t,v)=>{
      const y=.749+.198*clamp(Math.abs(v)*.39)+.231*(1+cos(.87*t));
      blade.position.y=y;
      for(const [top,low,s] of struts){
        top(1.019*s,1.378,-.659,1.029*s,y+.295,-2.258);
        low(1.518*s,.502,-.036,1.538*s,y-.238,-2.291);
      }
    }
  }
  let last=0;
  g.userData.cab=[x,2.482,back-.384];g.userData.inCab=on=>{panels.visible=!on;if(on)cab.rotation.y=0};
  g.userData.animate=(t,speed=0,steer=0,night=0)=>{
    const dt=Math.max(0,Math.min(.105,t-last));last=t;
    for(const track of tracks)track(dt,speed,steer);
    motion(t,speed,!panels.visible);lamps.lamp.color.setScalar(.796+night*3.485);
  };
  g.userData.animate(0);return finish(g,type);
}

export function pickup(type='pickup'){
  if(type==='bulldozer'||type==='excavator')return crawler(type);
  const long=['tanker','flatbed','seismic','rig','equipment','crane'].includes(type);
  const g=new T.Group(),body=joint(g),lights=light(body),panels=joint(body);
  const color=({pickup:0xa53822,service:0xc6c2a6,survey:petrol,exploration:0x3f655b,tanker:white,flatbed:0x274e60,utility:gold})[type]??orange;
  const axles=long?[-1.71,3.32,4.49]:[-1.637,1.65], end=long?5.564:2.529;
  const wheels=runningGear(g,long,axles);
  body.position.y=long?.274:0;
  shade(g,0,(end-2.5)*.5,2.92,end+3.632);
  box(body,iron,0,.572,(end-2.3)/2,1.27,.186,end+2.3);
  const dashboard=cabin(body,lights,panels,color,long);
  if(!long){
    box(body,steel,0,.741,1.614,1.88,.103,1.854);
    for(let i=-6;i<=6;i++)box(body,rubber,i*.12,.8,1.635,.051,.031,1.791);
    for(const s of sides){
      box(body,color,s*.86,.975,1.601,.175,.571,1.851);
      box(body,white,s*.951,1.064,1.601,.016,.109,1.851);
      box(body,bright,s*.955,.928,1.601,.028,.043,1.851);
      box(body,black,s*.862,1.272,1.601,.192,.026,1.872);
      box(body,iron,.7*s,.899,1.65,.279,.316,.785);
      box(body,color,.71*s,1.047,1.65,.291,.057,.793);
      cyl(body,iron,s*.667,.436,2.263,.054,.665,'z');
      for(const z of axles)if(s===1)fenders(body,color,z);
      box(body,bright,s*.788,.615,2.67,.066,.044,.036);
    }
    box(body,color,0,.98,end,1.881,.553,.098);
    box(body,black,0,1.246,end,.966,.027,.118);
    box(body,white,0,1.064,end+.054,1.603,.11,.021);
    box(body,chrome,0,1.185,end+.068,.305,.07,.039);
    stamp(body,'BLACK GOLD',0,.881,end+.056,.022,white);
    box(body,steel,0,.99,.898,1.568,.391,.366);
    box(body,bright,0,1.194,.898,1.568,.054,.376);
    for(const x of [-.542,.542])box(body,black,x,1.129,1.088,.132,.083,.024);
    if(type==='survey'||type==='exploration'){
      cyl(body,chrome,.54,1.867,1.35,.031,2.126);cyl(body,white,.54,2.906,1.35,.164,.092);
      for(const z of [1.53,2.192])box(body,gold,-.187,1.025,z,.757,.422,.48);
    }else if(type!=='pickup'){
      for(const x of [-.659,.659]){box(body,white,x,1.427,1.613,.495,.39,1.86);for(const z of [1,1.61,2.22])box(body,iron,x,1.43,z,.528,.038,.134)}
      box(lights,orange,0,2.082,.261,.69,.098,.164);
    }else{
      cyl(body,rubber,-.192,.933,1.664,.409,.276,'y',20);cyl(body,steel,-.192,1.07,1.664,.24,.031);
      box(body,red,.416,1.039,2.009,.204,.458,.325);box(body,black,.416,1.293,2.008,.144,.087,.214);
      bar(body,black,[-.801,1.365,-1.183],[-.85,2.355,-1.171],.008);
    }
  }else{
    box(body,steel,0,.78,3.229,2.383,.156,4.764);
    if(type==='tanker')tanker(body);
    else for(let i=0;i<10;i++)box(body,0x816245,(i-4.5)*.219,.889,3.22,.211,.052,4.682);
    for(const s of sides){
      cyl(body,bright,s*.867,.499,1.776,.265,1.534,'z');
      for(const z of [1.29,2.262])hoop(body,steel,s*.867,.499,z,.265,.019);
      for(let i=0;i<12;i++)box(body,i%2?red:white,1.194*s,.787,1.102+i*.387,.02,.066,.36);
    }
    if(type==='seismic'||type==='equipment'){
      box(body,gold,0,1.584,3.218,2.137,1.363,3.192);
      for(const x of [-1.073,1.073])for(let j=0;j<9;j++)box(body,iron,x,1.209+j*.088,3.862,.023,.05,1.36);
      for(const x of [-.786,.786])cyl(body,chrome,x,1.186,5.113,.156,2.238);
      box(body,black,0,.327,5.113,1.987,.177,.487);
    }
  }
  for(const x of [-.871,.871]){
    box(body,black,x,.99,end+.067,.176,.441,.073);
    box(lights,0xef2816,x,1.074,end+.111,.149,.218,.037);
    box(body,white,x,.92,end+.111,.149,.061,.037);
    box(lights,red,x,.833,end+.111,.15,.087,.038);
  }
  box(body,bright,0,.622,end+.022,2.022,.152,.24);
  box(body,black,0,.625,end+.144,.466,.174,.031);
  box(body,white,0,.625,end+.166,.393,.148,.017);
  stamp(body,'BG-071',0,.625,end+.177,.0134,black);
  box(body,iron,0,.452,end+.15,.092,.095,.424);ball(body,chrome,0,.54,end+.33,.051,.051,.051);
  const jib=type==='crane'?hydraulicTruck(body):null;
  g.userData.cab=[-.493,long?1.941:1.654,long?.517:.121];
  g.userData.inCab=on=>{panels.visible=!on;dashboard.instruments.visible=on};
  g.userData.animate=(t,speed=0,steer=0,night=0)=>{
    if(jib)jib(t,speed);
    if(dashboard.instruments.visible)dashboard.indicator(speed,steer);
    wheels(t,speed,steer);const motion=clamp(Math.abs(speed)/8);
    body.position.y=(long?.274:0)+motion*.016*(sin(t*10)+.39*sin(t*18));
    body.rotation.x=motion*.0055*sin(t*7);body.rotation.z=motion*steer*-.038;
    lights.lamp.color.setScalar(.79+night*2.4);
  };
  if(jib)jib(0,0);
  return finish(g,'truck:'+type);
}
// Telescoping or pin-ended member. End points stay attached as equipment moves.
function linkage(root,c,r,sleeve=0){
  const node=joint(root), rod=joint(node), barrel=joint(node), a=V(),v=V();
  cyl(rod,c,0,.5,0,r,1);
  if(sleeve){
    cyl(barrel,red,0,sleeve/2,0,r*1.6,sleeve);
    for(const y of [.071,sleeve-.05])cyl(barrel,iron,0,y,0,r*1.82,.098);
  }
  return (x,y,z,X,Y,Z)=>{
    a.set(x,y,z);v.set(X,Y,Z).sub(a);
    node.position.copy(a);rod.scale.y=Math.max(.0001,v.length());
    node.quaternion.setFromUnitVectors(axis,v.normalize());
  }
}
function guard(g,x,y,z,len,dir='z',h=.97){
  const count=Math.ceil(len/1.47),dx=dir==='x'?1:0,dz=1-dx;
  for(let i=0;i<=count;i++)cyl(g,gold,x+dx*(i/count-.5)*len,y+h/2,z+dz*(i/count-.5)*len,.026,h);
  for(const level of [.48,1])cyl(g,gold,x,y+level*h,z,.026,len+.045,dir);
  box(g,gold,x,y+.062,z,dx*len+.036,.112,dz*len+.036);
}
function motor(g,x,y,z,c=petrol){
  cyl(g,c,x,y,z,.283,1.178,'x',18);
  for(let i=0;i<10;i++)cyl(g,c,x-.32+i*.081,y,z,.321,.035,'x',18);
  for(const s of sides)box(g,iron,x+s*.357,y-.293,z,.141,.105,.561);
  box(g,black,x,y+.297,z,.365,.156,.311);
  cyl(g,black,x-.607,y,z,.216,.058,'x');
}
function wheelValve(g,x,y,z){
  cyl(g,red,x,y,z,.151,.316,'z');
  cyl(g,bright,x,y,z+.264,.031,.339,'z');
  hoop(g,red,x,y,z+.415,.184,.023);
  for(let i=0;i<3;i++)bar(g,red,[x,y,z+.415],[x+cos(i*tau/3)*.18,y+sin(i*tau/3)*.18,z+.415],.017);
}
function cabinet(g,x,y,z){
  box(g,white,x,y+.63,z,.746,1.26,.401);
  box(g,iron,x,y+.998,z+.201,.591,.336,.04);
  for(let i=0;i<3;i++){
    const X=x+(i-1)*.178;
    cyl(g,white,X,y+1.038,z+.222,.071,.029,'z');
    box(g,black,X,y+1.049,z+.241,.009,.073,.009,0,0,(i-1)*.62);
    cyl(g,[red,gold,0x40834b][i],X,y+.893,z+.241,.032,.034,'z');
  }
  box(g,gold,x,y+.594,z+.209,.346,.137,.026);
  for(let j=0;j<5;j++)box(g,steel,x,y+.159+j*.048,z+.217,.403,.021,.029);
  for(const x0 of [-.266,.266])box(g,steel,x+x0,y+.586,z+.233,.024,.221,.046);
}
function mastFrame(m){
  const levels=8,step=1.443;
  for(const s of sides){
    for(const z of [-1.41,.073]){
      bar(m,white,[s*.849,0,z],[s*.514,step*levels,z],.077,true);
      for(let j=0;j<levels;j++){
        const y=j*step,w=.849-j*.335/levels, next=w-.335/levels,pa=[s*w,y,z],pb=[s*next,y+step,z===.073?-1.41:.073];
        const c=j%3===1?orange:white;
        bar(m,c,pa,pb,.033,true);
        if(z<0){
          bar(m,c,pa,[-s*next,y+step,z],.034,true);
          bar(m,white,pa,[-s*w,y,z],.044,true);
          bar(m,white,pa,[s*w,y,.073],.045,true);
        }
        box(m,j%3===1?red:white,s*w,y,z,.194,.187,.194);
      }
    }
    bar(m,steel,[s*.349,0,-.324],[s*.349,11.60,-.324],.042,true);
    bar(m,bright,[s*.319,1.261,-1.22],[s*.319,11.92,-1.22],.016);
    cyl(m,iron,s*.243,11.79,-.439,.316,.162,'x',24);
    cyl(m,bright,s*.243,11.79,-.439,.114,.195,'x');
    bar(m,iron,[s*.51,11.486,-1.41],[s*.51,11.486,.073],.076,true);

  }
  // Access ladder, cage and the crown block.
  for(const z of [-1.236,-.78])bar(m,gold,[.917,0,z],[.589,11.61,z],.023);
  for(let j=0;j<=35;j++)cyl(m,gold,.92-j*.00943,j*.33,-1.008,.021,.49,'z',7);
  for(let j=0;j<=8;j++)hoop(m,gold,1.025-j*.021,3.375+j*.942,-1.007,.361,.021,'y',12);
  box(m,red,0,11.579,-.614,1.393,.2,1.878);
  box(m,red,0,11.849,-1.319,1.32,.4,.346);
  for(const s of sides){
    guard(m,s*.644,11.636,-.618,1.778,'z',.675);
    bar(m,bright,[s*.51,11.412,-1.378],[s*.288,12.086,-.567],.061,true);
  }
  box(m,iron,0,12.09,-.494,1.253,.116,.251);
  // Split platform leaves the top-drive rails and pipe string unobstructed.
  box(m,red,0,7.536,-1.119,1.971,.14,1.037);
  for(const s of sides)box(m,red,s*.79,7.536,-.129,.389,.14,1.001);
  guard(m,-.878,7.602,-.621,1.909,'z',.861);guard(m,0,7.602,-1.59,1.77,'x',.861);
}
export function rig(level=0){
  const root=new T.Group(),truck=joint(root),chassis=pickup('flatbed');
  chassis.position.z=-6.202;truck.add(chassis);
  shade(truck,0,-.29,4.73,5.941,.436);
  const deck=joint(truck), mast=joint(truck,0,1.522,0), lamps=light(mast), lowerLamps=light(deck);
  box(deck,iron,0,.86,-.384,2.224,.402,2.764);
  box(deck,steel,0,1.189,-.174,3.634,.245,2.979);
  for(const s of sides){
    box(deck,red,1.222*s,1.238,-2.131,.397,.176,5.551);
    box(deck,black,1.685*s,1.264,-.164,.266,.166,2.858);
    for(let j=0;j<11;j++)box(deck,j%2?coal:gold,1.722*s,1.207,-1.45+j*.259,.193,.193,.255);
    guard(deck,s*1.777,1.31,-.147,2.864);
    guard(deck,s*1.234,1.31,1.23,1.022,'x');
    cyl(deck,iron,.839*s,1.477,-.664,.115,1.856,'z');
    for(const z of [-1.418,.073]){
      cyl(deck,steel,.85*s,1.514,z,.154,.345,'x');
      cyl(deck,chrome,.85*s,1.514,z,.078,.382,'x');
    }
    for(let j=0;j<3;j++)box(deck,steel,1.224*s,1.36+j*.211,-3.64,.32,.106,3.277);
    for(let j=0;j<7;j++){
      const x=s*(.908+(j%3)*.199),y=1.505+Math.floor(j/3)*.188;
      cyl(deck,iron,x,y,-3.521,.091,3.654,'z');cyl(deck,coal,x,y,-1.683,.073,.034,'z');
      cyl(deck,bright,x,y,-1.824,.098,.132,'z');
    }
    box(deck,orange,s*.678,1.836,-4.404,.531,1.104,1.058);
    for(let j=0;j<4;j++)box(deck,iron,s*.678,1.953+j*.089,-3.866,.344,.05,.035);
    box(deck,iron,s*.639,2.054,-2.855,.151,1.499,.312);
    cyl(deck,iron,s*.54,2.255,-2.833,.539,.109,'x',20);
    for(const z of [-.914,-4.856])cyl(deck,black,s*1.087,.758,z,.158,1.363,'x');
    bar(deck,gold,[s*.704,.846,2.167],[s*.704,2.136,1.161],.035);
    for(const j of [0,4])cyl(deck,gold,s*.704,.457+.514*j/2,2.167-.236*j,.032,.931);
    for(const y of [6.871,11.292]){
      box(mast,black,s*.72,y,.144,.42,.336,.255,.38);
      box(lamps,0xffe5b4,s*.72,y-.059,.273,.37,.276,.036,.38);
    }
    box(lowerLamps,orange,s*1.673,1.188,1.345,.255,.136,.038);
  }
  for(let j=0;j<5;j++){
    box(deck,steel,0,.197+j*.235,2.27-j*.239,1.406,.066,.281);
    box(deck,gold,0,.194+j*.235,2.409-j*.239,1.428,.063,.028);
  }
  for(const x of [-.613,.613])bar(deck,iron,[x,.058,2.405],[x,1.193,1.216],.054,true);
  cyl(deck,black,0,2.255,-2.833,.376,1.066,'x');
  for(let j=0;j<24;j++)cyl(deck,steel,-.498+j*.043,2.255,-2.833,.397,.029,'x',18);
  cabinet(deck,1.292,1.291,.302);motor(deck,0,1.646,-4.375,red);
  hose(deck,rubber,.052,[1.059,1.834,.234],[.793,1.439,.395],[.443,1.4,.169],[.22,1.5,0]);
  cyl(deck,iron,0,.598,0,.292,1.192);
  for(const y of [.136,.491,.719,1.476])cyl(deck,y<1?red:gold,0,y,0,.391,.108,'y',20);
  cyl(deck,iron,0,1.558,0,.341,.116,'y',20);
  mastFrame(mast);
  // Additional equipment travels with the same mast on each fleet tier.
  if(level>=1)for(const x of [-1.23,1.23]){
    cyl(deck,white,x,1.754,-4.271,.223,2.066,'z',16);
    for(const z of [-4.916,-3.578])hoop(deck,steel,x,1.754,z,.229,.021);
  }
  if(level>=2){
    for(const s of sides){
      box(mast,petrol,s*.834,3.689,-.687,.047,1.364,1.219);
      for(let j=0;j<level;j++)box(mast,gold,s*.864,3.182+.21*j,-.689,.036,.116,.965);
    }
  }
  if(level>=3){
    for(const s of sides){
      box(deck,iron,s*1.58,1.271,-3.717,.353,.155,3.139);
      guard(deck,1.73*s,1.343,-3.707,3.141);
      box(deck,petrol,1.285*s,2.071,-2.706,.697,.783,1.101);
      for(let j=0;j<6;j++)box(deck,black,1.641*s,1.885+.074*j,-2.705,.031,.044,.933);
    }
  }
  const actuators=[],legs=[];
  for(const s of sides){
    const stay=linkage(truck,bright,.015);
    actuators.push(a=>stay(.248*s,1.595,-5.25,.51*s,1.522+cos(a)*10.98,sin(a)*10.98-1.41));
    const piston=linkage(truck,chrome,.075,2.2);
    actuators.push((a)=>piston(1.018*s,1.512,-3.711,.83*s,1.522+cos(a)*5.097-sin(a)*.556,sin(a)*5.097+cos(a)*.556-1.41));
    for(const z of [-.882,-4.857]){
      const leg=joint(truck,0,0,z),foot=joint(leg);
      box(leg,bright,-.56*s,.753,0,1.286,.198,.189);cyl(leg,red,0,.854,0,.153,.832);
      cyl(leg,gold,0,1.218,0,.176,.143);cyl(foot,chrome,0,.353,0,.094,.624);
      box(foot,steel,0,.065,0,.541,.129,.561);cyl(foot,iron,0,.13,0,.181,.104);
      legs.push((slide,drop)=>{leg.position.x=s*(1.298+slide*1.164);foot.position.y=.408*(1-drop)});
    }
  }
  const drive=joint(mast),rotary=joint(drive),string=joint(mast),bit=joint(mast),hoist=joint(mast),cables=joint(mast);
  box(drive,red,0,.125,-.171,.905,1.224,.756);
  box(drive,orange,0,.051,.241,.792,.587,.276);
  for(let j=0;j<5;j++)box(drive,iron,0,.012+j*.057,.393,.551,.027,.022);
  cyl(drive,steel,0,.921,-.113,.316,.525);cyl(drive,bright,0,1.179,-.113,.355,.117);
  for(const s of sides){
    cyl(drive,bright,s*.422,.035,.051,.084,1.313);
    cyl(cables,steel,s*.217,.5,-.131,.022,1);
  }
  cyl(rotary,iron,0,-.597,0,.298,.398);cyl(rotary,gold,0,-.84,0,.216,.227,'y',8);
  for(let i=0;i<4;i++)box(rotary,coal,cos(i*pi/2)*.211,-.84,sin(i*pi/2)*.211,.062,.225,.081,0,-i*pi/2);
  cyl(string,bright,0,.5,0,.119,1);
  for(let i=0;i<3;i++){
    const a=tau*i/3;
    cyl(bit,gold,sin(a)*.098,0,cos(a)*.098,.085,.241,'y',8);
    ball(bit,steel,sin(a)*.102,-.124,cos(a)*.098,.092,.101,.092);
  }
  cyl(bit,iron,0,.172,0,.152,.192);
  cyl(hoist,red,0,0,0,.174,.291);cyl(hoist,iron,0,.152,0,.172,.059);
  if(level>=5)box(drive,gold,0,.474,.342,.675,.177,.22);
  if(level>=4)for(const s of sides){
    box(drive,petrol,s*.492,.299,-.121,.216,.979,.52);
    cyl(drive,chrome,s*.49,.706,-.128,.12,.421);
    if(level>=5){
      for(let j=0;j<5;j++)box(lamps,0x49ffd8,s*.648,5.677+.271*j,.084,.133,.188,.127);
    }
  }
  const serviceArm=joint(deck,-1.308,1.294,.588);
  cyl(serviceArm,red,0,.521,0,.165,1.112);box(serviceArm,gold,.603,1.106,0,1.24,.211,.21);
  for(const z of [-.174,.174])box(serviceArm,iron,1.306,1.088,z,.419,.109,.087);
  const topBeacon=light(mast);cyl(topBeacon,0xff3108,0,12.308,-.476,.088,.224);
  let prev=0,turn=0;
  root.userData.animate=(t,build=1,rpm=0,feed=0,service=0,night=0)=>{
    const dt=clamp(t-prev),arrival=ramp(0,.265,build),lift=ramp(.386,.921,build),a=(lift-1)*1.432;
    truck.position.z=-15*(1-arrival);chassis.userData.animate(t,build<.265?7:0,0,night);
    for(const leg of legs)leg(ramp(.205,.394,build),ramp(.32,.442,build));
    for(const piston of actuators)piston(a);
    // Hinge about the foot of the rear chord. This clears the pipe rack
    // and keeps the suspended drive above the transport deck.
    mast.rotation.x=a;mast.position.x=sin(t*48)*.009*rpm;
    mast.position.y=1.522-1.41*sin(a);mast.position.z=-1.41+1.41*cos(a);
    prev=t;turn=(turn+dt*28*rpm)%tau;
    const swapping=ramp(.01,.26,service)-ramp(.769,.992,service);
    const progress=(feed<=.865?feed/.865:1-ramp(.865,1,feed))*(1-swapping);
    const headHeight=9.809-8.132*progress;
    drive.position.y=headHeight;
    rotary.rotation.y=string.rotation.y=bit.rotation.y=turn;
    cables.position.y=headHeight+1.205;cables.scale.y=11.579-cables.position.y;
    bit.position.y=.902*swapping;
    bit.visible=service>.035&&service<.95;
    string.visible=hoist.visible=lift>.965;
    string.position.y=swapping*1.107;
    string.scale.y=Math.max(.05,headHeight-.86-string.position.y);
    hoist.position.y=headHeight-1.109;
    serviceArm.rotation.y=1.57-1.149*(ramp(.184,.394,service)-ramp(.621,.812,service));
    serviceArm.position.y=1.294-.143*(ramp(.408,.502,service)-ramp(.502,.611,service));
    topBeacon.lamp.color.setScalar(sin(t*5)>0?3.7:.312);
    lamps.lamp.color.setScalar(.74+night*4.6);lowerLamps.lamp.color.setScalar(.71+night*2.4);
  };
  root.userData.animate(0);return finish(root,'rig:'+level);
}

function battery(g,lights){
  // Riveted storage tank, roof rail, ladder, pressure vents, level gauge.
  const x=-4.052,z=-3.997;
  cyl(g,iron,x,.129,z,1.796,.251,'y',32);
  cyl(g,white,x,2.12,z,1.678,3.829,'y',36);
  for(const y of [.224,1.163,2.101,3.036,4.016])cyl(g,y>.3?bright:steel,x,y,z,1.71,.041,'y',36);
  cyl(g,petrol,x,3.336,z,1.686,.318,'y',36);
  cyl(g,steel,x,4.051,z,1.735,.087,'y',36);
  const roof=new T.CylinderGeometry(.362,1.725,.285,36);add(g,roof,white,x,4.215,z,1,1,1);roof.dispose();
  cyl(g,bright,x,4.42,z,.12,.365);cyl(g,red,x,4.614,z,.195,.132);
  cyl(g,steel,x+.846,4.266,z+.341,.267,.188,'y',20);
  for(let i=0;i<10;i++)cyl(g,gold,x+1.616*cos(i*tau/10),4.513,z+1.616*sin(i*tau/10),.024,.899);
  for(const y of [4.511,4.961])hoop(g,gold,x,y,z,1.623,.026,'y',32);
  for(const u of [-.264,.264])cyl(g,gold,x+u,2.602,z+1.85,.031,4.897);
  for(let i=0;i<14;i++)cyl(g,bright,x,i*.312+.299,z+1.852,.03,.537,'x',8);
  for(let i=0;i<5;i++)hoop(g,gold,x,2.197+i*.681,z+2.025,.423,.021,'y',12);
  for(const s of sides)cyl(g,gold,x+.39*s,3.522,z+2.175,.018,2.667);
  cyl(g,iron,x-.79,1.921,z+1.518,.074,2.919);
  cyl(g,white,x-.79,1.921,z+1.584,.046,2.716);
  for(let j=0;j<11;j++)box(g,black,x-.79, .631+j*.258,z+1.691,.155,.022,.026);
  cyl(g,iron,x+.81,.864,z+1.568,.331,.162,'z',20);
  cyl(g,white,x+.81,.864,z+1.678,.233,.107,'z',20);
  for(let j=0;j<10;j++)cyl(g,bright,x+.81+.276*cos(tau*j/10),.864+.276*sin(tau*j/10),z+1.652,.027,.042,'z',6);
  cyl(lights,0xff4912,x+.083,4.755,z,.058,.121);
}
function separator(g,lights){
  box(g,0x847e70,2.434,.085,-3.893,3.301,.162,1.788);
  for(const x of [1.56,2.622]){
    cyl(g,petrol,x,1.122,-4.137,.402,1.92,'y',16);
    ball(g,petrol,x,2.072,-4.137,.406,.293,.406);
    for(const y of [.223,1.519,2.069])cyl(g,bright,x,y,-4.137,.424,.071,'y',16);
    cyl(g,iron,x,2.523,-4.137,.099,.416);
    cyl(g,red,x,2.637,-4.137,.182,.069);
    wheelValve(g,x,.863,-3.719);
  }
  cabinet(g,3.511,.163,-3.526);
  cyl(g,bright,2.092,2.732,-4.137,.069,1.201,'x');
  for(const x of [-1.5,.132,1.73,2.622]){
    box(g,0x948875,x,.159,-3.221,.233,.318,.548);
    cyl(g,rust,x,.399,-3.221,.13,.116,'x');
  }
  cyl(g,steel,.1,.409,-3.221,.098,5.428,'x');
  for(const x of [1.561,2.622])cyl(g,steel,x,.409,-3.516,.098,.589,'z');
  cyl(g,steel,0,.409,-1.605,.095,3.218,'z');
  cyl(g,red,0,.409,-.956,.147,.116,'z');
  cyl(g,iron,0,.649,0,.114,1.298);
  for(const y of [.17,.461,.798,1.256])cyl(g,y<.6?iron:red,0,y,0,.182,.114);
  wheelValve(g,0,.829,.101);
  cyl(g,steel,4.006,2.122,-4.448,.049,4.233);
  bar(g,steel,[4.006,4.205,-4.448],[4.006,4.574,-3.42],.053);
  box(g,iron,4.006,4.58,-3.313,.675,.192,.453,.293);
  box(lights,0xffeab4,4.006,4.461,-3.351,.621,.058,.344,.293);
}
function AFrame(g,c){
  for(let j=0;j<5;j++)box(g,c,1.373+j*1.375,.276,0,.138,.209,1.626);
  for(const s of sides){
    const z=.777*s;
    box(g,iron,3.994,.284,z,6.478,.218,.154);
    for(const X of [1.585,4.096]){
      bar(g,c,[X,.395,z],[2.86,4.485,.36*s],.11,true);
      box(g,c,X,.475,z,.549,.181,.398);
      for(const dx of [-.188,.188])cyl(g,bright,X+dx,.568,z,.036,.087,'y',6);
    }
    bar(g,c,[2.168,2.092,z*.781],[3.625,2.092,z*.781],.075,true);
    if(s===1)for(let j=0;j<9;j++){
      const f=(j+1)*.1;
      bar(g,bright,[1.585+1.275*f,.395+4.09*f,-.283],[1.585+1.275*f,.395+4.09*f,.283],.021);
    }
    bar(g,c,[1.585,.382,z],[2.86,4.485,-.36*s],.048,true);
    box(g,c,2.86,4.31,.349*s,.441,.354,.222);
  }
  cyl(g,steel,2.86,4.558,0,.21,1.248,'z');
  box(g,c,5.15,.728,0,1.613,.759,1.138);
  box(g,iron,5.15,1.378,0,1.265,.596,.985);
  cyl(g,c,5.15,1.576,0,.606,1.042,'z',24);
  cyl(g,bright,5.15,1.576,0,.237,1.421,'z');
  box(g,iron,6.507,.549,0,1.286,.312,1.193);
  const drive=joint(g,6.661,1.023,.183);drive.rotation.y=pi/2;motor(drive,0,0,0,c);
  // Belt guard on the inboard side of the flywheel.
  plate(g,gold,[[5.474,1.775],[6.863,1.253],[6.945,.925],[6.766,.804],[5.404,1.047],[5.125,1.432]],.087,0,0,-.581);
  for(const z of [-1.304,1.304]){
    guard(g,5.541,.05,z,3.417,'x',1.124);
    for(let i=0;i<10;i++)bar(g,steel,[3.864+i*.309,.201,z],[4.336+i*.309,1.14,z],.009);
  }
  guard(g,7.269,.053,0,2.605,'z',1.124);
}
function walkingBeam(g,c){
  box(g,c,.078,0,0,4.996,.371,.203);
  for(const s of sides){
    box(g,c,.078,s*.193,0,5.041,.063,.426);
    for(let i=0;i<8;i++)box(g,c,-2.113+i*.628,0,.158*s,.042,.379,.131);
    cyl(g,iron,0,0,.301*s,.252,.214,'z',16);
    cyl(g,bright,0,0,.621*s,.096,.126,'z',8);
    cyl(g,iron,2.51,0,.286*s,.193,.657,'z',16);
    cyl(g,bright,2.51,0,.819*s,.094,.455,'z',8);
  }
  // Circular horsehead arc centred on the saddle bearing. Cable always
  // departs on the vertical tangent, avoiding lateral motion of the rod.
  const face=[],skin=[];
  for(let i=-12;i<=12;i++)face.push([-2.86*cos(i*.037),2.86*sin(i*.037)]);
  for(let i=12;i>=-12;i--)skin.push([-2.78*cos(i*.037),2.78*sin(i*.037)]);
  for(const s of sides){
    plate(g,orange,[...face,[-2.312,1.17],[-1.884,.337],[-1.884,-.332],[-2.312,-1.17]],.083,0,0,s*.194);
    for(const y of [-.52,0,.52]){
      cyl(g,rust,y===0?-2.268:-2.447,y,.238*s,.124,.064,'z');
      cyl(g,bright,y===0?-2.268:-2.447,y,.263*s,.061,.058,'z',8);
    }
  }
  plate(g,orange,[...face,...skin],.53,0,0,0,0,.008);
  box(g,iron,-2.291,0,0,.271,.391,.434);
}
function crankArm(g,c){
  for(const s of sides){
    const z=.795*s;
    box(g,c,-.039,0,z,1.99,.203,.189);
    cyl(g,iron,0,0,z,.266,.278,'z',16);
    cyl(g,bright,0,0,z+.143*s,.119,.084,'z',8);
    cyl(g,bright,.78,0,z+s*.137,.105,.446,'z');
    const pts=[[-.223,-.108],[-.479,-.707],[-.984,-.521],[-1.116,-.274],[-1.151,.132],[-1.033,.468],[-.538,.706],[-.223,.108]];
    plate(g,c,pts,.263,0,0,z);
    for(const y of [-.378,.378])cyl(g,iron,-.708,y,.942*s,.063,.051,'z',8);
    box(g,white,-.882,0,.947*s,.135,.854,.025);
  }
}
// Lower a rigid subassembly into place. Unlike a scale animation, all parts
// keep their physical dimensions and can be inspected during construction.
function install(g,progress,travel=6){
  g.visible=progress>0;
  g.position.y=(1-progress)*travel;
}
function crane(root){
  const cart=joint(root),boom=joint(cart,0,1.728,0),line=linkage(root,black,.022),cable=root.children.at(-1);
  box(cart,gold,0,.897,0,2.114,.697,3.703);
  for(const x of [-1.059,1.059])for(const z of [-1.161,1.161]){
    cyl(cart,rubber,x,.454,z,.441,.263,'x',16);cyl(cart,steel,x*1.107,.454,z,.263,.106,'x');
  }
  cyl(cart,iron,0,1.314,0,.878,.207);
  box(cart,gold,0,1.579,0,1.546,.389,2.053);
  box(cart,gold,.574,2.139,.014,.772,.989,1.176);
  box(cart,glass,.584,2.244,.008,.809,.616,1.193);
  box(boom,gold,0,.216,0,.574,.432,.538);
  const tube=joint(boom),tip=joint(boom);
  box(tube,gold,0,.259,0,.433,.514,.426);
  box(tube,steel,0,.741,0,.274,.497,.268);
  cyl(tip,iron,0,0,0,.246,.258,'x',16);
  return (b,x,y,z)=>{
    cart.visible=b>0&&b<1;
    const distance=5.24+14*(1-ramp(0,.094,b)+ramp(.9,1,b));
    cart.position.set(6.536,0,-distance);
    const v=V(x-cart.position.x,Math.max(y+1.534,8.9)-1.728,z+distance);
    tube.scale.y=tip.position.y=v.length();
    boom.quaternion.setFromUnitVectors(axis,v.normalize());
    line(x,y,z,x,cart.position.y+v.y+1.728,z);
    // line is a sibling of cart to keep it vertical through boom rotation.
    cable.visible=b>.06&&b<.925;
  }
}
export function pump(type='standard'){
  const root=new T.Group(),base=joint(root),vessel=joint(root),lines=joint(root),lights=light(lines),markers=light(vessel);
  const electric=type==='electric',factor=({small:.802,large:1.152})[type]||1;
  const unit=joint(root),frame=joint(unit),head=joint(unit),rotor=joint(unit),bridle=joint(unit);
  const accent=({small:0x8e3622,standard:0x145368,large:0x26564a,electric:0x294553})[type]||petrol;
  unit.scale.setScalar(factor);
  battery(vessel,markers);separator(lines,lights);
  box(base,0x938b7e,3.982*factor,.085,0,6.992*factor,.164,2.24*factor);
  shade(base,-4.025,-3.997,4.808,4.869,.61);
  shade(base,3.811*factor,0,8.178*factor,3.196*factor,.566);
  let animateUnit;
  if(electric){
    box(frame,iron,3.454,.31,0,4.809,.247,1.987);
    for(let j=0;j<3;j++){
      const x=2.826+j*1.069;
      box(frame,accent,x,1.417,0,1.019,1.991,1.797);
      box(frame,white,x,1.491,.913,.892,1.714,.046);
      for(let i=0;i<11;i++)box(frame,steel,x,.967+i*.095,.945,.65,.044,.041);
      box(frame,gold,x,2.157,.956,.266,.132,.019);
    }
    cabinet(frame,1.638,.444,.421);
    for(const x of [2.923,4.942]){
      cyl(head,white,x,2.535,0,.181,.291);cyl(head,steel,x,2.712,0,.237,.061);
      cyl(head,bright,x,2.804,0,.128,.163);
    }
    hose(frame,black,.066,[1.521,.489,.646],[.73,.117,.366],[.189,.138,.117],[.076,.769,0]);
    cyl(rotor,iron,1.612,1.314,.678,.264,.191,'z');
    // Exposed enclosure cooling fan, actual electric pump is downhole.
    bridle.position.set(1.612,1.314,.806);
    for(let j=0;j<6;j++)bar(bridle,bright,[0,0,0],[sin(j*pi/3)*.199,cos(j*pi/3)*.199,0],.031,true);
    hoop(rotor,steel,1.612,1.314,.836,.22,.024);
    animateUnit=(build,phase)=>{
      install(frame,ramp(.39,.632,build));install(head,ramp(.623,.831,build));
      rotor.visible=bridle.visible=build>.827;bridle.rotation.z=phase*19;
    }
  }else{
    AFrame(frame,accent);walkingBeam(head,accent);crankArm(rotor,accent);
    const pitmans=sides.map(s=>linkage(unit,steel,.066));
    for(const s of sides){
      cyl(bridle,iron,0,0,s*.214,.092,.173,'z');
      cyl(bridle,bright,0,0,s*.287,.043,.107,'z');
    }
    box(bridle,red,0,0,0,.167,.145,.587);
    cyl(bridle,chrome,0,-1.477,0,.041,2.974);
    const wires=sides.map(s=>linkage(unit,black,.013));
    animateUnit=(build,phase)=>{
      install(frame,ramp(.389,.625,build));
      const a=ramp(.628,.866,build),h=4.558+(1-a)*5.421;
      // Solve the actual four-bar linkage. The two pitmans remain 3.12 m
      // long at every crank angle, including dead centre.
      const cx=5.15+.78*cos(phase),cy=1.576+.78*sin(phase);
      const dx=cx-2.86,dy=cy-4.558,d=Math.hypot(dx,dy);
      const theta=Math.atan2(dy,dx)+Math.acos((d*d+2.51**2-3.12**2)/(2*d*2.51));
      head.visible=a>0;head.position.set(2.86,h,0);head.rotation.z=theta;
      rotor.position.set(5.15,1.576+frame.position.y,0);rotor.visible=frame.visible;rotor.rotation.z=phase;
      bridle.visible=build>.865;bridle.position.y=2.918-2.86*theta;
      const bx=2.86+2.51*cos(theta),by=h+2.51*sin(theta);
      sides.forEach((s,i)=>{
        pitmans[i](cx,cy,.992*s,bx,by,.992*s);
        wires[i](0,h,.205*s,0,bridle.position.y,.205*s);
      });
      for(const member of unit.children.slice(4))member.visible=bridle.visible;
    }
  }
  const lift=crane(root);
  const spill=joint(root),pipeline=joint(root),gauge=joint(root);
  // Tank sight-glass, export takeoff and isolation valve.
  box(vessel,white,-4.842,1.956,-2.409,.153,2.765,.069);
  cyl(gauge,0x222120,-4.842,.5,-2.372,.049,1,'y',8);
  box(gauge,0x222120,-4.842,.5,-2.354,.062,1,.063);
  cyl(pipeline,steel,-1.509,.41,-6.632,.118,6.897,'z');
  cyl(pipeline,iron,-1.509,.108,-10.097,.119,.614);
  ball(pipeline,steel,-1.509,.405,-10.078,.121,.121,.121);
  for(const z of [-4.431,-6.526,-8.62]){
    box(pipeline,0x8f8374,-1.509,.17,z,.556,.337,.249);
    cyl(pipeline,rust,-1.509,.41,z,.166,.145,'z');
  }
  cyl(pipeline,red,-1.509,.407,-5.214,.184,.288,'z');
  cyl(pipeline,bright,-1.509,.67,-5.214,.037,.441);
  hoop(pipeline,red,-1.509,.884,-5.214,.212,.025,'y');
  for(let j=0;j<9;j++){
    const a=tau*j/9;
    ball(spill,0x211911,-.224+.52*sin(a),.041,.19+.446*cos(a),.354+.155*cos(5*a),.018,.364+.149*sin(3*a));
  }
  let technician;
  
  let phase=.693,last=0;
  root.userData.animate=(t,build=1,rate=1,night=0,service=0,leaking=false,exportLine=false,fill=0)=>{
    pipeline.visible=build>=1&&!!exportLine;spill.visible=build>=1&&!!leaking;
    gauge.visible=build>.28&&fill>0;gauge.scale.y=.001+clamp(fill||0)*2.69;gauge.position.y=.604;
    if(service>0){
      if(!technician){technician=pickup('service');root.add(technician)}
      const drive=ramp(0,.219,service)-ramp(.781,1,service);
      technician.position.set(9.986,0,2.498+11*(1-drive));
      technician.userData.animate(t,drive<1?(service<.5?7:-7):0,0,.519+.47*sin(18*t));
    }
    if(technician)technician.visible=service>0;
    phase=(phase+Math.min(.2,Math.max(0,t-last))*1.48*sqrt(clamp(rate))*(build>=1))%tau;last=t;
    const pad=ramp(0,.1,build),tank=ramp(.1,.276,build),pipe=ramp(.268,.404,build);
    base.position.y=-.215*(1-pad);base.visible=pad>0;
    install(vessel,tank,7.911);install(lines,pipe,5.972);
    animateUnit(build,phase);
    if(build<.272)lift(build,-4.052,vessel.position.y+4.68,-3.997);
    else if(build<.403)lift(build,2.428,lines.position.y+2.727,-3.821);
    else if(build<.631)lift(build,2.86*factor,(frame.position.y+(electric?2.42:4.564))*factor,0);
    else lift(build,2.86*factor,(head.position.y+(electric?2.79:.238))*factor,0);
    markers.lamp.color.setScalar(.674+night*(sin(t*3)>0?3.21:1));lights.lamp.color.setScalar(.689+night*4.96);
  };
  root.userData.animate(0);return finish(root,'pump:'+type);
}

// Hard hat, flame-resistant coveralls and reflective vest. Each ring is an
// elliptical cross section [height, width radius, depth radius, fore/aft].
function contour(g,c,rings,N=12){
  const points=[],uv=[],indices=[];
  rings.forEach(([y,w,d,z=0],i)=>{
    for(let j=0;j<=N;j++){
      points.push(w*sin(j*tau/N),y,z+d*cos(j*tau/N));uv.push(j/N,i/(rings.length-1));
      if(j===N||!i)continue;
      const a=i*(N+1)+j,b=a-N-1;indices.push(b,b+1,a,b+1,a+1,a);
    }
  });
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();add(g,geo,c,0,0,0,1,1,1);geo.dispose();
}
export function person(){
  const root=new T.Group(),hips=joint(root),torso=joint(hips),head=joint(torso,0,.638,0);
  const skin=0xa16a4c,denim=0x31444d,navy=0x1e323b,vest=0xe35b16,reflect=0xd6dece,boot=0x533825;
  shade(root,0,0,.812,.786,.53);
  contour(hips,denim,[[-.094,.041,.043],[-.064,.156,.112],[.035,.177,.124],[.106,.154,.113]]);
  contour(hips,black,[[.057,.176,.127],[.101,.172,.127]]);
  box(hips,bright,0,.079,-.129,.074,.043,.015);
  contour(torso,vest,[[.081,.17,.126],[.127,.17,.124],[.209,.163,.119],[.396,.205,.142,-.008],[.531,.218,.109],[.569,.117,.091],[.587,.04,.06]]);
  contour(torso,denim,[[.519,.153,.103],[.57,.125,.092],[.592,.09,.078]]);
  for(const y of [.17,.239])contour(torso,reflect,[[y,.17,.13],[y+.036,.181,.134]]);
  box(torso,navy,0,.346,-.143,.012,.375,.011);
  for(const s of sides){
    hose(torso,reflect,.022,[s*.119,.268,.097],[s*.129,.491,.093],[s*.127,.549,.036],[s*.127,.548,-.062],[s*.119,.465,-.121],[s*.115,.268,-.097]);
    box(torso,orange,s*.081,.374,-.145,.081,.097,.015);
    box(torso,reflect,s*.081,.419,-.156,.083,.014,.013);
    box(hips,boot,s*.167,.059,.044,.05,.111,.092);
    ball(head,skin,s*.092,.069,0,.023,.035,.023);
    box(head,black,s*.047,.089,-.098,.081,.044,.032,0,-s*.18);
    bar(head,black,[s*.081,.09,-.098],[s*.103,.09,.022],.01);
  }
  contour(head,skin,[[-.094,.058,.054],[-.024,.062,.058],[-.015,.038,.054,-.038],[.034,.075,.085,-.015],[.101,.093,.097],[.158,.087,.094],[.192,.041,.056]]);
  ball(head,skin,0,.057,-.104,.017,.026,.024);box(head,black,0,.09,-.102,.028,.013,.013);
  ball(head,0x392c23,0,.086,.032,.095,.09,.079);
  ball(head,gold,0,.131,-.021,.123,.012,.161);
  contour(head,gold,[[.126,.114,.125],[.184,.107,.113],[.224,.074,.079],[.241,.007,.006]],16);
  ball(head,gold,0,.214,0,.032,.039,.094);
  box(head,white,0,.166,-.122,.051,.036,.008);
  const limbs=sides.map(s=>{
    const thigh=joint(hips,s*.092,0,0),shin=joint(thigh,0,-.429,0),foot=joint(shin,0,-.426,0);
    contour(thigh,denim,[[-.461,.031,.028],[-.436,.068,.075],[-.341,.079,.082],[-.117,.089,.102],[.014,.088,.104],[.059,.057,.067]]);
    box(thigh,navy,s*.076,-.216,.026,.039,.152,.11);
    box(thigh,denim,s*.094,-.167,.026,.019,.052,.13);
    contour(shin,denim,[[-.421,.062,.071],[-.329,.069,.079],[-.194,.076,.084,.018],[-.079,.068,.074],[.028,.067,.076],[.054,.038,.041]]);
    contour(shin,reflect,[[-.311,.071,.083],[-.276,.075,.087]]);
    contour(foot,boot,[[-.078,.076,.132,-.053],[-.042,.077,.133,-.057],[.024,.069,.082],[.084,.071,.084]]);
    box(foot,black,0,-.091,-.049,.152,.04,.258);ball(foot,boot,0,-.047,-.131,.074,.041,.069);
    const arm=joint(torso,s*.228,.487,0),elbow=joint(arm,0,-.302,0);
    arm.rotation.z=s*.149;
    contour(arm,denim,[[-.337,.042,.044],[-.255,.057,.059],[-.056,.074,.081],[.025,.062,.067],[.057,.028,.035]]);
    contour(arm,reflect,[[-.171,.071,.079],[-.124,.072,.081]]);
    contour(elbow,denim,[[-.235,.041,.045],[-.169,.046,.052],[-.074,.058,.064],[.024,.056,.06],[.049,.028,.034]]);
    cyl(elbow,boot,0,-.225,0,.054,.062);
    ball(elbow,0xb18348,0,-.297,0,.041,.076,.052);
    ball(elbow,0xb18348,-s*.019,-.279,-.05,.019,.038,.024);
    return {s,thigh,shin,foot,arm,elbow};
  });
  let phase=0,last=0;
  root.userData.animate=(t,speed=0)=>{
    const v=Math.abs(speed),moving=clamp(v/1.33),run=clamp((v-2.2)/2),stride=moving*(.336+run*.091);
    phase=(phase+Math.max(0,Math.min(.08,t-last))*Math.min(v/1.34,1.974))%1;last=t;
    const a=tau*phase;
    hips.position.y=.944-.062*moving+.023*moving*cos(2*a+pi)-.058*run;
    hips.rotation.y=sin(a)*.103*moving;torso.rotation.y=-sin(a)*.244*moving;
    torso.rotation.x=-.06*moving-.171*run+.014*sin(t*2.64);
    head.rotation.x=-torso.rotation.x*.719;head.rotation.y=.136*sin(a)*moving+.209*sin(t*.798)*(1-moving);
    for(const {s,thigh,shin,foot,arm,elbow} of limbs){
      const u=(phase+(s===1?.5:0))%1,swing=ramp(.51,1,u),lift=sin(pi*swing)*moving;
      const z=stride*(u<=.51?u/.255-1:1-2*swing)*Math.sign(speed);
      const drop=hips.position.y-.111-lift*(.125+.138*run),L=Math.min(.8549,Math.hypot(drop,z));
      const knee=Math.acos((L*L-.429**2-.426**2)/(2*.429*.426));
      thigh.rotation.x=Math.atan2(-z,drop)+knee*.495;
      shin.rotation.x=-knee;
      foot.rotation.x=knee-thigh.rotation.x-.409*lift;
      arm.rotation.x=-cos(tau*u)*moving*(.412+.279*run)*Math.sign(speed)-.161-.304*run;
      elbow.rotation.x=.21+.129*moving+.835*run;
    }
  };
  root.userData.animate(0);return finish(root,'person');
}
