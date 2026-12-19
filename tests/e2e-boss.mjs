// 大物イベント: a giant UFO / robot shows up mid-battle, only big holes can eat it, it leaves if nobody does
import {createRequire} from 'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=async()=>{const ctx=await b.newContext({viewport:{width:600,height:800}}),p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);return p};
const G=(p,f,a)=>p.evaluate(f,a);
const playable=async p=>{await p.waitForTimeout(3000);for(let t=0;t<60&&await G(p,()=>__game.cd>0);t++)await p.waitForTimeout(100)};
const toastSeen=async(p,re,ms)=>{for(let t=0;t<ms;t+=50){const m=await G(p,()=>document.getElementById('toast').textContent);if(re.test(m))return m;await p.waitForTimeout(50)}return ''};

{const p=await page();await G(p,()=>__game.startBattle(2));await playable(p);
  await G(p,()=>{__game.freeze(1,true);__game.freeze(2,true);__game.setArea(1,120)});await p.waitForTimeout(800);
  if(await G(p,()=>__game.boss()))fail('boss before its time');
  await G(p,()=>__game.skip(61));
  const shout=await toastSeen(p,/出現/,1500);if(!shout)fail('no 出現 announcement');
  const bo=await G(p,()=>__game.boss());if(!bo)fail('no boss after 61 s');
  const maxR=await G(p,()=>Math.max(...__game.holes.map(h=>h[2])));
  if(bo&&!(bo.size>maxR*.55&&bo.size<maxR*1.1))fail(`boss size ${bo.size} vs biggest hole ${maxR}`);
  if(!(await G(p,()=>__game.beam())))fail('no light beam over the boss');
  // a small hole standing on it cannot eat it
  await G(p,b=>__game.tp(0,b.x,b.z),bo);await p.waitForTimeout(1200);
  if(!(await G(p,()=>__game.boss())))fail('a small hole ate the boss');
  // a big hole does, and gets much bigger
  await G(p,b=>__game.tp(0,b.x>0?b.x-25:b.x+25,b.z),bo);await G(p,()=>__game.setArea(0,400));await p.waitForTimeout(800);const a0=await G(p,()=>__game.area(0));
  const b2=await G(p,()=>__game.boss());await G(p,b=>__game.tp(0,b.x,b.z),b2);
  const got=await toastSeen(p,/飲み込んだ/,4000);
  const a1=await G(p,()=>__game.area(0));
  if(await G(p,()=>__game.boss()))fail('big hole did not eat the boss');
  if(!(a1-a0>b2.size*b2.size*.8))fail(`area gain too small ${a0} -> ${a1} (size ${b2.size})`);
  if(!got)fail('no 飲み込んだ announcement');
  await p.waitForTimeout(300);if(await G(p,()=>__game.beam()))fail('beam left after the boss was eaten');
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('boss',JSON.stringify(bo),'maxR',maxR,'area',a0,a1,shout,got);await p.context().close();
}
// nobody eats it: it flies away after 40 s, and the next one comes later
{const p=await page();await G(p,()=>__game.startBattle(2));await playable(p);
  await G(p,()=>{__game.freeze(1,true);__game.freeze(2,true);__game.skip(61)});await p.waitForTimeout(600);
  if(!(await G(p,()=>__game.boss())))fail('no boss (2)');
  await G(p,()=>__game.skip(41));await p.waitForTimeout(600);
  if(await G(p,()=>__game.boss()))fail('boss did not leave after 40 s');
  if(await G(p,()=>__game.beam()))fail('beam left after the boss flew away');
  await G(p,()=>__game.skip(81));await p.waitForTimeout(600);
  if(!(await G(p,()=>__game.boss())))fail('no second boss');
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  await p.context().close();
}
// it spawns near the middle, and its size ignores a hole's temporary ビッグ boost (or nobody can eat it once ビッグ ends)
for(let n=0;n<3;n++){const p=await page();await G(p,()=>__game.startBattle(2));await playable(p);
  await G(p,()=>{__game.freeze(1,true);__game.freeze(2,true);__game.setArea(0,200);__game.tp(0,-40,-40);__game.giveItem('big');__game.pressItem()});await p.waitForTimeout(800);
  const r=await G(p,()=>__game.holes[0][2]),big=await G(p,()=>__game.fxOf(0).big);if(!big)fail('ビッグ did not start');
  await G(p,()=>__game.skip(61));await p.waitForTimeout(400);
  const bo=await G(p,()=>__game.boss()),L=await G(p,()=>__game.zone[0]);
  if(!bo)fail('no boss (3)');else{
    if(Math.abs(bo.x)>L*.4||Math.abs(bo.z)>L*.4)fail(`boss far from the middle: ${bo.x},${bo.z} on ±${L}`);
    if(bo.size>r*.7)fail(`boss sized from the ビッグ radius: ${bo.size} vs r ${r}`)}
  await p.context().close();
}
// stages never get one
{const p=await page();await G(p,()=>__game.startStage(0));await p.waitForTimeout(800);await G(p,()=>__game.skip(61));await p.waitForTimeout(600);
  if(await G(p,()=>__game.boss()))fail('boss in stage mode');await p.context().close();
}
await b.close();
if(!process.exitCode)console.log('ok');
