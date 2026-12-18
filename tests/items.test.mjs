import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ITEMS,ICON_OF,NAME_OF,itemPool,rollItem,lidTarget} from '../items.js';

const rng=(s=7)=>()=>(s=(s*16807)%2147483647)/2147483647;

test('six items, each with an icon and a Japanese name',()=>{
  assert.deepEqual(ITEMS,['lid','skulls','shield','dash','magnet','big']);
  for(const t of ITEMS){assert.ok(ICON_OF[t]);assert.ok(NAME_OF[t])}
  assert.equal(NAME_OF.lid,'フタ岩');
});
test('pool: lid and shield always, the rest follow the rules',()=>{
  assert.deepEqual(itemPool({}),['lid','shield']);
  assert.deepEqual([...itemPool({skull:1,dash:1,magnet:1,big:1})].sort(),[...ITEMS].sort());
  assert.deepEqual(itemPool({dash:true}),['lid','shield','dash']);
});
test('leader draws defence, last place draws attack',()=>{
  const pool=itemPool({skull:1,dash:1,magnet:1,big:1});
  const tally=place=>{const r=rng(),c={};for(let k=0;k<2000;k++){const t=rollItem(place,4,pool,r);c[t]=(c[t]||0)+1}return c};
  const top=tally(1),last=tally(4),d=c=>(c.shield||0)+(c.skulls||0),a=c=>(c.lid||0)+(c.big||0);
  assert.ok(d(top)>a(top),JSON.stringify(top));
  assert.ok(a(last)>d(last),JSON.stringify(last));
});
test('only pool items come out',()=>{
  const r=rng();for(let k=0;k<200;k++)assert.equal(rollItem(4,4,['shield'],r),'shield');
  for(let k=0;k<200;k++)assert.ok(['lid','shield'].includes(rollItem(1,1,['lid','shield'],r)));
});
test('lid flies at the biggest rival bigger than me, else the biggest other one',()=>{
  const H=[{i:0,r:3,alive:1},{i:1,r:5,alive:1},{i:2,r:4,alive:1}];
  assert.equal(lidTarget(H,H[0]),1);
  assert.equal(lidTarget(H,H[1]),2);
  assert.equal(lidTarget([H[0],{...H[1],alive:0},{...H[2],alive:0}],H[0]),-1);
});
