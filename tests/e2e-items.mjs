// アイテムバトル: ？ボックス、持ち物、左下ボタン、フタ岩、ドクロまき、CPU
import {createRequire} from 'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const phone=async()=>{const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push(e.message));await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);p.cdp=await ctx.newCDPSession(p);return p};
const G=(p,f,a)=>p.evaluate(f,a);
const tapItm=async p=>{const [x,y]=await G(p,()=>{const r=document.getElementById('itm').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]});
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:9}]});await p.waitForTimeout(60);
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150)};
const battle=async(p,cpu=3)=>{await G(p,n=>__game.startBattle(n),cpu);await p.waitForTimeout(3800)};

// --- Task 2: boxes, holding, the button
{const p=await phone();
  await G(p,()=>__game.startStage(0));await p.waitForTimeout(800);
  const s=await G(p,()=>({boxes:__game.boxes(),itm:document.getElementById('itm').hidden}));
  if(s.boxes!==0||!s.itm)fail('stage shows boxes or the item button: '+JSON.stringify(s));
  await G(p,()=>__game.quit());await battle(p);
  if(!(await G(p,()=>__game.boxes())>0))fail('no ？boxes in battle');
  if(!(await G(p,()=>document.getElementById('itm').hidden)))fail('item button shown while holding nothing');
  await G(p,()=>__game.giveItem('dash'));await p.waitForTimeout(150);
  const b1=await G(p,()=>({hid:document.getElementById('itm').hidden,txt:document.getElementById('itm').textContent}));
  if(b1.hid||!b1.txt.includes('⚡'))fail('button does not show the held dash: '+JSON.stringify(b1));
  await tapItm(p);
  const a1=await G(p,()=>({hold:__game.hold,fx:__game.fxOf(0)}));
  if(a1.hold!==null||!a1.fx.dash)fail('tapping did not use dash: '+JSON.stringify(a1));
  // holding something: a box gives nothing
  await G(p,()=>__game.giveItem('shield'));await G(p,()=>__game.placeBox());await p.waitForTimeout(1500);
  const h2=await G(p,()=>({hold:__game.hold,boxes:__game.boxesNearMe()}));
  if(h2.hold!=='shield')fail('box while holding changed the item: '+JSON.stringify(h2));
  if(h2.boxes!==0)fail('the box under me was not swallowed: '+JSON.stringify(h2));
  // empty hands: a box gives something
  await G(p,()=>__game.giveItem(null));await G(p,()=>__game.placeBox());await p.waitForTimeout(1500);
  const h3=await G(p,()=>__game.hold);if(!h3)fail('box gave nothing');
  // space key
  await G(p,()=>__game.giveItem('shield'));await p.keyboard.press(' ');await p.waitForTimeout(150);
  const a3=await G(p,()=>({hold:__game.hold,fx:__game.fxOf(0)}));
  if(a3.hold!==null||!(a3.fx.bar>0))fail('space did not raise the shield: '+JSON.stringify(a3));
  // paused: nothing happens
  await G(p,()=>__game.giveItem('magnet'));await G(p,()=>document.getElementById('pz').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));
  await p.waitForTimeout(150);await p.keyboard.press(' ');await G(p,()=>__game.pressItem());
  if(await G(p,()=>__game.hold)!=='magnet')fail('item used while paused');
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task2',JSON.stringify(a1),JSON.stringify(a3));
  await p.context().close();
}
await b.close();
if(!process.exitCode)console.log('ok');
