'use strict';
window.createSector=async function(stage,renderer){
 const T=THREE,V=(...p)=>new T.Vector3(...p),PI=Math.PI;
 let seed=621;const rand=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const bytes=key=>{
   const s=atob(files[key]),u=new Uint8Array(s.length);
   for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);
   return u.buffer;
 };
 const loader=new T.TextureLoader(),textures={},mat={},props={};
 const ant=Math.min(6,renderer.capabilities.getMaxAnisotropy());
 const img=async key=>{
   let t=await loader.loadAsync('data:image/jpeg;base64,'+files[key]);
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=ant;
   if(key.endsWith('_d.jpg'))t.colorSpace=T.SRGBColorSpace;
   textures[key.split('.')[0]]=t;
 };
 const glb=async key=>{
   const m=await new Kit.GLTFLoader().parseAsync(bytes(key),'');
   m.scene.traverse(obj=>{
    if(obj.isMesh){obj.receiveShadow=obj.castShadow=true;obj.material.envMapIntensity=.45;if(obj.material.map)obj.material.map.anisotropy=ant}
   });
   props[key.split('.')[0]]=m.scene;
 };
 document.getElementById('loading').textContent='ASHFALL　 /　 正在载入地表与建筑材质';
 await Promise.all(Object.keys(files).filter(k=>k.endsWith('.jpg')).map(img));
 const h=new Kit.RGBELoader().parse(bytes('sky.hdr'));
 const env=new T.DataTexture(h.data,h.width,h.height,T.RGBAFormat,h.type);
 env.colorSpace=T.LinearSRGBColorSpace;env.minFilter=env.magFilter=T.LinearFilter;env.flipY=true;
 env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
 stage.background=stage.environment=env;stage.backgroundIntensity=.52;
 document.getElementById('loading').textContent='ASHFALL　 /　 正在构建四号厂区';
 await Promise.all(Object.keys(files).filter(k=>k.endsWith('.glb')).map(glb));window.files=null;
 for(const k of ['brick','plaster','concrete','rust','grit','rubble','asphalt','mud']){
   const arm=textures[k+'_a'];
   mat[k]=new T.MeshStandardMaterial({map:textures[k+'_d'],normalMap:textures[k+'_n'],normalScale:new T.Vector2(1.1,1.1),roughnessMap:arm,aoMap:arm,metalnessMap:arm,metalness:k==='rust'?.55:0,envMapIntensity:.31});
 }
 stage.fog=new T.FogExp2(0xa99c85,.015);
 const sun=new T.DirectionalLight(0xffdea9,3.6);
 sun.position.set(13,22,-30);sun.castShadow=true;
 const shadow=sun.shadow;Object.assign(shadow.camera,{left:-34,right:34,top:30,bottom:-30,near:.2,far:94});
 shadow.camera.updateProjectionMatrix();shadow.mapSize.setScalar(2048);
 shadow.bias=-.00015;shadow.normalBias=.034;shadow.radius=2;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const sky=new T.HemisphereLight(0xd4e1f1,0x85735e,.95);
 stage.add(sky,sun);
 const boxes=buildRuins(stage,mat)||[];
 const wind=window.plantDistrict?plantDistrict(stage,props,mat):()=>{};
 const weather=createWeather(stage,renderer,sun,sky);
 const fractures=fractureField(stage,renderer,mat,props,boxes);
 function bounds(x,z,w,d,h){boxes.push({x,z,w,d,h})}
 // 混合不同尺度的车辙、碎料与沥青。水面使用低分辨率的镜像相机。
 const reflection=new T.WebGLRenderTarget(512,288,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
 const wetMatrix=new T.Matrix4(),mirrorCam=new T.PerspectiveCamera(),flip=new T.Matrix4().makeScale(1,-1,1);
 const road=new T.MeshStandardMaterial({map:textures.grit_d,normalMap:textures.grit_n,roughness:.91,envMapIntensity:.23});
 road.onBeforeCompile=s=>{
   s.uniforms.rain=weather.wet;s.uniforms.second=weather.clock;s.uniforms.reflectMat={value:wetMatrix};s.uniforms.mirrorMap={value:reflection.texture};
   const layers=['asphalt_d','asphalt_n','mud_d','mud_n','grit_a','rubble_d'];
   layers.forEach(k=>s.uniforms[k]={value:textures[k]});
   s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
   s.fragmentShader='varying vec3 wp;\nuniform sampler2D '+layers.join(',')+',mirrorMap;\nuniform mat4 reflectMat; uniform float rain,second;\n'+`
   float hash(vec2 q){vec3 t=fract(q.xyx*vec3(.1031,.103,.0973));t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
   float N(vec2 q){vec2 a=floor(q),b=fract(q);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);}
   `+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
     vec2 p=wp.xz;vec2 a=p/4.3,m=p/3.2,r=mat2(.92,.38,-.38,.92)*p/2.95;
     float n=N(p*.37)*.52+N(p*.94)*.25+N(p*3.)*.12+N(p*8.)*.072+N(p*17.)*.038;
     float fine=texture2D(grit_a,r).r;
     float dirt=smoothstep(.18,.59,n+abs(p.x)*.024-.19);
     float gravel=smoothstep(.47,.74,n+.28*(1.-fine))*.86;
     float pool=smoothstep(.575,.643,.142*rain+N(p*.4)*.71+N(p*.91)*.22+N(p*2.9)*.07-(1.-fine)*.13-N(p*27.)*.014);
     vec3 base=mix(texture2D(asphalt_d,a).rgb*1.45,texture2D(mud_d,m).rgb*.83,dirt);
     base=mix(base,texture2D(map,r).rgb*.50,gravel);
     float yard=1.-smoothstep(-36.,-26.,p.y);float ruin=smoothstep(3.4,9.4,abs(p.x)+n*3.)+yard*(1.-smoothstep(1.3,2.45,abs(abs(p.x)-7.)))*.3;
     base=mix(base,texture2D(rubble_d,p/4.).rgb*.64,min(1.,ruin)*.82);
     float paint=(1.-smoothstep(.044,.09,abs(abs(p.x)-3.76)))*step(.51,n)*smoothstep(.12,.29,fine);
     base=mix(base,vec3(.49,.4,.205),paint*.52*(1.-yard));
     diffuseColor.rgb*=base*(.51+.57*N(p*.19))*mix(1.,.38,pool)*(1.-.29*rain);
   `).replace('#include <normal_fragment_maps>',`
     vec3 nor=mix(texture2D(asphalt_n,a).rgb,texture2D(mud_n,m).rgb,dirt);
     nor=mix(nor,texture2D(normalMap,r).rgb,max(gravel,ruin));
     nor=nor*2.-1.;nor.xy*=mix(1.12,.06,pool);nor.y=-nor.y;
     if(rain>.05 && pool>.03){
       for(int j=0;j<2;j++){
         vec2 cell=p*2.1+float(j)*7.452;
         vec2 q=fract(cell)-.5;
         float rnd=hash(floor(cell));
         float life=fract(second*1.34+rnd*9.);
         float delta=length(q)-life*.43;
         nor.xy+=normalize(q+.00001)*sin(delta*92.)*(1.-smoothstep(0.,.09,abs(delta)))*.088*(1.-life)*rain*pool;
       }
     }
     normal=normalize(mat3(viewMatrix)*nor.xzy);
   `).replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.77-.28*rain,.15,pool);')
   .replace('#include <opaque_fragment>',`
    vec4 clip=reflectMat*vec4(wp,1.);
    vec2 uvp=clip.xy/clip.w*.5+.5;
    vec3 wet=texture2D(mirrorMap,uvp+nor.xy*.14).rgb;
    float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
    outgoingLight=mix(outgoingLight,wet*vec3(.83,.89,.98),pool*(.18+.78*fr));
    #include <opaque_fragment>
   `);
 };
 const surface=new T.Mesh(new T.PlaneGeometry(230,230),road);surface.rotation.x=-PI/2;surface.receiveShadow=true;stage.add(surface);
 let lastCam=V(100,100,100),lastRot=new T.Quaternion(),lastT=-1;
 function reflect(cam,t,fast){
  if(fast&&t-lastT<.15)return;
  if(t-lastT<.045||t-lastT<.17&&lastCam.distanceToSquared(cam.position)<.001&&lastRot.angleTo(cam.quaternion)<.007)return;
  lastT=t;lastCam.copy(cam.position);lastRot.copy(cam.quaternion);
  mirrorCam.projectionMatrix.copy(cam.projectionMatrix);mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  mirrorCam.matrixAutoUpdate=false;mirrorCam.matrix.copy(flip).multiply(cam.matrixWorld).multiply(flip);
  mirrorCam.updateMatrixWorld(true);wetMatrix.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  if(reflection.width!==(fast?320:512))reflection.setSize(fast?320:512,fast?180:288);
  surface.visible=false;renderer.setRenderTarget(reflection);renderer.clear();renderer.render(stage,mirrorCam);
  renderer.setRenderTarget(null);surface.visible=true;
 }

 const gmask=document.createElement('canvas');gmask.width=gmask.height=128;
 const gc=gmask.getContext('2d'),v=gc.createRadialGradient(64,64,0,64,64,64);
 v.addColorStop(0,'#000');v.addColorStop(.39,'#000c');v.addColorStop(.7,'#0005');v.addColorStop(1,'#0000');
 gc.fillStyle=v;gc.fillRect(0,0,128,128);
 const marks=[],tile=new T.PlaneGeometry(1,1).rotateX(-PI/2);
 function dark(x,z,w,d,rot=0){
   marks.push(tile.clone().scale(w,1,d).rotateY(rot).translate(x,.009,z));
 }
 function prop(name,x,z,w,d,h,angle=0,y=0,collide=true){
  const o=props[name].clone(),bb=new T.Box3().setFromObject(o),sz=bb.getSize(V());
  o.position.set(x,y-.016,z);o.rotation.y=angle;o.scale.set(w/sz.x,h/sz.y,d/sz.z);
  stage.add(o);
  const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
  if(collide)bounds(x,z,w*c+d*s,d*c+w*s,h+y);
  if(y<.1&&name!=='crate')dark(x,z,w*1.8+.24,d*1.86+.21,angle);
  return o;
 }
 const block=(x,z,a=0,w=2.84)=>prop('barrier',x,z,w,.7,1.16,a);
 const drum=(x,z,h=1.05)=>prop('barrel',x,z,.74,.74,h,rand(-.15,.15));
 function crates(x,z,n){
   const stack=[];
   for(let j=0;j<n;j++)stack.push(prop('crate',x,z,1.64,.88,.67,rand(-.075,.075),.663*j,j===n-1));
   fractures.add(boxes[boxes.length-1],stack);
 }
 block(-3.66,8.85,-.065);block(-6.58,8.65,-.065);drum(-5,9.52);crates(-7.38,9.63,2);
 block(4.55,5.5,.105);block(7.4,5.22,.105);drum(5.55,6.42);crates(7.38,6.1,2);
 block(-7.45,-1.35,1.52);block(-7.61,-4.28,1.52);crates(-8.6,-3.33,3);
 block(4.6,-7.6,.045);block(1.72,-7.47,.045,2.1);drum(5.88,-6.78);crates(2.55,-8.36,2);
 block(-2.95,-15.6);block(-11.65,13.45);block(11.94,-8.6,1.57);
 crates(9.85,13.22,2);drum(8.55,13.32);drum(9.17,12.36);
 for(const [x,z] of [[-13.4,-8.7],[10,-12.3],[14,2.2],[-15,2]]){
  crates(x,z,3);crates(x+1.72,z,1);drum(x-.5,z+1.18);
 }
 // 货场的检查点与装车区
 for(const [x,z,n] of [[-2.2,-36.8,2],[9.7,-39,1],[10.2,-40.02,3],[-10.9,-42,2],[-14,-60,2],[13.3,-66,2],[-4,-73,2],[4.6,-78,1],[5.55,-77,2]])crates(x,z,n);
 for(const [x,z] of [[8.44,-39.56],[11.3,-41],[-12,-42],[11.7,-67],[-3.42,-73.9]])drum(x,z);
 block(-3.85,-40.6,.018);block(3.79,-60.7,-.09);block(-1.88,-76.6);block(-12,-53);
 for(const [x,z] of [[-3.46,-22.4],[3.46,-22.4],[4.64,-42.4],[-4.76,-57.35],[4.72,-73.55]])bounds(x,z,.16,.16,5.45);
 // 局部塌方轮廓，碎墙、梁柱和地面上的散落石块
 const clusters=[[-8.8,6.6,6,3,2.15],[9.7,2.7,5.2,3,1.56],[-5.8,-13,5.8,3,2.5],[8.3,-15,4.9,3,1.7],[-13.5,16,7,3,1.65],[14.5,10,4.5,3,1.73],[-14.35,-1,5,3,2.1],[-12.8,-14.9,4.8,3.2,1.5],[14.3,-13.7,5.3,3,2.35],[3.6,16.92,4.6,1.2,.95],[-15.26,-37.6,5,3,1.34],[17,-61,4.3,2.7,1.8],[-12,-77.2,7.1,2.5,1.26]];
 const pieces=[[],[],[],[]];
 const addPiece=(j,x,y,z,w,h,d,rx,ry,rz)=>{
   const g=new T.BoxGeometry(w,h,d).toNonIndexed(),uv=g.attributes.uv;
   for(let k=0;k<uv.count;k++){uv.setXY(k,uv.getX(k)*(k<12?d:w)/2.7+x*.34,uv.getY(k)*(k>=12&&k<24?d:h)/2.7+z*.45)}
   g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);pieces[j].push(g)
 };
 const stoneTemplate=new T.DodecahedronGeometry(1,0);
 function shard(x,z,sz,y=0){
  const j=rand()<.22?1:rand()<.19?2:0;
  if(rand()<.38){addPiece(j,x,y+sz*.13,z,sz*1.85,sz*.7,sz,rand(-.32,.33),rand(0,PI),rand(-.34,.34));return}
  const g=stoneTemplate.clone(),pos=g.attributes.position,uv=g.attributes.uv;
  for(let k=0;k<pos.count;k++){
   const a=pos.getX(k),b=pos.getY(k),c=pos.getZ(k);
   pos.setXYZ(k,a*(1+.17*Math.sin(a*63+b*35+x)),b,c+.22*Math.cos(a*25+c*6+z));
   uv.setXY(k,x+a*sz/2,z+c*sz/2+b*.1);
  }
  g.scale(sz*1.12,sz*rand(.31,.75),sz*.86).rotateY(rand(0,PI)).translate(x,y+sz*.08,z);pieces[j].push(g)
 }
 for(const [x,z,w,d,h] of clusters){
   bounds(x,z,w*.78,d*.8,h*.85);
   dark(x,z,w*1.69,d*1.9);
   if(props.rubble)prop('rubble',x,z,w,d,h*.73,rand(-.19,.19),-.13,false);
   for(let j=0;j<60;j++){
     const a=rand(-1,1),b=rand(-1,1),f=Math.max(0,1-a*a-b*b);
     const size=rand(.16,.56);
     addPiece(j%4===0?1:0,x+a*w*.54,f*rand(.2,.71)*h,z+b*d*.55,size*rand(.9,3.2),size*.86,size*1.43,rand(-1,1),rand(-3,3),rand(-1,1));
   }
   addPiece(0,x+.14,h*.49,z,w*.7,.24,d*.49,.35,.24,Math.sign(x)*.44);
   addPiece(3,x-.21,h*.62,z,w*.82,.13,.15,.32,-.22,Math.sign(x)*.64);
   for(let i=0;i<50;i++)shard(x+rand(-w*.89,w*.89),z+rand(-d,d),rand(.064,.32));
 }
 for(let i=0;i<920;i++){
   const x=rand(-22,22),z=rand(-80,-18);shard(x,z,rand(.014,.078)+.045*Math.abs(x/22));
 }
 for(let i=0;i<1250;i++){
   const x=rand(-20,20),z=rand(-21,21);shard(x,z,rand(.018,.075)+Math.pow(Math.abs(x)/27,1.2)*rand(.01,.27));
 }
 for(let i=0;i<260;i++){
   const x=rand(-7,7),z=rand(-14,16);shard(x,z,rand(.045,.118));
 }
 for(let i=-4;i<=4;i++){
  for(const side of [-1,1]){
   const x=side*19.11,z=i*4.6;
   addPiece(0,x,.21,z,.68,.45,4.56,0,0,0);
   for(let j=0;j<4;j++)addPiece(j%2,x+rand(-1,1),rand(.1,.64),z+rand(-2,2),1.3,rand(.2,.99),rand(1,2.1),rand(-.3,.4),rand(),rand(-.64,.7));
  }
 }
 for(const side of [-1,1]){
   for(const z of [-4,11.4]){
    const x=side*17.32;
    for(let i=0;i<6;i++)addPiece(3,x+rand(-.7,.7),.08,z+i*.19,.16,.17,4.46,rand(-.09,.09),rand(-.32,.28),0);
   }
 }
 [mat.concrete,mat.brick,mat.rubble,mat.rust].forEach((m,i)=>{
   if(!pieces[i].length)return;
   const geom=Kit.mergeGeometries(pieces[i],false),o=new T.Mesh(geom,m);
   o.castShadow=o.receiveShadow=true;stage.add(o)
 });
 const cast=new T.Mesh(Kit.mergeGeometries(marks,false),new T.MeshBasicMaterial({map:new T.CanvasTexture(gmask),transparent:true,opacity:.83,depthWrite:false}));
 stage.add(cast);
 const atm=makeAtmosphere(stage,rand);
 return {boxes,update(t,dt,cam,fast){weather.update(t,dt,cam,fast);wind(t);atm.update(t);fractures.update(dt)},reflect,env,weather,fractures,blast:atm.blast};
};
