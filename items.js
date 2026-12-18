// アイテムバトル: what a ？box gives and who a フタ岩 flies at.
// Pure logic (no three.js) so it can be tested with node.

export const ITEMS=['lid','skulls','shield','dash','magnet','big'];
export const ICON_OF={lid:'🪨',skulls:'💀',shield:'🛡️',dash:'⚡',magnet:'🧲',big:'⬆️'};
export const NAME_OF={lid:'フタ岩',skulls:'ドクロまき',shield:'バリア',dash:'ダッシュ',magnet:'磁石',big:'ビッグ'};

/* lid and shield are the heart of the mode and always in; the setup toggles decide the rest */
export function itemPool(rules){
  const p=['lid','shield'];
  if(rules.skull)p.push('skulls');
  for(const t of ['dash','magnet','big'])if(rules[t])p.push(t);
  return p;
}

/* place 1 = leader. The further behind, the more attack (lid, big); the leader gets more defence */
export function rollItem(place,count,pool,r){
  const t=count>1?Math.min(1,Math.max(0,(place-1)/(count-1))):.5;
  const W={lid:.5+2*t,big:.5+1.5*t,shield:2-1.5*t,skulls:1.5-t,dash:1,magnet:1};
  const ws=pool.map(k=>W[k]||1),sum=ws.reduce((a,b)=>a+b,0);
  let x=r()*sum;
  for(let i=0;i<pool.length;i++){x-=ws[i];if(x<0)return pool[i]}
  return pool[pool.length-1];
}

/* the biggest living rival bigger than me; if I'm the biggest, the next one down */
export function lidTarget(holes,self){
  let up=null,any=null;
  for(const h of holes){if(h.i===self.i||!h.alive)continue;
    if(!any||h.r>any.r)any=h;
    if(h.r>self.r&&(!up||h.r>up.r))up=h}
  const t=up||any;return t?t.i:-1;
}
