// 吸引はゲージが満タンになったら自動で出る（ボタンを押さなくていい）
import {createRequire} from 'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:600,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);
await p.evaluate(()=>__game.startStage(0));await p.waitForTimeout(4500);   // past the countdown
await p.evaluate(()=>__game.fillAll());await p.waitForTimeout(600);
const r=await p.evaluate(()=>({vac:__game.vacs[0],gauge:__game.gauge,btn:getComputedStyle(document.getElementById('vac')).pointerEvents}));
if(r.vac!==1)fail('vacuum did not fire by itself: '+JSON.stringify(r));
if(r.btn!=='none')fail('gauge still takes taps: '+r.btn);
if(errs.length)fail('page errors: '+errs.join(' | '));
console.log('vac',JSON.stringify(r));await b.close();if(!process.exitCode)console.log('ok');
