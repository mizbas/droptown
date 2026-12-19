// スキン効果: ★/Lv/effect on the skin screen, the gacha's rates, effects in a solo match, the online rule switch is hidden offline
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

// the screen: ★, level and effect on owned skins, the rates by the gacha; a duplicate levels up
{const p=await page({v:1,coins:300,own:['berry'],lv:{berry:3},eq:null});
  await p.click('#bSkin');await p.waitForTimeout(200);
  const card=await G(p,()=>document.querySelector('#skList .sk[data-id="berry"]').textContent),rate=await G(p,()=>document.getElementById('skRate').textContent);
  if(!/★/.test(card)||!/Lv3/.test(card)||!/速さ\+6%/.test(card))fail('berry card: '+card);
  if(!/60%/.test(rate)||!/30%/.test(rate)||!/10%/.test(rate))fail('rates: '+rate);
  const gold=await G(p,()=>document.querySelector('#skList .sk[data-id="gold"]').textContent);if(!/★★★/.test(gold))fail('locked gold card should still show its ★: '+gold);
  await G(p,()=>{Math.random=()=>0});await p.click('#skSpin');await p.waitForTimeout(250);
  const s=await stored(p),t=await G(p,()=>document.getElementById('toast').textContent);
  if(s.lv.berry!==4||s.coins!==200)fail('duplicate did not level up: '+JSON.stringify(s));
  if(!/Lv4/.test(t))fail('level-up toast: '+t);
  if(!/Lv4/.test(await G(p,()=>document.querySelector('#skList .sk[data-id="berry"]').textContent)))fail('card did not refresh');
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));await p.context().close();
}
// every gacha skin at Lv5: the button says so and cannot be pressed; cards say Lv MAX
{const ids=['berry','mint','lemon','donut','melon','star','heart','zebra','rainbow','gold'];
  const p=await page({v:1,coins:500,own:ids,lv:Object.fromEntries(ids.map(i=>[i,5])),eq:null});
  await p.click('#bSkin');await p.waitForTimeout(200);
  const v=await G(p,()=>({t:document.getElementById('skSpin').textContent,dis:document.getElementById('skSpin').disabled,card:document.querySelector('#skList .sk[data-id="mint"]').textContent}));
  if(!/Lv MAX/.test(v.t)||!v.dis)fail('all max button: '+JSON.stringify(v));
  if(!/Lv MAX/.test(v.card))fail('card at Lv5: '+v.card);
  await p.context().close();
}
// effects in a solo battle: ゴールド Lv5 starts bigger; CPUs get no effect
{const p=await page({v:1,coins:0,own:['gold'],lv:{gold:5},eq:'gold'});
  await G(p,()=>__game.startBattle(2));await playable(p);
  const fx=await G(p,()=>[__game.skinFx(0),__game.skinFx(1),__game.skinFx(2)]),H=await G(p,()=>__game.holes);
  if(JSON.stringify(fx[0])!=='{"key":"size","v":0.15}'||fx[1]||fx[2])fail('effects: '+JSON.stringify(fx));
  if(!(H[0][2]>H[1][2]*1.1))fail(`ゴールド did not start bigger: ${H[0][2]} vs ${H[1][2]}`);
  await p.context().close();
}
// スイカ Lv5 pays 10% more coins after a win
{const p=await page({v:1,coins:0,own:['melon'],lv:{melon:5},eq:'melon'});
  await G(p,()=>__game.startBattle(1));await playable(p);await G(p,()=>__game.kill(1));await p.waitForTimeout(1500);
  const c=await G(p,()=>document.getElementById('rCoin').textContent);if(!c.includes('+33'))fail('melon coins: '+c);
  await p.context().close();
}
// the スキン効果 switch is for online rooms only
{const p=await page();await p.click('#bBattle');await p.waitForTimeout(200);
  if(!(await G(p,()=>document.getElementById('rlSkinFx').hidden)))fail('スキン効果 switch shows in a solo battle');
  await p.context().close();
}
await b.close();
if(!process.exitCode)console.log('ok');
