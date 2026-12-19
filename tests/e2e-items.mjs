// アイテムバトル: ？ボックス、持ち物、左下ボタン、フタ岩、ドクロまき、CPU
import {createRequire} from 'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const phone=async()=>{const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await ctx.newPage();p.errs=[];
  p.on('pageerror',e=>p.errs.push(e.message));await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);p.cdp=await ctx.newCDPSession(p);return p};
const G=(p,f,a)=>p.evaluate(f,a);
const tapItm=async p=>{for(let t=0;t<30&&await G(p,()=>document.getElementById('itm').hidden);t++)await p.waitForTimeout(50);
  const [x,y]=await G(p,()=>{const r=document.getElementById('itm').getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]});
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:9}]});await p.waitForTimeout(60);
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150)};
const battle=async(p,cpu=3)=>{await G(p,n=>__game.startBattle(n),cpu);await p.waitForTimeout(3000);for(let t=0;t<60&&await G(p,()=>__game.cd>0);t++)await p.waitForTimeout(100);await p.waitForTimeout(200)};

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
// --- Task 3: フタ岩 and ドクロまき
{const p=await phone();await battle(p,2);
  await G(p,()=>{__game.freeze(1,true);__game.freeze(2,true);__game.setArea(1,60);__game.setArea(2,30);__game.setArea(0,5)});await p.waitForTimeout(800);  // let the holes grow to size
  await G(p,()=>__game.giveItem('lid'));await tapItm(p);
  let lid=0;for(let t=0;t<40&&!lid;t++){await p.waitForTimeout(100);lid=(await G(p,()=>__game.fxOf(1))).lid}
  if(!(lid>0))fail('lid did not land on the biggest rival');
  if((await G(p,()=>__game.fxOf(2))).lid>0)fail('lid landed on the wrong hole');
  // a lidded hole swallows nothing
  await G(p,()=>__game.dropAt(1,'person',4));await p.waitForTimeout(800);
  if(await G(p,()=>__game.nearCount(1,'person'))<4)fail('lidded hole swallowed things');
  // shield blocks it
  await G(p,()=>{__game.lidOn(1,0);__game.setBar(1,8);__game.giveItem('lid')});await tapItm(p);await p.waitForTimeout(3000);
  const sb=await G(p,()=>__game.fxOf(1));if(sb.lid>0||sb.bar>0)fail('shield did not block the lid: '+JSON.stringify(sb));
  // target gone while the rock flies
  await G(p,()=>{__game.setBar(1,0);__game.giveItem('lid')});await tapItm(p);await G(p,()=>__game.kill(1));await p.waitForTimeout(3000);
  const gone=await G(p,()=>[0,1,2].map(i=>__game.fxOf(i).lid));if(gone.some(v=>v>0))fail('lid landed after its target died: '+gone);
  // shaking takes the lid off sooner
  await G(p,()=>__game.lidOn(0,3));
  for(let k=0;k<18;k++){await G(p,v=>__game.move=v,k%2?[1,0]:[-1,0]);await p.waitForTimeout(100)}
  await G(p,()=>__game.move=[0,0]);
  const sh=(await G(p,()=>__game.fxOf(0))).lid;if(sh>0)fail('shaking did not shake the lid off: '+sh);
  await G(p,()=>__game.lidOn(2,3));await p.waitForTimeout(1800);
  if(!((await G(p,()=>__game.fxOf(2))).lid>0))fail('a still hole lost its lid too soon');
  // ドクロまき: three skulls behind me that don't hurt me for a moment
  await G(p,()=>{__game.setArea(0,30);__game.giveItem('skulls')});await G(p,()=>__game.move=[1,0]);await p.waitForTimeout(300);
  await tapItm(p);const n=await G(p,()=>__game.skullsOf(0));if(n!==3)fail('skulls dropped: '+n);
  const a0=await G(p,()=>__game.area(0));await G(p,()=>__game.move=[-1,0]);await p.waitForTimeout(900);await G(p,()=>__game.move=[0,0]);
  const a1=await G(p,()=>__game.area(0));if(a1<a0*.9)fail(`my own skulls shrank me ${a0} -> ${a1}`);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task3 lid',lid,'shake',sh,'skulls',n,'area',a0,a1);
  await p.context().close();
}
// --- Task 4: CPUs pick up boxes and use their items
{const p=await phone();await battle(p,3);
  await G(p,()=>{__game.giveTo(1,'shield');__game.giveTo(2,'dash');__game.giveTo(3,'skulls')});
  let left=null;for(let t=0;t<60;t++){await p.waitForTimeout(100);left=await G(p,()=>[1,2,3].map(i=>__game.holdOf(i)));if(left.every(v=>!v))break}
  if(left.some(Boolean))fail('CPUs kept their items: '+JSON.stringify(left));
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task4 cpu used',JSON.stringify(left));
  await p.context().close();
}
// --- Task 5: 自分の街 is gone, the title shows the normal town, old save data stays
{const ctx=await b.newContext({viewport:{width:600,height:800}}),p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('droptown-home','{"v":1,"stock":{"cow":5},"seen":{}}'));
  await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);
  const r=await G(p,()=>({btn:!!document.getElementById('bHome'),view:!!document.getElementById('homeV'),map:__game.map,save:localStorage.getItem('droptown-home'),ver:document.querySelector('.ver').textContent}));
  if(r.btn||r.view)fail('自分の街 UI still there');
  if(r.map==='home')fail('title still shows the underground town');
  if(!r.save)fail('old save data was removed');
  if(!/^v1\.\d+\.\d+$/.test(r.ver))fail('version label: '+r.ver);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task5',JSON.stringify(r));await ctx.close();
}
// --- Final review fixes
{const p=await phone();await battle(p,2);
  await G(p,()=>{__game.freeze(1,true);__game.freeze(2,true);__game.setArea(0,30);__game.setBar(0,8)});await p.waitForTimeout(600);
  await G(p,()=>__game.dropAt(0,'skull',1));
  let msg='';for(let t=0;t<20;t++){await p.waitForTimeout(50);const m=await G(p,()=>document.getElementById('toast').textContent);if(m)msg=m}
  if(msg!=='バリアではじいた！')fail('shield-blocked skull shows: '+msg);
  if(await G(p,()=>__game.area(0))<29)fail('shield did not save me from the skull');
  // a rock in the air when the match ends is cleared away
  await G(p,()=>{__game.setArea(1,60);__game.giveItem('lid');__game.lidOn(2,3);__game.pressItem();__game.skip(999)});await p.waitForTimeout(800);
  const left=await G(p,()=>({rocks:__game.rocks,lids:[0,1,2].map(i=>__game.lidVisible(i)),st:__game.st}));
  if(left.rocks||left.lids.some(Boolean))fail('rocks left after the match: '+JSON.stringify(left));
  // the setup screen: no dead おもり switch, the skull switch says ドクロまき
  const lab=await G(p,()=>({w:!!document.getElementById('gWeight')&&!document.getElementById('gWeight').closest('label').hidden,s:document.getElementById('gSkull').closest('label').textContent}));
  if(lab.w)fail('おもり switch still shown');if(lab.s!=='ドクロまき')fail('skull switch label: '+lab.s);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('final',msg,JSON.stringify(left),JSON.stringify(lab));await p.context().close();
}
await b.close();
if(!process.exitCode)console.log('ok');
