// 需要 Playwright 和本机 Chrome。使用临时浏览器上下文并断开外网，不改用户浏览器配置。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const gameUrl=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
// 以固定时间步输入键鼠事件，不修改角色、碰撞或关卡进度。
async function campaign(browser,hard){
 const p=await browser.newPage({viewport:{width:900,height:560}});
 await p.context().setOffline(true);p.setDefaultTimeout(60000);
 const failures=[];
 p.on('pageerror',e=>failures.push(e.message));p.on('console',m=>{if(m.type()==='error')failures.push(m.text())});
 await p.addInitScript(()=>{
  const request=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>{if(f.name==='loop'){window.tick=f;return 1}return request(f)};
 });
 await p.goto(gameUrl);await p.waitForFunction(()=>!!window.ashStatus);
 if(hard){await p.locator('#normal').click();await p.locator('#weather').click()}
 await p.locator("#start").click();await p.waitForFunction(()=>ashStatus().locked);
const res=await p.evaluate(()=>{
 let begin=performance.now(),firing=false,run=false,log=[],last='';
 const key=(code,flag)=>window.dispatchEvent(new KeyboardEvent(flag?'keydown':'keyup',{code,bubbles:true}));
 for(let j=0;j<900;j++){
  const s=ashStatus(),h=s.player,[x,y,z]=h.p;
  if(s.kills+' '+s.wave+' '+s.travel+' '+s.broken!==last){
   last=s.kills+' '+s.wave+' '+s.travel+' '+s.broken;log.push([last,z.toFixed(2),s.clock.toFixed(2)]);
  }
  if(s.state!=='playing')break;
  let obj=s.targets[0],walk=false,fire=false;
  if(s.travel)obj={p:[0,1.65,-95]};
  if(obj){
   const [dx,dy,dz]=[obj.p[0]-x,obj.p[1]-y-1.65,obj.p[2]-z];
   const a=Math.atan2(dx,-dz)-h.yaw,b=h.pitch-Math.atan2(dy,Math.hypot(dx,dz));
   const da=Math.atan2(Math.sin(a),Math.cos(a));
   const m=n=>Math.round(Math.max(-.22,Math.min(.22,n*.76))/.00228);
   document.dispatchEvent(new MouseEvent("mousemove",{movementX:m(da),movementY:m(b),bubbles:true}));
   if(Math.abs(da)<.1&&Math.abs(b)<.15){
    walk=s.travel;fire=!s.travel||z< -13&&z> -25;
   }
  }
  if(walk!==run){key('KeyW',walk);key('ShiftLeft',walk);run=walk}
  if(fire!==firing){key('KeyF',fire);firing=fire}
  tick(begin+=85);
 
 }
 return {log,end:ashStatus()}
});

 assert.equal(res.end.state,'won');assert.equal(res.end.kills,20);assert(res.end.broken>=1);assert(res.end.player.p[2]<-52);
 assert.equal(res.end.storm,hard);
 await p.locator('#start').click();assert.equal(await p.evaluate(()=>ashStatus().broken),0);
 assert.deepEqual(failures,[]);
 console.log(hard?'阵雨挑战':'余晖休闲','四波通关，已穿越木封板，重置通过。');
 await p.close();
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1066,height:600}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.context().setOffline(true);
  page.setDefaultTimeout(45000);
  const status=()=>page.evaluate(()=>ashStatus());
  const click=id=>page.locator('#'+id).click();
  await page.goto(gameUrl);await page.waitForFunction(()=>window.ashStatus!==undefined);
  assert.match(await page.locator('#credit').innerText(),/Codex Astra/);
  await click('walk');await click('start');
  await page.waitForFunction(()=>ashStatus().locked);
  assert.equal((await status()).targets.length,0);
  await page.keyboard.press('h');assert(await page.locator('#hud').isHidden());
  await page.keyboard.press('h');
  await page.keyboard.down('c');await page.waitForFunction(()=>ashStatus().player.low>.9);
  await page.keyboard.up('c');await page.waitForFunction(()=>ashStatus().player.low<.07);
  await page.mouse.down({button:'right'});await page.waitForFunction(()=>ashStatus().focus);
  await page.mouse.up({button:'right'});await page.waitForFunction(()=>!ashStatus().focus);
  await page.keyboard.down('w');await page.keyboard.press('Space');await page.keyboard.press('Shift');
  await page.waitForFunction(()=>ashStatus().player.p[2]<12&&ashStatus().player.p[1]>.01);
  await page.keyboard.up('w');
  await page.keyboard.press('p');assert.equal((await status()).state,'paused');
  await click('quality');assert.equal((await status()).fast,true);
  await click('start');await page.waitForFunction(()=>ashStatus().state==='playing');
  await page.keyboard.press('p');await click('retry');
  assert((await status()).player.p[2]>13.7);
  await page.keyboard.press('p');console.log('漫游、隐藏、蹲下、右键、跳跃、冲刺、画质和暂停重开验证通过');
  // 模拟浏览器未提供鼠标锁定接口的情形。
  await page.addInitScript(()=>{HTMLCanvasElement.prototype.requestPointerLock=undefined});
  await page.reload();await page.waitForFunction(()=>!!window.ashStatus);
  await click('normal');await click('start');
  const normal=await status();assert(!normal.easy&&!normal.walk&&!normal.locked);
  assert.equal(normal.targets.length,4);
  await page.mouse.move(500,320);await page.mouse.down();
  await page.waitForFunction(()=>ashStatus().kills===1);await page.mouse.up();
  const intro=await page.locator('#intro').boundingBox();assert(!intro||intro.height<54);
  await page.mouse.down({button:'right'});await page.mouse.move(631,310,{steps:3});await page.mouse.up({button:'right'});
  assert((await status()).player.yaw>.25);
  await page.keyboard.press('r');await page.waitForFunction(()=>ashStatus().ammo===24);
  await page.keyboard.press('p');await click('retry');
  assert.equal((await status()).kills,0);assert.equal((await status()).player.hp,100);
  console.log('挑战模式、拖动、命中、充能和重开验证通过');
  assert.deepEqual(errors,[]);
  await page.close();
  await campaign(browser,false);
  await campaign(browser,true);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
