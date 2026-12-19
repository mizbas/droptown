// 穴の着せかえ: the screen, the gacha, wearing a skin, coins after a match, trophies, CPUs in skins
import {createRequire} from 'module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=async(save)=>{const ctx=await b.newContext({viewport:{width:600,height:800}}),p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  if(save)await p.addInitScript(s=>localStorage.setItem('droptown-skins',s),JSON.stringify(save));
  await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(1200);return p};
const G=(p,f,a)=>p.evaluate(f,a);
const stored=p=>G(p,()=>JSON.parse(localStorage.getItem('droptown-skins')||'{}'));
const playable=async p=>{await p.waitForTimeout(3000);for(let t=0;t<60&&await G(p,()=>__game.cd>0);t++)await p.waitForTimeout(100)};

// the screen and the gacha
{const p=await page({v:1,coins:250,own:[],eq:null});
  await p.click('#bSkin');await p.waitForTimeout(200);
  const v=await G(p,()=>({vis:!document.getElementById('skinV').hidden,cards:document.querySelectorAll('#skList .sk').length,coin:document.getElementById('skCoin').textContent,
    lock:[...document.querySelectorAll('#skList .sk')].filter(e=>e.classList.contains('lock')).length,cond:document.getElementById('skList').textContent.includes('対戦で10勝')}));
  if(!v.vis||v.cards!==14||v.lock!==14||!v.coin.includes('250')||!v.cond)fail('skin screen: '+JSON.stringify(v));
  await G(p,()=>{const q=[0,0,.95,0];Math.random=()=>q.length?q.shift():.5}); // a ★1 then a ★3: two different skins
  await p.click('#skSpin');await p.waitForTimeout(300);await p.click('#skSpin');await p.waitForTimeout(300);
  const s=await stored(p);if(s.coins!==50||s.own.length!==2||s.own[0]===s.own[1])fail('after two spins: '+JSON.stringify(s));
  if(!(await G(p,()=>document.getElementById('skSpin').disabled)))fail('spin button not disabled at 50 coins');
  // wear one
  await p.click(`#skList .sk[data-id="${s.own[0]}"]`);await p.waitForTimeout(150);
  if((await stored(p)).eq!==s.own[0])fail('tapping an owned skin did not equip it');
  await p.click('#bBack5');if(await G(p,()=>document.getElementById('title').hidden))fail('もどる did not return');
  await G(p,()=>__game.startBattle(2));await playable(p);
  const worn=await G(p,()=>__game.skinOf(0));if(worn!==s.own[0])fail('my hole is not wearing '+s.own[0]+': '+worn);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('gacha',JSON.stringify(s),'worn',worn);await p.context().close();
}
// coins after a match, and a trophy
{const p=await page({v:1,coins:0,own:[],eq:null,stat:{wins:9,lidWins:0,maxEat:0}});
  await G(p,()=>__game.startBattle(1));await playable(p);await G(p,()=>__game.kill(1));await p.waitForTimeout(1500);
  const r=await G(p,()=>({coin:document.getElementById('rCoin').textContent,hid:document.getElementById('rCoin').hidden}));
  const s=await stored(p);
  if(r.hid||!r.coin.includes('+30'))fail('result coin line: '+JSON.stringify(r));
  if(!(s.coins>=30))fail('coins not saved: '+JSON.stringify(s));
  if(!s.own.includes('flame')||!r.coin.includes('ほのお'))fail('10th win did not give ほのお: '+JSON.stringify([s,r]));
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('coins',JSON.stringify(r),JSON.stringify(s));await p.context().close();
}
// CPUs sometimes wear skins; stage gives coins by stars
{const p=await page();await G(p,()=>__game.startBattle(15));await p.waitForTimeout(1500);
  const k=await G(p,()=>Array.from({length:16},(_,i)=>__game.skinOf(i)).filter(Boolean).length);
  if(k<2)fail('CPUs in skins: '+k);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('cpu skins',k);await p.context().close();
}
// a battle with nobody to beat gives no coins and no win
{const p=await page({v:1,coins:0,own:[],eq:null,stat:{wins:9,lidWins:0,maxEat:0}});
  await G(p,()=>__game.startBattle(0));await p.waitForTimeout(5500);
  const s=await stored(p),r=await G(p,()=>document.getElementById('rCoin').textContent);
  if(s.coins||s.stat.wins!==9||s.own.length)fail('solo battle with 0 CPUs paid out: '+JSON.stringify(s)+' '+r);
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('no-opponent',JSON.stringify(s));await p.context().close();
}
// trophy rings glow (their colour pulses)
{const p=await page({v:1,coins:0,own:['flame'],eq:'flame'});await G(p,()=>__game.startBattle(1));await p.waitForTimeout(500);
  const a=await G(p,()=>__game.skinGlow(0));await p.waitForTimeout(370);const c=await G(p,()=>__game.skinGlow(0));
  if(!(Math.abs(a-c)>.02))fail('trophy ring does not glow: '+a+' '+c);
  console.log('glow',a,c);await p.context().close();
}
await b.close();
if(!process.exitCode)console.log('ok');
