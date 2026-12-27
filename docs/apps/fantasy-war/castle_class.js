// castle_class.js — 城の建物のクラス(12-16・仕様 parts_spec.html 0-11 建物のクラス)。
// 家のクラス(house_build.js)と同じ口(id・name・cult・varies・make)を持つ。作業台は城を選んだ時(か部品タブを開いた時)にだけ、このファイルを読む。
// 中身(組み方)は前のまま: 城の部品で組む建物=castle_parts1.js・castle_parts2.js・castle_parts3.js・castle_parts4.js・castle_parts5.js・castle_parts6.js の組む決まり/城の生成の型=castle_gen2.js。
import {BuildingClass} from './house_build.js';
import {HOUSE_NAMES} from './fantasy_kit1.js';
import {toRecipe} from './recipe.js';
import {assembleCastle,CASTLE_BUILDINGS,castleCulture} from './castle_parts1.js';
import './castle_parts2.js';
import './castle_parts3.js';
import './castle_parts4.js';
import './castle_parts5.js';
import './castle_parts6.js';
import './castle_parts7.js';
import './castle_parts8.js';
import {CULTURES as CCUL,CULTURE_KEYS as CKEYS} from './castle_style.js';
import {generate as cGen,TYPES as CTYPES,makeTerrain} from './castle_gen2.js';
import {compare2,fantasyChecks} from './castle_test2.js';
import {Registry} from './mono.js';
import {registerLegacy} from './mono_legacy.js';
import {CastleWallLine,CastleWard,castleRegistry} from './castle_mono.js';
export {CCUL,CKEYS,CTYPES};
export {CASTLE_KIND,castleFit} from './castle_mono.js';
const MODEL={arch:'中世の石の城(欧州の13世紀ごろの囲みの城を中心に)。言葉の説明(石落とし・張り出し小塔・木の張り出し・矢狭間・胸壁・門の建屋・天守・幕壁)を読んで形にした',photos:[],checked:null};
// ⑥ 城の部品で組む建物: 文化で胸壁の形・屋根・石の色が、種で段の数・矢狭間・頂の形などが変わる
class CastlePartClass extends BuildingClass{
 make(seed,o={}){const c=o.culture||'eu',A=assembleCastle(this.id,seed,c),cc=castleCulture(c);
  const rec=toRecipe(this.id,A.L,{name:this.name,culture:c,from:'城の部品(castle_parts1.js〜castle_parts8.js)を組む決まりで組んだ1つ(文化 '+CCUL[c].name+'・種'+seed+')',model:MODEL});
  rec.mats={...cc.mats};A.L.forEach((it,i)=>{const d={};for(const k in it.mat||{})if(it.mat[k]!==cc.mats[k])d[k]=it.mat[k];if(Object.keys(d).length)rec.parts[i].mat=d});// 12-17 部品ごとの材料の差し替え(水城の屋根の絵)も表に残す
  return{rec,src:'部品で組む城の建物(12-14)。部品はすべて段1(作業台の「部品」タブの「城の部品: …」)。文化で材料の色と胸壁・屋根の形、種で組み方が変わる'}}}
// ⑦ 城の生成の型(実在に学んだ型・異世界の型): 地形と城の設計を作り、城の画面(castle_view3d2.js)で見る。組み合わせ表ではなく、設計(D)と地形(T)を返す
class CastleGenClass extends BuildingClass{
 make(seed,o={}){const c=o.culture||'eu',T=makeTerrain(CTYPES[this.id].terrain,seed),D=cGen({type:this.id,seed,terrain:T,culture:c});return{D,T}}
 checks(D){const cr=compare2(this.id,D),fc=fantasyChecks(D);return{ref:cr.ref,rows:[...cr.rows.map(x=>({k:'手本との比べ: '+x.item,lvl:x.ok==null?'info':x.ok?'ok':'ng',msg:x.val+(x.ref!=null?'(手本 '+x.ref+')':'')})),...fc.map(x=>({k:'異世界の柱: '+x.item,lvl:x.ok==null?'info':x.ok?'ok':'ng',msg:String(x.val||'')}))]}}}
export const CASTLE_PARTS_CLASSES=CASTLE_BUILDINGS.map(id=>new CastlePartClass({id,m:'ckit',name:(HOUSE_NAMES[id]||[id])[0],cult:CKEYS}));
export const CASTLE_GEN_CLASSES=Object.keys(CTYPES).map(id=>new CastleGenClass({id,m:CTYPES[id].group,name:CTYPES[id].name,cult:CKEYS}));
// ⑧ 城壁の線(12-19・段 ④・親の基準クラス「物」の派生 castle_mono.js の CastleWallLine)。街の側が渡す線を埋める。作業台では見本の線で組む
// 造り・塔・門は、文化に似合う物の重みとサイコロで選ぶ。台帳(mono_registry_castle.json・mono_tags.json)が読めない時は出さない
const WALL_SAMPLES={
 cw_ring:{name:'城壁の囲い(線に沿って組む)',site:{kind:'line',pts:[[-32,-22],[32,-22],[32,22],[-32,22]],closed:true,gates:[[0,22]],height:8}},
 cw_line:{name:'折れた城壁と門(線に沿って組む)',site:{kind:'line',pts:[[-44,0],[0,0],[0,-28],[36,-28]],closed:false,gates:[[-22,0]],height:8,outer:1}}};
class CastleWallClass extends BuildingClass{
 make(seed,o={}){const c=o.culture||'eu',W=new CastleWallLine(null,{site:this.site,cons:{culture:c},reg:WREG},seed),rec=W.recipe({id:this.id,name:this.name,model:MODEL});rec.culture=c;
  rec.from='城壁の線(親の基準クラス「物」の派生・文化 '+CCUL[c].name+'・種'+seed+'・造り '+W.style.id+')';
  return{rec,src:'城壁の線(12-19)。見本の線に沿って、文化の城壁の一間・端・塔・門を並べる。造り・塔・門は似合う文化の重みとサイコロで選ぶ。街では街の側が線を渡す'}}}
// ⑨ 城の囲い(12-20・castle_mono.js の CastleWard)。郭の線を受け取り、城壁の線・天守・郭の中の建物を席で選んで置く。作業台では見本の郭で組む
const WARD_SAMPLES={
 cw_ward:{name:'城の囲い(郭の線から組む・四角)',site:{kind:'ward',pts:[[-45,-35],[45,-35],[45,35],[-45,35]],gates:[[0,35]],height:8}},
 cw_ward_l:{name:'城の囲い(郭の線から組む・L字)',site:{kind:'ward',pts:[[-50,-45],[50,-45],[50,5],[5,5],[5,45],[-50,45]],gates:[[-22,45]],height:10}}};
class CastleWardClass extends BuildingClass{
 make(seed,o={}){const c=o.culture||'eu',W=new CastleWard(null,{site:this.site,cons:{culture:c},reg:WREG},seed),rec=W.recipe({id:this.id,name:this.name,model:MODEL});rec.culture=c;
  const ws=W.members.wall[0]?W.members.wall[0].mono.style.id:'-',names=[...W.members.keep,...W.members.inner].map(e=>(HOUSE_NAMES[e.id]||[e.id])[0]);
  rec.from='城の囲い(親の基準クラス「物」の派生・文化 '+CCUL[c].name+'・種'+seed+'・城壁の造り '+ws+(names.length?'・建物 '+names.join('、'):'')+')';
  return{rec,src:'城の囲い(12-20)。見本の郭の線に、城壁の線(造り・塔・門)、門から一番奥に天守、辺の内側に郭の中の建物を置く。建物は城の建物44種のうち天守と郭の中の種類から、似合う文化の重みとサイコロで選ぶ。街では街の側が郭の線を渡す'}}}
let WREG=null;
try{const U=p=>new URL(p,import.meta.url).href,[J,T]=await Promise.all([fetch(U('mono_registry_castle.json')).then(r=>r.json()),fetch(U('mono_tags.json')).then(r=>r.json())]);
 WREG=castleRegistry(J,T,registerLegacy(new Registry(),{castles:CASTLE_PARTS_CLASSES}))}catch(e){WREG=null}
export const CASTLE_WALL_CLASSES=WREG?Object.entries(WALL_SAMPLES).map(([id,v])=>new CastleWallClass({id,m:'ckit',name:v.name,cult:CKEYS,site:v.site})):[];
for(const c of CASTLE_WALL_CLASSES)CASTLE_PARTS_CLASSES.push(c);
export const CASTLE_WARD_CLASSES=WREG?Object.entries(WARD_SAMPLES).map(([id,v])=>new CastleWardClass({id,m:'ckit',name:v.name,cult:CKEYS,site:v.site})):[];
for(const c of CASTLE_WARD_CLASSES)CASTLE_PARTS_CLASSES.push(c);
export const CASTLE_CLS={};[...CASTLE_PARTS_CLASSES,...CASTLE_GEN_CLASSES].forEach(c=>CASTLE_CLS[c.id]=c);
