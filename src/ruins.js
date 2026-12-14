// 旧铸造区。所有坐标单位为米，局部正 Z 朝街道。
// 按材质合并静态几何。建筑外墙、门窗和断面使用真实开口，远景有独立的低模轮廓。
window.buildRuins=function buildRuins(scene,mat) {
  const T=THREE,PI=Math.PI,TAU=2*PI;
  const bounds=[];
  const blockMove=(x,z,w,d,h)=>bounds.push({x,z,w,d,h});
  let seed=203503;
  function random(min=0,max=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return min+(seed/4294967296)*(max-min)}
  const chance=p=>random()<p,pick=a=>a[Math.floor(random()*a.length)];
  const batches=new Map(), colors=new Map();
  function color(tone){
    if(!colors.has(tone))colors.set(tone,new T.Color(tone));
    return colors.get(tone)
  }
  function tint(c,f){return color(c).clone().multiplyScalar(f).getHex()}
  function batch(material,addShadow=true){
    material.side=T.DoubleSide;material.vertexColors=true;
    const b={material,addShadow,p:[],uv:[],col:[],idx:[]};batches.set(material,b);return b;
  }
  const brick=batch(mat.brick.clone()),stone=batch(mat.concrete.clone()),rust=batch(mat.rust.clone()),stucco=batch(mat.plaster.clone());
  const solid=batch(new T.MeshLambertMaterial()),dark=batch(new T.MeshBasicMaterial(),false);
  const glass=batch(new T.MeshStandardMaterial({roughness:.48,metalness:.06,envMapIntensity:.31}),false);
  const white=0xffffff,cement=0xc0bdb1,gray=0x868580,ash=0x5b5148,steel=0x44484a,iron=0x242625;
  let originX=0,originZ=0,C=1,S=0;
  const origin=(x=0,z=0,yaw=0)=>{originX=x;originZ=z;C=Math.cos(yaw);S=Math.sin(yaw)};
  function face(b,c,points,uv){
    const count=points.length,base=b.p.length/3,t=color(c);
    for(let i=0;i<count;i++){
      const p=points[i],u=uv[i];b.p.push(originX+C*p[0]+S*p[2],p[1],originZ-S*p[0]+C*p[2]);
      b.uv.push(u[0],u[1]);b.col.push(t.r,t.g,t.b)
    }
    for(let i=2;i<count;i++)b.idx.push(base,base+i-1,base+i)
  }
  const rectUV=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const unit=rectUV(0,0,1,1);
  function wall(b,c,x,y,z,w,h,map=false){
    const l=x-w/2,r=x+w/2,t=y+h;
    face(b,c,[[l,y,z],[r,y,z],[r,t,z],[l,t,z]],map?unit:rectUV(l/3,y/3,w/3,h/3))
  }
  function side(b,c,x,y,z,d,h){
    const l=z+d/2,r=z-d/2,t=y+h;
    face(b,c,[[x,y,l],[x,y,r],[x,t,r],[x,t,l]],rectUV(-l/3,y/3,d/3,h/3))
  }
  function top(b,c,x,y,z,w,d){
    const l=x-w/2,r=x+w/2,f=z+d/2,k=z-d/2;
    face(b,c,[[l,y,f],[r,y,f],[r,y,k],[l,y,k]],rectUV(l/3,-f/3,w/3,d/3))
  }
  function box(b,c,x,y,z,w,h,d,cap=true){
    wall(b,c,x,y,z+d/2,w,h);
    if(cap)wall(b,c,x,y,z-d/2,w,h);
    side(b,c,x-w/2,y,z,d,h);side(b,c,x+w/2,y,z,d,h);
    top(b,c,x,y+h,z,w,d);top(b,c,x,y,z,w,d)
  }
  const along=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  // 连杆、电缆和烟囱采用相同的沿轴截面。
  function rod(b,c,p,q,r,R=r,n=5,cap=false){
    const d=new T.Vector3().fromArray(q).sub(new T.Vector3().fromArray(p)),len=d.length();
    if(len<.0001)return;
    d.normalize();
    const u=new T.Vector3(Math.abs(d.y)>.86?1:0,Math.abs(d.y)>.86?0:1,0).cross(d).normalize();
    const v=d.clone().cross(u), ring=[];
    let A,B;
    for(let i=0;i<=n;i++){
      const a=TAU*i/n,dx=Math.cos(a),dy=Math.sin(a);
      const offset=[u.x*dx+v.x*dy,u.y*dx+v.y*dy,u.z*dx+v.z*dy];
      const P=offset.map((f,j)=>f*r+p[j]),Q=offset.map((f,j)=>f*R+q[j]);
      if(i)face(b,c,[A,P,Q,B],rectUV((i-1)*TAU*r/n/3,p[1]/3,TAU*r/n/3,len/3));
      if(cap&&i>0)ring.push(Q);
      A=P;B=Q
    }
    if(cap)face(b,c,ring,ring.map(([x,y,z])=>[x/3,z/3]))
  }
  const pole=(b,c,x,y,z,r,h,R=r,n=10,cap=false)=>rod(b,c,[x,y,z],[x,y+h,z],r,R,n,cap);
  function texture(w,h,paint){
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;paint(cv.getContext('2d'),w,h);
    const m=new T.CanvasTexture(cv);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m
  }
  function faded(c,w,h){
    const data=c.getImageData(0,0,w,h),p=data.data;
    for(let i=0;i<p.length;i+=4){
      const f=chance(.05)?.3:random(.64,1);
      p[i]*=f;p[i+1]*=f;p[i+2]*=f
    }
    c.putImageData(data,0,0);
    for(let i=0;i<650;i++){
      c.fillStyle=chance(.5)?'#262117aa':'#cdc19755';
      c.fillRect(random()*w,random()*h,random(1,4),random(1,9))
    }
  }
  const sign=batch(new T.MeshLambertMaterial({map:texture(1024,256,(c,w,h)=>{
    c.fillStyle='#283b39';c.fillRect(0,0,w,h);c.strokeStyle='#d9ccaa';c.lineWidth=7;c.strokeRect(15,15,w-30,h-30);
    c.fillStyle='#f4edd8';c.font='bold 111px Arial';c.textAlign='center';c.fillText('ЛИТЕЙНЫЙ ЦЕХ',511,170,931);faded(c,w,h)
  })}),false);
  const number=batch(new T.MeshLambertMaterial({map:texture(256,256,(c,w,h)=>{
    c.fillStyle='#943b22';c.fillRect(0,0,w,h);c.strokeStyle='#d6b884';c.lineWidth=5;c.strokeRect(9,9,w-18,h-18);
    c.fillStyle='#e5d5b0';c.font='bold 212px Arial';c.fillText('4',68,204);faded(c,w,h)
  })}),false);
  // 雨痕与烟熏痕按不同尺度叠加，带渐隐边沿。
  const grime=batch(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(256,512,(c,w,h)=>{
    for(let i=0;i<750;i++){
      const x=random(),f=Math.pow(Math.sin(x*PI),.6),y=random(-.45,.04);
      const l=random(.15,1.2)*f*h,X=x*w,Y=y*h,R=chance(.95)?random(.4,2):random(2,10);
      const g=c.createLinearGradient(X,Y,X,Y+l);g.addColorStop(0,'rgba(28,22,17,'+random(.06,.46)+')');g.addColorStop(1,'rgba(24,19,15,0)');
      c.fillStyle=g;c.fillRect(X,Y,R,l)
    }
  })}),false);
  function drips(x,y,z,w,h){wall(grime,white,x,y-h,z,w,h,true)}
  const soot=batch(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(256,256,(c,w,h)=>{
    for(let i=0;i<150;i++){
      const x=random(71,187),y=random(72,196),r=random(5,68);
      const grad=c.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'#18150f30');grad.addColorStop(1,'#16110900');
      c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r)
    }
  })}),false);
  function scar(x,y,z,w,h){wall(soot,white,x,y-h/2,z,w,h,true)}
  // 不规则剥落的墙皮及残留的砖层。
  function chip(x,y,z,w,h,material=brick){
    let k=13;const center=[x,y,z],corners=[];
    for(let i=0;i<k;i++){
      const f=random(.38,1),a=TAU*i/k;
      corners.push([x+Math.cos(a)*w*.5*f,y+Math.sin(a)*h*.5*f,z])
    }
    const tint=pick([0xb0a695,0xa89f93,0xd9cfc0]);
    for(let j=0;j<k;j++){
      const tri=[center,corners[j],corners[(j+1)%k]];
      face(material,tint,tri,tri.map(([x,y])=>[x/3,y/3]))
    }
  }

  function windowBay(x,y,w,h,factory,broken){
    const frame=factory?iron:pick([0x5b5347,0x6d6b5c,0x665949,0x504939]);
    const cols=factory?4:2,rows=factory?4:2;
    const at=i=>factory?h*i/rows:i===1?h*.705:h*i/2;
    const paneColor=pick([0x2f414b,0x5f6767,0x1d2c34,0x44413a,0x43545b,0x262322]);
    if(chance(.89))wall(dark,pick([0x0f1111,0x151515,0x1a1716,0x1e1c19]),x,y-.08,-.52,w+.24,h+.19);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const L=x-w*.5+i*w/cols,R=L+w/cols,B=y+at(j),H=at(j+1)-at(j),U=B+H;
      if(chance(broken?.08:factory?.45:.55)){
        wall(glass,tint(paneColor,random(.62,1.05)),(L+R)/2,B,-.167,R-L,H);
      }else if(chance(.6)){
        const z=-.17;
        const a=[L,U,z],b=[L+random(.27,.95)*(R-L),U,z],c=[L+random(.12,.65)*(R-L),U-random(.16,.5)*H,z],
          d=[L,U-random(.21,.91)*H,z];
        face(glass,tint(paneColor,.64),[a,b,c],unit);face(glass,tint(paneColor,.64),[a,c,d],unit)
      }
    }
    const post=factory?.042:.071;
    for(let i=0;i<=cols;i++){
      if(broken&&i>0&&i<cols&&chance(.52))continue;
      const end=x-w/2+i*w/cols;
      wall(solid,frame,end,y,-.124,post,h)
    }
    for(let i=0;i<=rows;i++){
      if(broken&&i>0&&i<rows&&chance(.55))continue;
      const B=y+at(i);
      wall(solid,frame,x,B-post/2,-.119,w,post)
    }
    if(broken){
      const a=x-.42*w,b=x+.39*w;
      rod(rust,gray,[a,y+h,-.12],[b,y+h*.32,.23],.045,.031,4);
      if(chance(.35))rod(solid,frame,[a,y,-.1],[x,y+h*.56,.36],.04,.044,4)
    }
    if(!factory&&chance(.13)){
      for(let j=0;j<2;j++){
        const y1=y+h*(.12+j*.37);
        rod(stone,0x816d56,[x-w*.56,y1,.08],[x+w*.55,y1+random(-.25,.24),.085],.114,.114,4)
      }
    }
    box(stone,cement,x,y-.102,.02,w+.264,.115,.31,false);
    if(chance(.7))drips(x,y-.065,.018,w+.67,random(.74,1.95));
    if(broken&&chance(.87))scar(x,y+h+.11,.02,w*2.1,random(1.3,3.35))
  }
  function balcony(x,y,w,ruined){
    const d=1.08;
    box(stone,gray,x,y-.17,d/2,w,.19,d);
    box(stone,0x504d45,x,y-.205,d-.055,w+.08,.066,.15,false);
    const N=Math.ceil(w/.23);
    for(let i=0;i<=N;i++){
      if(ruined&&i>N*.57)continue;
      const X=x-w/2+w*i/N;
      rod(solid,iron,[X,y,d-.09],[X,y+.93,d-.09+random(-.023,.023)],.018,.018,4);
    }
    for(let h of [.36,.94]){
      const left=[x-w/2,y+h,d-.09],right=[x+w/2,y+h,d-.09],mid=[x+.04*w,y+h,d-.09];
      rod(rust,gray,left,ruined?mid:right,.037,.037,4);
      if(ruined)rod(rust,gray,mid,[x+w*.43,y-.34,d+.5],.036,.033,4);
      rod(solid,steel,left,[left[0],left[1],0],.03,.03,4);
      if(!ruined)rod(solid,steel,right,[right[0],right[1],0],.03,.03,4)
    }
    scar(x,y-.2,.024,w*1.38,1.55)
  }
  function brokenTop(x,y,z,w,h,material,col){
    // 顶部把两层墙面分成随机宽度的纵向截面，露出楼板端面与钢筋。
    const num=11;let l=x-w/2,a=random(.1,.9)*h;
    for(let i=1;i<=num;i++){
      const r=l+w/num;
      const b=Math.max(.07,Math.min(h,a+random(-.29,.29)*h));
      const H=y+a,U=y+b;
      for(const [Z,M,T] of [[z,material,col],[z-.37,stone,gray]]){
        face(M,T,[[l,y,Z],[r,y,Z],[r,U,Z],[l,H,Z]],[[l/3,y/3],[r/3,y/3],[r/3,U/3],[l/3,H/3]]);
      }
      face(stone,gray,[[l,H,z],[r,U,z],[r,U,z-.37],[l,H,z-.37]],rectUV(l/3,z/3,(r-l)/3,.37/3));
      if(i===1)side(stone,gray,l,y,z-.185,.37,a);
      if(i===num)side(stone,gray,r,y,z-.185,.37,b);
      if(chance(.31))rod(solid,iron,[l,H-.07,z-.1],[l+random(-.26,.38),H+random(.14,.83),z+random(-.3,.25)],.014,.012,4);
      if(chance(.43))box(brick,0x9c8275,r-.1,U-.061,z-.07,.21,.14,.26);
      l=r;a=b
    }
    scar(x,y-.24,z+.023,w*1.5,1.25);
  }
  function aerial(x,y,z){
    const h=random(1.3,3.4);
    rod(solid,iron,[x,y,z],[x+.08,y+h,z],.032,.02,4);
    for(let i=0;i<5;i++){
      const width=.8-i*.09;
      const Y=y+h-i*.16;
      rod(solid,steel,[x-width,Y,z],[x+width,Y,z],.018,.018,4)
    }
  }
  // 每一跨的高度单独指定。缺失楼层留出破碎楼板和内墙截面。
  function block(X,Z,yaw,profile,style,width=3.25,story=3.4){
    origin(X,Z,yaw);
    const count=profile.length,span=count*width,max=Math.max(...profile),factory=style==='factory',
      m=factory||style==='brick'?brick:stucco,base=factory?0xdccbc0:style==='ochre'?0xf5d89f:style==='gray'?0xa3aaa7:0xdeddd2;
    const back=6.5;
    const isHero=style==='factory'&&Z<0&&Math.abs(yaw)<.4;
    for(let i=0;i<count;i++){
      const x=(i-(count-1)/2)*width,n=profile[i],height=n*story,
        L=x-width/2,R=x+width/2,c=tint(base,random(.91,1.04));
      const prev=profile[i-1]||0,next=profile[i+1]||0;
      const isBreach=n<max,trunc=isBreach||n>prev&&i!==0||n>next&&i!==count-1;
      const rear=Math.min(max,n+(trunc?random(-.3,.26):0))*story;
      wall(m,tint(c,.41),x,-.48,-back,width,rear+.48);
      for(let s of [-1,1]){
        let other=s<0?prev:next;
        const B=other?Math.min(n,other)*story:0;
        if(other&&other>=n)continue;
        const edge=s<0?L:R;
        const crown=trunc?Math.min(rear-.41,height-.9):height;
        side(m,tint(c,.78),edge,B,-back/2,back,crown-B);
        if(trunc){
          // 侧立面的破口有厚度，分断的砖皮跨过板端。
          let zz=0,yy=crown;
          for(let j=1;j<=17;j++){
            const z=-back*j/17,y=crown+(.42+.21*Math.sin(j*7.32+i*3)+.15*Math.sin(j*3.27+i*8));
            for(const px of [edge,edge-s*.26]){
              const pts=[[px,crown,zz],[px,crown,z],[px,y,z],[px,yy,zz]];
              face(m,tint(c,.79),pts,pts.map(([x,y,z])=>[-z/3,y/3]))
            }
            box(stone,ash,edge-s*.13,(yy+y)/2-.08,z,.32,.11,.35);
            zz=z;yy=y
          }
        }
        if(other&&n>other){
          for(let f=other;f<n;f++){
            box(stone,gray,edge,f*story,-3.3,.18,.22,6.5);
            for(let k=0;k<3;k++){
              const y=f*story+random(.4,2.7),a=[edge,y,random(-2,.04)];
              rod(rust,ash,a,[edge+s*random(.21,.93),y-random(.02,.4),a[2]+random(-.2,.25)],.02,.014,4)
            }
          }
        }else{
          for(let k=0;k<4;k++)side(stone,gray,edge+s*.012,.25,-k*1.66-.21,.104,height-.25);
          side(stone,cement,edge+s*.02,crown-.4,-3.2,6.39,.24)
        }
      }
      if(!n){brokenTop(x,0,0,width,1.53,m,c);continue}
      for(let f=0;f<n;f++){
        const y=f*story,torn=trunc&&f===n-1,damaged=torn||chance(.195);
        const low=f===0,door=low&&(factory?i===2||i===3:i===1||i===count-2);
        const balconyHere=!factory&&!low&&i%3===1&&f<n-1;
        const w=width*(door?.695:factory?.756:.481),bottom=door?.01:balconyHere?.14:factory?.75:low?1.05:.82,
          upper=story-(factory?.56:.62),winHeight=upper-bottom;
        const frame=(width-w)/2;
        const zF=-.40;
        if(low)box(stone,0x837b70,x,-.46,-.24,width,.67,.58,false);
        top(stone,gray,x,y-.03,-back/2,width,back);
        if(f+1<n)top(stone,0x69635d,x,y+story-.18,-back/2,width,back);
        if(torn&&chance(.72)){
          // 断角房间从街面能看见暗的隔间和倾斜横梁。
          brokenTop(x,y,0,width,story*.73,m,c);
          side(stucco,0x76726d,x+.85,y,-3,4,story*.74);
          wall(stone,ash,x,y,-4,width,story*.64);
          rod(stone,gray,[L,y+.04,.012],[R-.14,y+story*.71,-.68],.148,.154,4);
          for(let j=0;j<6;j++){
            const xx=random(L,R),yy=y+random(.15,.87);
            box(stone,pick([ash,gray,0x645b51]),xx,y,-random(.24,2),random(.17,.8),yy-y,random(.17,.72))
          }
          continue
        }
        for(const s of [-1,1]){
          const a=x+(width-frame)/2*s;
          wall(m,c,a,y,0,frame,story);
          side(m,tint(c,.64),x+s*w/2,y+bottom,zF/2,-zF,winHeight);
          if(low||chance(.38))chip(a,y+random(.64,story-.84),.013,frame*.95,random(.46,1.5),m===brick?stucco:brick)
        }
        wall(m,c,x,y,0,w,bottom);
        wall(m,c,x,y+upper,0,w,story-upper);
        top(m,gray,x,y+upper,-.192,w,.385);
        if(door){
          wall(dark,0x1a1816,x,y-.12,-.37,w+.04,upper+.25);
          if(chance(.8)){
            wall(rust,0x939592,x-w*.238,y,-.083,w*.48,upper);
            for(let k=0;k<4;k++)wall(solid,iron,x-w*.224,y+.32+k*.67,-.07,w*.44,.057)
          }
          box(stone,cement,x,y+upper+.11,.34,w+.41,.13,.73);
          for(const s of [-1,1])rod(solid,steel,[x+s*w*.4,y+upper+.6,0],[x+s*w*.4,y+upper+.24,.63],.04,.04,4)
        }else{
          windowBay(x,y+bottom,w,winHeight,factory,damaged);
          if(balconyHere)balcony(x,y+.1,width*.84,damaged)
        }
        if(!factory){
          box(stone,tint(c,.85),x,y+upper+.065,.032,w+.42,.13,.15,false);
          if(style!=='gray')for(const s of [-1,1])
            box(stone,tint(c,.74),x+(w+.13)*s/2,y+bottom,.01,.13,winHeight,.076,false)
        }
        if(i===0||factory||i===count-1){
          const cx=i===0?L+.16:R-.16;
          box(m,tint(c,.87),cx,y,.08,factory?.37:.23,story,.19,false);
          if(factory){
            box(stone,0xaa9a89,cx,y+story-.23,.105,.45,.18,.24,false);
            if(chance(.55))drips(cx,y+story-.22,.234,.4,1.33)
          }
        }
        if(!torn){
          if(f===0||style==='brick'||factory)box(stone,0xa7a195,x,y+story-.097,.048,width,.162,.17,false);
          else wall(stone,0x998d82,x,y+story-.085,.009,width,.085)
        }
      }
      if(!trunc){
        top(stone,gray,x,height,-back/2,width,back);
        box(stone,0xada69b,x,height-.14,.077,width,.3,.43,false);
        box(solid,steel,x,height+.12,.116,width,.065,.47,false);
        drips(x,height-.14,.024,width,random(.85,2.5));
        if(chance(.27))aerial(x,height,-1.85);
        if(chance(.36)){
          box(brick,0xa19282,x,height,-3,.72,1.27,.62);
          box(stone,0x716d66,x,height+1.2,-3,.84,.12,.76);
          pole(rust,gray,x,height+1.31,-3,.155,.37)
        }
        if(chance(.48)){
          rod(rust,gray,[L,height+.64,-.21],[R,height+.64,-.21],.024,.024,4);
          for(const q of [L,L+width*.5,R])pole(solid,steel,q,height,-.21,.024,.66,.024,4)
        }
      }else{
        const fall=prev<next?-1:1,A=x-fall*width/2,B=x+fall*width/2;
        // 错层板和坍塌的檩条，外露钢筋沿破口弯折。
        const high=height+.35,low=height-story*.46;
        for(let k=0;k<3;k++){
          const z=-k*.96-.29;
          rod(stone,gray,[A,high-.11,z],[B,low+k*.25,z-.35],.126,.12,4);
          for(let j=0;j<3;j++){
            const t=(j+.24)/3;
            const X=A+(B-A)*t,Y=high+(low+k*.25-high)*t;
            rod(rust,gray,[X,Y-.15,z],[X+fall*.42,Y+.24+.42*Math.sin(i+2*k+j),z+.56],.021,.019,4)
          }
        }
        brokenTop(x,height-.83,-2.93,width,1.42,m,tint(c,.8));
        for(let k=0;k<5;k++){
          const xx=A+fall*k*.22;
          box(stone,ash,xx,high-.28-k*.19,-.32,.24,.14,.32)
        }
        rod(rust,0x918b7d,[A,high-.66,-.18],[A+fall*.3,high+.86,-.39],.058,.036,4)
      }
      if(!(i%4)&&n>0){
        let end=chance(.37)?random(.45,2.14):.14;
        const a=L+.3;
        pole(rust,0x8e8376,a,end,.258,.075,height-end,.071,7);
        for(let f=1;f<n;f++)box(solid,steel,a,f*story,.222,.19,.057,.25,false);
        rod(rust,gray,[a,end+.02,.25],[a+.17,end-.12,.52],.076,.076,7)
      }
      if(style!=='factory'&&i===1){
        const Y=story+.4;
        box(rust,0x6f6253,x,Y,.17,1.51,.48,.104);
        wall(number,0xb9b7b1,x-.55,Y+.02,.232,.42,.44,true)
      }
    }
    if(isHero){
      const y=story-.48;
      box(rust,0x443d31,0,y,.305,7.33,1.32,.076);
      wall(sign,white,-.92,y+.03,.35,5.44,1.26,true);
      wall(number,white,2.73,y+.03,.354,1.51,1.26,true);
      for(let x of [-3.12,0,3.13])rod(solid,iron,[x,y+1.56,.01],[x,y+1.18,.40],.044,.044,4);
    }
    if(factory){
      const j=profile.indexOf(max),k=profile.lastIndexOf(max);
      const left=-span/2+j*width,right=-span/2+(k+1)*width,y=max*story+.15;
      if(right-left>width*1.1){
        const high=[(right+left)/2,y+1.55,-.11];
        rod(rust,0xa3a391,[left,y,-.11],high,.09,.09,4);
        rod(rust,0xa3a391,[right,y,-.11],high,.09,.09,4);
        rod(rust,gray,[left,y+.18,-.11],[right,y+.18,-.11],.065,.065,4);
        for(let l=1;l<12;l++){
          const frac=l/12;
          const xx=left+frac*(right-left);
          rod(rust,gray,[xx,y+.17,-.11],[xx,y+1.55*(1-2*Math.abs(.5-frac)),-.11],.047,.047,4)
        }
      }
    }
  }
  // 中轴透过厂门可看到后方车间和烟囱。两侧的退台给日光留出缺口。
  block(-14.88,-23.1,.112,[5,5,5,4,3,3],'ochre',3.28,3.51);
  block(15.62,-24.08,-.13,[2,3,3,3,3,2],'factory',3.31,4.18);
  block(-20.8,-11.1,PI/2,[3,4,4,3,3,2],'brick',3.08,3.45);
  block(-21.6,9.27,PI/2+.032,[2,3,3,3,4,4],'gray',3.36,3.5);
  block(20.65,-11.1,-PI/2,[2,2,2,3,3,3],'gray',3.32,3.48);
  block(22,9.68,-PI/2+.063,[3,3,2,2,2],'factory',3.88,4.32);
  block(-11.55,24.7,PI-.13,[2,2,3,3,3,2],'factory',3.39,4.03);
  block(12.8,22.66,PI+.05,[4,4,3,2,1,2],'brick',3.4,3.25);
  origin();
  // 铸造区远景、环梯烟囱、架空管廊与钢架水塔。
  function hoop(x,y,z,r,col,n=20){
    let prev=[x+r,y,z];
    for(let i=1;i<=n;i++){
      const a=i*TAU/n,next=[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
      rod(solid,col,prev,next,.043,.043,4);
      prev=next
    }
  }
  function stack(x,z,h,r){
    const width=y=>r*(1-.43*y/h);
    const feet=h*.59;
    pole(brick,0x968473,x,-.4,z,r,feet+.4,width(feet),22);
    for(let i=0;i<5;i++){
      const y=feet+(h-feet)*i/5,H=(h-feet)/5;
      pole(stucco,i%2?0xe1d9c9:0xb15c43,x,y,z,width(y),H,width(y+H),22)
    }
    for(let i=0;i<11;i++){
      const y=feet*(i+1)/11;
      pole(rust,0x8f867e,x,y,z,width(y)+.046,.094,width(y)+.046,20)
    }
    for(const y of [feet,h*.929]){
      const q=width(y)+.69;
      pole(rust,0x696262,x,y,z,q,.16,q,24);
      hoop(x,y+.88,z,q,steel);
      for(let k=0;k<12;k++){
        const a=k*PI/6,X=x+q*Math.sin(a),Z=z+q*Math.cos(a);
        pole(solid,steel,X,y,Z,.032,.89,.032,4);
        rod(solid,steel,[X,y,Z],[x+(q-.67)*Math.sin(a),y-.66,z+(q-.67)*Math.cos(a)],.052,.052,4)
      }
    }
    pole(rust,0x6a5546,x,h,z,width(h)+.19,.58,width(h)+.19,22);
    for(const s of [-1,1])rod(solid,steel,[x+s*.28,0,z+width(0)+.16],[x+s*.28,h,z+width(h)+.16],.044,.044,4);
    for(let y=1;y<h;y+=.48)rod(solid,steel,[x-.28,y,z+width(y)+.16],[x+.28,y,z+width(y)+.16],.024,.024,4)
  }
  // 新厂区后撤的烟囱仍然位于原来街道的消失点附近。
  stack(-10.1,-91,54,3.36);stack(-18.9,-94,41,3.42);
  stack(34,-51,37,2.85);stack(44,10,31,2.3);stack(-33,47,27,2.01);
  function water(x,z,h){
    const p=2.04;
    for(let s of [-1,1])for(let t of [-1,1]){
      box(rust,0x816c59,x+p*s,0,z+t*p,.29,h,.29);
      for(let i=0;i<4;i++){
        const y=h*i/4,H=h/4;
        rod(solid,steel,[x+s*p,y,z+t*p],[x+s*p,y+H,z-t*p],.074,.074,4);
        rod(solid,steel,[x+s*p,y,z+t*p],[x-s*p,y+H,z+t*p],.074,.074,4)
      }
    }
    pole(rust,0xad9d88,x,h-1,z,.71,1.8,3.01,18);
    pole(rust,0xa59e8f,x,h+.8,z,3.02,4.56,3.02,22);
    for(let i=0;i<4;i++)pole(solid,steel,x,h+.81+1.46*i,z,3.15,.112,3.15,22);
    pole(rust,0x997869,x,h+5.33,z,3.4,1.81,.24,20);
    pole(rust,0x958575,x,h+6.9,z,.18,.86,.19,6);
    pole(rust,gray,x,h+1.07,z,3.64,.141,3.64,24);
    hoop(x,h+2.15,z,3.6,steel);
    for(let i=0;i<18;i++)pole(solid,steel,x+3.6*Math.cos(i*TAU/18),h+1.1,z+3.6*Math.sin(i*TAU/18),.032,1.05,.032,4)
  }
  water(11.4,-87,21);water(-29,11,15);
  for(let side=0;side<4;side++){
    origin(0,0,side*PI/2);
    for(let i=0;i<8;i++){
      const x=(i-3.5)*13,z=random(-71,-57)-(side===0?48:0),h=random(10,22);
      box(stone,0x8a8781,x,-2,z,14,h+2,12);
      box(rust,0x70665b,x,h,z,14.6,.45,12.6);
      for(let j=0;j<5;j++)wall(solid,steel,x,h-1.94*j-1.33,z+6.02,12.3,1.08);
      for(let j=-3;j<=3;j++)wall(stone,gray,x+1.9*j,h-9.4,z+6.05,.31,9.4);
      if(i%3===1){
        box(rust,0x8b8177,x,h+.35,z,5,2.23,4);
        pole(rust,gray,x-1.4,h+2.5,z,.45,1.15);
        pole(rust,gray,x+.5,h+2.5,z,.45,1.15);
      }
      if(chance(.74))pole(stone,gray,x,h,z,random(.42,1.6),random(2,8))
    }
    for(let s of [-1,1]){
      const x=s*5.71;
      box(rust,0xa39283,x,0,-31,.35,7.1,.36);
      box(rust,0xa39283,x,0,-32.4,.35,7.1,.36);
      for(let i=0;i<4;i++){
        rod(rust,0x8f8b82,[x,i*1.7,-31],[x,(i+1)*1.7,-32.4],.068,.068,4);
        rod(rust,0x8f8b82,[x,(i+1)*1.7,-31],[x,i*1.7,-32.4],.068,.068,4)
      }
    }
    for(const H of [6.07,7.41,8.29])box(rust,0x88766b,0,H,-31.26,23,.11,.097);
    for(let j=-11;j<11;j++){
      rod(rust,0x8c8078,[j,6.11,-31.26],[j+1,7.46,-31.26],.061,.061,4);
      pole(rust,gray,j,7.46,-31.26,.029,.91,.029,4)
    }
    rod(rust,0x8d7e6b,[-11,6.58,-31.76],[11,6.58,-31.76],.37,.37,12);
    rod(stone,0x907e61,[-11,7.02,-31.76],[11,7.02,-31.76],.122,.122,8);
    if(side===0)continue;
    for(let s of [-1,1])box(brick,0x8b8278,s*8,-.5,-36,8,8,6);
    // 高架管道下方的卸货间。低矮雨棚和半开卷帘保留主轴的暗部。
    box(stone,0x77726a,0,-.2,-43,18,6.82,7);
    box(rust,0x897c69,0,6.61,-39.38,18.45,.28,1.76);
    box(rust,gray,0,4.36,-38.41,14,.186,2.9);
    for(let s of [-1,1]){
      const x=2.57*s;
      wall(dark,0x141614,x,0,-39.43,4.17,4.18);
      box(stone,0x8d8073,x+2.34*s,0,-39.34,.53,6.49,.51);
      rod(rust,gray,[x,5.5,-39.38],[x,4.5,-37.16],.058,.057,5);
      const base=s<0?.3:2.34;
      box(rust,0x7d756a,x,base,-39.31,4.12,4.18-base,.1);
      for(let y=base;y<4.18;y+=.23)wall(solid,iron,x,y,-39.24,4.12,.043);
      wall(glass,0x405057,x,5,-39.41,4.56,1.27);
      for(let i=-2;i<3;i++)wall(solid,iron,x+i*.83,5,-39.33,.092,1.27);
      wall(solid,iron,x,5.61,-39.33,4.61,.091);
      wall(dark,0xfcd38f,x,4,-39.19,.73,.085)
    }
    for(let j=-2;j<=2;j++){
      box(rust,0x8f7b56,j*2,0,-35,.161,1.21,.163);
      wall(stucco,0xccc580,j*2,.84,-34.91,.163,.21)
    }
  }
  origin();
  function cable(from,to,sag,thick=.026){
    let prev=from;
    const n=Math.max(8,Math.ceil(length(from,to)*.65));
    for(let j=1;j<=n;j++){
      const u=j/n,p=along(from,to,u);p[1]-=4*sag*u*(1-u);
      rod(solid,0x282927,prev,p,thick,thick,4);prev=p
    }
  }
  function support(x,z,h,tilt){
    const tip=[x+tilt,h,z];
    rod(stone,0x928f81,[x,-.43,z],tip,.165,.117,8);
    rod(stone,0x493e35,[x,0,z],[x+tilt*.28,h*.28,z],.204,.187,7);
    for(const y of [h-.28,h-1.01]){
      box(rust,0x877969,tip[0],y,z,2.13,.107,.13);
      for(const s of [-1,1]){
        const X=tip[0]+.84*s;
        pole(solid,iron,X,y,z,.034,.28,.034,5);
        for(let k=0;k<3;k++)pole(solid,0x436065,X,y+.14+k*.062,z,.084,.05,.084,6);
        rod(solid,steel,[tip[0],y-.43,z],[X,y,z],.043,.043,4)
      }
    }
    if(chance(.86)){
      const s=Math.sign(x);
      rod(solid,iron,[tip[0],h-2,z],[x-1.99*s,h-1.33,z+.31],.047,.047,5);
      box(rust,gray,x-2.11*s,h-1.49,z+.31,.65,.16,.31);
      wall(solid,0xd2b481,x-2.13*s,h-1.458,z+.473,.48,.071)
    }
    return tip
  }
  const poleLeft=support(-8.08,-20.1,9.12,.32),poleRight=support(8.46,-20.07,8.82,-.48);
  const l2=support(-19.81,3.56,9.48,-.2),r2=support(19.93,4.13,8.45,.36);
  const l3=support(-7,20.43,8.03,.38),r3=support(12,20.17,9.13,-.2);
  for(const [p,q] of [[poleLeft,poleRight],[l2,poleLeft],[r2,poleRight],[l2,l3],[r2,r3],[l3,r3]]){
    let sag=length(p,q)*random(.054,.085);
    for(let j=0;j<3;j++){
      const t=p=>[p[0]+(j%2?1:-1)*.84,p[1]-(j===2?.74:0),p[2]];
      cable(t(p),t(q),sag*(1+j*.096),j===0?.036:.028)
    }
  }
  for(const [x,z,h] of [[-20.58,-6.49,10.96],[20.44,-10.82,12.56],[-21.37,13.1,7.55],[21.51,7.6,7.75]]){
    pole(rust,0xa09b92,x,.03,z,.11,h+.22,.064,8,true);
    for(const y of [h,h-.4,h*.4])box(solid,steel,x+Math.sign(x)*.39,y-.061,z,.89,.10,.12);
    const y=h*.55;
    rod(solid,steel,[x,y,z],[x+Math.sign(x)*.64,y+.56,z],.06,.055,5)
  }
  cable([-20.58,10.56,-6.49],[20.44,12.16,-10.82],4.15,.034);
  cable([-20.58,10.96,-6.49],[20.44,12.56,-10.82],4.03,.03);
  cable([-21.37,7.55,13.1],[21.51,7.75,7.6],2.27);
  cable(poleRight,[7.8,7.65,-32.81],1.07);
  // 两区独立合批，背向货场时剔除车厢与整片站房。
  function bake(name){
    for(const b of batches.values()){
      if(!b.idx.length)continue;
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      g.setAttribute('uv1',g.attributes.uv);
      g.setAttribute('color',new T.Float32BufferAttribute(b.col,3));g.setIndex(b.idx);g.computeVertexNormals();
      const mesh=new T.Mesh(g,b.material);
      mesh.receiveShadow=b.addShadow;mesh.castShadow=b.addShadow;
      mesh.name=name;scene.add(mesh);b.p=[];b.uv=[];b.col=[];b.idx=[]
    }
  }
  bake('FoundryBlock');
  // 标牌、检修钢印、限界色带共享一张图集，所有图形均为本地绘制。
  const labels=[
    ['↑   ГРУЗОВОЙ ДВОР    02','#16474a','#ffe8b0'],
    ['↑   ЛИТЕЙНЫЙ ЦЕХ    04','#502a1c','#f3e7c7'],
    ['СТ. СЕВЕРНАЯ','#233e4b','#ffffe1'],
    ['ПУТЬ   03','#22292c','#efc15c'],
    ['ПУТЬ   04','#22292c','#efc15c'],
    ['524  38214','#32251e','#efd9bc'],
    ['763  41028','#372d26','#f5e0ba'],
    ['611  09634','#242722','#ebdcbb'],
    ['ТАРА  22,8 т    |    68 т','#282621','#eed9ac'],
    ['02','#a4411c','#fff2cc'],
    ['07','#213f43','#fff4d9'],
    ['','#292724','#f5b848'],
    ['','#a4361a','#e4dcbd']
  ];
  const atlas=batch(new T.MeshLambertMaterial({map:texture(1024,128*labels.length,(c,w,h)=>{
    labels.forEach(([txt,bg,fg],i)=>{
      c.save();c.translate(0,i*128);c.beginPath();c.rect(0,0,w,128);c.clip();
      c.fillStyle=bg;c.fillRect(0,0,w,128);c.fillStyle=fg;c.strokeStyle=fg;
      if(txt){
        c.lineWidth=5;c.strokeRect(12,8,w-24,112);
        c.textAlign='center';c.textBaseline='middle';
        c.font='900 102px Arial';c.scale(894/c.measureText(txt).width,1);
        c.fillText(txt,c.measureText(txt).width*.573,70);
      }else{
        for(let j=-1;j<10;j++){
          const x=j*169;c.beginPath();c.moveTo(x,0);c.lineTo(x+84,0);
          c.lineTo(x-5,128);c.lineTo(x-89,128);c.fill()
        }
      }
      c.restore()
    });
    faded(c,w,h);
    for(let i=0;i<960;i++){
      c.fillStyle=chance(.7)?'#2c130d42':'#ffe6c333';
      c.fillRect(random(0,w),random(0,h),random(.3,5),random(1,46))
    }
  })}),false);
  atlas.material.emissiveMap=atlas.material.map;
  atlas.material.emissive.set(0x737169);
  function label(index,x,y,z,w,h){
    const a=x-w/2,b=x+w/2;
    face(atlas,white,[[a,y,z],[b,y,z],[b,y+h,z],[a,y+h,z]],
      rectUV(.002,1-(index+.983)/labels.length,.996,.966/labels.length))
  }
  // 车底和窄缝里的间接阴影。柔边椭圆与方向光的硬阴影叠加。
  const contact=batch(new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.85,map:texture(128,128,(c)=>{
    const g=c.createRadialGradient(64,64,1,64,64,64);
    g.addColorStop(0,'#110f0df8');g.addColorStop(.47,'#110f0dc8');
    g.addColorStop(.84,'#130f0c3b');g.addColorStop(1,'#100e0a00');
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })}),false);
  function shade(x,z,w,d){
    const a=x-w/2,b=x+w/2,t=z-d/2,k=z+d/2;
    face(contact,white,[[a,.013,k],[b,.013,k],[b,.013,t],[a,.013,t]],unit)
  }
  // 铁道口：两侧旧厂房的钢板卷帘，限高门柱，簌落灰泥与铸铁给水管。
  const amber=0xe4a04b,tar=0x393835,bolt=0xabaa9d;
  for(const s of [-1,1]){
    blockMove(s*11.56,-26.07,14.92,13.96,7.7);
    origin(s*4.36,-26.1,-s*PI/2);
    box(brick,0xb99a88,0,-.23,-.87,13.24,7.78,1.74);
    box(stone,0x9d9586,0,-.16,-.07,13.24,.86,.43);
    box(stone,0xafa596,0,6.96,-.085,13.28,.35,.56);
    for(let i=-2;i<=2;i++){
      const x=i*3.22;
      box(stone,0xb8ab99,x,-.12,.061,.39,7.64,.33);
      if(i===2)break;
      const m=x+1.61;
      wall(rust,0x7b7468,m,.18,.03,2.68,3.19);
      for(let j=0;j<17;j++)wall(solid,tar,m,.24+.18*j,.046,2.67,.033);
      for(const dx of [-1.32,1.32])box(rust,0x7c776b,m+dx,.14,.081,.083,3.36,.12);
      box(stone,gray,m,3.38,.095,2.93,.21,.32);
      wall(dark,0x1b1e1c,m,4.12,.019,2.53,2.11);
      for(let j=0;j<4;j++)for(let row=0;row<3;row++){
        if(chance(.68))wall(glass,pick([0x293232,0x494945,0x4c5355]),m-1+.66*j,4.15+row*.692,.035,.615,.63)
      }
      drips(m,4.12,.064,2.7,2);
      if(i%2===0){scar(m,3.51,.061,3.2,1.6);label(11,m,1.43,.073,2.64,.29)}
    }
    for(let k=0;k<2;k++){
      const y=5.11+.48*k;
      rod(rust,0x988c75,[-6.58,y,.26],[6.58,y,.26],.135,.135,9,true);
      for(let j=-3;j<=3;j++)rod(solid,steel,[j*2,y,.26],[j*2+.07,y,.26],.169,.169,9)
    }
    // 临街正面收口与背面的货运月台墙。
    origin(s*6.65,-19.37,0);
    box(brick,0xab9081,0,-.15,-1.54,4.58,7.63,3.08);
    for(let y of [.33,3.68,7.18])box(stone,cement,0,y,.11,4.73,.21,.26);
    label(9,-1.14*s,1.28,.039,1.71,1.89);
    drips(-1.14*s,3.63,.065,1.71,2.48);
    box(stone,0xb2afa6,-2.24*s,-.12,.12,.55,7.75,.46);
    for(let i=0;i<6;i++)wall(solid,i%2?tar:amber,-2.24*s,.29+.24*i,.357,.55,.23);
    origin(s*12.04,-33.03,PI);
    box(brick,0x9d8576,0,-.27,-1.01,15.37,7.86,2.02);
    for(let j=-2;j<=2;j++){
      const x=j*3;
      box(stone,0x967e69,x-1.42,-.15,.074,.31,7.83,.21);
      wall(rust,0x797269,x,.15,.046,2.56,3.43);
      wall(glass,0x243233,x,4.31,.08,2.31,2.08);
      wall(solid,iron,x,5.3,.095,2.34,.073);
      for(let dx of [-.59,0,.59])wall(solid,iron,x+dx,4.31,.098,.065,2.08);
      drips(x,4.29,.12,2.7,2);
      if(j%2===0)label(12,x,1.51,.066,2.52,.28)
    }
    for(let y of [3.77,7.32])box(stone,gray,0,y,.11,15.47,.26,.37)
  }
  origin();
  box(stone,0x958c7f,0,5.73,-30.92,8.86,.38,3.87);
  for(let s of [-1,1]){
    const x=4.29*s;
    box(stone,cement,x,0,-29.19,.51,6.27,.53);
    for(let j=0;j<8;j++)wall(solid,j%2?tar:amber,x,.12+.23*j,-28.92,.51,.23);
    rod(rust,0xa5988e,[x,3.55,-29.29],[2.21*s,5.76,-29.29],.14,.13,4);
    pole(rust,0x7b6d61,x,4.2,-28.8,.11,.38,.11,7,true);
    pole(dark,0xffc754,x,4.56,-28.8,.099,.24,.1,8,true)
  }
  box(rust,0x7e7465,0,4.86,-29.07,7.92,1.44,.27);
  label(0,0,5.10,-28.918,7.71,1.12);label(11,0,4.89,-28.917,7.69,.168);
  for(let x of [-2.88,-.96,.96,2.88]){
    box(solid,tar,x,6.24,-28.80,.66,.15,.58);
    box(dark,0xffdd9b,x,6.23,-28.63,.56,.064,.31)
  }
  origin(0,-33.01,PI);
  box(rust,gray,0,5.07,0,7.74,1.27,.18);
  label(1,0,5.17,.096,7.52,1.09);
  origin();
  // 车厢蒙皮沿用锈钢的法线、环境遮蔽和粗糙度。底漆在锈坑处被腐蚀，
  // 第二重错位采样形成不等距的雨痕，避免整节车的污渍等距重复。
  const coating=mat.rust.clone();
  coating.envMapIntensity=.48;coating.metalness=.42;coating.roughness=.81;
  coating.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','')
      .replace('#include <color_fragment>',`
      #include <color_fragment>
      #ifdef USE_MAP
        vec3 pitted=texture2D(map,vMapUv).rgb;
        float film=texture2D(map,vMapUv*vec2(2.91,.36)+.37).g;
        float bare=1.-smoothstep(.072,.21,pitted.g*.85+film*.36);
        vec3 paint=diffuseColor.rgb*(.41+1.54*pitted.g+.62*film);
        vec3 oxide=pitted*vec3(1.17,.54,.28);
        diffuseColor.rgb=mix(paint,oxide,bare);
      #endif
      `)
  };
  const enamel=batch(coating);
  const wheelSteel=batch(new T.MeshStandardMaterial({roughness:.48,metalness:.68,envMapIntensity:.58}));
  // 双线轨道：工字钢、表面磨亮的轨头、枕木、压板和防溜车端挡。
  function rail(x){
    origin(x,0);
    const middle=-65.6,span=58;
    for(const s of [-1,1]){
      const u=.76*s;
      box(rust,0x7d6e5d,u,.059,middle,.168,.031,span);
      box(rust,0xb09476,u,.089,middle,.058,.089,span);
      box(wheelSteel,0x989388,u,.173,middle,.081,.043,span);
      top(wheelSteel,0xb2aaa2,u,.2165,middle,.065,span);
      rod(rust,0x987155,[u,.15,-36.69],[u,1.15,-36.85],.089,.079,4);
      rod(rust,0x836b59,[u,.15,-37.94],[u,1.12,-36.81],.093,.092,4);
    }
    box(stone,0x867766,0,.88,-36.84,2.23,.34,.22);
    label(12,0,.91,-36.724,2.12,.27);
    for(let i=0;i<82;i++){
      const z=-36.92-i*.69+random(-.028,.028);
      const x=random(-.08,.08),w=random(2.53,2.76);
      // 略低于轨道的木枕，两侧露出轨座与缝隙。
      box(stone,pick([0x574839,0x64594d,0x5f4d3e,0x786550]),x,-.017,z,w,.087,.23);
      for(const s of [-1,1]){
        const X=.76*s;
        top(rust,0x8c7661,X,.076,z,.31,.184);
        for(const dx of [-.117,.117]){
          top(solid,steel,X+dx,.096,z,.061,.085);
          wall(solid,tar,X+dx,.071,z+.042,.061,.025)
        }
      }
    }
    for(let j=0;j<89;j++){
      const z=random(-82,-37),x=random(-1.49,1.49),a=random(.052,.146);
      if(Math.abs(Math.abs(x)-.76)<.11)continue;
      const q=[x,.036+a*.53,z],l=[x-a,.013,z-a],r=[x+a,.013,z-.76*a],b=[x+a*.26,.02,z+a];
      const c=pick([0x695f53,0x777168,0x7a7771,0x575046]);
      for(let tri of [[q,r,l],[q,l,b],[q,b,r]])face(stone,c,tri,tri.map(([x,y,z])=>[x/3,z/3]))
    }
    blockMove(x,-37.23,2.15,1.38,1.22)
  }
  rail(-7);rail(7);
  const oxide=0x884233,teal=0x3e665f,creme=0xccbd97;
  // 每一节车分开构造底盘、双轴转向架、轮缘、制动轮、缓冲器和车钩。
  // 原点设在车厢中心，纵向沿世界 Z。侧面细节用局部 XY 坐标绘制。
  function wagonFrame(X,Z,tone,height){
    origin(X,Z);blockMove(X,Z,3.39,13.88,height);
    for(let t of [-1,0,1])shade(0,t*4.41,5.24,8.41);
    box(rust,0x555047,0,1.08,0,2.94,.32,12.82);
    box(solid,iron,0,1.038,0,1.8,.23,12.64);
    for(let j=-5;j<=5;j++)box(rust,0x8f8474,0,.979,j*1.1,2.89,.146,.104);
    for(let s of [-1,1]){
      box(enamel,tint(tone,.63),1.449*s,1.091,0,.128,.287,12.81);
      box(solid,tar,1.461*s,1.071,0,.139,.04,12.89);
      box(enamel,tint(tone,.86),1.459*s,1.333,0,.151,.057,12.84);
      const bogie=s*4.34;
      shade(0,bogie,4.61,5.11);
      for(let a of [-1,1]){
        const z=bogie+.862*a,y=.652;
        rod(solid,iron,[-1.28,y,z],[1.28,y,z],.097,.097,7);
        for(let side of [-1,1]){
          const at=d=>[side*d,y,z];
          rod(wheelSteel,0x494743,at(.654),at(.71),.487,.478,16);
          rod(wheelSteel,0x6f7065,at(.706),at(.835),.433,.433,20,true);
          rod(solid,iron,at(.872),at(.649),.379,.379,16,true);
          rod(rust,0x807263,at(.77),at(.893),.326,.286,14,true);
          rod(wheelSteel,0x5f5953,at(.87),at(1.21),.189,.142,10,true);
          rod(rust,0xbd9e79,at(1.25),at(1.34),.117,.117,8,true);
          box(rust,0x6b6458,side*1.09,.549,z,.24,.277,.33);
          box(solid,steel,side*1.09,.795,z,.223,.045,.433)
        }
      }
      for(let side of [-1,1]){
        const x=1.108*side;
        box(rust,0x5d5c53,x,.425,bogie,.19,.105,.938);
        box(rust,0x746758,x,.829,bogie,.162,.159,2.24);
        for(let m of [-1,1])rod(rust,0x766557,[x,.466,bogie+m*.41],[x,.76,bogie+m*.84],.089,.082,4);
        for(let j=-1;j<=1;j++){
          const z=bogie+j*.233;
          pole(solid,iron,x,.515,z,.087,.341,.087,7);
          for(let k=0;k<4;k++)pole(wheelSteel,0x686863,x,.525+.08*k,z,.115,.039,.115,7)
        }
      }
      box(enamel,tint(tone,.6),0,.982,s*6.446,2.89,.423,.172);
      box(solid,tar,0,.817,s*6.773,.30,.209,.67);
      box(rust,0x725748,.051,.777,s*7.064,.45,.235,.27);
      for(const side of [-1,1]){
        const x=side*.94;
        rod(rust,0x9c8569,[x,1.07,s*6.51],[x,1.07,s*6.89],.104,.124,9);
        rod(wheelSteel,0x5c5752,[x,1.07,s*6.89],[x,1.07,s*6.96],.213,.211,12,true);
        cable([.56*side,1.14,6.54*s],[.24*side,.92,6.86*s],.54,.036)
      }
    }
    rod(rust,0x887367,[-1.06,.8,-1],[1.04,.8,-1],.239,.239,10,true);
    rod(rust,0x8e8071,[1.03,.81,-.985],[-1.1,.81,-.985],.247,.247,10,true)
  }
  function ladder(x,y,z,h){
    for(const k of [-1,1]){
      const a=x+k*.245;
      pole(solid,steel,a,y,z,.027,h,.027,6);
      for(const t of [y+.29,y+h-.13])rod(solid,steel,[a,t,z],[a,t,z-.31],.029,.029,5)
    }
    for(let t=y+.074;t<y+h-.1;t+=.29)rod(wheelSteel,0x8c8470,[x-.245,t,z],[x+.245,t,z],.024,.024,5)
  }
  function serviceMarks(id,x,y,z){
    label(id,x,y,z,1.32,.314);label(8,x,y-.211,z,.97,.174);
    for(let i=0;i<5;i++)wall(solid,0xb1a183,x-.29,y-.347-.052*i,z,.15+.21*(1-i/6),.021)
  }
  function boxcar(X,Z){
    wagonFrame(X,Z,oxide,4.54);
    // 拱顶的折弯卷板，每道接缝从车身一侧贯穿至另一侧。
    origin(X,Z);
    const roof=u=>4.169+.397*(1-u*u);
    for(let i=-5;i<5;i++){
      const x=i*.31,u=(i+1)*.31,h=roof(i/5),k=roof((i+1)/5);
      const p=[[x,h,-6.48],[x,h,6.48],[u,k,6.48],[u,k,-6.48]];
      face(enamel,0x63554b,p,p.map(([x,y,z])=>[x/3,z/3]));
      for(let z=-6.44;z<6.47;z+=1.169)
        rod(enamel,0x77685b,[x,h+.006,z],[u,k+.006,z],.026,.026,4);
      for(const s of [-1,1]){
        const pts=[[x,4.13,6.377*s],[u,4.13,6.377*s],[u,k,6.377*s],[x,h,6.377*s]];
        face(enamel,oxide,pts,pts.map(([x,y])=>[x/3,y/3]))
      }
    }
    box(rust,0x292625,0,1.39,0,2.71,2.75,12.22);
    for(const s of [-1,1]){
      origin(X,Z,s*PI/2);
      wall(enamel,oxide,0,1.393,1.428,12.73,2.81);
      for(let i=0;i<13;i++){
        const y=1.433+.21*i;
        wall(solid,0x43261d,0,y,1.439,12.74,.012);
        wall(enamel,0x965338,0,y+.016,1.437,12.74,.024)
      }
      for(let side of [-1,1]){
        const edge=side*6.22;
        for(let k=0;k<5;k++){
          const x=side*(1.565+k*1.162);
          box(enamel,0x773628,x,1.392,1.49,.128,2.786,.142);
          box(enamel,0x984937,x,1.414,1.559,.169,2.75,.041);
          drips(x+.134,4.08,1.469,.76,random(.87,2.63));
          for(let j=0;j<3;j++)wall(solid,0xa66f56,x,1.57+j*1.16,1.582,.047,.047)
        }
        for(let x of [3.9,6.18]){
          const p=[x*side,1.46,1.503],q=[(x-2.3)*side,4.087,1.503];
          rod(enamel,0x984633,p,q,.089,.081,4)
        }
        for(let i=0;i<2;i++)wall(enamel,creme,edge-side*(.16+i*.23),1.5,1.498,.112,.437);
        for(let y of [.64,.89])box(wheelSteel,0x6b5e4e,edge,y,1.501,.519,.04,.156);
        for(let dx of [-.243,.243])pole(solid,steel,edge+dx,.65,1.476,.019,.47,.019,4)
      }
      box(enamel,0x763e2d,0,4.076,1.487,12.83,.126,.167);
      box(enamel,0x713327,0,1.401,1.502,12.82,.089,.151);
      // 滑门、上轨、拉手和锁扣。
      for(let y of [1.512,3.914])box(rust,0x774629,1.29,y,1.601,5.96,.094,.085);
      box(enamel,0x9a4832,-.16,1.455,1.488,2.763,2.54,.103);
      for(let j=0;j<8;j++)box(enamel,0x9c5238,-.16,1.59+.299*j,1.554,2.57,.125,.035,false);
      for(let x of [-1.47,1.149])box(enamel,0x6f3228,x,1.46,1.56,.127,2.52,.17);
      wall(dark,0x1b1917,1.353,1.48,1.475,.283,2.47);
      rod(rust,0xb08969,[-1.345,1.86,1.624],[-1.345,2.49,1.624],.027,.027,6);
      for(let y of [1.86,2.46])box(solid,steel,-1.35,y,1.583,.097,.049,.15);
      box(rust,0xba9674,-1.48,2.215,1.672,.462,.087,.054);
      drips(0,3.86,1.586,2.36,1.91);
      serviceMarks(5,-4.21,2.647,1.598);
      label(9,5.62,2.57,1.609,.61,.64);
      scar(-2.917,1.726,1.508,2.33,1.21);
      origin(X,Z,s>0?0:PI);
      wall(enamel,oxide,0,1.392,6.377,2.911,2.79);
      for(let j=0;j<7;j++)box(enamel,0x86442d,0,1.55+j*.385,6.385,2.64,.19,.086,false);
      for(let x of [-1.389,1.389])box(enamel,0x803421,x,1.41,6.383,.15,2.716,.118);
      ladder(-.92,.81,6.606,3.48);
      serviceMarks(5,.407,2.819,6.459);drips(.467,4.02,6.449,1.71,1.97);
      for(const k of [-1,1])label(11,k*.935,1.221,6.537,.911,.115)
    }
  }
  boxcar(-7,-49);
  function tanker(X,Z){
    const olive=0x7f8667,band=0x6b4432;
    wagonFrame(X,Z,olive,4.42);
    origin(X,Z);
    // 槽罐截面用椭圆封头，每一段都有独立的弧长 UV。
    const profile=[[-6.22,.04],[-6.18,.46],[-6.07,.85],[-5.91,1.16],[-5.67,1.344],[-5.44,1.414],[5.44,1.414],[5.67,1.344],[5.91,1.16],[6.07,.85],[6.18,.46],[6.22,.04]];
    const y=2.89;
    function shell(z,r,z2,r2,tone,material){
      for(let j=0;j<28;j++){
        const pt=(t,Z,R)=>[Math.cos(t*TAU/28)*R,y+Math.sin(t*TAU/28)*R,Z];
        const p=[pt(j,z,r),pt(j+1,z,r),pt(j+1,z2,r2),pt(j,z2,r2)];
        const shade= Math.sin((j+.5)*TAU/28);
        const c=shade<-.25?tint(tone,.43):shade<0?tint(tone,.69):tone;
        face(material,c,p,rectUV(j*.109,z/3,.109,Math.hypot(z-z2,r-r2)/3))
      }
    }
    for(let i=1;i<profile.length;i++)shell(...profile[i-1],...profile[i],olive,enamel);
    for(const z of [-5.38,-4.2,-2.66,-1.85,1.85,2.66,4.2,5.38]){
      const strap=Math.abs(z)===4.2||Math.abs(z)===1.85;
      const w=strap?.132:.04;
      shell(z-w*.5,1.432,z+w*.5,1.432,strap?band:0x716c52,enamel);
      if(strap){
        for(let k of [-1,1]){
          rod(rust,0x766b53,[k*1.32,1.46,z],[k*1.274,2.252,z],.079,.064,4);
          box(rust,0x8c8068,k*.8,1.39,z,.91,.42,.17)
        }
      }
    }
    for(const s of [-1,1]){
      const z=5.05*s;
      shell(z-.17,1.423,z+.17,1.423,0xdfae4f,enamel)
    }
    pole(enamel,0x59614f,0,4.104,0,.548,.695,.548,16,true);
    pole(rust,0xc1967b,0,4.77,0,.63,.098,.63,16,true);
    box(enamel,0x695744,0,4.254,0,1.91,.093,2.47);
    for(const s of [-1,1]){
      box(wheelSteel,steel,s*.912,4.302,0,.049,.068,2.47);
      for(const z of [-1.178,1.178]){
        pole(enamel,band,.897*s,4.302,z,.031,.956,.031,5);
        for(let h of [4.83,5.221])rod(enamel,band,[.9*s,h,z],[0,h,z],.032,.032,5)
      }
      origin(X,Z,s*PI/2);
      for(let side of [-1,1]){
        for(let y of [4.83,5.221])rod(enamel,band,[side*.89,y,.9],[side*1.183,y,.9],.032,.032,5);
        pole(solid,steel,.89*side,4.35,.91,.028,.89,.028,6)
      }
      box(enamel,0x302f29,3.38,2.088,1.422,1.42,1.04,.064);
      serviceMarks(6,3.38,2.751,1.46);
      label(10,-3.42,2.462,1.454,.718,.776);
      ladder(0,1.241,1.529,2.71);
      for(let k of [-1,1]){
        rod(rust,0xab906d,[k*.244,3.92,1.526],[k*.244,4.48,.883],.032,.032,6);
        rod(rust,0xb08651,[k*.244,4.48,.883],[k*.244,5.06,.883],.032,.032,6)
      }
      for(let j=-2;j<=2;j++)drips(j*2.08,3.594,1.419,1.94,1.59)
    }
  }
  tanker(-7,-64);
  function gondola(X,Z){
    wagonFrame(X,Z,teal,4.95);
    // 敞车与成束的大口径铸管。端口留出管壁厚度，夹木交叉压住上层。
    origin(X,Z);
    for(let row=0;row<3;row++)for(let k=0;k<3-row;k++){
      const u=(k-(2-row)/2)*.862,y=2.98+row*.748,z=random(-.39,.43);
      rod(rust,0xa89381,[u,y,-5.91+z],[u,y,5.91+z],.427,.427,14);
      rod(solid,iron,[u,y,5.89+z],[u,y,-5.89+z],.371,.371,14);
      for(const s of [-1,1]){
        const q=s*5.91+z;
        rod(solid,0x191b18,[u,y,q-s*1.14],[u,y,q-s*1.09],.38,.38,14,true);
        rod(enamel,0x8a7664,[u,y,q-.01*s],[u,y,q+.015*s],.443,.443,14);
        const ring=(j,r)=>[u+Math.cos(j*TAU/14)*r,y+Math.sin(j*TAU/14)*r,q+.02*s];
        for(let j=0;j<14;j++)face(solid,0x837064,[ring(j,.438),ring(j+1,.438),ring(j+1,.37),ring(j,.37)],unit)
      }
    }
    for(const z of [-3.89,.22,3.81]){
      box(stone,0x856747,0,2.381,z,2.79,.171,.203);
      for(let s of [-1,1]){
        rod(rust,0x88705e,[s*1.43,2.82,z],[s*.43,4.831,z],.043,.043,4);
        rod(rust,0x846b55,[s*.43,4.831,z],[0,4.941,z],.043,.043,4)
      }
    }
    for(const s of [-1,1]){
      origin(X,Z,s*PI/2);
      box(enamel,teal,0,1.398,1.408,12.67,1.838,.118);
      for(let i=0;i<4;i++){
        const y=1.67+.38*i;
        box(enamel,tint(teal,.84),0,y,1.487,12.63,.166,.093,false);
        wall(solid,0x2b3631,0,y-.036,1.473,12.63,.039)
      }
      for(let j=-5;j<=5;j++){
        const x=j*1.238;
        box(enamel,0x3c524c,x,1.42,1.53,.165,1.855,.165);
        box(enamel,0x45605d,x,1.43,1.625,.224,1.838,.048);
        drips(x+.11,3.14,1.556,1.26,random(.98,2));
        for(const v of [1.57,2.98])wall(solid,0x897967,x,v,1.651,.058,.059)
      }
      box(enamel,0x34463f,0,3.188,1.488,12.76,.145,.251);
      serviceMarks(7,-3.13,2.41,1.561);
      label(10,3.033,2.04,1.561,.653,.688);
      origin(X,Z,s>0?0:PI);
      box(enamel,teal,0,1.392,6.314,2.967,1.85,.124);
      for(let j=0;j<4;j++)box(enamel,0x42554b,0,1.57+j*.422,6.402,2.76,.215,.087,false);
      for(let x of [-1.42,1.42,0])box(enamel,0x314237,x,1.421,6.419,.137,1.93,.189);
      box(enamel,0x34463f,0,3.16,6.346,2.995,.167,.239);
      ladder(-.879,.833,6.68,2.42);serviceMarks(7,.706,2.591,6.481);
      for(const k of [-1,1])label(12,k*.926,1.221,6.537,.908,.113)
    }
  }
  gondola(7,-68);
  origin();
  function station(){
    const X=16.56,Z=-49.04;
    blockMove(X,Z,7.26,12.42,8.84);
    origin(X,Z);shade(0,0,13.1,20.74);
    box(stone,0x93897c,0,-.25,0,7.26,.62,12.42);
    box(stone,0x756553,0,.37,0,6.94,.69,12.01);
    box(brick,0xc2ac91,0,1.06,0,6.89,3.116,11.98);
    box(stone,0xb2a795,0,4.073,0,7.42,.262,12.59);
    box(stucco,0xe2c68b,0,4.33,0,7.31,1.355,12.48);
    box(stone,0xd0bba4,0,5.617,0,7.52,.164,12.73);
    box(stone,0x4f473f,0,5.69,0,7.05,.372,12.16);
    box(stone,0x928d7f,0,7.488,0,7.43,.471,12.49);
    box(enamel,0x526660,0,7.93,0,8.55,.204,13.61);
    box(rust,0x736358,0,8.103,0,8.31,.126,13.48);
    box(stone,0x92897c,1.69,8.21,1.69,1.98,.66,3.93);
    for(let z of [.43,1.88,3.12]){
      pole(rust,0xa38a72,1.74,8.87,z,.375,.73,.38,10);
      pole(rust,0x898177,1.74,9.51,z,.476,.163,.48,10,true)
    }
    box(brick,0xb09981,1.82,8.14,-4.39,.95,2.72,.76);
    box(stone,gray,1.82,10.84,-4.39,1.12,.131,.891);
    // 屋顶无线电桁架与横担。
    for(let s of [-1,1]){
      const p=[-1.61+s*.54,8.22,1.97];
      rod(solid,steel,p,[-1.61,15.36,1.97],.059,.026,5);
      rod(solid,tar,[s*2.91,8.14,3.93],[-1.61,12.78,1.97],.018,.016,4)
    }
    for(let j=0;j<11;j++){
      const u=(1-j/11)*.517,t=8.31+.633*j;
      rod(solid,steel,[-1.61-u,t,1.97],[-1.61+u,t+.6,1.97],.034,.027,4);
      rod(solid,steel,[-1.61+u,t,1.97],[-1.61-u,t+.6,1.97],.027,.028,4)
    }
    pole(solid,iron,-1.61,12.66,1.97,.034,4.16,.024,5);
    for(let j=0;j<3;j++)rod(solid,tar,[-2.71,14.15+j*.46,1.978],[-.52,14.15+j*.46,1.978],.028,.026,5);
    pole(dark,0xe84421,-1.61,16.71,1.97,.087,.19,.087,7,true);
    // 调度室玻璃绕四面连续排列，下方留出刷漆腰线和面向股道的站名。
    for(let direction=0;direction<4;direction++){
      origin(X,Z,direction*PI/2);
      const long=direction%2===1,front=direction===3;
      const span=long?12.49:7.31,d=long?3.657:6.248,n=long?13:8;
      const xstep=span/n;
      for(let i=0;i<n;i++){
        const x=-span/2+(i+.5)*xstep,w=xstep-.057;
        if(chance(.8)){
          wall(glass,pick([0x354b4b,0x476163,0x434f4e,0x3a4742,0x373632]),x,5.76,d-.084,w,1.793);
          wall(solid,steel,x,7.127,d-.068,w,.052)
        }else{
          wall(glass,0x394c4f,x,7.06,d-.072,w,.43);
          const pts=[[x-w*.5,7.06,d-.072],[x+w*.11,7.06,d-.072],[x-w*.5,6.29,d-.072]];
          face(glass,0x32403e,pts,unit);
          if(chance(.65))rod(solid,tar,[x-w*.336,5.77,d-.16],[x+w*.41,7.53,d-.011],.051,.043,4)
        }
        box(enamel,0x52615b,x-w*.5,5.739,d-.086,.068,1.969,.149);
        if(i%3===0)drips(x,5.57,d+.034,2.51,1.203)
      }
      for(let y of [5.777,7.39])box(enamel,0x314640,0,y,d-.03,span,.11,.142);
      const width=long?11.97:6.867,div=long?5:3;
      const plane=long?3.45:5.996;
      for(let i=0;i<div;i++){
        const x=width*((i+.5)/div-.5),w=width/div;
        const entry=(front&&i===3)||(direction===0&&i===1);
        box(brick,0x987f6d,x-.47*w,.96,plane+.051,.182,3.13,.153);
        if(entry){
          box(enamel,0x2e4843,x,.386,plane+.033,1.68,2.86,.136);
          wall(solid,tar,x,.407,plane+.108,.04,2.81);
          for(let side of [-1,1]){
            wall(glass,0x213333,x+side*.41,1.971,plane+.116,.645,.989);
            box(solid,0x878277,x+side*.109,1.27,plane+.172,.061,.292,.054)
          }
          box(stone,gray,x,3.31,plane+.328,2.16,.164,1.182);
          for(let s of [-1,1])rod(rust,gray,[x+s*.832,3.43,plane+.88],[x+s*.832,4.05,plane+.05],.03,.031,5);
          label(10,x-.421,1.352,plane+.11,.34,.438)
        }else{
          const w=1.436;
          wall(dark,0x191a1a,x,1.468,plane+.017,w,1.944);
          for(let j=0;j<3;j++)for(let k=0;k<3;k++){
            if(chance(.68))wall(glass,pick([0x253437,0x344344,0x454643]),x+(j-1)*.456,1.51+.632*k,plane+.03,.416,.583)
          }
          for(let j=-1;j<=1;j++)wall(solid,0x282928,x+.37*j,1.481,plane+.064,.029,1.914);
          box(stone,cement,x,1.352,plane+.112,w+.29,.145,.33);
          box(stone,cement,x,3.42,plane+.045,w+.25,.212,.16);
          drips(x,1.363,plane+.046,w+.42,.711);
          if(chance(.19))rod(stone,0x6c6250,[x-.919,2.142,plane+.092],[x+.844,2.65,plane+.103],.11,.139,4)
        }
      }
      if(front||direction===0){
        box(enamel,0x334746,0,4.493,d+.058,long?7.04:5.364,.964,.102);
        label(2,0,4.514,d+.117,long?6.923:5.3,.901);
        for(let i of [-1,1]){
          box(rust,0x958171,i*2.07,5.495,d+.237,.554,.082,.44);
          box(dark,0xffd597,i*2.07,5.45,d+.38,.495,.079,.183)
        }
        if(front){
          // 停摆的站台钟。
          rod(rust,0x54473c,[-4.97,4.93,d],[-4.97,4.93,d+.21],.637,.637,28,true);
          rod(solid,0xb9ae91,[-4.97,4.93,d+.22],[-4.97,4.93,d+.24],.538,.538,28,true);
          const dial=(j,r)=>[-4.97+Math.sin(j*PI/6)*r,4.93+Math.cos(j*PI/6)*r,d+.248];
          for(let j=0;j<12;j++)rod(solid,tar,dial(j,.392),dial(j,.511),.014,.015,4);
          rod(solid,iron,dial(0,0),dial(10,.27),.036,.024,4);
          rod(solid,iron,dial(0,0),dial(2,.419),.027,.019,4)
        }
      }
      const edge=span/2-.27;
      pole(enamel,0x34433b,edge,.21,d+.089,.071,7.72,.071,7);
      for(let y of [.57,2.29,4.11,6.02])box(solid,steel,edge,y,d+.06,.21,.061,.223)
    }
    origin()
  }
  station();
  // 机修库在远端收住双线；砌体山墙、钢窗与半降卷帘提供有尺度的尽景。
  function shed(x,z,yaw,width,h,n,yard){
    origin(x,z,yaw);
    const bay=width/n;
    box(brick,0xa78671,0,-.31,-5.25,width,h+.31,10.5);
    box(stone,0x72665d,0,-.22,.12,width,.72,.39);
    box(enamel,0x5d5549,0,h,-4.83,width+.81,.22,11.55);
    box(stone,0xb09a88,0,h-.31,.091,width,.267,.36);
    box(stone,0x837267,0,h-3.1,.045,width,.24,.314);
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*bay;
      const w=bay-.74;
      box(brick,0xba9980,x-bay*.5,-.21,.18,.493,h+.24,.36);
      box(stone,0x93796a,x-bay*.5,h-.69,.216,.643,.35,.51);
      const y=h-2.85;
      wall(dark,0x151b1b,x,y,.027,w,2.35);
      for(let a=0;a<7;a++)for(let b=0;b<3;b++){
        if(chance(.73))wall(glass,pick([0x273433,0x465350,0x444842,0x3c433f]),x+(a-3)*w/7,y+b*.77,.041,w/7-.084,.691)
      }
      if(yard||i%3!==2){
        wall(dark,0x1b1d19,x,.003,.338,w-.51,5.771);
        const low=yard?.26+random(0,1.38):.15;
        box(enamel,pick([0x384642,0x504338,0x4b5553]),x,low,.362,w-.53,5.8-low,.082);
        for(let t=low;t<5.8;t+=.34)wall(solid,tar,x,t,.418,w-.51,.039);
        for(let s of [-1,1])box(stone,0x988570,x+s*(w/2-.11),.06,.262,.27,5.97,.43);
        box(stone,0xaa927d,x,5.755,.465,w+.45,.241,.955);
        label(11,x,low+.24,.431,w-.58,.35);
        if(yard)label(x<0?3:4,x,6.196,.182,3.04,.719)
      }else{
        for(let t of [-1,1]){
          const X=x+t*w*.241;
          box(enamel,0x3f4642,X,1.92,.085,2.15,2.89,.21);
          for(let u=-1;u<=1;u++)for(let j=0;j<5;j++)wall(glass,0x1e2627,X+u*.643,1.98+j*.551,.19,.586,.487);
          box(stone,gray,X,1.73,.086,2.24,.22,.37)
        }
      }
      drips(x,y,.217,.92*w,1.42);
      if(i%2===0){
        pole(rust,0x7e725e,x-bay*.5,.05,.53,.116,h+.17,.11,7);
        pole(rust,0x796556,x,h-.07,-2.42,.751,2.39,.76,9);
        pole(rust,gray,x,h+2.25,-2.42,.82,.24,.89,9,true)
      }
    }
    if(yard){
      const q=width/2;
      for(let s of [-1,1]){
        const u=q*s;
        const pts=[[0,h,.054],[u,h,.054],[0,h+3.8,.054]];
        face(brick,0xbaa793,pts,pts.map(([x,y])=>[x/3,y/3]));
        rod(rust,0xa4927e,[u,h+.24,.52],[0,h+3.99,.52],.256,.256,4);
        for(let i=1;i<11;i++){
          const x=u*i/11;
          pole(rust,0xac9785,x,h+.17,.45,.085,3.75*(1-i/11),.085,4)
        }
      }
      box(stone,gray,0,h+.34,.661,8.18,1.64,.36);
      label(2,0,h+.43,.851,7.93,1.461)
    }
  }
  shed(0,-85.2,0,28,10.45,4,true);
  shed(-27.5,-55.12,PI/2,33.4,10.75,5,false);
  shed(32.7,-72.9,-PI/2+.067,26.75,9.91,4,false);
  block(-33,-82.6,PI/2-.067,[3,3,3,2,1,2],'brick',4.11,4.27);
  block(31.79,-43.26,-PI/2+.064,[2,2,3,3,3,2],'gray',4.09,4.18);
  // 仓墙上缘的空隙露出冷却塔、电站轮廓及散装储仓。
  origin();
  for(let s of [-1,1]){
    box(stone,0x655d50,s*31,-.44,-91,36,6.78,6);
    box(stone,0x85776c,s*23.5,-.41,-29.54,9.78,6.91,6.71);
    for(let j=0;j<3;j++){
      const x=s*(20.15+6.26*j),z=-86.7-random(-2,3),h=12.31+random(0,6.5);
      pole(stucco,0xa99c8e,x,0,z,3.12,h,3.12,16);
      pole(rust,0x887264,x,h,z,3.21,2.36,.51,16);
      pole(rust,gray,x,h+2.32,z,.46,.96,.46,9,true);
      for(let k=0;k<6;k++)pole(rust,0x927467,x,h*(k+1)/6-.18,z,3.24,.181,3.24,16);
      rod(solid,steel,[x+2.14,h,z+2.23],[x+2.14,1,z+2.23],.115,.115,8)
    }
    for(let i=0;i<5;i++){
      const x=s*random(52,61),z=-44-14.73*i,h=random(10,21);
      box(stucco,0x877d70,x,-1,z,19,h,16);
      box(rust,0x6c5a48,x,h-1,z,20,.52,16);
      for(let j=0;j<4;j++)side(solid,0x40423c,x-s*9.59,h-3.46-1.72*j,z,12.6,.986);
      pole(stone,0xab9283,x,h-1,z,2.31,random(5.1,14.71),1.94,11)
    }
    // 低矮的预制围栏以有缺口的区段挡住近处地平线。
    origin(s*24.13,-57,-s*PI/2);
    for(let j=-8;j<=8;j++){
      const x=j*2.96,h=random(1.85,2.43);
      box(stone,0x958677,x,-.22,0,2.956,h+.22,.241);
      box(stone,0x7c756b,x+1.456,-.16,.064,.228,h+.51,.264);
      drips(x,h,.134,2.97,1.96);
      if(j%4===1)label(9,x,.412,.149,1.27,1.334);
      pole(solid,tar,x+1.44,h-.12,.06,.035,.94,.034,5)
    }
    for(let i=0;i<3;i++)rod(solid,iron,[-25.31,2.54+i*.145,.061],[25.2,2.54+i*.145,.061],.02,.02,4)
  }
  origin();
  // 横跨股道的旧龙门吊。支脚在可走区域外，悬吊机构停靠左侧。
  function gantry(z){
    const span=24.62;
    for(let s of [-1,1]){
      const x=s*span;
      for(const t of [-1,1]){
        box(stone,0x907c67,x,0,z+t*3,.92,.72,1.81);
        rod(enamel,0x75523c,[x,.49,z+3*t],[x,10.91,z+1.03*t],.439,.384,4);
        rod(enamel,0x7c5236,[x,.91,z+3*t],[x,7.16,z-1.43*t],.154,.151,4);
        rod(enamel,0x73503c,[x,7.52,z+1.55*t],[x-3.58*s,10.82,z+.87*t],.18,.179,4)
      }
      box(enamel,0x986543,x,10.18,z,1.02,1.19,4.68)
    }
    const shade=0x936137;
    for(let k of [-1,1]){
      const p=z+k*1.01;
      for(let h of [10.7,12.94])box(enamel,shade,0,h,p,52,.255,.367);
      for(let j=-13;j<13;j++){
        const a=j*2;
        box(enamel,0x915636,a,10.96,p,.152,2.09,.243);
        rod(enamel,0xa47240,[a,10.87,p],[a+2,13.08,p],.117,.118,4);
        pole(rust,0xa58b65,a,13.16,p,.036,.992,.036,4)
      }
      rod(enamel,0x754b2d,[-26,14.17,p],[26,14.17,p],.047,.047,5);
      rod(enamel,0x754b2d,[-26,13.71,p],[26,13.71,p],.033,.033,4);
      box(enamel,shade,0,12.98,p-k*.43,52,.14,.782)
    }
    for(let j=-12;j<=12;j+=2)box(rust,0x877049,j*2,10.84,z,.185,.114,2.13);
    const x=-13.72;
    box(enamel,0x91613c,x,10.12,z,5.88,.574,3.719);
    box(enamel,0x8a562e,x-.95,8.16,z+.4,2.116,2.511,2.644);
    wall(glass,0x354446,x-.95,8.89,z+1.731,1.73,1.129);
    for(let j of [-1,0,1])wall(solid,steel,x-.95+j*.58,8.87,z+1.757,.046,1.201);
    for(const s of [-1,1]){
      const t=x+1.43+s*.4;
      pole(solid,iron,t,5.33,z,.036,4.82,.036,5)
    }
    box(enamel,0x96653a,x+1.43,5.117,z,1.277,.58,.42);
    label(11,x+1.43,5.147,z+.223,1.22,.502);
    const chain=[[.04,5.14],[.04,4.78],[.28,4.51],[.21,4.26],[-.14,4.191],[-.3,4.41]];
    for(let i=1;i<chain.length;i++){
      const p=([u,v])=>[x+1.43+u,v,z];
      rod(rust,0xa46c43,p(chain[i-1]),p(chain[i]),.096,.074,6)
    }
    box(enamel,0x734628,0,10.83,z+1.231,3.94,1.976,.086);
    label(10,0,10.894,z+1.284,3.721,1.872);
    for(let s of [-1,1])label(11,s*6.68,10.723,z+1.198,7.46,.218);
    cable([-23.73,11.27,z],[-14.32,10.39,z],2.17);
    cable([-23.73,11.04,z],[-14.32,10.37,z],2.44)
  }
  gantry(-71.48);
  // 模板喷字的油漆不覆盖砖缝。磨损和漏喷由 alpha 通道控制。
  const stencil=batch(new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.81,
    map:texture(768,640,(c,w,h)=>{
      c.fillStyle='#ebdebf';c.textAlign='center';c.font='900 476px Arial';c.fillText('04',384,446);
      c.font='bold 50px Arial';c.fillText('П Р О Х О Д',384,557);
      for(const y of [57,475,598])c.fillRect(96,y,576,11);
      c.globalCompositeOperation='destination-out';
      for(const x of [249,532])c.fillRect(x,79,9,372);
      for(let j=0;j<16000;j++){
        c.globalAlpha=random(.21,.93);c.fillRect(random(0,w),random(0,h),random(1,5),random(1,6))
      }
      for(let j=0;j<19;j++){
        c.globalAlpha=random(.32,.74);c.fillRect(0,j*33,w,random(2,5))
      }
      c.globalAlpha=1;c.globalCompositeOperation='source-over'
    })}),false);
  for(let s of [-1,1]){
    const x=s*6.664;
    wall(stencil,white,x,3.864,-19.316,4.26,3.331,true);
    label(11,x,.593,-19.291,3.95,.435);
    drips(x,7.12,-19.307,4.231,3.221);
    for(let t of [-1,1]){
      const u=x+t*1.976;
      box(stone,0x908579,u,.14,-19.326,.256,7.18,.165);
      for(let y of [1.46,3.13,5.941])chip(u+.13,y,-19.258,.432,1.177,stone)
    }
    pole(rust,0x9d846d,x+s*1.63,.07,-19.161,.093,7.328,.082,8);
    for(let i=0;i<4;i++)box(solid,tar,x+s*1.63,.632+i*1.87,-19.224,.235,.084,.319);
    box(stone,gray,x,7.334,-19.232,4.681,.268,.586);
    for(let k=0;k<4;k++)pole(solid,steel,x-1.55+k*1.04,7.53,-19.162,.037,.763,.037,5);
    for(let y of [7.88,8.301])rod(solid,steel,[x-1.55,y,-19.162],[x+1.57,y,-19.162],.034,.035,4)
  }
  // 股道两端的旧信号机。背靠机修库的两座高杆与跨道电线相接。
  origin();
  for(const s of [-1,1]){
    const x=s*9.31,z=-80.19;
    box(stone,gray,x,-.07,z,.67,.617,.65);
    pole(enamel,0xa3a795,x,.42,z,.129,6.18,.078,8,true);
    for(let y of [.74,1.62,2.51])pole(solid,tar,x,y,z,.134,.392,.127,8);
    box(enamel,0x343b35,x,3.55,z+.026,.724,1.912,.329);
    for(let j=0;j<3;j++){
      const y=3.93+j*.559;
      rod(solid,tar,[x,y,z+.182],[x,y,z+.321],.232,.232,13,true);
      rod(dark,j===2?0xff3d12:0x292918,[x,y,z+.321],[x,y,z+.342],.161,.161,14,true);
      box(enamel,0x363936,x,y+.209,z+.39,.495,.052,.419)
    }
    label(s<0?3:4,x,2.968,z+.165,1.84,.412);
    ladder(x,.46,z-.451,4.65);
    blockMove(x,z,.72,.91,5.41);
    cable([x,6.44,z],[24.58*s,9.67,-71.47],1.728,.028)
  }
  cable([-9.31,6.38,-80.19],[9.31,6.38,-80.19],.691,.031);
  bake('FreightYard');
  batches.clear();
  return bounds
};
