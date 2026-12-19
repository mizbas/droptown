import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SKINS,GACHA,TROPHY,SPIN_COST,emptySkins,loadSkins,coinsFor,spin,record,equip} from '../skins.js';
import * as SK from '../skins.js';
const rng=(s=3)=>()=>(s=(s*16807)%2147483647)/2147483647;

test('10 gacha skins, 4 trophy skins, all with names',()=>{
  assert.equal(GACHA.length,10);assert.equal(TROPHY.length,4);
  for(const s of SKINS){assert.ok(s.id&&s.name)}
  for(const s of TROPHY)assert.ok(s.cond);
  assert.equal(SPIN_COST,100);
});
test('broken or odd saves load as empty',()=>{
  for(const raw of [null,'','{',"[1]",'"x"','{"coins":-5,"own":["nope","flame"],"eq":"zzz"}']){
    const d=loadSkins(raw);assert.ok(d.coins>=0);assert.ok(Array.isArray(d.own));
    assert.ok(d.own.every(id=>SKINS.some(s=>s.id===id)));assert.ok(d.eq===null||d.own.includes(d.eq))}
  const d=loadSkins('{"v":1,"coins":250,"own":["mint"],"eq":"mint","stat":{"wins":3}}');
  assert.equal(d.coins,250);assert.deepEqual(d.own,['mint']);assert.equal(d.eq,'mint');assert.equal(d.stat.wins,3);
});
test('coins: stage by stars, battle by rank, a bonus for eating',()=>{
  assert.equal(coinsFor({mode:'stage',stars:3,eaten:0}),40);
  assert.equal(coinsFor({mode:'stage',stars:0,eaten:0}),10);
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:0}),30);
  assert.equal(coinsFor({mode:'battle',rank:3,eaten:0}),20);
  assert.equal(coinsFor({mode:'battle',rank:9,eaten:0}),5);
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:45}),32);
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:9999}),50);
});
test('rarity: five ★1, three ★2, two ★3; rates 60/30/10',()=>{
  const {RARITY,RATES}=SK;const n=k=>GACHA.filter(s=>RARITY[s.id]===k).length;
  assert.equal(n(1),5);assert.equal(n(2),3);assert.equal(n(3),2);
  assert.deepEqual(RATES,{1:.6,2:.3,3:.1});
  assert.equal(RARITY.berry,1);assert.equal(RARITY.zebra,2);assert.equal(RARITY.gold,3);
});
test('spin: the roll picks the rarity, a new skin starts at Lv1',()=>{
  const {RARITY}=SK;
  for(const [v,k] of [[0,1],[.59,1],[.6,2],[.89,2],[.9,3],[.999,3]]){
    const r=SK.spin({...emptySkins(),coins:100},()=>v);assert.ok(r);assert.equal(RARITY[r.got],k,'roll '+v);
    assert.equal(r.kind,'new');assert.equal(r.lv,1);assert.equal(r.data.lv[r.got],1);assert.ok(r.data.own.includes(r.got));assert.equal(r.data.coins,0)}
  assert.equal(SK.spin({...emptySkins(),coins:99},()=>0),null);
});
test('spin: a duplicate levels the skin up to Lv5, then gives 30 coins back',()=>{
  let d={...emptySkins(),coins:100*10};const r=()=>0; // always the first ★1 skin
  const first=SK.spin(d,r);d=first.data;const id=first.got;
  for(let lv=2;lv<=5;lv++){const s=SK.spin(d,r);assert.equal(s.got,id);assert.equal(s.kind,'up');assert.equal(s.lv,lv);d=s.data;assert.equal(d.lv[id],lv)}
  const m=SK.spin(d,r);assert.equal(m.kind,'max');assert.equal(m.lv,5);assert.equal(m.data.lv[id],5);assert.equal(m.data.coins,d.coins-100+30);
  assert.equal(m.data.own.filter(x=>x===id).length,1);
  const before=JSON.stringify(d);SK.spin(d,r);assert.equal(JSON.stringify(d),before); // does not mutate
});
test('spin: rates hold over many rolls',()=>{
  const {RARITY}=SK;const c={1:0,2:0,3:0},r=rng(7);
  for(let k=0;k<20000;k++){const s=SK.spin({...emptySkins(),coins:100},r);c[RARITY[s.got]]++}
  assert.ok(Math.abs(c[1]/20000-.6)<.02&&Math.abs(c[2]/20000-.3)<.02&&Math.abs(c[3]/20000-.1)<.015,JSON.stringify(c));
});
test('effects: one per skin, grows with level by rarity, trophies at full strength',()=>{
  const {effectOf,EFFECT}=SK;
  for(const s of SKINS)assert.ok(EFFECT[s.id]&&EFFECT[s.id].key&&EFFECT[s.id].text,s.id);
  const d={...emptySkins(),own:['berry','zebra','gold','flame'],lv:{berry:1,zebra:5,gold:5,flame:5}};
  assert.deepEqual(effectOf(d,'berry'),{key:'speed',v:.02});
  assert.deepEqual(effectOf({...d,lv:{...d.lv,berry:5}},'berry'),{key:'speed',v:.1});
  assert.equal(effectOf(d,'zebra').v,.125);assert.equal(effectOf(d,'gold').v,.15);assert.equal(effectOf(d,'flame').v,.15);
  assert.equal(effectOf(d,'mint'),null);assert.equal(effectOf(d,null),null);assert.equal(effectOf(d,'constructor'),null);
  assert.deepEqual(SK.effectFor('berry',9),{key:'speed',v:.1});assert.deepEqual(SK.effectFor('berry','x'),{key:'speed',v:.02});assert.equal(SK.effectFor('__proto__',3),null);
});
test('saves: old saves get Lv1 (trophies Lv5), junk levels are cleaned',()=>{
  let d=loadSkins('{"v":1,"coins":5,"own":["mint","flame"],"eq":"mint"}');
  assert.deepEqual(d.lv,{mint:1,flame:5});
  d=loadSkins('{"own":["mint","berry","gold"],"lv":{"mint":3,"berry":99,"gold":"x","lemon":4,"__proto__":5}}');
  assert.deepEqual(d.lv,{mint:3,berry:5,gold:1});assert.equal(Object.getPrototypeOf(d.lv),Object.prototype);
  assert.deepEqual(emptySkins().lv,{});
});
test('the coin skin pays more coins',()=>{
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:0},{key:'coin',v:.1}),33);
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:0},{key:'speed',v:.1}),30);
  assert.equal(coinsFor({mode:'battle',rank:1,eaten:0},null),30);
});
test('record unlocks trophies once, at Lv5',()=>{
  let d=emptySkins();
  for(let k=0;k<9;k++)d=record(d,{mode:'battle',rank:1,eaten:10,lidHit:false,stars:[]}).data;
  let r=record(d,{mode:'battle',rank:1,eaten:10,lidHit:false,stars:[]});assert.deepEqual(r.unlocked,['flame']);d=r.data;assert.equal(d.lv.flame,5);
  r=record(d,{mode:'battle',rank:1,eaten:10,lidHit:false,stars:[]});assert.deepEqual(r.unlocked,[]);
  r=record(d,{mode:'battle',rank:2,eaten:10,lidHit:true,stars:[]});assert.deepEqual(r.unlocked,[]);
  r=record(d,{mode:'battle',rank:1,eaten:300,lidHit:true,stars:[]});assert.deepEqual(r.unlocked.sort(),['bolt','void']);d=r.data;
  r=record(d,{mode:'stage',eaten:5,stars:[3,3,3,3,2]});assert.deepEqual(r.unlocked,[]);
  r=record(d,{mode:'stage',eaten:5,stars:[3,3,3,3,3]});assert.deepEqual(r.unlocked,['crown']);
});
test('equip only what you own; equipping the same one takes it off',()=>{
  let d={...emptySkins(),own:['mint']};
  assert.equal(equip(d,'lemon').eq,null);
  d=equip(d,'mint');assert.equal(d.eq,'mint');
  assert.equal(equip(d,'mint').eq,null);
});

test('skinId only lets real skin ids through, never object built-ins',()=>{
  const {skinId}=SK;
  for(const v of ['constructor','__proto__','toString','valueOf','hasOwnProperty','',null,undefined,5,{},'nope'])assert.equal(skinId(v),null,String(v));
  assert.equal(skinId('mint'),'mint');assert.equal(skinId('flame'),'flame');
});

test('when every gacha skin is Lv5, spin does nothing and allMax says so',()=>{
  const lv=Object.fromEntries(GACHA.map(s=>[s.id,5])),d={...emptySkins(),coins:500,own:GACHA.map(s=>s.id),lv};
  assert.equal(SK.allMax(d),true);assert.equal(SK.spin(d,()=>0),null);
  assert.equal(SK.allMax({...d,lv:{...lv,mint:4}}),false);assert.equal(SK.allMax(emptySkins()),false);
});
