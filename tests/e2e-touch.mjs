// 1本目の指で動かしながら、2本目の指で一時停止ボタン（#pz）を押せるか
import {createRequire} from 'module';const {chromium}=createRequire(import.meta.url)('playwright');
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await ctx.newPage();
await p.goto((process.argv[2]||'http://127.0.0.1:8765/')+'?t='+Date.now());await p.waitForTimeout(1200);
await p.evaluate(()=>__game.startStage(0));await p.waitForTimeout(4500);
const c=await ctx.newCDPSession(p);const T=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
const pz=await p.evaluate(()=>{const r=document.getElementById('pz').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]});
const f1=(x,y)=>({x,y,id:1});
await T('touchStart',[f1(200,600)]);for(let i=1;i<=5;i++){await T('touchMove',[f1(200+i*6,600-i*6)]);await p.waitForTimeout(40)}
const m0=await p.evaluate(()=>__game.me.slice(0,2));
await T('touchStart',[f1(230,570),{x:pz[0],y:pz[1],id:2}]);await p.waitForTimeout(80);await T('touchEnd',[f1(230,570)]);await p.waitForTimeout(300);
const paused=await p.evaluate(()=>__game.paused);
if(!paused)fail('pause not pressed while moving');console.log('pause pressed while moving:',paused);
await T('touchEnd',[]);
// 2本目の指が空いた所に触っても、移動は1本目のまま
if(paused)await p.evaluate(()=>document.getElementById('pzGo').click());await p.waitForTimeout(200);
await T('touchStart',[f1(200,600)]);await T('touchMove',[f1(240,600)]);await p.waitForTimeout(100);
await T('touchStart',[f1(240,600),{x:100,y:300,id:3}]);await p.waitForTimeout(100);
await T('touchMove',[f1(240,640),{x:100,y:300,id:3}]);await p.waitForTimeout(100);
const stick=await p.evaluate(()=>document.getElementById('stick').style.left);
if(stick!=='200px')fail('second finger stole the stick: '+stick);console.log('stick stays under finger 1:',stick);
await T('touchEnd',[]);await b.close();if(!process.exitCode)console.log('ok');
