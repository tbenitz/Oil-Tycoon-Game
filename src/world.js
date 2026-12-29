// Black Gold | a continuously streamed basin, in metres (Y up, north is -Z).
import * as T from 'three'
const {sin,cos,abs,min,max,floor,round,sqrt,PI}=Math
const tau=2*PI, clamp=(v,a=0,b=1)=>min(b,max(a,v)), mix=(a,b,k)=>a+(b-a)*k
function smooth(a,b,n){const t=clamp((n-a)/(b-a));return t*t*(3-2*t)}
function random(seed){
  let s=seed|0
  return ()=>{s=(Math.imul(1664525,s)+1013904223)|0;return (s>>>0)/4294967296}
}
function hash(x,y){
  let i=Math.imul(x,1597334677)^Math.imul(y,3812015801)
  i=Math.imul(i^(i>>>16),0x45d9f3b)
  return ((i^(i>>>16))>>>0)/4294967296
}
function noise(x,z,n=0xffff){
  const i=floor(x),j=floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j)
  return mix(mix(hash(i&n,j&n),hash((i+1)&n,j&n),u),mix(hash(i&n,(j+1)&n),hash((i+1)&n,(j+1)&n),u),v)
}
const col=x=>clamp(round(x/900),0,3), row=z=>clamp(round(z/900),0,1)
export const region=(x,z)=>col(x)+4*row(z)
const nearX=x=>clamp(round(x/280),-1,1)*280,nearZ=z=>clamp(round(z/280),0,1)*280
const dist=(x,z)=>sqrt(x*x+z*z)
// The neighboring operations at the starter property have their own graded pads.
const neighbors=(x,z)=>x> -52&&x<26&&z<22&&z> -61?min(dist(x+24,z+8),dist(x-3,z+36)):1e4
// The same centre lines drive the terrain, road shader and vegetation exclusion.
function clearance(x,z){
  const u=x-col(x)*900,v=z-row(z)*900,a=u-nearX(u),b=v-nearZ(v)
  return min(neighbors(x,z)-6,abs(a+12-5*sin(z*.021)),abs(b-12),abs(v+218)-3,dist(a,b)-9,dist(u,v+230)-21)
}
const relief=[1,1.1,2.5,1.7,.8,1.35,.5,1.2]
export function height(x,z){
  const i=col(x),j=row(z),r=i+j*4,u=x-i*900,v=z-j*900,a=u-nearX(u),b=v-nearZ(v)
  const pad=dist(a,b),depot=dist(u,v+230),s=min(smooth(17,46,pad),smooth(35,65,depot))
  const edge=1-smooth(355,450,max(abs(u),abs(v)))
  const hill=(2.8*sin(x*.022+1)+2.3*cos(z*.027)+3.1*sin((x-z)*.013)-2.5)
  const base=2.8*sin((x+z)*.004)+2.3*cos((x-z)*.009)+3.5
  const bench=2.8*sin((x-a)*.004+(z-b)*.004)+2.3*cos((x-a-z+b)*.009)+3.5
  const flank=smooth(6,56,min(abs(a+12-5*sin(z*.021)),abs(b-12),abs(v+218)))
  const swale=hill+(noise(x*.032,z*.032)-.5)*2.5+(noise(x*.105,z*.105)-.5)*.35
  let y=base+swale*mix(1,relief[r],edge)*(.48+.52*flank)
  const ridges=noise(x*.009,z*.009)+noise(x*.021,z*.021)*.32
  if(r===2||r===1||r===5){
    const k=r===2?86:r===5?36:25
    y+=flank*edge*k*(r===1?smooth(.61,.87,ridges):ridges**2)*smooth(.24,.9,ridges)
  }
  if(r===3||r===4||r===6){
    const channel=r===4?smooth(240,376,-v)+smooth(280,405,-u):
      r===6?1-smooth(25,90,abs(u-131-53*sin(v*.019))):1-smooth(48,120,dist(u+134,v-127))
    y=mix(y,-3.4,edge*clamp(channel)*smooth(3,11,flank*56))
  }
  const border=max(-x-358,x-3058,-z-358,z-1258)
  y+=smooth(0,275,border)*(8+32*ridges*ridges)
  // Beyond district limits local nearest-pad math must never carve an extra pad.
  if(r===3||r===4||r===6)y=max(y,-1.15-flank*110)
  if(r===5||r===3||r===0)y=mix(y,base,(1-smooth(30,60,dist(u,v+66)))*.94)
  const field=mix(depot<66?2.8*sin((x-u+z-v-230)*.004)+2.3*cos((x-u-z+v+230)*.009)+3.5:bench,y,s)
  return mix(5.8,field,smooth(10,19,neighbors(x,z)))
}
const palette=[
 [0x776331,0xbba15c],[0x9c593b,0xd29a63],[0x475633,0x7a7758],[0x32442b,0x7a853e],
 [0x777642,0xd2b476],[0x99aec1,0xf0f1f3],[0x424e25,0x8b8843],[0x654b36,0xb69569]
].map(pair=>pair.map(c=>new T.Color(c)))
function tone(x,z,target){
 const i=col(x),j=row(z),u=x-i*900,v=z-j*900
 const blend=.65*noise(x*.032,z*.032)+.35*noise(x*.009,z*.009)
 const tint=(a,b)=>target.copy(palette[a][0]).lerp(palette[a][1],b)
 tint(i+j*4,smooth(.15,.84,blend))
 const west=smooth(390,450,abs(u)),north=smooth(390,450,abs(v))
 if(west||north){
   const w=clamp(i+Math.sign(u),0,3),n=clamp(j+Math.sign(v),0,1)
   const other=(a,b)=>palette[a+b*4][0].clone().lerp(palette[a+b*4][1],smooth(.15,.84,blend))
   target.lerp(other(w,j),.5*west).lerp(other(i,n).lerp(other(w,n),.5*west),.5*north)
 }
 return target
}
function lookup(bytes,width,height,mips=true){
 const tex=new T.DataTexture(bytes,width,height)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter
 tex.generateMipmaps=mips;tex.minFilter=mips?T.LinearMipmapLinearFilter:T.LinearFilter;tex.needsUpdate=true;return tex
}
// Tileable coarse sand, strata and grit packed into one texture.
function grainMap(){
 const n=512,out=new Uint8Array(4*n*n),rand=random(93)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const o=(j*n+i)*4,x=i/n,z=j/n
   out[o]=255*(.5*noise(x*8,z*8,7)+.26*noise(x*16,z*16,15)+.14*noise(x*32,z*32,31)+.1*noise(x*64,z*64,63))
   out[o+1]=255*noise(x*32,z*32,31)
   out[o+2]=255*(.64*noise(x*128,z*128,127)+.36*rand())
   out[o+3]=255*rand()
 }
 return lookup(out,n,n)
}
// Project 48 bands of ridged terrain into a cylindrical skyline atlas once.
// R stores relief, G stores the slope, B stores distance. The sky shader then
// relights the ridges as the sun moves without traversing distant terrain.
function ridgeMap(){
 const w=4096,h=192,rows=48,out=new Uint8Array(w*h*4)
 const prev=new Float32Array(w),curr=new Float32Array(w),covered=new Uint16Array(w)
 for(let j=0;j<rows;j++){
   const d=j/(rows-1)
   for(let i=0;i<w;i++){
     let f=0
     for(let octave=0;octave<7;octave++){
       const n=16<<octave
       f+=(.63**octave)*(1-abs(2*noise(i/w*n,1.2+d*n*.177,n-1)-1))
     }
     curr[i]=max(0,-.029+.052*d+f*(.044+.025*d)+sin(d*PI*5.76)*.014)
   }
   for(let i=0;i<w;i++){
     const y=min(h-1,round(curr[i]*h/.238))
     if(y<=covered[i])continue
     const dx=curr[(i+1)%w]-curr[(i+w-1)%w],slope=dx/.00307
     const sides=.5+.5*slope/sqrt(1+slope*slope)
     for(let k=covered[i];k<y;k++){
       const o=(k*w+i)*4
       out[o]=clamp(.46+4*(curr[i]-prev[i])+7*(curr[i]-k*.238/h))*255
       out[o+1]=sides*255
       out[o+2]=d*255;out[o+3]=255
     }
     covered[i]=y
   }
   prev.set(curr)
 }
 const tex=lookup(out,w,h);tex.wrapT=T.ClampToEdgeWrapping;return tex
}
function metalSky(){
 const w=128,h=64,data=new Uint16Array(w*h*4),c=new T.Color()
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const y=(j/h-.5)*PI,bright=5*Math.exp(-((i/w-.74)**2+(j/h-.59)**2)*220)
   if(y<0)c.set(0x867054).lerp(new T.Color(0xb9ac8a),Math.exp(y*6))
   else c.set(0x75afea).lerp(new T.Color(0xffe3ac),Math.exp(-y*4))
   const o=(j*w+i)*4
   for(let b=0;b<4;b++)data[o+b]=T.DataUtils.toHalfFloat(b===3?1:[c.r,c.g,c.b][b]*1.5+bright)
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 tex.mapping=T.EquirectangularReflectionMapping;tex.needsUpdate=true
 return tex
}
function atmosphere(scene,renderer,common){
 const sky=new T.Mesh(new T.SphereGeometry(1,40,18),new T.ShaderMaterial({
   uniforms:{...common,ridges:{value:ridgeMap()}},side:T.BackSide,depthWrite:false,
   vertexShader:`
   varying vec3 ray;
   void main(){
     ray=position;
     gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
   fragmentShader:`
   varying vec3 ray;
   uniform vec3 sunDir,horizon;
   uniform sampler2D grain,ridges;
   uniform float day,timeNow,gloom,smog;
   float cloud(vec2 uv){
     vec4 a=texture2D(grain,uv);
     vec4 b=texture2D(grain,uv*3.85-vec2(timeNow*.0006,0.));
     return .62*a.r+.16*a.g+.13*b.r+.06*b.g+.03*b.b;
   }
   void main(){
     vec3 d=normalize(ray);
     float alt=max(.0,d.y), facing=max(.0,dot(d,sunDir));
     float glow=pow(facing,5.),eve=1.-smoothstep(.03,.67,sunDir.y);
     vec3 sky=mix(vec3(.006,.011,.034),vec3(.024,.18,.42),day);
     float stars=smoothstep(.993,1.,texture2D(grain,d.xy*1.6+d.z).a)*(1.-day)*.66;
     sky+=vec3(stars);
     sky=mix(horizon,sky,1.-exp(-alt*6.3));
     vec3 warm=mix(vec3(1.,.82,.56),vec3(1.,.38,.065),eve);
     sky+=warm*day*(.34*glow+1.16*pow(facing,152.)+4.*pow(facing,1500.)+24.*smoothstep(.9998,.99994,facing));
     // Clouds are advected on a shallow shell, shaded by a second sample toward the sun.
     vec2 uv=.085*d.xz/(alt+.105)+vec2(timeNow*.00065,timeNow*.00013);
     float a=cloud(uv), b=cloud(uv+.008*sunDir.xz);
     float cover=smoothstep(.48,.66,a+gloom*.16);
     float light=clamp(.56+(a-b)*3.-(a-.54)*1.35,0.,1.);
     vec3 clouds=mix(vec3(.22,.255,.34),vec3(1.13,1.06,1.),light);
     clouds*=mix(vec3(1.),vec3(1.5,.84,.57),eve*.67+glow*.28)*day+.021;
     clouds+=warm*pow(facing,6.)*day*(1.-cover)*2.;
     sky=mix(sky,clouds,cover*smoothstep(.016,.15,alt)*.96);
     sky=mix(sky,horizon,min(.91,smog*.72+gloom*.19));
     float u=atan(d.z,d.x)/6.2831853+.5;
     if(d.y<.236){
       vec4 rid=texture2D(ridges,vec2(u,alt/.238));
       vec3 dark=vec3(.032,.055,.094)*(day+.026);
       vec3 peaks=mix(dark,horizon,.21+rid.b*.54);
       float side=dot(vec2(-d.z,d.x),sunDir.xz);
       float light=(rid.g-.5)*side+(rid.r-.51)*.72;
       peaks*=.97+light*.43;
       peaks+=day*smoothstep(.134,.177,alt+light*.036)*vec3(.36,.38,.42);
       float haze=smoothstep(-.03,.082,d.y)*(1.-smog);
       sky=mix(sky,mix(horizon,peaks,haze),rid.a);
       sky=mix(sky,horizon*(.54+.46*day),1.-smoothstep(-.085,.015,d.y));
     }
     gl_FragColor=vec4(sky,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=100;if(!renderer.isWebGPURenderer)scene.add(sky)
 if(!renderer.isWebGPURenderer)scene.environment=metalSky()
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(0xfff6ee,0x92724e,1)
 const target=new T.Object3D();sun.target=target;scene.add(hemi,sun,target)
 sun.castShadow=true;sun.shadow.normalBias=.025;sun.shadow.bias=-.00018
 Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:1,far:212})
 sun.shadow.camera.updateProjectionMatrix()
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 scene.fog=new T.FogExp2(0xfff4d8,.00196)
 const delta=new T.Vector3(),ice=new T.Color(0xc6ddfb),warm=new T.Color(0xffa04e),noon=new T.Color(0xfff5e5)
 return (x,z,t,h,wx,q)=>{
   const a=(h-6)*PI/12,elev=sin(a),day=smooth(-.16,.21,elev),dusk=smooth(.64,.02,elev)
   const gloom=({rain:.92,snow:.85,clouds:.58,dust:.5,fog:.46})[wx]||0
   const smog=({fog:1,dust:.86,rain:.31,snow:.46})[wx]||0
   const dir=common.sunDir.value.set(cos(a)*.82,elev*.88,-.58).normalize()
   common.day.value=day;common.timeNow.value=t;common.gloom.value=gloom;common.smog.value=smog
   common.gust.value=wx==='wind'||wx==='dust'?2.9:wx==='rain'?1.95:1
   common.wet.value=wx==='rain'?1:0
   const y=height(x,z)
   target.position.set(round(x*4)/4,round(y*4)/4,round(z*4)/4)
   delta.copy(dir);if(elev<0)delta.y*=-1
   sun.position.copy(target.position).addScaledVector(delta,90)
   sun.color.copy(ice).lerp(noon,day).lerp(warm,dusk*day)
   sun.intensity=.24*(1-day)+smooth(0,.34,elev)*(3.79+.8*dusk)*(1-gloom*.87)
   hemi.color.copy(ice).lerp(noon,dusk*.56)
   hemi.intensity=.21+day*(1.38-.4*dusk)
   scene.environmentIntensity=.11+.40*day
   const size=[512,1024,1536,2048,3072][q]||1536
   if(sun.shadow.mapSize.width!==size){
     sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null
   }
   const fog=scene.fog
   fog.color.set(0x17243e).lerp(new T.Color(0x94b7d6),day).lerp(new T.Color(0xdf9e6c),day*dusk*.66)
   if(wx==='dust')fog.color.lerp(new T.Color(0xcba073),day*.79)
   fog.density=.0025+smog*.008+gloom*.00065
   common.horizon.value.copy(fog.color).multiplyScalar(.84)
 }
}
function groundMaterial(common,gpu){
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97})
 if(gpu){
   const grit=common.grain.value.image.data,n=512,out=new Uint8Array(grit.length)
   for(let i=0;i<grit.length;i+=4){
     const value=clamp(154+grit[i]*.18+grit[i+2]*.22+grit[i+3]*.12,80,255)
     out[i]=out[i+1]=out[i+2]=value;out[i+3]=255
   }
   mat.map=lookup(out,n,n);mat.bumpMap=mat.map;mat.bumpScale=.095
   return mat
 }
 mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,common)
   s.vertexShader='varying vec3 land;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     land=position;
   `)
   s.fragmentShader='uniform float wet; uniform sampler2D grain; varying vec3 land;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=land.xz;
     vec2 district=p-clamp(floor(p/900.+.5),vec2(0.),vec2(3.,1.))*900.;
     vec2 a=district-clamp(floor(district/280.+.5),vec2(-1.,0.),vec2(1.))*280.;
     vec4 q=texture2D(grain,p*.034),m=texture2D(grain,p*.172),f=texture2D(grain,p*.6),dust=texture2D(grain,p*.57+.07*q.r);
     float lump=m.g*.3+m.r*.7;
     float rough=(lump-.5)*.8+(q.r-.5)*.76+(m.b-.5)*.39+(f.b-.5)*.95+(f.a-.5)*.66;
     float stones=smoothstep(.57,.73,m.b)*.73+smoothstep(.64,.76,f.b)*.3;
     float roadX=abs(a.x+12.-5.*sin(p.y*.021)),roadZ=abs(a.y-12.);
     float lane=min(roadX,roadZ);
     float highway=abs(district.y+218.);
     float pad=min(length(a),length(district+vec2(0.,230.))*.53);
     pad=min(pad,1.32*min(length(p+vec2(24.,8.)),length(p-vec2(3.,-36.))));
     float edge=(q.g-.5)*.92+(m.g-.5)*.63;
     float mud=1.-smoothstep(2.65,4.18,min(lane,highway-2.8)+edge*1.3);
     float lot=1.-smoothstep(10.,12.8,pad+edge*2.);
     float shoulder=max(mud,lot);
     vec3 sand=mix(vec3(.12,.086,.061),vec3(.41,.282,.171),.28*q.g+.5*q.r+.22*m.r);
     float ruts=min(abs(roadX-.84+.12*sin(p.y*.29)),abs(roadZ-.87+.12*sin(p.x*.31)));
     float tire=(1.-smoothstep(.10,.36,ruts+edge*.12));
     float ribs=smoothstep(.1,.9,sin((roadX<roadZ?p.y:p.x)*46.+ruts*21.)*.5+.5);
     sand*=1.-tire*(.29+.17*ribs)*smoothstep(6.,11.,pad);
     float curve=abs(length(p-vec2(2.,-4.))-10.-sin(p.x*.23)*.31);
     sand*=1.-(1.-smoothstep(.05,.42,abs(curve-.81)+edge*.21))*lot*.135;
     float pave=1.-smoothstep(4.96,5.13,highway+edge*.25);
     vec3 asphalt=vec3(.066,.062,.06);
     float paint=1.-smoothstep(.073,.14,abs(highway-.16));
     asphalt=mix(asphalt,vec3(.77,.44,.075),paint);
     asphalt=mix(asphalt,vec3(.64),1.-smoothstep(.063,.14,abs(highway-4.55)));
     vec3 soil=diffuseColor.rgb;
     soil*=1.+(q.g-.5)*.44+(q.r-.5)*.86+.054*sin(p.x*6.+p.y*.043);
     soil=mix(soil,vec3(.21,.166,.117)*(.7+.6*q.g),smoothstep(.25,.72,1.-abs(normalize(vNormal).y))*.25);
     soil=mix(soil,sand,shoulder);
     soil=mix(soil,asphalt,pave);
     soil*=.79+.17*dust.g+.092*dust.r + rough*(1.04-.35*pave)+stones*.55;
     diffuseColor.rgb=max(vec3(.006),soil)*(1.-wet*(.13+.5*q.r));
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(.975-.15*m.g-wet*(.3+q.r*.35),.11,1.);
   `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     normal=normalize(normal+mat3(viewMatrix)*vec3(f.b-.5,0.,dust.g-.5)*(.47+.2*stones));
   `)
 }
 return mat
}
const TILE=128
function tile(ix,iz,n,mat,gpu){
 const g=new T.PlaneGeometry(TILE,TILE,n,n),p=g.attributes.position,colors=new Float32Array(p.count*3)
 const c=new T.Color(),dirt=new T.Color(0x9c7f5c),tar=new T.Color(0x444140)
 for(let k=0;k<p.count;k++){
   const x=p.getX(k)+ix*TILE,z=-p.getY(k)+iz*TILE
   p.setXYZ(k,x,height(x,z),z)
   tone(x,z,c)
   if(gpu){
     c.lerp(dirt,1-smooth(2.6,4.2,clearance(x,z))).lerp(tar,1-smooth(4.5,5.5,abs(z-row(z)*900+218)))
     c.multiplyScalar(.85+.28*hash(k,iz+ix*13))
   }
   c.toArray(colors,k*3)
 }
 // Skirts overlap the coarser neighbouring grid and hide distant LOD cracks.
 g.computeVertexNormals()
 const surfaceNormals=g.attributes.normal.array
 const xyz=Array.from(p.array),rgb=Array.from(colors),indices=Array.from(g.index.array)
 function skirt(start,step){
   let left=xyz.length/3
   for(let j=0;j<=n;j++){
     const m=start+j*step
     xyz.push(p.getX(m),p.getY(m)-12,p.getZ(m));rgb.push(colors[m*3],colors[m*3+1],colors[m*3+2])
     if(j)indices.push(m-step,m,left+j,left+j,left+j-1,m-step)
   }
 }
 skirt(0,1);skirt(n,n+1);skirt(p.count-1,-1);skirt(p.count-1-n,-n-1)
 if(gpu){
   const uv=new Float32Array(xyz.length*2/3)
   for(let i=0;i<uv.length/2;i++){uv[2*i]=xyz[i*3]/5;uv[2*i+1]=xyz[i*3+2]/5}
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
 }else g.deleteAttribute('uv')
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices)
 g.deleteAttribute('normal');g.computeVertexNormals()
 g.attributes.normal.array.set(surfaceNormals)
 const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true
 mesh.userData.n=n
 return mesh
}
function addWater(scene,common,gpu){
 const mat=new T.MeshStandardMaterial({color:0x3e767f,roughness:.21,metalness:.24})
 if(!gpu)mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,common)
   s.vertexShader='varying vec3 coast;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoast=(modelMatrix*vec4(position,1.)).xyz;')
   s.fragmentShader='uniform sampler2D grain;uniform float timeNow;varying vec3 coast;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec4 ripple=texture2D(grain,coast.xz*.034+timeNow*.009);
     vec4 eddy=texture2D(grain,coast.xz*.091-timeNow*.018);
     normal=normalize(normal+mat3(viewMatrix)*vec3(ripple.r-.5,0.,eddy.g-.5)*.22);
   `)
 }
 for(const r of [3,4,6]){
   const pond=new T.Mesh(new T.PlaneGeometry(820,820),mat)
   pond.rotation.x=-PI/2;pond.position.set(r%4*900,-2.45,floor(r/4)*900)
   scene.add(pond)
 }
}
// Seeded branch and grass cards. Each crown is crossed in 3D, with shaded leaf clumps
// from a procedural atlas rather than an opaque billboard.
function vegetationAtlas(){
 const side=512,canvas=document.createElement('canvas')
 canvas.width=side*4;canvas.height=side
 const g=canvas.getContext('2d',{willReadFrequently:true}),rand=random(154)
 const stroke=(x,y,a,b,w,color)=>{
   g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()
 }
 const shade=(r,b,c,k)=>'rgb('+round(r*k)+','+round(b*k)+','+round(c*k)+')'
 const leaves=(x,y,r,w,c)=>{
   for(let j=0;j<80;j++){
     const a=rand()*tau,m=sqrt(rand()),dx=m*cos(a),dy=m*sin(a)
     const l=.56+(1-dy)*.22+rand()*.33
     g.fillStyle=shade(c[0],c[1],c[2],l)
     const size=(rand()+.5)*w
     g.fillRect(x+dx*r,y+dy*r*.79,size*1.45,size)
   }
 }
 function branch(x,y,angle,h,w,n){
   const tx=x+sin(angle)*h,ty=y-cos(angle)*h
   stroke(x,y,tx,ty,w,'#473523')
   stroke(x-w*.35,y,tx-w*.35,ty,w*.27,'#9c825e')
   if(n)for(let j=-1;j<=1;j++)branch(tx,ty,angle*.81+j*.69+(rand()-.5)*.65,h*(.63+.19*rand()),max(1.1,w*.62),n-1)
   else leaves(tx,ty,13+rand()*18,2.8,[104-ty*.104,114-ty*.107,51-ty*.05])
 }
 g.lineCap='round'
 g.save();g.rect(0,0,side,side);g.clip()
 stroke(256,520,252,355,19,'#483727')
 stroke(252,520,246,354,5,'#897352')
 branch(252,355,-.12,85,15,5)
 branch(252,393,1.02,84,11,4);branch(252,378,-1.15,82,11,4)
 g.restore()
 g.translate(side,0)
 g.save();g.translate(0,34);g.scale(1,.934)
 stroke(256,522,256,22,9,'#473727')
 for(let j=0;j<120;j++){
   const y=450-j*3.57,x=256+(rand()-.45)*7,sign=j%2?1:-1
   const dx=sign*(9+y*.43)*(.46+.55*rand()),drop=(rand()-.39)*34+abs(dx)*.135
   stroke(x,y,x+dx,y+drop,2,'#372e20')
   for(let k=0;k<12;k++){
     const m=k/12,green=60+rand()*29-y*.044
     leaves(x+dx*m,y+drop*m-(1-m)*22,11+(1-m)*14,2.1,[green*.73,green,green*.59])
   }
 }
 g.restore();g.translate(side,0)
 // Leaning bunchgrass blades with individual, branching seed heads.
 for(let j=0;j<236;j++){
   const base=rand(),x=70+base*372,y=525-rand()*48,d=clamp(39*sin(x*.04)+(rand()-.5)*194,14-x,497-x)
   const tall=j%7===0
   const h=(tall?.87+rand()*.13:.35+.48*rand())*(454-abs(d)*.61-abs(x-256)*.45)
   const w=tall?1.16:1.51+rand()*3.33
   const grad=g.createLinearGradient(x,y,x+d,y-h)
   const color=rand()
   grad.addColorStop(0,'#5a4223');grad.addColorStop(.49,shade(179,143,64,.62+color*.59));grad.addColorStop(1,shade(240,209,131,.86+color*.24))
   g.fillStyle=grad
   g.beginPath();g.moveTo(x-w,y);g.quadraticCurveTo(x+d*.29-w,y-h*.68,x+d,y-h)
   g.quadraticCurveTo(x+d*.29+w,y-h*.68,x+w,y);g.fill()
   if(tall){
     for(let k=0;k<7;k++){
       const a=x+d*(1+k*.013),b=y-h-k*5
       stroke(a,b,a+(k%2?6:-7)+d*.037,b-12,3.8,'#efd395')
     }
   }
 }
 g.translate(side,0)
 for(let j=0;j<210;j++){
   const a=rand()*PI,m=rand()**.42,x=256+192*m*cos(a),y=477-406*m*sin(a)
   stroke(256,515,x,y,3+rand()*4,'#52432d')
   const v=rand()*.42+.59
   leaves(x,y,28+rand()*23,6,[119*v,128*v,79*v])
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2
 return tex
}
function plantMaterial(common,gpu){
 const mat=new T.MeshLambertMaterial({map:vegetationAtlas(),vertexColors:true,side:T.DoubleSide,alphaTest:.24})
 if(!gpu)mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,common)
   s.vertexShader='uniform float timeNow,gust;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec2 p=position.xz;
     float k=uv.x>.5?.084:.135;
     transformed.x+=uv.y*uv.y*k*gust*(sin(timeNow*1.9+p.x*.87+p.y*.56)+.46*sin(timeNow*3.1+p.x*1.31));
   `)
   s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`
     #include <normal_fragment_begin>
     normal=normalize(mat3(viewMatrix)*vec3(.13,1.,.1));
   `)
 }
 return mat
}
function plants(ix,iz,kind,mat,obstacles,density=1){
 const rand=random(ix*12345+iz*83+28981)
 const p=[],uv=[],indices=[],colors=[],ns=[]
 const c=new T.Color(),straw=new T.Color(0xb6cc65)
 function bush(x,y,z,w,h,t,light,n){
   const start=rand()*PI
   for(let i=0;i<n;i++){
     const a=i*PI/n+start,dx=w*.5*cos(a),dz=w*.5*sin(a),k=p.length/3
     p.push(x-dx,y,z-dz,x+dx,y,z+dz,x+dx,y+h,z+dz,x-dx,y+h,z-dz)
     uv.push(t*.25+.002,0,t*.25+.248,0,t*.25+.248,1,t*.25+.002,1)
     indices.push(k,k+2,k+1,k,k+3,k+2)
     for(let j=0;j<4;j++){
       const m=light*(j<2?.62:1.12)
       colors.push(c.r*m,c.g*m,c.b*m);ns.push(0,1,0)
     }
   }
 }
 const field=kind==='grass',size=field?42:TILE,amount=field?round(1940*density):205
 for(let i=0;i<amount;i++){
   const x=(ix+rand()-.5)*size,z=(iz+rand()-.5)*size,r=region(x,z)
   const d=clearance(x,z)
   if(d<(field?3.04:7.2)+rand()*1.17)continue
   const y=height(x,z);if(y< -2.38)continue
   const group=noise(x*.032,z*.032)
   if(field){
     if(r===5||rand()>[1,.12,.47,.53,.76,0,.92,.41][r]*(.51+group*1.56))continue
     const h=(.39+.58*rand())*smooth(2.5,4.31,d)*(r===6?1.56:1)*(.59+.92*group)
     const short=rand()<(r===1?.84:.022)
     c.set(r===6||r===2||r===3?0x9dcc82:r===4?0xf6efc9:0xfff9e3)
     if(!short&&r===0)c.lerp(straw,smooth(.44,.87,group)*.68)
     bush(x,y-.092,z,(short?.63:1.16+rand()*.65)+h*.38,h,short?3:2,.92+.45*rand(),2)
   }else{
     if(rand()>[.124,0,.66,1,.26,.11,.42,.09][r]||group<.31)continue
     const pine=r===5||r===3||r===2||rand()<.12
     const h=(pine?10:7)*(rand()+.72)
     c.set(r===5?0xaebac1:r===6?0x91c68a:0xfff8d7)
     bush(x,y-.48,z,h*(pine?.70:1.18),h,pine?1:0,.7+.59*rand(),3)
     obstacles.push([x,z,.37,.37])
   }
 }
 const geo=new T.BufferGeometry()
 const set=(key,a,size=3)=>geo.setAttribute(key,new T.Float32BufferAttribute(a,size))
 set('position',p);set('normal',ns);set('color',colors);set('uv',uv,2);geo.setIndex(indices)
 const mesh=new T.Mesh(geo,mat)
 mesh.receiveShadow=true;mesh.castShadow=!field
 return mesh
}
// Bake the static structures in each district into a single vertex-colour batch.
const unitBox=new T.BoxGeometry(),drum=new T.CylinderGeometry(1,1,1,12),pole=new T.CylinderGeometry(1,1,1,6),cone=new T.CylinderGeometry(.03,1,1,12)
const up=new T.Vector3(0,1,0)
function structures(r,mat,obstacles){
 const ox=r%4*900,oz=floor(r/4)*900,rand=random(r*75421+984)
 const floorAt=(x,z)=>height(ox+x,oz+z)
 const verts=[],ns=[],rgb=[],indices=[],pivot=new T.Object3D(),v=new T.Vector3(),c=new T.Color(),normalMat=new T.Matrix3()
 function stamp(geo,col,x,y,z,w,h,d,rot){
   const start=verts.length/3,p=geo.attributes.position,n=geo.attributes.normal
   pivot.position.set(ox+x,y,oz+z);pivot.scale.set(w,h,d)
   if(rot?.isQuaternion)pivot.quaternion.copy(rot)
   else pivot.rotation.set(rot?.[0]||0,rot?.[1]||0,rot?.[2]||0)
   pivot.updateMatrix();normalMat.getNormalMatrix(pivot.matrix)
   c.set(col)
   for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i).applyMatrix4(pivot.matrix);verts.push(v.x,v.y,v.z)
     v.fromBufferAttribute(n,i).applyNormalMatrix(normalMat);ns.push(v.x,v.y,v.z)
     rgb.push(c.r,c.g,c.b)
   }
   for(let i=0;i<geo.index.count;i++)indices.push(geo.index.array[i]+start)
 }
 function box(...args){stamp(unitBox,...args)}
 function tube(col,x,y,z,radius,h,geo=drum){stamp(geo,col,x,y,z,radius,h,radius)}
 function bar(col,x,y,z,x2,y2,z2,w,geo=unitBox){
   const a=new T.Vector3(x2-x,y2-y,z2-z),len=a.length()
   stamp(geo,col,(x+x2)*.5,(y+y2)*.5,(z+z2)*.5,w,len,w,new T.Quaternion().setFromUnitVectors(up,a.normalize()))
 }
 const solid=(x,z,w,d=w)=>obstacles.push([ox+x,oz+z,w*.5,d*.5])
 const white=0xd5d2bf,roof=0x49494a,glass=0x21303c,red=0xa34026,wood=0x675343,steel=0x696f73,cream=0xd6bb85
 function house(x,z,w,h,d,color,kind){
   const y=floorAt(x,z)
   solid(x,z,w,d)
   box(0x766962,x,y-.67,z,w+.23,1.54,d+.19)
   box(color,x,y+h*.5,z,w,h,d)
   const rake=kind===1?.5:.34
   for(let s of [-1,1]){
     box(roof,x+s*w*.26,y+h+w*.25*Math.tan(rake),z,w*(.52/cos(rake))+.38,.24,d+1.12,[0,0,-s*rake])
     box(white,x+s*(w*.5-.09),y+h*.5,z+d*.5,.18,h,.145)
     for(let j=0;j<3;j++)box(0x296a78,x+s*w*.501,y+h*.62,z+d*(j-1)*.28,.1,h*.23,d*.17)
   }
   for(let i=0;i<9;i++)box(color,x,y+h+w*.25*Math.tan(rake)*(i+.5)/4.5,z,w*(1-(i+.36)/9),w*.056*Math.tan(rake),d)
   const f=z+d*.5+.05
   if(kind===1){
     for(let k=1;k<30;k++)box(0x7c3426,x-w*.5+w*k/30,y+h*.5,f,.063,h,.06)
     box(white,x,y+h*.76,f+.1,w,.22,.22)
     box(wood,x,y+h*.37,f+.12,w*.47,h*.74,.17)
     for(const s of [-1,1]){
       box(white,x+s*w*.23,y+h*.37,f+.22,.19,h*.74,.13)
       bar(white,x+s*w*.23,y+h*.74,f+.22,x-s*w*.23,y,f+.22,.16)
     }
     box(white,x,y+h*1.076,f+.08,w*.21,h*.22,.14)
     box(glass,x,y+h*1.076,f+.16,w*.183,h*.18,.14)
   }else{
     box(wood,x,y+1.15,f,1.3,2.3,.12)
     for(const s of [-1,1]){
       box(white,x+s*w*.31,y+2.08,f,w*.224,1.46,.16)
       box(glass,x+s*w*.31,y+2.08,f+.11,w*.203,1.26,.08)
     }
     box(red,x+w*.25,y+h,z-d*.17,.76,h,.86)
   }
 }
 function silo(x,z,a,h,color=white){
   const y=floorAt(x,z)
   tube(color,x,y+h*.5-.6,z,a,h+1.2)
   tube(steel,x,y+h+.62,z,a*1.065,1.25,cone)
   for(let j=0;j<4;j++)tube(steel,x,y+h*(.18+j*.26),z,a+.08,.14)
   for(let s of [-1,1])box(roof,x+s*.32,y+h*.5,z+a,.067,h,.13)
   for(let j=0;j<h;j+=.56)box(roof,x,y+j,z+a,.72,.048,.075)
   solid(x,z,a*2)
 }
 function derrick(x,z,h){
   const y=floorAt(x,z),w=.12*h
   for(let s of [-1,1])for(let b of [-1,1]){
     bar(steel,x+s*w,y,z+b*w,x+s*.64,y+h,z+b*.64,.24)
     for(let j=0;j<6;j++){
       const a=mix(w,.64,j/6),k=mix(w,.64,(j+1)/6)
       bar(roof,x+s*a,y+h*j/6,z+b*a,x+s*k,y+h*(j+1)/6,z-b*k,.105)
       bar(steel,x+s*a,y+h*j/6,z+b*a,x-s*a,y+h*j/6,z+b*a,.107)
     }
   }
   box(red,x,y+h,z,2.2,.96,2.2)
   solid(x,z,w*1.89)
 }
 if(!r){
   const x=-34,z=-40,y=floorAt(x,z)
   for(let a of [-1,1])for(let b of [-1,1]){
     bar(steel,x+a*1.45,y-.28,z+b*1.45,x+a*.38,y+10.5,z+b*.38,.115)
     for(let j=0;j<5;j++){
       const w=1.45-.214*j
       bar(roof,x+a*w,y+j*2.1,z+b*w,x+a*(w-.214),y+(j+1)*2.1,z-b*(w-.214),.057)
       bar(steel,x+a*w,y+j*2.1,z+b*w,x-a*w,y+j*2.1,z+b*w,.053)
       bar(roof,x+a*w,y+j*2.1,z+b*w,x-a*(w-.214),y+(j+1)*2.1,z+b*(w-.214),.056)
     }
   }
   box(wood,x,y+10.53,z,1.8,.16,1.8)
   tube(steel,x,y+10.98,z,.24,.97)
   bar(steel,x,y+11.39,z,x+1.4,y+11.39,z+1.13,.27)
   bar(steel,x,y+11.39,z,x-3.44,y+11.39,z-2.36,.13)
   box(white,x-3,y+11.39,z-2.04,1.75,1.52,.12,[0,-.6,0])
   box(red,x-3.61,y+11.39,z-2.48,.28,1.56,.15,[0,-.6,0])
   solid(x,z,2.6)
 }
 function fence(x,z,len,turn=false){
   const step=4
   for(let k=0;k<=len;k+=step){
     const a=turn?x:x+k,b=turn?z+k:z
     if(clearance(a+ox,b+oz)<5.6)continue
     const y=floorAt(a,b)
     box(wood,a,y+.7,b,.15,1.68,.155)
     if(k===0)continue
     const aa=turn?a:a-step,bb=turn?b-step:b
     if(clearance(aa+ox,bb+oz)<5.6)continue
     const y2=floorAt(aa,bb)
     for(let dy of [.59,1.24])bar(0x7c6448,a,y+dy,b,aa,y2+dy,bb,.084)
     solid((a+aa)*.5,(b+bb)*.5,turn?.13:4,turn?4:.13)
   }
 }
 function wires(z){
   let prev
   for(let x=-420;x<=420;x+=48){
     if(clearance(x+ox,z+oz)<5.8)continue
     const y=floorAt(x,z)
     tube(wood,x,y+4.45,z,.146,9.5,pole)
     box(wood,x,y+8.41,z,.2,.195,3.22)
     for(const d of [-1.34,1.34]){
       tube(0x475763,x,y+8.63,z+d,.106,.31,pole)
       bar(wood,x,y+7.31,z,x,y+8.41,z+d*.78,.094)
       if(prev){
         let a=prev.x,b=prev.y+8.78
         for(let k=1;k<=6;k++){
           const t=k/6,xx=mix(prev.x,x,t),yy=mix(prev.y,y,t)+8.78-3.9*t*(1-t)
           bar(0x373430,a,b,z+d,xx,yy,z+d,.037)
           a=xx;b=yy
         }
       }
     }
     if(rand()<.25)tube(steel,x+.34,y+7.21,z,.29,.89,pole)
     solid(x,z,.32)
     prev={x,y}
   }
 }
 wires(r===0?-51:-28);wires(253)
 // Farmsteads, grain bins, cattle pens and a compact service town.
 if(r===0||r===3||r===5){
   house(1,-64,13,5.5,17,r===5?0x735b46:red,1)
   silo(13,-65,2.8,13);silo(19,-69,2.66,11,0xa4a29c)
   house(-47,-73,12,4.05,10,cream,0)
   fence(-108,-20,204);fence(84,-20,94,true);fence(-86,-79,59,true)
   for(let k=0;k<11;k++){
     const x=-35-rand()*34,z=-33-rand()*26
     stamp(drum,0xb69147,x,floorAt(x,z)+.95,z,1.1,1.7,1.1,[0,0,PI/2]);solid(x,z,2)
   }
 }
 for(let n=0;n<6;n++){
   const x=(n%3-1)*280,z=floor(n/3)*280
   if(n!==1||r!==0)fence(x-61,z-22,120)
   const sx=x+18.5,sz=z+17.8,y=floorAt(sx,sz)
   box(wood,sx,y+1.03,sz,.084,2.4,.084)
   box(0xe6ad31,sx,y+1.94,sz,.96,.96,.056,[0,0,.785])
   box(roof,sx,y+2.01,sz+.031,.087,.5,.034)
   box(roof,sx,y+1.64,sz+.031,.1,.1,.034)
 }
 house(14,-242,12,4.4,11,cream,0)
 for(let k=0;k<8;k++)house(-128+14.5*k,-241+3*sin(k*3),10+rand()*3,3.1+rand()*1.6,10,[cream,white,0x786b53,0x617371][k%4],0)
 for(let k=0;k<7;k++)silo(37+k*11,-251,4.85,10+rand()*4,k%3?white:0xb0afa7)
 for(let k=0;k<4;k++){
   const x=34+k*8,z=-278,y=floorAt(x,z)
   const h=27+k*3
   tube(steel,x,y+h*.5,z,1.66,h)
   tube(red,x,y+h-3,z,1.77,1.7)
   tube(red,x,y+h-7,z,1.77,1.7)
   solid(x,z,3.5)
 }
 derrick(28,-262,28)
 if(r===1||r===2){
   for(let j=0;j<84;j++){
     const x=rand()*848-424,z=rand()*820-410
     if(clearance(x+ox,z+oz)<29)continue
     const y=floorAt(x,z),a=3+rand()*14
     const tilt=rand()*.4-.2,angle=rand()*.3
     for(let k=0;k<5;k++){
       const s=(1-.077*k)*a
       stamp(pole,r===2?(k%2?0x73685a:0x918679):(k%2?0xab5c3b:0xb87550),x+a*k*.016,y+(.31*k-.16)*a,z,s,.53*a,s*.7,[tilt,angle+rand()*.13,.072])
     }
     for(let j=0;j<5;j++){
       const angle=rand()*tau,k=.38+rand()*.72
       stamp(pole,r===2?0x73685a:0xab5c3b,x+cos(angle)*a*.74,y,z+sin(angle)*a*.74,a*.42,k*a*2.1,a*.43,[tilt,angle,.05])
     }
     solid(x,z,a*1.65,a*1.1)
   }
 }
 if(r===4||r===6){
   for(let i=0;i<6;i++){
     const x=85+i*42,z=-316,y=floorAt(x,z)
     tube(steel,x,y+11,z,.96,22)
     box(0xb15328,x,y+21,z-11,1.22,1.14,42)
     bar(0xd09c31,x,y+21,z-29,x,y+27,z,1.09)
     bar(0xd09c31,x,y+27,z,x,y+21,z+8,.73)
     bar(steel,x,y+21,z-28,x,y+7,z-28,.17)
     solid(x,z,2)
   }
 }
 if(r===7){
   for(let k=0;k<6;k++){
     derrick(-365+k*133,-96,22+k*2)
     silo(-349+k*133,-98,4,8,0xc3b492)
   }
   for(let x=-385;x<385;x+=8)bar(steel,x,floorAt(x,-88)+.82,-88,x+8,floorAt(x+8,-88)+.82,-88,.41,pole)
 }
 const geo=new T.BufferGeometry()
 for(const [key,arr] of [['position',verts],['color',rgb],['normal',ns]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3))
 geo.setIndex(indices);geo.computeBoundingSphere()
 const mesh=new T.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true
 return mesh
}
// Spoked wind wheel and two steel hoops, all rotating around the fixed hub.
function prairieMill(scene){
 const p=[],colors=[],idx=[],c=new T.Color()
 function panel(a,b,inner,outer,w1,w2,color,z){
   const k=p.length/3;c.set(color)
   for(const [u,v,h] of [[a-w1,inner,0],[a+w1,inner,.12],[b+w2,outer,.12],[b-w2,outer,0]]){
     p.push(cos(u)*v,sin(u)*v,z+h);colors.push(c.r,c.g,c.b)
   }
   idx.push(k,k+1,k+2,k,k+2,k+3)
 }
 for(let j=0;j<18;j++){
   const a=j*tau/18
   panel(a,a,.18,2.48,.056,.012,0x554d39,.035)
   panel(a,a+.06,1.26,2.59,.073,.134,0xd5cec2,.04)
   panel(a,a+.06,2.13,2.26,.13,.14,0xa33e28,.082)
   panel(a,a,.01,.31,.181,.181,0xa33729,.12)
   for(let rad of [1.47,2.31])panel(a,a,rad,rad+.042,.18,.18,0x5b4938,0)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(idx);g.computeVertexNormals()
 const wheel=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.57,metalness:.46}))
 wheel.position.set(-32.6,height(-34,-40)+11.39,-38.87);wheel.rotation.y=.88;wheel.castShadow=true
 scene.add(wheel)
 let phase=0,prev=0
 return (x,z,t,wind)=>{
   phase+=min(.2,max(0,t-prev))*(.68+.11*sin(t*.4))*wind
   prev=t;wheel.rotation.z=phase;wheel.visible=dist(x+34,z+40)<348
 }
}
function precipitation(scene){
 const rand=random(22678),n=1100
 const cloud=new Float32Array(n*3)
 for(let k=0;k<cloud.length;k++)cloud[k]=rand()
 const geom=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*6),3)
 geom.setAttribute('position',pos)
 const mat=new T.LineBasicMaterial({color:0xdbe8f4,transparent:true,opacity:.34,depthWrite:false})
 const lines=new T.LineSegments(geom,mat);lines.frustumCulled=false;scene.add(lines)
 return (x,z,t,wx,q)=>{
   const snow=wx==='snow'
   lines.visible=snow||wx==='rain'
   if(!lines.visible)return
   const count=q<2?480:n;geom.setDrawRange(0,2*count)
   mat.opacity=snow?.81:.38
   const y=height(x,z)
   for(let i=0;i<count;i++){
      const a=i*3,j=i*2
      const px=((cloud[a]*84+100000+t*3-x)%84)-42+x
      const py=36-((cloud[a+1]*45+t*(snow?3:22))%45)+y
      const pz=((cloud[a+2]*84+100000+t*.6-z)%84)-42+z
      pos.setXYZ(j,px,py,pz);pos.setXYZ(j+1,px-.066,py+(snow?.052:.82),pz)
   }
   pos.needsUpdate=true
 }
}
function skyFallback(scene,common){
 const g=new T.SphereGeometry(925,48,32),p=g.attributes.position,c=new T.Color()
 const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
 g.setAttribute('color',colors)
 const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,depthWrite:false,fog:false}))
 m.frustumCulled=false;m.renderOrder=100;scene.add(m)
 const sun=new T.Mesh(new T.SphereGeometry(10,24,12),new T.MeshBasicMaterial({color:0xffdf96,fog:false,toneMapped:false}))
 scene.add(sun)
 let previous=-1
 return (x,z,t,h)=>{
   m.position.set(x,0,z)
   sun.position.copy(m.position).addScaledVector(common.sunDir.value,880)
   sun.visible=common.day.value>.5
   if(abs(previous-h)<.08)return
   previous=h
   for(let i=0;i<p.count;i++){
     c.set(0x427eb9).multiplyScalar(common.day.value+.025).lerp(common.horizon.value,Math.exp(-max(p.getY(i),0)*.0047))
     colors.setXYZ(i,c.r,c.g,c.b)
   }
   colors.needsUpdate=true
 }
}
export function world(scene,renderer,quality=2){
 const common={
   timeNow:{value:0},day:{value:1},smog:{value:0},gloom:{value:0},gust:{value:1},wet:{value:0},
   horizon:{value:new T.Color()},sunDir:{value:new T.Vector3()},grain:{value:grainMap()}
 }
 const gpu=!!renderer.isWebGPURenderer
 const light=atmosphere(scene,renderer,common),rain=precipitation(scene),mill=prairieMill(scene)
 const fallback=gpu?skyFallback(scene,common):null
 const soil=groundMaterial(common,gpu),foliage=plantMaterial(common,gpu)
 const construction=new T.MeshStandardMaterial({vertexColors:true,roughness:.81})
 if(!gpu)construction.onBeforeCompile=s=>{
   Object.assign(s.uniforms,common)
   s.vertexShader='varying vec3 facade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacade=position;')
   s.fragmentShader='varying vec3 facade; uniform sampler2D grain;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=vec2(facade.x+facade.z*.66,facade.y+.17*facade.x);
     vec4 wear=texture2D(grain,p*.037);
     vec4 fleck=texture2D(grain,p*.29);
     float band=sin(facade.y*4.+wear.r*3.+.26*wear.g);
     float stone=smoothstep(.10,.3,diffuseColor.r-diffuseColor.b);
     float grit=.69+.36*wear.r+.14*wear.g+.26*fleck.b+.15*fleck.a;
     diffuseColor.rgb*=grit*(.88+stone*(.21*band+.036*sin(facade.y*22.+fleck.r*4.)));
   `)
 }
 addWater(scene,common,gpu)
 const active=new Map(),pending=[],solids=new Map()
 let cx=-99999,cz=-99999,previousQ=-1
 function plan(x,z,q){
   const target=new Set()
   const far=[480,545,645,700,780][q]
   const request=(id,d,n,build)=>{
     target.add(id)
     if(active.get(id)?.userData.n!==n)pending.push({id,d,n,build})
   }
   pending.length=0
   for(let i=0;i<8;i++){
     const d=dist(max(0,abs(x-(i%4)*900)-430),max(0,abs(z-floor(i/4)*900)-430))
     if(d<far*.73)request('s'+i,d*.72,1,obs=>structures(i,construction,obs))
   }
   const ix=round(x/TILE),iz=round(z/TILE)
   for(let a=ix-6;a<=ix+6;a++)for(let b=iz-6;b<=iz+6;b++){
     const d=dist(x-a*TILE,z-b*TILE),id=a+','+b
     if(d>far)continue
     const n=d<133?[38,48,64,84,100][q]:d<227?[17,22,28,32,42][q]:d<395?15:9
     request('t'+id,d,n,()=>tile(a,b,n,soil,gpu))
     if(d<far*.83)request('p'+id,d+42,1,obs=>plants(a,b,'tree',foliage,obs))
   }
   const gx=round(x/42),gz=round(z/42),radius=[39,55,67,81,97][q],density=[.43,.78,1,1.11,1.22][q]
   for(let a=gx-2;a<=gx+2;a++)for(let b=gz-2;b<=gz+2;b++){
     const d=dist(x-a*42,z-b*42)
     if(d<radius)request('g'+a+','+b,d+41,density,obs=>plants(a,b,'grass',foliage,obs,density))
   }
   for(const [id,mesh] of active)if(!target.has(id)){
     scene.remove(mesh);mesh.geometry.dispose();active.delete(id);solids.delete(id)
   }
   pending.sort((a,b)=>b.d-a.d)
 }
 function buildNext(){
   const {id,build,n}=pending.pop(),prev=active.get(id),obs=[]
   if(prev){scene.remove(prev);prev.geometry.dispose()}
   const m=build(obs)
   m.userData.n=n;active.set(id,m);scene.add(m)
   // Spatial bins keep a vehicle sweep local even within dense timber stands.
   if(obs.length){
     const bins=new Map()
     for(const rect of obs){
       const [x,z,u,v]=rect
       for(let i=floor((x-u-3)/36);i<=floor((x+u+3)/36);i++)
         for(let j=floor((z-v-3)/36);j<=floor((z+v+3)/36);j++){
           const cell=i*256+j
           if(!bins.has(cell))bins.set(cell,[])
           bins.get(cell).push(rect)
         }
     }
     solids.set(id,bins)
   }
 }
 function update(x,z,t,hour=16.84,weather='clear',q=quality){
   q=clamp(round(q),0,4)
   if(dist(cx-x,cz-z)>15||previousQ!==q){
     const teleport=dist(cx-x,cz-z)>174
     cx=x;cz=z;previousQ=q;plan(x,z,q)
     while(teleport&&pending.length&&pending.at(-1).d<245)buildNext()
   }
   for(let i=0;pending.length&&i<5;i++)buildNext()
   light(x,z,t,hour,weather,q);fallback?.(x,z,t,hour)
   rain(x,z,t,weather,q);mill(x,z,t,common.gust.value)
 }
 function blocked(x,z,radius=.46){
   if(x< -441||x>3141||z< -441||z>1341)return true
   const r=region(x,z)
   if((r===3||r===4||r===6)&&height(x,z)<-2.72)return true
   const cell=floor(x/36)*256+floor(z/36)
   for(const bins of solids.values()){
     const near=bins.get(cell)
     if(!near)continue
     for(const [a,b,u,v] of near){
       if(abs(a-x)<u+radius&&abs(b-z)<v+radius)return true
     }
   }
   return false
 }
 return {update,blocked}
}
