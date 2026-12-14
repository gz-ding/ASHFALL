// 逻辑与绘制分开。每次更新最多走 1/100 秒，低帧率时仍检测高速运动的碰撞。
(function(){
'use strict';
const T=THREE, V=(...p)=>new T.Vector3(...p), clamp=T.MathUtils.clamp;
const waves=[
 [['scout',0,-1],['scout',-5.2,1],['swift',6,2],['scout',-2,-11]],
 [['swift',-9,4],['scout',3,-8],['swift',10,-5],['scout',14,7],['scout',-14,-7]],
 [['scout',0,-62],['swift',-3.1,-66],['scout',10,-63],['scout',-4,-39],['swift',5,-51]],
 [['warden',1,-69],['swift',-3.2,-53],['scout',3.6,-67],['scout',-3,-45],['swift',8,-58],['scout',-1.5,-74]]
];
const specs={
  scout:{hp:3,size:1.08,speed:2.75,interval:4.1,damage:12,value:140},
  swift:{hp:2,size:.9,speed:4.15,interval:3.1,damage:9,value:180},
  warden:{hp:18,size:1.86,speed:2.2,interval:2.42,damage:17,value:800}
};
class SkyGame{
 constructor(boxes,send){
  this.emit=send;
  this.solids=boxes.map(b=>{
    const wall=new T.Box3(V(b.x-b.w/2,0,b.z-b.d/2),V(b.x+b.w/2,b.h,b.z+b.d/2));
    wall.part=b;return wall;
  });
  this.ray=new T.Ray();this.tmp=V();this.target=new T.Sphere();this.reset(true);
 }
 reset(easy){
  this.walls=this.solids.slice();this.broken=0;this.travel=false;this.waypoint=null;
  for(const wall of this.walls)wall.life=wall.part.tough;
  this.free=false;this.clean=false;this.focus=false;this.easy=easy;
  this.player={p:V(0,0,13.8),vel:V(),low:0,sprint:0,yaw:0,pitch:.027,ground:true,hp:100,drive:0,boost:0,invuln:0};
  this.time=0;this.score=0;this.streak=0;this.combo=0;this.shots=0;this.hits=0;this.wave=0;
  this.kills=0;this.phase='playing';this.delay=0;this.ammo=24;this.refill=0;this.cool=0;
  this.balls=[];this.seq=0;this.spawn();
 }
 spawn(){
  this.roundTime=0;this.delay=0;
  const eye=this.player.p;
  this.bots=waves[this.wave].map(([type,x,z],i)=>{
    if(Math.hypot(x-eye.x,z-eye.z)<6){ x=eye.x>0?-3:3;z=this.wave>=2?(eye.z>-58?-73:-39):(eye.z>0?-12:12); }
    const sp=specs[type],hp=sp.hp+(!this.easy&&type!=='swift'?1:0);
    return {...sp,type,id:++this.seq,p:V(x,type==='warden'?3.7:i===0?2:3+i%3*.5,z),
      hp,max:hp,flash:0,wait:2.6+.65*i,wind:0,direction:i%2?1:-1,aim:V()};
  });
  this.total=this.bots.length;
  this.emit('wave',this.wave);
 }
 get eye(){const {p}=this.player;return V(p.x,p.y+1.65-this.player.low*.58,p.z)}
 get forward(){
  const {yaw:y,pitch:p}=this.player;
  return V(Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
 }
 look(dx,dy){
  this.player.yaw+=dx;this.player.pitch=clamp(this.player.pitch-dy,-1.35,1.35);
 }
 obstruction(from,dir,limit){
  this.ray.set(from,dir);
  for(const wall of this.walls){
    const p=this.ray.intersectBox(wall,this.tmp);
    if(p)limit=Math.min(limit,p.distanceTo(from));
  }
  if(dir.y<0)limit=Math.min(limit,-from.y/dir.y);
  return limit;
 }
 trace(){
  const from=this.eye,dir=this.forward;
  let distance=this.obstruction(from,dir,62),bot=null;
  const wallDistance=distance;
  for(const b of this.bots){
    const d=from.distanceTo(b.p);
    const margin=this.easy?Math.min(.028*d,.58):.05;
    this.target.set(b.p,.8*b.size+margin);
    const q=this.ray.intersectSphere(this.target,this.tmp);
    if(!q)continue;
    const hit=q.distanceTo(from);
    if(hit<distance && (d<=wallDistance+.1||this.obstruction(from,b.p.clone().sub(from).normalize(),d)>=d-.1)){
      bot=b;distance=hit;
    }
    this.ray.set(from,dir);
  }
  const point=from.addScaledVector(dir,distance);
  const solid=bot?null:this.walls.find(w=>w.part.tough&&w.distanceToPoint(point)<.002);
  return {bot,point,solid,blocked:wallDistance<60};
 }
 recharge(){
  if(this.ammo<24&&!this.refill){this.refill=1.12;this.emit('refill')}
 }
 fire(){
  if(this.clean||this.phase!=='playing'||this.cool>0||this.refill||this.delay)return;
  this.cool=.121;this.shots++;this.ammo--;
  const info=this.trace(),b=info.bot;
  this.emit('shot',info);
  if(info.solid){
    const wall=info.solid;
    wall.life--;
    if(wall.life===0){
     this.walls.splice(this.walls.indexOf(wall),1);this.broken++;
     this.emit('collapse',{part:wall.part,point:info.point,dir:this.forward});
    }else this.emit('crack',{part:wall.part,point:info.point,dir:this.forward});
  }
  if(b){
    this.hits++;b.hp--;b.flash=.105;
    this.emit('hit',info);
    if(b.hp<=0){
      this.bots.splice(this.bots.indexOf(b),1);this.kills++;
      this.combo=this.streak>0?this.combo+1:1;this.streak=3.8;
      const gain=b.value+Math.min(5,this.combo-1)*40;
      this.score+=gain;
      this.emit('clear',{b,gain});
      if(!this.bots.length){
        this.balls.length=0;
        if(this.wave===waves.length-1){this.phase='won';this.emit('won');return}
        this.delay=2.6;this.refill=0;this.ammo=24;
        this.player.hp=Math.min(100,this.player.hp+(this.easy?35:20));
        if(this.wave===1){
          this.travel=true;this.delay=0;this.waypoint=V(0,1.3,-56);
          this.emit('transfer');
        }else this.emit('between');
      }
    }
  }
  if(!this.ammo)this.recharge();
 }
 walk(dt,input){
  const g=this.player,p=g.p,v=g.vel,s=Math.sin(g.yaw),c=Math.cos(g.yaw);
  g.sprint+=((input.sprint&&!this.focus&&!input.crouch&&g.ground&&Math.abs(input.move)+Math.abs(input.strafe)>.3?1:0)-g.sprint)*Math.min(1,dt*9);
  g.low+=((input.crouch?1:0)-g.low)*Math.min(1,dt*12);
  let x=input.strafe*c+input.move*s,z=input.strafe*s-input.move*c;
  const norm=Math.max(1,Math.hypot(x,z));x/=norm;z/=norm;
  if(input.jump&&g.ground){v.y=8.7;g.ground=false;this.emit('jump')}
  if(input.dash&&g.drive<=0){
    if(Math.abs(x)+Math.abs(z)<.1){x=s;z=-c}
    g.drive=2.15;g.boost=.15;g.invuln=Math.max(.18,g.invuln);
    v.x=x*23;v.z=z*23;this.emit('dash');
  }
  if(g.boost<=0){
    const f=1-Math.exp(-dt*(g.ground?19:9));
    const pace=input.crouch?2.2:this.focus?3.45:input.sprint?7.95:5.1;v.x+=(x*pace-v.x)*f;v.z+=(z*pace-v.z)*f;
  }
  // 逐轴分离，保留沿墙方向的速度，脚高超过台面可越过。
  const radius=.39;
  const minZ=this.free||this.travel||this.wave>=2?-80.6:-18.5;
  const maxZ=this.free||this.travel||this.wave<2?17.55:-33.2;
  for(const axis of ['x','z']){
    const other=axis==='x'?'z':'x';
    const span=p.z< -32.95?22.35:p.z< -18.6?3.62:17.55;
    p[axis]=axis==='x'?clamp(p.x+v.x*dt,-span,span):clamp(p.z+v.z*dt,minZ,maxZ);
    if(axis==='z' && p.z< -18.6 && p.z> -32.95&&Math.abs(p.x)>3.62){
      p.z=v.z<0?-18.6:-32.95;v.z=0;
    }
    for(const {min,max} of this.walls){
      if(p.y>=max.y-.001||p[other]<=min[other]-radius||p[other]>=max[other]+radius)continue;
      if(p[axis]>min[axis]-radius&&p[axis]<max[axis]+radius){
        p[axis]=v[axis]>0?min[axis]-radius:max[axis]+radius;v[axis]=0;
      }
    }
  }
  let floor=0;
  for(const {min,max} of this.walls){
    if(p.x>min.x-radius&&p.x<max.x+radius&&p.z>min.z-radius&&p.z<max.z+radius)
      floor=Math.max(floor,max.y);
  }
  v.y-=20*dt;p.y+=v.y*dt;
  if(p.y<=floor){g.ground=true;p.y=floor;v.y=0}else g.ground=false;
 }
 think(dt,b,eye){
  const c=b.p, offset=eye.clone().sub(c), d=offset.length(),flat=Math.hypot(offset.x,offset.z)||1;
  const fx=offset.x/flat,fz=offset.z/flat;
  const blocked=this.obstruction(c,offset.normalize(),d)<d-.08;
  const v=b.speed*(this.easy?.84:1);
  const ahead=clamp((flat-(b.type==='warden'?10:7))*.32,-1,1);
  const side=b.direction*Math.sin(this.time*.93+b.id*1.6)*.8;
  const delay=this.wave===0&&b.id===1?1.4:.15;
  const motion=this.roundTime<delay?0:dt*v*(b.wind?.18:1);
  const rail=this.wave>=2;
  c.x=clamp(c.x+motion*(ahead*fx-fz*side),rail?-13.2:-16.8,rail?11:16.8);
  c.z=clamp(c.z+motion*(ahead*fz+fx*side),rail?-78:-16.8,rail?-35:16.8);
  // 散开飞行，遇挡板则上浮，避免卡在墙后。
  for(const other of this.bots){
    if(b===other)continue;
    const dx=c.x-other.p.x,dz=c.z-other.p.z,t=Math.hypot(dx,dz);
    if(t<2.6&&t>.001){c.x+=dt*dx/t*2;c.z+=dt*dz/t*2}
  }
  let altitude=blocked?5.6:b.type==='warden'?3.75:2.36+.45*Math.sin(this.time*1.9+b.id*3.6);
  if(this.roundTime<delay)altitude=c.y;
  let floor=.9;
  for(const {min,max} of this.walls){
    const gap=Math.max(min.x-c.x,c.x-max.x,min.z-c.z,c.z-max.z);
    if(gap<1.6*b.size)altitude=Math.max(altitude,max.y+1.1*b.size);
    if(gap<.8*b.size)floor=Math.max(floor,max.y+.8*b.size);
  }
  c.y=Math.max(floor,c.y+(altitude-c.y)*Math.min(1,dt*4.5));
  b.flash=Math.max(0,b.flash-dt);
  b.wait-=dt;
  if(!b.wind && b.wait<=0 && !blocked){
    b.wind=this.easy?.92:.62;b.aim.copy(eye);this.emit('warn',b);
  }else if(b.wind>0){
    b.wind=Math.max(0,b.wind-dt);
    if(!b.wind){
      b.wait=b.interval*(this.easy?1.18:.79);
      const dir=b.aim.clone().sub(c).normalize();
      for(const a of b.type==='warden'?[-.22,0,.22]:[0]){
        const speed=(this.easy?5.1:7.4)+this.wave*.52;
        this.balls.push({p:c.clone(),vel:dir.clone().applyAxisAngle(new T.Vector3(0,1,0),a).multiplyScalar(speed),
          damage:this.easy?Math.round(b.damage*.74):b.damage,life:5.5});
      }
      this.emit('orb',b);
    }
  }
 }
 step(dt,input){
  if(this.phase!=='playing')return;
  const g=this.player;
  this.time+=dt;this.roundTime+=dt;this.cool-=dt;
  this.streak=Math.max(0,this.streak-dt);
  for(const k of ['invuln','drive','boost'])g[k]=Math.max(0,g[k]-dt);
  if(this.refill){
    this.refill=Math.max(0,this.refill-dt);
    if(!this.refill){this.ammo=24;this.emit('charged')}
  }
  this.look(input.turn*dt*1.95,input.tilt*dt*1.15);
  this.walk(dt,input);
  if(this.travel && Math.hypot(g.p.x,g.p.z+56)<3.2){
    this.travel=false;this.waypoint=null;this.wave=2;this.ammo=24;this.refill=0;this.player.hp=100;this.spawn();
  }
  if(this.delay){
    this.delay=Math.max(0,this.delay-dt);
    if(!this.delay){this.wave++;this.spawn()}
    return;
  }
  if(input.fire)this.fire();
  if(this.phase!=='playing'||this.delay)return;
  const eye=this.eye;
  for(const b of this.bots)this.think(dt,b,eye);
  for(let i=this.balls.length-1;i>=0;i--){
    const orb=this.balls[i],p=orb.p;
    p.addScaledVector(orb.vel,dt);orb.life-=dt;
    if(orb.life<0||p.y<0||Math.abs(p.x)>24||p.z< -81||p.z>19||this.walls.some(w=>w.containsPoint(p))){
      this.balls.splice(i,1);continue;
    }
    const near=Math.hypot(p.x-eye.x,p.z-eye.z);
    if(near<.61 && p.y>g.p.y-.14&&p.y<eye.y+.32){
      this.balls.splice(i,1);
      if(g.invuln>0)continue;
      g.invuln=.62;g.hp=Math.max(0,g.hp-orb.damage);
      this.emit('damage',orb);
      if(!g.hp){this.phase='lost';this.emit('lost');return}
    }
  }
 }
}
window.SkyGame=SkyGame;
})();
