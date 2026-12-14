'use strict';
// 线性空间的深度遮蔽、亮部晕染、胶片色调与细颗粒。
window.createGrade=function(renderer,cam,weather){
 const T=THREE,size=new T.Vector2(),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const hdr=renderer.extensions.has('EXT_color_buffer_float');
 const target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType});
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const sunPos=new T.Vector3();
 const params={rain:weather.wet,clock:weather.clock,light:{value:sunPos},frame:{value:target.texture},depthTex:{value:target.depthTexture},px:{value:new T.Vector2(1,1)},seed:{value:0}};
 const program=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:params,vertexShader:`
   varying vec2 v;
   void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,fragmentShader:`
   varying vec2 v;uniform float rain,clock;uniform vec3 light;uniform vec2 px;uniform float seed;uniform sampler2D frame,depthTex;
   float Z(vec2 uv){return .045/(1.-texture2D(depthTex,uv).x*.999875);}
   float grain(vec2 pos){return fract(52.982*fract(dot(pos,vec2(.06711056,.00583715))));}
   vec3 at(vec2 uv){return texture2D(frame,uv).rgb;}
   void main(){
     vec2 p=v-.5;float z=Z(v);
     float rng=grain(gl_FragCoord.xy);
     float r=6.28*rng;
     vec2 d=vec2(cos(r),sin(r));
     float occ=0.;
     vec3 bloom=vec3(0.);
     float scale=clamp(.47/z,.003,.053)*.59;
     for(int i=0;i<9;i++){
       float q=(float(i)+.6)/9.;
       vec2 dir=d*vec2(px.x/px.y,1.)*q;
       vec2 stepUV=dir*scale;
       float a=z-Z(v+stepUV),b=z-Z(v-stepUV);
       float bias=.012+.041*q;
       float edge=max(0.,a+b-bias);
       occ+=smoothstep(0.,.06,edge)*(1.-smoothstep(.39,1.27,max(abs(a),abs(b))))*(1.-q*.36);
       vec3 col=at(v+dir*.029);
       bloom+=clamp(col-.88,0.,4.);
       d=mat2(-.737,.675,-.675,-.737)*d;
     }
     vec2 lens=vec2(0.);
     float sheen=0.;
     if(rain>.01){
       vec2 q=vec2(v.x*px.y/px.x,v.y);
       for(int i=0;i<2;i++){
         float m=float(i)*.52+1.;
         vec2 a=q*vec2(11.,9.)*m+vec2(2.*m,.27*clock*m);
         float id=grain(floor(a)*vec2(11.47,3.87));
         vec2 b=fract(a)-.5+(vec2(id,fract(id*71.))-.5)*.59;
         b.y+=.065*sin(id*81.+clock*.94);
         float sz=.1+.041*sin(id*18.);
         float val=step(.74,id)*smoothstep(.19,.48,length(p))*(1.-smoothstep(sz*.72,sz,length(b)));
         val*=smoothstep(-.24,.52,sin(clock*.85+id*45.));
         lens+=b*val*.066;
         sheen+=val*.092*smoothstep(0.,.1,b.y);
       }
     }
     vec3 c=at(v+lens);
     vec2 off=px*dot(p,p)*p*2.8;
     c.r=at(v+lens+off).r;c.b=at(v+lens-off).b;
     vec3 aa=.25*(at(v+px*vec2(1,0))+at(v-px*vec2(1,0))+at(v+px*vec2(0,1))+at(v-px*vec2(0,1)));
     c=mix(c,aa,.16)+sheen;
     c*=1.-.63*occ/9.;
     c+=bloom*.022;
     vec2 vs=light.xy-v;
     vec2 ray=vs*vec2(px.y/px.x,1.);
     float sunDist=length(ray);
     if(rain<.5&&light.z>0.&&sunDist<1.3){
       float haze=0.;
       for(int j=0;j<14;j++){
         vec2 pt=v+vs*(float(j)+rng)*.058;
         float lum=dot(at(pt),vec3(.26,.58,.16));
         haze+=smoothstep(.335,1.95,lum)*smoothstep(15.,60.,Z(pt));
       }
       float glow=exp(-sunDist*4.5);
       c+=vec3(1.0,.52,.19)*(haze*(.038*glow+.002)+pow(glow,2.)*smoothstep(18.,69.,z)*1.12);
     }
     float l=dot(c,vec3(.2126,.7152,.0722));
     vec3 cold=vec3(.77,.93,1.14),warm=vec3(1.07,1.,.89);
     c*=mix(cold,warm,smoothstep(.03,1.,l));
     c=mix(vec3(l),c,.93);
     if(rain>.5)c=mix(vec3(l),c,.76)*vec3(.79,.92,1.12);
     else c*=mix(vec3(.91,.95,1.04),vec3(1.14,1.01,.89),smoothstep(.07,.63,l));
     c*=1.-.84*dot(p,p);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     gl_FragColor.rgb=(gl_FragColor.rgb-.46)*1.09+.448+vec3(.006,.014,.018);
     gl_FragColor.rgb+=(grain(gl_FragCoord.xy+seed)-.5)*.019;
   }
 `});
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),program));
 return function(stage,t){
   sunPos.set(.235,.393,-1).applyQuaternion(cam.quaternion.clone().invert());
   const front=sunPos.z<-.30;
   sunPos.applyMatrix4(cam.projectionMatrix);
   sunPos.set(.5+sunPos.x*.5,.5+sunPos.y*.5,front?1:-1);
   renderer.getDrawingBufferSize(size);target.setSize(size.x,size.y);
   params.px.value.set(1/size.x,1/size.y);params.seed.value=Math.floor(t*18);
   renderer.setRenderTarget(target);renderer.clear();renderer.render(stage,cam);
   renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera);
 };
};
