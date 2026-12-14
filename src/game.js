'use strict';
(async()=>{
 const $=id=>document.getElementById(id),body=document.body,canvas=$('world');
 let wind=null,rainNode=null,storm=false,railStart=false;
 let walk=false,focus=false,quiet=false,step=0,fast=false;
 let view,g,active='start',easy=true,muted=false,audio,last=performance.now(),clock=0;
 let banner='',until=0,mouseFire=false,touchFire=false,held=false,lastLock=false,touchOnly=false;
 let pendingJump=false,pendingDash=false,drag=null,stick=null,sx=0,sy=0,sensitivity=.95;
 const keys=new Set(),small=()=>matchMedia('(pointer: coarse),(max-width:760px)').matches;
 const clamp=THREE.MathUtils.clamp;
 const tones={shot:[220,34,.24,.15,'triangle'],hit:[940,1250,.065,.032,'sine'],clear:[490,1300,.17,.062,'sine'],
   dash:[180,650,.22,.047,'triangle'],jump:[200,400,.15,.03,'sine'],orb:[335,170,.23,.025,'sine'],
   damage:[160,62,.26,.11,'triangle'],refill:[210,390,.4,.025,'sine'],charged:[730,980,.12,.03,'sine']};
 function sound(name){
  if(!audio||muted||audio.state!=='running')return;
  function tone(a,b,d,level,kind,delay=0){
   const start=audio.currentTime+delay,osc=audio.createOscillator(),v=audio.createGain();
   osc.type=kind;osc.frequency.setValueAtTime(a,start);osc.frequency.exponentialRampToValueAtTime(b,start+d);
   v.gain.setValueAtTime(.0001,start);v.gain.exponentialRampToValueAtTime(level,start+.008);v.gain.exponentialRampToValueAtTime(.0001,start+d);
   osc.connect(v).connect(audio.destination);osc.start(start);osc.stop(start+d+.02);
  }
  if(['shot','clear','step','damage','dash','jump'].includes(name)){
    const cfg={shot:[.34,.22,1450],clear:[.86,.29,840],step:[.18,.087,490],damage:[.44,.22,670],dash:[.38,.095,710],jump:[.18,.11,440]}[name];
    const start=audio.currentTime,d=cfg[0],buf=audio.createBuffer(1,Math.floor(audio.sampleRate*d),audio.sampleRate);
    const data=buf.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const src=audio.createBufferSource(),f=audio.createBiquadFilter(),v=audio.createGain();
    src.buffer=buf;f.frequency.setValueAtTime(cfg[2],start);f.frequency.exponentialRampToValueAtTime(87,start+d);
    v.gain.setValueAtTime(cfg[1],start);v.gain.exponentialRampToValueAtTime(.0001,start+d);
    src.connect(f).connect(v).connect(audio.destination);src.start(start);
    if(name==='clear'){tone(91,29,.8,.19,'sine');return}
  }
  if(name==='collapse'){sound('clear');tone(62,28,.48,.13,'triangle');return}
  if(name==='crack')tone(123,48,.12,.065,'sawtooth');
  if(tones[name])tone(...tones[name]);
  if(['wave','won','lost','between'].includes(name)){
   const notes={wave:[350,700],won:[440,554,659,880,1319],lost:[294,247,196,147],between:[523,659,784]}[name];
   notes.forEach((f,i)=>tone(f,f,.4,.075,'sine',i*.1));
  }
 }
 // 持续的风噪与远处的低频环境声，暂停或静音时平滑淡出。
 function ambient(){
  if(!audio)return;
  if(!wind){
   const length=audio.sampleRate*6,buffer=audio.createBuffer(1,length,audio.sampleRate),samples=buffer.getChannelData(0);
   let y=0;
   for(let j=0;j<length;j++){y=.993*y+(Math.random()*2-1)*.047;samples[j]=y*(.84+.13*Math.cos(Math.PI*2*j/length))*.8}
   const source=audio.createBufferSource(),lp=audio.createBiquadFilter();wind=audio.createGain();wind.gain.value=0;
   source.buffer=buffer;source.loop=true;lp.type='lowpass';lp.frequency.value=430;
   source.connect(lp).connect(wind).connect(audio.destination);source.start();
   const wetBuf=audio.createBuffer(1,length,audio.sampleRate),data=wetBuf.getChannelData(0);
   for(let j=0;j<length;j++)data[j]=(Math.random()-.5)*.85+(Math.random()>.999?.4:0);
   const drops=audio.createBufferSource(),bp=audio.createBiquadFilter();rainNode=audio.createGain();rainNode.gain.value=0;
   drops.buffer=wetBuf;drops.loop=true;bp.type='bandpass';bp.frequency.value=2300;bp.Q.value=.53;
   drops.connect(bp).connect(rainNode).connect(audio.destination);drops.start();
  }
  rainNode.gain.setTargetAtTime(muted||active!=='playing'||!storm?0:.064,audio.currentTime,.16);
  wind.gain.setTargetAtTime(muted||active!=='playing'?0:.19,audio.currentTime,.09);
 }
 function audioOn(){
  if(muted)return;
  try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
 }
 function best(value=0){
  try{
   const key='ashfall-ii-'+(easy?'easy':'std');
   const score=Math.max(Number(localStorage.getItem(key))||0,value);
   if(value)localStorage.setItem(key,String(score));
   $('best').textContent=score?'本机最高分　'+score:'';
  }catch{$('best').textContent=''}
 }
 function callout(text,duration){banner=text;until=g.time+duration}
 function report(name,data){
  if(!g)return;
  view.effect(name,data);sound(name);
  if(name==='wave')callout(['铸造厂　/　第一波','铸造厂　/　第二波','铁路货场　/　第三波','最终波 · 守卫机来袭'][data],1.5);
  if(name==='transfer')callout('厂区安全　·　穿过北门',2.6);
  if(name==='between')callout('区域清空 · 护盾已补充',2.25);
  if(name==='won'||name==='lost')setState(name);
 }
 function choose(d,free=false){
  walk=free;$('walk').setAttribute('aria-pressed',String(walk));
  easy=d;$('easy').setAttribute('aria-pressed',String(easy&&!walk));$('normal').setAttribute('aria-pressed',String(!easy));
  $('locations').hidden=!walk;
  $('start').textContent=walk?'开始漫游':'开始行动';
  g.railPreview=walk&&railStart;
  $('subtitle').textContent=walk?'选择起点。按 T 切换区域，按 H 进入纯景视角。':easy?'穿过铸造厂北门，夺回铁路货场。':'四波无人机，护盾补给减少，瞄准要求更高。';
  best();$('best').hidden=walk;
 }
 function release(){
  keys.clear();focus=false;mouseFire=touchFire=held=pendingJump=pendingDash=false;
  drag=stick=null;sx=sy=0;$('stick').firstChild.style.transform='';
 }
 function setState(state){
  active=state;body.dataset.state=active;release();ambient();
  $('hurt').style.opacity=0;
  if(state==='playing')return;
  lastLock=false;if(document.pointerLockElement===canvas)document.exitPointerLock();
  const paused=state==='paused',won=state==='won';
  $('heading').textContent=paused?'游戏暂停':won?'货场安全':'护盾耗尽';
  $('subtitle').textContent=paused?'游戏已暂停，可在这里调整视角灵敏度。':
    won?'四波无人机全部清除，铁路货场恢复运转。':'已清除 '+g.kills+' / 20 架无人机。试试移动和冲刺避开橙色脉冲。';
  $('start').textContent=paused?'继续游戏':'再来一局';
  $('retry').hidden=!paused;$('sense').hidden=!paused;
  document.querySelector('.modes').hidden=true;
  document.querySelector('.results').hidden=paused;
  $('best').hidden=paused;
  $('total').textContent=g.score;
  $('accuracy').textContent=Math.round(g.hits*100/Math.max(g.shots,1))+'%';
  $('clock').textContent=String(Math.floor(g.time/60)).padStart(2,'0')+':'+String(Math.floor(g.time%60)).padStart(2,'0');
  $('guide').hidden=!paused;
  if(!paused){best(g.score);view.clear();view.render(g,state,clock,0)}
 }
 function pause(){if(active==='playing')setState('paused')}
 function start(fresh){
  audioOn();
  if(fresh){view.clear();view.reset();step=0;g.reset(easy);quiet=false;body.classList.remove('quiet');
   g.free=walk;body.classList.toggle('roam',walk);
   if(walk){g.bots.length=0;g.total=0;banner='自由漫游';until=1.3;if(railStart)relocate(true)}}
  setState('playing');last=performance.now();
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
  if(!touchOnly&&canvas.requestPointerLock){
   try{canvas.requestPointerLock()?.catch(()=>{});}catch{}
  }
 }
 function relocate(rail){
   const p=g.player;
   p.p.set(rail?-.72:0,0,rail?-34.3:13.8);p.yaw=rail?-.146:0;p.pitch=.027;
   p.vel.set(0,0,0);p.ground=true;p.boost=0;callout(rail?'铁路货场':'铸造厂',1.1);
 }
 function weather(){
   if(!view)return;
   storm=!storm;view.weather.setRain(storm);$('weather').textContent=storm?'天气　阵雨':'天气　余晖';ambient();
   view.render(g,active,clock,0);
 }
 function hud(){
  const p=g.player;
  $('score').textContent=String(g.score).padStart(6,'0');
  $('chain').textContent=g.combo>1&&g.streak?'× '+g.combo+' 连击':'';
  $('hp').textContent=p.hp;$('shield').style.width=p.hp+'%';
  $('shield').style.backgroundColor=p.hp<=30?'#ff5367':'var(--mint)';
  $('drive').style.width=(1-p.drive/2.15)*100+'%';
  $('dashstate').textContent=p.drive?'冲刺　'+p.drive.toFixed(1)+' s':small()?'冲刺就绪':'SHIFT　冲刺就绪';
  $('ammo').textContent=g.ammo;
  $('power').style.width=(g.refill?1-g.refill/1.12:g.ammo/24)*100+'%';
  $('powerstate').textContent=g.refill?'充能中…':small()?'脉冲能量':'R　补充能量';
  $('alert').textContent=g.refill?'充能中':'';
  $('sector').textContent=(p.p.z < -33?'02　铁路货场':p.p.z< -18.3?'北门通道':'01　铸造厂')+'　 /　'+(storm?'阵雨':'余晖');
  $('waveLabel').textContent=g.travel?'前往铁路货场':g.wave===3?'最终波':'第 '+(g.wave+1)+' 波';
  $('objective').textContent=g.travel?Math.round(Math.hypot(p.p.x,p.p.z+56))+' m':(g.total-g.bots.length)+' / '+g.total;
  $('waveFill').style.width=100*(1-g.bots.length/(g.total||1))+'%';
  $('notice').textContent=g.time<until?banner:'';
  const barrier=g.trace().solid;
  $('intro').textContent=barrier&&!g.clean?'可破坏　·　'+(barrier.part.kind==='crate'?'木箱':barrier.part.kind==='masonry'?'砖墙':'木封板')+'　'+barrier.life+'/'+barrier.part.tough:
    g.travel?(p.p.z> -25?'沿标记前进，遇到木封板可用脉冲打碎':'靠近货场中央的橙色信标'):
    g.time<3?(walk?'T 切换区域　·　B 天气　·　H 纯景':small()?'滑动转向 · 长按发射':document.pointerLockElement===canvas?
   '按住左键发射　·　黄色条纹表示可破坏':'按住鼠标拖动瞄准　·　方向键转向　·　F 发射'):'';
 }
 function loop(now){
  const dt=clamp((now-last)/1000,0,.095);last=now;
  if(active==='playing' || active==='start')clock+=dt;
  if(active==='playing'){
   const key=k=>Number(keys.has(k));
   g.focus=focus;g.clean=walk&&quiet;
   const input={crouch:key('KeyC'),sprint:key('ShiftLeft')||key('ShiftRight'),move:key('KeyW')-key('KeyS')+sy,strafe:key('KeyD')-key('KeyA')+sx,
    turn:key('ArrowRight')-key('ArrowLeft'),tilt:key('ArrowDown')-key('ArrowUp'),
    dash:pendingDash,jump:pendingJump,fire:mouseFire||touchFire||key('KeyF')};
   const steps=Math.max(1,Math.ceil(dt/.01));
   for(let i=0;i<steps&&active==='playing';i++){
    g.step(dt/steps,input);input.dash=input.jump=false;
   }
   pendingJump=pendingDash=false;
   if(g.player.ground&&g.player.vel.length()>1.6&&g.time>step){sound('step');step=g.time+(input.sprint?.29:.43)}
   hud();
  }
  if(active!=='paused' && active!=='lost' && active!=='won')view.render(g,active,clock,dt);
  requestAnimationFrame(loop);
 }
 function look(dx,dy,touch){
  const k=touch?2.8/Math.min(innerWidth,innerHeight):.0024;
  const mul=focus?.59:1;g.look(dx*k*sensitivity*mul,dy*k*sensitivity*mul);
 }
 document.addEventListener('pointerlockchange',()=>{
  const locked=document.pointerLockElement===canvas;
  if(lastLock&&!locked&&active==='playing')pause();
  $('pause').textContent=locked?'Esc　暂停':'Ⅱ';
  lastLock=locked;
 });
 document.addEventListener('mousemove',e=>{
  if(active==='playing'&&document.pointerLockElement===canvas)look(e.movementX,e.movementY,false);
 });
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.code==='KeyB'&&!e.repeat){weather();return}
  if(active!=='playing'){
   if(active==='paused'&&e.code==='KeyP'&&!e.repeat)start(false);
   return;
  }
  if(['Escape','KeyP'].includes(e.code)){if(!e.repeat)pause();return}
  if(e.code==='KeyT'&&walk&&!e.repeat){relocate(g.player.p.z>-33);return}
  if(!['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','KeyC','KeyH','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space'].includes(e.code))return;
  e.preventDefault();keys.add(e.code);if(e.repeat)return;
  if(e.code==='KeyH'){quiet=!quiet;body.classList.toggle('quiet',quiet)}
  if(e.code==='Space')pendingJump=true;
  if(e.code.startsWith('Shift'))pendingDash=true;
  if(e.code==='KeyR')g.recharge();
  if(e.code==='KeyF')g.fire();
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 addEventListener('blur',pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 document.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(active!=='playing')return;
  if(e.pointerType==='mouse'&&e.button===2&&document.pointerLockElement===canvas)focus=true;
  if(e.pointerType==='mouse'&&e.button===0){mouseFire=true;g.fire()}
  if(document.pointerLockElement!==canvas&&!drag){
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   canvas.setPointerCapture(e.pointerId);
  }
 });
 canvas.onpointermove=e=>{
  if(active!=='playing'||drag?.id!==e.pointerId||document.pointerLockElement===canvas)return;
  look(e.clientX-drag.x,e.clientY-drag.y,e.pointerType!=='mouse');
  drag.x=e.clientX;drag.y=e.clientY;
 };
 function lift(e){
  if(drag?.id===e.pointerId)drag=null;
  if(e.pointerType==='mouse'){if(e.button===0||!e.buttons)mouseFire=false;if(e.button===2||!e.buttons)focus=false}
  if(e.pointerId===stick){stick=null;sx=sy=0;$('stick').firstChild.style.transform=''}
  if(e.pointerId===held){touchFire=false;held=false}
 }
 document.addEventListener('pointerup',lift);document.addEventListener('pointercancel',lift);
 document.addEventListener('mouseup',e=>{if(e.button===0)mouseFire=false;if(e.button===2)focus=false});
 const pad=$('stick');
 function moveStick(e){
  if(e.pointerId!==stick)return;
  const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const length=Math.max(30,Math.hypot(x,y));sx=x/length;sy=-y/length;
  pad.firstChild.style.transform='translate('+sx*27+'px,'+-sy*27+'px)';
 }
 pad.onpointerdown=e=>{stick=e.pointerId;pad.setPointerCapture(stick);moveStick(e)};
 pad.onpointermove=moveStick;
 $('tapFire').onpointerdown=e=>{held=e.pointerId;e.currentTarget.setPointerCapture(held);touchFire=true;g.fire()};
 $('tapDash').onpointerdown=()=>pendingDash=true;
 $('tapJump').onpointerdown=()=>pendingJump=true;
 $('start').onpointerdown=e=>touchOnly=e.pointerType!=='mouse';
 $('start').onclick=()=>start(active!=='paused');$('retry').onclick=()=>start(true);$('pause').onclick=pause;
 $('walk').onclick=()=>choose(true,true);
 $('weather').onclick=weather;
 function pickPlace(toRail){
   railStart=toRail;g.railPreview=toRail;
   $('plant').setAttribute('aria-pressed',String(!toRail));$('rail').setAttribute('aria-pressed',String(toRail));
 }
 $('plant').onclick=()=>pickPlace(false);$('rail').onclick=()=>pickPlace(true);
 $('quality').onclick=()=>{if(!view)return;fast=!fast;view.setFast(fast);$('quality').textContent=fast?'画质　流畅':'画质　高';view.render(g,active,clock,0)};
 $('easy').onclick=()=>choose(true);$('normal').onclick=()=>choose(false);
 $('sensitivity').oninput=e=>{sensitivity=Number(e.target.value)/100;$('amount').textContent=e.target.value+'%'};
 $('sound').onclick=()=>{
  muted=!muted;$('sound').textContent=muted?'音效 关':'音效 开';
  if(!muted){audioOn();sound('charged')}ambient();
 };
 if(!document.fullscreenEnabled)$('full').hidden=true;
 $('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('full').hidden=true}
 };
 try{
  view=await makeDisplay(canvas);g=new SkyGame(view.boxes,report);
  choose(true);view.render(g,'start',0,0);
  $('loading').hidden=true;last=performance.now();
  addEventListener('resize',()=>view.render(g,active,clock,0));
  // 提供只读快照，自动化测试使用实际按键和鼠标输入。
  window.ashStatus=()=>({state:active,easy,walk,focus,quiet,fast,storm,travel:g.travel,broken:g.broken,locked:document.pointerLockElement===canvas,clock:g.time,wave:g.wave+1,
   player:{...g.player,p:g.player.p.toArray(),vel:g.player.vel.toArray()},hits:g.hits,kills:g.kills,shots:g.shots,ammo:g.ammo,score:g.score,
   targets:g.bots.map(b=>({p:b.p.toArray(),type:b.type,hp:b.hp})),orbs:g.balls.length});
  requestAnimationFrame(loop);
 }catch(e){
  console.error(e);
  $('loading').textContent='无法启动三维场景。请在启用硬件加速的 Chrome 或 Edge 中打开，确认游戏文件已完整解压。';
  const a=document.createElement('a');a.href='';a.textContent='← 重试';$('loading').append(a);
 }
})();
