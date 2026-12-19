// ドロップタウン — game engine (solo stage, CPU battle, P2P online battle)
import * as THREE from 'three';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {ITEMS,ICON_OF,NAME_OF,itemPool,rollItem,lidTarget} from './items.js';
import {SKINS,GACHA,SPIN_COST,RARITY,RATES,EFFECT,allMax,loadSkins,coinsFor,spin,record,equip,skinId,effectOf,effectFor} from './skins.js';

const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
$('load').remove();

/* ---------- seeded random (the city is identical on every device) ---------- */
let seedState=1;
const srand=s=>{seedState=(s>>>0)||1};
function rnd(){let t=seedState+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}

/* ---------- renderer / scene ---------- */
const ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,stencil:true});
ren.setPixelRatio(Math.min(devicePixelRatio||1,2));
const scene=new THREE.Scene();
const SKY=0xbfe3f2;
scene.background=new THREE.Color(SKY);
scene.fog=new THREE.Fog(SKY,90,230);
const cam=new THREE.PerspectiveCamera(50,1,0.1,500);
const hemi=new THREE.HemisphereLight(0xffffff,0x7d8f6a,2.2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff4e0,2.4);sun.position.set(-40,80,30);scene.add(sun);
function resize(){const w=innerWidth,h=innerHeight;ren.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?62:50;cam.updateProjectionMatrix()}
addEventListener('resize',resize);resize();

/* ---------- city dimensions ---------- */
const N=5,BS=18,RD=6,CELL=BS+RD,W=N*CELL+RD,H2=W/2;
const blockX=i=>-H2+RD+i*CELL;
const roadC=i=>-H2+RD/2+i*CELL;

/* ---------- geometry kit ---------- */
const MAT=new THREE.MeshLambertMaterial({vertexColors:true});
const GOLD=new THREE.MeshLambertMaterial({color:0xffc93c,emissive:0x6a4500});
const MAT_F=new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.28,depthWrite:false});
const MAT_E=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0xfff0c0,emissiveIntensity:.18});
const GOLD_F=new THREE.MeshLambertMaterial({color:0xffc93c,emissive:0x6a4500,transparent:true,opacity:.28,depthWrite:false});
/* item badges: drawn once per type, always visible (even behind buildings) */
const ICON={},BAD=new Set(['skull','weight']);
function iconMat(t){
  if(ICON[t])return ICON[t];
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),bad=BAD.has(t);
  g.beginPath();g.arc(64,64,56,0,7);g.fillStyle=bad?'#2b0f3f':'#ffffff';g.fill();
  g.lineWidth=9;g.strokeStyle=bad?'#ff2d55':{box:'#ffc400',magnet:'#3a86ff',dash:'#ffb300',clock:'#06d6a0',big:'#06d6a0'}[t];g.stroke();
  g.lineCap='butt';g.lineJoin='round';
  if(t==='box'){g.fillStyle='#ff9f1c';g.font='bold 84px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('？',64,70)}
  else if(t==='magnet'){g.lineWidth=20;g.strokeStyle='#e63946';g.beginPath();g.moveTo(40,40);g.lineTo(40,64);g.arc(64,64,24,Math.PI,0,true);g.lineTo(88,40);g.stroke();
    g.fillStyle='#adb5bd';g.fillRect(30,28,20,14);g.fillRect(78,28,20,14)}
  else if(t==='dash'){g.fillStyle='#ffc400';g.strokeStyle='#7a5200';g.lineWidth=4;g.beginPath();
    for(const [x,y] of[[74,16],[40,70],[61,70],[50,112],[90,52],[68,52],[82,16]])g.lineTo(x,y);g.closePath();g.fill();g.stroke()}
  else if(t==='clock'){g.beginPath();g.arc(64,64,34,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=6;g.strokeStyle='#1d1730';g.stroke();
    g.lineCap='round';g.beginPath();g.moveTo(64,64);g.lineTo(64,42);g.moveTo(64,64);g.lineTo(80,70);g.stroke();
    g.fillStyle='#06d6a0';g.font='bold 30px sans-serif';g.textAlign='center';g.fillText('+5',64,124-6)}
  else if(t==='big'){g.fillStyle='#06d6a0';g.beginPath();for(const [x,y] of[[64,18],[100,58],[78,58],[78,104],[50,104],[50,58],[28,58]])g.lineTo(x,y);g.closePath();g.fill()}
  else if(t==='weight'){g.fillStyle='#ff9f45';g.beginPath();g.arc(64,80,30,0,7);g.fill();g.lineWidth=10;g.strokeStyle='#ff9f45';g.beginPath();g.arc(64,44,16,Math.PI,0);g.stroke();
    g.fillStyle='#2b0f3f';g.font='bold 30px sans-serif';g.textAlign='center';g.fillText('重',64,92)}
  else if(bad){g.fillStyle='#ffffff';g.beginPath();g.arc(64,56,30,0,7);g.fill();g.beginPath();g.roundRect(46,70,36,22,6);g.fill();
    g.fillStyle='#2b0f3f';g.beginPath();g.arc(52,56,9,0,7);g.arc(76,56,9,0,7);g.fill();
    g.beginPath();g.moveTo(64,64);g.lineTo(59,73);g.lineTo(69,73);g.fill();g.fillRect(56,82,3,10);g.fillRect(63,82,3,10);g.fillRect(70,82,3,10)}
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  return ICON[t]=new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true,fog:false});
}
const col=new THREE.Color();
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Cy=(r,h,s=10,r2)=>new THREE.CylinderGeometry(r2??r,r,h,s),
      Co=(r,h,s=8)=>new THREE.ConeGeometry(r,h,s),Ic=r=>new THREE.IcosahedronGeometry(r,0),Sp=r=>new THREE.SphereGeometry(r,8,6);
const P=(g,c,x=0,y=0,z=0,o={})=>{if(o.rx)g.rotateX(o.rx);if(o.rz)g.rotateZ(o.rz);if(o.ry)g.rotateY(o.ry);g.translate(x,y,z);return [g,c]};
function build(parts){
  return mergeGeometries(parts.map(([g,c])=>{
    const n=g.index?g.toNonIndexed():g;n.deleteAttribute('uv');
    col.set(c);const k=n.attributes.position.count,a=new Float32Array(k*3);
    for(let i=0;i<k;i++){a[i*3]=col.r;a[i*3+1]=col.g;a[i*3+2]=col.b}
    n.setAttribute('color',new THREE.BufferAttribute(a,3));return n;
  }));
}
const SKIN=['#f1c7a0','#d9a273','#a8724a','#f6d5b8'],SHIRT=['#ff6b6b','#4d96ff','#ffd93d','#6bcb77','#9b5de5','#ff9f45','#ffffff'],
      CARC=['#ff4d4d','#3a86ff','#ffbe0b','#fdfdfd','#2b2d42','#06d6a0','#ff8fab'],WALL=['#f7d6a5','#f4a9a8','#a8d8ea','#fcefb4','#c3e6cb','#e4c1f9','#ffffff'],
      ROOF=['#d1495b','#3d5a80','#6d597a','#8d5524','#2a9d8f'],TWR=['#9ad1d4','#cdb4db','#eef4f0','#ffc8dd','#a2d2ff','#e9edc9'],
      LEAF=['#4caf50','#6bbf59','#3e9b4f','#8bc34a'];
const at=(a,v)=>a[v%a.length];
const _dc=new THREE.Color(),dk=(h,k=.72)=>'#'+_dc.set(h).multiplyScalar(k).getHexString(),To=(r,t)=>new THREE.TorusGeometry(r,t,6,32);
function legs(len,wid,h,c){const p=[];for(const sx of[-1,1])for(const sz of[-1,1])p.push(P(B(.12,h,.12),c,sx*len*.35,h/2,sz*wid*.3));return p}
function wheels(len,wid,r=.24){const p=[];for(const sx of[-1,1])for(const sz of[-1,1])p.push(P(Cy(r,.2,10),'#222',sx*len*.32,r,sz*wid*.5,{rx:Math.PI/2}));return p}
function floors(w,d,h,c){const p=[];for(let y=1.4;y<h-.6;y+=1.6)p.push(P(B(w+.06,.55,d+.06),c,0,y,0));return p}

const TYPES={
  cone:{v:1,size:.25,h:.55,f:()=>[P(Co(.2,.5),'#ff7b25',0,.25,0),P(Cy(.14,.08,8,.12),'#fff',0,.26,0),P(B(.42,.05,.42),'#ff7b25',0,.025,0)]},
  hydrant:{v:1,size:.25,h:.6,f:()=>[P(Cy(.14,.45),'#e63946',0,.22,0),P(Sp(.15),'#e63946',0,.47,0),P(Cy(.06,.4),'#e63946',0,.3,0,{rz:Math.PI/2})]},
  trash:{v:2,size:.3,h:.7,f:v=>[P(Cy(.24,.6,10,.27),at(['#2a9d8f','#6c757d'],v),0,.3,0),P(Cy(.29,.06),'#333',0,.62,0)]},
  person:{v:12,size:.3,h:1.1,f:v=>[P(B(.32,.32,.22),at(['#3d405b','#264653','#6d6875'],v),0,.16,0),P(Cy(.18,.48,8,.15),at(SHIRT,v),0,.56,0),P(Sp(.15),at(SKIN,v>>1),0,.94,0)]},
  bench:{v:1,size:.65,h:.8,f:()=>[P(B(1.3,.1,.42),'#b5651d',0,.42,0),P(B(1.3,.35,.08),'#b5651d',0,.68,-.18),P(B(.08,.42,.4),'#333',-.55,.21,0),P(B(.08,.42,.4),'#333',.55,.21,0)]},
  bush:{v:3,size:.6,h:.9,f:v=>[P(Ic(.55),at(LEAF,v),0,.45,0),P(Ic(.38),at(LEAF,v+1),.35,.35,.2)]},
  lamp:{v:1,size:.35,h:3.2,f:()=>[P(Cy(.07,3,6),'#4a4e69',0,1.5,0),P(B(.6,.14,.28),'#4a4e69',.22,3,0),P(B(.4,.06,.2),'#fff3b0',.27,2.92,0),P(Cy(.2,.12,8),'#4a4e69',0,.06,0)]},
  tree:{v:4,size:.95,h:3,f:v=>[P(Cy(.15,1.1,6),'#8d5524',0,.55,0),P(Ic(.95),at(LEAF,v),0,1.75,0),P(Ic(.62),at(LEAF,v+1),.15,2.45,.1)]},
  car:{v:7,size:1.1,h:1.3,f:v=>[P(B(2.1,.6,1.05),at(CARC,v),0,.5,0),P(B(1.15,.5,.95),at(CARC,v),-.1,1.05,0),P(B(1.18,.3,.98),'#9fd3f0',-.1,1.08,0),...wheels(2.1,1.05)]},
  taxi:{v:1,size:1.1,h:1.4,f:()=>[P(B(2.1,.6,1.05),'#ffd000',0,.5,0),P(B(1.15,.5,.95),'#ffd000',-.1,1.05,0),P(B(1.18,.3,.98),'#9fd3f0',-.1,1.08,0),P(B(.5,.18,.3),'#222',-.1,1.38,0),...wheels(2.1,1.05)]},
  bus:{v:2,size:2.4,h:2.1,f:v=>[P(B(4.8,1.5,1.4),at(['#ffb703','#06aed5'],v),0,1.05,0),P(B(4.6,.45,1.43),'#1d3557',0,1.4,0),P(B(4.82,.12,1.42),'#fff',0,.45,0),...wheels(4.8,1.4,.3)]},
  house:{v:6,size:2.1,h:3.7,f:v=>[P(B(3,2.1,3),at(WALL,v),0,1.05,0),P(Co(2.35,1.5,4),at(ROOF,v),0,2.85,0,{ry:Math.PI/4}),P(B(.7,1.1,.06),'#6d4c41',0,.55,1.51),P(B(.6,.6,.06),'#9fd3f0',-.85,1.3,1.51),P(B(.6,.6,.06),'#9fd3f0',.85,1.3,1.51),P(B(.4,.9,.4),'#7f5539',.8,3.1,-.4)]},
  shop:{v:5,size:3.1,h:3.6,f:v=>[P(B(5,3.2,4),at(WALL,v+2),0,1.6,0),P(B(5.2,.25,4.2),'#ffffff',0,3.3,0),P(B(4.6,.15,1),at(ROOF,v),0,2.3,2.4,{rx:.35}),P(B(3.6,1.3,.06),'#9fd3f0',0,1.1,2.01),P(B(2.4,.55,.15),at(CARC,v),0,2.9,2.05)]},
  building:{v:6,size:4.2,h:0,f:v=>{const h=7+(v%3)*3.2,c=at(TWR,v);return [P(B(6,h,6),c,0,h/2,0),...floors(6,6,h,'#5c7c99'),P(B(6.3,.4,6.3),'#ffffff',0,h+.2,0),P(B(1.6,1.2,1.6),'#adb5bd',1.2,h+.9,-1)]}},
  tower:{v:2,size:5.7,h:0,f:v=>{const h=26+v*6,c=at(['#a2d2ff','#cdb4db'],v);return [P(B(8,h,8),c,0,h/2,0),...floors(8,8,h,'#4f6d8a'),P(B(6,3,6),'#ffffff',0,h+1.5,0),P(Cy(.15,5,6),'#e63946',0,h+5.5,0)]}},
  // farm
  crop:{v:2,size:.3,h:.6,f:v=>v?[P(Sp(.3),'#ff8c1a',0,.27,0),P(Cy(.04,.18,5),'#5a8f29',0,.6,0)]:[P(Ic(.3),'#7cc85a',0,.26,0),P(Ic(.2),'#c6ef9f',0,.4,0)]},
  chick:{v:1,size:.22,h:.55,f:()=>[P(Sp(.18),'#ffffff',0,.2,0),P(Sp(.11),'#ffffff',.12,.4,0),P(B(.09,.05,.06),'#ff9f1c',.25,.4,0),P(B(.05,.09,.03),'#e63946',.12,.53,0)]},
  sheep:{v:1,size:.5,h:.95,f:()=>[P(Ic(.42),'#f5f3ee',0,.55,0),P(Ic(.3),'#ffffff',-.2,.72,0),P(B(.26,.28,.24),'#2b2d42',.45,.66,0),...legs(.5,.4,.32,'#2b2d42')]},
  cow:{v:2,size:.8,h:1.5,f:v=>{const c=at(['#ffffff','#a0522d'],v);return[P(B(1.4,.7,.72),c,0,.88,0),P(B(.46,.5,.74),'#2b2d42',-.25,.92,0),P(B(.44,.44,.42),c,.86,1.1,0),P(B(.14,.2,.44),'#ffb4a2',1.1,1,0),P(B(.08,.16,.08),'#f1f3f5',.86,1.38,.16),P(B(.08,.16,.08),'#f1f3f5',.86,1.38,-.16),...legs(1.4,.72,.55,'#2b2d42')]}},
  hay:{v:1,size:.6,h:1,f:()=>[P(Cy(.5,1,12),'#e9c46a',0,.5,0,{rx:Math.PI/2}),P(Cy(.32,1.02,12),'#c99a4b',0,.5,0,{rx:Math.PI/2})]},
  fence:{v:1,size:.45,h:.85,f:()=>[P(B(.14,.85,.14),'#8d5524',-.45,.42,0),P(B(.14,.85,.14),'#8d5524',.45,.42,0),P(B(1.1,.12,.08),'#deb887',0,.6,0),P(B(1.1,.12,.08),'#deb887',0,.32,0)]},
  tractor:{v:2,size:1.2,h:1.9,f:v=>{const c=at(['#2a9d48','#d62828'],v),p=[P(B(1.3,.6,.9),c,.35,.75,0),P(B(.8,.9,.95),c,-.4,1.25,0),P(B(.82,.45,.97),'#9fd3f0',-.4,1.45,0),P(Cy(.06,.5,5),'#333',.7,1.3,.25)];
    for(const s of[-1,1])p.push(P(Cy(.55,.3,12),'#222',-.45,.55,s*.6,{rx:Math.PI/2}),P(Cy(.32,.25,10),'#222',.7,.32,s*.5,{rx:Math.PI/2}));return p}},
  truck:{v:4,size:1.4,h:1.6,f:v=>{const c=at(CARC,v);return[P(B(1,1.1,1.2),c,.95,.85,0),P(B(.5,.5,1.22),'#9fd3f0',1.2,1.05,0),P(B(1.8,.25,1.2),'#495057',-.45,.55,0),P(B(1.8,.6,.08),c,-.45,.9,.58),P(B(1.8,.6,.08),c,-.45,.9,-.58),P(B(.08,.6,1.2),c,-1.33,.9,0),...wheels(2.6,1.2,.3)]}},
  barn:{v:2,size:3.2,h:0,f:v=>{const c=at(['#c0392b','#9a4a2f'],v);return[P(B(4.4,3,3.8),c,0,1.5,0),P(Co(3.4,2.2,4),'#5c1f1a',0,4.1,0,{ry:Math.PI/4}),P(B(1.8,2.1,.06),'#ffffff',0,1.05,1.91),P(B(1.5,1.8,.08),c,0,1.05,1.93),P(B(.15,2.2,.1),'#ffffff',0,1.05,1.97,{rz:.7}),P(B(.15,2.2,.1),'#ffffff',0,1.05,1.97,{rz:-.7})]}},
  silo:{v:1,size:1.5,h:0,f:()=>[P(Cy(1.3,6.5,14),'#cfd4da',0,3.25,0),P(Sp(1.3),'#8d99ae',0,6.5,0),...[1.5,3,4.5].map(y=>P(Cy(1.34,.15,14),'#8d99ae',0,y,0))]},
  windmill:{v:1,size:4.4,h:0,f:()=>{const p=[P(Cy(2.8,10,8,1.7),'#f1ece2',0,5,0),P(Co(2.2,2.4,8),'#c0392b',0,11.2,0),P(B(1,1.8,.1),'#6d4c41',0,.9,2.74),P(Cy(.35,1,8),'#6d4c41',0,9.6,1.9,{rx:Math.PI/2})];
    for(let k=0;k<4;k++)p.push(P(B(1.1,5.6,.12).translate(.35,3.1,0),'#fdfdfd',0,9.6,2.45,{rz:k*Math.PI/2+.5}));return p}},
  // harbour
  crate:{v:1,size:.3,h:.5,f:()=>[P(B(.56,.48,.56),'#c68642',0,.24,0),P(B(.6,.08,.6),'#8d5524',0,.42,0),P(B(.6,.08,.6),'#8d5524',0,.06,0)]},
  barrel:{v:2,size:.3,h:.65,f:v=>{const c=at(['#8d5524','#2a6f97'],v);return[P(Cy(.26,.62,10),c,0,.31,0),P(Cy(.27,.06,10),'#495057',0,.14,0),P(Cy(.27,.06,10),'#495057',0,.48,0)]}},
  buoy:{v:1,size:.3,h:.9,f:()=>[P(Cy(.3,.35,10,.22),'#e63946',0,.18,0),P(Cy(.08,.4,6),'#f1f3f5',0,.55,0),P(Sp(.1),'#ffd166',0,.8,0)]},
  forklift:{v:1,size:.8,h:1.9,f:()=>[P(B(1.1,.6,.8),'#ffb703',0,.5,0),P(B(.7,1.1,.8),'#ffb703',-.15,1.15,0),P(B(.72,.5,.82),'#9fd3f0',-.15,1.35,0),P(B(.08,1.8,.6),'#495057',.6,.9,0),P(B(.6,.05,.5),'#495057',.9,.2,0),...wheels(1.1,.8,.2)]},
  container:{v:5,size:2.3,h:2.5,f:v=>{const c=at(['#e63946','#3a86ff','#f4a261','#2a9d8f','#ffbe0b'],v),d=dk(c),p=[P(B(5,2.4,2.3),c,0,1.2,0),P(B(5.04,.14,2.34),d,0,2.35,0)];
    for(let k=-2;k<=2;k++)p.push(P(B(.12,2.1,2.36),d,k*1.1,1.15,0));return p}},
  boat:{v:3,size:1.8,h:2.2,f:v=>{const c=at(['#ffffff','#e63946','#3a86ff'],v);return[P(B(3,.7,1.3),c,0,.35,0),P(Cy(.75,.7,3),c,1.5,.35,0,{ry:Math.PI/2}),P(B(3.02,.12,1.32),dk(c,.6),0,.58,0),P(B(1,.8,1),'#f1f3f5',-.5,1.1,0),P(B(1.02,.3,1.02),'#9fd3f0',-.5,1.2,0),P(Cy(.05,1.4,5),'#495057',.4,1.4,0)]}},
  ship:{v:1,size:5.4,h:0,f:()=>[P(B(9,2.4,4),'#1d3557',0,1.2,0),P(Cy(2.3,2.4,3),'#1d3557',4.5,1.2,0,{ry:Math.PI/2}),P(B(9.02,.5,4.02),'#c1121f',0,.25,0),
    P(B(3,2.2,3.2),'#ffffff',-2.6,3.5,0),P(B(3.02,.5,3.22),'#9fd3f0',-2.6,4,0),P(B(2,1.2,2.6),'#ffffff',-2.9,5.2,0),P(Cy(.6,1.8,10),'#e63946',-3.2,6.6,0),
    P(B(1.6,1.1,1.8),'#ffbe0b',.6,2.95,-.95),P(B(1.6,1.1,1.8),'#2a9d8f',.6,2.95,.95),P(B(1.6,1.1,1.8),'#e63946',2.4,2.95,-.95),P(B(1.6,1.1,1.8),'#3a86ff',2.4,2.95,.95)]},
  crane:{v:1,size:3.4,h:0,f:()=>{const c='#ffb703',p=[];for(const sx of[-1,1])for(const sz of[-1,1])p.push(P(B(.4,11,.4),c,sx*2,5.5,sz*1.4));
    p.push(P(B(4.4,.5,.5),c,0,10.8,1.4),P(B(4.4,.5,.5),c,0,10.8,-1.4),P(B(.5,.5,3.2),c,-2,4,0),P(B(.5,.5,3.2),c,2,4,0),P(B(.8,.6,9),c,0,11.4,2),P(B(1.4,1.2,1.4),'#e63946',0,10,1.6),P(B(1.42,.5,1.42),'#9fd3f0',0,10.2,1.6),P(Cy(.04,4,4),'#333',0,9.1,5.5),P(B(1,.3,.6),'#495057',0,7.1,5.5));return p}},
  warehouse:{v:3,size:4,h:0,f:v=>{const c=at(['#8ecae6','#adb5bd','#e9c46a'],v);return[P(B(7,4.2,5.6),c,0,2.1,0),P(B(7.3,.3,5.9),dk(c),0,4.35,0),P(B(2.6,2.8,.08),'#495057',0,1.4,2.81),P(B(3,.6,.1),'#ffffff',0,3.5,2.82),P(B(1,.6,.08),'#9fd3f0',-2.5,3,2.81),P(B(1,.6,.08),'#9fd3f0',2.5,3,2.81)]}},
  lighthouse:{v:1,size:2.4,h:0,f:()=>[P(Cy(2.2,1,12),'#8d99ae',0,.5,0),P(Cy(1.7,11,12,1.1),'#ffffff',0,6.5,0),P(Cy(1.65,1.4,12,1.55),'#e63946',0,3.5,0),P(Cy(1.4,1.4,12,1.33),'#e63946',0,7.5,0),P(Cy(1.4,.3,12),'#1d3557',0,12.1,0),P(Cy(.9,1.4,10),'#fff3b0',0,12.9,0),P(Co(1.2,1.2,10),'#e63946',0,14.2,0)]},
  // amusement park
  balloon:{v:5,size:.3,h:2.1,f:v=>[P(Cy(.015,1.5,3),'#f1f3f5',0,.75,0),P(Sp(.32),at(['#ff4d8d','#ffbe0b','#3a86ff','#06d6a0','#9b5de5'],v),0,1.75,0),P(Cy(.12,.08,6),'#495057',0,.04,0)]},
  popcorn:{v:2,size:1,h:2.4,f:v=>{const c=at(['#e63946','#3a86ff'],v);return[P(B(1.5,.9,.9),c,0,.6,0),P(B(1.52,.15,.92),'#ffffff',0,.75,0),P(B(1.2,.8,.7),'#fff3b0',0,1.45,0),P(B(1.7,.12,1.1),c,0,2.25,0),P(B(.08,1.2,.08),'#ffffff',-.7,1.6,.4),P(B(.08,1.2,.08),'#ffffff',.7,1.6,.4),...wheels(1.5,.9,.22)]}},
  booth:{v:1,size:1.1,h:2.9,f:()=>[P(B(1.8,2,1.6),'#ffd6e8',0,1,0),P(B(1,.7,.06),'#9fd3f0',0,1.3,.81),P(Co(1.5,.9,4),'#ff4d8d',0,2.45,0,{ry:Math.PI/4}),P(B(1.2,.35,.08),'#ffbe0b',0,1.85,.82)]},
  cup:{v:4,size:.9,h:1.3,f:v=>{const c=at(['#ff8fab','#a2d2ff','#ffd166','#b9fbc0'],v);return[P(Cy(1,.14,14),'#ffffff',0,.07,0),P(Cy(.55,.85,12,.9),c,0,.6,0),P(Cy(.8,.06,12),'#ffffff',0,1.04,0),P(B(.14,.4,.14),c,.95,.65,0)]}},
  carousel:{v:1,size:3.4,h:0,f:()=>{const p=[P(Cy(3.3,.5,16),'#ffd6e8',0,.25,0),P(Cy(.3,3.6,8),'#ffbe0b',0,2.3,0),P(Co(3.8,1.8,16),'#ff4d8d',0,4.6,0),P(Cy(3.8,.3,16),'#ffffff',0,3.75,0),P(Sp(.3),'#ffbe0b',0,5.6,0)];
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2,x=Math.cos(a)*2.3,z=Math.sin(a)*2.3;p.push(P(Cy(.05,3.2,4),'#f1f3f5',x,2.1,z),P(B(.9,.5,.3),at(['#ffffff','#a2d2ff','#ffd166'],k),x,1.5,z,{ry:-a-Math.PI/2}))}return p}},
  fountain:{v:1,size:1.6,h:2.2,f:()=>[P(Cy(1.6,.5,14),'#ced4da',0,.25,0),P(Cy(1.4,.08,14),'#7cc6fe',0,.48,0),P(Cy(.25,1.4,8),'#ced4da',0,1,0),P(Cy(.7,.2,12,.8),'#ced4da',0,1.7,0),P(Cy(.18,.6,8,.05),'#bde0fe',0,2.1,0)]},
  wheel:{v:1,size:6,h:0,f:()=>{const R=6.5,Y=8,p=[P(To(R,.22),'#ff4d8d',0,Y,.4),P(To(R,.22),'#ff4d8d',0,Y,-.4),P(Cy(.5,1.2,10),'#ffbe0b',0,Y,0,{rx:Math.PI/2}),P(B(6,.4,3.4),'#ced4da',0,.2,0)];
    for(const sx of[-1,1])for(const sz of[-1,1])p.push(P(B(.4,9.2,.4),'#adb5bd',sx*2.3,Y/2,sz*1.1,{rz:sx*.52}));
    for(let k=0;k<4;k++)p.push(P(B(.15,R*2,.15),'#ffffff',0,Y,0,{rz:k*Math.PI/4}));
    for(let k=0;k<8;k++){const a=k/8*Math.PI*2,x=Math.cos(a)*R,y=Y+Math.sin(a)*R;p.push(P(B(1,1,1),at(['#ffbe0b','#3a86ff','#06d6a0','#9b5de5'],k),x,y-.7,0),P(B(1.02,.35,1.02),'#9fd3f0',x,y-.6,0))}return p}},
  // gimmick items
  clock:{v:1,size:.45,h:1.2,item:1,f:()=>[P(Cy(.42,.14,20),'#ffffff',0,.6,0,{rx:Math.PI/2}),P(Cy(.48,.1,20),'#ff4d4d',0,.6,-.05,{rx:Math.PI/2}),P(B(.06,.3,.05),'#222',0,.72,.09),P(B(.24,.06,.05),'#222',.1,.6,.09),P(Sp(.09),'#ff4d4d',0,1.08,0)]},
  magnet:{v:1,size:.45,h:1.2,item:1,f:()=>[P(B(.24,.6,.24),'#e63946',-.27,.65,0),P(B(.24,.6,.24),'#3a86ff',.27,.65,0),P(B(.78,.24,.24),'#adb5bd',0,1.05,0),P(B(.25,.16,.25),'#f1f3f5',-.27,.3,0),P(B(.25,.16,.25),'#f1f3f5',.27,.3,0)]},
  dash:{v:1,size:.45,h:1.2,item:1,f:()=>[P(B(.2,.55,.16),'#ffd000',.1,.95,0,{rz:-.45}),P(B(.2,.55,.16),'#ffd000',-.1,.42,0,{rz:-.45}),P(B(.42,.14,.16),'#ffb300',0,.68,0)]},
  big:{v:1,size:.45,h:1.2,item:1,f:()=>[P(B(.7,.7,.7),'#06d6a0',0,.45,0),P(Co(.32,.4,4),'#ffffff',0,1.05,0,{ry:Math.PI/4}),P(B(.18,.3,.18),'#ffffff',0,.7,.3)]},
  weight:{v:1,size:.45,h:1,item:1,f:()=>[P(Sp(.42),'#3d405b',0,.42,0),P(To(.2,.07),'#3d405b',0,.92,0),P(B(.5,.1,.1),'#ff7b25',0,.42,.4)]},
  ufo:{v:1,size:1,h:1.1,boss:1,f:()=>[P(Cy(1,.22,24,.55),'#b8c0cc',0,.42,0),P(Cy(.55,.12,24,1),'#7d8597',0,.62,0),P(Sp(.45),'#8fe3ff',0,.72,0),
    ...[0,1,2,3,4,5,6,7].map(i=>P(Sp(.09),i%2?'#ffd60a':'#ff4d6d',Math.cos(i*.785)*.82,.42,Math.sin(i*.785)*.82)),P(Cy(.25,.3,10),'#5c677d',0,.15,0)]},
  robot:{v:1,size:1,h:2.6,boss:1,f:()=>[P(B(.3,.9,.34),'#5c677d',-.28,.45,0),P(B(.3,.9,.34),'#5c677d',.28,.45,0),P(B(1.1,.95,.7),'#e63946',0,1.38,0),
    P(B(.5,.3,.06),'#ffd60a',0,1.5,.36),P(B(.24,.85,.24),'#adb5bd',-.72,1.35,0),P(B(.24,.85,.24),'#adb5bd',.72,1.35,0),P(B(.62,.5,.55),'#adb5bd',0,2.12,0),
    P(B(.42,.12,.06),'#8fe3ff',0,2.16,.28),P(Cy(.03,.35,6),'#333',0,2.5,0),P(Sp(.07),'#ff4d6d',0,2.7,0)]},
  box:{v:1,size:.45,h:1.2,item:1,f:()=>[P(B(.8,.8,.8),'#ffc400',0,.45,0),P(B(.84,.12,.84),'#ff9f1c',0,.86,0),P(B(.84,.12,.84),'#ff9f1c',0,.06,0)]},
  skull:{v:1,size:.45,h:1.1,item:1,f:()=>[P(B(.8,.8,.8),'#4a1a7a',0,.45,0),P(Sp(.27),'#ffffff',0,.5,.33),P(B(.1,.1,.08),'#111',-.1,.55,.6),P(B(.1,.1,.08),'#111',.1,.55,.6),P(B(.16,.06,.06),'#111',0,.38,.6)]},
};
const geoCache={};
function geoFor(t,v){const k=t+v;if(!geoCache[k]){const g=build(TYPES[t].f(v));g.computeBoundingBox();geoCache[k]=g}return geoCache[k]}

/* ---------- ground (stencil-cut by the holes) ---------- */
const gc=document.createElement('canvas');gc.width=gc.height=2048;
const gx=gc.getContext('2d'),S=2048/W,px=x=>(x+H2)*S;
const gtex=new THREE.CanvasTexture(gc);gtex.colorSpace=THREE.SRGBColorSpace;gtex.anisotropy=ren.capabilities.getMaxAnisotropy();
const stencilCut={stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilFail:THREE.KeepStencilOp,stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.KeepStencilOp};
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(W,W).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:gtex,...stencilCut})));
const outerMat=new THREE.MeshLambertMaterial({color:0x9ccf7e,...stencilCut});{const outer=new THREE.Mesh(new THREE.PlaneGeometry(900,900).rotateX(-Math.PI/2),outerMat);outer.position.y=-.03;scene.add(outer)}
/* ---------- maps ---------- */
const THEMES={
  town:{name:'街',light:'day',road:'#5b6273',line:'#f4efe2',walk:'#ece6da',curb:'#c9c3b8',zebra:1,outer:'#9ccf7e',
    blocks:[['park',.24],['houses',.34],['shops',.22],['downtown',.2]],special:[['tower',2]],carRate:.42,car:()=>{const r=rnd();return r<.07?'bus':r<.19?'taxi':'car'}},
  dusk:{name:'夕やけ大都会',light:'dusk',road:'#4a4f5e',line:'#ffd9a0',walk:'#e3d9cc',curb:'#b9ada0',zebra:1,outer:'#86a86a',
    blocks:[['park',.12],['shops',.3],['downtown',.58]],special:[['tower',4]],carRate:.55,car:()=>{const r=rnd();return r<.08?'bus':r<.45?'taxi':'car'}},
  farm:{name:'農場',light:'day',road:'#b9925f',line:null,walk:'#d8c79a',curb:'#a98552',zebra:0,outer:'#8fcf6a',
    blocks:[['field',.34],['pasture',.3],['barnyard',.18],['woods',.18]],special:[['mill',1]],carRate:.18,car:()=>rnd()<.6?'tractor':'truck'},
  port:{name:'港町',light:'day',road:'#4f5666',line:'#ffd166',walk:'#d6d0c4',curb:'#9aa0a6',zebra:0,outer:'#3f8fd6',
    blocks:[['water',.28],['dock',.32],['warehouse',.2],['houses',.2]],special:[['ship',1],['lighthouse',1]],carRate:.34,car:()=>{const r=rnd();return r<.45?'truck':r<.6?'forklift':'car'}},
  park:{name:'遊園地',light:'day',road:'#f0d9ac',line:'#ffffff',walk:'#fff3dc',curb:'#e2c38e',zebra:0,outer:'#8fd46e',
    blocks:[['rides',.4],['stalls',.32],['garden',.28]],special:[['wheel',1]],carRate:0},
};
const MAPK=Object.keys(THEMES);
const LIGHTS={day:{sky:0xbfe3f2,hs:0xffffff,hg:0x7d8f6a,hi:2.2,sc:0xfff4e0,si:2.4,sp:[-40,80,30]},
  dusk:{sky:0xf6b08e,hs:0xffe6d2,hg:0x6a5872,hi:1.9,sc:0xffb07a,si:2.4,sp:[-70,42,40]}};
let TH=THEMES.town,mapKey='town';
function applyTheme(){const L=LIGHTS[TH.light];scene.background.set(L.sky);scene.fog.color.set(L.sky);hemi.color.set(L.hs);hemi.groundColor.set(L.hg);hemi.intensity=L.hi;
  sun.color.set(L.sc);sun.intensity=L.si;sun.position.set(...L.sp);outerMat.color.set(TH.outer);document.body.style.background='#'+scene.background.getHexString()}
const BLK={park:'#86cf6d',houses:'#a9dc8c',shops:'#e7e0d2',downtown:'#d8d2c6',tower:'#cfc9bd',field:'#9a7448',pasture:'#9bd66f',barnyard:'#cdb98a',woods:'#5fae55',mill:'#a9dc8c',
  water:'#3f8fd6',ship:'#3f8fd6',dock:'#b9b4ab',warehouse:'#c9c3b8',lighthouse:'#a7a39a',rides:'#ffd6e8',stalls:'#fff1c1',garden:'#9be08a',wheel:'#d9c8ff'};
function drawGround(blocks){
  gx.fillStyle=TH.road;gx.fillRect(0,0,2048,2048);
  if(TH.line){gx.strokeStyle=TH.line;gx.lineWidth=S*.22;gx.setLineDash([S*1.6,S*1.4]);
    for(let i=0;i<=N;i++){const c=px(roadC(i));gx.beginPath();gx.moveTo(0,c);gx.lineTo(2048,c);gx.moveTo(c,0);gx.lineTo(c,2048);gx.stroke()}
    gx.setLineDash([])}
  for(const b of blocks){
    const x=px(b.x),z=px(b.z),s=BS*S,i0=S*1.8,w=s-2*i0;
    gx.fillStyle=TH.curb;gx.fillRect(x-S*.15,z-S*.15,s+S*.3,s+S*.3);
    gx.fillStyle=TH.walk;gx.fillRect(x,z,s,s);
    gx.fillStyle=BLK[b.type];gx.fillRect(x+i0,z+i0,w,w);
    if(b.type==='park'||b.type==='garden'){gx.strokeStyle='#e8dcb8';gx.lineWidth=S*1.1;gx.beginPath();gx.moveTo(x+i0,z+s/2);gx.quadraticCurveTo(x+s/2,z+s*.2,x+s-i0,z+s/2);gx.stroke()}
    else if(b.type==='field'){gx.fillStyle='#7a5a36';for(let j=0;j<6;j++)gx.fillRect(x+i0+S*.3,px(b.z+2.6+j*2.6)-S*.55,w-S*.6,S*1.1)}
    else if(b.type==='water'||b.type==='ship'){gx.strokeStyle='rgba(255,255,255,.35)';gx.lineWidth=S*.25;
      for(let k=0;k<14;k++){const wx=x+i0+S*1+rnd()*(w-S*3),wz=z+i0+S*1+rnd()*(w-S*2);gx.beginPath();gx.moveTo(wx,wz);gx.quadraticCurveTo(wx+S*.6,wz-S*.5,wx+S*1.2,wz);gx.stroke()}}
    else if(b.type==='dock'){gx.strokeStyle='#e9c46a';gx.lineWidth=S*.2;gx.strokeRect(x+i0+S*.6,z+i0+S*.6,w-S*1.2,w-S*1.2)}
    else if(b.type==='rides'||b.type==='wheel'){gx.strokeStyle='rgba(255,255,255,.6)';gx.lineWidth=S*.4;gx.beginPath();gx.arc(x+s/2,z+s/2,w*.38,0,7);gx.stroke()}
  }
  if(TH.zebra){gx.fillStyle='rgba(244,239,226,.9)';
    for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const cx=px(roadC(i)),cz=px(roadC(j));
      for(let k=-2;k<=2;k++){gx.fillRect(cx+k*S*1.1-S*.35,cz-RD/2*S-S*1.6,S*.7,S*1.4);gx.fillRect(cx+k*S*1.1-S*.35,cz+RD/2*S+S*.2,S*.7,S*1.4)}}}
  gtex.needsUpdate=true;
}

/* ---------- objects: spec[id] is the blueprint, live has what stands now ---------- */
let spec=[],live=new Map(),objs=[],totalV=0,rules=null;
const valOf=s=>TYPES[s.t].item?0:(s.sz||TYPES[s.t].size)**1.5*(s.gold?4:1);
function addSpec(t,x,z,ry,v){
  const T=TYPES[t];if(ry==null)ry=rnd()*6.28;if(v==null)v=rnd()*T.v|0;
  const gold=!T.item&&rules.gold&&rnd()<.035;
  const id=spec.length;spec.push({t,x,z,ry,v,gold});totalV+=valOf(spec[id]);spawnObj(id);return id;
}
function spawnObj(id,pop){
  const s=spec[id],T=TYPES[s.t],g=geoFor(s.t,s.v),size=s.sz||T.size,k=size/T.size; // a boss is a scaled-up model
  const m=new THREE.Mesh(g,s.gold?GOLD:MAT);m.position.set(s.x,0,s.z);m.rotation.y=s.ry;m.scale.setScalar(k);scene.add(m);
  const o={id,m,t:s.t,item:!!T.item,boss:!!T.boss,k,size,hh:(T.h||g.boundingBox.max.y)*k,x:s.x,z:s.z,y:0,st:0,vy:0,tilt:0,ax:null,h:null,grow:1,
    a:size*size*(s.gold?4:1),val:valOf(s),gold:s.gold};
  o.qy=m.quaternion.clone();o.tip=0;o.tipH=null;
  if(T.item){const sp=new THREE.Sprite(iconMat(s.t));sp.position.y=2.4;sp.renderOrder=10;m.add(sp);o.icon=sp}
  if(pop){o.grow=0;m.scale.setScalar(.01*k)}
  objs.push(o);live.set(id,o);return o;
}
function scatter(list,b,inset,tries,fn){
  for(let n=0;n<tries;n++){const [t,s]=fn();const x=b.x+inset+s+rnd()*(BS-2*inset-2*s),z=b.z+inset+s+rnd()*(BS-2*inset-2*s);
    if(list.every(p=>Math.hypot(p[0]-x,p[1]-z)>p[2]+s+.25)){list.push([x,z,s]);addSpec(t,x,z)}}
}
function pickW(list){let r=rnd();for(const [t,w] of list){if((r-=w)<0)return t}return list[list.length-1][0]}
function edgeItem(b,x,z,e,n){
  const ry=[Math.PI/2,Math.PI,-Math.PI/2,0][e],k=mapKey;
  if(k==='farm'){const r=rnd();if(r<.55)addSpec('fence',x,z,e%2?Math.PI/2:0);else if(r<.82)addSpec('chick',x,z);else if(r<.9)addSpec('bush',x,z);return}
  if(n%3===0){if(b.type!=='water'&&b.type!=='ship')addSpec('lamp',x,z,ry);return}
  const r=rnd(),j=()=>(rnd()-.5)*.6;
  if(k==='port'){if(b.type==='water'||b.type==='ship'){if(r<.35)addSpec(r<.2?'crate':'barrel',x,z);return}
    if(r<.22)addSpec('crate',x,z);else if(r<.4)addSpec('barrel',x,z);else if(r<.65)addSpec('person',x+j(),z+j());else if(r<.7)addSpec('cone',x,z)}
  else if(k==='park'){if(r<.32)addSpec('person',x+j(),z+j());else if(r<.6)addSpec('balloon',x,z);else if(r<.66)addSpec('trash',x,z);else if(r<.8)addSpec('bush',x,z)}
  else{if(r<.38)addSpec('person',x+j(),z+j());else if(r<.44)addSpec('hydrant',x,z);else if(r<.52)addSpec('trash',x,z);else if(r<.57)addSpec('cone',x,z);
    else if(r<.66&&b.type!=='downtown')addSpec('tree',x,z)}
}
function fillBlock(b){
  const cx=b.x+BS/2,cz=b.z+BS/2,L=[],A=(t,x,z,r,ry)=>{addSpec(t,x,z,ry);L.push([x,z,r])},sc=(n,inset,fn)=>scatter(L,b,inset,n,fn);
  switch(b.type){
  case 'park':A('bench',cx-3,cz+.2,.8,0);A('bench',cx+3,cz-.6,.8,0);sc(40,2.2,()=>{const r=rnd();return r<.35?['tree',1]:r<.6?['bush',.6]:r<.9?['person',.3]:['trash',.3]});break;
  case 'houses':for(const sx of[-1,1])for(const sz of[-1,1])A('house',cx+sx*3.6,cz+sz*3.6,2.2,[0,Math.PI/2,Math.PI,-Math.PI/2][rnd()*4|0]);
    sc(22,2,()=>{const r=rnd();return r<.4?['bush',.6]:r<.6?['tree',1]:r<.85?['person',.3]:['car',1.1]});break;
  case 'shops':A('shop',cx-3.6,cz-3,3.2,0);A('shop',cx+3.6,cz-3,3.2,0);A('bench',cx,cz+4.5,.8,0);
    sc(26,2,()=>{const r=rnd();return r<.65?['person',.3]:r<.8?['trash',.3]:['bush',.6]});break;
  case 'downtown':A('building',cx,cz,4.4,0);sc(18,1.9,()=>rnd()<.8?['person',.3]:['cone',.3]);break;
  case 'tower':A('tower',cx,cz,5.9,0);sc(14,1.8,()=>['person',.3]);break;
  case 'field':{const v=rnd()*2|0;for(let i=0;i<6;i++)for(let j=0;j<6;j++)addSpec('crop',b.x+2.6+i*2.6,b.z+2.6+j*2.6,null,v);break}
  case 'pasture':sc(6,2,()=>['cow',.9]);sc(10,2,()=>['sheep',.55]);sc(3,2,()=>['hay',.65]);sc(8,2,()=>['chick',.25]);break;
  case 'barnyard':A('barn',cx-3,cz-2.6,3.4,0);A('silo',cx+4.3,cz-4,1.6,0);A('tractor',cx+3.5,cz+3.6,1.3);sc(12,2,()=>rnd()<.6?['chick',.25]:['hay',.65]);break;
  case 'woods':sc(32,2,()=>{const r=rnd();return r<.6?['tree',1]:r<.85?['bush',.6]:['person',.3]});break;
  case 'mill':A('windmill',cx,cz,4.6,0);sc(16,2,()=>rnd()<.6?['sheep',.55]:['bush',.6]);break;
  case 'water':sc(5,2.4,()=>['boat',1.9]);sc(6,2.2,()=>['buoy',.3]);break;
  case 'ship':A('ship',cx,cz,5.6,0);sc(6,2.2,()=>['buoy',.3]);break;
  case 'dock':{const rows=rnd()<.55?[-4.6,-1.6]:[-4.6,-1.6,3.8];for(const z of rows)for(const sx of[-3.3,3.3])A('container',cx+sx,cz+z,2.6,0);
    if(rows.length===2)A('crane',cx,cz+3.6,3.4,0);
    sc(14,2,()=>{const r=rnd();return r<.4?['crate',.3]:r<.7?['barrel',.3]:r<.88?['person',.3]:['forklift',.9]});break}
  case 'warehouse':A('warehouse',cx,cz-1.5,4.4,0);sc(16,1.9,()=>{const r=rnd();return r<.35?['crate',.3]:r<.6?['barrel',.3]:r<.85?['person',.3]:['forklift',.9]});break;
  case 'lighthouse':A('lighthouse',cx,cz,2.6,0);sc(16,2,()=>{const r=rnd();return r<.35?['crate',.3]:r<.6?['barrel',.3]:['person',.3]});break;
  case 'rides':if(rnd()<.5)A('carousel',cx,cz,3.6,0);else for(const [px_,pz] of[[-4,-4],[4,-4],[0,0],[-4,4],[4,4]])A('cup',cx+px_,cz+pz,1);
    sc(18,2,()=>rnd()<.6?['person',.3]:['balloon',.3]);break;
  case 'stalls':A('popcorn',cx-4,cz-4,1.1,0);A('popcorn',cx+4,cz-4,1.1,0);A('booth',cx,cz+4,1.2,0);A('bench',cx-4,cz+4.3,.8,0);A('bench',cx+4,cz+4.3,.8,0);
    sc(24,2,()=>{const r=rnd();return r<.45?['person',.3]:r<.85?['balloon',.3]:['trash',.3]});break;
  case 'garden':A('fountain',cx,cz,1.8,0);sc(28,2,()=>{const r=rnd();return r<.3?['tree',1]:r<.55?['bush',.6]:r<.85?['person',.3]:['balloon',.3]});break;
  case 'wheel':A('wheel',cx,cz,4.8,0);sc(14,2,()=>rnd()<.6?['person',.3]:['balloon',.3]);break;
  }
}
function genCity(key){
  mapKey=THEMES[key]?key:'town';TH=THEMES[mapKey];applyTheme();cutClear();
  for(const o of objs)scene.remove(o.m);objs=[];live.clear();spec=[];totalV=0;
  const blocks=[],spc=new Map();
  for(const [t,n] of TH.special)for(let k=0;k<n;){const c=(1+rnd()*(N-2)|0)*N+(1+rnd()*(N-2)|0);if(!spc.has(c)){spc.set(c,t);k++}}
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)blocks.push({x:blockX(i),z:blockX(j),type:spc.get(i*N+j)||pickW(TH.blocks)});
  drawGround(blocks);
  const RC=Array.from({length:N+1},(_,i)=>roadC(i));
  for(let k=0;k<=N;k++){const c=roadC(k);
    for(let s=-H2+3;s<H2-3;s+=3+rnd()*4){
      if(RC.some(rc=>Math.abs(s-rc)<RD/2+1.6))continue;
      const lane=rnd()<.5?-1.4:1.4,along=rnd()<.5;
      if(!TH.carRate){ // paths: people strolling
        if(rnd()>.35)continue;const t=rnd()<.6?'person':'balloon',o=lane+(rnd()-.5)*1.6;
        if(along)addSpec(t,s,c+o);else addSpec(t,c+o,s);continue}
      if(rnd()>TH.carRate)continue;
      const t=TH.car();
      if(along)addSpec(t,s,c+lane,lane>0?0:Math.PI);else addSpec(t,c+lane,s,lane>0?Math.PI/2:-Math.PI/2);
      if(t==='bus'||t==='truck')s+=2;
    }
  }
  for(const b of blocks){
    for(let e=0;e<4;e++)for(let s=1.2,n=0;s<BS-1;s+=3,n++){
      const o=.85,[x,z]=[[b.x+s,b.z+o],[b.x+BS-o,b.z+s],[b.x+BS-s,b.z+BS-o],[b.x+o,b.z+BS-s]][e];
      edgeItem(b,x,z,e,n);
    }
    fillBlock(b);
  }
  const ST={town:'cone',dusk:'cone',farm:'chick',port:'cone',park:'person'}[mapKey];
  for(let n=0;n<6;n++){const k=rnd()*(N+1)|0,g=rnd()*N|0,along=rnd()<.5,c=roadC(k),a0=roadC(g)+RD/2+1.5,a1=roadC(g+1)-RD/2-1.5;
    for(let t=a0;t<=a1;t+=1.05)along?addSpec(ST,t,c,0):addSpec(ST,c,t,0)}
  for(let n=0;n<3;n++){const i=rnd()*(N+1)|0,j=rnd()*(N+1)|0;if(i===2&&j===2)continue;
    for(let a=-1.5;a<=1.5;a+=1)for(let b=-1.5;b<=1.5;b+=1)addSpec(ST,roadC(i)+a*1.05,roadC(j)+b*1.05,0)}
}

/* ---------- holes ---------- */
const diskGeo=new THREE.CircleGeometry(1,72).rotateX(-Math.PI/2),
  stMat=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}),
  botMat=new THREE.MeshBasicMaterial({color:0x040208,fog:false}),
  rimGeo=new THREE.RingGeometry(1,1.07,72).rotateX(-Math.PI/2),
  wallGeo=new THREE.CylinderGeometry(1,1,1,72,8,true).translate(0,-.5,0);
{const p=wallGeo.attributes.position,a=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const v=Math.max(.03,1-Math.min(1,-p.getY(i)*6));a.set([v,v,v],i*3)}
 wallGeo.setAttribute('color',new THREE.BufferAttribute(a,3));}
const CPU_NAMES=['くろまる','ドーナツ','もぐら','おとしあな','ちくわ','まんほーる','うずまき','ぽっかり','ごくり','あなぐら','ずぼっ','のりまき','おもち','ちょこ','たこやき'],
  HCOL=['#ff4d8d','#3a86ff','#ffbe0b','#06d6a0','#9b5de5','#ff7b25','#00b4d8','#8d99ae','#e63946','#2a9d8f','#f15bb5','#7cb518','#6a4c93','#f4a261','#118ab2','#b5838d'];
const MAGC=new THREE.Color('#7df9ff'),DASHC=new THREE.Color('#ffe14d'),VACC=new THREE.Color('#ffffff'),BIGC=new THREE.Color('#06d6a0'),WTC=new THREE.Color('#6c757d'),BARC=new THREE.Color('#9be7ff');
let holes=[],me=null;
/* ---------- 穴の着せかえ: a patterned ring round the hole ---------- */
const SKIN_OF=Object.assign(Object.create(null),Object.fromEntries(SKINS.map(s=>[s.id,s])));
const SKCV=new Map(),SKTX=new Map(),skinGeo=new THREE.RingGeometry(1,1.24,72).rotateX(-Math.PI/2);
function skinCanvas(id){ // the pattern, drawn in the ring band of a square canvas (RingGeometry has planar UVs)
  if(SKCV.has(id))return SKCV.get(id);
  const S=SKIN_OF[id],c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),C=128,ri=C/1.24-2,ro=C;
  const band=()=>{g.beginPath();g.arc(C,C,ro,0,Math.PI*2);g.moveTo(C+ri,C);g.arc(C,C,ri,0,Math.PI*2,true);g.closePath()};
  const seg=(n,f)=>{for(let k=0;k<n;k++){g.beginPath();g.moveTo(C,C);g.arc(C,C,ro,k/n*6.2832,(k+1)/n*6.2832);g.closePath();g.fillStyle=f(k);g.fill()}};
  const glyph=(n,ch,col,sz)=>{g.fillStyle=col;g.font=`bold ${sz}px sans-serif`;g.textAlign='center';g.textBaseline='middle';
    for(let k=0;k<n;k++){const a=k/n*6.2832,rr=(ri+ro)/2;g.save();g.translate(C+Math.cos(a)*rr,C+Math.sin(a)*rr);g.rotate(a+Math.PI/2);g.fillText(ch,0,0);g.restore()}};
  g.save();band();g.clip();
  const [a,b2]=S.cols;
  if(S.pat==='stripe')seg(36,k=>k%2?b2:a);
  else if(S.pat==='rainbow')seg(36,k=>`hsl(${k*10},90%,60%)`);
  else if(S.pat==='solid'||S.pat==='flame'||S.pat==='void'||S.pat==='crown'){const gr=g.createRadialGradient(C,C,ri,C,C,ro);gr.addColorStop(0,a);gr.addColorStop(1,b2);g.fillStyle=gr;g.fillRect(0,0,256,256)}
  else{g.fillStyle=a;g.fillRect(0,0,256,256)}
  if(S.pat==='dots')glyph(18,'●',b2,13);
  if(S.pat==='sprinkle'){for(let k=0;k<70;k++){const an=k*2.4,rr=ri+3+(k*37%17)/17*(ro-ri-6);g.save();g.translate(C+Math.cos(an)*rr,C+Math.sin(an)*rr);g.rotate(k);g.fillStyle=S.cols[1+k%3];g.fillRect(-4,-1.5,8,3);g.restore()}}
  if(S.pat==='stars')glyph(14,'★',b2,20);
  if(S.pat==='hearts')glyph(14,'♥',b2,20);
  if(S.pat==='flame')glyph(16,'▲','#ffe066',18);
  if(S.pat==='bolt')glyph(12,'⚡',b2,20);
  if(S.pat==='void')glyph(20,'•',b2,16);
  if(S.pat==='crown')glyph(10,'♛','#fff3b0',20);
  g.restore();SKCV.set(id,c);return c;
}
function skinTex(id){if(SKTX.has(id))return SKTX.get(id);const t=new THREE.CanvasTexture(skinCanvas(id));t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;SKTX.set(id,t);return t}
function wearSkin(h,id){ // both sides
  h.skin=skinId(id);if(!h.skin)return;
  const m=new THREE.Mesh(skinGeo,new THREE.MeshBasicMaterial({map:skinTex(h.skin),transparent:true}));m.position.y=.04;m.renderOrder=2;h.g.add(m);h.skinM=m;
  h.skinSpin=SKIN_OF[h.skin].cond?1.2:0;
}
const cpuSkins=n=>Array.from({length:n},()=>Math.random()<.4?GACHA[Math.random()*GACHA.length|0].id:null);

function makeHole(color,name,kind){
  const g=new THREE.Group();
  const d=new THREE.Mesh(diskGeo,stMat);d.position.y=.01;d.renderOrder=-1;g.add(d);
  const wm=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,color:new THREE.Color(color).lerp(new THREE.Color('#1e1030'),.86)});
  const w=new THREE.Mesh(wallGeo,wm);w.scale.y=60;g.add(w);
  const b=new THREE.Mesh(diskGeo,botMat);b.position.y=-59;g.add(b);
  const rim=new THREE.Mesh(rimGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));rim.position.y=.03;g.add(rim);
  scene.add(g);
  const lab=document.createElement('div');lab.className='lab';lab.textContent=name;lab.style.background=color;$('marks').append(lab);
  const arw=document.createElement('div');arw.className='arw';arw.innerHTML='<i></i>';$('marks').append(arw);
  const h={i:holes.length,g,rim,wm,lab,arw,color,base:new THREE.Color(color),name,kind,x:0,z:0,nx:0,nz:0,r:1.2,rT:1.2,area:0,alive:true,dying:0,
    tx:0,tz:0,dx:0,dz:0,think:0,skill:.4+Math.random()*.55,kills:0,rank:0,inp:[0,0],mag:0,dash:0,vac:0,gauge:0,big:0,wt:0,rB:1.2,hold:null,bar:0,lid:0,lx:0,lz:1,shk:0,skin:null};
  holes.push(h);return h;
}
function clearHoles(){clearRocks();for(const h of holes){if(h.skinM)h.skinM.material.dispose();if(h.lidM)scene.remove(h.lidM);scene.remove(h.g);h.lab.remove();h.arw.remove();h.rim.material.dispose();h.wm.dispose()}holes=[];me=null}
const BIGK=1.3,grow=h=>{h.rB=Math.sqrt(1.44+h.area*(mode==='stage'?.4:.22));h.rT=h.rB*(h.big>0?BIGK:1)};
const aliveHoles=()=>holes.filter(h=>h.alive);

/* ---------- shrinking area ---------- */
const voidMat=new THREE.MeshBasicMaterial({color:0x140d24,...stencilCut}),warnMat=new THREE.MeshBasicMaterial({color:0xff2d55,transparent:true,opacity:.4,depthWrite:false,...stencilCut});
const mkStrips=(mat,y)=>[0,1,2,3].map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat);m.position.y=y;m.visible=false;scene.add(m);return m});
const voids=mkStrips(voidMat,.05),warns=mkStrips(warnMat,.06);
function strips(S,outer,inner,y){ // fill the square ring between inner and outer half-sizes
  const w=outer-inner,c=(outer+inner)/2;
  S[0].scale.set(w,1,2*outer);S[0].position.set(-c,y,0);
  S[1].scale.set(w,1,2*outer);S[1].position.set(c,y,0);
  S[2].scale.set(2*inner,1,w);S[2].position.set(0,y,-c);
  S[3].scale.set(2*inner,1,w);S[3].position.set(0,y,c);
  for(const m of S)m.visible=w>.01;
}
let wl=H2;
function placeZones(){strips(voids,H2+300,lim,.05);if(lim>=H2-.01)for(const m of voids)m.visible=false;strips(warns,lim,Math.min(wl,lim),.06)}
const chunkGeo=new THREE.BoxGeometry(1,1,1),chunkMats=['#5b6273','#ece6da','#a9dc8c','#c9c3b8'].map(c=>new THREE.MeshLambertMaterial({color:c}));
let chunks=[];
function setLim(n,fx){
  const old=lim;lim=n;if(wl>lim)wl=lim;placeZones();
  if(!fx||old-n<.5)return;
  for(let k=0;k<70;k++){
    const side=k%4,t=(Math.random()*2-1)*old,dd=n+Math.random()*(old-n),[x,z]=[[-dd,t],[dd,t],[t,-dd],[t,dd]][side],s=.8+Math.random()*2.2;
    const m=new THREE.Mesh(chunkGeo,chunkMats[Math.random()*4|0]);m.scale.set(s,.6+Math.random()*.6,s);m.position.set(x,-.3,z);scene.add(m);
    chunks.push({m,vy:Math.random()*2,rx:(Math.random()-.5)*4,rz:(Math.random()-.5)*4,delay:Math.random()*.5});
  }
  tone(90,.6,'sawtooth',.15,40);
}
function clearChunks(){for(const c of chunks)scene.remove(c.m);chunks=[]}
/* ---------- sound ---------- */
let ac=null,lastS=0;
function audio(){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume?.()}catch(e){ac=null}}
function tone(f,d,type,v,f2,delay=0){if(!ac)return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.03)}
function gulp(o){
  const now=performance.now();if(now-lastS<45&&o.size<2)return;lastS=now;
  const c=Math.min(combo,19),semi=[0,2,4,7,9][c%5]+12*Math.floor(c/5);
  const f=Math.min(2400,520/(1+o.size*.45)*Math.pow(2,semi/12));
  tone(f,.15,'triangle',.16,f*.55);if(combo>=10)tone(f*2,.08,'sine',.05,0,.03);
  if(o.size>=2)tone(110,.45,'sine',.4,38);
  if(o.gold){tone(1320,.1,'square',.06);tone(1760,.18,'square',.06,0,.08)}
}

/* ---------- rules ---------- */
const STAGE_RULES={cpuLv:1,cpu:0,time:75,resp:0,shrink:false,magnet:true,dash:true,gold:true,skull:true,clock:true,big:true,weight:true};
const DEF_RULES={map:'random',cpuLv:1,cpu:7,time:240,resp:20,shrink:true,magnet:true,dash:true,gold:true,skull:true,big:true,weight:true,skinFx:false,clock:false};
let uiRules={...DEF_RULES};try{Object.assign(uiRules,JSON.parse(localStorage.getItem('droptown-rules')||'{}'))}catch(e){}
const RIDS={rShrink:'shrink',gMagnet:'magnet',gDash:'dash',gGold:'gold',gSkull:'skull',gBig:'big',gWeight:'weight',gSkinFx:'skinFx'};
function paintRules(r){$('rMap').value=r.map||'random';$('cpuN').textContent=r.cpu;$('rCpuLv').value=r.cpuLv;$('rTime').value=r.time;$('rResp').value=r.resp;for(const k in RIDS)$(k).checked=!!r[RIDS[k]]}
function readRules(){const r={map:$('rMap').value,cpuLv:Math.max(0,Math.min(2,+$('rCpuLv').value|0)),cpu:Math.max(0,Math.min(15,+$('cpuN').textContent|0)),time:+$('rTime').value||240,resp:+$('rResp').value||0,clock:false};for(const k in RIDS)r[RIDS[k]]=$(k).checked;return r}
function sanitizeRules(r){const o={...DEF_RULES};if(r&&typeof r==='object'){o.cpu=Math.max(0,Math.min(15,r.cpu|0));o.cpuLv=[0,1,2].includes(r.cpuLv|0)?r.cpuLv|0:1;o.time=[120,180,240,300].includes(+r.time)?+r.time:240;o.resp=[0,10,20,40].includes(+r.resp)?+r.resp:20;for(const k of['shrink','magnet','dash','gold','skull','big','weight','skinFx'])o[k]=r[k]===undefined?DEF_RULES[k]:!!r[k];o.map=r.map==='random'||THEMES[r.map]?r.map:'random';o.clock=false}return o}
function rulesChanged(){uiRules=readRules();try{localStorage.setItem('droptown-rules',JSON.stringify(uiRules))}catch(e){};if(net.role==='host')broadcastLobby()}
$('cpuM').onclick=()=>{$('cpuN').textContent=Math.max(0,(+$('cpuN').textContent)-1);rulesChanged()};
$('cpuP').onclick=()=>{$('cpuN').textContent=Math.min(15,(+$('cpuN').textContent)+1);rulesChanged()};
$('rules').addEventListener('change',rulesChanged);
paintRules(uiRules);

/* ---------- stages: each map has three challenges, one star each ---------- */
const STAGES=[
  {map:'town',name:'はじめての街',time:75,mis:[['人',['person'],30],['車',['car','taxi','bus'],15],['タワー',['tower'],1]]},
  {map:'farm',name:'のどかな農場',time:60,mis:[['野菜',['crop'],80],['牛',['cow'],14],['風車',['windmill'],1]]},
  {map:'port',name:'にぎやか港町',time:60,mis:[['タル・木箱',['barrel','crate'],55],['コンテナ',['container'],12],['大きな船',['ship'],1]]},
  {map:'park',name:'ゆうえんち',time:60,mis:[['風船',['balloon'],40],['コーヒーカップ',['cup'],12],['観覧車',['wheel'],1]]},
  {map:'dusk',name:'夕やけ大都会',time:50,mis:[['タクシー',['taxi'],15],['ビル',['building'],9],['タワー',['tower'],3]]},
];
let skinData=loadSkins((()=>{try{return localStorage.getItem('droptown-skins')}catch(e){return null}})()),lidHitMe=false;
const saveSkins=()=>{try{localStorage.setItem('droptown-skins',JSON.stringify(skinData))}catch(e){}};
let stageIdx=0,mis=[],allT=0,stars=[];try{stars=JSON.parse(localStorage.getItem('droptown-stars')||'[]')}catch(e){};if(!Array.isArray(stars))stars=[];
const unlocked=i=>i===0||(stars[i-1]|0)>=1,starStr=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function renderMis(){const el=$('mis');el.textContent='';
  for(const m of mis){const d=document.createElement('div');d.className='pill mi'+(m.c>=m.n?' ok':'');d.textContent=m.c>=m.n?m.l+' ✓':`${m.l} ${m.c}/${m.n}`;el.append(d)}}
function misEat(t){
  let hit=false;
  for(const m of mis)if(m.c<m.n&&m.t.has(t)){m.c++;hit=true;
    if(m.c>=m.n){const n=mis.filter(x=>x.c>=x.n).length;toast(`お題クリア！ ★${n}`);tone(784,.12,'square',.09);tone(988,.12,'square',.09,0,.12);tone(1319,.3,'square',.09,0,.24);
      if(n===mis.length&&!allT)allT=clock+1.4}}
  if(hit)renderMis();
}
function renderStages(){
  const el=$('stList');el.textContent='';
  STAGES.forEach((S,i)=>{const b=document.createElement('button');b.className='stg';const ok=unlocked(i);b.disabled=!ok;
    const h=document.createElement('b');h.textContent=`${i+1}. ${S.name}`;const r=document.createElement('span');r.className='st';r.textContent=ok?starStr(stars[i]|0):'🔒';
    const m=document.createElement('small');m.textContent=ok?S.mis.map(([l,,n])=>l+n).join('・'):'前のステージで★を1つ取ると開くよ';
    const top=document.createElement('div');top.className='stt';top.append(h,r);b.append(top,m);b.onclick=()=>startStage(i);el.append(b)});
  const tot=stars.reduce((a,b)=>a+(b|0),0);$('stTot').textContent=`集めた★ ${tot} / ${STAGES.length*3}`;
}
function openStages(){renderStages();show('stages');const b=[...$('stList').children].filter(x=>!x.disabled).pop();b&&b.focus({preventScroll:true})}

/* ---------- game state ---------- */
let mode='stage',st='title',left=75,eatV=0,cnt=0,combo=0,comboT=0,lvl=1,lastTick=0,lim=H2,respQ=[],itemQ=[],warned=false,sd=false,nextCut=0,cd=0,elapsed=0,spect=false,matchOn=false;
const lvOf=R=>Math.floor((R-1.2)/.8)+1;
let best=0,bestRank=0;try{best=+localStorage.getItem('droptown-best')||0;bestRank=+localStorage.getItem('droptown-bestrank')||0}catch(e){}
const showBest=()=>$('bestT').textContent=[stars.some(Boolean)?`ステージ ★${stars.reduce((a,b)=>a+(b|0),0)}/${STAGES.length*3}`:'',bestRank?`バトル 最高 ${bestRank}位`:''].filter(Boolean).join('　');showBest();
const isSim=()=>net.role!=='client';

function show(id){for(const o of['title','setup','net','lobby','over','stages','pause','skinV'])$(o).hidden=o!==id}
function setupMatch(o){
  mode=o.mode;rules=o.rules;srand(o.seed);genCity(rules.map==='random'||!rules.map?MAPK[(o.seed>>>4)%MAPK.length]:rules.map);clearHoles();paused=false;allT=0;
  mis=mode==='stage'?STAGES[stageIdx].mis.map(([l,t,n])=>({l,t:new Set(t),n,c:0})):[];renderMis();
  respQ=[];itemQ=[];net.out=[];bossReset();clearChunks();wl=H2;setLim(H2,false);warned=false;sd=false;nextCut=0;spect=false;
  eatV=cnt=combo=0;lvl=1;lastTick=0;left=rules.time;elapsed=0;$('feed').textContent='';$('combo').style.opacity=0;
  const spots=[];for(let i=0;i<=N;i++)for(let j=0;j<=N;j++)spots.push([roadC(i),roadC(j)]);
  for(let i=spots.length-1;i>0;i--){const j=rnd()*(i+1)|0;[spots[i],spots[j]]=[spots[j],spots[i]]}
  o.names.forEach((n,i)=>makeHole(HCOL[i%HCOL.length],n,i===o.myIdx?'me':'net'));
  const SK=[[.1,.4],[.3,.65],[.6,.95]][rules.cpuLv??1],cpuPick=cpuSkins(rules.cpu);
  for(let i=0;i<rules.cpu;i++){const h=makeHole(HCOL[(o.names.length+i)%HCOL.length],CPU_NAMES[i%CPU_NAMES.length],net.role==='client'?'net':'cpu');h.skill=SK[0]+Math.random()*(SK[1]-SK[0])}
  holes.forEach((h,i)=>{const s=mode==='stage'||mode==='cut'?[roadC(2),roadC(2)]:spots[i%spots.length];h.x=h.nx=s[0];h.z=h.nz=s[1];h.g.position.set(h.x,0,h.z);h.g.scale.set(h.r,1,h.r)});
  me=holes[o.myIdx];
  {const sk=Array.isArray(o.skins)?o.skins:[];holes.forEach((h,i)=>wearSkin(h,i===o.myIdx&&net.role==='solo'?skinData.eq:Array.isArray(o.skins)?sk[i]:cpuPick[i-o.names.length]))}
  // スキン効果: always mine offline; online only when the room's rule says so (the host sends players' levels to itself in o.fx)
  holes.forEach((h,i)=>{h.sfx=net.role==='solo'?(i===o.myIdx&&mode!=='cut'?effectOf(skinData,skinData.eq):null):rules.skinFx&&Array.isArray(o.fx)?o.fx[i]||null:null;
    const e=fxv(h,'size');if(e){h.area=1.44*((1+e)**2-1)/(mode==='stage'?.4:.22);grow(h);h.r=h.rT;h.g.scale.set(h.r,1,h.r)}});
  lidHitMe=false;
  matchOn=true;st='play';cd=mode==='battle'?3:0;
  show(null);$('hud').hidden=false;$('mis').hidden=mode!=='stage';$('pz').hidden=false;$('alive').hidden=mode!=='battle';
  $('time').textContent=fmt(Math.ceil(left));
  cam.position.set(me.x,16,me.z+14);camLook.set(me.x,0,me.z);
  if(mode==='cut')cutSetup();
  if(isSim()&&mode!=='cut')for(let i=0;i<itemTarget();i++)spawnItem();
  if(cd)toast('3');else{toast(mode==='stage'?STAGES[stageIdx].name:mode==='cut'?'線で囲んで落とせ！':'スタート！');tone(520,.12,'square',.08);tone(780,.2,'square',.08,0,.12)}
  hud();
}
function startStage(i){if(!unlocked(i))return;audio();stageIdx=i;net.role='solo';const S=STAGES[i];
  setupMatch({mode:'stage',rules:{...STAGE_RULES,time:S.time,map:S.map},seed:1000+i*7919,names:['あなた'],myIdx:0})}
function startSolo(m){if(m==='stage')return startStage(stageIdx);if(m==='cut')return startCut();audio();net.role='solo';setupMatch({mode:m,rules:m==='stage'?STAGE_RULES:{...readRules()},seed:Math.random()*1e9|0,names:['あなた'],myIdx:0})}
function toTitle(to){
  leaveNet();matchOn=false;paused=false;st='title';rules=STAGE_RULES;srand(Math.random()*1e9|0);genCity(to==='stages'?STAGES[stageIdx].map:MAPK[Math.random()*MAPK.length|0]);clearHoles();clearChunks();wl=H2;setLim(H2,false);
  $('hud').hidden=true;$('mis').hidden=true;$('fx').hidden=true;$('stick').style.display='none';pointer=null;
  if(to==='stages')openStages();else{show('title');$('bStage').focus({preventScroll:true})}
}
/* pause (solo only; online the menu opens but the match keeps going) */
let paused=false;
function pauseOpen(){
  if(st!=='play'||spect||!$('pause').hidden)return;const solo=net.role==='solo';paused=solo;
  pointer=null;stick.style.display='none';ix=iz=0;for(const k in keys)keys[k]=0;
  $('pzH').textContent=solo?'一時停止':'メニュー';$('pzNote').hidden=solo;$('pzRe').hidden=!solo;
  $('pzQuit').textContent=!solo?'部屋を出る':mode==='stage'?'ステージ選択へ':'タイトルへ';show('pause');$('pzGo').focus({preventScroll:true});
}
function pauseClose(){if($('pause').hidden)return;paused=false;show(null)}
function retry(){paused=false;if(mode==='stage')startStage(stageIdx);else startSolo(mode)}
$('vac').onclick=pressVac;onPress($('pz'),pauseOpen);onPress($('itm'),pressItem);$('pzGo').onclick=pauseClose;$('pzRe').onclick=retry;
$('pzQuit').onclick=()=>{paused=false;toTitle(net.role==='solo'&&mode==='stage'?'stages':'')};
addEventListener('visibilitychange',()=>{if(document.hidden&&net.role==='solo')pauseOpen()});

/* end of match (sim side decides; clients are told) */
function finishRanks(){const A=aliveHoles().sort((a,b)=>b.r-a.r);A.forEach((h,i)=>h.rank=i+1)}
function endMatch(why){
  clearRocks();for(const h of holes)h.lid=0;
  if(!matchOn)return;
  matchOn=false;finishRanks();
  if(net.role==='host'){netFlush();net.send({t:'end',why,ranks:holes.map(h=>h.rank)})}
  showFinal(why);
}
function showFinal(why){
  st='over';$('hud').hidden=true;$('mis').hidden=true;$('fx').hidden=true;$('stick').style.display='none';pointer=null;$('combo').style.opacity=0;
  for(const h of holes){h.lab.style.display='none';h.arw.style.display='none'}
  let nb=false,head,big,sub,row;
  if(mode==='cut'){
    const p=Math.round(eatV/totalV*1000)/10;nb=p>cutHi;if(nb){cutHi=p;try{localStorage.setItem('droptown-cutbest',cutHi)}catch(e){}}
    head='タイムアップ！ 街の';big=p+'%';sub='を落とした';row=[['落とした数',cnt],['一気に落とした',cutBest],['ベスト',cutHi+'%']];
  }else if(mode==='stage'){
    const S=STAGES[stageIdx],n=mis.filter(m=>m.c>=m.n).length;nb=n>(stars[stageIdx]|0);
    if(nb){stars[stageIdx]=n;try{localStorage.setItem('droptown-stars',JSON.stringify(stars))}catch(e){}}
    head=n===3?'パーフェクト！':n?'ステージクリア！':'ざんねん… ★1つで次へ進めるよ';big=starStr(n);
    sub=`${stageIdx+1}. ${S.name}`+(why==='clear'?`　残り ${Math.max(0,Math.ceil(left))}秒`:'');
    row=mis.map(m=>[m.l,m.c>=m.n?'✓':`${m.c}/${m.n}`]);
  }else{
    const rank=me.rank||1;
    nb=!bestRank||rank<bestRank;if(nb){bestRank=rank;try{localStorage.setItem('droptown-bestrank',bestRank)}catch(e){}}
    head=!me.alive?(me.fell?'床から落ちた…':'飲み込まれた…'):rank===1&&aliveHoles().length===1?'最後の1つになった！':'タイムアップ！ 大きさで判定';
    big=rank===1?'1位 勝利！':rank+'位';sub=`${holes.length}つの穴のうち`;
    row=[['飲み込んだ数',cnt],['倒した穴',me.kills],['最大サイズ','Lv'+lvl]];
  }
  overCard(head,big,sub,nb,row,false);
  if(mode!=='cut'&&(mode==='stage'||holes.length>1)){ // coins and trophies (a battle with nobody to beat pays nothing)
    const res={mode:mode==='stage'?'stage':'battle',rank:me.rank||1,stars:mode==='stage'?mis.filter(m=>m.c>=m.n).length:0,eaten:cnt,lidHit:lidHitMe};
    const myFx=net.role==='solo'||rules.skinFx?effectOf(skinData,skinData.eq):null,c=coinsFor(res,myFx),rc=record({...skinData,coins:skinData.coins+c},{...res,stars:mode==='stage'?stars:[]});skinData=rc.data;saveSkins();
    $('rCoin').hidden=false;$('rCoin').textContent=`+${c} コイン（${skinData.coins}）`+rc.unlocked.map(id=>`　🏆 ${SKIN_OF[id].name} をゲット！`).join('');
  }else $('rCoin').hidden=true;
  if(mode==='stage'){$('next').hidden=!(stageIdx+1<STAGES.length&&unlocked(stageIdx+1));$('toTitle').textContent='ステージ選択'}
  if(mode==='cut'||(mode==='stage'?mis.some(m=>m.c>=m.n):me.rank===1)){tone(523,.15,'triangle',.15);tone(659,.15,'triangle',.15,0,.15);tone(784,.4,'triangle',.18,0,.3)}
  else{tone(392,.2,'triangle',.15);tone(330,.2,'triangle',.15,0,.2);tone(262,.5,'triangle',.18,0,.4)}
  showBest();
}
function overCard(head,big,sub,nb,row,watching){
  $('rHead').textContent=head;$('rBig').textContent=big;$('rSub').textContent=sub;$('nb').hidden=!nb;
  $('next').hidden=true;$('rRow').textContent='';for(const [a,b] of row){const d=document.createElement('div');d.textContent=a;const e=document.createElement('b');e.textContent=b;d.append(e);$('rRow').append(d)}
  const r=net.role;
  $('again').hidden=r==='client'||watching;$('again').textContent=r==='host'?'ロビーへ':'もう一回';
  $('rWait').hidden=!(r==='client'||watching);
  $('rWait').textContent=watching?'みんなのバトルを観戦中…':'ホストの合図を待っています…';
  $('toTitle').textContent=r==='solo'?'タイトルへ':'部屋を出る';
  setTimeout(()=>{if(st==='over'||spect)show('over')},watching?900:500);
}
$('bStage').onclick=()=>{audio();openStages()};
$('bBack3').onclick=()=>show('title');
$('bSkin').onclick=()=>{renderSkins();show('skinV')};
$('bBack5').onclick=()=>show('title');
$('skSpin').onclick=()=>{const r=spin(skinData,Math.random);if(!r)return;skinData=r.data;saveSkins();renderSkins(r.got);
  const nm=SKIN_OF[r.got].name;toast(r.kind==='new'?`NEW！ ${nm}`:r.kind==='up'?`${nm} が Lv${r.lv} にアップ！`:`${nm} は Lv MAX！ 30コインもどった`);tone(660,.1,'square',.08);tone(880,.1,'square',.08,0,.1);tone(1320,.3,'square',.08,0,.2)};
function renderSkins(fresh){
  $('skCoin').textContent=`コイン ${skinData.coins}`;
  const done=allMax(skinData);$('skSpin').disabled=done||skinData.coins<SPIN_COST;$('skSpin').textContent=done?'コンプリート！ 全部Lv MAX':`ガチャ（${SPIN_COST}コイン）`;
  $('skRate').textContent=`出る確率　★ ${RATES[1]*100}%・★★ ${RATES[2]*100}%・★★★ ${RATES[3]*100}%\nダブるとLvアップ（最大Lv5、そのあとは30コインもどる）`;
  const L=$('skList');L.textContent='';
  for(const s of SKINS){const own=skinData.own.includes(s.id),d=document.createElement('button');
    d.className='sk'+(own?'':' lock')+(skinData.eq===s.id?' on':'')+(fresh===s.id?' new':'')+(s.cond?' tro':'');d.dataset.id=s.id;
    const im=document.createElement('img');im.alt='';if(own)im.src=skinCanvas(s.id).toDataURL();d.append(im);
    const t=document.createElement('b');t.textContent=own?s.name:s.cond?s.name:'？';d.append(t);
    {const q=document.createElement('small');q.className='rk';q.textContent=s.cond?'🏆':'★'.repeat(RARITY[s.id]);d.append(q)}
    if(own){const e=effectOf(skinData,s.id),c=document.createElement('small');c.textContent=`${(s.cond?5:skinData.lv[s.id]||1)>=5?'Lv MAX':'Lv'+(skinData.lv[s.id]||1)}　${EFFECT[s.id].short}+${Math.round(e.v*100)}%`;c.title=EFFECT[s.id].text;d.append(c)}
    if(!own&&s.cond){const c=document.createElement('small');c.textContent=s.cond;d.append(c)}
    if(skinData.eq===s.id){const c=document.createElement('small');c.textContent='つけてる';d.append(c)}
    d.onclick=()=>{if(!own)return;skinData=equip(skinData,s.id);saveSkins();renderSkins()};L.append(d)}
}
$('next').onclick=()=>startStage(stageIdx+1);
$('bBattle').onclick=()=>{$('rlSkinFx').hidden=true;$('rulesHome').append($('rules'));$('rules').removeAttribute('aria-disabled');paintRules(uiRules);show('setup')};
$('bGo').onclick=()=>startSolo('battle');
$('bBack1').onclick=()=>show('title');
$('again').onclick=()=>{if(net.role==='host')backToLobby();else startSolo(mode)};
$('toTitle').onclick=()=>toTitle(net.role==='solo'&&mode==='stage'?'stages':'');

let tt=null;
function toast(s){const e=$('toast');e.textContent=s;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),1100)}
function feed(s){const f=$('feed'),d=document.createElement('div');d.className='fd';d.textContent=s;f.prepend(d);while(f.children.length>4)f.lastChild.remove();setTimeout(()=>d.remove(),4500)}
function hud(){
  $('lv').textContent='Lv'+lvl;
  $('alive').textContent='残り '+aliveHoles().length;
}
const fmt=s=>mode==='battle'?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:String(s);

/* ---------- items ---------- */
const itemTypes=()=>mode==='battle'?['box']:['clock','magnet','dash','skull','big','weight'].filter(t=>rules[t]);
const itemTarget=()=>itemTypes().length?(mode==='stage'?6:4+Math.ceil(holes.length/3)):0;
function spawnItem(){
  const ts=itemTypes();if(!ts.length)return;
  const t=ts[Math.random()*ts.length|0];
  for(let n=0;n<20;n++){
    const x=(Math.random()*2-1)*(lim-3),z=(Math.random()*2-1)*(lim-3);
    if(holes.some(h=>h.alive&&Math.hypot(h.x-x,h.z-z)<h.r+3))continue;
    const id=spec.length;spec.push({t,x,z,ry:0,v:0,gold:false});spawnObj(id,true);ev(['ia',id,t,+x.toFixed(2),+z.toFixed(2)]);return;
  }
}
function itemFx(h,t){ // sim side
  if(t==='box'){if(!h.hold){h.hold=rollItem(placeOf(h),aliveHoles().length,itemPool(rules),Math.random);ev(['fx',h.i,'got_'+h.hold]);fxShow(h,'got_'+h.hold)}return}
  if(t==='magnet')h.mag=6*(1+fxv(h,'magnet'));else if(t==='dash')h.dash=4*(1+fxv(h,'dash'));
  else if(t==='big'){h.big=7*(1+fxv(h,'big'));grow(h)}else if(t==='weight')h.wt=5;
  else if(t==='skull'&&h.bar>0){h.bar=0;ev(['fx',h.i,'block']);fxShow(h,'block');return}
  else if(t==='skull'){h.area=Math.max(0,h.area*.55-2);grow(h)}
  else if(t==='clock'&&mode==='stage')left+=5;
  ev(['fx',h.i,t]);fxShow(h,t);
}
function fxShow(h,t){
  if(h!==me)return;
  if(t.startsWith('got_')){const k=t.slice(4);toast(NAME_OF[k]+' をゲット！');tone(880,.08,'square',.07);tone(1175,.14,'square',.07,0,.08);return}
  const M={magnet:['磁石！ まわりを吸い寄せる',[660,880]],dash:['ダッシュ！',[880,1175]],skull:['ドクロ！ 縮んだ…',[300,200]],clock:['+5秒！',[990,1320]],
    big:['ビッグ！ しばらく大きくなる',[660,990]],shield:['バリア！',[740,1100]],lid:['フタされた！ ゆすってはずせ！',[240,160]],block:['バリアではじいた！',[990,1480]],skulls:['ドクロをまいた！',[440,330]],weight:['おもり… 動きがにぶい',[260,180]],vac:['バキューム！',[520,1040]]}[t];
  if(!M)return;toast(M[0]);tone(M[1][0],.1,'square',.08);tone(M[1][1],.2,'square',.08,0,.1);
}

/* アイテムバトル: what you hold, and using it */
const placeOf=h=>1+aliveHoles().filter(o=>o!==h&&o.r>h.r).length;
function useItem(h){ // sim side
  if(!h||!h.alive||!h.hold||paused||cd>0)return;
  const t=h.hold;h.hold=null;
  if(t==='shield'){h.bar=8*(1+fxv(h,'shield'));ev(['fx',h.i,'shield']);fxShow(h,'shield')}
  else if(t==='lid')useLid(h);else if(t==='skulls')useSkulls(h);
  else itemFx(h,t);
}
const ROCKG=new THREE.DodecahedronGeometry(1,0),ROCKM=new THREE.MeshLambertMaterial({color:0x8d8f99,flatShading:true});
let rocks=[];
function useLid(h){ // sim side
  const ti=lidTarget(holes,h);if(ti<0)return;
  launchRock(h.i,ti);ev(['lr',h.i,ti]);
}
function launchRock(a,b){ // both sides: the rock's flight
  const A=holes[a];if(!A)return;const m=new THREE.Mesh(ROCKG,ROCKM);m.scale.setScalar(1.2);m.position.set(A.x,1,A.z);scene.add(m);
  rocks.push({m,a,b,t:0,sx:A.x,sz:A.z});tone(500,.25,'sawtooth',.06,200);
}
function rockStep(dt){
  for(const r of rocks){r.t+=dt;const B=holes[r.b],k=Math.min(1,r.t/.8);
    if(B){r.m.position.set(r.sx+(B.x-r.sx)*k,1+Math.sin(k*Math.PI)*9,r.sz+(B.z-r.sz)*k);r.m.scale.setScalar(1.2+k*B.r*.6)}
    r.m.rotation.x+=dt*7;r.m.rotation.z+=dt*5;
    if(k>=1){r.done=true;scene.remove(r.m);
      if(isSim()&&B&&B.alive){if(B.bar>0){B.bar=0;ev(['fx',B.i,'block']);fxShow(B,'block')}else{B.lid=3;ev(['fx',B.i,'lid']);fxShow(B,'lid');ev(['lh',r.a]);if(holes[r.a]===me)lidHitMe=true}}}}
  rocks=rocks.filter(r=>!r.done);
}
function clearRocks(){for(const r of rocks)scene.remove(r.m);rocks=[]}
function lidLook(h){ // both sides: the rock sitting on a lidded hole
  if(h.lid>0&&h.alive){if(!h.lidM){h.lidM=new THREE.Mesh(ROCKG,ROCKM);scene.add(h.lidM)}
    const w=Math.sin(clock*30)*Math.min(.15,h.shk||0);h.lidM.visible=true;h.lidM.position.set(h.x+w,h.r*.35,h.z);h.lidM.scale.set(h.r*1.05,h.r*.6,h.r*1.05)}
  else if(h.lidM)h.lidM.visible=false;
}
function useSkulls(h){ // sim side: three skulls behind me, harmless to me for 2 s
  const l=Math.hypot(h.lx,h.lz)||1,ux=-h.lx/l,uz=-h.lz/l;
  for(let k=1;k<=3;k++){const x=Math.max(-lim+1,Math.min(lim-1,h.x+ux*(h.r+k*1.3))),z=Math.max(-lim+1,Math.min(lim-1,h.z+uz*(h.r+k*1.3)));
    const id=spec.length;spec.push({t:'skull',x,z,ry:0,v:0,gold:false});spawnObj(id,true);const o=live.get(id);o.own=h;o.ownT=clock+2;o.drop=1;
    ev(['ia',id,'skull',+x.toFixed(2),+z.toFixed(2)])}
  ev(['fx',h.i,'skulls']);fxShow(h,'skulls');
}
function pressItem(){if(st!=='play'||paused||!me||!me.alive||cd>0||!me.hold)return;
  if(net.role==='client'){try{net.host.send({t:'use'})}catch(e){};me.hold=null;return}useItem(me)}

function cpuItem(h){ // sim side: simple rules for when a CPU uses what it holds
  const t=h.hold;
  if(t==='lid'){if(lidTarget(holes,h)>=0)useItem(h);return}
  if(t==='skulls'){const chased=holes.some(o=>o!==h&&o.alive&&o.r>h.r&&Math.hypot(o.x-h.x,o.z-h.z)<o.r+12);h.hw=(h.hw||0)+1;if(chased||h.hw>=4){h.hw=0;useItem(h)}return}
  useItem(h);
}

/* vacuum: a gauge filled by eating; when full, a burst pulls everything small nearby */
const fxv=(h,k)=>h&&h.sfx&&h.sfx.key===k?h.sfx.v:0;
function useVac(h){if(!h||!h.alive||h.gauge<1||h.vac>0)return;h.gauge=0;h.vac=3;ev(['fx',h.i,'vac']);fxShow(h,'vac')}
function pressVac(){if(st!=='play'||paused||!me||!me.alive||cd>0||me.gauge<1||me.vac>0)return;
  if(net.role==='client'){try{net.host.send({t:'vac'})}catch(e){};me.gauge=0;return}useVac(me)}

/* ---------- eating (sim side) ---------- */
/* tipping: an object hanging over a hole leans in, rattles, and drops only once enough of it is over the hole */
const _q=new THREE.Quaternion(),_ax=new THREE.Vector3();
function tipUpdate(o,dt){
  let best=null,bf=0,bd=0,rim=null,rf=0;
  for(const h of holes){if(!h.alive||h.lid>0)continue;
    const dx=h.x-o.x,dz=h.z-o.z,R=h.r+o.size+.5;if(dx>R||dx<-R||dz>R||dz<-R)continue;
    const d=Math.hypot(dx,dz),f=Math.min(1,Math.max(0,(h.r-(d-o.size))/(2*o.size)));
    if(f<=0)continue;
    if(o.size<h.r*.92){if(f>bf){bf=f;best=h;bd=d}}else if(f>rf){rf=f;rim=h}
  }
  let fall=null;
  if(best&&bf>.12){
    const rate=bf*bf*2.6/(.35+o.size/best.r*1.6)*(bf>=.98?2:1)*(1+fxv(best,'swallow'));
    o.tip=Math.min(1,o.tip+rate*dt);o.tipH=best;
    if(o.tip>=1&&bd<best.r)fall=best;
  }else o.tip=Math.max(0,o.tip-dt*1.8);
  const H=o.tipH;
  if(o.tip>.002&&H){
    const dx=H.x-o.x,dz=H.z-o.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
    const ang=o.tip*.6+Math.sin(clock*26+o.id)*.05*Math.min(1,o.tip*3);
    _ax.set(uz,0,-ux);_q.setFromAxisAngle(_ax,ang);o.m.quaternion.copy(_q).multiply(o.qy);
    o.m.position.set(o.x+ux*o.tip*o.size*.35,-o.tip*o.size*.3,o.z+uz*o.tip*o.size*.35);o.tilted=1;
  }else if(rim&&rf>.05){
    const dx=rim.x-o.x,dz=rim.z-o.z,l=Math.hypot(dx,dz)||1;
    _ax.set(dz/l,0,-dx/l);_q.setFromAxisAngle(_ax,.07*rf+Math.sin(clock*30+o.id)*.03);o.m.quaternion.copy(_q).multiply(o.qy);o.tilted=1;
  }else if(o.tilted){o.m.quaternion.copy(o.qy);o.m.position.set(o.x,0,o.z);o.tilted=0;o.tipH=null}
  return fall;
}
function startFall(o,h){
  const keep=h&&o.tip>0&&o.tipH===h;
  o.st=1;o.h=h;o.vy=0;o.m.scale.setScalar(o.k);o.grow=1;if(o.mw){o.m.material=o.gold?GOLD:MAT;o.mw=0}
  if(keep){o.tilt=o.tip*.6;o.x=o.m.position.x;o.z=o.m.position.z;o.y=o.m.position.y}
  else{o.tilt=0;o.m.quaternion.copy(o.qy);o.m.position.y=0;o.y=0}
  if(h){const dx=h.x-o.x,dz=h.z-o.z,l=Math.hypot(dx,dz)||1;o.ax=new THREE.Vector3(dz/l,0,-dx/l)}
  else{const a=Math.random()*6.28;o.ax=new THREE.Vector3(Math.cos(a),0,Math.sin(a))}
  if(h===me&&!o.item){cnt++;
    if(o.size>=Math.max(1.6,me.rT*.42)){shake=Math.min(1.4,shake+.3+o.size*.12);if(net.role==='solo')hitstop=Math.max(hitstop,.06+Math.min(.09,o.size*.012))}}
}
function simFall(o,h){startFall(o,h);ev(['f',o.id,h?h.i:-1]);if(o.item){if(h)itemFx(h,o.t);if(!o.drop)itemQ.push(clock+6)}}
function fallDone(o){ // both sides: object finished dropping
  scene.remove(o.m);live.delete(o.id);
  if(o.h===me&&!o.item){combo++;comboT=.7;gulp(o);if(combo>=5){const c=$('combo');c.textContent=combo+'コンボ';c.style.opacity=1}}
  if(!isSim())return;
  if(o.boss){bossGone(o.h&&o.h.alive?o.h:null,o.t);ev(['be',o.h&&o.h.alive?o.h.i:-1,o.t])}
  else if(!o.item&&rules.resp)respQ.push({id:o.id,at:clock+rules.resp});
  const h=o.h;if(!h||!h.alive||o.item)return;
  h.area+=o.a;grow(h);
  if(!h.vac)h.gauge=Math.min(1,h.gauge+(.012+o.a/(h.rB*h.rB)*.25)*(1+fxv(h,'gauge')));
  if(h===me){eatV+=o.val;if(mode==='stage')misEat(o.t);hud()}
}
function kill(a,b){ // sim side
  b.alive=false;b.rank=aliveHoles().length+1;
  a.area+=b.area*.35+1;grow(a);
  ev(['k',a.i,b.i,b.rank]);killFx(a,b);
}
function killFx(a,b){ // both sides
  b.alive=false;b.dying=.5;b.lab.style.display='none';b.arw.style.display='none';
  a.kills+=isSim()?1:1;
  feed(`${a.name} が ${b.name} を飲み込んだ`);
  if(a===me){toast(b.name+' をゲット！');tone(180,.5,'sawtooth',.12,60);tone(880,.12,'square',.08,0,.15);tone(1320,.25,'square',.08,0,.27)}
  hud();
  if(b===me){
    tone(300,.8,'sawtooth',.15,50);
    if(net.role==='solo')endMatch('dead');
    else{spect=true;$('hud').hidden=true;$('fx').hidden=true;
      overCard('飲み込まれた…',b.rank+'位',`${holes.length}つの穴のうち`,false,[['飲み込んだ数',cnt],['倒した穴',me.kills],['最大サイズ','Lv'+lvl]],true)}
  }
}

/* ---------- AI ---------- */
function setDir(h,x,z){const l=Math.hypot(x,z);if(l>.001){h.tx=x/l;h.tz=z/l}}
function think(h){
  if(h.hold)cpuItem(h);
  let fx=0,fz=0,th=0,best=null,bs=0;
  const safe=Math.min(wl,lim)-2;
  if(Math.abs(h.x)>safe||Math.abs(h.z)>safe){setDir(h,-h.x,-h.z);return}
  for(const o of holes){if(o===h||!o.alive)continue;const dx=o.x-h.x,dz=o.z-h.z,d=Math.hypot(dx,dz)||1;
    if(o.r>h.r*1.15&&d<o.r+h.r+9){const w=1/(d+1);fx-=dx/d*w;fz-=dz/d*w;th++}
    else if(h.r>o.r*(1.2+(1-h.skill)*.4)&&d<12+h.skill*24&&elapsed>12){const s=(o.area+6)*.6/(d+4);if(s>bs){bs=s;best=o}}}
  if(th){const m=safe-3;if(h.x>m)fx-=.4;if(h.x<-m)fx+=.4;if(h.z>m)fz-=.4;if(h.z<-m)fz+=.4;setDir(h,fx,fz);return}
  for(const o of objs){if(o.st||BAD.has(o.t)||o.size>=h.r*.92)continue;const dx=o.x-h.x,dz=o.z-h.z;if(Math.abs(dx)>26||Math.abs(dz)>26||Math.abs(o.x)>safe||Math.abs(o.z)>safe)continue;
    const s=(o.item?2.5:o.a)/(Math.hypot(dx,dz)+3);if(s>bs){bs=s;best=o}}
  const n=(1-h.skill)*6;
  if(Math.random()>.55+h.skill*.45){setDir(h,(Math.random()-.5),(Math.random()-.5));return}
  if(best)setDir(h,best.x-h.x+(Math.random()-.5)*n,best.z-h.z+(Math.random()-.5)*n);
  else if(Math.random()<.25||!(h.tx||h.tz))setDir(h,-h.x+(Math.random()-.5)*40,-h.z+(Math.random()-.5)*40);
}

/* ---------- input ---------- */
let pointer=null,ix=0,iz=0;const keys={};
// in-match buttons react on touch-down: phones don't send a click for a second finger while the first one steers
function onPress(el,fn){let t=0;el.addEventListener('pointerdown',e=>{e.preventDefault();t=performance.now();fn()});
  el.addEventListener('click',()=>{if(performance.now()-t>600)fn()})}
const stick=$('stick'),knob=stick.firstElementChild;
addEventListener('pointerdown',e=>{if(pointer||st!=='play'||spect||paused||e.target.closest('button,input,select,label,.ov'))return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};stick.style.left=e.clientX+'px';stick.style.top=e.clientY+'px';stick.style.display='block';knob.style.transform='';ix=iz=0});
addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;let dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;const l=Math.hypot(dx,dy),m=Math.min(l,44);
  if(l>0){ix=dx/l*Math.min(1,l/36);iz=dy/l*Math.min(1,l/36);knob.style.transform=`translate(${dx/l*m}px,${dy/l*m}px)`}});
const up=e=>{if(pointer&&e.pointerId===pointer.id){pointer=null;ix=iz=0;stick.style.display='none'}};
addEventListener('pointerup',up);addEventListener('pointercancel',up);
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();
  if((k==='escape'||k==='p')&&st==='play'){e.preventDefault();$('pause').hidden?pauseOpen():pauseClose();return}
  if(k===' '&&st==='play'){e.preventDefault();mode==='battle'?pressItem():pressVac();return}if(!paused)keys[k]=1});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=0);
function myInput(){
  if(!me||!me.alive||cd>0)return[0,0];
  const kx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),kz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(kx||kz){const l=Math.hypot(kx,kz);return[kx/l,kz/l]}
  return[ix,iz];
}
function moveHole(h,mx,mz,dt){
  // remember which way I'm heading (for ドクロまき) and how hard I'm shaking (shakes a lid off)
  if(Math.hypot(mx,mz)>.2){const a=Math.atan2(mz,mx);if(h.la!=null){let d=Math.abs(a-h.la);if(d>Math.PI)d=2*Math.PI-d;h.shk=(h.shk||0)+d}h.la=a;h.lx=mx;h.lz=mz}
  h.shk=Math.max(0,(h.shk||0)-dt*2);
  if(h.lid>0){h.lid=Math.max(0,h.lid-(dt+Math.min(h.shk,3)*dt*1.6)*(1+fxv(h,'lid')));if(h.lid===0)h.shk=0}
  const sp=(mode==='battle'?(7.5+h.r*.7)*(h.kind==='cpu'?.68+h.skill*.24:1):7+h.r*1.2)*(h.dash>0?1.6:1)*(h.wt>0?.55:1)*(1+fxv(h,'speed'));
  h.x=Math.max(-H2+.5,Math.min(H2-.5,h.x+mx*sp*dt));h.z=Math.max(-H2+.5,Math.min(H2-.5,h.z+mz*sp*dt));
}

/* ---------- simulation (solo and host) ---------- */
function simStep(dt){
  left-=dt;elapsed+=dt;
  if(mode==='battle'&&rules.shrink){
    const s0=rules.time*.4;
    if(elapsed>s0){
      if(!nextCut)nextCut=elapsed+3;
      const minL=Math.max(9,Math.max(...aliveHoles().map(h=>h.r))*1.25);
      if(elapsed>=nextCut-3&&wl>=lim&&lim>minL+.5){wl=Math.max(minL,lim-6);placeZones();if(!warned){warned=true;shrinkWarn();ev(['sh'])}}
      if(elapsed>=nextCut&&wl<lim){setLim(wl,true);nextCut=elapsed+7}
    }
  }
  while(respQ.length&&respQ[0].at<=clock){const q=respQ.shift(),s=spec[q.id];
    if(live.has(q.id)||Math.abs(s.x)>lim-1||Math.abs(s.z)>lim-1)continue;
    if(holes.some(h=>h.alive&&Math.hypot(h.x-s.x,h.z-s.z)<h.r+TYPES[s.t].size+1)){q.at=clock+2;respQ.push(q);continue}
    spawnObj(q.id,true);ev(['r',q.id]);
  }
  itemQ=itemQ.filter(t=>{if(t<=clock){spawnItem();return false}return true});
  if(mode==='battle')bossStep();
  for(const h of holes){if(!h.alive)continue;
    let mx=0,mz=0;
    if(h.kind==='me')[mx,mz]=myInput();
    else if(h.kind==='net')[mx,mz]=h.inp;
    else if(h.frozen){}
    else{h.think-=dt;if(h.think<=0){think(h);h.think=.2+(1-h.skill)*.7}
      const k=Math.min(1,dt*(3+h.skill*5));h.dx+=(h.tx-h.dx)*k;h.dz+=(h.tz-h.dz)*k;mx=h.dx;mz=h.dz}
    moveHole(h,mx,mz,dt);
    h.mag=Math.max(0,h.mag-dt);h.dash=Math.max(0,h.dash-dt);h.vac=Math.max(0,h.vac-dt);h.wt=Math.max(0,h.wt-dt);h.bar=Math.max(0,h.bar-dt);
    if(h.big>0){h.big-=dt;if(h.big<=0){h.big=0;grow(h)}}
    // players' vacuum fires by itself as soon as the gauge is full; CPUs wait a moment
    if(h.gauge>=1&&(h.kind!=='cpu'||Math.random()<dt*.4))useVac(h);
  }
  if(mode==='battle'&&!sd&&left<=60&&rules.time>60){sd=true;sdWarn();ev(['sd'])}
  if(mode==='battle')for(const h of aliveHoles())if(Math.abs(h.x)>lim||Math.abs(h.z)>lim)fallOut(h);
  if(mode==='battle'&&elapsed>12){
    const A=aliveHoles(),need=sd?1.05:1.2;
    for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){
      const a=A[i],b=A[j];if(!a.alive||!b.alive)continue;
      const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.01,big=a.r>=b.r?a:b,sm=big===a?b:a;
      if(big.r>sm.r*need){if(d<big.r-sm.r*.4&&!(big.lid>0))kill(big,sm)}
      else if(d<a.r+b.r){
        const ov=a.r+b.r-d,t=Math.min(sm.area,dt*(ov/sm.r)*(sm.area*.35+3));sm.area-=t;big.area+=t;grow(sm);grow(big);
        const o=ov*.5*Math.min(1,dt*4),ux=dx/d,uz=dz/d;a.x-=ux*o;a.z-=uz*o;b.x+=ux*o;b.z+=uz*o}
    }
  }
  for(const o of objs){if(o.st!==0)continue;
    if(lim<H2&&(Math.abs(o.x)>lim||Math.abs(o.z)>lim)){simFall(o,null);continue}
    let hit=null;
    for(const h of holes){if(!h.alive||h.lid>0||(o.own===h&&clock<o.ownT))continue;
      const pr=h.vac>0?h.r*3.4+3:h.mag>0?h.r*2.6:0,dx=h.x-o.x,dz=h.z-o.z,reach=Math.max(pr,h.r+o.size+.5);if(dx>reach||dx<-reach||dz>reach||dz<-reach)continue;
      const d=Math.hypot(dx,dz);
      if(o.size<h.r*.92){
        if(o.item&&d<h.r){hit=h;break}
        if(pr&&!o.item&&d<pr&&d>h.r*.3){const k=Math.min(1,dt*(h.vac>0?4.5:3));o.x+=dx*k;o.z+=dz*k;if(!o.tilted){o.m.position.x=o.x;o.m.position.z=o.z}}
      }}
    if(!hit&&!o.item)hit=tipUpdate(o,dt);
    if(hit)simFall(o,hit);
  }
  if(mode==='stage'){if(allT&&clock>=allT)endMatch('clear');else if(left<=0)endMatch('time');return}
  const humans=holes.filter(h=>h.kind!=='cpu'&&h.alive).length;
  if(left<=0||aliveHoles().length<=1||humans===0)endMatch(left<=0?'time':'last');
}
/* ---------- 大物イベント: a giant UFO / robot drops in mid-battle; only a big hole can eat it ---------- */
const BOSS_NAME={ufo:'巨大UFO',robot:'巨大ロボ'};
let bossId=-1,bossUntil=0,bossNext=60,flyers=[],beam=null;
function bossStep(){ // sim side, battle only
  if(bossId>=0){const o=live.get(bossId);
    if(!o){bossId=-1;bossNext=elapsed+80;return}
    if(o.st===0&&elapsed>=bossUntil){bossFly(o);ev(['bx',o.id]);bossId=-1;bossNext=elapsed+80}
    return}
  if(elapsed<bossNext)return;
  const A=aliveHoles();if(A.length<2)return;
  // sized from the real radius (not a ビッグ boost that is about to wear off), near the middle of the floor that will stay
  const size=+Math.min(40,Math.max(2.5,Math.max(...A.map(h=>h.rB))*.8)).toFixed(2),L=Math.max(0,Math.min(lim,wl)*.35);
  let x=0,z=0,bd=-1;
  for(let n=0;n<40;n++){const tx=(Math.random()*2-1)*L,tz=(Math.random()*2-1)*L,d=Math.min(...A.map(h=>Math.hypot(h.x-tx,h.z-tz)-h.r));
    if(d>bd){bd=d;x=tx;z=tz}if(d>size+2)break}
  x=+x.toFixed(2);z=+z.toFixed(2);
  const t=Math.random()<.5?'ufo':'robot',ry=+(Math.random()*6.28).toFixed(2),id=spec.length;
  spec.push({t,x,z,ry,v:0,gold:false,sz:size});spawnObj(id,true);
  bossId=id;bossUntil=elapsed+40;ev(['bs',id,t,x,z,ry,size]);bossShout(t);
}
function bossShout(t){toast(BOSS_NAME[t]+' 出現！');feed(BOSS_NAME[t]+' があらわれた');tone(260,.35,'square',.1);tone(390,.35,'square',.1,0,.3);tone(520,.5,'square',.1,0,.6)}
function bossFly(o){ // both sides: nobody ate it, it leaves
  live.delete(o.id);const i=objs.indexOf(o);if(i>=0)objs.splice(i,1);
  flyers.push({m:o.m,t:0});toast(BOSS_NAME[o.t]+' は飛んでいった…');feed(BOSS_NAME[o.t]+' は飛んでいった');
}
function bossGone(h,t){ // both sides: it was swallowed (h) or fell off the edge (null)
  if(isSim()){bossId=-1;bossNext=elapsed+80}
  if(!h){toast(BOSS_NAME[t]+' は落ちていった…');feed(BOSS_NAME[t]+' は落ちていった');return}
  toast((h===me?'あなた':h.name)+'が '+BOSS_NAME[t]+' を飲み込んだ！');feed(`${h.name} が ${BOSS_NAME[t]} を飲み込んだ`);
  tone(160,.6,'sawtooth',.12,50);tone(660,.2,'square',.08,0,.2);tone(990,.35,'square',.08,0,.4);
}
function bossLook(o,dt){ // both sides, every frame: the light beam over the boss, and leavers flying up
  if(o){if(!beam){beam=new THREE.Mesh(new THREE.CylinderGeometry(1,1,60,24,1,true),new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}));beam.renderOrder=5}
    if(!beam.parent)scene.add(beam);beam.position.set(o.x,30,o.z);beam.scale.set(o.size*.95,1,o.size*.95);beam.material.opacity=.1+Math.sin(clock*4)*.04}
  else if(beam&&beam.parent)scene.remove(beam);
  for(let i=flyers.length-1;i>=0;i--){const f=flyers[i];f.t+=dt;f.m.position.y+=dt*(4+f.t*14);f.m.rotation.y+=dt*(2+f.t*3);
    if(f.t>2.5){scene.remove(f.m);flyers.splice(i,1)}}
}
function bossReset(){bossId=-1;bossNext=60;for(const f of flyers)scene.remove(f.m);flyers=[];if(beam&&beam.parent)scene.remove(beam)}
function sdWarn(){toast('サドンデス！');tone(220,.4,'square',.1);tone(330,.5,'square',.1,0,.35)}
function fallOut(h){ // sim side: hole left the ground
  h.alive=false;h.rank=aliveHoles().length+1;ev(['o',h.i,h.rank]);fallFx(h);
}
function fallFx(h){
  h.alive=false;h.fell=true;h.dying=.5;h.lab.style.display='none';h.arw.style.display='none';
  feed(`${h.name} が落ちた`);hud();
  if(h===me){tone(400,1,'sawtooth',.15,40);
    if(net.role==='solo')endMatch('dead');
    else{spect=true;$('hud').hidden=true;$('fx').hidden=true;
      overCard('床から落ちた…',h.rank+'位',`${holes.length}つの穴のうち`,false,[['飲み込んだ数',cnt],['倒した穴',me.kills],['最大サイズ','Lv'+lvl]],true)}}
}
function shrinkWarn(){toast('床がくずれる！');tone(440,.3,'sawtooth',.08);tone(440,.3,'sawtooth',.08,0,.4)}

/* ---------- client prediction ---------- */
function clientStep(dt){
  left=Math.max(0,left-dt);elapsed+=dt;
  for(const h of holes){if(!h.alive)continue;
    if(h===me){const [mx,mz]=myInput();moveHole(h,mx,mz,dt)}
    else{const k=Math.min(1,dt*12);h.x+=(h.nx-h.x)*k;h.z+=(h.nz-h.z)*k}
  }
}

/* ---------- networking (PeerJS / WebRTC, host is authoritative) ---------- */
const net={role:'solo',peer:null,lobby:[],host:null,code:'',out:[],acc:0,inAcc:0,lastIn:'',send(m){for(const p of net.lobby)if(p.conn&&p.conn.open)try{p.conn.send(m)}catch(e){}}};
function ev(e){if(net.role==='host')net.out.push(e)}
function peerOpts(){const p=Q.get('peer');if(!p)return{debug:0};const [host,port]=p.split(':');return{host,port:+port||9000,path:'/',secure:false,debug:0}}
const netMsg=s=>$('netMsg').textContent=s;
const cleanName=s=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,8)||'ななし';
const CODE_CH='ABCDEFGHJKLMNPQRSTUVWXYZ';
const code4=()=>Array.from({length:4},()=>CODE_CH[Math.random()*CODE_CH.length|0]).join('');
try{$('nm').value=localStorage.getItem('droptown-name')||''}catch(e){}
function myNetName(){const n=cleanName($('nm').value);try{localStorage.setItem('droptown-name',n)}catch(e){}return n}
$('bNet').onclick=()=>{netMsg(window.Peer?'':'ネット対戦を読み込めませんでした');show('net')};
$('bBack2').onclick=()=>{leaveNet();show('title')};
$('bLeave1').onclick=toTitle;
$('code').addEventListener('input',e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z]/g,'')});

function leaveNet(){
  const p=net.peer;
  net.peer=null;net.lobby=[];net.host=null;net.role='solo';
  if(p){try{p.destroy()}catch(e){}}
}
function createRoom(){
  if(!window.Peer){netMsg('ネット対戦を読み込めませんでした');return}
  audio();leaveNet();const name=myNetName();net.code=code4();netMsg('部屋を作っています…');
  const peer=net.peer=new Peer('droptown-'+net.code.toLowerCase(),peerOpts());
  peer.on('open',()=>{net.role='host';net.lobby=[{name,conn:null,skin:skinData.eq,lv:skinData.lv[skinData.eq]||1}];$('rlSkinFx').hidden=false;$('rulesLobby').append($('rules'));$('rules').removeAttribute('aria-disabled');paintRules(uiRules);showLobby();broadcastLobby()});
  peer.on('error',e=>{if(e.type==='unavailable-id'){createRoom();return}if(net.role!=='host')netMsg('部屋を作れませんでした（'+e.type+'）')});
  peer.on('connection',c=>{
    c.on('data',d=>hostData(c,d));
    const gone=()=>hostLeave(c);c.on('close',gone);c.on('error',gone);
  });
}
function hostData(c,d){
  if(!d||typeof d!=='object')return;
  if(d.t==='hello'){
    if(net.lobby.some(p=>p.conn===c))return;
    if(matchOn){c.send({t:'busy'});setTimeout(()=>c.close(),300);return}
    if(net.lobby.length>=8){c.send({t:'full'});setTimeout(()=>c.close(),300);return}
    net.lobby.push({name:cleanName(d.name),conn:c,idx:-1,skin:skinId(d.skin),lv:Math.max(1,Math.min(5,d.lv|0))});broadcastLobby();tone(880,.08,'square',.05);
  }else if(d.t==='in'){
    const p=net.lobby.find(p=>p.conn===c);if(!p||p.idx<0||!holes[p.idx])return;
    const cl=v=>Math.max(-1,Math.min(1,+v||0));let x=cl(d.x),z=cl(d.z);const l=Math.hypot(x,z);if(l>1){x/=l;z/=l}
    holes[p.idx].inp=[x,z];
  }else if(d.t==='vac'){const p=net.lobby.find(p=>p.conn===c);if(p&&p.idx>=0)useVac(holes[p.idx])}
  else if(d.t==='use'){const p=net.lobby.find(p=>p.conn===c);if(p&&p.idx>=0)useItem(holes[p.idx])}
}
function hostLeave(c){
  const p=net.lobby.find(p=>p.conn===c);if(!p)return;
  net.lobby=net.lobby.filter(q=>q!==p);
  if(matchOn&&p.idx>=0&&holes[p.idx]){holes[p.idx].kind='cpu';feed(p.name+' が抜けた（CPUが代わりに動きます）')}
  if(!matchOn)broadcastLobby();
}
function broadcastLobby(){
  if(net.role!=='host')return;
  const m={t:'lobby',code:net.code,names:net.lobby.map(p=>p.name),rules:readRules()};
  net.send(m);renderLobby(m);
}
function showLobby(){show('lobby')}
function renderLobby(m){
  $('lCode').textContent=m.code;
  const ul=$('lPlayers');ul.textContent='';
  m.names.forEach((n,i)=>{const li=document.createElement('li');li.textContent=n;li.style.background=HCOL[i%HCOL.length];ul.append(li)});
  const host=net.role==='host';
  $('bHostGo').hidden=!host;$('lWait').hidden=host;
  if(!host){$('rlSkinFx').hidden=false;paintRules(sanitizeRules(m.rules));$('rulesLobby').append($('rules'));$('rules').setAttribute('aria-disabled','true')}
  if(st!=='play'||!matchOn)show('lobby');
}
$('bCreate').onclick=createRoom;
$('bHostGo').onclick=()=>{
  if(net.role!=='host')return;
  const r=readRules(),seed=Math.random()*1e9|0,names=net.lobby.map(p=>p.name),skins=[...net.lobby.map(p=>p.skin||null),...cpuSkins(r.cpu)];
  net.lobby.forEach((p,i)=>{p.idx=i;if(p.conn)try{p.conn.send({t:'start',seed,rules:r,names,me:i,skins,lvs:net.lobby.map(p=>p.lv||1)})}catch(e){}});
  setupMatch({mode:'battle',rules:r,seed,names,myIdx:0,skins,fx:net.lobby.map(p=>effectFor(p.skin,p.lv))});
};
function backToLobby(){matchOn=false;st='lobby';$('hud').hidden=true;for(const p of net.lobby)p.idx=-1;broadcastLobby();showLobby()}

function joinRoom(){
  if(!window.Peer){netMsg('ネット対戦を読み込めませんでした');return}
  const code=$('code').value.trim().toUpperCase();
  if(!/^[A-Z]{4}$/.test(code)){netMsg('4文字のコードを入れてね');return}
  audio();leaveNet();const name=myNetName();netMsg('つないでいます…');
  const peer=net.peer=new Peer(peerOpts());
  peer.on('open',()=>{
    const c=peer.connect('droptown-'+code.toLowerCase(),{reliable:true});net.host=c;
    c.on('open',()=>{net.role='client';net.code=code;c.send({t:'hello',name,skin:skinData.eq,lv:skinData.lv[skinData.eq]||1})});
    c.on('data',clientData);
    c.on('close',()=>{if(net.role==='client'){toTitle();setTimeout(()=>{show('net');netMsg('ホストとの接続が切れました')},50)}});
  });
  peer.on('error',e=>netMsg(e.type==='peer-unavailable'?'部屋が見つかりません。コードを確かめてね':'つながりませんでした（'+e.type+'）'));
}
$('bJoin').onclick=joinRoom;
$('code').addEventListener('keydown',e=>{if(e.key==='Enter')joinRoom()});

function clientData(d){
  if(!d||typeof d!=='object')return;
  if(d.t==='lobby'){if(Array.isArray(d.names)){matchOn=false;if(st==='play'||st==='over'){st='lobby';$('hud').hidden=true}renderLobby({code:String(d.code||'').slice(0,4),names:d.names.map(cleanName),rules:d.rules})}}
  else if(d.t==='busy'||d.t==='full'){const m=d.t==='busy'?'いまバトル中です。終わってから入ってね':'部屋がいっぱいです';leaveNet();show('net');netMsg(m)}
  else if(d.t==='start'){if(!Array.isArray(d.names))return;audio();setupMatch({mode:'battle',rules:sanitizeRules(d.rules),seed:d.seed|0,names:d.names.map(cleanName),myIdx:Math.max(0,Math.min(d.names.length-1,d.me|0)),skins:Array.isArray(d.skins)?d.skins.slice(0,32).map(skinId):[],
    fx:Array.isArray(d.skins)&&Array.isArray(d.lvs)?d.names.map((n,i)=>effectFor(skinId(d.skins[i]),d.lvs[i])):null})} // same effects as the host, so my own movement is predicted right
  else if(d.t==='s'&&matchOn)applySnap(d);
  else if(d.t==='end'&&matchOn){
    matchOn=false;if(Array.isArray(d.ranks))holes.forEach((h,i)=>h.rank=d.ranks[i]|0);
    clearRocks();for(const h of holes)h.lid=0;spect=false;showFinal(d.why);
  }
}
function applySnap(d){
  for(const e of Array.isArray(d.ev)?d.ev:[]){
    const k=e[0];
    if(k==='f'){const o=live.get(e[1]);if(o&&o.st===0)startFall(o,holes[e[2]]||null)}
    else if(k==='r'){if(!live.has(e[1])&&spec[e[1]])spawnObj(e[1],true)}
    else if(k==='ia'){if(TYPES[e[2]]&&TYPES[e[2]].item&&!live.has(e[1])){spec[e[1]]={t:e[2],x:+e[3],z:+e[4],ry:0,v:0,gold:false};spawnObj(e[1],true)}}
    else if(k==='k'){const a=holes[e[1]],b=holes[e[2]];if(a&&b&&b.alive){b.rank=e[3]|0;killFx(a,b)}}
    else if(k==='fx'){const h=holes[e[1]];if(h)fxShow(h,e[2])}
    else if(k==='lr')launchRock(e[1],e[2]);
    else if(k==='bs'){if(TYPES[e[2]]&&TYPES[e[2]].boss&&!live.has(e[1])){spec[e[1]]={t:e[2],x:+e[3],z:+e[4],ry:+e[5]||0,v:0,gold:false,sz:Math.max(1,Math.min(40,+e[6]||1))};spawnObj(e[1],true);bossShout(e[2])}}
    else if(k==='bx'){const o=live.get(e[1]);if(o&&o.boss&&o.st===0)bossFly(o)}
    else if(k==='be'){if(TYPES[e[2]]&&TYPES[e[2]].boss)bossGone(holes[e[1]]||null,e[2])}
    else if(k==='lh'){if(holes[e[1]]===me)lidHitMe=true}
    else if(k==='sh')shrinkWarn();
    else if(k==='sd'){sd=true;sdWarn()}
    else if(k==='o'){const h=holes[e[1]];if(h&&h.alive){h.rank=e[2]|0;fallFx(h)}}
  }
  const H=Array.isArray(d.h)?d.h:[];
  holes.forEach((h,i)=>{const b=i*5;if(b+4>=H.length)return;
    const x=+H[b],z=+H[b+1],F=H[b+4]|0;h.rT=+H[b+2]||h.rT;h.mag=F&1?1:0;h.dash=F&2?1:0;h.vac=F&4?1:0;h.big=F&8?1:0;h.wt=F&16?1:0;h.bar=F&32?1:0;h.lid=F&64?1:0;
    if(Array.isArray(d.hd))h.hold=ITEMS[(d.hd[i]|0)-1]||null;
    if(Array.isArray(d.gv)&&typeof d.gv[i]==='number')h.gauge=Math.max(0,Math.min(1,d.gv[i]));
    if(h===me){if(me.alive){const dx=x-me.x,dz=z-me.z;if(Math.hypot(dx,dz)>5){me.x=x;me.z=z}else{me.x+=dx*.3;me.z+=dz*.3}}}
    else{h.nx=x;h.nz=z}
  });
  if(typeof d.tm==='number')left=d.tm;
  if(typeof d.wl==='number'&&d.wl!==wl){wl=d.wl;placeZones()}
  if(typeof d.lim==='number'&&d.lim!==lim)setLim(d.lim,d.lim<lim);
  hud();
}
function netFlush(){
  const r2=v=>Math.round(v*100)/100;
  const h=[];for(const o of holes)h.push(r2(o.x),r2(o.z),r2(o.rT),o.alive?1:0,(o.mag>0?1:0)|(o.dash>0?2:0)|(o.vac>0?4:0)|(o.big>0?8:0)|(o.wt>0?16:0)|(o.bar>0?32:0)|(o.lid>0?64:0));
  net.send({t:'s',tm:Math.round(left*10)/10,lim:r2(lim),wl:r2(wl),h,gv:holes.map(o=>r2(o.gauge)),hd:holes.map(o=>o.hold?ITEMS.indexOf(o.hold)+1:0),ev:net.out});net.out=[];
}
function netTick(dt){
  if(net.role==='host'&&matchOn){net.acc+=dt;if(net.acc>=1/15){net.acc=0;netFlush()}}
  if(net.role==='client'&&matchOn&&net.host&&net.host.open){
    net.inAcc+=dt;if(net.inAcc>=.05){net.inAcc=0;const [x,z]=myInput(),k=`${x.toFixed(2)},${z.toFixed(2)}`;
      if(k!==net.lastIn||Math.random()<.2){net.lastIn=k;try{net.host.send({t:'in',x:+x.toFixed(2),z:+z.toFixed(2)})}catch(e){}}}
  }
}

/* ---------- CUT mode (prototype): draw a line, enclose ground, the enclosed piece falls ---------- */
const G=1.5,GN=Math.ceil(W/G),GC=GN*GN,gidx=(x,z)=>Math.max(0,Math.min(GN-1,Math.floor((z+H2)/G)))*GN+Math.max(0,Math.min(GN-1,Math.floor((x+H2)/G)));
const cx_=i=>-H2+(i%GN+.5)*G,cz_=i=>-H2+((i/GN|0)+.5)*G;
const grid=new Uint8Array(GC),lab=new Int32Array(GC),bfs=new Int32Array(GC); // 0 ground, 1 line, 2 gone
let trail=[],trailAt=new Int32Array(GC).fill(-1),cutLast=-1,cutBest=0,cutCars=[],cutCol=null,cutFlash=0;
let cutHi=0;try{cutHi=+localStorage.getItem('droptown-cutbest')||0}catch(e){}
const _m4=new THREE.Matrix4(),_c3=new THREE.Color();
const tileGeo=new THREE.PlaneGeometry(G,G).rotateX(-Math.PI/2);
const pitIM=new THREE.InstancedMesh(tileGeo,stMat,GC);pitIM.count=0;pitIM.renderOrder=-1;pitIM.frustumCulled=false;scene.add(pitIM);
const lineMat=new THREE.MeshBasicMaterial({color:0xff4d8d,transparent:true,opacity:.9,depthWrite:false});
const lineIM=new THREE.InstancedMesh(new THREE.PlaneGeometry(G*.9,G*.9).rotateX(-Math.PI/2),lineMat,GC);lineIM.count=0;lineIM.frustumCulled=false;scene.add(lineIM);
const abyss=new THREE.Mesh(new THREE.PlaneGeometry(900,900).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x0d0818,fog:false}));abyss.position.y=-30;scene.add(abyss);
const WD=5,wallGeo2=new THREE.PlaneGeometry(G,WD).translate(0,-WD/2,0);
{const p=wallGeo2.attributes.position,a=new Float32Array(p.count*3),top=new THREE.Color('#7a5a3c'),bot=new THREE.Color('#0d0818');
 for(let i=0;i<p.count;i++){_c3.copy(top).lerp(bot,Math.min(1,-p.getY(i)/WD*1.3));a.set([_c3.r,_c3.g,_c3.b],i*3)}wallGeo2.setAttribute('color',new THREE.BufferAttribute(a,3))}
const wallIM=new THREE.InstancedMesh(wallGeo2,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}),GC);wallIM.count=0;wallIM.frustumCulled=false;scene.add(wallIM);
const _q2=new THREE.Quaternion(),_v3=new THREE.Vector3(),_s1=new THREE.Vector3(1,1,1);
function wallsBuild(){wallIM.count=0;
  for(let i=0;i<GC;i++){if(grid[i]!==2)continue;const x=cx_(i),z=cz_(i),n=nb4(i);
    for(let k=0;k<4;k++){const j=n[k];if(j>=0&&grid[j]===2)continue;if(wallIM.count>=GC)return;
      const [ox,oz,ry]=[[-G/2,0,Math.PI/2],[G/2,0,Math.PI/2],[0,-G/2,0],[0,G/2,0]][k];
      _q2.setFromAxisAngle(Y_AX,ry);_m4.compose(_v3.set(x+ox,0,z+oz),_q2,_s1);wallIM.setMatrixAt(wallIM.count++,_m4)}}
  wallIM.instanceMatrix.needsUpdate=true}
const CH_N=2500,chIM=new THREE.InstancedMesh(new THREE.BoxGeometry(G*.98,.9,G*.98),new THREE.MeshLambertMaterial(),CH_N);chIM.count=0;chIM.frustumCulled=false;scene.add(chIM);
let chs=[];
const cutter=new THREE.Group();{const pink=new THREE.MeshLambertMaterial({color:0xff4d8d,emissive:0x5a0a2a});
  const c=new THREE.Mesh(new THREE.ConeGeometry(.55,1.3,12).rotateX(Math.PI),pink);c.position.y=.9;cutter.add(c);
  const r=new THREE.Mesh(new THREE.TorusGeometry(.75,.12,6,20).rotateX(Math.PI/2),new THREE.MeshLambertMaterial({color:0xffffff}));r.position.y=.25;cutter.add(r);cutter.userData.ring=r}
cutter.visible=false;scene.add(cutter);
const VEH=new Set(['car','taxi','bus','truck','tractor','forklift']);
function cutClear(){grid.fill(0);trail=[];trailAt.fill(-1);pitIM.count=0;wallIM.count=0;lineIM.count=0;chIM.count=0;chs=[];cutCars=[];cutLast=-1;cutter.visible=false}
function pitAdd(i){_m4.makeTranslation(cx_(i),.02,cz_(i));pitIM.setMatrixAt(pitIM.count++,_m4);pitIM.instanceMatrix.needsUpdate=true}
function lineDraw(){lineIM.count=0;for(const i of trail){_m4.makeTranslation(cx_(i),.05,cz_(i));lineIM.setMatrixAt(lineIM.count++,_m4)}lineIM.instanceMatrix.needsUpdate=true}
function startCut(){
  audio();net.role='solo';
  setupMatch({mode:'cut',rules:{...STAGE_RULES,time:75,map:'random',magnet:false,dash:false,skull:false,clock:false,big:false,weight:false,gold:true},seed:Math.random()*1e9|0,names:['あなた'],myIdx:0});
}
function cutSetup(){ // called from setupMatch when mode==='cut'
  cutClear();cutBest=0;cutFlash=0;
  me.g.visible=false;me.r=me.rT=3.4;cutter.visible=true;cutter.position.set(me.x,0,me.z);
  // ground colour per cell, for the falling slabs
  const im=gx.getImageData(0,0,2048,2048).data;cutCol=new Float32Array(GC*3);
  for(let i=0;i<GC;i++){const p=(Math.min(2047,px(cz_(i))|0)*2048+Math.min(2047,px(cx_(i))|0))*4;_c3.setRGB(im[p]/255,im[p+1]/255,im[p+2]/255,THREE.SRGBColorSpace);cutCol[i*3]=_c3.r;cutCol[i*3+1]=_c3.g;cutCol[i*3+2]=_c3.b}
  // traffic: vehicles standing in a road lane start driving
  for(const o of objs){if(!VEH.has(o.t))continue;const s=spec[o.id],dx=Math.cos(s.ry),dz=-Math.sin(s.ry);
    const onRoad=Math.abs(dx)>.9?Array.from({length:N+1},(_,k)=>roadC(k)).some(c=>Math.abs(o.z-c)<2):Math.abs(dz)>.9&&Array.from({length:N+1},(_,k)=>roadC(k)).some(c=>Math.abs(o.x-c)<2);
    if(onRoad&&Math.random()<.45){const v=2.6+Math.random()*1.8;o.vx=Math.round(dx)*v;o.vz=Math.round(dz)*v;cutCars.push(o)}}
  $('lv').textContent='0%';
}
const nb4=i=>{const x=i%GN,z=i/GN|0;return[x>0?i-1:-1,x<GN-1?i+1:-1,z>0?i-GN:-1,z<GN-1?i+GN:-1]};
const edgeCell=i=>{const x=i%GN,z=i/GN|0;if(x===0||z===0||x===GN-1||z===GN-1)return true;return nb4(i).some(j=>j>=0&&grid[j]===2)};
function tryCut(){
  // label ground components (line and pits block); keep the biggest one touching the map edge, drop the rest
  lab.fill(-1);let n=0,keep=-1,keepSz=-1,keepAny=-1,anySz=-1;const sz=[];
  for(let s=0;s<GC;s++){if(grid[s]!==0||lab[s]>=0)continue;let h=0,t=0,edge=false;bfs[t++]=s;lab[s]=n;
    while(h<t){const i=bfs[h++],x=i%GN,z=i/GN|0;if(x===0||z===0||x===GN-1||z===GN-1)edge=true;
      for(const j of nb4(i))if(j>=0&&grid[j]===0&&lab[j]<0){lab[j]=n;bfs[t++]=j}}
    sz.push(t);if(edge&&t>keepSz){keepSz=t;keep=n}if(t>anySz){anySz=t;keepAny=n}n++}
  if(keep<0)keep=keepAny;
  const drop=new Uint8Array(GC);let cells=0;
  for(let i=0;i<GC;i++)if(grid[i]===0&&lab[i]!==keep){drop[i]=1;grid[i]=2;pitAdd(i);cells++}
  for(const i of trail){grid[i]=0;trailAt[i]=-1}trail=[];lineDraw();
  if(!cells)return;
  wallsBuild();
  // slabs + everything standing on them falls
  const pcx=me.x,pcz=me.z;
  for(let i=0;i<GC&&chs.length<CH_N;i++)if(drop[i]){const d=Math.hypot(cx_(i)-pcx,cz_(i)-pcz);chs.push({i,y:-.46,vy:0,delay:Math.min(.6,d*.012)+Math.random()*.08,rx:(Math.random()-.5)*2,rz:(Math.random()-.5)*2,a:0})}
  let got=0,val=0;
  for(const o of objs){if(o.st)continue;const i=gidx(o.x,o.z);if(!drop[i])continue;
    startFall(o,null);o.vy=-Math.random()*2;if(o.item)continue;got++;val+=o.val;eatV+=o.val;cnt++}
  cutBest=Math.max(cutBest,got);
  const big=Math.min(1,cells/600);shake=Math.min(1.6,shake+.25+big*1.2);if(cells>60)hitstop=Math.max(hitstop,.05+big*.08);
  tone(90,.6,'sawtooth',.12+big*.1,40);
  for(let k=0;k<Math.min(got,14);k++){const semi=[0,2,4,7,9][k%5]+12*Math.floor(k/5);tone(520*Math.pow(2,semi/12),.12,'triangle',.12,0,.05+k*.06)}
  if(got>=8){const c=$('combo');c.textContent=`${got}コ まとめて落とした！`;c.style.opacity=1;comboT=1.6}
  if(got>=25)toast('ごっそり！');
}
function cutBreak(){ // a car ran over the line
  for(const i of trail){grid[i]=0;trailAt[i]=-1}trail=[];lineDraw();cutFlash=.5;shake=Math.max(shake,.5);
  toast('線を切られた！');tone(200,.25,'square',.1,90);
}
function cutEnter(c){cutLast=c;
  if(grid[c]===1){if(trailAt[c]<trail.length-3)tryCut();return} // closed a loop
  if(grid[c]!==0)return;
  if(edgeCell(c)){if(trail.length>=2){grid[c]=1;trailAt[c]=trail.length;trail.push(c);tryCut()}else{for(const i of trail){grid[i]=0;trailAt[i]=-1}trail=[];lineDraw()}return}
  grid[c]=1;trailAt[c]=trail.length;trail.push(c);lineDraw();if(trail.length%3===0)tone(900+trail.length*4,.03,'square',.025);
}
function cutStep(dt){
  left-=dt;elapsed+=dt;
  // move the cutter; it cannot step into a pit
  let [mx,mz]=myInput();const sp=10.5*dt;
  const nx=Math.max(-H2+.3,Math.min(H2-.3,me.x+mx*sp)),nz=Math.max(-H2+.3,Math.min(H2-.3,me.z+mz*sp));
  if(grid[gidx(nx,me.z)]!==2)me.x=nx;if(grid[gidx(me.x,nz)]!==2)me.z=nz;
  const c=gidx(me.x,me.z);
  if(c!==cutLast){
    if(cutLast>=0&&c%GN!==cutLast%GN&&(c/GN|0)!==(cutLast/GN|0))cutEnter((cutLast/GN|0)*GN+c%GN); // keep the line 4-connected
    cutEnter(c)}
  // traffic
  for(const o of cutCars){if(o.st)continue;
    o.x+=o.vx*dt;o.z+=o.vz*dt;if(o.x>H2)o.x-=W;if(o.x<-H2)o.x+=W;if(o.z>H2)o.z-=W;if(o.z<-H2)o.z+=W;
    o.m.position.x=o.x;o.m.position.z=o.z;
    const ci=gidx(o.x,o.z),l=Math.hypot(o.vx,o.vz)||1,fi=gidx(o.x+o.vx/l*o.size*.8,o.z+o.vz/l*o.size*.8);
    if(grid[ci]===2){startFall(o,null);eatV+=o.val;cnt++;tone(300,.2,'triangle',.1,120);continue}
    if(grid[fi]===1||grid[ci]===1){cutBreak()}
  }
  if(left<=0)endMatch('time');
}
function cutVisual(dt){
  if(mode!=='cut'||!me)return;
  cutter.position.set(me.x,0,me.z);cutter.userData.ring.rotation.y+=dt*8;cutter.children[0].position.y=.9+Math.sin(clock*8)*.12;
  lineMat.opacity=cutFlash>0?(Math.sin(clock*40)>0?.2:.9):.75+Math.sin(clock*10)*.2;cutFlash=Math.max(0,cutFlash-dt);
  lineMat.color.set(trail.length>40?0xffbe0b:0xff4d8d);
  let k=0;
  for(const c of chs){if(c.delay>0){c.delay-=dt}else{c.vy-=26*dt;c.y+=c.vy*dt;c.a+=dt}
    if(c.y<-28)continue;
    _m4.makeRotationFromEuler(new THREE.Euler(c.rx*c.a,0,c.rz*c.a));_m4.setPosition(cx_(c.i),c.y,cz_(c.i));chIM.setMatrixAt(k,_m4);
    _c3.setRGB(cutCol[c.i*3],cutCol[c.i*3+1],cutCol[c.i*3+2]);chIM.setColorAt(k,_c3);k++}
  if(k===0&&chs.length)chs=[];
  chIM.count=k;chIM.instanceMatrix.needsUpdate=true;if(chIM.instanceColor)chIM.instanceColor.needsUpdate=true;
  if(st==='play'){const p=totalV?eatV/totalV*100:0;$('lv').textContent=(p<10?p.toFixed(1):Math.floor(p))+'%'}
}

/* ---------- airflow streaks spiralling into my hole ---------- */
const SW_N=64,swPos=new Float32Array(SW_N*6),swCol=new Float32Array(SW_N*6),swP=[],Y_AX=new THREE.Vector3(0,1,0);
const swGeo=new THREE.BufferGeometry();swGeo.setAttribute('position',new THREE.BufferAttribute(swPos,3));swGeo.setAttribute('color',new THREE.BufferAttribute(swCol,3));
const swirlMesh=new THREE.LineSegments(swGeo,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
swirlMesh.frustumCulled=false;swirlMesh.renderOrder=5;scene.add(swirlMesh);
for(let i=0;i<SW_N;i++)swP.push({a:Math.random()*6.28,r:1.2+Math.random()*1.5,m:2.7});
function swirl(dt){
  const h=me,on=st==='play'&&mode!=='cut'&&h&&h.alive;swirlMesh.visible=!!on;if(!on)return;
  const boost=h.vac>0?1:h.mag>0?.6:0,n=boost?SW_N:SW_N/2|0,amp=.28+boost*.7,R=h.r,cc=h.vac>0?VACC:h.mag>0?MAGC:h.base;
  for(let i=0;i<SW_N;i++){const p=swP[i],j=i*6;
    if(i>=n){swCol.fill(0,j,j+6);continue}
    p.r-=dt*(.55+boost*1.6)*(1+1/p.r);p.a+=dt*(1.3+boost*2)/p.r;
    if(p.r<1.03){p.m=boost?2.4+Math.random()*1.6:1.7+Math.random()*1;p.r=p.m;p.a=Math.random()*6.28}
    const t=Math.max(0,Math.min(1,(p.m-p.r)*2.5))*Math.min(1,(p.r-1.03)*4)*amp,a2=p.a-.32/p.r,r2=p.r+.18;
    swPos[j]=h.x+Math.cos(p.a)*p.r*R;swPos[j+1]=.12;swPos[j+2]=h.z+Math.sin(p.a)*p.r*R;
    swPos[j+3]=h.x+Math.cos(a2)*r2*R;swPos[j+4]=.12;swPos[j+5]=h.z+Math.sin(a2)*r2*R;
    const k=.55+.45*(1-boost);
    swCol[j]=t*(k+cc.r*(1-k));swCol[j+1]=t*(k+cc.g*(1-k));swCol[j+2]=t*(k+cc.b*(1-k));swCol[j+3]=swCol[j+4]=swCol[j+5]=0;
  }
  swGeo.attributes.position.needsUpdate=true;swGeo.attributes.color.needsUpdate=true;
}

/* ---------- main loop ---------- */
const camLook=new THREE.Vector3(),tmpV=new THREE.Vector3();
const backOut=t=>1+2.7*(t-1)**3+1.7*(t-1)**2;
let prev=performance.now(),clock=0,shake=0,hitstop=0,camR=1.2;const camBase=new THREE.Vector3(0,16,14),_sh=new THREE.Vector3();
function frame(now){
  let dt=paused?0:Math.min(.05,(now-prev)/1000);prev=now;
  if(hitstop>0){hitstop-=dt;dt*=.06}clock+=dt;
  if(st==='play'&&matchOn){
    if(cd>0){const b=Math.ceil(cd);cd-=dt;const a=Math.ceil(cd);if(a!==b){if(a>0){toast(String(a));tone(520,.1,'square',.07)}else{toast(mode==='battle'?'最後まで生き残れ！':'スタート！');tone(780,.25,'square',.08)}}}
    else if(mode==='cut')cutStep(dt);else if(isSim())simStep(dt);else clientStep(dt);
    const s=Math.max(0,Math.ceil(left));$('time').textContent=fmt(s);$('time').classList.toggle('hurry',left<10);
    if(left<10&&s!==lastTick&&s>0&&cd<=0){lastTick=s;tone(880,.06,'square',.05)}
  }
  netTick(dt);
  // holes: visuals
  for(const h of holes){
    if(h.dying>0){h.dying-=dt;const k=Math.max(0,h.dying/.5);h.g.scale.set(h.r*k,1,h.r*k);if(h.dying<=0)h.g.visible=false;continue}
    if(!h.alive)continue;
    h.r+=(h.rT-h.r)*Math.min(1,dt*5);
    h.g.position.set(h.x,0,h.z);h.g.scale.set(h.r,1,h.r);lidLook(h);if(h.skinSpin){h.skinM.rotation.y+=dt*h.skinSpin;h.skinM.material.color.setScalar(1.15+Math.sin(clock*5+h.i)*.35)}
    const fxOn=h.vac>0||h.mag>0||h.dash>0||h.big>0||h.wt>0;
    h.rim.material.color.copy(h.bar>0?BARC:h.vac>0?VACC:h.mag>0?MAGC:h.dash>0?DASHC:h.big>0?BIGC:h.wt>0?WTC:h.base);
    h.rim.material.opacity=fxOn?.75+Math.sin(clock*20)*.25:.75+Math.sin(clock*6+h.i)*.15;
  }
  if(me&&me.alive&&st==='play'){
    const L=mode==='cut'?1:lvOf(me.rT/(me.big>0?BIGK:1));if(L>lvl){lvl=L;toast('サイズアップ！');tone(660,.1,'square',.09);tone(990,.22,'square',.09,0,.1);hud()}
    const f=[me.vac>0?'バキューム':'',me.mag>0?'磁石':'',me.dash>0?'ダッシュ':'',me.big>0?'ビッグ':'',me.wt>0?'おもり':''].filter(Boolean).join('・');$('fx').hidden=!f;$('fx').textContent=f;
  }
  {const ib=$('itm'),on=st==='play'&&mode==='battle'&&!spect&&!!me&&me.alive&&!!me.hold;ib.hidden=!on;if(on&&ib.dataset.t!==me.hold){ib.dataset.t=me.hold;ib.querySelector('span').textContent=ICON_OF[me.hold];ib.setAttribute('aria-label',NAME_OF[me.hold]+'を使う')}}
  {const vb=$('vac'),on=st==='play'&&mode!=='cut'&&!spect&&!!me&&me.alive;vb.hidden=!on;
    if(on){const g=me.vac>0?1:me.gauge;vb.style.setProperty('--g',(g*100).toFixed(1)+'%');vb.classList.toggle('full',me.gauge>=1&&!me.vac);vb.classList.toggle('on',me.vac>0)}}
  swirl(dt);cutVisual(dt);if(st==='play'&&!paused)rockStep(dt);
  MAT_E.emissiveIntensity=.24+Math.sin(clock*5)*.1;
  if(comboT>0){comboT-=dt;if(comboT<=0){combo=0;$('combo').style.opacity=0}}
  // objects: visuals + falling
  let bo=null;
  for(let i=objs.length-1;i>=0;i--){const o=objs[i];
    if(o.st===0){if(o.boss)bo=o;
      if(o.grow<1){o.grow=Math.min(1,o.grow+dt*2.5);o.m.scale.setScalar(Math.max(.01,backOut(o.grow))*o.k)}
      if(o.item){o.m.position.y=.25+Math.sin(clock*3+o.id)*.15;o.m.rotation.y+=dt*1.6;o.icon.scale.setScalar(1.7+(me?me.r*.3:0));continue}
      let want=0;
      if(o.hh>2.4){ // fade tall things standing between the camera and my hole
        let hide=false;
        if(st==='play'&&me&&me.alive){
          const C=cam.position,fz=o.z-o.size;
          if(o.z+o.size>me.z+me.r*.3&&fz<C.z&&Math.abs(o.x-me.x)<o.size+me.r+.6){
            const ray=C.y*Math.max(0,fz-me.z)/Math.max(.1,C.z-me.z);hide=o.hh>ray-.3;
          }
        }
        if(hide)want=1;
      }
      if(!want&&!o.gold&&st==='play'&&mode!=='cut'&&me&&me.alive){ // edible and worth it: glow softly
        const R=me.rT;if(o.size<R*.92&&o.size>=R*.4){const dx=o.x-me.x,dz=o.z-me.z,M=R*5+12;if(dx<M&&dx>-M&&dz<M&&dz>-M)want=2}}
      if(want!==(o.mw|0)){o.mw=want;o.m.material=want===1?(o.gold?GOLD_F:MAT_F):want===2?MAT_E:(o.gold?GOLD:MAT)}
      if(st==='play'&&matchOn&&!isSim())tipUpdate(o,dt); // clients: lean visually, the host decides the drop
    }else{
      if(o.h){o.x+=(o.h.x-o.x)*Math.min(1,dt*2.6);o.z+=(o.h.z-o.z)*Math.min(1,dt*2.6)}
      o.vy-=(o.h?42:14)*dt;o.y+=o.vy*dt;
      if(o.tilt<1.25){const a=Math.min(dt*(o.h?3.8:1.5),1.25-o.tilt);o.m.rotateOnWorldAxis(o.ax,a);o.tilt+=a}
      o.m.position.set(o.x,o.y,o.z);
      if(o.h){const k=Math.min(1,-o.y/(o.hh+5));o.m.scale.setScalar(Math.max(.15,1-k*.85)*o.k);o.m.rotateOnWorldAxis(Y_AX,dt*(2+k*4))}
      if(o.y<-(o.h?o.hh+5:o.hh+1)){objs.splice(i,1);fallDone(o)}
    }
  }
  bossLook(bo,dt);
  for(let i=chunks.length-1;i>=0;i--){const c=chunks[i];if(c.delay>0){c.delay-=dt;continue}
    c.vy-=30*dt;c.m.position.y+=c.vy*dt;c.m.rotation.x+=c.rx*dt;c.m.rotation.z+=c.rz*dt;
    if(c.m.position.y<-45){scene.remove(c.m);chunks.splice(i,1)}}
  warnMat.opacity=.25+Math.abs(Math.sin(clock*6))*.35;
  // camera: follow me, or the biggest hole while watching
  let f=me;
  if(!f||(!f.alive&&f.dying<=0)){const A=aliveHoles().sort((a,b)=>b.r-a.r);f=A[0]||{x:0,z:0,r:3}}
  scene.fog.near=90+f.r*5;scene.fog.far=230+f.r*10;
  if(st==='play'){
    camR+=((f.rT||f.r)-camR)*Math.min(1,dt*1.6);
    tmpV.set(f.x,13+camR*3.4,f.z+10.5+camR*2.9);camBase.lerp(tmpV,Math.min(1,dt*4));
    camLook.lerp(tmpV.set(f.x,0,f.z-.5),Math.min(1,dt*6));
    shake=Math.max(0,shake-dt*3.2);const a=shake*shake*(.6+camR*.08);
    cam.position.copy(camBase).add(_sh.set((Math.random()-.5)*a,(Math.random()-.5)*a,(Math.random()-.5)*a));cam.lookAt(camLook);
  }else if(st==='title'||st==='lobby'){
    const a=clock*.08;cam.position.set(Math.sin(a)*90,66,Math.cos(a)*90);camLook.set(0,0,0);cam.lookAt(camLook);
  }else{
    tmpV.set(f.x,40,f.z+30);cam.position.lerp(tmpV,dt*.8);camBase.copy(cam.position);cam.lookAt(camLook.lerp(tmpV.set(f.x,0,f.z),dt));
  }
  // names + arrows
  const showMarks=st==='play'&&mode==='battle'&&!spect;
  const Wd=innerWidth,Ht=innerHeight;
  for(const h of holes){
    if(!showMarks||!h.alive){h.lab.style.display='none';h.arw.style.display='none';continue}
    tmpV.set(h.x,0,h.z-h.r).project(cam);
    const sx=(tmpV.x+1)/2*Wd,sy=(1-tmpV.y)/2*Ht,on=tmpV.z<1&&sx>-20&&sx<Wd+20&&sy>40&&sy<Ht+20;
    h.lab.style.display=on?'block':'none';if(on)h.lab.style.transform=`translate(${sx}px,${sy-6}px) translate(-50%,-100%)`;
    if(h===me){h.arw.style.display='none';continue}
    const off=!on&&Math.hypot(h.x-me.x,h.z-me.z)<80;h.arw.style.display=off?'block':'none';
    if(off){
      tmpV.set(h.x,0,h.z).project(cam);let vx=tmpV.x,vy=-tmpV.y;if(tmpV.z>1){vx=-vx;vy=-vy}
      const a=Math.atan2(vy,vx),m=Math.max(Math.abs(Math.cos(a))/(Wd/2-30),Math.abs(Math.sin(a))/(Ht/2-30));
      const x=Wd/2+Math.cos(a)/m,y=Math.max(76,Ht/2+Math.sin(a)/m);
      h.arw.style.transform=`translate(${x}px,${y}px) rotate(${a}rad)`;
      {const q=sd?1.05:1.2;h.arw.style.color=h.r>me.r*q?'#ff2d55':me.r>h.r*q?'#06d6a0':'#ffffff'}
    }
  }
  ren.render(scene,cam);
  requestAnimationFrame(frame);
}
rules=STAGE_RULES;srand(Math.random()*1e9|0);genCity(MAPK[Math.random()*MAPK.length|0]);
requestAnimationFrame(frame);
window.__game={skinGlow(i){const h=holes[i];return h&&h.skinM?+h.skinM.material.color.r.toFixed(3):null},skinOf(i){return holes[i]?holes[i].skin:undefined},get rocks(){return rocks.length},get cd(){return cd},giveTo(i,t){holes[i].hold=t},holdOf(i){return holes[i].hold},lidVisible(i){const h=holes[i];return !!(h.lidM&&h.lidM.visible)},freeze(i,v){holes[i].frozen=v},setArea(i,a){holes[i].area=a;grow(holes[i])},area(i){return +holes[i].area.toFixed(2)},kill(i){fallOut(holes[i])},
  lidOn(i,s){holes[i].lid=s},setBar(i,s){holes[i].bar=s},skullsOf(i){return objs.filter(o=>o.t==='skull'&&!o.st&&o.own===holes[i]).length},
  dropAt(i,t,n){const h=holes[i];for(let k=0;k<n;k++){const id=spec.length;spec.push({t,x:h.x+(k%2-.5)*.6,z:h.z+((k>>1)-.5)*.6,ry:0,v:0,gold:false});spawnObj(id,true)}},
  nearCount(i,t){const h=holes[i];return objs.filter(o=>o.t===t&&!o.st&&Math.hypot(o.x-h.x,o.z-h.z)<h.r).length},get hold(){return me?me.hold:null},giveItem(t){if(me)me.hold=t},pressItem,fxOf(i){const h=holes[i];return h&&{dash:+(h.dash>0),mag:+(h.mag>0),big:+(h.big>0),bar:+h.bar.toFixed(2),lid:+h.lid.toFixed(2)}},
  boxes(){return objs.filter(o=>o.t==='box'&&!o.st).length},boxesNearMe(){return objs.filter(o=>o.t==='box'&&!o.st&&Math.hypot(o.x-me.x,o.z-me.z)<me.r+1).length},
  placeBox(){const id=spec.length;spec.push({t:'box',x:me.x,z:me.z,ry:0,v:0,gold:false});spawnObj(id,true);ev(['ia',id,'box',+me.x.toFixed(2),+me.z.toFixed(2)])},
  startBattle(n){audio();net.role='solo';setupMatch({mode:'battle',rules:{...readRules(),cpu:n},seed:Math.random()*1e9|0,names:['あなた'],myIdx:0})},quit(){paused=false;toTitle('')},startCut,get trail(){return [trail.length,me&&+me.x.toFixed(1),me&&+me.z.toFixed(1),cutLast]},get grid(){let a=[0,0,0];for(const v of grid)a[v]++;return a},pressVac,get gauge(){return me&&me.gauge},fillAll(){for(const h of holes)h.gauge=1},get vacs(){return holes.map(h=>+(h.vac>0))},startSolo,startStage,get mis(){return mis.map(m=>[m.l,m.c,m.n])},get paused(){return paused},types(){const c={};for(const o of objs)if(!o.st)c[o.t]=(c[o.t]||0)+1;return c},get map(){return mapKey},get me(){return me&&[me.x,me.z,me.r,left]},list(){return objs.filter(o=>!o.st).map(o=>[o.t,o.x,o.z,o.size])},get st(){return st},get role(){return net.role},get objs(){return objs.length},set move(v){[ix,iz]=v},
  get holes(){return holes.map(h=>[h.name,h.alive,+h.r.toFixed(2),+h.x.toFixed(1),+h.z.toFixed(1)])},skip(s){left-=s;elapsed+=s},skinFx(i){return holes[i]?holes[i].sfx||null:undefined},boss(){const o=objs.find(o=>o.boss&&o.st===0);return o?{t:o.t,size:o.size,x:o.x,z:o.z}:null},beam(){return !!(beam&&beam.parent)},tp(i,x,z){const h=holes[i];if(h){h.x=x;h.z=z}},get code(){return net.code},get zone(){return [+lim.toFixed(1),+wl.toFixed(1)]},get cnt(){return cnt},get items(){return objs.filter(o=>o.item&&!o.st).map(o=>[o.t,+o.x.toFixed(1),+o.z.toFixed(1)])}};
