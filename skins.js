// 穴の着せかえ: coins, a no-duplicate gacha, trophy skins. Pure logic (no three.js) so node can test it.

export const SPIN_COST=100;
export const GACHA=[
  {id:'berry',name:'いちご',pat:'dots',cols:['#ff4d6d','#fff0f3']},
  {id:'mint',name:'ミント',pat:'stripe',cols:['#2ec4b6','#e8fff9']},
  {id:'lemon',name:'レモン',pat:'stripe',cols:['#ffd60a','#fff9db']},
  {id:'donut',name:'ドーナツ',pat:'sprinkle',cols:['#ff8fab','#ffe066','#4cc9f0','#80ed99']},
  {id:'melon',name:'スイカ',pat:'stripe',cols:['#2b9348','#55a630']},
  {id:'star',name:'ほし',pat:'stars',cols:['#3a0ca3','#ffd60a']},
  {id:'heart',name:'ハート',pat:'hearts',cols:['#ffc2d1','#ff4d6d']},
  {id:'zebra',name:'しましま',pat:'stripe',cols:['#111111','#ffffff']},
  {id:'rainbow',name:'にじ',pat:'rainbow',cols:[]},
  {id:'gold',name:'ゴールド',pat:'solid',cols:['#ffc93c','#fff3b0']},
];
export const TROPHY=[
  {id:'flame',name:'ほのお',pat:'flame',cols:['#ff4800','#ffd000'],cond:'対戦で10勝'},
  {id:'bolt',name:'いなずま',pat:'bolt',cols:['#3a86ff','#fff200'],cond:'フタ岩を当てた試合で勝つ'},
  {id:'void',name:'ブラックホール',pat:'void',cols:['#10002b','#c77dff'],cond:'1試合で300コ飲み込む'},
  {id:'crown',name:'おうかん',pat:'crown',cols:['#ffb703','#fb8500'],cond:'ステージを全部★3'},
];
export const SKINS=[...GACHA,...TROPHY];
const IDS=new Set(SKINS.map(s=>s.id));

export const emptySkins=()=>({v:1,coins:0,own:[],eq:null,stat:{wins:0,lidWins:0,maxEat:0}});

export function loadSkins(raw){
  let o;try{o=JSON.parse(raw)}catch(e){o=null}
  const d=emptySkins();
  if(!o||typeof o!=='object'||Array.isArray(o))return d;
  const n=v=>Number.isFinite(+v)&&+v>0?Math.floor(+v):0;
  d.coins=n(o.coins);
  if(Array.isArray(o.own))d.own=[...new Set(o.own.filter(id=>IDS.has(id)))];
  d.eq=d.own.includes(o.eq)?o.eq:null;
  const s=o.stat&&typeof o.stat==='object'?o.stat:{};
  d.stat={wins:n(s.wins),lidWins:n(s.lidWins),maxEat:n(s.maxEat)};
  return d;
}

/* stage: 10 + 10 per star; battle: 30 for 1st, 5 less per place, at least 5; +1 per 20 swallowed, up to +20 */
export function coinsFor({mode,rank=1,stars=0,eaten=0}){
  const base=mode==='stage'?10+10*stars:Math.max(5,30-5*(rank-1));
  return base+Math.min(20,Math.floor(eaten/20));
}

export function spin(d,r){
  const left=GACHA.filter(s=>!d.own.includes(s.id));
  if(d.coins<SPIN_COST||!left.length)return null;
  const got=left[Math.floor(r()*left.length)%left.length].id;
  return {got,data:{...d,coins:d.coins-SPIN_COST,own:[...d.own,got]}};
}

/* after a match: update the counters and hand out any trophy newly earned */
export function record(d,res){
  const st={...d.stat};
  const won=res.mode==='battle'&&res.rank===1;
  if(won)st.wins++;
  if(won&&res.lidHit)st.lidWins++;
  st.maxEat=Math.max(st.maxEat,res.eaten|0);
  const allStars=Array.isArray(res.stars)&&res.stars.length>=5&&res.stars.slice(0,5).every(v=>v>=3);
  const earned={flame:st.wins>=10,bolt:st.lidWins>=1,void:st.maxEat>=300,crown:allStars};
  const unlocked=TROPHY.map(t=>t.id).filter(id=>earned[id]&&!d.own.includes(id));
  return {unlocked,data:{...d,stat:st,own:[...d.own,...unlocked]}};
}

export function equip(d,id){
  if(!d.own.includes(id))return {...d};
  return {...d,eq:d.eq===id?null:id};
}

/* a skin id from outside (save data, the network): only our own ids, never object built-ins like 'constructor' */
export const skinId=v=>typeof v==='string'&&SKINS.some(s=>s.id===v)?v:null;
