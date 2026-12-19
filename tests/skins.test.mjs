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
test('spin costs 100, never repeats, stops when all are owned',()=>{
  let d={...emptySkins(),coins:99};assert.equal(spin(d,rng()),null);
  d={...emptySkins(),coins:100*12};const r=rng(),got=[];
  for(let k=0;k<10;k++){const s=spin(d,r);assert.ok(s);d=s.data;got.push(s.got)}
  assert.equal(new Set(got).size,10);assert.equal(d.coins,200);
  assert.equal(spin(d,r),null);
  const before=JSON.stringify({...emptySkins(),coins:300});spin(JSON.parse(before),r);  // does not mutate
});
test('record unlocks trophies once',()=>{
  let d=emptySkins();
  for(let k=0;k<9;k++)d=record(d,{mode:'battle',rank:1,eaten:10,lidHit:false,stars:[]}).data;
  let r=record(d,{mode:'battle',rank:1,eaten:10,lidHit:false,stars:[]});assert.deepEqual(r.unlocked,['flame']);d=r.data;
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
