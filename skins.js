// 穴の着せかえ: coins, a gacha with rarities (duplicates level a skin up), trophy skins, one small effect per skin. Pure logic (no three.js) so node can test it.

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
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

/* ★ and the chance of each ★ per spin */
export const RARITY={berry:1,mint:1,lemon:1,donut:1,melon:1,star:2,heart:2,zebra:2,rainbow:3,gold:3};
export const RATES={1:.6,2:.3,3:.1};
export const MAX_LV=5,MAX_REFUND=30;
const PER={1:.02,2:.025,3:.03}; // effect per level; trophies are ★3 strength at Lv5
const isTrophy=id=>TROPHY.some(t=>t.id===id);

/* one effect each: key is what the game boosts, text is what the skin screen says */
export const EFFECT={
  berry:{key:'speed',text:'歩くのが速い',short:'速さ'},
  mint:{key:'gauge',text:'吸引ゲージがたまりやすい',short:'ゲージ'},
  lemon:{key:'dash',text:'ダッシュが長持ち',short:'ダッシュ'},
  donut:{key:'magnet',text:'磁石が長持ち',short:'磁石'},
  melon:{key:'coin',text:'もらえるコインが増える',short:'コイン'},
  star:{key:'big',text:'ビッグが長持ち',short:'ビッグ'},
  heart:{key:'shield',text:'バリアが長持ち',short:'バリア'},
  zebra:{key:'lid',text:'フタ岩が早く外れる',short:'フタ外し'},
  rainbow:{key:'swallow',text:'飲み込むのが速い',short:'飲み込み'},
  gold:{key:'size',text:'最初から少し大きい',short:'大きさ'},
  flame:{key:'speed',text:'歩くのが速い',short:'速さ'},
  bolt:{key:'gauge',text:'吸引ゲージがたまりやすい',short:'ゲージ'},
  void:{key:'swallow',text:'飲み込むのが速い',short:'飲み込み'},
  crown:{key:'coin',text:'もらえるコインが増える',short:'コイン'},
};
const clampLv=v=>Number.isFinite(+v)?Math.max(1,Math.min(MAX_LV,Math.floor(+v))):1;

/* the effect of skin id at level lv: {key, v} where v is the boost (.1 = +10%), or null */
export function effectFor(id,lv){
  if(typeof id!=='string'||!IDS.has(id))return null;
  const L=isTrophy(id)?MAX_LV:clampLv(lv);
  return {key:EFFECT[id].key,v:+(PER[isTrophy(id)?3:RARITY[id]]*L).toFixed(4)};
}
export const effectOf=(d,id)=>d&&Array.isArray(d.own)&&d.own.includes(id)?effectFor(id,d.lv&&has(d.lv,id)?d.lv[id]:1):null;

export const emptySkins=()=>({v:1,coins:0,own:[],eq:null,lv:{},stat:{wins:0,lidWins:0,maxEat:0}});

export function loadSkins(raw){
  let o;try{o=JSON.parse(raw)}catch(e){o=null}
  const d=emptySkins();
  if(!o||typeof o!=='object'||Array.isArray(o))return d;
  const n=v=>Number.isFinite(+v)&&+v>0?Math.floor(+v):0;
  d.coins=n(o.coins);
  if(Array.isArray(o.own))d.own=[...new Set(o.own.filter(id=>IDS.has(id)))];
  d.eq=d.own.includes(o.eq)?o.eq:null;
  const L=o.lv&&typeof o.lv==='object'?o.lv:{};
  for(const id of d.own)d.lv[id]=isTrophy(id)?MAX_LV:has(L,id)?clampLv(L[id]):1;
  const s=o.stat&&typeof o.stat==='object'?o.stat:{};
  d.stat={wins:n(s.wins),lidWins:n(s.lidWins),maxEat:n(s.maxEat)};
  return d;
}

/* stage: 10 + 10 per star; battle: 30 for 1st, 5 less per place, at least 5; +1 per 20 swallowed, up to +20 */
export function coinsFor({mode,rank=1,stars=0,eaten=0},fx){
  const base=mode==='stage'?10+10*stars:Math.max(5,30-5*(rank-1));
  const c=base+Math.min(20,Math.floor(eaten/20));
  return fx&&fx.key==='coin'?Math.round(c*(1+fx.v)):c;
}

/* roll the ★ first (60/30/10), then a skin of that ★. New: Lv1. Owned: +1 level up to Lv5. Already Lv5: 30 coins back */
export const allMax=d=>GACHA.every(s=>d.own.includes(s.id)&&d.lv&&d.lv[s.id]>=MAX_LV);
export function spin(d,r){
  if(d.coins<SPIN_COST||allMax(d))return null; // nothing left to get: don't take coins
  const v=r(),k=v<RATES[1]?1:v<RATES[1]+RATES[2]?2:3,pool=GACHA.filter(s=>RARITY[s.id]===k);
  const got=pool[Math.floor(r()*pool.length)%pool.length].id,lv={...(d.lv||{})};
  let coins=d.coins-SPIN_COST,kind,own=d.own;
  if(!own.includes(got)){kind='new';own=[...own,got];lv[got]=1}
  else if((lv[got]|0)<MAX_LV){kind='up';lv[got]=clampLv((lv[got]|0)+1)}
  else{kind='max';coins+=MAX_REFUND}
  return {got,kind,lv:lv[got],data:{...d,coins,own,lv}};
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
  const lv={...(d.lv||{})};for(const id of unlocked)lv[id]=MAX_LV;
  return {unlocked,data:{...d,stat:st,own:[...d.own,...unlocked],lv}};
}

export function equip(d,id){
  if(!d.own.includes(id))return {...d};
  return {...d,eq:d.eq===id?null:id};
}

/* a skin id from outside (save data, the network): only our own ids, never object built-ins like 'constructor' */
export const skinId=v=>typeof v==='string'&&SKINS.some(s=>s.id===v)?v:null;
