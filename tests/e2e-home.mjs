// End-to-end checks for the underground town. Needs the game served at URL (default http://127.0.0.1:8765/).
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const URL=process.argv[2]||'http://127.0.0.1:8765/';
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const sum=o=>Object.values(o||{}).reduce((a,b)=>a+b,0);
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const newPage=async(home,wait=1200)=>{const ctx=await b.newContext({viewport:{width:600,height:800}}),p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  if(home)await p.addInitScript(h=>localStorage.setItem('droptown-home',h),JSON.stringify(home));
  await p.addInitScript(()=>{window.__fallMax=0;const iv=setInterval(()=>{if(window.__game)window.__fallMax=Math.max(__fallMax,__game.homeInfo.falling)},50);setTimeout(()=>clearInterval(iv),6000)});
  await p.goto(URL+'?t='+Date.now());await p.waitForTimeout(wait);return p};
const stored=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('droptown-home')||'{}'));
const steer=()=>{const g=__game,[x,z,R]=g.me;let best=null,bs=0;for(const [t,ox,oz,s] of g.list()){if(s>=R*.9||t==='skull'||t==='weight')continue;const sc=(s*s+.05)/(Math.hypot(ox-x,oz-z)+2);if(sc>bs){bs=sc;best=[ox-x,oz-z]}}
  if(best){const l=Math.hypot(...best)||1;g.move=[best[0]/l,best[1]/l]}};
const play=async(p,ms)=>{await p.evaluate(()=>__game.startStage(0));for(let t=0;t<ms;t+=200){await p.evaluate(steer);await p.waitForTimeout(200)}};

// --- Task 2: what I swallow is delivered, at the end of a match and when quitting
{const p=await newPage();
  await play(p,4000);const c1=await p.evaluate(()=>__game.cnt);if(!(c1>0))fail('swallowed nothing in 4s');
  await p.evaluate(()=>__game.skip(300));await p.waitForTimeout(1500);
  const line=await p.textContent('#rHome').catch(()=>null);
  if(!line||!line.includes('地下の街に')||!line.includes(String(c1)))fail('result line: '+line);
  const s1=sum((await stored(p)).stock);if(s1!==c1)fail(`stored ${s1} != swallowed ${c1}`);
  await play(p,3000);await p.click('#pz');const c2=await p.evaluate(()=>__game.cnt);  // read after pausing so nothing sneaks in
  await p.click('#pzQuit');await p.waitForTimeout(500);
  const s2=sum((await stored(p)).stock);if(s2!==c1+c2)fail(`after quit stored ${s2} != ${c1}+${c2}`);
  await p.click('#bBack3').catch(()=>{});await p.waitForTimeout(300);
  // back from the stage list, the title must show my town again (with the new arrivals)
  const mk=await p.evaluate(()=>__game.map);if(mk!=='home')fail('title after stages shows map '+mk);
  const s3=sum((await stored(p)).stock);if(s3!==s2)fail('delivered twice');
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task2 swallowed',c1,c2,'stored',s2);
}
// --- Task 3: the title screen shows my underground town
{const ranch={cow:5,sheep:5,fence:10,house:2};
  const p=await newPage({v:1,stock:ranch,seen:ranch});const info=await p.evaluate(()=>__game.homeInfo);
  if(JSON.stringify(info&&info.done)!=='["ranch"]')fail('done plots: '+JSON.stringify(info));
  if(!info||info.placed!==22)fail('placed: '+JSON.stringify(info));
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/home-ranch.png'});
  const q=await newPage();const e=await q.evaluate(()=>__game.homeInfo);if(!e||e.placed!==0||e.done.length)fail('empty town: '+JSON.stringify(e));
  const big={v:1,stock:{person:99999,cow:400},seen:{person:99999,cow:400}};const r=await newPage(big);const bi=await r.evaluate(()=>__game.homeInfo);
  if(!bi||bi.placed!==40||bi.walkers>60)fail('huge stock: '+JSON.stringify(bi));
  for(const x of[p,q,r])if(x.errs.length)fail('page errors: '+x.errs.join(' | '));
  console.log('task3',JSON.stringify(info),JSON.stringify(bi));
}
// --- Task 4: new arrivals fall into the town
{const st={cow:5,sheep:5,fence:10};
  for(const c of b.contexts())await c.close();  // earlier pages would eat the CPU and stretch page load
  const p=await newPage({v:1,stock:st,seen:{}},300);
  const f0=await p.evaluate(()=>window.__fallMax);if(!(f0>0))fail('nothing falling at start: '+f0);
  let saw=false;for(let t=0;t<3000;t+=100){const s=await p.evaluate(()=>document.getElementById('toast').textContent+'|'+document.getElementById('toast').classList.contains('on'));if(s==='牧場 完成！|true')saw=true;await p.waitForTimeout(100)}
  if(!saw)fail('no 牧場 完成！ toast');
  const f1=await p.evaluate(()=>__game.homeInfo.falling);if(f1!==0)fail('still falling after 3s: '+f1);
  const s=await stored(p);if(JSON.stringify(s.seen)!==JSON.stringify(s.stock))fail('seen not synced: '+JSON.stringify(s));
  const q=await newPage({v:1,stock:st,seen:st},300);const g=await q.evaluate(()=>__game.homeInfo.falling);if(g!==0)fail('replayed seen items: '+g);
  for(const x of[p,q])if(x.errs.length)fail('page errors: '+x.errs.join(' | '));
  console.log('task4 falling',f0,'toast',saw);
}
// --- Task 5: the 自分の街 screen lists every plot with its progress
{const ranch={cow:8,sheep:5,fence:10,person:7,crate:3};
  const p=await newPage({v:1,stock:ranch,seen:ranch});
  if(await p.$('#bCut'))fail('#bCut still on the title');
  await p.click('#bHome');await p.waitForTimeout(200);
  const v=await p.evaluate(()=>({vis:!document.getElementById('homeV').hidden,rows:[...document.querySelectorAll('#hmList .hp')].map(e=>e.textContent),
    ok:[...document.querySelectorAll('#hmList .hp.done')].map(e=>e.dataset.id),sum:document.getElementById('hmSum').textContent}));
  if(!v.vis)fail('homeV not shown');
  if(v.rows.length!==9)fail('plot rows: '+v.rows.length);
  if(JSON.stringify(v.ok)!=='["ranch"]')fail('done rows: '+JSON.stringify(v.ok));
  if(!v.rows.some(r=>r.includes('住宅街')&&r.includes('家 0/4')))fail('no 家 0/4 in 住宅街: '+v.rows[0]);
  if(!v.rows.some(r=>r.includes('港')&&r.includes('木箱 3/10')))fail('no 木箱 3/10');
  if(!v.sum.includes('住人 7'))fail('residents missing: '+v.sum);
  if(!v.sum.includes('倉庫 3'))fail('storage missing: '+v.sum);
  await p.click('#bBack4');const t=await p.evaluate(()=>!document.getElementById('title').hidden);if(!t)fail('もどる did not return to title');
  if(process.env.SHOTS){await p.click('#bHome');await p.waitForTimeout(200);await p.screenshot({path:process.env.SHOTS+'/home-view.png'})}
  if(p.errs.length)fail('page errors: '+p.errs.join(' | '));
  console.log('task5',v.sum);
}
await b.close();
if(!process.exitCode)console.log('ok');
