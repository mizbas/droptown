import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PLOTS,emptyHome,loadHome,addStock,allocate,residents,pending,markSeen,storage} from '../home.js';

const byId=a=>Object.fromEntries(a.map(p=>[p.id,p]));
const allZero=a=>a.every(p=>!p.done&&Object.values(p.have).every(v=>v===0));

test('nine plots, symbol in the middle',()=>{assert.equal(PLOTS.length,9);assert.equal(PLOTS[4].id,'symbol')});
test('broken, missing or negative saves load as an empty town',()=>{
  for(const raw of['{broken',null,'{"stock":{"cow":-3}}','[1,2]','"x"'])assert.ok(allZero(allocate(loadHome(raw))),String(raw));
});
test('a full ranch recipe completes only the ranch',()=>{
  const a=byId(allocate(addStock(emptyHome(),{cow:5,sheep:5,fence:10})));
  assert.equal(a.ranch.done,true);
  for(const p of PLOTS)if(p.id!=='ranch')assert.equal(a[p.id].done,false,p.id);
});
test('people fill the houses first, then the shops',()=>{
  const a=byId(allocate(addStock(emptyHome(),{person:30})));
  assert.equal(a.houses.have.person,20);assert.equal(a.shops.have.person,10);
});
test('types no plot needs only go to storage',()=>{
  const h=addStock(emptyHome(),{lamp:50});
  assert.ok(allZero(allocate(h)));assert.equal(h.stock.lamp,50);
});
test('any landmark completes the symbol',()=>{
  for(const t of['tower','windmill','ship','wheel'])assert.equal(byId(allocate(addStock(emptyHome(),{[t]:1}))).symbol.done,true,t);
});
test('huge stock is capped per plot',()=>{
  const a=byId(allocate(addStock(emptyHome(),{person:99999})));
  assert.equal(a.houses.have.person,20);assert.equal(a.shops.have.person,15);
});
test('bad counts are ignored and stock is not mutated',()=>{
  const h0=emptyHome(),h=addStock(h0,{cow:2,sheep:-4,fence:'x',hay:NaN});
  assert.deepEqual(h.stock,{cow:2});assert.deepEqual(h0.stock,{});
});
test('residents count people',()=>{assert.equal(residents(addStock(emptyHome(),{person:7,cow:1})),7)});
test('pending grows with stock and clears after markSeen',()=>{
  const h=addStock(addStock(emptyHome(),{cow:2}),{cow:1,boat:1});
  assert.deepEqual(pending(h),{cow:3,boat:1});
  const s=markSeen(h);assert.deepEqual(pending(s),{});
  assert.deepEqual(pending(addStock(s,{cow:1})),{cow:1});
});

test('storage counts what no plot has room for', () => {
  const h = { v: 1, stock: { cow: 8, sheep: 5, fence: 10, person: 30, tower: 2, rock: 4 }, seen: {} };
  // cow: 3 over; person: houses 20 + shops 15 hold all 30; tower: the symbol takes 1; rock: no plot wants it
  assert.equal(storage(h), 3 + 0 + 1 + 4);
  assert.equal(storage(emptyHome()), 0);
});
