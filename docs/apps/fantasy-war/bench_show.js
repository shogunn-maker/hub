// bench_show.js — 確かめる物だけを映す見せ方(作業台 parts_bench.html の #show/<id>/<番目>)。項目 m-show。第1版 2026-12-22。
// 決定(12-22 23:20 ユーザー): 「確かめる形にしたものをそのまま見せるようにするべきだ これからは全てそうして欲しい」。
// 開いた瞬間に、確かめる物・見る所の1行・前と後が、スクロールも操作もなしで1画面に入る。12-14 の「確認ページは作業台1枚だけ」はそのまま(新しいページは作らない)。
// 見せる物は shows/<id>.json(1つの報告=1枚)。公開の前に node show_check.mjs <id> を通す(iPhone の大きさで本当に映るかを測る)。
// 形: {id,title,date,node,items:[{name,look:'見る所の1行',view:{az,el,zoom},panels:[パネル…]}]}。パネルは1〜3枚で、label(前・後など)と kind を持つ:
//  house   家1軒・建物        {recipe:'shows/data/x.json'} か {house:'id',seed,culture}。mark:'archived' で外した装飾を赤い枠で囲む(mark:['部品id'] も可)
//  part    部品1つ            {part:'部品id'}(保管した装飾も映る)
//  bench   作業台の絵そのまま  {code:'作業台の#番地',vm:'grid|street'}(城・種を並べる・通り)
//  surface 地面の形(3D)       {data:'…json'} = {n,step,h:[cm],cat:[…],cats:[[名前,色]]}
//  field   上から見た升目      {data:'…json'} = {w,h,cell,unit,cat:[…],cats:[[名前,色]],you:[x,y]}
//  line    時間での変わり方    {name,unit,x:'年',pts:[[x,y]…]}(1枚に1本)
//  facts   数字だけの結果      {rows:[{k,before,after,unit,ok:'ok|ng|info',note}]}
//  image   絵・画面の写し      {src,alt}
//  far     風景の見え方(戦略層〜戦術層。face_far.js)  {data:'…face_slice json',c,r,az,km,now:今の見せ方で描く,free:自分で動かす(距離の切りかえと重さの表示)}
//  zoom    世界地図から戦場まで1つのカメラで近づく(face_zoom.js) {data:'…zoom_data.mjs の json',X,Y:見る点(世界の画素),az,km,free:自分で動かす,auto:開いたら自動で近づく,rule:false=街・畑・森の場所の決まり(face_land.js)を使わない前の絵}
//  river   世界の川の近く(river_reach.js) {data:'…face_slice json',r,c,u:上流の端からのm,size:一辺m,step:網m,parts:部品を置くか,meander:1=蛇行の案,exag:高さの強調,rule:false=場所の決まりを読まない前の岸}
//  page    ほかの画面          {src}(地図の3D表示など。最初の画面に確かめる物が映る番地で渡す)
import * as THREE from 'three';
const U=p=>new URL(p,import.meta.url).href,D2=Math.PI/180;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e};
const getJSON=async p=>{const r=await fetch(U(p),{cache:'no-store'});if(!r.ok)throw new Error(p+' が読めない('+r.status+')');return r.json()};
document.head.appendChild(el('style','',`
html,body.show{height:100%;overflow:hidden}
body.show{display:flex;flex-direction:column;height:100dvh;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.sh{padding:8px 12px 6px;flex:none}.sh h1{font-size:.8rem;font-weight:600;color:var(--mu);margin:0 0 2px;line-height:1.35}
.sh p{margin:0;font-size:1rem;font-weight:600;line-height:1.45}
.pn{flex:1;min-height:0;display:flex;flex-direction:column;gap:4px;padding:0 6px}
.pa{position:relative;flex:1;min-height:0;min-width:0;border-radius:10px;overflow:hidden;background:var(--p)}
@media(orientation:landscape){.pn{flex-direction:row}}
.pa>canvas,.pa>iframe,.pa>img,.pa>svg{position:absolute;inset:0;width:100%;height:100%;display:block;border:0;border-radius:0}
.pa>img{object-fit:contain}.pa>canvas.d3{touch-action:none}
.pl{position:absolute;left:8px;top:8px;z-index:2;font-size:.86rem;font-weight:700;line-height:1.3;background:rgba(255,255,255,.92);color:#111;border-radius:7px;padding:3px 9px;pointer-events:none;max-width:calc(100% - 16px)}
.pl small{font-weight:500;display:block}.pl i{display:inline-block;width:.8em;height:.8em;border:2px solid #d81b1b;margin-right:4px;vertical-align:-1px}
.lg{position:absolute;left:8px;bottom:8px;z-index:2;font-size:.76rem;background:rgba(255,255,255,.92);color:#111;border-radius:7px;padding:3px 8px;pointer-events:none;display:flex;flex-wrap:wrap;gap:2px 10px;max-width:calc(100% - 16px)}
.lg i{display:inline-block;width:.8em;height:.8em;border-radius:2px;margin-right:4px;vertical-align:-1px}
.er{padding:44px 14px;color:var(--ng);font-size:.9rem}
.fa{position:absolute;inset:0;overflow:auto;padding:42px 12px 8px;display:flex;flex-direction:column;justify-content:space-evenly}
.fa.nl{padding-top:8px}.fa div.r{border-top:1px solid var(--bd);padding:7px 0}.fa div.r:first-child{border-top:0}
.fa .k{font-size:.84rem;color:var(--mu)}.fa .v{font-size:1.4rem;font-weight:700;line-height:1.35}.fa .v span{font-size:.86rem;font-weight:500;color:var(--mu)}
.fa .n{font-size:.8rem;color:var(--mu)}.fa .lv{float:right;margin-top:4px;font-size:.78rem}
.fb{position:absolute;left:6px;right:6px;bottom:6px;z-index:2;display:flex;gap:6px}.zp{position:absolute;right:8px;top:8px;z-index:3;min-height:48px;padding:4px 16px;font-size:1rem;font-weight:600}.fb button{flex:1;min-height:48px;font-size:.8rem;line-height:1.25;padding:2px}
.sf{flex:none;display:flex;gap:8px;align-items:center;padding:6px 10px 8px;font-size:.84rem}.sf .m{flex:1;text-align:center;min-width:0;line-height:1.3}
.sf button{min-height:44px;min-width:64px;font-size:.92rem}.sf button:disabled{opacity:.3}.sf a{color:var(--ac)}
`));

// ---- 3D(描く板は1つだけ作り、映した絵を各パネルへ写す。前と後は同じ向き・同じ縮尺) ----
let R=null;const views=[];let RAF=0;
const renderer=()=>{if(!R){R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(1)}return R};
const draw=()=>{if(!RAF)RAF=requestAnimationFrame(()=>{RAF=0;drawNow()})};
function drawNow(){for(const v of views){const w=v.cv.clientWidth,h=v.cv.clientHeight;if(!w||!h)continue;const pr=Math.min(2,devicePixelRatio||1),W=Math.round(w*pr),H=Math.round(h*pr),g=renderer();
  if(v.cv.width!==W||v.cv.height!==H){v.cv.width=W;v.cv.height=H}
  const s=g.getSize(new THREE.Vector2());if(s.x!==W||s.y!==H)g.setSize(W,H,false);
  aim(v,w/h);g.render(v.S,v.cam);v.cv.getContext('2d').drawImage(g.domElement,0,0)}}
// 視点は1つの項目の中で共有(回すと前と後が一緒に動く)。物の角(置いた部品ごとの外箱の角)が全部パネルに入る距離と真ん中を、パネルの形から計算する
const V={az:.5,el:.25,k:1,px:0,py:0};let V0={...V},BOX=null,PTS=[];
const corners=b=>[0,1,2,3,4,5,6,7].map(i=>new THREE.Vector3(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z));
function aim(v,asp){const c=v.cam,b=BOX;c.aspect=asp;const ce=b.getCenter(new THREE.Vector3()),f=new THREE.Vector3(-Math.cos(V.el)*Math.sin(V.az),-Math.sin(V.el),-Math.cos(V.el)*Math.cos(V.az)),r=new THREE.Vector3(Math.cos(V.az),0,-Math.sin(V.az)),u=new THREE.Vector3().crossVectors(r,f);
 const ty=Math.tan(c.fov*D2/2),tx=ty*asp,Q=PTS.map(p=>{const q=p.clone().sub(ce);return[q.dot(r),q.dot(u),q.dot(f)]});
 // 左右・上下それぞれ、両端がちょうど入る距離と、その時の真ん中のずれ
 const fit=(k,t)=>{let hi=-1e9,lo=-1e9;for(const q of Q){hi=Math.max(hi,q[k]-t*q[2]);lo=Math.max(lo,-q[k]-t*q[2])}return[(hi+lo)/(2*t),(hi-lo)/2]};
 const X=fit(0,tx),Y=fit(1,ty);let d=Math.max(X[0],Y[0]);
 d*=1.08*V.k;const t=ce.addScaledVector(r,V.px+X[1]).addScaledVector(u,V.py+Y[1]);c.position.copy(t).addScaledVector(f,-d);c.up.set(0,1,0);c.lookAt(t);c.near=Math.max(.05,d/200);c.far=d*20;c.updateProjectionMatrix();v.d=d}
function touch(cv,v){const P=new Map();let pd=0,pm=null;const two=()=>{const[a,b]=[...P.values()];return[Math.hypot(a[0]-b[0],a[1]-b[1]),(a[0]+b[0])/2,(a[1]+b[1])/2]};
 const pan=(dx,dy)=>{const s=2*v.d*Math.tan(v.cam.fov*D2/2)/Math.max(1,cv.clientHeight);V.px-=dx*s;V.py+=dy*s};
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===2){const t=two();pd=t[0];pm=t}});
 cv.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===1){if(e.shiftKey)pan(dx,dy);else{V.az-=dx*.008;V.el=Math.max(-.1,Math.min(1.5,V.el+dy*.006))}}else if(P.size===2){const t=two();if(pd&&t[0])V.k=Math.max(.08,Math.min(4,V.k*pd/t[0]));if(pm)pan(t[1]-pm[1],t[2]-pm[2]);pd=t[0];pm=t}draw()});
 const up=e=>{P.delete(e.pointerId);pd=0;pm=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{e.preventDefault();V.k=Math.max(.08,Math.min(4,V.k*(1+e.deltaY*.001)));draw()},{passive:false})}
function scene(box,bg=0xcfd8e3,floor=true){const cv=el('canvas','d3');box.appendChild(cv);const S=new THREE.Scene();S.background=new THREE.Color(bg);
 S.add(new THREE.HemisphereLight(0xffffff,0x6d7a5a,.9));const sun=new THREE.DirectionalLight(0xffffff,.85);sun.position.set(-8,14,6);S.add(sun);
 if(floor){const g=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshLambertMaterial({color:0x8aa070}));g.rotation.x=-Math.PI/2;g.position.y=-.01;S.add(g)}
 const v={cv,S,cam:new THREE.PerspectiveCamera(32,1,.1,900),box:new THREE.Box3(),d:1};views.push(v);touch(cv,v);return v}

// 家・部品(部品の形の道具は、家か部品を映す時だけ読む)
let KIT=null;const TEXW=[];
async function kit(){if(!KIT){const[hb,,rc,ar,k1]=await Promise.all([import('./house_build.js'),import('./kits.js'),import('./recipe.js'),import('./decor_archive.js'),import('./fantasy_kit1.js')]);
  // 絵が全部貼れてから「映った」とする
  const mgr=THREE.DefaultLoadingManager;let busy=false;mgr.onStart=()=>{busy=true};mgr.onLoad=()=>{busy=false;draw();TEXW.splice(0).forEach(f=>f())};mgr.onError=u=>fail('絵が読めない: '+u);
  KIT={...hb,...rc,...ar,register:k1.part,key:hb.makeKeyMat(THREE,{tex:()=>true,loaded:draw}),busy:()=>busy}}return KIT}
const texReady=()=>new Promise(f=>{if(!KIT||!KIT.busy())return f();TEXW.push(f)});
let HB=null;
const useArchived=(K,ids)=>ids.forEach(id=>{const a=K.ARCHIVED_PARTS[id];if(a&&!K.PARTS1[id])K.register(a.id,a.name,a.role,a.model,a.fn)});
async function place(box,p){const K=await kit();let L;
 if(p.kind==='part'){useArchived(K,[p.part]);L=[{key:p.part,x:0,y:0,z:0,ry:0,rx:0,mat:{}}]}
 else{let rec;if(p.recipe)rec=await getJSON(p.recipe);else{HB=HB||await K.loadHouses();let c=HB.CLS[p.house];if(!c){const m=await import('./castle_class.js');c=m.CASTLE_CLS[p.house]}if(!c)throw new Error('建物が無い: '+p.house);rec=c.make(p.seed||1,{culture:p.culture}).rec}
  useArchived(K,rec.parts.flatMap(q=>q.p));L=K.fromRecipe(rec,p.seed||1)}
 const v=scene(box),G=new THREE.Group();v.S.add(G);K.meshes(THREE,K.collect(L),K.key,G);
 const bb=l=>{const b=new THREE.Box3();const g=K.collect(l);for(const k in g){const a=g[k].pos;for(let i=0;i<a.length;i+=3)b.expandByPoint(new THREE.Vector3(a[i],a[i+1],a[i+2]))}return b};
 v.box=bb(L);v.pts=L.flatMap(it=>corners(bb([it])));const hit=p.mark?L.filter(it=>p.mark==='archived'?K.ARCHIVED[it.key]:p.mark.includes(it.key)):[];
 if(p.mark&&!hit.length)throw new Error('印を付ける部品が1つも無い');
 for(const it of hit){const b=bb([it]).expandByScalar(.06),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),m=new THREE.MeshBasicMaterial({color:0xd81b1b,depthTest:false});
  // 枠は細い棒12本(線は端末によって1画素になり見えにくい)
  const t=Math.max(.05,v.box.getSize(new THREE.Vector3()).length()*.004);for(const a of [0,1,2])for(const i of [-1,1])for(const j of [-1,1]){const d=[t,t,t];d[a]=s.getComponent(a)+t;const q=[c.x,c.y,c.z];q[(a+1)%3]+=i*s.getComponent((a+1)%3)/2;q[(a+2)%3]+=j*s.getComponent((a+2)%3)/2;const e=new THREE.Mesh(new THREE.BoxGeometry(...d),m);e.position.set(...q);e.renderOrder=9;v.S.add(e)}}
 return{marked:hit.length}}
async function surface(box,p){const o=await getJSON(p.data),n=o.n,v=scene(box,0xdfe6ee,false),g=new THREE.BufferGeometry(),P=[],C=[],ex=p.exag||1,half=(n-1)*o.step/2,mn=Math.min(...o.h);
 const vt=(i,j)=>[j*o.step-half,(o.h[i*n+j]-mn)/100*ex,i*o.step-half];
 for(let i=0;i<n-1;i++)for(let j=0;j<n-1;j++){const c=new THREE.Color(o.cats[o.cat[i*(n-1)+j]][1]);for(const[a,b]of[[0,0],[1,0],[0,1],[0,1],[1,0],[1,1]]){P.push(...vt(i+a,j+b));C.push(c.r,c.g,c.b)}}
 g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.computeVertexNormals();v.S.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
 g.computeBoundingBox();v.box=g.boundingBox.clone();legend(box,o.cats,o.cat,'一辺 '+Math.round((n-1)*o.step)+'m'+(ex!==1?'・高さは'+ex+'倍に強調':''))}
// 世界の川の近く: 地面・水・岸の部品を、river_reach.js がその場で世界の川から組む(写しではない)。木と部品の形は確認用の仮の立体
const RZ=[['川・水','#4f8fb5'],['寄洲','#d9c48f'],['攻撃斜面','#8a6a4a'],['岸','#a79a6b'],['自然堤防','#8fae55'],['後背の低地','#6f9a5e'],['段丘','#b3b66a'],['ほかの地面','#a9b87a']];
async function river(box,p){const[a,b,c,dw,s]=await Promise.all([import('./river_reach.js'),import('./face_class.js'),import('./face_ground.js'),import('./face_dwell.js'),getJSON(p.data)]),w=s['世界'],G=new c.FaceGround(new b.MapData(s['地面'],{seed:w['種'],W:w.W,H:w.H})),W=new a.WorldRiver(G,{meander:p.meander||0,land:p.rule===false?null:dw.landOf(s,G)}),line=new a.WorldRiver(G),i=W.index.get(p.r+','+p.c),L=line.fine(i),o=line.at(L,p.u),[X0,Y0]=line.toWorld(L,o.x,o.z);
 const S=p.size||400,st=p.step||2.5,n=Math.round(S/st)+1,H=S/2,ex=p.exag||1,v=scene(box,0xdfe6ee,false),P=[],C=[],I=[],WP=[],WI=[],used=[],y0=W.waterLevel(W.fine(i),Math.min(p.u,W.fine(i).length)).level,col=RZ.map(z=>new THREE.Color(z[1])),ids=Object.fromEntries(RZ.map((z,k)=>[z[0]==='川・水'?'水':z[0],k])),wet=[];v.S.add(new THREE.AmbientLight(0xffffff,1.5));
 for(let q=0;q<n;q++)for(let j=0;j<n;j++){const x=j*st-H,z=q*st-H,X=X0+x/L.kx,Y=Y0+z/L.kz,N=W.near(X,Y),h=W.heightAt(X,Y,N),k=ids[W.zone(X,Y,N)],m=N[0],lv=m?W.waterLevel(m.F,m.u).level:-1e9;used.push(k);const t=col[k===0?3:k];P.push(x,(h-y0)*ex,z);C.push(t.r,t.g,t.b);WP.push(x,(lv-y0)*ex,z);wet.push(m&&m.x<m.w*.35+st*2&&h<lv+1.5)}
 for(let q=0;q<n-1;q++)for(let j=0;j<n-1;j++){const k=q*n+j,f=[k,k+n,k+1,k+1,k+n,k+n+1];I.push(...f);if(wet[k]&&wet[k+1]&&wet[k+n]&&wet[k+n+1])WI.push(...f)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();v.S.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
 const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(WP,3));wg.setIndex(WI);wg.computeVertexNormals();v.S.add(new THREE.Mesh(wg,new THREE.MeshLambertMaterial({color:RZ[0][1],side:THREE.DoubleSide})));
 let count=0;if(p.parts){const cyl=new THREE.CylinderGeometry(1,1,1,6),cone=new THREE.ConeGeometry(1,1,6),ball=new THREE.IcosahedronGeometry(1,1),T={leaf:0x4f7a35,reed:0x9aa552,bush:0x5f8a3e,sand:0xcdb98a,stone:0x8b8780,bark:0x6b5138},B=new Map(),q4=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  const put=(geo,c,pos,sc,ry,dir)=>{const id=geo.uuid+c;if(!B.has(id))B.set(id,{geo,c,m:[]});q4.setFromAxisAngle(up,ry||0);if(dir)q4.setFromUnitVectors(up,dir);B.get(id).m.push(new THREE.Matrix4().compose(pos,q4,sc))},V3=(x,y,z)=>new THREE.Vector3(x,y,z);
  for(const R of W.reachesNear(X0,Y0,S*.75))for(const c of R.children()){const x=(c.X-X0)*L.kx,z=(c.Y-Y0)*L.kz;if(Math.abs(x)>H-2||Math.abs(z)>H-2)continue;count++;const y=(c.lowY-y0)*ex-c.embed;
   for(const e of c.part.placements()){const A=V3(x+e.at[0],y+e.at[1],z+e.at[2]);
    if(e.kind==='trunk_seg'){const D=V3(x+e.to[0],y+e.to[1],z+e.to[2]).sub(A),l=D.length();put(cyl,T.bark,A.addScaledVector(D,.5),V3(e.r,l,e.r),0,D.normalize())}
    else if(e.kind==='canopy_cone')put(cone,0x3f6a38,A,V3(...e.size),e.ry);else if(e.kind==='canopy_layer')put(ball,0x46703a,A,V3(...e.size),e.ry);else if(e.kind==='canopy_blob')put(ball,T.leaf,A,V3(...e.size),e.ry);
    else if(e.kind==='droop')put(ball,0x7f9f4c,A.add(V3(0,-e.size[1]*.5,0)),V3(e.size[0],e.size[1]*.5,e.size[2]),e.ry);
    else if(e.kind==='reed_piece')put(cone,T.reed,A.add(V3(0,e.size[1]/2,0)),V3(e.size[0]*.3,e.size[1],e.size[2]*.3),e.ry);
    else if(e.kind==='root_wedge'||e.kind==='root_piece')put(ball,T.bark,A,V3(e.size[0]*.5,e.size[1]*.5,e.size[2]*.5),e.ry);
    else put(ball,T[e.kind.replace('_piece','')]||T[e.mat],A.add(V3(0,e.size[1]*.35,0)),V3(e.size[0]*.6,e.size[1]*.5,e.size[2]*.6),e.ry)}}
  for(const{geo,c,m}of B.values()){const im=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color:c,flatShading:true}),m.length);m.forEach((x,k)=>im.setMatrixAt(k,x));im.frustumCulled=false;v.S.add(im)}}
 g.computeBoundingBox();v.box=g.boundingBox.clone();box.dataset.parts=count;legend(box,RZ,used,'一辺 '+S+'m・川幅 約'+Math.round(W.fine(i).w)+'m'+(ex!==1?'・高さは'+ex+'倍に強調':''))}
const legend=(box,cats,used,ex)=>{const u=new Set(used);box.appendChild(el('div','lg',cats.map((c,i)=>u.has(i)?'<span><i style="background:'+c[1]+'"></i>'+esc(c[0])+'</span>':'').join('')+(ex?'<span>'+esc(ex)+'</span>':'')))};
async function field(box,p){const o=await getJSON(p.data),cv=el('canvas');box.appendChild(cv);
 const d=()=>{const w=cv.clientWidth,h=cv.clientHeight,pr=Math.min(2,devicePixelRatio||1);cv.width=w*pr;cv.height=h*pr;const g=cv.getContext('2d');g.scale(pr,pr);const top=40,bot=38,s=Math.min((w-16)/o.w,(h-top-bot)/o.h),x0=(w-s*o.w)/2,y0=top+(h-top-bot-s*o.h)/2;
  for(let i=0;i<o.h;i++)for(let j=0;j<o.w;j++){g.fillStyle=o.cats[o.cat[i*o.w+j]][1];g.fillRect(x0+j*s,y0+i*s,s+.4,s+.4)}
  if(o.you){const x=x0+o.you[0]*s,y=y0+o.you[1]*s;g.fillStyle='#d81b1b';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(x,y,6,0,7);g.fill();g.stroke();if(o.youName){g.font='700 12px sans-serif';g.lineWidth=3;g.strokeText(o.youName,x+10,y+4);g.fillStyle='#111';g.fillText(o.youName,x+10,y+4)}}};
 d();addEventListener('resize',d);legend(box,o.cats,o.cat,'横 '+(o.w*o.cell).toLocaleString('ja-JP')+(o.unit||'m'))}
function line(box,p){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');box.appendChild(s);const tip=el('div','lg');tip.style.display='none';
 const d=()=>{const w=box.clientWidth,h=box.clientHeight,l=48,r=54,t=50,b=30,X=p.pts.map(q=>q[0]),Y=p.pts.map(q=>q[1]),x0=Math.min(...X),x1=Math.max(...X),raw=Math.max(...Y,1e-12),e=10**Math.floor(Math.log10(raw)),y1=[1,2,2.5,5,10].map(k=>k*e).find(k=>k>=raw*1.05)||10*e;
  const fx=x=>l+(x-x0)/((x1-x0)||1)*(w-l-r),fy=y=>h-b-y/y1*(h-t-b),n=v=>+v.toPrecision(3);s.setAttribute('viewBox','0 0 '+w+' '+h);
  s.innerHTML=[0,.5,1].map(k=>'<line x1="'+l+'" x2="'+(w-r)+'" y1="'+fy(y1*k)+'" y2="'+fy(y1*k)+'" stroke="var(--bd)"/><text x="'+(l-6)+'" y="'+(fy(y1*k)+4)+'" text-anchor="end" font-size="11" fill="var(--mu)">'+n(y1*k)+'</text>').join('')
   +[...new Set([x0,x1])].map(x=>'<text x="'+fx(x)+'" y="'+(h-10)+'" text-anchor="middle" font-size="12" fill="var(--mu)">'+x+(p.x||'')+'</text>').join('')
   +'<polyline fill="none" stroke="#2a78d6" stroke-width="2" points="'+p.pts.map(q=>fx(q[0])+','+fy(q[1])).join(' ')+'"/>'
   +p.pts.map((q,i)=>(p.pts.length<=12||i===0||i===p.pts.length-1?'<circle cx="'+fx(q[0])+'" cy="'+fy(q[1])+'" r="4" fill="#2a78d6" stroke="var(--p)" stroke-width="2"/>':'')+(i===0||i===p.pts.length-1?'<text x="'+(fx(q[0])+(i?9:6))+'" y="'+(fy(q[1])+(i?5:-10))+'" text-anchor="start" font-size="14" font-weight="700" fill="var(--tx)">'+n(q[1])+'</text>':'')).join('');
  s.onpointerdown=s.onpointermove=ev=>{const bx=s.getBoundingClientRect(),q=p.pts.reduce((a,c)=>Math.abs(fx(c[0])-(ev.clientX-bx.left))<Math.abs(fx(a[0])-(ev.clientX-bx.left))?c:a);tip.textContent=q[0]+(p.x||'')+': '+q[1]+(p.unit||'');tip.style.display=''}};
 d();addEventListener('resize',d);box.appendChild(tip)}
function facts(box,p){box.appendChild(el('div','fa'+(p.label?'':' nl'),p.rows.map(r=>'<div class="r">'+(r.ok?'<span class="lv '+r.ok+'">'+{ok:'合格',ng:'不合格',info:'参考'}[r.ok]+'</span>':'')+'<div class="k">'+esc(r.k)+'</div><div class="v">'+(r.before!=null?'<span>'+esc(r.before)+esc(r.unit||'')+' から </span>':'')+esc(r.after)+'<span>'+esc(r.unit||'')+'</span></div>'+(r.note?'<div class="n">'+esc(r.note)+'</div>':'')+'</div>').join('')))}
const loaded=(e,src,what)=>new Promise((f,g)=>{e.onload=f;e.onerror=()=>g(new Error(what+'が読めない: '+src));e.src=U(src)});
async function image(box,p){const i=el('img');i.alt=p.alt||p.label||'';box.appendChild(i);await loaded(i,p.src,'絵')}
async function page(box,p){const f=el('iframe');box.appendChild(f);const r=await fetch(U(p.src.split(/[?#]/)[0]));if(!r.ok)throw new Error('画面が読めない: '+p.src);await loaded(f,p.src,'画面')}
async function bench(box,p){const f=el('iframe');box.appendChild(f);await loaded(f,'parts_bench.html?only=1#'+encodeURI(p.code),'作業台');
 for(let i=0;i<600&&!f.contentWindow.__ready;i++){if(f.contentWindow.__err)throw new Error(f.contentWindow.__err);await new Promise(r=>setTimeout(r,50))}
 if(!f.contentWindow.__ready)throw new Error('作業台が開かない: '+p.code);
 // 城は組み終わってから番地が変わるので、頼んだ番地になるまで待つ
 const got=()=>decodeURIComponent(f.contentWindow.location.hash.slice(1)),seen=()=>f.contentDocument.getElementById('stamp').textContent.includes('#'+p.code);
 for(let i=0;i<400&&!seen();i++)await new Promise(r=>setTimeout(r,50));if(!seen())throw new Error('番地 '+p.code+' の物が無い(開いたのは '+got()+')');
 if(p.vm)await f.contentWindow.__bench.set({vm:p.vm})}
// 風景の見え方: カメラは地面の1点を見る。遠いほど見おろし、近いほど低い角度(間は対数でつなぐ)。1本指=向きと角度、2本指=距離
const FARS=[],FARD=new Map();let FQ=Promise.resolve();
const LAYERS=[[310,'戦略層'],[100,''],[35,''],[14,'戦術層']],elOf=km=>{const t=Math.max(0,Math.min(1,Math.log(km/14)/Math.log(310/14)));return 15.5+18.5*t**1.35};
async function farKit(p){const id=p.data+(p.now?'|now':'');if(!FARD.has(id))FARD.set(id,(async()=>{const[a,b,c,d,s]=await Promise.all([import('./face_far.js'),import('./face_class.js'),import('./face_ground.js'),import('./face_settle.js'),getJSON(p.data)]),w=s['世界'],m=new b.MapData(s['地面'],{seed:w['種'],W:w.W,H:w.H});
 return new a.FaceFar(THREE,renderer(),new c.FaceGround(m),s['街'].map(t=>({X:t.x,Y:t.y,edge:d.edgeR(t['人口']),domain:d.domainR(t['人口'])})),{now:!!p.now})})());return FARD.get(id)}
async function far(box,p){const cv=el('canvas','d3');box.appendChild(cv);const F=await farKit(p),v={cv,F,p,km:p.km||310,az:(p.az||0)*D2,de:0,cam:new THREE.PerspectiveCamera(38,1,800,9e5),left:1,ms:0,on:0,wait:[]};FARS.push(v);
 const inf=p.free?el('div','lg'):null;if(inf){inf.style.bottom='60px';box.appendChild(inf);const bar=el('div','fb');LAYERS.forEach(([k,n])=>{const b=el('button','',(n||'間')+'<br>'+k+'km');b.onclick=()=>{v.to=k;v.de=0;kick(v)};bar.appendChild(b)});box.appendChild(bar)}
 v.info=()=>{if(!inf)return;const i=F.info();inf.innerHTML='<span>カメラまで '+Math.round(v.km)+'km</span><span>見えている面 '+i.faces+'枚</span><span>絵のメモリ '+Math.round(i.mb)+'MB</span><span>この端末で1枚を描く時間 '+v.ms.toFixed(1)+'ミリ秒</span>'};
 const P=new Map();let pd=0;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);pd=0});
 const gap=()=>{const[a,b]=[...P.values()];return Math.hypot(a[0]-b[0],a[1]-b[1])},zoom=k=>{v.to=0;v.km=Math.max(9,Math.min(360,v.km*k));kick(v)};
 cv.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1){v.az-=dx*.006;v.de=Math.max(-8,Math.min(50,v.de+dy*.15));kick(v)}else if(P.size===2){const g=gap();if(pd)zoom(pd/g);pd=g}});
 const up=e=>{P.delete(e.pointerId);pd=0};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('wheel',e=>{e.preventDefault();zoom(1+e.deltaY*.001)},{passive:false});
 // 最初の絵は、全部の面が焼けてから「映った」とする(1つずつ順に)
 await(FQ=FQ.then(()=>new Promise(f=>{v.wait.push(f);kick(v)})));const m=box.dataset;m.km=v.km}
function kick(v){if(!v.on){v.on=1;requestAnimationFrame(()=>farFrame(v))}}
function farFrame(v){v.on=0;if(!v.cv.isConnected)return v.wait.splice(0).forEach(f=>f());if(v.to){const k=Math.log(v.to/v.km);if(Math.abs(k)<.01){v.km=v.to;v.to=0}else v.km*=Math.exp(k*.14)}
 const w=v.cv.clientWidth,h=v.cv.clientHeight,pr=Math.min(2,devicePixelRatio||1),W=Math.round(w*pr),H=Math.round(h*pr),g=renderer(),F=v.F,c=v.cam;if(!W||!H)return;if(v.cv.width!==W||v.cv.height!==H){v.cv.width=W;v.cv.height=H}const s=g.getSize(new THREE.Vector2());if(s.x!==W||s.y!==H)g.setSize(W,H,false);
 const D=v.km*1000,e=Math.max(6,Math.min(85,elOf(v.km)+v.de))*D2,x=v.p.c*F.mx,z=v.p.r*F.mz,y=Math.max(0,v.y??=F.heightAt(x,z));c.aspect=W/H;c.near=Math.max(300,D*.05);c.position.set(x+D*Math.cos(e)*Math.sin(v.az),y+D*Math.sin(e),z+D*Math.cos(e)*Math.cos(v.az));c.lookAt(x,y,z);
 v.left=F.update(c,H,v.p.free?3:12);g.setRenderTarget(null);const gl=g.getContext(),px=new Uint8Array(4),end=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);if(!v.left)end();const t=performance.now();g.render(F.scene,c);if(!v.left){end();const q=performance.now()-t;v.ms=v.ms?v.ms*.8+q*.2:q}v.cv.getContext('2d').drawImage(g.domElement,0,0);v.info();if(v.left||v.to)kick(v);else v.wait.splice(0).forEach(f=>f())}
// 世界地図から戦場まで切れ目なく: 1本指=向きと角度、2本指=距離と場所。▶ で自動で近づく(絵が追いつかない時は、近づく速さをゆるめて待つ)
const ZL=[[12000,'世界地図'],[310,'遠い景色'],[16,'地方'],[1.4,'戦域'],[.127,'戦場']],ZD=new Map(),kmT=k=>k<1?Math.round(k*1000)+'m':k<10?k.toFixed(1)+'km':Math.round(k)+'km';
async function zoomKit(p){const id=p.data+(p.rule===false?'|old':'');if(!ZD.has(id))ZD.set(id,(async()=>{const[a,s,...tx]=await Promise.all([import('./face_zoom.js'),getJSON(p.data),...['map','land'].map(async k=>{const r=await fetch(U('shows/data/globe36_'+k+'.webp'));if(!r.ok)throw new Error('世界の絵が読めない');const t=new THREE.Texture(await createImageBitmap(await r.blob(),{premultiplyAlpha:'none'}));t.flipY=false;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=8;t.needsUpdate=true;return t})]),{ground,towns,land}=a.openSlice(s);return new a.FaceZoom(THREE,renderer(),ground,towns,{map:tx[0],land:tx[1],rule:p.rule===false?null:land,fade:350})})());return ZD.get(id)}
async function zoom(box,p){const cv=el('canvas','d3');box.appendChild(cv);const F=await zoomKit(p),v={cv,F,p,km:p.km||12000,X:p.X,Y:p.Y,az:p.az||0,de:0,cam:new THREE.PerspectiveCamera(38,1,1,1e6),left:1,ms:0,on:0,wait:[]};FARS.push(v);let play=null;
 const go=(k,rate)=>{v.to=k;v.rate=rate;v.last=0;kickZ(v)},stop=()=>{v.to=0;if(play)play.textContent='▶ 近づく'};
 if(p.free){const inf=el('div','lg');inf.style.bottom='60px';box.appendChild(inf);const bar=el('div','fb');ZL.forEach(([k,n])=>{const b=el('button','',n+'<br>'+kmT(k));b.onclick=()=>{stop();v.de=0;go(k,2.2)};bar.appendChild(b)});box.appendChild(bar);
  play=el('button','zp','▶ 近づく');play.onclick=()=>{if(v.to){stop();return}if(v.km<.2)v.km=12000;v.de=0;play.textContent='■ 止める';go(.127,.5)};box.appendChild(play);v.done=()=>{play.textContent='▶ 近づく'};
  v.info=()=>{const i=F.info();inf.innerHTML='<span>カメラまで '+kmT(v.km)+'</span><span>立体の木 '+i.trees.toLocaleString()+'本</span><span>絵のメモリ '+Math.round(i.mb)+'MB</span><span>1コマ '+v.ms.toFixed(0)+'ミリ秒</span>'}}else v.info=()=>{};
 const P=new Map();let pd=0,pm=null;const mid=()=>{const a=[...P.values()];return[(a[0][0]+a[1][0])/2,(a[0][1]+a[1][1])/2]},gap=()=>{const a=[...P.values()];return Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])},near=k=>{v.km=Math.max(.1,Math.min(14000,v.km*k));kickZ(v)};
 // 場所の移動は、切り出しの中だけ(端から少し内側まで)
 const pan=(dx,dy)=>{const s=v.km*1000*2*Math.tan(19*D2)/cv.clientHeight,a=v.az*D2,M=F.map,e=-dx*s*Math.cos(a)-dy*s*Math.sin(a),n=dx*s*Math.sin(a)-dy*s*Math.cos(a),lim=(x,o)=>Math.max(o+M.n*.2,Math.min(o+M.n*.8,x));v.X=lim(v.X+e/(F.mz*Math.max(.2,Math.cos(F.lat))),M.c0);v.Y=lim(v.Y+n/F.mz,M.r0)};
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);pd=0;pm=null;stop()});
 cv.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1){v.az-=dx*.35;v.de=Math.max(-20,Math.min(50,v.de+dy*.15));kickZ(v)}else if(P.size===2){const g=gap(),m=mid();if(pm)pan(m[0]-pm[0],m[1]-pm[1]);if(pd)near(pd/g);pd=g;pm=m}});
 const up=e=>{P.delete(e.pointerId);pd=0;pm=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('wheel',e=>{e.preventDefault();stop();near(1+e.deltaY*.001)},{passive:false});
 await(FQ=FQ.then(()=>new Promise(f=>{v.wait.push(f);kickZ(v)})));if(p.auto&&play)setTimeout(()=>{if(cv.isConnected&&!v.to&&v.km===(p.km||12000))play.onclick()},2500)}
function kickZ(v){if(!v.on){v.on=1;requestAnimationFrame(t=>{v.on=0;try{zoomFrame(v,t)}catch(e){fail(e.message);v.wait.splice(0).forEach(f=>f())}})}}
function zoomFrame(v,now){if(!v.cv.isConnected)return v.wait.splice(0).forEach(f=>f());const dt=v.last?Math.min(.1,(now-v.last)/1000):0;v.ms=v.last?v.ms*.9+(now-v.last)*.1:v.ms;v.last=now;
 if(v.to){const k=Math.log(v.to/v.km),s=v.rate*dt*(v.q>6?.12:1);if(Math.abs(k)<=s){v.km=v.to;v.to=0;v.done?.()}else v.km*=Math.exp(Math.sign(k)*s)}
 const w=v.cv.clientWidth,h=v.cv.clientHeight,pr=Math.min(2,devicePixelRatio||1),W=Math.round(w*pr),H=Math.round(h*pr),g=renderer(),F=v.F,c=v.cam;if(!W||!H)return kickZ(v);if(v.cv.width!==W||v.cv.height!==H){v.cv.width=W;v.cv.height=H}const s=g.getSize(new THREE.Vector2());if(s.x!==W||s.y!==H)g.setSize(W,H,false);
 c.aspect=W/H;F.aim(c,v.X,v.Y,v.km,v.az,v.de);v.q=F.update(c,H*.7,v.p.free?3:12);if(!v.q)v.left=0;g.setRenderTarget(null);g.render(F.scene,c);v.cv.getContext('2d').drawImage(g.domElement,0,0);v.info();if(v.q||v.to)kickZ(v);else{v.last=0;v.wait.splice(0).forEach(f=>f())}}
const KINDS={river,far,zoom,house:place,part:place,surface,field,line,facts,image,page,bench};

// ---- 1画面を組む ----
const fail=m=>window.__show.errors.push(m);window.__show={ready:false,errors:[],views:()=>views,fars:()=>FARS,pts:()=>PTS,drawNow};
async function show(){const[,id,nth]=location.hash.slice(1).split('/');window.__show.ready=false;window.__show.errors=[];views.length=0;FARS.length=0;document.body.innerHTML='';
 let o;try{if(!/^[\w-]+$/.test(id||''))throw new Error('番地が正しくない');o=await getJSON('shows/'+id+'.json')}catch(e){document.body.appendChild(el('p','er','確かめる物が開けません: '+esc(e.message)+' <a href="parts_bench.html">作業台へ</a>'));fail(e.message);window.__show.ready=true;return}
 const n=o.items.length,i=Math.max(0,Math.min(n-1,(+nth||1)-1)),it=o.items[i];document.title=it.name+' — '+o.title;
 const h=el('header','sh','<h1>'+esc(o.title)+'・'+esc(o.date)+'</h1><p>'+esc(it.look)+'</p>'),m=el('main','pn'),f=el('footer','sf');document.body.append(h,m,f);
 const go=k=>{location.hash='show/'+id+'/'+(k+1)},b=(t,k)=>{const x=el('button','',t);x.disabled=k<0||k>=n;x.onclick=()=>go(k);return x};
 const mid=el('div','m','<b>'+esc(it.name)+'</b>'+(n>1?'<br>'+(i+1)+' / '+n:''));if(n>1)f.append(b('前へ',i-1),mid,b('次へ',i+1));else f.append(mid);
 Object.assign(V,{az:.5,el:.25,k:1,px:0,py:0},it.view?{az:it.view.az??.5,el:it.view.el??.25,k:1/(it.view.zoom||1)}:{});V0={...V};
 const boxes=it.panels.map(p=>{const x=el('section','pa');x.dataset.kind=p.kind;m.appendChild(x);if(p.label)x.appendChild(el('div','pl',(p.mark?'<i></i>':'')+esc(p.label)+(p.sub?'<small>'+esc(p.sub)+'</small>':'')));return x});
 await Promise.all(it.panels.map(async(p,k)=>{try{if(!KINDS[p.kind])throw new Error('知らない見せ方: '+p.kind);await KINDS[p.kind](boxes[k],p)}catch(e){fail((p.label||p.kind)+': '+e.message);boxes[k].appendChild(el('div','er','映せませんでした: '+esc(e.message)))}}));
 if(views.length){BOX=new THREE.Box3();views.sort((a,b)=>boxes.indexOf(a.cv.parentNode)-boxes.indexOf(b.cv.parentNode));views.forEach(v=>BOX.union(v.box));PTS=views.flatMap(v=>v.pts||corners(v.box));const r=el('button','','視点を戻す');r.onclick=()=>{Object.assign(V,V0);draw()};mid.after(r);drawNow();await texReady();drawNow()}
 if(FARS.length){const r=el('button','','視点を戻す');r.onclick=()=>FARS.forEach(v=>{v.az=(v.p.az||0)*D2;v.de=0;v.to=v.p.km||310;kick(v)});mid.after(r)}
 window.__show.ready=true}
addEventListener('resize',()=>{draw();FARS.forEach(kick)});addEventListener('hashchange',()=>{if(location.hash.startsWith('#show/'))show()});
show();
