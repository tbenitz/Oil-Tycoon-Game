import * as T from 'three';
import {fault,layer,limit} from './sim.js';

const $=id=>document.getElementById(id);
export function cutaway(){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-9,9,7,-7,.1,100);
 const key=new T.DirectionalLight(0xffe7cb,2.4);key.position.set(5,11,12);
 scene.add(key,new T.HemisphereLight(0xf4f8ff,0x9b735f,1.35));
 scene.background=new T.Color(0x182329);
 const rock=new T.Group();scene.add(rock);
 const rod=new T.Mesh(new T.CylinderGeometry(.085,.085,1,14),new T.MeshStandardMaterial({color:0xffffff,metalness:.32}));
 const tip=new T.Group(),gold=new T.MeshStandardMaterial({color:0xffaa0e,emissive:0x673300});
 for(let i=0;i<3;i++){
  const cutter=new T.Mesh(new T.ConeGeometry(.13,.32,7),gold),a=i*Math.PI*2/3;
  cutter.position.set(.111*Math.cos(a),0,.111*Math.sin(a));cutter.rotation.x=Math.PI;tip.add(cutter)
 }
 scene.add(rod,tip);
 let cached='',h=600;
 function band(s,p,l,offset,known){
  const cols=85,z0=offset/25,z1=-3.6,verts=[],colors=[],idx=[];
  const c=new T.Color(known?l.color:'#303f45'), fluid=new T.Color({oil:0xffa322,gas:0xb69cff,water:0x28acf1}[l.fluid]||0);
  function point(x,z,bottom,side){
   const across=x*30, depth=bottom?l.bottom:l.top;
   const displacement=fault(s,p,across)+Math.sin(x+z)*z*1.5;
   const y=5.1-10.2*(depth+displacement*Math.min(1,depth/125))/h;
   verts.push(x,y,z);
   const tint=c.clone(),f=Math.hypot(across-(l.offset||0),z*25)<l.radius;
   if(known&&l.fluid&&f)tint.lerp(fluid,.67);
   tint.multiplyScalar((.94+.06*Math.sin(x*37+l.top))*(side?.99:.78));colors.push(tint.r,tint.g,tint.b);
  }
  for(let i=0;i<=cols;i++){
   const x=-5.4+i/cols*10.8,base=i*4;
   point(x,z0,false,true);point(x,z0,true,true);point(x,z1,false,false);point(x,z1,true,false);
   const quad=(a,b,c,d)=>idx.push(base+a,base+b,base+c,base+c,base+b,base+d);
   if(i<cols){quad(0,1,4,5);quad(2,0,6,4);quad(3,2,7,6);quad(1,3,5,7)}
   if(i===0||i===cols)quad(0,2,1,3);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,roughness:.8}));rock.add(mesh);
  if(known){
   const points=[],random=i=>((Math.sin(i*157.3+l.top)*36447)%1+1)%1;
   for(let i=0;i<Math.min(3000,45*(l.bottom-l.top));i++){
    const x=random(i*3)*10.8-5.4,d=l.top+random(i*3+1)*(l.bottom-l.top);
    const y=5.1-10.2*(d+(fault(s,p,x*30)+Math.sin(x+z0)*z0*1.5)*Math.min(1,d/125))/h;
    if(l.fluid&&Math.hypot(x*30-l.offset,offset)>l.radius)continue;
    points.push(x,y,z0+.01);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));
   rock.add(new T.Points(g,new T.PointsMaterial({color:l.fluid?fluid:0x24160e,size:l.fluid?2.1:1.25,opacity:l.fluid?.85:.36,transparent:true,sizeAttenuation:false})));
  }
 }
 return (renderer,s,p,t,azimuth)=>{
  const offset=+$('slice').value,now=layer(p),all=s.mode==='sandbox';h=Math.max(limit(s),Math.ceil(p.depth/100)*100);
  const hash=[p.id,s.seed,h,offset,now.top,all].join(':');
  if(cached!==hash){
   cached=hash;
   rock.children.forEach(m=>{m.geometry.dispose();m.material.dispose()});rock.clear();
   for(const l of p.layers){
    if(l.top>=h)break;
    if(!all&&l.top>p.depth){band(s,p,{top:l.top,bottom:h},offset,false);break}
    band(s,p,{...l,bottom:Math.min(l.bottom,h)},offset,true)
   }
  }
  const len=10.2*p.depth/h;
  rod.scale.y=Math.max(.001,len);rod.position.set(0,5.1-len/2,offset/25+.13);tip.position.set(0,5.1-len,offset/25+.13);tip.rotation.y+=p.rpm*.25;
  const a=.35+.46*Math.sin(azimuth),ratio=innerWidth/innerHeight;
  camera.position.set(20*Math.sin(a),6,20*Math.cos(a));camera.lookAt(0,0,-1.6);
  camera.left=-7.8*ratio;camera.right=7.8*ratio;camera.top=7.8;camera.bottom=-7.8;camera.updateProjectionMatrix();
  $('offset').textContent=offset+' m';
  $('cutLabel').textContent=p.name+'  /  '+Math.floor(p.depth)+' m  ·  '+now.name+(now.fluid?'  ·  '+now.fluid.toUpperCase():'');
  $('cutMarks').textContent=all?'Sandbox • Full log':'Dark rock • Unexplored';
  renderer.render(scene,camera)
 }
}
