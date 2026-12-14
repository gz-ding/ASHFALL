'use strict';
// 两套光照环境。雨滴在摄影机附近的世界坐标体积内循环，方向与风一致。
window.createWeather=function(stage,renderer,sun,sky){
 const T=THREE,clock={value:0},wet={value:0},focus=new T.Vector3(),gold=new T.Color(0xffc47a),
 storm=new T.Color(0xa9b9d4),cold=new T.Color(0x8092aa),haze=new T.Color(0xb99f80),overcast=new T.Color(0x697887);
 const lamps=[],globes=[];
 let state=0,zone=999;
 const veil=document.createElement('canvas');veil.width=veil.height=96;
 const c=veil.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
 g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffddaaaa');g.addColorStop(.34,'#fbb64044');g.addColorStop(1,'#ff7f2200');
 c.fillStyle=g;c.fillRect(0,0,96,96);
 const flare=new T.CanvasTexture(veil);
 function lantern(x,y,z,live){
   const light=new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,color:0xffb964,blending:T.AdditiveBlending,depthWrite:false}));
   light.position.set(x,y,z);light.scale.setScalar(2.9);stage.add(light);globes.push(light);
   const o=new T.Mesh(new T.BoxGeometry(.34,.122,.135),new T.MeshBasicMaterial({color:new T.Color(4.3,2.27,.8)}));o.position.copy(light.position);stage.add(o);
   if(live){const lamp=new T.PointLight(0xffad4a,10,8,1.85);lamp.position.set(x,y-.22,z+.1);stage.add(lamp);lamps.push(lamp)}
 }
 // 货场边界灯。避免额外常驻动态光源。
 const poleMat=new T.MeshStandardMaterial({color:0x30302a,roughness:.7}),poles=[];
 for(const [x,z] of [[-3.46,-22.4],[3.46,-22.4],[4.64,-42.4],[-4.76,-57.35],[4.72,-73.55]]){
   const side=Math.sign(x);
   poles.push(new T.CylinderGeometry(.058,.093,5.45,8).translate(x,2.725,z));
   poles.push(new T.BoxGeometry(1.22,.09,.13).translate(x-.53*side,5.42,z));
   poles.push(new T.BoxGeometry(.59,.21,.46).translate(x-side,5.31,z));
   lantern(x-side,5.16,z+.08,z===-42.4||z===-57.35);
 }
 const posts=new T.Mesh(Kit.mergeGeometries(poles.map(p=>p.index?p.toNonIndexed():p),false),poleMat);
 posts.castShadow=posts.receiveShadow=true;stage.add(posts);
 const attrs=[],tails=[];
 for(let i=0;i<3700;i++){
   const x=Math.random()*31,y=Math.random()*17,z=Math.random()*31,r=Math.random();
   attrs.push(x,y,z,x,y,z);tails.push(0,r,1,r)
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(attrs,3));
 geo.setAttribute('u',new T.Float32BufferAttribute(tails,2));
 const dropMat=new T.ShaderMaterial({uniforms:{clock,wet,base:{value:focus}},vertexShader:`
   uniform float clock;uniform vec3 base;attribute vec2 u;varying float a;
   void main(){
     vec3 q=position+clock*vec3(-2.7,-12.-u.y*5.,.66);
     vec3 range=vec3(31.,17.,31.);
     q=mod(q-base+range*.5,range)-range*.5;
     a=(1.-smoothstep(10.,15.,length(q)))*smoothstep(1.,3.,length(q))*(.29+.71*u.x);
     q+=base+u.x*vec3(.051,.27+.16*u.y,-.013);
     a*=step(0.,q.y);
     gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
   }`,fragmentShader:`
    uniform float wet;varying float a;
    void main(){gl_FragColor=vec4(.56,.65,.75,a*.30*wet);}
   `,transparent:true,depthWrite:false});
 const rain=new T.LineSegments(geo,dropMat);rain.frustumCulled=false;rain.renderOrder=4;stage.add(rain);
 const direction=new T.Vector3(.235,.393,-1).normalize();
 const baseShadow=sun.shadow.camera;
 Object.assign(baseShadow,{left:-36,right:36,top:31,bottom:-31,near:.5,far:153});baseShadow.updateProjectionMatrix();
 stage.add(sun.target);
 function update(t,dt,cam,fast){
   clock.value=t;focus.copy(cam.position);focus.y+=4;
   const n=Math.round(cam.position.z/15)*15;
   if(zone!==n){
     zone=n;sun.target.position.set(0,0,n);sun.position.copy(sun.target.position).addScaledVector(direction,76);
     renderer.shadowMap.needsUpdate=true;
   }
   const f=wet.value=state;
   rain.visible=f>.01;geo.setDrawRange(0,fast?3800:7400);
   sun.color.copy(gold).lerp(storm,f);sun.intensity=5.4-4.96*f;
   sky.intensity=.71+.39*f;sky.color.set(0xc4dcf8).lerp(cold,f);
   sky.groundColor.set(0x997052).lerp(overcast,f);
   stage.fog.color.copy(haze).lerp(overcast,f);
   stage.fog.density=.0132+.0097*f;
   stage.backgroundIntensity=.51-.26*f;
   for(let i=0;i<lamps.length;i++)lamps[i].intensity=16+19*f;
   for(const o of globes)o.material.opacity=.81+.35*f;
 }
 return {update,clock,wet,setRain(next){state=next?1:0}};
};
