// 地下の街: what you swallowed is kept here and fills the plots of your own town.
// Pure logic (no three.js) so it can be tested with node.

export const PLOTS=[
  {id:'houses',name:'住宅街',need:{house:4,person:20,tree:6}},
  {id:'park',name:'公園',need:{tree:8,bush:8,bench:3}},
  {id:'shops',name:'商店街',need:{shop:3,person:15,car:6}},
  {id:'farm',name:'畑',need:{crop:30,hay:4,tractor:1}},
  {id:'symbol',name:'シンボル',need:{landmark:1}},
  {id:'ranch',name:'牧場',need:{cow:5,sheep:5,fence:10}},
  {id:'port',name:'港',need:{boat:2,container:6,crate:10}},
  {id:'fun',name:'遊園地',need:{carousel:1,cup:5,balloon:15}},
  {id:'city',name:'ビル街',need:{building:3,taxi:5}},
];
export const LANDMARKS=['tower','windmill','ship','wheel'];

const cleanCounts=c=>{const o={};if(c&&typeof c==='object'&&!Array.isArray(c))for(const [k,v] of Object.entries(c)){const n=Math.floor(+v);if(Number.isFinite(n)&&n>0)o[k]=n}return o};

export function emptyHome(){return {v:1,stock:{},seen:{}}}

export function loadHome(raw){
  let d=null;try{d=JSON.parse(raw)}catch(e){}
  if(!d||typeof d!=='object'||Array.isArray(d))return emptyHome();
  return {v:1,stock:cleanCounts(d.stock),seen:cleanCounts(d.seen)};
}

export function addStock(home,counts){
  const stock={...home.stock};
  for(const [k,n] of Object.entries(cleanCounts(counts)))stock[k]=(stock[k]||0)+n;
  return {...home,stock,seen:{...home.seen}};
}

/* hand the stock out plot by plot, each up to what it needs */
export function allocate(home){
  const left={...home.stock};
  left.landmark=LANDMARKS.reduce((a,t)=>a+(left[t]||0),0);
  return PLOTS.map(p=>{
    const have={};let done=true;
    for(const [t,n] of Object.entries(p.need)){const g=Math.min(n,left[t]||0);have[t]=g;left[t]=(left[t]||0)-g;if(g<n)done=false}
    return {id:p.id,name:p.name,need:p.need,have,done};
  });
}

export const residents=home=>home.stock.person||0;

export function pending(home){
  const o={};for(const [k,n] of Object.entries(home.stock)){const d=n-(home.seen[k]||0);if(d>0)o[k]=d}return o;
}
export const markSeen=home=>({...home,seen:{...home.stock}});

/* how many things sit in the warehouse because no plot has room for them */
export function storage(home){
  const total=Object.values(home.stock).reduce((a,n)=>a+n,0);
  const placed=allocate(home).reduce((a,p)=>a+Object.values(p.have).reduce((b,n)=>b+n,0),0);
  return total-placed;
}

/* names shown on the 自分の街 screen */
export const LABEL={house:'家',person:'人',tree:'木',bush:'しげみ',bench:'ベンチ',shop:'お店',car:'車',crop:'野菜',hay:'ほし草',tractor:'トラクター',
  landmark:'名所',cow:'牛',sheep:'羊',fence:'さく',boat:'船',container:'コンテナ',crate:'木箱',carousel:'回転木馬',cup:'カップ',
  balloon:'風船',building:'ビル',taxi:'タクシー'};
