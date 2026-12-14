'use strict';
window.makeDisplay=async function(canvas){
 const T=THREE,V=(...p)=>new T.Vector3(...p),$=id=>document.getElementById(id);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.autoClear=false;
 const stage=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.045,360);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
 const field=await createSector(stage,renderer);
 const grade=createGrade(renderer,cam,field.weather);
 const layer=new T.Scene(),arms=new T.PerspectiveCamera(65,1,.015,8),rig=createPulseRig();
 layer.environment=field.env;layer.add(arms);arms.add(rig.group);
 const temp=V(),rot=new T.Quaternion(),unit=V(0,1,0);
 const lookup=new Map(),idle=[],bolts=[],dust=[];
 const radar=$('radar').getContext('2d');
 const material=color=>new T.MeshBasicMaterial({color,fog:false});
 const sparkGeo=new T.OctahedronGeometry(1),chipGeo=new T.BoxGeometry(1,1,1);
 const colors=[0xff9135,0xff633a,0xe66812,0xffae5c,0xffffff,0x2f2724].map(material);
 const ringGeo=new T.TorusGeometry(1,.035,6,40);
 const blink=new T.MeshBasicMaterial({color:0xff742c,transparent:true,depthWrite:false,opacity:.9});
 const line=new T.Mesh(new T.CylinderGeometry(1,1,1,7),material(0xffeed0));
 const streak=new T.Mesh(new T.CylinderGeometry(1,1,1,7),new T.MeshBasicMaterial({color:0xff8d37,transparent:true,opacity:.35,depthWrite:false}));
 stage.add(line,streak);line.visible=streak.visible=false;
 let trail=0,tipEnd=V(),kick=0,hit=0,red=0,pop=0,motion=0;
 const soft=document.createElement('canvas');soft.width=soft.height=64;
 const brush=soft.getContext('2d'),gradient=brush.createRadialGradient(32,32,0,32,32,32);
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.2,'#ffffffb0');gradient.addColorStop(1,'#ffffff00');
 brush.fillStyle=gradient;brush.fillRect(0,0,64,64);
 const glow=new T.CanvasTexture(soft),orbMat=new T.SpriteMaterial({map:glow,color:0xff4c18,transparent:true,depthWrite:false});
 const shadeMat=new T.MeshBasicMaterial({map:glow,color:0x12223a,transparent:true,opacity:.4,depthWrite:false});
 const shadePlane=new T.PlaneGeometry(1,1);
 const geoOrb=new T.SphereGeometry(.184,12,8),geoCore=new T.SphereGeometry(.113,10,7);
 const magenta=material(0xff6019),white=material(0xffeed6);
 const ringMat=material(0xffd3a5);
 function newOrb(){
  const o=new T.Group(),a=new T.Mesh(geoOrb,magenta),b=new T.Mesh(geoCore,white),s=new T.Sprite(orbMat);
  s.scale.setScalar(1.3);b.position.z=.12;
  const r=new T.Mesh(ringGeo,ringMat);r.scale.setScalar(.283);
  o.add(a,b,s,r);stage.add(o);return o;
 }
 function robot(type){
  const n=idle.findIndex(m=>m.type===type);
  if(n>=0)return idle.splice(n,1)[0];
  const obj=createGlitch(type),warning=new T.Mesh(ringGeo,blink);
  const tag=document.createElement('div');tag.className='tag';tag.dataset.special=String(type==='warden');
  tag.innerHTML='<i></i><strong></strong>';$('marks').append(tag);
  obj.group.add(warning);warning.position.z=.2;
  const shadow=new T.Mesh(shadePlane,shadeMat);shadow.rotation.x=-Math.PI*.5;
  stage.add(obj.group,shadow);
  return {...obj,warning,type,shadow,tag};
 }
 function burst(p,big=false){
  const n=big?18:4;
  for(let i=0;i<n;i++){
   let f=dust.find(s=>s.life<=0);
   if(!f&&dust.length<56){
    f={mesh:new T.Mesh(i%2?sparkGeo:chipGeo,colors[0]),speed:V()};stage.add(f.mesh);dust.push(f);
   }
   if(!f)return;
   f.life=(.55+.45*Math.random())*(big?.72:.22);f.max=f.life;
   f.mesh.visible=true;f.mesh.position.copy(p);
   f.mesh.material=colors[big?i%6:3+i%2];f.size=(.4+Math.random())*(big?.125:.062);
   f.speed.set(Math.random()-.5,Math.random()-.22,Math.random()-.5).multiplyScalar(big?10:5);
  }
 }
 function effect(k,info){
  if(k==='shot'){
   kick=1;trail=.047;tipEnd.copy(info.point);
   if(info.blocked||info.bot)burst(info.point);
  }
  if(k==='collapse'||k==='crack'){field.fractures.impact(info,k==='collapse');if(k==='collapse')pop=.01}
  if(k==='hit')hit=.13;
  if(k==='clear'){field.blast(info.b.p);burst(info.b.p,true);pop=.72;$('scorepop').textContent='+'+info.gain}
  if(k==='damage')red=.75;
 }
 function clear(){
  for(const f of dust){f.life=0;f.mesh.visible=false}
  line.visible=streak.visible=false;trail=kick=hit=red=pop=0;$('hurt').style.opacity=0;
 }
 function drawRadar(g){
  const c=radar,p=g.player,theta=p.yaw,cs=Math.cos(theta),sn=Math.sin(theta);
  c.setTransform(1,0,0,1,110,110);c.clearRect(-110,-110,220,220);
  c.fillStyle='#111517b0';c.strokeStyle='#d2fbffab';c.lineWidth=2;
  const dot=(x,y,r)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2)};
  dot(0,0,106);c.fill();c.stroke();dot(0,0,54);c.strokeStyle='#badce766';c.stroke();
  c.fillStyle='#adf9ff25';c.beginPath();c.moveTo(0,0);c.arc(0,0,105,-2.24,-.9);c.fill();
  c.save();c.beginPath();c.arc(0,0,105,0,Math.PI*2);c.clip();c.rotate(-theta);
  c.fillStyle='#d2edff42';
  for(const {part:b} of g.walls)c.fillRect((b.x-p.p.x-b.w/2)*4.9,(b.z-p.p.z-b.d/2)*4.9,b.w*4.9,b.d*4.9);
  c.restore();
  for(const b of g.bots){
   const x=b.p.x-p.p.x,z=b.p.z-p.p.z,r=Math.min(4.9,96/Math.max(.01,Math.hypot(x,z)));
   c.fillStyle=b.type==='warden'?'#ffd328':'#f55827';
   dot((cs*x+sn*z)*r,(cs*z-sn*x)*r,b.type==='warden'?11:7);c.fill();
   if(b.wind){c.strokeStyle='#ffcad6';dot((cs*x+sn*z)*r,(cs*z-sn*x)*r,13);c.stroke()}
  }
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(0,-15);c.lineTo(10,10);c.lineTo(0,6);c.lineTo(-10,10);c.fill();
 }
 let fast=false,focus=0;
 function resize(){
  const a=innerWidth/innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,(fast?1120:1920)/innerWidth,(fast?710:1200)/innerHeight));
  renderer.setSize(innerWidth,innerHeight,false);
  cam.aspect=arms.aspect=a;
  const f=T.MathUtils.clamp((1.6-a)/1.14,0,1);
  rig.group.scale.setScalar(1-.45*f);rig.group.position.set(-.087*f,-.072*f,-.415*f);
  cam.updateProjectionMatrix();arms.updateProjectionMatrix();
 }
 resize();addEventListener('resize',resize);
 // 转场目标用世界坐标指向厂门和铁路信标，离屏时箭头靠边。
 function guidance(g){
  const el=$('beacon'),p=g.player.p;
  el.hidden=!g.travel;
  if(!g.travel)return;
  const before=p.z> -21, target=before?V(0,2.6,-23.8):g.waypoint;
  const u=target.clone().applyMatrix4(cam.matrixWorldInverse);
  const q=target.clone().project(cam),off=u.z>-.01||Math.abs(q.x)>.77;
  const x=off?Math.sign(u.x||1)*.79:q.x,y=off?.08:T.MathUtils.clamp(q.y+.14,-.45,.48);
  el.style.left=(x+1)*50+'%';el.style.top=(1-y)*50+'%';
  el.textContent=(off?(x<0?'◀　':'▶　'):'◆　')+(before?'北门':'货场信标')+'　'+Math.floor(Math.hypot(p.x,p.z-target.z))+' m';
 }
 const mark=new T.Group();stage.add(mark);mark.position.set(0,.019,-56);
 const markerMat=new T.MeshBasicMaterial({color:new T.Color(2.8,.85,.17),transparent:true,opacity:.76,depthWrite:false});
 const goal=new T.Mesh(new T.RingGeometry(2.93,3.03,72),markerMat);
 goal.rotation.x=-Math.PI*.5;mark.add(goal);
 const pedestal=new T.Mesh(new T.CylinderGeometry(.37,.46,.115,18),new T.MeshStandardMaterial({color:0x444a50,roughness:.63}));
 pedestal.position.y=.04;mark.add(pedestal);
 for(let n=0;n<3;n++){
   const m=new T.Mesh(new T.TorusGeometry(.36-.055*n,.015,6,36),markerMat);
   m.rotation.x=Math.PI*.5;m.position.y=.13+.043*n;mark.add(m);
 }
 const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff8d23,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 halo.scale.set(2.36,3.35,1);halo.position.y=.65;mark.add(halo);
 const demo=[['scout',2.34,3.35,5.25,1.25],['swift',-1.8,4.15,-1.6,.91],['warden',9.3,5.35,-1.7,1.54]].map(([type,x,y,z,size],i)=>({type,p:V(x,y,z),size,id:100+i,flash:0}));
 function render(g,mode,t,dt){
  const menu=mode==='start',active=mode==='playing';
  const p=g.player,actors=menu?(g.railPreview?[]:demo):g.bots;
  motion+=(Math.min(1,p.vel.length()/6.6)-motion)*Math.min(1,dt*14);
  focus+=((active&&g.focus?1:0)-focus)*Math.min(1,dt*12);
  rig.group.visible=!g.clean;
  cam.fov=(innerWidth<innerHeight?82:menu?57:64)-focus*24+(p.boost>0?6:0);
  cam.updateProjectionMatrix();
  cam.position.copy(g.eye);if(menu&&g.railPreview)cam.position.set(-.72,1.83,-34.3);cam.position.y+=.034*motion*Math.sin(t*13);
  cam.rotation.set(menu?(g.railPreview?.057:.062):p.pitch,menu?(g.railPreview?.146:-.046):-p.yaw,0,'YXZ');
  cam.updateMatrixWorld(true);field.update(t,dt,cam,fast);
  mark.visible=g.travel;markerMat.opacity=.73+.22*Math.sin(t*3.7);
  halo.material.opacity=markerMat.opacity;
  for(const [b,model] of lookup){
   if(actors.includes(b))continue;
   model.group.visible=false;model.shadow.visible=false;model.tag.hidden=true;
   idle.push(model);lookup.delete(b);
  }
  for(const b of actors){
   let m=lookup.get(b);
   if(!m){m=robot(b.type);lookup.set(b,m)}
   m.group.visible=true;m.shadow.visible=true;
   m.group.position.copy(b.p);m.group.scale.setScalar(b.size);
   if(menu)m.group.position.y+=.17*Math.sin(t*1.7+b.id*1.4);
   m.group.lookAt(cam.position);m.update(t+b.id*1.5,Math.min(1,b.flash*11));
   m.warning.visible=false;
   if(b.wind)m.warning.scale.setScalar(.69+b.wind*.8);
   m.shadow.position.set(b.p.x,.024,b.p.z);m.shadow.scale.setScalar(2.5*b.size);
   if(!active){m.tag.hidden=true;continue}
   const d=b.p.distanceTo(cam.position);
   temp.copy(b.p);temp.y+=.98*b.size;temp.project(cam);
   m.tag.hidden=temp.z>=1||temp.z<0||Math.abs(temp.x)>.99||Math.abs(temp.y)>.92||
     g.obstruction(cam.position,b.p.clone().sub(cam.position).normalize(),d)<d-.08;
   if(!m.tag.hidden){
    m.tag.style.left=(temp.x+1)*50+'%';m.tag.style.top=(1-temp.y)*50+'%';
    m.tag.style.width=T.MathUtils.clamp(850*b.size/d,26,102)+'px';
    m.tag.firstChild.style.width=100*b.hp/b.max+'%';
    m.tag.lastChild.textContent=b.wind?'!':b.type==='warden'?'守卫机':'';
   }
  }
  while(bolts.length<g.balls.length)bolts.push(newOrb());
  bolts.forEach((obj,i)=>{
   const o=g.balls[i];obj.visible=!!o;
   if(o){obj.position.copy(o.p);obj.quaternion.copy(cam.quaternion);obj.children[3].scale.setScalar(.29+.035*Math.sin(t*19))}
  });
  for(const f of dust){
   if(f.life<=0)continue;
   f.life-=dt;
   f.mesh.visible=f.life>0;
   f.speed.y-=9*dt;f.mesh.position.addScaledVector(f.speed,dt);
   f.mesh.scale.setScalar(Math.max(0,f.size*f.life/f.max));
   f.mesh.rotation.x+=8*dt;f.mesh.rotation.z+=10*dt;
  }
  const charging=g.refill?1-g.refill/1.12:0;
  rig.update(t,kick,g.refill?charging:g.ammo/24,motion,{refill:charging,focus,sprint:p.sprint,low:p.low});
  layer.updateMatrixWorld(true);
  line.visible=streak.visible=trail>0;
  if(trail>0){
   const tip=rig.tip.getWorldPosition(temp).project(arms);
   tip.z=.88;tip.unproject(cam);
   const axis=tipEnd.clone().sub(tip),len=axis.length();rot.setFromUnitVectors(unit,axis.normalize());
   for(const s of [line,streak]){
    const r=(s===line?.0035:.014)*Math.min(1,trail*32);
    s.position.lerpVectors(tip,tipEnd,.5);s.scale.set(r,len,r);s.quaternion.copy(rot);
   }
  }
  field.reflect(cam,t,fast);grade(stage,t);renderer.clearDepth();renderer.render(layer,arms);
  if(active){
   drawRadar(g);guidance(g);
   $('confirm').style.opacity=Math.min(1,hit*15);
   document.querySelector('.cross').classList.toggle('lock',!!g.trace().bot);
   $('hurt').style.opacity=red;$('scorepop').style.opacity=Math.min(1,pop*4);
  }
  trail-=dt;kick=Math.max(0,kick-dt*8);hit=Math.max(0,hit-dt);red=Math.max(0,red-dt*1.6);pop=Math.max(0,pop-dt);
 }
 return {render,effect,clear,boxes:field.boxes,reset:field.fractures.reset,weather:field.weather,setFast(f){fast=f;resize()}};
};
