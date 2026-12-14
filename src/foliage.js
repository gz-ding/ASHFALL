'use strict';
// 枝条用逐段收细的弯曲圆锥拼成。叶丛用双面带切边的枝叶片，风在世界坐标中传播。
window.plantDistrict = function plantDistrict(scene, props, mat) {
  const T=THREE, V=(...x)=>new T.Vector3(...x), tau=Math.PI*2;
  let seed=15648;
  const r=(a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(r()*a.length)], color=c=>new T.Color(c);
  const polar=(a,w,h)=>V(Math.cos(a)*w,h,Math.sin(a)*w);
  const canvas=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c.getContext('2d')};
  const texture=ctx=>{
    const t=new T.CanvasTexture(ctx.canvas);
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    t.wrapS=t.wrapT=T.RepeatWrapping;return t;
  };
  // 白桦树皮的短横纹、剥落的皮孔与暗色木节。
  function birch(){
    const g=canvas(512);
    g.fillStyle='#d3caaf';g.fillRect(0,0,512,512);
    for(let i=0;i<6300;i++){
      const l=Math.floor(r(20,247));
      g.fillStyle='rgba('+l+','+l+','+l+','+(i<5300?.15:.32)+')';
      g.fillRect(r(-20,512),r(0,512),r(1,43),r(.4,2.2));
    }
    for(let i=0;i<150;i++){
      const x=r(0,512),y=r(0,512),w=r(4,62),h=r(1,i%8?4:20);
      for(let j=0;j<24;j++){
        g.fillStyle=pick(['#392d25b3','#342f2af5','#5c50459a','#443a2d9c']);
        g.fillRect(x+r(-.5,.2)*w,y+r(-.58,.42)*h,r(.04,.54)*w,r(.5,2.6));
      }
    }
    return texture(g);
  }
  // 一张图集内分别绘制两种桦叶小枝、杂草/芒穗与地面落叶。
  function atlas(){
    const g=canvas(1024);
    function leaf(x,y,a,l,w){
      g.save();g.translate(x,y);g.rotate(a);
      const b=Math.floor(r(149,247));
      g.fillStyle='rgb('+b+','+Math.floor(b*r(.87,1.07))+','+Math.floor(b*r(.65,1.06))+')';
      g.beginPath();g.moveTo(0,0);
      g.bezierCurveTo(-w*.72,-l*.18,-w*.29,-l*.67,0,-l);
      g.bezierCurveTo(w*.29,-l*.67,w*.72,-l*.18,0,0);g.fill();
      g.fillStyle='rgba(65,45,23,.24)';g.lineTo(0,-l);g.fill();
      g.strokeStyle='rgba(255,241,184,.58)';g.lineWidth=.72;g.beginPath();
      g.moveTo(0,0);g.lineTo(0,-l*.87);g.stroke();g.restore();
    }
    function line(x,y,X,Y,w,c){
      g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
    }
    for(let k=0;k<4;k++){
      g.save();g.translate(512*(k%2),k<2?0:512);
      g.beginPath();g.rect(4,4,504,504);g.clip();
      if(k<2){
        const skew=r(-38,38);
        line(256,511,256+skew,47,5,'#675445');
        for(let j=0;j<13;j++){
          let a=256+skew*j/13,b=448-31*j;
          const side=j%2?-1:1,dx=side*r(114,202)*(1-j*.041),dy=r(64,178)*(1-j*.045);
          const n=Math.floor(r(9,16));
          for(let i=0;i<n;i++){
            const f=i/n,x=256+skew*j/13+dx*f+side*9*Math.sin(f*6),y=448-31*j-dy*f*f;
            line(a,b,x,y,1.6+2.8*(1-f),'#604b32');a=x;b=y;
            if(r()<(k?.21:.08))continue;
            const l=r(24,60)*(k?.9:1),ang=side*r(.18,1.37)+(i%2?1.1:-.3);
            leaf(x,y,ang,l,l*r(.48,.94));
          }
        }
      }else if(k===2){
        for(let j=0;j<117;j++){
          const x=r(105,409),s=r(-1,1),h=r(99,382)*(1-.42*Math.abs(s)),X=x+s*179;
          g.fillStyle=pick(['#aaa17e','#d8cdb2','#efe5cb','#ece4da','#aaa885']);
          g.beginPath();g.moveTo(x-3,514);g.quadraticCurveTo(x+16*s,515-h,X,515-h*r(.5,1.2));
          g.quadraticCurveTo(x+31*s,515-h,x+4,514);g.fill();
        }
        for(let j=0;j<16;j++){
          let x=r(125,396),X=x+r(-103,100),Y=r(18,190);
          line(x,512,X,Y,2.1,'#b79d6a');
          for(let i=0;i<22;i++)leaf(X+(x-X)*i*.01,Y+i*3,r(-.82,.82),r(8,27),r(3,9));
        }
      }else{
        for(let i=0;i<56;i++)leaf(r(39,472),r(38,466),r(0,tau),r(20,62),r(12,49));
        g.clearRect(0,0,119,119);leaf(59,110,0,101,92);
      }
      g.restore();
    }
    return texture(g);
  }

  const clock={value:0};
  function breeze(material,leaves){
    material.onBeforeCompile=shader=>{
      shader.uniforms.uSeasonTime=clock;
      shader.vertexShader='uniform float uSeasonTime; attribute vec2 flutter;\n'+
        shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float phase=dot(position.xz,vec2(.51,.27))-uSeasonTime*1.9;
        float gust=sin(phase)*.66+.31*sin(phase*1.69+position.y*.62)+.53;
        float fluttering=flutter.y*(.55*sin(phase*4.72+position.y*3.8)+.73*gust);
        float shift=flutter.x*gust+fluttering;
        transformed+=vec3(shift,fluttering*.27,.36*shift);
        ${leaves?`
        // 飘落叶片的四个顶点共享起点，按 UV 展开。每片单独翻转，落地时缩小。
        if(flutter.y<0.){
          float age=fract(flutter.x+uSeasonTime*(-flutter.y));
          float roll=uSeasonTime*3.3+flutter.x*12.4;
          vec2 corner=(uv-vec2(.558,.442))*1.18*smoothstep(0.,.04,age)*(1.-smoothstep(.94,1.,age));
          transformed=position;
          transformed.y*=1.-age;
          transformed.xz+=vec2(1.77,.76)*age+vec2(.26*sin(roll),.22*cos(roll*.75));
          transformed+=vec3(corner.x*cos(roll),corner.y,corner.x*sin(roll)+corner.y*.55);
        }`:''}
      `);
      if(leaves){
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          // 多层采样会把透明处的黑色混进叶缘，先补偿覆盖率再交给材质着色。
          vec4 leafSample=texture2D(map,vMapUv);
          leafSample.rgb/=max(.26,pow(leafSample.a,1.34));
          diffuseColor*=leafSample;
        `).replace('#include <normal_fragment_begin>',`
          #include <normal_fragment_begin>
          normal*=faceDirection;
        `).replace('#include <opaque_fragment>',`
          // 背光透过叶片。使用面片两侧一致的树冠法线，缓解逆光时的黑面。
          float backlit=0.;
          #if NUM_DIR_LIGHTS > 0
            backlit=pow(max(0.,dot(normalize(vViewPosition),-directionalLights[0].direction)),4.)
                *min(1.,directionalLights[0].color.r*.21);
          #endif
          outgoingLight+=diffuseColor.rgb*(.37+.74*backlit);
          #include <opaque_fragment>
        `);
      }
    };
    material.customProgramCacheKey=()=>leaves?'ash-autumn-leaves':'ash-autumn-stems';
    return material;
  }
  const wood=breeze(new T.MeshLambertMaterial({vertexColors:true,map:birch()}),false);
  const foliage=breeze(new T.MeshLambertMaterial({map:atlas(),alphaTest:.32,side:T.DoubleSide,vertexColors:true}),true);
  // 分区合并顶点，按区做视锥剔除，每片区仅提交树干和枝叶两批。
  const batch=()=>({p:[],n:[],c:[],uv:[],flex:[],i:[]});
  let stems,leaves;
  function vert(b,p,n,c,u,v,wiggle){
    b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);b.c.push(c.r,c.g,c.b);
    b.uv.push(u,v);b.flex.push(Math.max(0,p.y-.45)*.011,wiggle);
  }
  function finish(b,material,label){
    const geom=new T.BufferGeometry();
    for(const [attr,source,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2],['flutter',b.flex,2]])
      geom.setAttribute(attr,new T.Float32BufferAttribute(source,size));
    geom.setIndex(b.i);geom.computeBoundingSphere();geom.boundingSphere.radius+=.45;
    const mesh=new T.Mesh(geom,material);mesh.name=label;mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh);
  }
  const up=V(0,1,0);
  function branch(points,radii,colors,sides){
    let axis=V(0,0,1),v=r();
    for(let j=0;j<points.length;j++){
      const p=points[j],dir=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(j-1,0)]).normalize();
      const ortho=V().crossVectors(dir,axis).normalize();axis.crossVectors(ortho,dir).normalize();
      if(j)v+=p.distanceTo(points[j-1])*.71;
      const start=stems.p.length/3;
      for(let k=0;k<=sides;k++){
        const a=tau*k/sides,n=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(ortho,Math.sin(a));
        const pt=p.clone().addScaledVector(n,radii[j]*(1+.064*Math.sin(3*a+v)));
        vert(stems,pt,n,colors[j],k/sides,v,0);
        if(j&&k){
          const b=start+k,q=b-sides-1;
          stems.i.push(q-1,q,b,q-1,b,b-1);
        }
      }
    }
  }
  function spray(p,dir,w,c,tile,angle,sway){
    const t=dir.clone().normalize();
    const width=V().crossVectors(t,Math.abs(t.y)>.96?V(1,0,0):up).normalize().applyAxisAngle(t,angle).multiplyScalar(w*.5);
    const j=leaves.p.length/3;
    for(const [a,b] of [[-1,0],[1,0],[1,1],[-1,1]]){
      const n=width.clone().normalize().multiplyScalar(a*.49).addScaledVector(t,.43);n.y+=.88;n.normalize();
      const at=p.clone().addScaledVector(width,a).addScaledVector(dir,b);
      const tint=c.clone().multiplyScalar(b?1.06:tile===2?.20:.65);
      vert(leaves,at,n,tint,(tile%2+(a>0?.995:.005))*.5,(tile<2?.5:0)+(b?.498:.002),b*sway);
    }
    leaves.i.push(j,j+1,j+2,j,j+2,j+3);
  }

  const shade=c=>color(c).multiplyScalar(r(.85,1.24));
  const palettes=[
    [0xd79b42,0xeebb53,0xf1c651,0xb48736,0xcf7732,0xa37c32],
    [0x8b923a,0x778039,0xaeaa50,0xd7bd54,0x697538,0xa59846],
    [0xb06030,0xcb7d3c,0xea9b4a,0xbd8c42,0xe1a448,0x9e642d]
  ];
  function birchTree(x,z,h,style,spread){
    const list=palettes[style],phase=r(0,tau),lean=r(-.053,.053);
    const trunk=[],radii=[],tones=[],width=h*r(.016,.022);
    const tier=[-.009,.021,.063,.15,.24,.33,.41,.48,.56,.64,.71,.78,.84,.89,.94,1];
    for(let i=0;i<tier.length;i++){
      const f=tier[i],dev=.006*Math.sqrt(Math.max(0,f));
      trunk.push(V(x+h*(lean*f+dev*(3*Math.sin(phase+7*f)+r(-1.4,1.4))),h*f,z+h*dev*(3*Math.sin(5*f)+r(-1.6,1.6))));
      radii.push(width*(i===0?1.54:i===1?1.18:1)*Math.pow(1.003-f,.80));
      tones.push(shade(i<2?0x766551:i<4?0xb7a794:f<.77?0xfcf7e9:0x948573));
    }
    branch(trunk,radii,tones,10);
    for(let j=0;j<6;j++){
      const a=tau*j/6+r(-.3,.3),base=trunk[0],root=V(x,.02,z);
      branch([trunk[2],root.clone().add(polar(a,width*1.17,.09)),base.clone().add(polar(a,width*r(2.1,4.5),.04))],
        [width*.46,width*.63,.022],[shade(0x8e826d),shade(0x594e40),shade(0x443d34)],5);
    }
    // 螺旋错开主枝。横向主枝先上扬，外侧的细梢向下垂。
    for(let i=0;i<23;i++){
      const k=3+Math.floor(i*.5),f=tier[k],a=phase+i*2.4+r(-.42,.42);
      const root=trunk[k].clone().lerp(trunk[k+1],i%2?r(.27,.78):r(.01,.25));
      const dead=(i<3||r()<.075);
      const reach=h*spread*r(.71,1.14)*Math.pow(Math.sin(Math.PI*Math.pow(f,1.29)),.58)*(dead?.43:1);
      const rise=h*Math.min(1.02-f,r(.09,.3))*(dead?.57:1);
      const limb=[root],drift=r(-.4,.4);
      for(let j=1;j<=4;j++){
        const t=j*.25;
        limb.push(root.clone().add(polar(a+t*drift+r(-.083,.083),reach*Math.pow(t,1.24),
          rise*(t+.25*Math.sin(t*Math.PI))+r(-.038,.038)*reach)));
      }
      const radius=Math.max(.018,radii[k]*r(.32,.58));
      branch(limb,[radius,radius*.72,radius*.49,radius*.31,.006],
        [shade(0xc7bda8),shade(0xada28b),shade(0x716353),shade(0x605440),shade(0x4e4437)],5);
      const theme=pick(list);
      for(let j=1;j<=6;j++){
        const idx=Math.floor(j*.5),origin=limb[idx].clone().lerp(limb[idx+1],j%2?.84:.31);
        const az=a+(j%2?1:-1)*r(.46,1.47);
        const radial=reach*r(.23,.59),dy=Math.min((1.05-f)*h*.39,h*r(.048,.12))*(dead?.31:1);
        const mid=origin.clone().add(polar(az,radial*.53,dy*.72));
        const tip=origin.clone().add(polar(az+r(-.35,.35),radial,dy*r(.28,1.25)));
        const bark=shade(0x524731);
        branch([origin,mid,tip],[radius*.33,.010,.002],[shade(0x74614c),bark,bark],3);
        if(dead||r()<.075)continue;
        for(let m=0;m<3;m++){
          const base=m===0?mid:m===1?tip:mid.clone().lerp(tip,.54);
          const len=r(.72,1.22)*Math.min(1.34,h*.108),theta=az+(m-1)*1.35+r(-.58,.58);
          const move=polar(theta,len*r(.38,.84),len*(m===0?r(.16,.79):m===1?r(-.77,-.16):r(-.22,.53)));
          spray(base,move,len*r(.75,1.33),shade(r()<.52?theme:pick(list)),+(r()<.40),r(-1.48,1.48),r(.063,.136));
        }
      }
    }
  }

  function shrub(x,z,h,style){
    const start=V(x,-.04,z);
    for(let i=0;i<16;i++){
      const a=i*2.4,q=r(.15,.79)*h;
      const mid=start.clone().add(polar(a,q*.38,r(.22,.45)*h));
      const end=start.clone().add(polar(a,q,h*r(.62,.98)-q*.27));
      const bark=shade(0x78614b);
      branch([start,mid,end],[.017*h,.010*h,.002],[bark,bark,bark],3);
      for(let m=0;m<3;m++){
        const diag=a+(m-1)*.99;
        spray(mid.clone().lerp(end,m*.37),polar(diag,r(.14,.43)*h,r(.06,.42)*h),
          h*r(.29,.62),shade(pick(palettes[style])),+(r()<.51),r(-1.38,1.38),.072*h);
      }
    }
  }
  function grass(x,z,h,n){
    for(let j=0;j<n;j++){
      const a=r(0,tau),d=Math.sqrt(r())*h*1.31;
      const ground=V(x,-.025,z).add(polar(a,d,0));
      const blade=h*r(.47,1.3)*(1-.31*d/h);
      const hue=shade(pick([0xd5bd78,0xb6a76b,0xa3a158,0xb8aa6a,0x888d55,0x7a803f]));
      for(let i=0;i<3;i++){
        const angle=a+i*2.09;
        spray(ground,polar(angle,blade*r(.12,.6),blade),blade*r(.89,1.36),hue,2,r(-.35,.35),blade*.148);
      }
    }
  }
  function litter(x,z,d){
    for(let i=0;i<5;i++){
      const a=r(0,tau),p=V(x,r(.005,.009),z).add(polar(a,d*r(.15,1),0));
      spray(p,polar(a,r(.45,.98),0),r(.45,.94),shade(pick(palettes[i%3])),3,0,0);
    }
  }
  function plot(label,trees,shrubs,weeds){
    stems=batch();leaves=batch();
    for(const [x,z,h,p,s] of trees){
      birchTree(x,z,h,p,s);grass(x,z,.73,12);litter(x,z,3.3);
    }
    for(const [x,z,h,p] of shrubs){
      shrub(x,z,h,p);grass(x,z,h*.42,9);litter(x,z,1.85);
    }
    for(const [x,z,h] of weeds){
      grass(x,z,h,8);litter(x,z,1.36);
    }
    const nextSeed=seed;
    for(const [x,z,h,p] of trees)for(let k=0;k<8;k++){
      const base=V(x+r(-2.6,1.4),h*r(.36,.83),z+r(-2.1,2.1));
      const j=leaves.p.length/3,tint=shade(pick(palettes[p])),phase=r(),speed=r(.083,.17);
      for(const [u,v] of [[.502,.386],[.614,.386],[.614,.498],[.502,.498]]){
        vert(leaves,base,up,tint,u,v,-speed);
        leaves.flex[leaves.flex.length-2]=phase;
      }
      leaves.i.push(j,j+1,j+2,j,j+2,j+3);
    }
    seed=nextSeed;
    finish(stems,wood,label+' • Bark'); finish(leaves,foliage,label+' • Autumn');
  }
  // 前院树根在边界或碎石堆的远端。近处低矮草簇沿混凝土底边分布。
  plot('Yard',[
    [-18.67,-5.3,12.7,1,.225],[-18.73,-7.45,8.3,0,.24],[-13.62,-15.93,10.85,0,.297],
    [-18.5,10.4,9.25,2,.29],[18.55,-3.8,11.4,0,.255],[18.78,-10.7,12.91,1,.25],
    [12.92,-14.73,10.72,0,.29],[18.65,13.4,9.75,1,.253],[-13.47,-1.39,8.97,2,.278]
  ],[
    [-10.8,5.8,1.54,1],[-11.34,-13.53,1.08,2],[-16.92,-7.32,1.3,0],[-9.9,-5.7,.92,1],
    [-16.6,9.22,1.44,2],[11.82,1.12,1.08,1],[14.35,-2.34,1.55,2],[13.3,-15.94,1.16,1],
    [16.51,8.45,1.18,1],[8.44,-13.34,.84,0],[-10.51,15,1.23,2]
  ],[
    [-3.31,9.39,.41],[-2.45,9.51,.235],[-4.49,9.88,.53],[-5.74,10.15,.36],[-7.6,10.46,.38],
    [3.39,6.15,.44],[4.14,6.17,.3],[5.14,7.05,.37],[6.74,6.84,.63],[8.5,6.34,.48],
    [4.55,11.3,.32],[5.29,11.51,.48],[3.94,10.93,.18],[-4.14,14.21,.35],[-6.7,-.37,.55],
    [-6.72,-4.41,.43],[-8.38,-.23,.64],[1.7,-6.88,.36],[4.77,-6.92,.44],[10.92,-8.5,.65],
    [-3.62,-11.42,.41],[-8.52,-12.2,.49],[5.78,-14.3,.48],[12.24,11.07,.38],[-13.13,2.56,.43],
    [-10.68,-1.16,.4],[-13.12,12.9,.44],[8.21,12.62,.43],[-3.61,-17.92,.47],[4.3,-19.65,.57]
  ]);

  plot('Foundry',[
    [-23.24,-35.6,13.15,0,.235],[23.61,-36.52,10.21,1,.29],[-23.42,-48.36,11.07,1,.286],
    [23.38,-55.26,12.27,2,.28],[-23.81,-65.4,9.8,2,.273],
    [-23.14,-77.4,13.5,0,.3],[23.17,-77.8,10.9,1,.31],[24.73,-73.3,12.17,0,.25],
    [24.42,-63.12,12.18,0,.32],[23.43,-66.97,8.13,1,.27]
  ],[
    [-6.21,-33.7,1.29,1],[6.82,-34.18,1.36,2],[-17.77,-40.34,1.08,0],
    [12.09,-44.64,1.16,1],[-18.46,-55.77,1.35,1],[16.37,-67.36,1.21,2],
    [-18.13,-73.17,1.23,1],[14.85,-78.89,1.11,2]
  ],[
    [-5.36,-33.45,.53],[5.87,-33.4,.5],[-3.84,-27.6,.44],[3.85,-27.7,.4],
    [-11.67,-38.43,.57],[11.81,-39.03,.4],[14.62,-42.28,.56],[-11.77,-47.1,.45],
    [9.55,-56.1,.51],[13.4,-63.1,.41],[-15.4,-68.67,.61],[-8.78,-75.8,.39],[12.96,-78.62,.57],
    [3.31,-38.89,.32],[-3.25,-39.97,.44],[4.09,-47.57,.31],[-4.61,-56.54,.35],
    [12.53,-52.63,.42],[11.87,-54.94,.51],[11.26,-43.59,.45],[-4.32,-68.21,.48]
  ]);
  return function update(t){clock.value=t};
};
