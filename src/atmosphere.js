'use strict';
window.makeAtmosphere=function(scene,rand){
 const T=THREE,N=256,data=new Uint8Array(N*N*4);
 const base=Float32Array.from({length:N*N},()=>rand());
 function noise(x,y,n){
  const i=x|0,j=y|0,u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  const F=(p,q)=>base[(p%n)+N*(q%n)];
  return (F(i,j)*(1-a)+a*F(i+1,j))*(1-b)+(F(i,j+1)*(1-a)+a*F(i+1,j+1))*b;
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let f=0;
  for(let j=0;j<6;j++){const n=8<<j;f+=noise(x*n/N,y*n/N,n)*.52**(j+1)}
  const off=4*(x+y*N);data[off]=255*Math.min(f,1);data[off+3]=255;
 }
 const tex=new T.DataTexture(data,N,N);tex.magFilter=tex.minFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;
 const time={value:0},quad=new T.PlaneGeometry(1,1);
 const vertexShader=`
 varying vec2 v;
 varying float z;
 void main(){v=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
  z=-center.z;center.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
  gl_Position=projectionMatrix*center;}
 `;
 function patch(code,add=false){
  return new T.ShaderMaterial({uniforms:{t:time,grain:{value:tex},power:{value:1},seed:{value:rand(0,12)}},
   vertexShader,fragmentShader:`uniform float t,power,seed;uniform sampler2D grain;varying vec2 v;varying float z;
    float n(vec2 q){return texture2D(grain,q).r;}
    void main(){vec2 p=v-.5;float fog=1.-exp(-z*z*.00021);`+code+`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending});
 }
 const smoke=`
 vec2 uv=p*.61+vec2(seed+.019*t,-t*.041);
 float a=n(uv+p*.23);
 float b=n(uv*.54+vec2(.022*t,seed));
 float c=n(uv*2.+b*.18);
 float f=.56*a+.33*b+.11*c;
 float k=length(p*vec2(1.,.92))+.38*(.5-f);
 float alpha=(1.-smoothstep(.16,.495,k))*smoothstep(.16,.57,f);
 float w=smoothstep(.36,.77,f)*.145+.027+max(0.,p.y)*.09;
 vec3 col=mix(vec3(.86,.78,.68)*w,vec3(.42,.399,.37),fog*.72);
 gl_FragColor=vec4(col,alpha*power*smoothstep(.5,3.,z)*(1.-smoothstep(56.,88.,z)));
 `;
 const fire=`
 float x=p.x,y=v.y;
 float f=n(vec2(x*.83+seed,y*.44-t*.7));
 float g=n(vec2(x*1.6+t*.09+seed,y*.7-t*.94));
 float edge=abs(x+.26*(g-.5)+.22*(f-.54)+y*.18);
 float d=(f*.71+g*.55-.19)-edge-.52*y;
 float flame=smoothstep(.0,.078,y)*smoothstep(.105,.35,d)*(1.-smoothstep(.73,.96,y))*(1.-smoothstep(.24,.47,abs(x)));
 vec3 col=mix(vec3(2.6,.105,.002),vec3(5.6,1.1,.051),smoothstep(.10,.46,d));
 gl_FragColor=vec4(col,flame*power*(1.-fog*.65)*(1.-smoothstep(55.,85.,z)));
 `;
 const corona=`float d=length(p);gl_FragColor=vec4(1.,.19,.018,power*pow(max(0.,1.-2.*d),3.)*(1.-smoothstep(55.,85.,z)));`;
 const add=(x,y,z,w,h,m,order=0)=>{
  const obj=new T.Mesh(quad,m);obj.position.set(x,y,z);obj.scale.set(w,h,1);obj.renderOrder=order;scene.add(obj);return obj;
 };
 const stacks=[],lights=[],flares=[],bursts=[];
 function plume(x,y,z,s,hot,lit){
   for(let i=0;i<13;i++){
    const m=patch(smoke);const o=add(x,y,z,s,s,m);
    stacks.push({o,x,y,z,s,f:i/13,w:rand(-.3,.3),r:rand(.65,1.34)});
   }
   if(!hot)return;
   for(let j=0;j<5;j++){
    const w=rand(1.23,2.1)*s,h=rand(1.1,2.8)*s;
    const o=add(x+rand(-.81,.81)*s,y+h*.46-.1,z+rand(-.5,.5)*s,w,h,patch(fire,true),1);
    o.material.uniforms.power.value=.67;
   }
   const flare=add(x,y+.5*s,z,7*s,5.7*s,patch(corona,true),2);flares.push(flare);
   if(lit){const light=new T.PointLight(0xff6b22,11*s,6*s,1.85);light.position.set(x,y+.82*s,z);scene.add(light);lights.push([light,s])}
 }
 plume(-7.8,1.03,5.62,1.08,true,true);
 plume(8.96,.48,2.42,.86,true,true);
 plume(-6.7,1.23,-13.7,1.8,true,true);
 plume(12.5,.14,-18.6,1.84,true,false);
 plume(-16,5,-36,2.45,false,false);
 plume(-14.6,.9,15.9,1.48,true,false);
 plume(13.8,1,-12,1.28,false,false);
 plume(-16.4,.31,-37.9,1.13,true,false);
 plume(16.73,.7,-60.5,1.41,true,false);
 plume(-11.55,.45,-77.27,1.63,true,false);
 plume(24,6,-88,3.36,false,false);
 const ash=new T.BufferGeometry(),dots=[],color=[];
 for(let i=0;i<1500;i++){
  dots.push(rand(-24,24),rand(.3,17),rand(-24,24));color.push(...(i%3===0?[1.9,.32,.05]:[.68,.61,.49]));
 }
 ash.setAttribute('position',new T.Float32BufferAttribute(dots,3));ash.setAttribute('color',new T.Float32BufferAttribute(color,3));
 const ashMaterial=new T.PointsMaterial({size:.032,opacity:.85,transparent:true,depthWrite:false,vertexColors:true});
 ashMaterial.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nif(-mvPosition.z<.74)gl_Position=vec4(2.,2.,2.,1.);');
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 xy=gl_PointCoord-.5;
    diffuseColor.a*=1.-smoothstep(.085,.495,length(xy*vec2(1.18,.94)));
    #include <opaque_fragment>
  `);
 };
 const drift=new T.Points(ash,ashMaterial);
 scene.add(drift);
 const flash=new T.PointLight(0xff873d,0,6);scene.add(flash);
 function blast(p){
  let b=bursts.find(b=>b.life<=0);
  if(!b){
   b={glow:add(0,0,0,1,1,patch(corona,true),3),soot:add(0,0,0,1,1,patch(smoke)),flame:add(0,0,0,1,1,patch(fire,true),1)};
   bursts.push(b);
  }
  b.p=p.clone();b.life=1;b.start=time.value;flash.position.copy(p);
  b.glow.position.copy(p);b.flame.position.copy(p);
 }
 function update(t){
  time.value=t;flash.intensity=0;
  for(const b of bursts){
   if(b.life<=0)continue;
   const f=t-b.start;b.life=1-f;
   b.glow.visible=f<.31;b.glow.scale.setScalar(6+4*f);b.glow.material.uniforms.power.value=Math.max(0,3-f*10);
   b.soot.visible=f<1;b.soot.position.copy(b.p);b.soot.position.y+=f*1.6;b.soot.scale.setScalar(1.9+f*3);
   b.soot.material.uniforms.power.value=Math.max(0,1-f);
   b.flame.visible=f<.31;b.flame.scale.setScalar(2.6+f);b.flame.material.uniforms.power.value=Math.max(0,1.9-f*6);
   flash.intensity=Math.max(flash.intensity,65-f*440);
  }
  for(const {o,x,y,z,s,f,w,r} of stacks){
   const v=(f+t*.062)%1;
   o.position.set(x+(w-v*v*6.03+.42*Math.sin(v*14+t*.71))*s,y+s*(.36+v*16),z+s*(w+v*1.42));
   o.scale.setScalar((3.3+v*8.65)*s*r);
   o.material.uniforms.power.value=Math.min(1,v*19,.5+v*3)*(1-Math.pow(v,2))*.87;
  }
  const flicker=.91+.14*Math.sin(t*12)+.11*Math.sin(t*19.21)+.06*Math.sin(t*31);
  for(const [l,s] of lights)l.intensity=17*s*flicker;
  for(const o of flares)o.material.uniforms.power.value=1.02*flicker;
  const attr=ash.attributes.position;
  for(let i=0;i<attr.count;i++){
    const v=(t*(.47+(i%11)*.037));
    attr.setXYZ(i,((dots[i*3]+24-v*.71)%48+48)%48-24,((dots[i*3+1]-v)%17+17)%17,dots[i*3+2]+Math.sin(i+v));
  }
  attr.needsUpdate=true;
 }
 return {update,blast};
};
