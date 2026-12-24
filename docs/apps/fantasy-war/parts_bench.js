// parts_bench.js — 作業台(parts_bench.html)の中身。12-22 に parts_bench.html から取り出した(中身は同じ)。
// #show/<id> で開いた時は、これを読まずに bench_show.js(確かめる物だけを映す)を読む。
import * as THREE from 'three';
// 12-16(仕様 parts_spec.html 0-11 建物のクラス): 家・城の建物はクラス。作業台はクラスの make だけで1軒を組む。
// 部品キットは kits.js(街と同じ一覧)。城のクラス(castle_class.js)は、城を選んだ時か部品タブを開いた時に初めて読む(読み込みを軽くする)。
import {assemble,PARTS1,partBag,HOUSE_NAMES,LOCAL} from './fantasy_kit1.js';
import './kits.js';
import {MATERIALS,CULTURES} from './parts_common.js';
import {checkHouse,checkK10} from './parts_check.js';
import {mixSeed,dice} from './mono.js';
import {cultOf,loadHouses,recipeFor,geoAny,makeKeyMat,collect,meshes,rotY,rotX} from './house_build.js';
import {toRecipe,fromRecipe,choicesOf} from './recipe.js';
// 12-19 街の大きな建物(親の基準クラス「物」の派生・townbig_mono.js・仕様 0-17)。段ごとの型を種で見比べる
import {BIG_BENCH} from './townbig_mono.js';
const BIG=Object.fromEntries(BIG_BENCH.map(c=>[c.id,c]));
let CAS=null;// 城のクラス(読んだら入る)
async function needCastle(){if(!CAS){CAS=await import('./castle_class.js');MODELS=[...new Set(Object.values(PARTS1).map(p=>p.model))];fillModels()}return CAS}
let JUDGE={};try{const j=await (await fetch('bench_judge.json',{cache:'no-store'})).json();for(const k in j.list)JUDGE[k]={...j.list[k],by:j.by}}catch(e){}
const HB=await loadHouses(),POOL=HB.POOL,RECS=HB.RECS,HOUSES=HB.HOUSES;
const FLOAT_OK=new Set(['f_floating']);// 浮島の家は浮くのが作り(K1 は知らせだけ)
const POOLN={ok:'街に出す',out:'弾く(街に出さない)',past:'過去(街に出さない)',prop:'小物(街の飾り)'};
const $=id=>document.getElementById(id);
// ---- 前の確認ページ(12-14 決定: 作業台に引き継いでから過去へ。ファイルは残す) ----
const OLD=[['castle_gen2.html','城の生成(31型・手本との比べ・試験の表)'],['castle_town.html','城と家の街'],['house_grammar.html','家の部品キットと形の文法(①〜⑤)'],['house_kit.html','家の部品庫の検証'],['hall_house.html','英国の家'],['castle_kit.html','城の部品キット'],['deco_parts.html','小物'],['castle_gen.html','城 第1段(過去)']];
const FR={town:['castle_town.html','城と家の街(区画と並べ方はそのまま。いまは前の画面をこのタブで開く)']};
// ---- 家の一覧: 組み合わせ表(データ)+ 組む決まりの家(書き出し前。決まりから表を作って見せる) ----
// ---- 家の一覧・前の作り方の家(格子・丸ごと)の部品・材料キー: house_build.js(12-14 移した。中身は同じ) ----
const CN={...Object.fromEntries(Object.entries(CULTURES).map(([k,v])=>[k,v.n])),free:'異世界(どこでも)',town:'街の定番・ほか(丸ごと)',other:'その他'};
$('cult').innerHTML='<option value="">文化: すべて</option>'+Object.keys(CN).filter(k=>HOUSES.some(h=>h.cult.includes(k))).map(k=>'<option value="'+k+'">'+CN[k]+'</option>').join('');
function fillHouses(){const c=$('cult').value,L=HOUSES.filter(h=>!c||h.cult.includes(c)),/* 12-14 から見る物は4段の選択(LV)で決める。この一覧は __bench.set のために残す */grp=[['◆ 組み合わせ表(データ)',h=>h.data],['部品キットの家(組む決まり)',h=>!h.data&&!h.grid&&!h.whole],['前の作り方: 格子の家',h=>h.grid],['前の作り方: 丸ごとの建物(部品に分かれていない)',h=>h.whole]];
 $('hsel').innerHTML=grp.map(([n,f])=>{const a=L.filter(f);return a.length?'<optgroup label="'+n+'">'+a.map(h=>'<option value="'+h.id+'">'+(h.data?'◆ ':'')+h.name+'</option>').join('')+'</optgroup>':''}).join('')}
// 部品の一覧(手本ごと)
let MODELS=[...new Set(Object.values(PARTS1).map(p=>p.model))];
const fillModels=()=>{const v=$('pmodel').value;$('pmodel').innerHTML=MODELS.map(m=>'<option'+(m===v?' selected':'')+'>'+m+'</option>').join('')};fillModels();
const fillParts=()=>{$('psel').innerHTML=Object.values(PARTS1).filter(p=>p.model===$('pmodel').value).map(p=>'<option value="'+p.id+'">'+p.name+'</option>').join('')};
$('mto').innerHTML=Object.keys(MATERIALS).map(k=>'<option>'+k+'</option>').join('');
// ---- 3D ----
const cv=$('stage'),R=new THREE.WebGLRenderer({canvas:cv,antialias:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));
const S=new THREE.Scene();S.background=new THREE.Color(0xcfd8e3);const cam=new THREE.PerspectiveCamera(40,1,.1,900);
S.add(new THREE.HemisphereLight(0xffffff,0x6d7a5a,.9));const sun=new THREE.DirectionalLight(0xffffff,.85);sun.position.set(-8,14,6);S.add(sun);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(300,300),new THREE.MeshLambertMaterial({color:0x8aa070}));ground.rotation.x=-Math.PI/2;ground.position.y=-.01;S.add(ground);
const ROOT=new THREE.Group();S.add(ROOT);
const keyMat=makeKeyMat(THREE,{tex:()=>TEX,loaded:()=>draw()});
let TEX=true,BAD=true,TAGON=true,SEL=null;
// 置いた部品を材料キーごとにまとめて描く。bad=検査で外れた部品の番号(赤く)
function drawList(L,bad){ROOT.traverse(o=>{if(o.isMesh)o.geometry.dispose()});ROOT.clear();
 return meshes(THREE,collect(L,{},i=>BAD&&bad.has(i+1)),keyMat,ROOT)}
// ---- 番号の札 ----
const wrap=document.createElement('div');wrap.style.position='relative';cv.parentNode.insertBefore(wrap,cv);wrap.appendChild(cv);
const LAY=document.createElement('div');LAY.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:12px';wrap.appendChild(LAY);let TAGS=[];
wrap.appendChild($('stage2'));const STP=document.createElement('div');STP.id='stamp';wrap.appendChild(STP);
function setTags(a){LAY.innerHTML='';TAGS=a.map(o=>{const d=document.createElement('div');d.className='tg '+(o.c||'');d.textContent=o.t;LAY.appendChild(d);return{v:new THREE.Vector3(...o.p),d,c:o.c}})}
// 札は変わった所だけ書き換える(札が数百ある城で、指で回すたびに全部を書き換えて重かった)
const vis=(t,on)=>{if(t.on!==on){t.on=on;t.d.style.display=on?'block':'none'}};
function placeTags(){const w=cv.clientWidth,h=cv.clientHeight,q=new THREE.Vector3(),near=dist<SPAN*1.6;for(const t of TAGS){const show=TAGON&&(t.c==='bad'||t.c==='hs'||near);if(!show){vis(t,false);continue}
 q.copy(t.v).project(cam);const x=(q.x+1)/2*w,y=(1-q.y)/2*h;if(q.z>1||x<-40||x>w+40||y<-20||y>h+30){vis(t,false);continue}vis(t,true);t.d.style.transform='translate('+x.toFixed(0)+'px,'+y.toFixed(0)+'px) translate(-50%,-100%)'}}
// ---- カメラと動かし方(house_grammar.html ⑤ から引き継ぎ) ----
let az=.6,el=.5,dist=30,SPAN=10;const tgt=new THREE.Vector3();let HOME=null;
// 12-16 ユーザー「動きが変・重過ぎる」: 指を動かすたびに描いていたのを、1コマに1回だけにする。描く板は大きさが変わった時だけ作り直す
let RAF=0,SZ='';function draw(){if(!RAF)RAF=requestAnimationFrame(()=>{RAF=0;drawNow()})}
function drawNow(){const w=cv.clientWidth,h=cv.clientHeight;if(w&&w+'x'+h!==SZ){SZ=w+'x'+h;R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}cam.position.set(tgt.x+dist*Math.cos(el)*Math.sin(az),tgt.y+dist*Math.sin(el),tgt.z+dist*Math.cos(el)*Math.cos(az));cam.lookAt(tgt);R.render(S,cam);placeTags()}
const ptr=new Map();let pd=0,pm2=null,PAN1=false;const RC=new THREE.Raycaster(),PLN=new THREE.Plane(new THREE.Vector3(0,1,0),0);
function groundAt(cx,cy){const r=cv.getBoundingClientRect();RC.setFromCamera(new THREE.Vector2((cx-r.left)/r.width*2-1,-((cy-r.top)/r.height)*2+1),cam);PLN.constant=-tgt.y;const p=new THREE.Vector3();return RC.ray.intersectPlane(PLN,p)?p:null}
function zoomAt(f,cx,cy){const nd=Math.max(1,Math.min(200,dist*f)),p=groundAt(cx,cy);if(p&&p.distanceTo(tgt)<dist*3){const k=1-nd/dist;tgt.x+=(p.x-tgt.x)*k;tgt.z+=(p.z-tgt.z)*k}dist=nd}
function panBy(dx,dy){const s=2*dist*Math.tan(cam.fov*Math.PI/360)/Math.max(1,cv.clientHeight),c=Math.cos(az),n=Math.sin(az),g=1/Math.max(.35,Math.sin(el));tgt.x-=(c*dx)*s;tgt.z-=(-n*dx)*s;tgt.x-=(n*dy)*s*g;tgt.z-=(c*dy)*s*g}
const mid=()=>{const[a,b]=[...ptr.values()];return[(a[0]+b[0])/2,(a[1]+b[1])/2]};
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size==2){const[a,b]=[...ptr.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1]);pm2=mid()}});
cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const o=ptr.get(e.pointerId),dx=e.clientX-o[0],dy=e.clientY-o[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);
 if(ptr.size==1){if(PAN1||e.shiftKey||(e.buttons&2))panBy(dx,dy);else{az-=dx*.006;el=Math.max(.05,Math.min(1.5,el+dy*.005))}}
 else{const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=mid();if(pm2)panBy(m[0]-pm2[0],m[1]-pm2[1]);if(pd&&d)zoomAt(pd/d,m[0],m[1]);pd=d;pm2=m}draw()});
const up=e=>{ptr.delete(e.pointerId);pd=0;pm2=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
cv.addEventListener('wheel',e=>{e.preventDefault();zoomAt(1+e.deltaY*.001,e.clientX,e.clientY);draw()},{passive:false});
addEventListener('resize',draw);
// ---- 家を組んで検査する ----
let TAB='house',seed=1,PICK={},MATS={},CUR=null;
// ---- 見方(12-20・段 ⑤・仕様 parts_spec.html 0-16-7): 1つ/種を並べる(今の型を種1〜9で3×3)/通りで見る(同じ文化・同じ組み立て方の型から区画10をサイコロで並べる) ----
// 札(数える物): 同じ形の数・隣どうし同じ型の数・型の数・部品の種類・検査の外れ・K10 合わない組。数えて見比べ、重み(親の基準クラス「物」の WEIGHT)を直す材料にする
let VM='one',K10R=null;
async function k10Reg(){if(K10R===null){try{const [J,T]=await Promise.all([fetch('mono_registry_castle.json').then(r=>r.json()),fetch('mono_tags.json').then(r=>r.json())]);K10R={J,T}}catch(e){K10R=false}}return K10R}
document.querySelectorAll('#vmb button').forEach(b=>b.onclick=()=>{VM=b.dataset.v;document.querySelectorAll('#vmb button').forEach(x=>x.classList.toggle('on',x===b));SEL=null;build()});
// 通りの候補: 今の型と同じ組み立て方(子)・同じ文化の型。城の建物は、今の型と同じ種類(天守・塔・門・郭の中…)の物
function streetPool(){const id=LV.i;if(LV.el==='house')return HOUSES.filter(h=>h.m===LV.m&&h.cult.includes(LV.c)).map(h=>h.id);
 if(LV.el==='big')return BIG_BENCH.filter(c=>c.cult.includes(LV.c)&&c.id.split(':')[1]===id.split(':')[1]).map(c=>c.id);
 const K=CAS&&CAS.CASTLE_KIND,kind=K&&Object.keys(K).find(k=>K[k].includes(id)),fam=f=>CAS.castleFit?CAS.castleFit(f):{paint:true};// 同じ種類で、今の文化に似合う物だけ(城の囲いと同じく族の外は混ぜない。似合う物が無い文化では、どこにでも塗れる西の物)
 if(!kind)return[id];const all=K[kind].filter(x=>CAS.CASTLE_CLS[x]),fit=all.filter(x=>{const f=fam(x);return f.cultures&&f.cultures.includes(LV.c)});return fit.length?fit:all.filter(x=>fam(x).paint)}
async function buildMulti(keepCam){cv.style.display='';$('stage2').classList.add('hide');['mbar','cbar','recbox'].forEach(x=>$(x).classList.add('hide'));
 const geo=geoAny,mats={...MATERIALS,...LOCAL},items=[],rows=[],sig={},ks=new Set(),K=LV.el==='castle'?await k10Reg():null;let k10=0,ngN=0,wnN=0,tri=0;
 const one=(id,sd)=>{const c=clsOf(id);if(!c)return null;const rec=c.make(sd,{culture:LV.c}).rec,L=fromRecipe(rec,sd);let m=[1e9,1e9,1e9],M=[-1e9,-1e9,-1e9];
  for(const it of L){const t=bbTop(it);for(let q=0;q<3;q++){m[q]=Math.min(m[q],t[3][q]+[it.x,it.y,it.z][q]);M[q]=Math.max(M[q],t[4][q]+[it.x,it.y,it.z][q])}}
  const r=checkHouse(L,geo,mats,rec,{judge:JUDGE[id],floatOK:FLOAT_OK.has(id)}),kk=K?checkK10(L,K.J,K.T).n:0;return{id,sd,rec,L,m,M,r,kk}};
 const put=(o,dx,dz,lab)=>{const ng=o.r.res.filter(x=>x.lvl==='ng').map(x=>x.k.split(' ')[0]),wn=o.r.res.filter(x=>x.lvl==='warn').map(x=>x.k.split(' ')[0]);ngN+=ng.length?1:0;wnN+=wn.length?1:0;k10+=o.kk;tri+=o.r.tris;
  const s=JSON.stringify(o.L.map(it=>[it.key,+(+it.x).toFixed(2),+(+it.y).toFixed(2),+(+it.z).toFixed(2),it.ry||0]));sig[s]=(sig[s]||0)+1;o.L.forEach(it=>ks.add(it.key));
  for(const it of o.L)items.push({...it,x:it.x+dx,z:it.z+dz});rows.push({lab,name:(clsOf(o.id)||{}).name||o.id,ng,wn,kk:o.kk,c:[dx+(o.m[0]+o.M[0])/2,o.M[1],dz+(o.m[2]+o.M[2])/2]})};
 let title='';
 if(VM==='grid'){const A=[];for(let sd=1;sd<=9;sd++){const o=one(LV.i,sd);if(o)A.push(o)}const cw=Math.max(...A.map(o=>Math.max(o.M[0]-o.m[0],o.M[2]-o.m[2])))+4;
  A.forEach((o,j)=>put(o,(j%3-1)*cw-(o.m[0]+o.M[0])/2,(Math.floor(j/3)-1)*cw-(o.m[2]+o.M[2])/2,'種'+o.sd));
  const same=Object.values(sig).filter(v=>v>1).reduce((a,v)=>a+v,0);title='<b>種を並べる</b>('+nameAt(4)+'・'+nameAt(3)+'・種1〜9)<br><span class="lab">同じ形 '+same+'/9(全く同じ並びになった種の数)・違う形 '+Object.keys(sig).length+'種・部品の種類 '+ks.size+'・検査の外れ '+ngN+'/9・警告 '+wnN+'/9'+(K?'・K10 合わない組 '+k10:'')+'</span>'}
 else{const pool=streetPool(),rl=dice(mixSeed(seed,'通り',0));let x=0,prev=null;const seq=[];
  for(let i=0;i<10;i++){let id=pool[Math.floor(rl()*pool.length)];for(let t=0;t<5&&pool.length>1&&id===prev;t++)id=pool[Math.floor(rl()*pool.length)];// 隣と同じ型にしない(親の「隣」の重みと同じ考え)
   const o=one(id,mixSeed(seed,'区画',i)%9999+1);if(!o)continue;const gap=1.5+rl()*2.5;put(o,x-o.m[0],-o.M[2],'区画'+(i+1));x+=o.M[0]-o.m[0]+gap;seq.push(id);prev=id}
  const adj=seq.filter((v,i)=>i&&v===seq[i-1]).length,cnt={};seq.forEach(v=>cnt[v]=(cnt[v]||0)+1);const top=Math.max(...Object.values(cnt));
  title='<b>通りで見る</b>('+nameAt(4)+'と同じ仲間・'+nameAt(3)+'・区画'+seq.length+'・種'+seed+')<br><span class="lab">型 '+Object.keys(cnt).length+'種/候補 '+pool.length+'種・隣どうし同じ型 '+adj+'・一番多い型 '+top+'/'+seq.length+'・部品の種類 '+ks.size+'・検査の外れ '+ngN+'/'+seq.length+'・警告 '+wnN+(K?'・K10 合わない組 '+k10:'')+'</span>';
}
 drawList(items,new Set());
 // 通りの道(区画の表の前の灰色の帯)
 if(VM==='street'&&rows.length){const xe=Math.max(...items.map(it=>it.x))+6,g=new THREE.Mesh(new THREE.PlaneGeometry(xe+12,8),new THREE.MeshLambertMaterial({color:0x9a9488}));g.rotation.x=-Math.PI/2;g.position.set(xe/2-6,.02,4.5);ROOT.add(g)}
 setTags(rows.map(r=>({p:r.c,t:r.lab,c:r.ng.length?'bad':''})));
 let m=[1e9,0,1e9],M=[-1e9,0,-1e9];for(const it of items){m[0]=Math.min(m[0],it.x);M[0]=Math.max(M[0],it.x);m[2]=Math.min(m[2],it.z);M[2]=Math.max(M[2],it.z)}M[1]=Math.max(...rows.map(r=>r.c[1]));SPAN=Math.max(8,M[0]-m[0],M[2]-m[2]);
 if(!keepCam){tgt.set((m[0]+M[0])/2,M[1]*.2,(m[2]+M[2])/2);dist=SPAN*1.35;el=.55;az=.5;HOME=[tgt.clone(),dist,el,az]}
 $('info').innerHTML=title;$('verdict').innerHTML=ngN?'<span class="lv ng">外れあり</span>':'<span class="lv ok">合格</span>';
 $('chk').innerHTML=rows.map(r=>'<tr><td><span class="lv '+(r.ng.length||r.kk?'ng':r.wn.length?'warn':'ok')+'">'+(r.ng.length||r.kk?'不合格':r.wn.length?'警告':'合格')+'</span></td><td>'+r.lab+'</td><td>'+r.name+(r.ng.length?'<br><span class="lab">不合格 '+r.ng.join(',')+'</span>':'')+(r.wn.length?'<br><span class="lab">警告 '+r.wn.join(',')+'</span>':'')+(r.kk?'<br><span class="lab">K10 合わない組 '+r.kk+'</span>':'')+'</td></tr>').join('');
 STAMP={path:[...levelPath().slice(0,5),VM==='grid'?'種を並べる':'通りで見る'],n:items.length,tri:Math.round(tri),ng:ngN?['K']:[],warn:[],code:code()};stamp();drawNow()}
// 1軒を組む: 見ているクラスの make を呼ぶだけ(家=house_build.js・城の建物=castle_class.js)
const clsOf=(id=LV.i)=>id===LV.i&&LV.el==='castle'?(CAS&&CAS.CASTLE_CLS[id]):(HB.CLS[id]||BIG[id]||(CAS&&CAS.CASTLE_CLS[id]));
function curRecipe(id=LV.i){const c=clsOf(id);return c?c.make(seed,{culture:LV.c}):null}
function bbTop(it){const P=geoAny(it.key);let m=[1e9,1e9,1e9],M=[-1e9,-1e9,-1e9];for(const k in P.g){const a=P.g[k];for(let j=0;j<a.length;j+=3){let p=[a[j],a[j+1],a[j+2]];if(it.rx)p=rotX(p,it.rx);if(it.ry)p=rotY(p,it.ry);for(let q=0;q<3;q++){m[q]=Math.min(m[q],p[q]);M[q]=Math.max(M[q],p[q])}}}return[it.x+(m[0]+M[0])/2,it.y+M[1]+.15,it.z+(m[2]+M[2])/2,m,M]}
function build(keepCam){if(TAB==='house'&&LV.el==='castle'&&LV.m!=='ckit'){buildCastle();return}
 $('vmb').classList.toggle('hide',TAB!=='house');
 if(TAB==='house'&&VM!=='one'){buildMulti(keepCam);return}
 cv.style.display='';$('stage2').classList.add('hide');['mbar','cbar'].forEach(x=>$(x).classList.remove('hide'));
 const geo=geoAny,mats={...MATERIALS,...LOCAL};let L,rec=null,title,src='';
 if(TAB==='part'){const k=$('psel').value;L=[{key:k,x:0,y:0,z:0,ry:0,rx:0,mat:MATS}];const p=PARTS1[k];title='<b>部品 '+p.name+'</b>('+k+')<br>'+p.role+'<br>手本: '+p.model}
 else{const c=curRecipe();if(!c)return;rec=c.rec;src=c.src;L=fromRecipe(rec,seed,PICK).map(it=>({...it,mat:{...it.mat,...MATS}}));title='<b>'+rec.name+'</b>('+rec.id+')<br>'+((HOUSE_NAMES[rec.id]||[])[1]||rec.from||'')
  // 12-16 ユーザー「韓国はランダムを押しても変更しない」: 種で変わらない型は、そうと分かるように書く(理由はクラスが持つ)
  const C=clsOf(),vr=!C||C.varies;$('rand').textContent=vr?'ランダム(この場所で新しく組む)':'ランダム(この型は種で変わりません)';if(!vr)title+='<br><span class="lab">この型は種で変わりません('+C.why()+')</span>'}
 const ids=HOUSES.map(h=>h.id),dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
 const R0=checkHouse(L,geo,mats,TAB==='part'?{model:{photos:['部品だけ'],checked:'部品だけの検査(K8 は家で見る)'}}:rec,{dupIds:dup,judge:JUDGE[LV.i],floatOK:FLOAT_OK.has(LV.i)});CUR={L,rec,R0};
 const bad=new Set(SEL!=null?R0.res[SEL].idx:R0.res.filter(r=>r.lvl==='ng').flatMap(r=>r.idx));
 const tri=drawList(L,bad);
 // 札と視点
 let m=[1e9,1e9,1e9],M=[-1e9,-1e9,-1e9];const tags=L.map((it,i)=>{const t=bbTop(it);for(let q=0;q<3;q++){m[q]=Math.min(m[q],t[3][q]+[it.x,it.y,it.z][q]);M[q]=Math.max(M[q],t[4][q]+[it.x,it.y,it.z][q])}return{p:t.slice(0,3),t:String(i+1),c:bad.has(i+1)?'bad':''}});
 setTags(tags);SPAN=Math.max(4,M[0]-m[0],M[2]-m[2],M[1]-m[1]);
 if(!keepCam){tgt.set((m[0]+M[0])/2,(M[1]-m[1])*.35,(m[2]+M[2])/2);dist=SPAN*2.2;el=.45;az=.6;HOME=[tgt.clone(),dist,el,az]}
 // 表示
 const used=[...new Set(L.flatMap(it=>Object.keys(geoAny(it.key).g).map(k=>k.split('|')[0])))];
 const fv=$('mfrom').value;$('mfrom').innerHTML='<option value="">(使っている材料)</option>'+used.map(k=>'<option'+(k===fv?' selected':'')+'>'+k+'</option>').join('');
 $('info').innerHTML=title+'<br><span class="lab">置いた部品 '+L.length+'個・部品の種類 '+new Set(L.map(i=>i.key)).size+'種・三角形 '+Math.round(tri)+(Object.keys(MATS).length?'・材料の差し替え '+Object.entries(MATS).map(([a,b])=>a+'→'+b).join('・'):'')+'</span>';
 $('verdict').innerHTML=R0.pass?'<span class="lv ok">合格</span>':'<span class="lv ng">不合格あり</span>';
 $('chk').innerHTML=R0.res.map((r,i)=>'<tr class="ck'+(SEL===i?' sel':'')+'" data-i="'+i+'"><td><span class="lv '+r.lvl+'">'+{ng:'不合格',warn:'警告',ok:'合格',info:'参考'}[r.lvl]+'</span></td><td>'+r.k+'</td><td>'+r.msg+(r.idx.length?'<br><span class="lab">番号: '+r.idx.slice(0,30).join('・')+(r.idx.length>30?' ほか':'')+'</span>':'')+'</td></tr>').join('');
 document.querySelectorAll('tr.ck').forEach(t=>t.onclick=()=>{const i=+t.dataset.i;SEL=SEL===i?null:i;build(true)});
 // 選び
 $('cbar').innerHTML='';if(rec)choicesOf(rec).forEach(c=>{const b=document.createElement('button');const k=PICK[c.i]!=null?PICK[c.i]:-1;b.textContent=c.name+': '+(k<0?'種で選ぶ':c.opts[k]);b.onclick=()=>{PICK[c.i]=k+1>=c.opts.length?undefined:k+1;if(PICK[c.i]==null)delete PICK[c.i];build(true)};$('cbar').appendChild(b)});
 $('recsrc').textContent=src;$('recbox').classList.toggle('hide',TAB==='part');
 const md=rec&&rec.model;$('model').innerHTML=md?('手本: '+(md.arch||'未記入')+'<br>見た写真: '+((md.photos||[]).join('・')||'未記入')+'<br>確かめた記録: '+(md.checked||'未記入')):'';
 STAMP={path:TAB==='part'?['部品',PARTS1[$('psel').value].model,PARTS1[$('psel').value].name]:levelPath(),n:L.length,tri:Math.round(tri),ng:R0.res.filter(r=>r.lvl==='ng').map(r=>r.k.split(' ')[0]),warn:R0.res.filter(r=>r.lvl==='warn').map(r=>r.k.split(' ')[0]),code:TAB==='part'?'part/'+$('psel').value:code()};stamp();
 drawNow()}
// ---- タブとボタン ----
async function setTab(t){if(t==='part'&&!CAS){await needCastle();fillModels();fillParts()}TAB=t;SEL=null;document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
 const is3d=t==='house'||t==='part';$('v3d').classList.toggle('hide',!is3d);$('vframe').classList.toggle('hide',is3d);$('hbar').classList.toggle('hide',t!=='house');$('pbar').classList.toggle('hide',t!=='part');
 if(is3d){build();return}
 $('obar').innerHTML='';if(t==='old'){OLD.forEach(([u,n],i)=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{$('obar').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('fr').src=u};$('obar').appendChild(b);if(!i)b.click()});
  $('fnote').textContent='作業台に引き継ぐまでの前の確認ページ。引き継いだら過去へ移す(ファイルは残す。12-14 決定)。'}
 else{$('fr').src=FR[t][0];$('fnote').textContent=FR[t][1]}}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.t));
// ---- 4段の選択(12-14 ユーザー「選択ボタンは親、子供、孫、ひ孫が限界」「それとは別にランダムボタン」「確認用のチェックボタンがあれば孫の確定はできるだけする」) ----
// 12-14 ユーザー「親の親も作っといた方が後々良いよ ひ孫の下もね 拡張は常にある 六段階のボタン」→ 6段。
// 親の親=分野(いまは建物だけ。拡張の口)/親=要素(家・城)/子=組み立て方/孫=文化(確定する単位)/ひ孫=1つの家・城の型/ひ孫の下=ばらつき(種1〜9)。
const EL={house:'家',castle:'城',big:'大きな建物'},MB={faith:'信仰の系統(西=教会と大聖堂/東アジア=寺/中東と南アジア=モスク/異世界=光・影・森の神殿)',civic:'政の系統(市庁舎・市庁舎とギルド会館)',trade:'交易の系統(大倉庫・取引所と倉の列)',inn:'宿の系統(宿屋・馬車宿)',manor:'住まいの上の系統(貴族の館・大きな館と庭)',barracks:'守りの系統(兵舎・兵舎と練兵場)',learning:'学びの系統(学寮と図書館・学院)',spectacle:'催しの系統(浴場か芝居小屋・円形闘技場)'},MH={kit:'部品キット(組む決まり・組み合わせ表)',grid:'格子の家(形の文法・前の作り方)',whole:'街の小物(1つの部品で1つの物)',split:'丸ごとの建物を部品に分けた物(12-14)'},MC={real:'実在に学んだ型',fantasy:'異世界の型',ckit:'部品で組む城の建物(段1の部品)'};
const KEYS=['g','el','m','c','i','s'],FIELD={bld:'建物'};let LV={g:'bld',el:'house',m:'kit',c:null,i:null,s:'1'};
function opts(k){if(k===0)return Object.entries(FIELD);k--;if(k===0)return Object.entries(EL);if(k===1)return Object.entries(LV.el==='house'?MH:LV.el==='big'?MB:MC);if(k===4){const a=[1,2,3,4,5,6,7,8,9].map(n=>[String(n),'種'+n]);if(+LV.s>9)a.unshift([LV.s,'種'+LV.s+'(くじ)']);return a}
 if(k===2&&LV.el==='big'){const cs=new Set(BIG_BENCH.filter(c=>!MB[LV.m]||c.id.split(':')[1]===LV.m).flatMap(c=>c.cult));return Object.keys(CN).filter(c=>cs.has(c)).map(c=>[c,CN[c]])}
 if(k===3&&LV.el==='big')return BIG_BENCH.filter(c=>c.cult.includes(LV.c)&&(!MB[LV.m]||c.id.split(':')[1]===LV.m)).map(c=>[c.id,c.name]);
 if(k===2){if(LV.el==='house'){const cs=new Set(HOUSES.filter(h=>h.m===LV.m).flatMap(h=>h.cult));return Object.keys(CN).filter(c=>cs.has(c)).map(c=>[c,CN[c]])}return CAS?CAS.CKEYS.map(c=>[c,CAS.CCUL[c].name]):[]}
 if(LV.el==='house')return HOUSES.filter(h=>h.m===LV.m&&h.cult.includes(LV.c)).map(h=>[h.id,(h.data?'◆ ':'')+h.name.replace(/^格子の家 |^丸ごと /,'')]);
 if(!CAS)return[];if(LV.m==='ckit')return CAS.CASTLE_PARTS_CLASSES.map(c=>[c.id,c.name]);
 return CAS.CASTLE_GEN_CLASSES.filter(c=>c.m===LV.m).map(c=>[c.id,c.name])}
function fixLv(from){for(let k=from;k<6;k++){const o=opts(k);if(!o.some(x=>x[0]===LV[KEYS[k]]))LV[KEYS[k]]=o.length?o[0][0]:null}}
const nameAt=k=>{const o=opts(k).find(x=>x[0]===LV[KEYS[k]]);return o?o[1]:'?'};
function levelPath(){return [0,1,2,3,4,5].map(nameAt)}
const code=()=>KEYS.map(k=>LV[k]).join('/');
function drawLevels(){seed=+LV.s||1;for(let k=0;k<6;k++){const box=$('L'+k);box.innerHTML='';for(const [v,n] of opts(k)){const b=document.createElement('button');b.textContent=n;b.classList.toggle('on',LV[KEYS[k]]===v);if(k===3&&isConf(LV.el+'/'+LV.m+'/'+v))b.classList.add('cf');
  b.onclick=async()=>{LV[KEYS[k]]=v;if(LV.el==='castle')await needCastle();fixLv(k+1);PICK={};MATS={};SEL=null;drawLevels();build()};box.appendChild(b)}
 const on=box.querySelector('.on');if(on)box.scrollLeft=on.offsetLeft-box.offsetLeft-box.clientWidth/2+on.clientWidth/2}updConf()}
// 確定(孫の単位)。まずこの端末に残し、「写す」でClaudeに送るとハブ(bench_confirmed.json と items.json)に記録する
let CONF_FILE={};try{CONF_FILE=await (await fetch('bench_confirmed.json',{cache:'no-store'})).json()}catch(e){}
const confLocal=()=>{try{return JSON.parse(localStorage.getItem('bench_conf')||'{}')}catch(e){return{}}};
const confKey=()=>LV.el+'/'+LV.m+'/'+LV.c,isConf=k=>!!(CONF_FILE[k]||confLocal()[k]);
function confState(){const k=confKey();return CONF_FILE[k]?'確定(ハブに記録済み)':confLocal()[k]?'確定(この端末だけ・未記録)':'未確定'}
function updConf(){const k=confKey(),f=CONF_FILE[k],l=confLocal()[k];$('conf').textContent=f?'この孫は確定済み':l?'この孫の確定を取り消す':'この孫を確定';$('conf').classList.toggle('on',!!(f||l));
 const n=Object.keys(confLocal()).filter(x=>!CONF_FILE[x]).length;$('confnote').textContent='孫(緑の枠)=確定。確定はまずこの端末に残ります。「確定の記録を写す」で写してClaudeに送ると、ハブに記録します。この端末だけ: '+n+'件/ハブに記録済み: '+Object.keys(CONF_FILE).length+'件'}
$('conf').onclick=()=>{const k=confKey();if(CONF_FILE[k])return;const o=confLocal();if(o[k])delete o[k];else o[k]={at:new Date().toLocaleString('ja-JP'),path:levelPath().slice(1,4).join(' › ')};localStorage.setItem('bench_conf',JSON.stringify(o));drawLevels();stamp()};
$('confcp').onclick=async()=>{const o=confLocal(),L=Object.entries(o).filter(([k])=>!CONF_FILE[k]).map(([k,v])=>'作業台の確定: '+v.path+'('+k+')'+v.at);const t=L.length?L.join('\n'):'(この端末だけの確定はありません)';
 try{await navigator.clipboard.writeText(t);$('confcp').textContent='写しました'}catch(e){prompt('写してください',t)}setTimeout(()=>$('confcp').textContent='確定の記録を写す',2000)};
// ランダム(12-14 ユーザー「その場所でのランダム」): いま選んでいる段はそのままにして、その場所で新しいばらつき(種)をくじで引き、自動で組む。
// 各段の左の 🎲 は、その段から下だけをくじで選び直す(上の段はそのまま)。
const rp=a=>a[Math.floor(Math.random()*a.length)];
async function randFrom(k){for(let q=k;q<5;q++){const o=opts(q);LV[KEYS[q]]=o.length?rp(o)[0]:null;if(q===1&&LV.el==='castle')await needCastle()}LV.s=String(10+Math.floor(Math.random()*9990));PICK={};MATS={};SEL=null;drawLevels();build(k===5)}
$('rand').onclick=()=>randFrom(5);
document.querySelectorAll('.lvr').forEach((r,k)=>{if(k===0)return;const b=document.createElement('button');b.className='dice';b.textContent='🎲';b.title='この段から下をくじで選ぶ';b.onclick=()=>randFrom(k);r.insertBefore(b,r.children[1])});
// 絵の中の札(12-14 ユーザー「おかしいと思うのはシュクショを取ってくる」): 画面の写しだけで、どの家・城の、どの種の、どの検査結果かが分かるようにする
let STAMP={};
function stamp(){const s=STAMP;if(!s.path){STP.textContent='';return}history.replaceState(null,'','#'+s.code);
 STP.innerHTML=s.path.join(' › ')+'\n'+(s.n!=null?'部品 '+s.n+'個 · ':'')+(CUR&&CUR.rec&&CUR.rec.from&&/間取り (\S+?)\(/.test(CUR.rec.from)?'間取り '+CUR.rec.from.match(/間取り (\S+?)\(/)[1]+' · ':'')+'三角形 '+s.tri+' · 検査 '+(s.ng.length?'<span class="ng">不合格 '+s.ng.join(',')+'</span>':'<span class="ok">不合格なし</span>')+(s.warn&&s.warn.length?' · 警告 '+s.warn.join(','):'')+'\n'+(TAB==='house'?'孫: '+confState()+' · ':'')+'#'+s.code+' · 作業台 12-14'+(TAB==='house'&&LV.el!=='castle'&&POOL[LV.i]?'\n街: '+(POOL[LV.i].st==='ok'||POOL[LV.i].st==='prop'?'<span class="ok">':'<span class="ng">')+POOLN[POOL[LV.i].st]+'</span>'+(POOL[LV.i].st==='ok'?'':' · '+POOL[LV.i].why.slice(0,60)):'')}
// 城(城の生成 castle_gen2.js と、その3Dの画面 castle_view3d2.js をそのまま使う。城の担当のファイルは変えない)
let CV3=null;
async function buildCastle(){cv.style.display='none';$('vmb').classList.add('hide');$('stage2').classList.remove('hide');setTags([]);['mbar','cbar','recbox'].forEach(x=>$(x).classList.add('hide'));
 if(!CV3){CV3=await import('./castle_view3d2.js');CV3.init($('stage2'))}
 const C=CAS.CASTLE_CLS[LV.i],{D,T}=C.make(seed,{culture:LV.c}),st=CV3.show(D,T,'flat'),cr=C.checks(D),rows=cr.rows;
 if(!rows.length)rows.push({k:'(この型は比べる項目なし)',lvl:'info',msg:''});
 $('info').innerHTML='<b>'+CAS.CTYPES[LV.i].name+'</b>('+LV.i+'・'+CAS.CCUL[LV.c].name+')<br>'+(CAS.CTYPES[LV.i].site||'')+'<br><span class="lab">三角形 約'+st.tri.toLocaleString('ja-JP')+'(城)+'+st.ttri.toLocaleString('ja-JP')+'(地面)・手本: '+cr.ref+'</span>';
 const ng=rows.filter(r=>r.lvl==='ng');$('verdict').innerHTML=ng.length?'<span class="lv ng">外れあり</span>':'<span class="lv ok">合格</span>';
 $('chk').innerHTML=rows.map(r=>'<tr><td><span class="lv '+r.lvl+'">'+{ng:'外れ',ok:'合格',info:'参考'}[r.lvl]+'</span></td><td>'+r.k+'</td><td>'+r.msg+'</td></tr>').join('');
 STAMP={path:levelPath(),n:null,tri:st.tri,ng:ng.map(r=>r.k.replace(/^.*: /,'')).slice(0,3),warn:[],code:code()};stamp()}
$('cult').onchange=()=>{fillHouses();PICK={};MATS={};SEL=null;build()};$('hsel').onchange=()=>{PICK={};MATS={};SEL=null;build()};
$('pmodel').onchange=()=>{fillParts();MATS={};build()};$('psel').onchange=()=>{MATS={};build()};
$('seed').onclick=()=>{LV.s=String(seed%9+1);SEL=null;drawLevels();build(true)};
// 12-22 ユーザー指摘「見せたいものが最初に映ってない」: #番地 つきで開いた時は、絵の所まで送って、最初の画面に家が映るようにする
const showStage=()=>{if(location.hash.split('/').length>=6)$('stage').scrollIntoView({block:'start'})};
addEventListener('hashchange',async()=>{if(await fromHash())build();showStage()});
async function fromHash(){const h=decodeURIComponent(location.hash.slice(1)).split('/');if(h.length<6||!FIELD[h[0]]||!EL[h[1]])return false;if(h.join('/')===code())return false;if(h[1]==='castle')await needCastle();LV=Object.fromEntries(KEYS.map((k,i)=>[k,h[i]]));fixLv(1);drawLevels();return true}
$('mto').onchange=()=>{const f=$('mfrom').value;if(f){MATS[f]=$('mto').value;build(true)}};$('mreset').onclick=()=>{MATS={};build(true)};
$('panb').onclick=()=>{PAN1=!PAN1;$('panb').textContent='1本指: '+(PAN1?'ずらす':'回す');$('panb').classList.toggle('on',PAN1)};
$('home').onclick=()=>{if(HOME){tgt.copy(HOME[0]);[dist,el,az]=[HOME[1],HOME[2],HOME[3]];draw()}};
$('tagb').onclick=()=>{TAGON=!TAGON;$('tagb').textContent='番号: '+(TAGON?'出す':'隠す');$('tagb').classList.toggle('on',TAGON);draw()};
$('texb').onclick=()=>{TEX=!TEX;$('texb').textContent='絵: '+(TEX?'貼る':'色だけ');$('texb').classList.toggle('on',TEX);build(true)};
$('badb').onclick=()=>{BAD=!BAD;$('badb').textContent='検査の色: '+(BAD?'出す':'出さない');$('badb').classList.toggle('on',BAD);build(true)};
$('dl').onclick=async()=>{if(!CUR||!CUR.rec)return;const t=JSON.stringify(CUR.rec,null,1);try{await navigator.clipboard.writeText(t);$('dl').textContent='写しました'}catch(e){$('dl').textContent='写せませんでした'}setTimeout(()=>$('dl').textContent='JSON を写す',2000)};
// 試験と書き出しの口(node・Playwright から使う)
window.__bench={HOUSES,geoAny,curRecipe,RECS,assemble,toRecipe,checkHouse,partBag,MATERIALS,LOCAL,fromRecipe,
 checkAll(){return HOUSES.map(h=>{const rec=curRecipe(h.id).rec;const r=checkHouse(fromRecipe(rec,1),geoAny,{...MATERIALS,...LOCAL},rec,{judge:JUDGE[h.id],floatOK:FLOAT_OK.has(h.id)});return{id:h.id,name:h.name,data:h.data,tris:r.tris,res:r.res.map(x=>[x.k,x.lvl,x.msg])}})},
 // 12-14 ユーザー「データから街を作る。支障のある家を洗い出して弾き出し、部品の構成にできるかを検証する」: 種を変えて家ごとに組み、検査と、種で形が変わるかを測る
 audit(seeds=[1,2,3,4,5]){const s0=seed,out=[];for(const h of HOUSES){const row={id:h.id,name:h.name,m:h.m,data:!!h.data,seeds:[]};for(const sd of seeds){seed=sd;try{const rec=curRecipe(h.id).rec,L=fromRecipe(rec,1),r=checkHouse(L,geoAny,{...MATERIALS,...LOCAL},rec,{judge:JUDGE[h.id],floatOK:FLOAT_OK.has(h.id)});row.seeds.push({s:sd,n:L.length,sig:L.map(x=>x.key+'@'+(+x.x).toFixed(2)+','+(+x.y).toFixed(2)+','+(+x.z).toFixed(2)).sort().join('|').length+':'+L.length,ng:r.res.filter(x=>x.lvl==='ng').map(x=>x.k.split(' ')[0]+' '+x.msg)})}catch(e){row.seeds.push({s:sd,err:String(e.message||e)})}}out.push(row)}seed=s0;return out},
 bake(id,seed=1,info={}){return toRecipe(id,assemble(id,seed).L,{name:(HOUSE_NAMES[id]||[id])[0],culture:cultOf(id)[0],from:'組む決まり(種'+seed+')から書き出し 12-14',...info})},
 async set(o){if(o.vm){VM=o.vm;document.querySelectorAll('#vmb button').forEach(x=>x.classList.toggle('on',x.dataset.v===VM))}if((o.lv&&o.lv.el==='castle')||o.part||o.tab==='part')await needCastle();if(o.tab)await setTab(o.tab);if(o.lv){LV={...LV,...o.lv};fixLv(1);drawLevels()}if(o.house){const h=HOUSES.find(x=>x.id===o.house);LV={...LV,el:'house',m:h.m,c:o.cult||h.cult[0],i:o.house};drawLevels()}if(o.seed){LV.s=String(o.seed);drawLevels()}if(o.part){$('pmodel').value=PARTS1[o.part].model;fillParts();$('psel').value=o.part}if(o.sel!=null)SEL=o.sel;build();if(o.az!=null)az=o.az;if(o.el!=null)el=o.el;if(o.dist)dist=o.dist;drawNow()}};
fillHouses();fillParts();fixLv(1);await fromHash();drawLevels();build();showStage();window.__ready=true;
