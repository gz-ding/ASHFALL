'use strict';
// 可拆的木板、装运箱和砖隔墙。碰撞体由 simulation 维护，碎块只参与地表碰撞。
window.fractureField=function(scene,renderer,mat,props,boxes){
 const T=THREE,V=(...p)=>new T.Vector3(...p),pieces=[],walls=new Map(),dust=[];
 let seed=57912;
 const rand=(a,b)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296};
 const wood=new T.MeshStandardMaterial({color:0xa0714a,map:mat.concrete.map,normalMap:mat.concrete.normalMap,roughness:.87,envMapIntensity:.4});
 const beam=new T.MeshStandardMaterial({color:0x674836,map:mat.concrete.map,roughness:.85});
 const paint=new T.MeshStandardMaterial({color:0xffb936,map:mat.concrete.map,roughness:.78,emissive:0x4c2100});
 const brick=mat.brick.clone();brick.color.setHex(0xf8d5bd);
 const pale=mat.brick.clone();pale.color.setHex(0xcdab81);
 const surface=mat.concrete.clone();surface.color.setHex(0x918e82);
 const iron=mat.rust.clone();iron.color.setHex(0x553927);
 const pattern=document.createElement('canvas');pattern.width=512;pattern.height=160;
 const pen=pattern.getContext('2d');
 pen.fillStyle='#fff0d2';pen.font='bold 102px Arial';pen.fillText('04',57,118);
 pen.fillRect(206,68,186,20);pen.beginPath();pen.moveTo(368,28);pen.lineTo(448,78);pen.lineTo(368,128);pen.fill();
 pen.globalCompositeOperation='destination-out';
 for(let j=0;j<6700;j++){
   pen.fillStyle='rgba(0,0,0,'+rand(.12,.93)+')';pen.fillRect(rand(0,512),rand(0,160),rand(1,6),rand(1,3));
 }
 const stencil=new T.MeshBasicMaterial({map:new T.CanvasTexture(pattern),transparent:true,opacity:.52,depthWrite:false});
 
 const make=(group,w,h,d,x,y,z,material,angle=0)=>{
   const g=new T.BoxGeometry(w,h,d).toNonIndexed();
   const uv=g.attributes.uv,du=rand(0,1),dv=rand(0,1);
   for(let i=0;i<uv.count;i++)uv.setXY(i,du+uv.getX(i)*(i<12?d:w)/2.3,dv+uv.getY(i)*(i>=12&&i<24?d:h)/2.3);
   g.rotateZ(angle).translate(x,y,z);
   if(!group.has(material))group.set(material,[]);group.get(material).push(g);
 };
 function build(x,z,w,h,isGate=false){
  const part={x,z,w,h,d:isGate?.37:.48,tough:isGate?3:5,kind:isGate?'panel':'masonry'},group=new T.Group(),batch=new Map();
  if(isGate){
   const n=Math.ceil(h/.25);
   for(let i=0;i<n;i++)make(batch,w-.03,h/n-.021,.093,0,(i+.5)*h/n,0,i%3?wood:beam,rand(-.008,.008));
   for(const s of [-1,1]){
    make(batch,.12,h,.12,s*(w/2-.18),h*.5,-.097,beam);
    make(batch,Math.hypot(w-.55,h-.53),.116,.052,0,h*.5,.09+s*.027,wood,s*Math.atan2(h-.53,w-.55));
    make(batch,w,.105,.06,0,h*.5+s*(h/2-.18),.14,paint);
    for(let i=-4;i<=4;i++)make(batch,.104,.112,.011,i*w/10,h*.5+s*(h/2-.178),.175,beam,.48);
   }
  }else{
   // 残墙按皮错缝砌筑。顶部缺口和末端外露的锈筋有各自的轮廓。
   const rows=9,cell=h/rows,span=w-.2;
   for(let j=0;j<rows;j++){
     const decay=j<6?0:Math.pow((j-5)/3,1.35);
     const start=-span*.5+decay*w*.082,end=span*.5-rand(.12,.32)*w*decay;
     if(j<7)make(batch,end-start,cell,.355,(start+end)*.5,(j+.5)*cell,0,surface);
     for(let left=start;left<end-.02;){
       const len=Math.min(end-left,left===start&&j%2?.212:rand(.378,.482));
       const y=(j+.5)*cell;
       make(batch,len-.006,cell-rand(.005,.016),.4+rand(.0,.015),left+len/2,y,0,rand(0,1)<.7?brick:pale,rand(-.019,.019));
       left+=len;
     }
   }
   make(batch,w+.026,.213,.5,0,.102,0,surface);
   make(batch,w*.72,.076,.45,-.03,h+.018,0,mat.concrete,-.021);
   for(const s of [-1,1]){
    const high=h*(s<0?.94:.77);
    make(batch,.21,high,.51,s*(w/2-.09),high/2,0,mat.concrete,.008*s);
    for(let j=0;j<2;j++)make(batch,.022,.45,.023,s*(w/2-.13),high+.06,j*.17-.08,iron,rand(-.47,.28));
    for(let j=0;j<3;j++)make(batch,.227,.066,.018,s*(w/2-.09),h*.42+j*.125,.258,paint,.24);
   }
   const ink=new T.Mesh(new T.PlaneGeometry(1.53,.48),stencil);
   ink.position.set(-.07,h*.472,.212);group.add(ink);
  }
  for(const [m,geos] of batch){
   const node=new T.Mesh(Kit.mergeGeometries(geos,false),m);
   node.receiveShadow=node.castShadow=true;group.add(node);
  }
  group.position.set(x,0,z);scene.add(group);boxes.push(part);
  walls.set(part,{objects:[group]});
 }
 // 木板封住中道，左侧留小径。
 build(-.5,-23.8,2.74,2.34,true);build(2.26,-23.8,2.74,2.34,true);
 build(-4.2,2.1,3.6,1.68);build(7.6,-4.38,3.65,1.68);
 build(-12,6.6,2.8,1.55,true);build(2.6,-48.5,2.36,1.6,true);
 build(-3.5,-61.5,2.62,1.74);build(10.1,-54,2.9,1.57);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
 const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(48,48,0,48,48,48);
 fade.addColorStop(0,'#ffffffea');fade.addColorStop(.38,'#ffffff77');fade.addColorStop(1,'#ffffff00');
 ctx.fillStyle=fade;ctx.fillRect(0,0,96,96);
 const soft=new T.CanvasTexture(canvas);
 const chunk=new T.BoxGeometry(1,1,1),dummy=new T.Object3D(),unit=new T.Matrix4();
 // 受损点和烟尘分别绘制，痕迹在重开或该构件脱落时清除。
 const scars=[];
 const markMat=new T.MeshBasicMaterial({map:soft,color:0x171009,transparent:true,depthWrite:false});
 const markGeo=new T.PlaneGeometry(1,1);
 const pools=[wood,beam,mat.concrete,brick,paint].map(material=>{
   const m=new T.InstancedMesh(chunk,material,288);m.frustumCulled=false;m.count=0;
   m.receiveShadow=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m;
 });
 function puff(point,num){
  for(let i=0;i<num;i++){
   let p=dust.find(v=>!v.o.visible);
   if(!p){
    if(dust.length>35)return;
    const o=new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,depthWrite:false,color:0x92846e}));
    scene.add(o);p={o,v:V()};dust.push(p);
   }
   p.o.position.copy(point);p.o.visible=true;p.life=1;p.o.material.rotation=rand(0,6.28);
   p.v.set(rand(-1.8,1.8),rand(.12,2.8),rand(-1.4,1.4));p.size=num>3?rand(1.4,3.6):.65;
  }
 }
 function impact(data,full){
   const {part,point,dir}=data;
   if(!walls.has(part))return;
   const h=part.h,w=part.w,stone=part.kind==='masonry',panel=part.kind==='panel';
   if(full){
     for(const o of walls.get(part).objects)o.visible=false;renderer.shadowMap.needsUpdate=true;
     for(const p of scars)if(p.part===part)p.o.visible=false;
   }else if(Math.abs(dir.z)>.26){
     let m=scars.find(d=>!d.o.visible);
     if(!m){const o=new T.Mesh(markGeo,markMat);m={o};scars.push(m);scene.add(o)}
     m.part=part;m.o.visible=true;m.o.position.copy(point);
     m.o.position.z=part.z-Math.sign(dir.z)*(part.d*.5+.008);
     m.o.rotation.y=dir.z>0?Math.PI:0;m.o.scale.set(.31,.25,1);
   }
   puff(point,full?16:2);
   const cols=full?(stone?9:panel?5:6):3,rows=full?(stone?7:9):1;
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const pos=full?V(part.x+w*((i+.5)/cols-.5),h*(j+.5)/rows,part.z+rand(-.11,.11)):point.clone();
    const size=full?V(w/cols*rand(.65,1.08),h/rows*rand(.52,.97),stone?rand(.18,.29):rand(.05,.098)):V(rand(.018,.12),rand(.02,.095),.04);
    const dist=pos.distanceTo(point),boost=1.9/(.53+dist);
    const vel=pos.clone().sub(point).multiplyScalar(boost).addScaledVector(dir,boost*1.4);
    vel.add(V(rand(-1.55,1.55),rand(.44,2.92),rand(-1.6,1.6)));
    pieces.push({pos,vel,size,rot:new T.Euler(),spin:V(rand(-7,7),rand(-8,8),rand(-7,7)),age:0,active:true,
      index:stone?(rand(0,1)<.54?3:2):panel&&(j===0||j===rows-1)?4:i%2});
   }
   if(pieces.length>250)pieces.splice(0,pieces.length-250);
 }
 function update(dt){
   let dirty=false;
   for(const p of dust){
    if(!p.o.visible)continue;
    p.life-=dt*.99;p.o.visible=p.life>0;p.o.material.opacity=Math.max(0,p.life*.48);
    p.o.scale.setScalar((1.22-p.life)*p.size);p.o.position.addScaledVector(p.v,dt);p.v.multiplyScalar(Math.exp(-dt*2));
   }
   for(const p of pieces){
    if(!p.active)continue;
    dirty=true;
    const count=Math.ceil(dt/.012);
    for(let step=0;step<count;step++){
     const delta=dt/count;p.age+=delta;p.vel.y-=10.4*delta;p.pos.addScaledVector(p.vel,delta);
     p.rot.x+=delta*p.spin.x;p.rot.y+=delta*p.spin.y;p.rot.z+=delta*p.spin.z;
     const m=unit.makeRotationFromEuler(p.rot).elements;
     const floor=.5*(Math.abs(m[1])*p.size.x+Math.abs(m[5])*p.size.y+Math.abs(m[9])*p.size.z);
     if(p.pos.y<floor){
      p.pos.y=floor;
      if(p.vel.y<0)p.vel.y*=-.26;
      p.vel.x*=.78;p.vel.z*=.78;p.spin.multiplyScalar(.69);
      if(p.age>2||p.vel.lengthSq()<.029){
       p.active=false;break;
      }
     }
    }
   }
   if(!dirty)return;
   for(const p of pools)p.count=0;
   for(const p of pieces){
    dummy.position.copy(p.pos);dummy.rotation.copy(p.rot);dummy.scale.copy(p.size);dummy.updateMatrix();
    const m=pools[p.index];m.setMatrixAt(m.count++,dummy.matrix);
   }
   for(const p of pools)p.instanceMatrix.needsUpdate=true;
 }
 function reset(){
   for(const b of walls.values())for(const o of b.objects)o.visible=true;
   pieces.length=0;for(const p of pools)p.count=0;
   for(const p of [...dust,...scars])p.o.visible=false;renderer.shadowMap.needsUpdate=true;
 }
 return {update,impact,reset,add(part,objects){part.tough=3;part.kind='crate';walls.set(part,{objects})}};
};
