/* 灰烬前线 · 野外测绘仪、织物和无人巡检机。局部长度单位为毫米。 */
(()=>{
'use strict';
const T=THREE,P=Math.PI,H=P/2,A=P*2,V=(x,y,z)=>new T.Vector3(x,y,z);
const charcoal=0x222523, recess=0x0c100f, rubber=0x1b1c1a, steel=0x6a6e69, alloy=0x444744, dust=0x85775c, sand=0x93896b, olive=0x645e46;
let seed=94109;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);if(parent)parent.add(g);return g;
}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function texture(c,tile){
 const t=new T.CanvasTexture(c);
 if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;
 t.anisotropy=4;return t;
}
// 复合污渍、细划痕和斜纹布。R 作粗糙度扰动，G 作细节高度，B 为磨损遮罩。
const library={},maps={};
function noise(fabric){
 if(maps[fabric])return maps[fabric];
 const size=512,c=canvas(size,size),g=c.getContext('2d'),im=g.createImageData(size,size);
 const octaves=[4,8,16,32,64,128].map(n=>{
   const field=Float32Array.from({length:n*n},()=>rnd()-.5);
   const v=(x,y)=>field[(x&(n-1))+n*(y&(n-1))];
   return (x,y)=>{
     x=x*n/size;y=y*n/size;
     const i=x|0,j=y|0,s=x-i,t=y-j;
     return (v(i,j)*(1-s)+v(i+1,j)*s)*(1-t)+(v(i,j+1)*(1-s)+v(i+1,j+1)*s)*t;
   };
 });
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const p=4*(x+y*size);
   let low=0;for(let j=0;j<6;j++)low+=octaves[j](x,y)*(1-.11*j);
   const fine=rnd()-.5,spot=rnd()<.002?-95:0;
   const weave=fabric?(Math.sin(x*P/2)*Math.cos(y*P/2)*.55+Math.sin((x-y)*P/4)*.45):0;
   const twill=fabric?Math.cos(y*P/8)*Math.sin((x+y)*P/4)*.5+Math.cos(y*P/3.2)*.5:0;
   im.data[p]=168+55*low+fine*47+weave*53+spot+twill*44;
   im.data[p+1]=133+22*low+fine*52+weave*82+spot+twill*46;
   im.data[p+2]=120+78*low+fine*133+spot;
   im.data[p+3]=255;
 }
 g.putImageData(im,0,0);
 if(!fabric){
   for(let i=0;i<950;i++){
     const x=rnd()*size,y=rnd()*size,r=i<120?46:9,dx=(rnd()-.5)*r,dy=(rnd()-.5)*r;
     g.strokeStyle=rnd()<.5?'rgba(35,27,19,.41)':'rgba(240,238,240,.65)';
     g.lineWidth=.35+rnd()*1.06;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.stroke();
   }
 }
 return maps[fabric]=texture(c,true);
}
function material(kind){
 if(library[kind])return library[kind];
 if(kind==='lamp')return library[kind]=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const fabric=kind==='weave'||kind==='leather';
 const factors={
   alloy:[.59,.52,.042],paint:[.69,.24,.062],weave:[.91,.0,.105],
   leather:[.76,.05,.085],rubber:[.78,.04,.059],glass:[.22,.47,.0]
 }[kind];
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:factors[0],metalness:factors[1],envMapIntensity:.45});
 if(kind!=='glass'){
   mat.map=mat.bumpMap=noise(fabric);mat.bumpScale=factors[2];
   mat.onBeforeCompile=shader=>{
     shader.vertexShader='attribute float wear;varying float edgeAmount;\n'+shader.vertexShader
       .replace('#include <begin_vertex>','#include <begin_vertex>\nedgeAmount=wear;');
     shader.fragmentShader='varying float edgeAmount;\n'+shader.fragmentShader
       .replace('#include <map_fragment>','')
       .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 terrain=texture2D(map,vMapUv).rgb;
        float roughGrit=terrain.r-.69;
        diffuseColor.rgb*=clamp(1.+roughGrit*${fabric?'1.91':'1.03'},.38,1.5);
        float chip=smoothstep(.64,.83,edgeAmount*.45+terrain.b*.69);
        float scratch=smoothstep(.795,.975,terrain.g);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.365,.369,.336),(chip*.43+scratch*.17)*${fabric?'0.':'1.'});
        diffuseColor.rgb+=max(0.,.45-terrain.g)*vec3(.027,.023,.016);
       `)
       .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+roughGrit*.7-chip*.28,.17,.99);');
   };
   mat.customProgramCacheKey=()=>fabric?'fabric':'scuffed';
 }
 return library[kind]=mat;
}
// 带连续圆角法线的分片外壳。用几何顶点记录边缘磨损强度。
function rounded(w,h,d,b,n=2){
 if(!b)return new T.BoxGeometry(w,h,d);
 const pos=[],nor=[],wear=[],uv=[],ix=[],s=[w/2,h/2,d/2];
 b=Math.min(b,...s.map(v=>v*.98));
 const split=v=>{
   const a=[];
   for(let i=0;i<=n;i++)a.push(-v+b*i/n);
   if(n>1)a.push((-v+b)*.88,(v-b)*.88);
   for(let i=0;i<=n;i++)a.push(v-b+b*i/n);
   return a;
 };
 for(let k=0;k<3;k++)for(const sign of [-1,1]){
   const i=(k+1)%3,j=(k+2)%3,a=split(s[i]),c=split(s[j]),row=a.length,base=pos.length/3;
   for(let y=0;y<c.length;y++)for(let x=0;x<row;x++){
     const p=[];p[k]=sign*s[k];p[i]=sign*a[x];p[j]=c[y];
     const q=p.map((v,t)=>T.MathUtils.clamp(v,b-s[t],s[t]-b));
     const dir=V(...p).sub(V(...q)).normalize();
     pos.push(...V(...q).addScaledVector(dir,b).toArray());nor.push(...dir.toArray());
     const margin=Math.min(s[i]-Math.abs(a[x]),s[j]-Math.abs(c[y]));
     wear.push(Math.max(0,1-margin/(1.08*b))*(.76+rnd()*.45));
     uv.push(a[x],c[y]);
     if(x&&y){const l=base+x+y*row;ix.push(l-row-1,l-row,l,l-row-1,l,l-1)}
   }
 }
 const geo=new T.BufferGeometry();
 for(const [k,arr,num] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['wear',wear,1]])geo.setAttribute(k,new T.Float32BufferAttribute(arr,num));
 geo.setIndex(ix);return geo;
}
function batch(parent,scaleUV=1){
 const packs=new Map();
 function place(mat,col,g,x,y,z,rx=0,ry=0,rz=0,uvMode=0){
   if(!packs.has(mat))packs.set(mat,{p:[],n:[],u:[],c:[],e:[],i:[]});
   const pack=packs.get(mat),first=pack.p.length/3,color=new T.Color(col);
   const attrs=g.attributes,n=attrs.position.count;
   const ox=rnd(),oy=rnd(),tile=scaleUV/(mat==='weave'||mat==='leather'?191:155);
   for(let i=0;i<n;i++){
     if(uvMode===1)pack.u.push(attrs.uv.getX(i)*tile+ox,attrs.uv.getY(i)*tile+oy);
     else if(uvMode===2)pack.u.push(attrs.uv.getX(i)+ox,attrs.uv.getY(i)+oy);
     else{
       const [px,py,pz]=[attrs.position.getX(i),attrs.position.getY(i),attrs.position.getZ(i)];
       pack.u.push((px+.273*pz)*tile+ox,(py+.83*pz)*tile+oy);
     }
     const ao=attrs.ao?attrs.ao.getX(i):1;
     pack.c.push(color.r*ao,color.g*ao,color.b*ao);pack.e.push(attrs.wear?attrs.wear.getX(i):0);
   }
   g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
   for(const a of attrs.position.array)pack.p.push(a);
   for(const a of attrs.normal.array)pack.n.push(a);
   if(g.index)for(const j of g.index.array)pack.i.push(first+j);else for(let j=0;j<n;j++)pack.i.push(first+j);
   g.dispose();
 }
 function box(m,c,w,h,d,b,x,y,z,rx=0,ry=0,rz=0){
   place(m,c,rounded(w,h,d,b,b>6 && scaleUV===1?2:1),x,y,z,rx,ry,rz,b?1:0);
 }
 function cyl(m,c,r,l,x,y,z,axis='z',n=16,far=r){
   place(m,c,new T.CylinderGeometry(r,far,l,n),x,y,z,axis==='z'?H:0,0,axis==='x'?H:0);
 }
 function oval(m,c,w,h,d,...p){place(m,c,new T.SphereGeometry(1,16,10).scale(w,h,d),...p)}
 function cable(m,c,r,points,n=16){
   const pts=points.map(p=>V(...p));
   place(m,c,new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,r,7,false),0,0,0);
 }
 function finish(){
   const meshes=[];
   for(const [kind,b] of packs){
     const g=new T.BufferGeometry();
     for(const [attr,key,n] of [['position','p',3],['color','c',3],['normal','n',3],['uv','u',2],['wear','e',1]])
       g.setAttribute(attr,new T.Float32BufferAttribute(b[key],n));
     g.setIndex(b.i);
     const o=new T.Mesh(g,material(kind));o.name=kind;parent.add(o);meshes.push(o);
   }
   return meshes;
 }
 return {place,box,cyl,oval,cable,finish};
}
function plate(parent,w,h,x,y,z,rx,ry,rz,paint,unlit=false){
 const c=canvas(512,Math.round(512*h/w)),g=c.getContext('2d');paint(g,c.width,c.height);
 const t=texture(c);t.colorSpace=T.SRGBColorSpace;
 const m=unlit?new T.MeshBasicMaterial({map:t,toneMapped:false}):new T.MeshStandardMaterial({map:t,roughness:.68,metalness:.21,envMapIntensity:.34});
 const p=new T.Mesh(new T.PlaneGeometry(w,h),m);
 p.position.set(x,y,z);p.rotation.set(rx,ry,rz,'ZYX');parent.add(p);return {c,g,t};
}
function glare(parent,color,size,x,y,z){
 if(!library.spark){
   const c=canvas(96,96),g=c.getContext('2d'),f=g.createRadialGradient(48,48,0,48,48,48);
   for(const [i,v] of [[0,1],[.06,.97],[.11,.48],[.23,.22],[.5,.06],[1,0]])f.addColorStop(i,'rgba(255,255,255,'+v+')');
   g.fillStyle=f;g.fillRect(0,0,96,96);library.spark=texture(c);
 }
 const o=new T.Sprite(new T.SpriteMaterial({map:library.spark,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
 o.scale.setScalar(size);o.position.set(x,y,z);parent.add(o);return o;
}
// 不规则断面沿衣袖的曲线变化半径，褶皱起伏同时映射到织物遮蔽。
function pathMesh(b,m,c,path,radius,fold=0,n=40,sides=23){
 const spine=new T.CatmullRomCurve3(path.map(v=>V(...v)));
 const frames=spine.computeFrenetFrames(n,false),length=spine.getLength();
 const geo=new T.BufferGeometry(),pos=[],uv=[],shade=[],ix=[];
 const knots=Array.from({length:12},(_,j)=>[j*.0909+.02*rnd(),rnd()*6,rnd()*.6+.4]);
 for(let i=0;i<=n;i++){
   const f=i/n,center=spine.getPointAt(f),u=frames.normals[i],v=frames.binormals[i];
   const rr=f*(radius.length-1),k=Math.min(radius.length-2,Math.floor(rr));
   const r=T.MathUtils.lerp(radius[k],radius[k+1],rr-k);
   for(let j=0;j<=sides;j++){
     const a=A*j/sides;let wave=0;
     if(fold>0){
       for(const [q,p,h] of knots){
         const offset=(f-q+.028*Math.cos(a+p)+.012*Math.sin(a*2-p))*65;
         wave+=h*(Math.exp(-offset*offset*.32)-.85*Math.exp(-((offset-.9)**2)*.52));
       }
       wave+=Math.sin(a*6+5*f)*.28+Math.sin(a*4-11*f)*.22;
     }
     const R=r*(1+wave*fold);
     const point=center.clone().addScaledVector(u,R*Math.cos(a)).addScaledVector(v,R*Math.sin(a));
     pos.push(...point.toArray());shade.push(Math.max(.2,.85+wave*fold*2.84));uv.push(a*radius[1],f*length);
     const row=sides+1,l=i*row+j;
     if(i&&j)ix.push(l-row-1,l-row,l,l-row-1,l,l-1);
   }
 }
 for(const [key,a,n] of [['position',pos,3],['uv',uv,2],['ao',shade,1]])geo.setAttribute(key,new T.Float32BufferAttribute(a,n));
 geo.setIndex(ix);geo.computeVertexNormals();
 b.place(m,c,geo,0,0,0,0,0,0,1);
}
function glove(b,thumb){
 const {box,oval,cable}=b;
 pathMesh(b,'weave',0x5d5945,[[-151,-116,314],[-167,-129,332],[-249,-179,415],[-378,-264,544],[-473,-323,676]],[40,72,84,87,96,104],.155,76,44);
 pathMesh(b,'weave',0x34342d,[[-120,-96,282],[-142,-115,302],[-173,-130,336]],[53,63,67,48],.052,20,30);
 pathMesh(b,'leather',0x282722,[[-128,-106,286],[-147,-114,314],[-173,-130,338]],[53,67,69,64,63],.013,16,32);
 for(let i=0;i<2;i++){
   const t=i*24;
   cable('weave',0x847458,1.08,[[-180-t,-92-t*.65,291],[-178-t,-75-t*.65,309],[-153-t,-67-t*.65,326],[-125-t,-72-t*.65,334]],9);
 }
 box('rubber',0x1c1d1b,52,13,42,4,-156,-56,334,.43,-.35,.29);
 box('weave',0x565241,46,8,34,3,-158,-50,335,.43,-.35,.29);
 for(let i=-1;i<=1;i++)box('rubber',0x302e26,31,3,4,.6,-159,-46-i*3,339+i*7,.43,-.35,.29);
 // 手掌、四指包覆、关节加固层和拇指压片。
 pathMesh(b,'leather',0x333128,[[-124,-100,280],[-104,-79,250],[-97,-45,208],[-94,-32,157]],[42,52,52,51,40,22],.044,30,28);
 for(let j=0;j<4;j++){
   const z=152+j*27;
   pathMesh(b,'weave',0x484532,[[-99,-33-j*4,z],[-83,-65-j*2,z-7],[-49,-81,z-9],[-13,-83,z-7]],[20,20,17,16,13,6],.056,14,15);
   oval('rubber',0x1c1d1b,16,21,14,-119,-22-j*6,z,-.35,.14,.3);
   oval('leather',0x464336,16,16,11,-125,-18-j*6,z,.13,-.2,.2);
 }
 const d=batch(thumb);
 pathMesh(d,'weave',0x514e40,[[-120,-83,260],[-131,-32,242],[-120,4,218],[-100,29,195],[-84,36,180]],[36,32,28,25,22,18,11,1],.067,29,24);
 pathMesh(d,'leather',0x2b2a25,[[-119,7,220],[-111,22,205],[-96,34,191],[-83,37,177]],[21,23,21,20,17,13,5,.3],.014,25,24);
 d.oval('leather',0x2c2b26,15.8,13.7,15.4,-95,33,190,-.22,.2,.54);
 for(let i=0;i<3;i++)d.oval('leather',0x252620,5,7,15,-136+i*5,15+i*6,220-i*6,-.54,-.13,-.56);
 d.cable('weave',0x726751,.76,[[-146,-60,273],[-153,-22,251],[-138,9,236],[-114,36,217],[-103,43,194]]);
 d.cable('leather',0x181a16,1.16,[[-150,-62,271],[-156,-27,248],[-142,6,234],[-118,35,218],[-105,42,197]]);
 d.oval('leather',0x343128,16,32,12,-133,-30,260,-.57,-.01,-.34);
 for(let i=0;i<4;i++)d.oval('rubber',0x292822,13,3,9,-132,-17-i*8,257+i*5,-.49,-.19,-.02);
 d.finish();
}
// 补能时左手旋前，四个指节按掌骨弧度排布。食指独立绕近端关节压下。
function controlHand(root){
 const off=group(root),b=batch(off),{box,cable,oval}=b;
 const flex=group(off,-114,154,496),digit=group(flex,114,-154,-496),d=batch(digit);
 const tube=(mat,c,p,r,f=.045,n=25,s=18)=>pathMesh(b,mat,c,p,r,f,n,s);
 tube('weave',0x534f3d,[[-224,81,571],[-269,58,607],[-345,-12,651],[-488,-174,719],[-605,-321,752]],[43,71,83,90,97,105],.155,80,44);
 tube('weave',0x423e32,[[-188,101,547],[-226,81,576],[-260,64,593]],[43,59,62,46],.052,20,30);
 tube('leather',0x262820,[[-184,105,539],[-215,90,561],[-254,71,586]],[48,62,61,62,63,61,56,54],.025,19,42);
 // 叠层腕带、缝线与魔术贴。
 for(const i of [-1,1]){
   const u=i*13;
   cable('weave',0x8c8162,1.14,[[-251+u,98+.45*u,531-.55*u],[-245+u,125+.45*u,551-.55*u],[-219+u,141+.45*u,589-.55*u],[-186+u,121+.45*u,612-.55*u]],12);
 }
 box('rubber',0x1b1d19,41,13,70,5,-212,138,586,.40,.54,.43);
 box('weave',0x655e4d,36,9,64,3,-213,144,589,.40,.54,.43);
 for(let i=-1;i<=1;i++)box('rubber',0x242522,24,4,5,2,-215+i*6,148-i*2,591+i*9,.40,.54,.43);
 // 手掌与拇指根部。
 oval('leather',0x36372f,80,39,56,-159,117,507,-.06,.59,.31);
 oval('weave',0x403f35,72,27,55,-162,132,507,.06,.59,.25);
 tube('leather',0x424133,[[-182,107,543],[-134,114,549],[-101,115,538],[-76,107,524]],[29,31,28,22,18,13,.1],.044);
 tube('rubber',0x272922,[[-113,116,543],[-91,114,537],[-76,104,524]],[9,19,19,16,13,5,.1],.023);
 oval('leather',0x2d302a,15.5,15.8,16.2,-85,111,528,.27,.52,-.35);
 cable('weave',0x6a624d,.76,[[-173,128,554],[-142,135,565],[-109,130,555],[-88,128,540],[-77,119,530]]);
 // 其余三指略屈，指尖避开面板边框。
 for(const [x,y,z,l] of [[-127,151,472,1],[-144,144,454,.91],[-163,134,440,.78]]){
   const p=(a,h,d)=>[x+l*a,y+l*h,z+l*d];
   tube('weave',0x444233,[p(-40,-12,24),p(-2,-2,5),p(22,-3,-3),p(43,-18,-7),p(46,-36,-5),p(33,-52,-4)],[19,20,17,16,16,15,14,13,10,.1]);
   tube('leather',0x26281f,[p(26,-4,-4),p(43,-18,-7),p(46,-36,-5),p(33,-52,-4)],[12,16,16,15,14,10,.1],.015);
   oval('rubber',0x20211e,22,13,13,x-8,y+6,z+4,0,.36,.23);
   oval('leather',0x36372f,18,8,10,x-8,y+13,z+4,0,.36,.23);
   cable('weave',0x6e6858,.79,[p(-32,10,23),p(0,15,14),p(19,11,10),p(40,-7,7)]);
 }
 // 指节防磨块与食指的两段斜向缝线。
 oval('rubber',0x21231f,25,16,16,-123,158,504,0,.48,.24);
 oval('leather',0x42453d,23,11,14,-124,166,504,0,.48,.24);
 pathMesh(d,'weave',0x444132,[[-131,151,510],[-107,153,494],[-77,147,479],[-52,131,468],[-35,108,461],[-26,96,460]],[15,19,18,16,16,16,14,14,13,13,7,.1],.048,36,24);
 pathMesh(d,'leather',0x2e302b,[[-67,141,473],[-49,128,467],[-35,107,462],[-26,96,460],[-23,94,459]],[12,15,16,15,14,13,11,8,1],.026,27,22);
 d.oval('leather',0x2e302b,12,12.5,12,-32,104,461,.52,.07,.34);
 d.oval('rubber',0x272923,17,8,14,-78,157,480,0,.45,-.35);
 d.cable('weave',0x786d55,.79,[[-119,162,516],[-98,162,506],[-79,157,492],[-56,142,481],[-41,120,475],[-35,110,470]]);
 d.cable('weave',0x645f4d,.95,[[-114,158,517],[-96,156,506],[-80,151,495],[-60,138,483],[-41,116,474]]);
 for(let i=0;i<3;i++)d.oval('rubber',0x232421,5,3,10,-64+6*i,151-4*i,474-3*i,.2,.47,-.6);
 cable('weave',0x766d58,.78,[[-193,150,546],[-168,161,541],[-143,168,528],[-118,163,516]]);
 cable('weave',0x766d58,.78,[[-228,118,502],[-198,141,479],[-181,149,457],[-148,155,444]]);
 for(let i=0;i<4;i++){
   const k=12*i;
   oval('rubber',0x252722,19,7,4,-189+k*.59,153+k*.28,488+k,.08,.51,.36);
 }
 b.finish();d.finish();
 return {off,flex};
}
function sleeve(b){
 // 右手搭在侧护垫，向左翻转仪器时能看到指背和拇指根。
 b.oval('leather',0x39372d,38,68,70,106,-32,424,-.26,.31,.12);
 pathMesh(b,'weave',0x464334,[[112,-53,473],[128,-7,473],[115,31,458],[101,55,428],[92,61,408]],[37,32,28,24,24,20,16,8,1],.051,31,21);
 pathMesh(b,'leather',0x2d2e27,[[111,36,453],[99,55,429],[92,61,408]],[18,21,20,18,15,8,.1],.026,22,18);
 b.cable('weave',0x706449,.88,[[142,3,490],[121,48,473],[109,64,444],[105,69,431]]);
 for(let j=0;j<3;j++)b.oval('rubber',0x24241f,13,5,17,131-j*4,27+j*8,463-j*6,-.2,.26,.48);
 b.oval('leather',0x292b25,23,35,19,125,-14,486,.28,.52,.5);
 b.oval('rubber',0x25261d,17,26,19,132,-9,487,.28,.52,.5);
 for(let j=0;j<3;j++)b.oval('leather',0x383829,13,3,10,135-j*3,-24+j*9,496+j*3,.1,.6,.34);
 pathMesh(b,'leather',0x2d302b,[[88,-43,368],[83,-84,385],[87,-132,421],[122,-181,457]],[45,54,55,48,47],.058,21,19);
 pathMesh(b,'weave',0x484432,[[114,-179,445],[167,-214,496],[253,-270,631]],[53,76,84,94],.155,48,32);
}
function rigBody(root){
 const b=batch(root),{box,cyl,oval,cable}=b;
 const bolt=(x,y,z,axis='y',r=3.8)=>{
   const k=axis==='x'?-1:0;
   cyl('rubber',recess,r*1.32,2,x,y,z,axis,12);
   cyl('alloy',0x777971,r,2.4,x+k*.7,y+(axis==='y'?1:0),z+(axis==='z'?1:0),axis,10);
   cyl('rubber',recess,r*.45,2.75,x+k*1.22,y+(axis==='y'?1.3:0),z+(axis==='z'?1.3:0),axis,6);
 };
 sleeve(b);
 // 传感面是由带有防撞边角的陶瓷贴片和三片不对称传感片构成的扁平探头。
 box('alloy',0x2c302e,137,110,332,14,0,0,214);
 box('rubber',recess,159,117,61,16,-1,-1,40);
 box('alloy',0x4e534e,157,112,49,14,0,2,38);
 box('rubber',0x151815,169,119,23,11,-1,2,17);
 box('paint',0x797053,160,103,19,8,0,5,3);
 box('alloy',0x242827,137,82,8,5,0,5,-10);
 for(let j=-1;j<=1;j++){
   box('alloy',0x60605a,33,56,18,5,j*43,7,-18);
   box('glass',0x431e0d,27,48,8,3,j*43,7,-29);
 }
 for(const sign of [-1,1]){
   box('rubber',0x181b19,19,71,63,7,sign*79,4,43);
   box('paint',dust,15,61,59,5,sign*83,4,46);
   box('alloy',0x434843,36,20,91,6,sign*57,49,49);
   for(let j=0;j<5;j++)box('rubber',0x141916,24,5,3,.8,sign*54,59,31+j*9);
   box('alloy',0x43423b,14,16,40,4,sign*12,59,49);
   box('lamp',0xff7814,7,2,12,0,sign*12,68,43);
   cable('rubber',0x141512,4,[[sign*46,48,68],[sign*38,65,73],[sign*47,66,88],[sign*54,48,109],[sign*53,34,164]]);
 }
 for(let i=0;i<6;i++){
   const z=91+i*11;
   box('alloy',i===0?0x87846e:0x53534b,154,113,5,2,0,0,z);
   box('rubber',recess,138,105,7,1,0,0,z+5.4);
 }
 box('paint',olive,145,122,101,13,0,-2,204);
 box('paint',0x837859,148,89,45,8,1,19,177);
 box('rubber',recess,117,16,91,6,0,57,204);
 box('alloy',0x43473f,108,10,88,4,0,64,205);
 for(let i=0;i<9;i++){
   box('rubber',0x111411,57,3.2,4.6,1,0,68,174+i*7.4);
   box('alloy',0x67685f,54,1.3,1.6,.4,0,70,172+i*7.4);
 }
 for(const side of [-1,1]){
   for(const k of [168,240])bolt(side*43,69,k);
   box('alloy',0x4b4c42,20,36,87,7,side*71,10,211);
   box('rubber',charcoal,18,24,81,5,side*79,10,212);
   cable('rubber',0x171b1b,6,[[side*76,9,74],[side*98,15,112],[side*86,20,159],[side*84,11,194]]);
   cable('rubber',0x131714,5,[[side*58,37,145],[side*64,53,174],[side*67,58,208],[side*55,47,242]]);
 }
 // 主体底板、壳体压边、错位拼缝与防尘包角。
 box('rubber',0x151918,174,142,253,19,0,0,384);
 box('alloy',0x464943,178,140,225,14,0,3,382);
 box('paint',sand,182,144,132,15,0,5,345);
 box('paint',0x847757,184,141,77,11,0,4,455);
 box('rubber',recess,181,138,7,3,0,3,414);
 box('alloy',0x575851,189,130,14,4,0,-1,490);
 box('rubber',rubber,161,122,76,18,0,1,533);
 box('paint',0x786d52,173,134,65,13,0,-1,547);
 box('alloy',0x363836,170,108,96,8,0,3,610);
 for(const sign of [-1,1]){
   for(let j=1;j<2;j++){
     box('rubber',recess,14,63,42,5,sign*91,-3,340+j*77);
     box('alloy',alloy,12,55,32,5,sign*97,-3,340+j*77);
   }
   box('rubber',0x242720,33,39,87,6,sign*69,53,276);
   box('paint',0x746b4d,23,26,69,5,sign*69,60,281);
   box('alloy',alloy,22,15,64,4,sign*69,71,282);
   box('paint',0x9a7943,21,10,16,2,sign*69,75,269);
   for(const z of [287,308])bolt(sign*69,79,z,'y',3.4);
   box('alloy',0x272925,25,6,40,2,sign*69,72,437);
   box('paint',dust,22,8,35,2,sign*69,74,438);
   bolt(sign*69,78,438);
 }
 box('rubber',0x171b1d,100,5,47,2,-5,77,301);
 box('paint',0x454233,94,6,43,2,-5,79,301);
 for(let i=0;i<5;i++)box('alloy',0x6e716b,4,4,24,1.7,-36+i*13,82,300,0,-.22);
 box('alloy',0x242925,12,6,34,2,28,83,300);
 box('lamp',0xff8019,4,2,23,.5,28,87,300);
 // 低矮斜面工业状态屏，彩色指示仅位于屏面。
 const panel=(kind,c,w,d,h,y,z,b)=>box(kind,c,w,h,d,b,2,y,z,.31);
 panel('rubber',recess,126,103,33,82,380,7);
 panel('alloy',0x434741,120,99,24,89,382,6);
 panel('rubber',0x131715,102,69,11,100,383,4);
 panel('glass',0x112321,96,63,5,105,384,3);
 for(const s of [-1,1]){
   box('alloy',charcoal,17,23,92,5,s*64+2,93,380,.32);
   for(let j=0;j<6;j++)box('rubber',0x171b19,16,4,5,1,s*64+2,113-j*4,354+j*12,.32);
   box('rubber',0x20231f,20,23,13,3,s*64+2,108,338,.28);
   box('alloy',0x4e514d,17,13,11,2,s*64+2,86,426,.32);
   bolt(s*64+2,91,426,'y',3.25);
   bolt(s*64+2,119,338,'y',3.25);
 }
 const readout=plate(root,90,55,2,108,385,-H+.31,0,0,()=>{},true);
 // 左侧铭牌与警告条。
 box('rubber',0x191b19,6,53,112,2,-93,9,344);
 box('alloy',0x56584f,4,49,104,1.4,-96,9,344);
 plate(root,91,38,-98.5,9,344,0,-H,0,(g,w,h)=>{
   g.fillStyle='#262824';g.fillRect(0,0,w,h);
   g.lineWidth=2;g.strokeStyle='#aba48c';g.strokeRect(8,8,w-16,h-16);
   g.fillStyle='#c5baa1';g.font='900 54px Arial';g.fillText('RS–7',22,67);
   g.font='bold 19px monospace';g.fillText('FIELD SURVEY',209,42);g.fillText('V.3  /  024  -  K',209,65);
   for(let x=25;x<292;x+=7+rnd()*6)g.fillRect(x,93,1+rnd()*7,58);
   g.font='22px monospace';g.fillText('SN 7234 330 11',24,187);
   g.fillStyle='#caa464';g.beginPath();g.moveTo(332,168);g.lineTo(396,82);g.lineTo(463,168);g.closePath();g.fill();
   g.fillStyle='#292924';g.font='bold 62px Arial';g.fillText('!',386,157);
   g.fillStyle='#706c5966';for(let k=0;k<5400;k++)g.fillRect(rnd()*w,rnd()*h,rnd()*4,rnd()*3);
 });
 for(const y of [-26,44])for(const z of [294,397])bolt(-91,y,z,'x',4);
 box('rubber',charcoal,9,71,46,3,-92,3,451);
 for(let j=0;j<6;j++)box('alloy',0x68685b,7,4,34,1,-97,-22+9*j,451);
 box('rubber',0x151814,174,29,55,5,-1,-22,361);
 cable('rubber',0x171917,5,[[-96,-25,391],[-112,-12,433],[-114,-8,491],[-89,14,539],[-78,29,537]]);
 cable('rubber',0x55381d,4,[[-92,-34,398],[-107,-22,439],[-105,-31,490],[-81,16,531]]);
 box('alloy',alloy,23,13,46,2,-77,52,379,.08,-.13,.65);
 box('paint',dust,42,10,62,3,19,72,463);
 box('rubber',rubber,39,12,26,3,-26,75,460);
 box('alloy',0x636052,34,6,22,2,-26,80,460);
 box('rubber',0x181a16,30,4,19,2,-26,84,460);
 box('lamp',0xf39031,21,1.5,3,.5,-26,86,460);
 for(const s of [-1,1])box('alloy',0xaba083,22,1.4,1,.4,-26,86,460+s*5);
 // 背部维护盖上的凹槽、分档条和检查标签。
 box('rubber',0x181916,133,5,43,3,0,65,546);
 box('alloy',0x44463d,127,6,38,2,0,67,546);
 for(let j=0;j<7;j++)box('rubber',0x101511,3,3,23,1,-54+6*j,70,546,0,-.17);
 for(const s of [-1,1])bolt(73*s,65,546,'y',3.1);
 plate(root,69,24,19,70.3,546,-H,0,0,(g,w,h)=>{
   g.fillStyle='#252620';g.fillRect(0,0,w,h);
   g.fillStyle='#bba978';g.fillRect(0,0,112,h);
   g.fillStyle='#28271d';g.font='900 92px monospace';g.fillText('!',29,119);
   g.fillStyle='#cecbb7';g.font='900 39px monospace';g.fillText('SEAL  /  03',134,64);
   g.fillStyle='#9d9f86';g.font='bold 33px monospace';g.fillText('INSPECTED   KV',134,126);
   g.fillStyle='#5b524266';for(let i=0;i<2100;i++)g.fillRect(rnd()*w,rnd()*h,1+rnd()*5,1+rnd()*3);
 });
 b.finish();
 let prev=-1;
 return (v,active)=>{
   const charge=Math.round(v*100),flag=active>.4;
   const key=charge+(flag?101:0);if(prev===key)return;prev=key;
   const {g,c,t}=readout,w=c.width,h=c.height;
   g.fillStyle='#0b1515';g.fillRect(0,0,w,h);
   const lcd=g.createLinearGradient(0,0,w,h);
   lcd.addColorStop(0,'#363d39');lcd.addColorStop(.45,'#192221');lcd.addColorStop(.5,'#141c1c');lcd.addColorStop(1,'#181d1d');
   g.fillStyle=lcd;g.fillRect(0,0,w,h);
   g.fillStyle='#d3d0ac';g.font='bold 28px Consolas,monospace';g.fillText('RS–7   //   SITE   09',23,45);
   g.fillStyle='#a49f77';g.fillRect(24,66,460,3);
   const col=flag?'#ffe4a9':charge>16?'#ffb659':'#ff5520';
   g.fillStyle=col;g.font='bold 130px Consolas,monospace';g.fillText(String(charge).padStart(3,'0'),24,194);
   g.fillStyle='#cbc39d';g.font='bold 32px Arial';g.fillText(flag?'SYNC':'POWER',302,140);g.fillText(flag?'LINK':'CELL',302,178);
   for(let j=0;j<18;j++){
     g.fillStyle=j<Math.ceil(v*18)?col:'#494b3d';g.fillRect(24+j*26,224,20,52);
   }
   g.fillStyle='rgba(22,25,21,.26)';for(let i=0;i<h;i+=5)g.fillRect(0,i,w,1.5);
   t.needsUpdate=true;
 };
}
window.createPulseRig=function(){
 const root=group(),arm=group(root),tip=group(arm,0,29,-47),refresh=rigBody(arm);
 arm.scale.setScalar(.001);
 const hemi=new T.HemisphereLight(0xc5d1e1,0x78634c,1.49);
 const sky=new T.DirectionalLight(0xffebce,1.63);sky.position.set(-3.1,4.2,-1.6);
 const rim=new T.DirectionalLight(0xddedff,.98);rim.position.set(3,1.5,-3.5);
 root.add(hemi,sky,sky.target,rim,rim.target);
 const flare=glare(arm,0xffae44,380,-20,50,-33);
 const spill=new T.PointLight(0xff7826,0,.65,2);spill.position.set(-45,116,33);arm.add(spill);
 const rest=group(arm),left=batch(rest);
 const joint=group(rest,-120,-83,260),thumb=group(joint,120,83,-260);
 glove(left,thumb);left.finish();
 const {off,flex}=controlHand(arm);
 const touch=glare(arm,0xffae5e,108,-19,90,467);
 // 手指靠近按键时的软投影。只作用于仪器平面，不依赖整场阴影贴图。
 const shade=canvas(96,96),ctx=shade.getContext('2d');
 const gradient=ctx.createRadialGradient(48,48,1,48,48,48);
 gradient.addColorStop(0,'rgba(0,0,0,.94)');gradient.addColorStop(.44,'rgba(0,0,0,.5)');gradient.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 const shadow=new T.Mesh(new T.PlaneGeometry(93,62),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(shade),toneMapped:false}));
 shadow.rotation.x=-H;arm.add(shadow);
 const status=glare(arm,0xffb655,91,24,120,381);
 const lamp=new T.PointLight(0xffa044,0,.16,2);lamp.position.set(-21,109,477);arm.add(lamp);
 const ramp=T.MathUtils.smoothstep,clamp=v=>T.MathUtils.clamp(v,0,1);
 function update(t,kick=0,charge=1,motion=0,opts={}){
   const u=clamp(opts.refill||0);
   const lift=ramp(u,0,.38)*(1-ramp(u,.68,1));
   const focus=clamp(opts.focus||0)*(1-lift),low=clamp(opts.low||0);
   const run=clamp(opts.sprint||0)*(1-focus)*(1-lift);
   const move=motion*(1-.78*focus)*(1-.5*low)*(1-.75*lift);
   const stride=Math.sin(6.5*t),bob=Math.sin(13*t-.5),breath=Math.sin(1.56*t);
   const sway=move*(.65*Math.sin(5.25*t)+.35*stride)+run*stride;
   const jog=move*Math.sin(10.5*t)+1.28*run*bob;
   const touchDown=ramp(u,.43,.505)*(1-ramp(u,.575,.66));
   const bump=ramp(u,.48,.52)*(1-ramp(u,.52,.61));
   arm.position.set(.174-.048*lift-.122*focus-.115*run+.011*sway+.013*run*stride,
     -.122-.035*lift-.068*run-.009*low+.008*jog+.0026*breath*(1-.72*focus)-.008*bump,
     -.862-.067*lift+.036*kick+.032*focus+.015*run*bob);
   arm.rotation.set(.268-.036*kick-.124*lift+.027*focus-.037*low+.035*run+.014*run*bob,
     .383+.015*jog-.332*lift-.228*focus+.312*run+.042*run*stride,
     -.047+.016*sway+.204*lift+.048*focus-.31*run+.056*run*bob+.04*low,'YXZ');
   // 手从托持点下移转腕，在机壳左外侧绕过护角，再向上越过面板。
   const drop=ramp(u,0,.213)*(1-ramp(u,.795,1));
   rest.visible=drop<1;
   rest.position.set(-212*drop,-280*drop*drop,191*drop);
   rest.rotation.z=-.18*drop;
   joint.rotation.z=.22*drop+.012*breath-.038*kick-.019*run*stride;
   const reach=ramp(u,.135,.435)*(1-ramp(u,.63,.855));
   const clear=ramp(u,.135,.35)*(1-ramp(u,.70,.855));
   off.visible=reach>0;
   off.position.set(-300*(1-reach),-328*(1-clear)+57*(clear-reach)+6*(1-touchDown),57*(1-reach));
   flex.rotation.z=.19-.246*touchDown;
   flare.visible=kick>.001;flare.material.opacity=kick*.83;
   spill.intensity=.048*kick;
   const active=ramp(u,.486,.54)*(1-ramp(u,.76,.96));
   touch.material.opacity=.085+.66*active;
   shadow.visible=reach>.56;shadow.position.set(-26-58*(1-reach),77.8,458);
   shadow.material.opacity=ramp(reach,.56,1)*(.4+.55*touchDown);
   status.visible=active>0;status.material.opacity=.27*active;
   lamp.intensity=.0034*active;
   refresh(clamp(charge),active);
 }
 update(0);return {group:root,tip,update};
};
// 小型巡视机共享机身网格和带运动拖影的转盘贴图。
const fleet={};
function fanTexture(){
 if(library.fan)return library.fan;
 const c=canvas(256,256),g=c.getContext('2d');g.translate(128,128);
 for(let j=0;j<128;j++){
   g.rotate(.02);
   for(const angle of [0,P]){
     g.rotate(angle);
     g.fillStyle='rgba(17,19,18,'+(.002+.035*(j/128)**9)+')';
     g.beginPath();g.moveTo(-9,-5);g.lineTo(89,-15);g.lineTo(124,-8);g.lineTo(122,2);g.lineTo(5,10);g.fill();
     g.rotate(-angle);
   }
 }
 g.strokeStyle='#36383066';g.lineWidth=2;g.beginPath();g.arc(0,0,122,0,A);g.stroke();
 return library.fan=texture(c);
}
function drone(type){
 const obj=group(),b=batch(obj,1.13);
 const tall=type==='warden',fast=type==='swift',body=tall?0x41423e:fast?0x393b39:0x474943;
 const skin=tall?0x5f625d:fast?0x726349:0x555750;
 const w=tall?684:fast?376:492,h=tall?355:fast?185:254;
 const box=(...p)=>b.box('alloy',...p),cyl=(...p)=>b.cyl('alloy',...p);
 const light=(...p)=>b.box('lamp',...p),black=0x161918;
 box(charcoal,w,h,553,41,0,0,-11);
 box(skin,w*.88,h*.61,497,34,0,h*.32,-51);
 box(black,w*1.035,43,478,14,0,-h*.285,23);
 box(black,w*.8,h*.76,151,29,0,-12,248);
 box(body,w*.72,h*.63,137,24,0,-6,284);
 box(0x666860,w*.63,23,178,7,0,h*.42,224);
 box(black,w*.53,h*.43,78,18,0,h*.07,349);
 box(steel,w*.27,12,81,5,0,h*.55,221);
 const lens=tall?118:fast?80:95;
 cyl(0x494c47,lens,70,0,-25,386,'z',16,lens*1.13);
 cyl(0x0e1416,lens*.85,24,0,-25,432);
 cyl(0x670f04,lens*.64,16,0,-25,446);
 b.cyl('lamp',0xf2250b,.49*lens,12,0,-25,458);
 b.cyl('lamp',0xff9e59,.25*lens,14,0,-25,463);
 for(const sign of [-1,1]){
   box(black,54,h*.74,136,12,w*.431*sign,0,311);
   light(0xf93411,22,h*.29,8,2,w*.43*sign,4,381);
   for(let j=0;j<4;j++)box(recess,24,23,9,3,(j*34+45)*sign,h*.285,352);
   const pos=w*.32*sign;
   box(body,46,92,212,8,pos,-h*.61,50);
   b.cable('alloy',charcoal,14,[[pos,-h*.57,110],[pos*1.34,-h*.72,156],[pos*1.29,-h*.89,250]],5);
   box(black,46,27,266,9,pos*1.29,-h*.89,146);
   box(steel,34,41,32,5,pos*1.29,-h*.89,265);
   if(tall){
     box(black,156,390,354,26,sign*429,-8,-9);
     box(skin,143,317,294,14,sign*451,-8,60);
     box(0x2b2d30,115,83,21,8,sign*446,34,213);
     for(let j=-1;j<=1;j++)box(black,98,15,24,3,sign*446,34+j*22,224);
     box(0x9e7d48,106,28,18,4,sign*446,-86,217);
     cyl(charcoal,42,242,sign*317,246,-139,'y',8,28);
   }
   for(const k of [-1,1]){
     const tx=tall?744:fast?745:696,ty=(fast?64:94)+(k>0?0:111);
     const x=tx*sign,z=319*k;
     const attach=[sign*w*.36,h*.15,z*.46],joint=[sign*tx*.69,ty-42,z*.72],end=[x,ty,z];
     b.cable('alloy',0x212423,fast?34:54,[attach,joint,end],5);
     b.cable('alloy',steel,14,[attach,[joint[0],joint[1]+43,joint[2]],end],5);
     box(skin,139,132,143,13,x,ty-39,z);
     cyl(black,99,139,x,ty+36,z,'y',12);
     cyl(body,96,43,x,ty+92,z,'y',12);
     cyl(0x191e1f,40,68,x,ty+149,z,'y',10,55);
     if(k>0){
       box(black,114,42,28,7,x,ty-21,z+74);
       light(0xea3616,82,18,8,2,x,ty-18,z+91);
     }
     if(fast){
       box(0x716e5b,252,33,208,8,x*.72,ty-18,z*.77,0,-sign*.3,sign*.28);
     }
   }
   if(!fast){
     cyl(black,8,208,pos*1.48,h*.89,-130,'y',6);
     cyl(steel,18,59,pos*1.48,h*.69,-130,'y',6);
   }
 }
 b.finish();
 const pos=[],uv=[],ix=[];
 for(const s of [-1,1])for(const k of [-1,1]){
   const x=(tall?744:fast?745:696)*s,y=(fast?64:94)+(k>0?0:111)+133,z=k*319,r=fast?309:326;
   const i=pos.length/3;
   pos.push(x-r,y,z-r,x+r,y,z-r,x+r,y,z+r,x-r,y,z+r);
   ix.push(i,i+1,i+2,i,i+2,i+3);uv.push(0,0,1,0,1,1,0,1);
 }
 const face=new T.BufferGeometry();face.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 face.setAttribute('uv',new T.Float32BufferAttribute(uv,2));face.setIndex(ix);
 obj.add(new T.Mesh(face,new T.MeshBasicMaterial({map:fanTexture(),transparent:true,side:T.DoubleSide,depthWrite:false,color:0x242521})));
 return obj;
}
window.createGlitch=function(type){
 const root=group(),body=(fleet[type]||(fleet[type]=drone(type))).clone();
 root.add(body);body.scale.setScalar(.001);
 const hull=body.children.find(x=>x.name==='alloy');
 const mat=hull.material;hull.material=mat.clone();hull.material.onBeforeCompile=mat.onBeforeCompile;hull.material.customProgramCacheKey=mat.customProgramCacheKey;
 const eye=glare(body,0xff2807,662,0,-25,481);
 return {group:root,update(t,flash=0){
   body.rotation.z=Math.sin(t*2.1)*.061;
   body.rotation.x=.125+.041*Math.sin(2.6*t);
   body.rotation.y=.087*Math.sin(1.9*t);
   eye.material.opacity=.65+.22*Math.sin(5.5*t);
   hull.material.emissive.setRGB(flash*.41,flash*.119,flash*.022);
 }};
};
})();
