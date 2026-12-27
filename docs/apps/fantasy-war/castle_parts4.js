// 城の部品キット 第4便(12-18・項目 c-castle)。
// 12-18 21:38 ユーザー「次は城の部品作りをどんどんしてよ」への対応。部品で組む城は24種とも欧州の形だった
// (日本・中国・朝鮮の文化を選んでも、材料の色が替わるだけ)。そこで東アジアの城の形を部品で足す。
//   P 日本の城(石垣と土塀) … 扇の勾配の石垣(一間・角・切れ目)・石段・土塀(一間・狭間つき)
//   Q 日本の城(櫓と天守)   … 白壁と下見板の壁の一間(窓・戸口)・腰屋根の輪(幅10・12・16・20m)・入母屋の屋根
//                             (6m角・8m角・12×6m)・千鳥破風・高麗門・櫓門の枠
//   R 中国と朝鮮の城壁と門楼 … 中国の城壁(一間・端・馬面)・城台(門のトンネル)・二重の門楼(城楼)・
//                             朝鮮の城壁(一間・端)・虹霓門の台・一重の門楼(門楼)
// 寸法の手本(文章の資料。写真はこの作業場から開けない):
//   姫路城の大天守 石垣14.85m・建物31.5m・5重(ja.wikipedia「姫路城」)。ここの天守は3重か4重の中くらいの天守
//   (石垣6m・1重3.6m)。西安の城壁 高さ12m・上の幅12〜14m・下の幅15〜18m・馬面は120mおき(en.wikipedia
//   「Fortifications of Xi'an」)→ 中国の城壁は高さ12m・上の幅12m・両側に1.5mの裾広がり。朝鮮の城壁は水原華城
//   (高さ4〜6m)にならい高さ6m・内は土の坂。
// 約束は第1便と同じ: 単位m・+Y が上・表(城の外・建物の外)は +Z・外から見える面だけ・開口は奥を dark でふさぐ。
// この便の部品は材料キーをじかに書く(plaster・kawara・ishigaki・brick_grey・granite・paint_red など)。
// 文化の切り替え(stone_cut・rubble・slate の置き換え)は掛からない。建物の名前が文化を表す。
import {CK,CASTLE_BUILDINGS} from './castle_parts1.js';
import {box,rod,plate,X,Y,part,addHouse} from './fantasy_kit1.js';
const {PI,F,P,FZ,quad,wallFace,reveal,fill,hole,pick}=CK;
const MP='城の部品: 日本の城(石垣と土塀)',MQ='城の部品: 日本の城(櫓と天守)',MR='城の部品: 中国と朝鮮の城壁と門楼';
// 厚みのある板(屋根板): 表の四角 a,b,c,d(ref の反対へ向く)と、厚さ t の裏・4つの小口(第2便・第3便と同じ作り)
const slab=(B,k,a,b,c,d,ref,t=.12,k2=k+'|0.6')=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n);n=n.map(x=>x/l);
 const m=[(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2];if((ref[0]-m[0])*n[0]+(ref[1]-m[1])*n[1]+(ref[2]-m[2])*n[2]>0)n=n.map(x=>-x);
 const o=p=>[p[0]-n[0]*t,p[1]-n[1]*t,p[2]-n[2]*t],A=o(a),Bq=o(b),C=o(c),D=o(d),mid=[m[0]-n[0]*t/2,m[1]-n[1]*t/2,m[2]-n[2]*t/2],out=[m[0]+n[0]*9,m[1]+n[1]*9,m[2]+n[2]*9];
 quad(B,k,a,b,c,d,mid);quad(B,k2,A,Bq,C,D,out);for(const [p,q,P2,Q] of[[a,b,A,Bq],[b,c,Bq,C],[c,d,C,D],[d,a,D,A]])quad(B,k2,p,q,Q,P2,mid)};
const put=(L,list,cx,cz,a,dy=0)=>{const c=Math.cos(a),s=Math.sin(a);list.forEach(it=>L.push({...it,x:cx+it.x*c+it.z*s,y:(it.y||0)+dy,z:cz-it.x*s+it.z*c,ry:(it.ry||0)+a}))};

// ==================== P 日本の城(石垣と土塀) ====================
// 石垣: 高さ6m。扇の勾配(下はゆるく、上ほど立つ)。上の縁から外へ、下の端で2.4m出る。8段の帯で反りを作る
const IH=6,BZ=2.4,IN=8,IZ=y=>BZ*Math.pow(1-y/IH,1.8),IY=k=>IH*k/IN;
part('ck_jp_ishi','石垣(一間)','扇の勾配の石垣(長さ4m・高さ6m)。上の縁から下の端まで外へ2.4m広がり、上ほど立つ。上に2mの天端',MP,B=>{
 for(let k=0;k<IN;k++){const y0=IY(k),y1=IY(k+1),z0=IZ(y0),z1=IZ(y1);quad(B,'ishigaki',[-2,y0,z0],[2,y0,z0],[2,y1,z1],[-2,y1,z1],[0,(y0+y1)/2,-6])}
 quad(B,'ishigaki|0.85',[-2,IH,0],[2,IH,0],[2,IH,-2],[-2,IH,-2],[0,IH-3,-1])});
// 角(出隅): 2つの面が斜めの稜線で出会う。角の石は長い面と短い面を段ごとに入れ替える(算木積み)。明るい花崗岩で描き分ける
part('ck_jp_ishi_corner','石垣(角・算木積み)','石垣の出隅(上の角が原点、表は +Z と +X)。両面とも扇の勾配で、稜線に長短の角石を段ごとに互い違いに積む',MP,B=>{
 for(let k=0;k<IN;k++){const y0=IY(k),y1=IY(k+1),z0=IZ(y0),z1=IZ(y1),wa=k%2?.7:1.3,wb=k%2?1.3:.7,ym=(y0+y1)/2;
  quad(B,'ishigaki',[-2,y0,z0],[z0-wa,y0,z0],[z1-wa,y1,z1],[-2,y1,z1],[-3,ym,-6]);
  quad(B,'granite',[z0-wa,y0,z0],[z0,y0,z0],[z1,y1,z1],[z1-wa,y1,z1],[-3,ym,-6]);
  quad(B,'ishigaki',[z0,y0,z0-wb],[z0,y0,-2],[z1,y1,-2],[z1,y1,z1-wb],[-6,ym,-3]);
  quad(B,'granite',[z0,y0,z0],[z0,y0,z0-wb],[z1,y1,z1-wb],[z1,y1,z1],[-6,ym,-3])}
 quad(B,'ishigaki|0.85',[-2,IH,0],[0,IH,0],[0,IH,-2],[-2,IH,-2],[-1,IH-3,-1])});
// 切れ目(門の通り道の両脇): 石垣の断面の面(+X を向く。裏も張る)。表の反りから奥へ8m
const ISHI_END=(()=>{const p=[];for(let k=0;k<=IN;k++){const y=IY(k);p.push([IZ(y),y])}p.push([-8,IH],[-8,0]);return p})();
part('ck_jp_ishi_end','石垣(切れ目)','門の通り道の脇の石垣の端の面(奥行き8m・高さ6m)。表の扇の勾配の形で切れる',MP,B=>{plate(B,'ishigaki',ISHI_END,[0,0,0],[0,0,1],Y)});
// 石段: 幅7.6m、6m上がるのに奥へ12m(20段)。下が +Z
part('ck_jp_ishidan','石段(門の通り道)','門の通り道の石段(幅7.6m・20段・高さ6m・奥行き12m)。下の段が表(+Z)',MP,B=>{
 const n=20,w=3.8;for(let i=0;i<n;i++){const y0=IH*i/n,y1=IH*(i+1)/n,z0=12*(n-i)/n,z1=12*(n-i-1)/n;
  quad(B,'granite',[-w,y0,z0],[w,y0,z0],[w,y1,z0],[-w,y1,z0],[0,y0,z0-1]);quad(B,'granite|0.9',[-w,y1,z0],[w,y1,z0],[w,y1,z1],[-w,y1,z1],[0,y1-1,(z0+z1)/2])}});
// 土塀: 長さ4m・高さ2.4m・厚さ0.5m。白い漆喰の両面、上に瓦の小さな切妻屋根。両端の面も張る(並べた端が開かない)
function dobei(B,sama,h=2,t=.25){wallFace(B,'plaster',FZ(t),-h,h,0,2.4);wallFace(B,'plaster',FZ(-t),-h,h,0,2.4,[],0,-1);
 for(const s of[-1,1])quad(B,'plaster|0.9',[s*h,0,-t],[s*h,0,t],[s*h,2.4,t],[s*h,2.4,-t],[0,1.2,0]);
 quad(B,'plaster|0.8',[-h,2.4,-t],[h,2.4,-t],[h,2.4,t],[-h,2.4,t],[0,0,0]);
 const g=h+.05,c=t+.37,k=t-.25;
 for(const s of[1,-1])slab(B,'kawara',[-g,2.42+k,s*c],[g,2.42+k,s*c],[g,2.82+k,0],[-g,2.82+k,0],[0,0,0],.08,'kawara|0.7');
 box(B,'kawara|0.6',2*g,.18,.24+2*k,0,2.76+k,0,0,'b');
 if(sama)for(const z of[t+.01,-t-.01]){// 狭間: 三角・丸・四角(暗い板で穴を表す。両面)
  plate(B,'dark',[[-.17,1.25],[.17,1.25],[0,1.55]],[-1.2,0,z],X,Y);
  plate(B,'dark',Array.from({length:8},(_,i)=>[.15*Math.cos(PI*i/4),1.4+.15*Math.sin(PI*i/4)]),[0,0,z],X,Y);
  plate(B,'dark',[[-.14,1.26],[.14,1.26],[.14,1.54],[-.14,1.54]],[1.2,0,z],X,Y)}}
part('ck_jp_dobei','土塀(一間)','石垣の上の白い土塀(長さ4m・高さ2.4m・厚さ0.5m)。両面漆喰、上に瓦の小さな切妻屋根と棟',MP,B=>dobei(B,false));
part('ck_jp_dobei_sama','土塀(一間・狭間)','土塀に鉄砲と弓の狭間(三角・丸・四角)を1つずつ。両面に口',MP,B=>dobei(B,true));
part('ck_jp_dobei_f1','土塀(継ぎ足し1m)','土塀の並びの端を埋める短い土塀(長さ1m)。厚さを1cmだけ太くして、隣の一間と重なっても面がちらつかない',MP,B=>dobei(B,false,0.5,.26));
part('ck_jp_dobei_f2','土塀(継ぎ足し2m)','土塀の並びの端を埋める短い土塀(長さ2m)。厚さを1cmだけ太くして、隣の一間と重なっても面がちらつかない',MP,B=>dobei(B,false,1.0,.26));
part('ck_jp_dobei_f3','土塀(継ぎ足し3m)','土塀の並びの端を埋める短い土塀(長さ3m)。厚さを1cmだけ太くして、隣の一間と重なっても面がちらつかない',MP,B=>dobei(B,false,1.5,.26));

// ==================== Q 日本の城(櫓と天守) ====================
// 壁の一間: 幅2m(1間)・1重の高さ3.6m。表は +Z の面。白壁(漆喰)か、腰から下が黒い下見板
const JH=3.6,WIN={u0:-.55,u1:.55,v0:1.7,v1:2.6};
function jbay(B,black,o={}){const f=FZ(0),H=o.door?[{u0:-.6,u1:.6,v0:0,v1:2.1}]:o.win?[WIN]:[];
 if(black){wallFace(B,'plaster',f,-1,1,2.0,JH,H);wallFace(B,'plank_siding|0.32',f,-1,1,0,2.0,H)}else wallFace(B,'plaster',f,-1,1,0,JH,H);
 if(o.win){hole(B,'plaster|0.85',f,WIN,.22);for(let i=0;i<4;i++)box(B,'timber',.06,.9,.06,-.36+.24*i,1.7,-.1,0,'b')}
 if(o.door){reveal(B,'plaster|0.85',f,H[0],.3,0,false);fill(B,'gate_plank|0.55',f,H[0],-.3)}
 box(B,black?'plank_siding|0.25':'plaster|0.88',2,.16,.08,0,JH-.5,.04,0,'')}// 長押の帯
part('ck_jp_bay_w','白壁(一間・窓)','櫓と天守の白壁の一間(幅2m・高さ3.6m)。格子の窓(幅1.1m)と長押の帯',MQ,B=>jbay(B,false,{win:1}));
part('ck_jp_bay_wp','白壁(一間)','窓の無い白壁の一間',MQ,B=>jbay(B,false));
part('ck_jp_bay_k','下見板の壁(一間・窓)','腰から下(2m)が黒い下見板、上が白壁の一間。格子の窓',MQ,B=>jbay(B,true,{win:1}));
part('ck_jp_bay_kp','下見板の壁(一間)','窓の無い下見板の一間',MQ,B=>jbay(B,true));
part('ck_jp_bay_door','白壁(一間・戸口)','白壁の一間に板戸の戸口(幅1.2m・高さ2.1m)',MQ,B=>jbay(B,false,{door:1}));
// 腰屋根の輪: 下の重の壁(半分の幅 ax・az)の上に、上の重の壁の線(2m 内)から軒(1.5m 外)まで瓦を葺く。角は反る
const IO=2,OV=1.5;
function skirt(B,ax,az,{io=IO,ov=OV,hs=1.75,ut=.32,k2='plaster|0.95'}={}){const ex=ax+ov,ez=az+ov,ix=ax-io,iz=az-io,ref=[0,-6,0];
 for(let q=0;q<4;q++){const r=p=>{const c=[1,0,-1,0][q],s=[0,1,0,-1][q];return[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c]};
  const hx=q%2?ez:ex,hz=q%2?ex:ez,jx=q%2?iz:ix,jz=q%2?ix:iz;// q 番目の辺(回して +Z の辺として作る)
  const E=[[-hx-ut*.5,ut,hz+ut*.5],[-hx*.5,0,hz],[hx*.5,0,hz],[hx+ut*.5,ut,hz+ut*.5]],I=[[-jx,hs,jz],[-jx*.5,hs,jz],[jx*.5,hs,jz],[jx,hs,jz]];
  for(let i=0;i<3;i++)slab(B,'kawara',r(E[i]),r(E[i+1]),r(I[i+1]),r(I[i]),ref,.26,k2);
  for(let i=0;i<3;i++)rod(B,'kawara|0.55',r(E[i]),r(E[i+1]),.22,.2)}}
for(const w of[10,12,16,20])part('ck_jp_skirt'+w,'腰屋根の輪('+w+'m角の重)',w+'m角の重の上に、上の重の壁の線(2m内)から軒(1.5m外)まで瓦を葺いた輪の屋根。軒裏は白い漆喰、四隅が反る',MQ,B=>skirt(B,w/2,w/2));
// 入母屋の屋根: 下は寄棟、上は切妻で妻に白い三角の壁と破風板。棟は X の向き
function irimoya(B,sx,sz,{ov=1.6,ut=.32,pitch=.75,k2='plaster|0.95',gk='plaster'}={}){const Ax=sx/2+ov,Az=sz/2+ov,Hr=Az*pitch,g=.45,Hg=g*Hr,zg=(1-g)*Az,xg=Ax-g*Az,ref=[0,-6,0];
 const C=(a,b)=>[a*(Ax+ut*.5),ut,b*(Az+ut*.5)],H=(a,b)=>[a*xg,Hg,b*zg];
 for(const s of[1,-1]){// 表と裏(z の向き)
  const E=[C(-1,s),[-Ax*.5,0,s*Az],[Ax*.5,0,s*Az],C(1,s)],T=[H(-1,s),[-xg*.5,Hg,s*zg],[xg*.5,Hg,s*zg],H(1,s)];
  for(let i=0;i<3;i++){slab(B,'kawara',E[i],E[i+1],T[i+1],T[i],ref,.26,k2);rod(B,'kawara|0.55',E[i],E[i+1],.22,.2)}
  slab(B,'kawara',H(-1,s),H(1,s),[xg,Hr,0],[-xg,Hr,0],ref,.26,k2)}
 for(const s of[1,-1]){// 両脇(x の向き): 寄棟の台形、妻の三角、破風板、妻の下の小さな平ら
  const E=[C(s,1),[s*Ax,0,Az*.5],[s*Ax,0,-Az*.5],C(s,-1)],T=[H(s,1),[s*xg,Hg,zg*.5],[s*xg,Hg,-zg*.5],H(s,-1)];
  for(let i=0;i<3;i++){slab(B,'kawara',E[i],E[i+1],T[i+1],T[i],ref,.26,k2);rod(B,'kawara|0.55',E[i],E[i+1],.22,.2)}
  plate(B,gk,[[-zg+.15,Hg+.02],[zg-.15,Hg+.02],[0,Hr-.22]],[s*(xg-.35),0,0],[0,0,1],Y);
  quad(B,'kawara|0.7',[s*xg,Hg+.01,zg],[s*xg,Hg+.01,-zg],[s*(xg-.35),Hg+.01,-zg],[s*(xg-.35),Hg+.01,zg],[0,Hg-3,0]);
  for(const t of[1,-1])rod(B,gk,[s*(xg+.04),Hg,t*(zg+.1)],[s*(xg+.04),Hr+.08,0],.34,.14);
  box(B,'kawara|0.5',.36,.9,.7,s*(xg+.12),Hr-.25,0,0,'b')}// 鬼瓦
 box(B,'kawara|0.6',2*xg+.1,.5,.55,0,Hr-.2,0,0,'b');return Hr}
part('ck_jp_irimoya6','入母屋の屋根(6m角・櫓)','6m角の重(櫓の上の重)の入母屋の屋根。軒の出1.6m・四隅が反る・妻に白い三角と破風板・棟の両端に鬼瓦',MQ,B=>irimoya(B,6,6));
part('ck_jp_irimoya8','入母屋の屋根(8m角・天守の最上重)','8m角の天守の最上重の入母屋の屋根',MQ,B=>irimoya(B,8,8));
part('ck_jp_irimoya12','入母屋の屋根(12×6m・多聞櫓と櫓門)','長さ12m・奥行き6mの重の入母屋の屋根(棟は長い向き)',MQ,B=>irimoya(B,12,6));
// 千鳥破風: 腰屋根の辺の真ん中に載る三角の妻(原点は下の重の壁の面の上の端、表は +Z)。屋根は腰屋根の面と谷で出会う
part('ck_jp_chidori','千鳥破風','腰屋根の上に立つ三角の妻(幅3.6m・高さ1.6m)と、その左右の小さな屋根。屋根は腰屋根と谷で出会い、棟は上の重の壁まで',MQ,B=>{
 const zF=1.1,ya=1.95;for(const s of[1,-1])slab(B,'kawara',[0,ya,zF],[s*1.955,.2,zF],[s*.25,1.725,-1.95],[0,ya,-1.95],[s*1.2,-4,0],.16,'plaster|0.95');
 plate(B,'plaster',[[-1.8,.32],[1.8,.32],[0,1.86]],[0,0,.9],X,Y);plate(B,'dark',[[-.35,.75],[.35,.75],[.35,1.15],[-.35,1.15]],[0,0,.91],X,Y);
 for(const s of[1,-1])rod(B,'plaster',[0,ya+.04,zF+.03],[s*1.96,.22,zF+.03],.32,.12);
 box(B,'kawara|0.6',.4,.3,3.1,0,ya-.12,-.42,0,'b')});
// 高麗門: 2本の本柱・冠木・2枚の扉・切妻の屋根。後ろの控柱2本に小さな屋根。冠木の下に方杖(筋かい)
part('ck_jp_koraimon','高麗門','城の外門(幅6m・高さ5.3m)。黒い本柱2本と冠木、板の扉2枚、本柱の上の切妻屋根、後ろの控柱と小さな屋根2つ、柱の下に礎石',MQ,B=>{
 for(const s of[1,-1]){box(B,'granite',.8,.3,.8,s*2.4,0,0,0,'');box(B,'timber',.45,4.4,.45,s*2.4,.3,0,0,'b');
  box(B,'granite',.55,.25,.55,s*2.4,0,-2.2,0,'');box(B,'timber',.3,2.6,.3,s*2.4,.25,-2.2,0,'b');box(B,'timber',.2,.26,2.2,s*2.4,2.3,-1.1,0,'');
  rod(B,'timber',[s*2.4,3.2,.05],[s*1.6,3.95,.05],.16,.16);
  for(const t of[1,-1])slab(B,'kawara',[s*2.4+t*.85,2.85,-.1],[s*2.4+t*.85,2.85,-2.6],[s*2.4,3.25,-2.6],[s*2.4,3.25,-.1],[s*2.4,0,-1.3],.08,'kawara|0.7');
  box(B,'gate_plank|0.55',2.15,3.6,.12,s*1.1,.05,-.1,0,'')}
 box(B,'timber',6.4,.45,.5,0,3.95,0,0,'');
 for(const s of[1,-1])slab(B,'kawara',[-3.6,4.55,s*1.15],[3.6,4.55,s*1.15],[3.6,5.25,0],[-3.6,5.25,0],[0,0,0],.12,'kawara|0.7');
 box(B,'kawara|0.6',7.3,.24,.3,0,5.18,0,0,'b')});
// 櫓門の枠: 石垣の切れ目(幅8m)の通り道に立つ門。本柱・冠木・扉・上の板壁と天井(この上に多聞櫓が載る)
part('ck_jp_ymon_frame','櫓門の枠','石垣の切れ目(幅8m・高さ6m)の通り道の門。本柱2本・冠木・扉2枚・冠木の上の下見板の壁、上の櫓の床の裏の天井(奥行き6m)',MQ,B=>{
 for(const s of[1,-1]){box(B,'granite',.9,.3,.9,s*3,0,0,0,'');box(B,'timber',.5,4.3,.5,s*3,.3,0,0,'b');rod(B,'timber',[s*3,3.6,.05],[s*2.1,4.6,.05],.18,.18);
  box(B,'gate_plank|0.55',2.7,4.2,.14,s*1.4,.1,-.12,0,'')}
 box(B,'timber',7.2,.6,.6,0,4.6,0,0,'');box(B,'plank_siding|0.32',8,.8,.2,0,5.2,0,0,'');
 quad(B,'plank|0.7',[-4,5.98,-3],[4,5.98,-3],[4,5.98,3],[-4,5.98,3],[0,9,0])});

// ==================== R 中国と朝鮮の城壁と門楼 ====================
// 中国の城壁: 高さ12m・上の幅12m・表と裏に1.5mの裾広がり。上に石畳の通り、外の縁に垛口(凸凹の胸壁と狭間)、内の縁に低い女墙
const CH=12,CW=12,CB=1.5;
function cnWall(B,par=true){quad(B,'brick_grey_wall',[-2,0,CB],[2,0,CB],[2,CH,0],[-2,CH,0],[0,CH/2,-5]);quad(B,'brick_grey_wall|0.92',[2,0,-CW-CB],[-2,0,-CW-CB],[-2,CH,-CW],[2,CH,-CW],[0,CH/2,-6]);
 quad(B,'flag_grey',[-2,CH,0],[2,CH,0],[2,CH,-CW],[-2,CH,-CW],[0,CH-3,-6]);
 box(B,'brick_grey_wall|0.95',4,.7,.4,0,CH,-CW+.2,0,'b');
 if(par){box(B,'brick_grey_wall',4,1.0,.6,0,CH,-.3,0,'b');for(const x of[-1,1]){box(B,'brick_grey_wall',1.5,1.1,.6,x,CH+1,-.3,0,'b');plate(B,'dark',[[-.12,.35],[.12,.35],[.12,.6],[-.12,.6]],[x,CH+1,.01],X,Y)}}}
part('ck_cn_wall','中国の城壁(一間)','煉瓦の城壁(長さ4m・高さ12m・上の幅12m・両側に1.5mの裾広がり)。上は石畳、外の縁に垛口(凸凹の胸壁・狭間)、内の縁に女墙',MR,B=>cnWall(B,true));
part('ck_cn_wall_np','中国の城壁(一間・胸壁なし)','馬面や城台に接する所の城壁の一間(外の胸壁を作らない)',MR,B=>cnWall(B,false));
part('ck_cn_wall_end','中国の城壁の端','城壁の端の断面の面(台形・裏も張る)と外の胸壁の端',MR,B=>{plate(B,'brick_grey_wall|0.9',[[CB,0],[0,CH],[-CW,CH],[-CW-CB,0]],[0,0,0],[0,0,1],Y)});
// 馬面: 城壁の外へ8m出る四角い台(幅12m)。3つの面に裾広がり、上に石畳と垛口
part('ck_cn_mamian','馬面(城壁の張り出し)','城壁から外へ8m出る煉瓦の四角い台(幅12m・高さ12m)。表と両脇に裾広がり、上に石畳と3辺の垛口',MR,B=>{const w=6,d=8;
 quad(B,'brick_grey_wall',[-w-CB,0,d+CB],[w+CB,0,d+CB],[w,CH,d],[-w,CH,d],[0,CH/2,0]);
 for(const s of[1,-1])quad(B,'brick_grey_wall|0.95',[s*(w+CB),0,0],[s*(w+CB),0,d+CB],[s*w,CH,d],[s*w,CH,0],[0,CH/2,d/2]);
 quad(B,'flag_grey',[-w,CH,0],[w,CH,0],[w,CH,d],[-w,CH,d],[0,CH-3,d/2]);
 box(B,'brick_grey_wall',2*w,1,.6,0,CH,d-.3,0,'b');for(const s of[1,-1])box(B,'brick_grey_wall',.6,1,d-.6,s*(w-.3),CH,(d-.6)/2,0,'b');
 for(let i=0;i<6;i++){const x=-w+1+2*i;box(B,'brick_grey_wall',1.5,1.1,.6,x,CH+1,d-.3,0,'b');plate(B,'dark',[[-.12,.35],[.12,.35],[.12,.6],[-.12,.6]],[x,CH+1,d+.01],X,Y)}
 for(const s of[1,-1])for(let i=0;i<3;i++){const z=1.5+2*i;box(B,'brick_grey_wall',.6,1.1,1.5,s*(w-.3),CH+1,z,0,'b')}});
// 城台: 門のトンネルを通す煉瓦の台(幅24m・高さ12m・奥行きは城壁の下の幅と同じ15.9m)。半円のアーチ(幅6m)・扉・上の石畳と垛口
const CGA={u0:-3,u1:3,v0:0,vs:5.5,a:'r'};
part('ck_cn_gate_base','城台(門のトンネル)','城門の煉瓦の台(幅24m・高さ12m・奥行き15.9m)。半円のアーチのトンネル(幅6m・高さ8.5m)、中ほどに板の扉、上は石畳と外の垛口・内の女墙',MR,B=>{const w=12,zf=2.4,zb=-CW-CB;
 const f=F([0,0,zf],X,Y,[0,0,1]),g=F([0,0,zb],[-1,0,0],Y,[0,0,-1]);wallFace(B,'brick_grey_wall',f,-w,w,0,CH,[CGA]);wallFace(B,'brick_grey_wall|0.95',g,-w,w,0,CH,[CGA]);
 for(const s of[1,-1])quad(B,'brick_grey_wall|0.92',[s*w,0,zb],[s*w,0,zf],[s*w,CH,zf],[s*w,CH,zb],[0,CH/2,(zf+zb)/2]);
 reveal(B,'brick_grey_wall|0.8',f,CGA,zf-zb,0,false);quad(B,'flag_grey',[-3,.01,zf],[3,.01,zf],[3,.01,zb],[-3,.01,zb],[0,-3,0]);
 fill(B,'gate_plank|0.5',F([0,0,-4],X,Y,[0,0,1]),CGA,0);fill(B,'gate_plank|0.5',F([0,0,-4.05],[-1,0,0],Y,[0,0,-1]),CGA,0);
 quad(B,'flag_grey',[-w,CH,zf],[w,CH,zf],[w,CH,zb],[-w,CH,zb],[0,CH-3,0]);
 box(B,'brick_grey_wall',2*w,1,.6,0,CH,zf-.3,0,'b');box(B,'brick_grey_wall|0.95',2*w,.7,.4,0,CH,zb+.2,0,'b');
 for(let i=0;i<12;i++){const x=-w+1+2*i;box(B,'brick_grey_wall',1.5,1.1,.6,x,CH+1,zf-.3,0,'b');plate(B,'dark',[[-.12,.35],[.12,.35],[.12,.6],[-.12,.6]],[x,CH+1,zf+.01],X,Y)}});
// 門楼の下の重(城楼・中国): 赤い柱の列(3m おき)、柱の上の青緑の彩色の梁と斗栱の帯、内の壁(赤い格子の戸)。原点は床の真ん中
function pavCols(B,xs,zs,h,k='paint_red',d=.5){for(const x of xs)for(const z of zs)box(B,k,d,h,d,x,0,z,0,'b')}
part('ck_cn_pav_lower','城楼の下の重','城台の上の楼閣の1階(柱の列 18×9m・高さ4.5m)。赤い柱、青緑の彩色の梁と斗栱の帯、内の壁は赤い格子戸、石の基壇',MR,B=>{
 box(B,'granite',19.6,.5,10.6,0,0,0,0,'b');const xs=[-9,-6,-3,0,3,6,9];pavCols(B,xs,[-4.5,4.5],4.5,'paint_red');pavCols(B,[-9,9],[-1.5,1.5],4.5,'paint_red');
 for(const s of[1,-1]){box(B,'paint_blue',18.5,.5,.4,0,4.5,s*4.5,0,'');box(B,'paint_blue|0.8',18.9,.6,.7,0,5.0,s*4.5,0,'');
  box(B,'paint_blue',.4,.5,9.5,s*9,4.5,0,0,'');box(B,'paint_blue|0.8',.7,.6,9.6,s*9,5.0,0,0,'')}
 const wf=(f,u0,u1,n)=>{const H=[];for(let i=0;i<n;i++){const c=u0+(u1-u0)*(i+.5)/n;H.push({u0:c-.9,u1:c+.9,v0:.9,v1:3.4})}wallFace(B,'paint_red|0.8',f,u0,u1,.5,4.5,H);
  H.forEach(h=>fill(B,'paint_red|0.5',f,h,-.05))};
 for(const s of[1,-1]){wf(F([0,0,s*3],[s,0,0],Y,[0,0,s]),-7.5,7.5,5);wf(F([s*7.5,0,0],[0,0,-s],Y,[s,0,0]),-3,3,2)}
 quad(B,'paint_red|0.7',[-7.5,4.5,-3],[7.5,4.5,-3],[7.5,4.5,3],[-7.5,4.5,3],[0,9,0])});
part('ck_cn_pav_skirt','城楼の腰の屋根','城楼の1階の柱の列の上の、ぐるりの瓦の屋根(上の重の壁の線から軒まで)。四隅が大きく反る。軒裏は赤',MR,B=>skirt(B,9.25,4.75,{io:1.75,ov:1.9,hs:1.5,ut:.75,k2:'paint_red|0.6'}));
part('ck_cn_pav_upper','城楼の上の重','城楼の2階(15×6m・高さ3.8m)。赤い格子の窓の壁、四隅の赤い柱、上に青緑の彩色の梁と斗栱の帯',MR,B=>{
 const wf=(f,u0,u1,n)=>{const H=[];for(let i=0;i<n;i++){const c=u0+(u1-u0)*(i+.5)/n;H.push({u0:c-.7,u1:c+.7,v0:1.0,v1:2.8})}wallFace(B,'paint_red|0.8',f,u0,u1,0,3.8,H);
  H.forEach(h=>{reveal(B,'paint_red|0.7',f,h,.12);fill(B,'dark',f,h,-.12)})};
 for(const s of[1,-1]){wf(F([0,0,s*3],[s,0,0],Y,[0,0,s]),-7.5,7.5,5);wf(F([s*7.5,0,0],[0,0,-s],Y,[s,0,0]),-3,3,2)}
 pavCols(B,[-7.6,7.6],[-3.1,3.1],3.8,'paint_red',.45);
 box(B,'paint_blue',15.6,.45,6.6,0,3.8,0,0,'b');box(B,'paint_blue|0.8',16.2,.55,7.2,0,4.25,0,0,'b')});
part('ck_cn_pav_roof','城楼の屋根(歇山)','城楼の最上の歇山(入母屋)の屋根(15×6m の重)。軒の出1.9m・四隅が大きく反る・軒裏は赤・妻は赤い三角',MR,B=>irimoya(B,15,6,{ov:1.9,ut:.8,pitch:.8,k2:'paint_red|0.6',gk:'paint_red|0.8'}));
// 朝鮮の城壁: 花崗岩の石積み(高さ6m・表に0.3mの裾広がり)、上の通り(幅5m)、内は土の坂。外の縁に女墻(煉瓦の凸と瓦の笠・銃眼)
const KH2=6,KW=5;
function krWall(B){quad(B,'granite',[-2,0,.3],[2,0,.3],[2,KH2,0],[-2,KH2,0],[0,3,-5]);quad(B,'flag_rough',[-2,KH2,0],[2,KH2,0],[2,KH2,-KW],[-2,KH2,-KW],[0,3,-2.5]);
 quad(B,'grass',[-2,KH2,-KW],[2,KH2,-KW],[2,0,-KW-9],[-2,0,-KW-9],[0,0,0]);
 box(B,'brick_grey_wall',4,.6,.6,0,KH2,-.3,0,'b');for(const x of[-1,1]){box(B,'brick_grey_wall',1.6,.9,.6,x,KH2+.6,-.3,0,'b');box(B,'kawara|0.8',1.75,.18,.8,x,KH2+1.5,-.3,0,'b');
  plate(B,'dark',[[-.12,.25],[.12,.25],[.12,.5],[-.12,.5]],[x,KH2+.6,.01],X,Y)}}
part('ck_kr_wall','朝鮮の城壁(一間)','花崗岩の城壁(長さ4m・高さ6m・表に0.3mの裾広がり)。上は平石の通り(幅5m)、内は土の坂。外の縁に女墻(煉瓦の凸に瓦の笠・銃眼)',MR,B=>krWall(B));
part('ck_kr_wall_end','朝鮮の城壁の端','城壁の端の断面の面(石積みと土の坂の形・裏も張る)',MR,B=>{plate(B,'granite|0.9',[[.3,0],[0,KH2],[-KW,KH2],[-KW-9,0]],[0,0,0],[0,0,1],Y)});
// 虹霓門の台: 花崗岩の台(幅16m・高さ6m・奥行き7m)に半円のアーチ(幅4.4m)。上に女墻
const KGA={u0:-2.2,u1:2.2,v0:0,vs:2.8,a:'r'};
part('ck_kr_gate_base','虹霓門の台','朝鮮の城門の花崗岩の台(幅16m・高さ6m・奥行き7m)。半円のアーチの通り道(幅4.4m・高さ5m)と板の扉、上の平石と女墻',MR,B=>{const w=8,zf=1,zb=-6;
 const f=F([0,0,zf],X,Y,[0,0,1]),g=F([0,0,zb],[-1,0,0],Y,[0,0,-1]);wallFace(B,'granite',f,-w,w,0,KH2,[KGA]);wallFace(B,'granite|0.95',g,-w,w,0,KH2,[KGA]);
 for(const s of[1,-1])quad(B,'granite|0.92',[s*w,0,zb],[s*w,0,zf],[s*w,KH2,zf],[s*w,KH2,zb],[0,3,(zf+zb)/2]);
 reveal(B,'granite|0.8',f,KGA,zf-zb,0,false);quad(B,'flag_rough',[-2.2,.01,zf],[2.2,.01,zf],[2.2,.01,zb],[-2.2,.01,zb],[0,-3,0]);
 fill(B,'gate_plank|0.5',F([0,0,-2],X,Y,[0,0,1]),KGA,0);fill(B,'gate_plank|0.5',F([0,0,-2.05],[-1,0,0],Y,[0,0,-1]),KGA,0);
 quad(B,'flag_rough',[-w,KH2,zf],[w,KH2,zf],[w,KH2,zb],[-w,KH2,zb],[0,3,0]);
 box(B,'brick_grey_wall',2*w,.6,.6,0,KH2,zf-.3,0,'b');for(let i=0;i<8;i++){const x=-w+1+2*i;box(B,'brick_grey_wall',1.6,.9,.6,x,KH2+.6,zf-.3,0,'b');box(B,'kawara|0.8',1.75,.18,.8,x,KH2+1.5,zf-.3,0,'b')}});
part('ck_kr_pav','門楼(朝鮮・一重)','門の台の上の開いた楼閣(柱の列 12×6m・高さ3.4m)。板の床、赤い柱、柱の上の青緑の丹青の梁と斗栱の帯、低い赤い欄干',MR,B=>{
 box(B,'plank|0.8',13,.3,7,0,0,0,0,'b');pavCols(B,[-6,-2,2,6],[-3,3],3.7,'paint_red',.45);
 for(const s of[1,-1]){box(B,'paint_blue',12.6,.45,.4,0,3.7,s*3,0,'');box(B,'paint_blue|0.8',13,.5,.7,0,4.15,s*3,0,'');box(B,'paint_blue',.4,.45,6.4,s*6,3.7,0,0,'');box(B,'paint_blue|0.8',.7,.5,6.8,s*6,4.15,0,0,'');
  box(B,'paint_red|0.8',12,.12,.12,0,1.0,s*3,0,'b');box(B,'paint_red|0.8',.12,.12,6,s*6,1.0,0,0,'b')}});
part('ck_kr_pav_roof','門楼の屋根(八作)','朝鮮の門楼の八作(入母屋)の屋根(12×6m の重)。軒の出1.8m・四隅が反る・軒裏は青緑の丹青',MR,B=>irimoya(B,12,6,{ov:1.8,ut:.6,pitch:.8,k2:'paint_blue|0.6',gk:'paint_red|0.8'}));

// ==================== Q2 天守(第2の作り・12-19 洗練) ====================
// 12-19 ユーザー「塔をみたけどあれじゃね。もっと洗練させて」(日本の城の天守)。前の天守は重ごとに4mずつ縮む四角いピラミッドで、屋根がまっすぐの板だった。
// 作り直しの考え: (1) 平面を横長にし、重ごとのすぼまりを片側1m(ところにより2m)と小さくして、5重か3重で細く高く見せる。
// (2) 屋根はすべて反り屋根: 軒から上へ、はじめはゆるく上ほど立つ曲がり。四隅は軒が持ち上がる。軒裏は白い漆喰、軒先に白い帯と瓦の縁。
// (3) 千鳥破風は反った屋根・白い破風板・金の懸魚。唐破風は弓なりの軒(真ん中が持ち上がり両端が反り下がる)。最上は入母屋の反り屋根と金の鯱。
// (4) 壁は窓の枠・敷居と鴨居・細い格子、最上重は華頭窓。1重目の角の近くに石落とし。下見板(黒)は軒の下まで。
// 約束は前と同じ(表は +Z・単位 m)。輪の屋根の原点は上の重の床の真ん中(下の重の壁の上の端の高さ)。
const OV2=1.5,F2=t=>Math.pow(t,1.5);// 軒の出と、反りの曲がり(t=0 が軒、1 が上の端)
// 寄棟の輪: 軒(半分の幅 ex・ez)から内の線(ix・iz)まで。高さは yf(t)、四隅は lift だけ持ち上がる(内の線では0)
function hipRing(B,ex,ez,ix,iz,yf,{lift=.45,nu=8,nt=5,th=.24,under=nt-1}={}){const ref=[0,-60,0];
 const Pt=(hx,hz,jx,jz,u,t)=>[u*(hx+(jx-hx)*t),yf(t)+lift*Math.pow(Math.abs(u),3)*(1-t)*(1-t),hz+(jz-hz)*t];
 for(let q=0;q<4;q++){const c=[1,0,-1,0][q],s=[0,1,0,-1][q],r=p=>[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c],dn=p=>[p[0],p[1]-th,p[2]];
  const hx=q%2?ez:ex,hz=q%2?ex:ez,jx=q%2?iz:ix,jz=q%2?ix:iz,P=(i,j)=>Pt(hx,hz,jx,jz,-1+2*i/nu,j/nt);
  for(let i=0;i<nu;i++){for(let j=0;j<nt;j++){const a=P(i,j),b=P(i+1,j),cc=P(i+1,j+1),d=P(i,j+1);
    quad(B,'kawara',r(a),r(b),r(cc),r(d),ref);if(j<under)quad(B,'plaster|0.93',r(dn(a)),r(dn(b)),r(dn(cc)),r(dn(d)),[0,60,0])}
   const a=P(i,0),b=P(i+1,0);quad(B,'plaster',r(a),r(b),r(dn(b)),r(dn(a)),[0,a[1],0]);// 軒先の白い帯
   rod(B,'kawara|0.5',r([a[0],a[1]+.05,a[2]+.03]),r([b[0],b[1]+.05,b[2]+.03]),.17,.17)}// 軒の瓦の縁
  const hip=[0,1,2,3,4,5].map(j=>{const p=Pt(hx,hz,jx,jz,1,j/5);return r([p[0],p[1]+.1,p[2]])});for(let j=0;j<5;j++)rod(B,'kawara|0.45',hip[j],hip[j+1],.32,.26);// 隅棟
  box(B,'kawara|0.4',.32,.5,.32,hip[0][0],hip[0][1]-.05,hip[0][2],Math.PI/4+q*Math.PI/2,'b')}}// 軒の角の小さな鬼瓦
// 重の間の輪の屋根の寸法: 軒の下げ drop は、下の重の壁の線で屋根が壁の上の端より 0.15m 上に来る一番大きな値(0.3〜0.9m)。上の重の壁へは 1.0m の高さで当たる(壁の白い帯を広く見せる)
function ringOpt(ax,az,ix,iz,{ov=OV2,rise=1.0}={}){let drop=.9;for(const [a,i] of [[ax,ix],[az,iz]]){const tw=ov/(ov+a-i),Fw=F2(tw);drop=Math.min(drop,(rise*Fw-.15)/(1-Fw))}
 return{ov,rise,drop:Math.max(.3,drop)}}
const ringY=o=>t=>-o.drop+(o.rise+o.drop)*F2(t);
function noki(B,ax,az,ix,iz){const o=ringOpt(ax,az,ix,iz);hipRing(B,ax+o.ov,az+o.ov,ix,iz,ringY(o))}
// 鯱(金): d=+1 は棟の +X の端に立ち、頭は棟の真ん中(-X)を向く。尾は上で外へ反る
function shachi(B,x,y,z,d,sc=1){const P=(a,h)=>[x+d*a*sc,y+h*sc,z],pts=[P(-.4,.24),P(-.02,.34),P(.16,.78),P(.08,1.2),P(-.22,1.52)],w=[.5,.46,.38,.28];
 for(let i=0;i<4;i++)rod(B,'gold_leaf',pts[i],pts[i+1],w[i]*sc,w[i]*.8*sc);
 plate(B,'gold_leaf',[[-.05,0],[.42,.45],[.1,.2],[-.32,.52],[-.12,.06]].map(([a,h])=>[d*a*sc,h*sc]),pts[4],X,Y);// 尾びれ
 for(const k of[1,2])plate(B,'gold_leaf',[[0,0],[d*.32*sc,.1*sc],[d*.06*sc,.32*sc]],pts[k],X,Y);// 背びれ
 box(B,'dark',.1*sc,.1*sc,.44*sc,x-d*.55*sc,y+.2*sc,z,0,'')}// 目と口の陰
const hafuEdge=(B,pts,w=.42,t=.18)=>{for(let i=0;i+1<pts.length;i++)rod(B,'plaster',pts[i],pts[i+1],w,t)};// 破風板(白)
const GEG=[[-.34,0],[.34,0],[.44,-.22],[.22,-.6],[0,-.74],[-.22,-.6],[-.44,-.22]];// 懸魚の形(上の端が原点)
// 入母屋の反り屋根(最上の重の上): 下の重の壁 ax・az。軒の出 ov、下げ drop。前から見た屋根の線は軒(s=0)から棟(s=1)まで一続きの反り
function irimoya2(B,ax,az,{ov=1.7,drop=.6,pitch=.8,sg=.5,pg=.55,ns=4,nx=6,shachiSc=1.1}={}){const ex=ax+ov,ez=az+ov,H=ez*pitch,d1=sg*ez,xg=ex-d1,zg=ez-d1,th=.24;
 const Ys=s=>-drop+H*F2(s),Hr=Ys(1),xe=xg+pg;
 hipRing(B,ex,ez,xg,zg,t=>Ys(sg*t),{under:5});
 for(const sd of[1,-1]){// 切妻の2つの面(表と裏)
  const P=(i,j)=>{const s=sg+(1-sg)*j/ns;return[-xe+2*xe*i/nx,Ys(s),sd*ez*(1-s)]};
  for(let i=0;i<nx;i++)for(let j=0;j<ns;j++){const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1),dn=p=>[p[0],p[1]-th,p[2]];
   quad(B,'kawara',a,b,c,d,[0,-60,0]);quad(B,'plaster|0.93',dn(a),dn(b),dn(c),dn(d),[0,60,0])}}
 const edge=sd=>[...Array(ns+1).keys()].map(j=>{const s=sg+(1-sg)*j/ns;return[0,Ys(s)-.12,sd*ez*(1-s)]});
 for(const sx of[1,-1]){// 妻: 白い壁(内の線 x=±xg の上)・破風板・懸魚
  const top=[...edge(1),...edge(-1).reverse().slice(1)].map(p=>[p[2],p[1]-.12]);
  plate(B,'plaster',[[-zg+.05,Ys(sg)],[zg-.05,Ys(sg)],...top.filter(p=>Math.abs(p[0])<zg)],[sx*xg,0,0],[0,0,1],Y);
  for(const sd of[1,-1])hafuEdge(B,edge(sd).map(p=>[sx*(xe+.02),p[1],p[2]]));
  plate(B,'gold_leaf',GEG,[sx*(xe+.14),Hr-.3,0],[0,0,1],Y);
  // 妻の格子(狐格子): 横の線を3本
  for(let k=1;k<=3;k++){const yy=Ys(sg)+(Hr-Ys(sg))*k/4.2,hw=ez*(1-((yy+drop)/H)**(1/1.5))-.3;if(hw>.3)box(B,'plaster|0.8',.06,.07,2*hw,sx*(xg+.03),yy,0,0,'')}}
 box(B,'kawara|0.55',2*xe+.2,.55,.62,0,Hr-.3,0,0,'b');// 大棟
 for(const sx of[1,-1])shachi(B,sx*(xe-.15),Hr+.2,0,sx,shachiSc);
 return Hr}
// 千鳥破風(輪の屋根の辺の真ん中に載る)。原点は下の重の壁の面の上の端、表は +Z。io=上の重の壁までのすぼまり、ring は輪の寸法
function chidori2(B,hw,io,o){const yR=ringY(o),zAt=z=>(o.ov-z)/(o.ov+io),zf=o.ov-.4,ye=yR(zAt(zf))+.12,h=hw*.78,yr=ye+h,zb=-io,ov=.3,th=.2;
 const ys=x=>ye+h*F2(1-Math.abs(x)/hw);// 横の断面: 端(軒)はゆるく、棟の近くほど立つ
 const nx=4,xs=[...Array(nx+1).keys()].map(i=>hw*i/nx);
 for(const sd of[1,-1]){for(let i=0;i<nx;i++){const x0=sd*xs[i],x1=sd*xs[i+1],a=[x0,ys(x0),zf+ov],b=[x1,ys(x1),zf+ov],c=[x1,ys(x1),zb],d=[x0,ys(x0),zb],dn=p=>[p[0],p[1]-th,p[2]];
   quad(B,'kawara',a,b,c,d,[0,-60,0]);quad(B,'plaster|0.93',dn(a),dn(b),dn(c),dn(d),[0,60,0])}
  const t=[sd*(hw+.3),ye-.18],x1=sd*hw;quad(B,'kawara',[x1,ys(x1),zf+ov],[t[0],t[1],zf+ov],[t[0],t[1],zb],[x1,ys(x1),zb],[0,-60,0]);// 軒先の反り出し
  hafuEdge(B,[...xs.map(x=>[sd*x,ys(sd*x)-.1,zf+ov+.06]),[t[0],t[1]-.08,zf+ov+.06]])}
 rod(B,'kawara|0.55',[0,yr+.08,zf+ov],[0,yr+.08,zb],.42,.3);box(B,'kawara|0.45',.5,.55,.3,0,yr-.05,zf+ov+.05,0,'b');// 棟と鬼瓦
 const top=[...xs.slice().reverse().map(x=>[-x,ys(-x)-.32]),...xs.slice(1).map(x=>[x,ys(x)-.32])].filter(p=>Math.abs(p[0])<hw-.25);
 plate(B,'plaster',[[-(hw-.3),ye-.05],[hw-.3,ye-.05],...top.reverse()],[0,0,zf],X,Y);// 妻の白い壁
 plate(B,'dark',[[-.42,ye+.35],[.42,ye+.35],[.42,ye+.85],[-.42,ye+.85]],[0,0,zf+.02],X,Y);for(let i=0;i<5;i++)box(B,'plaster|0.85',.05,.5,.05,-.32+.16*i,ye+.35,zf+.05,0,'');// 妻の窓
 plate(B,'gold_leaf',GEG.map(([a,b])=>[a*.8,b*.8]),[0,yr-.08,zf+ov+.16],X,Y)}
// 唐破風(輪の屋根の辺の真ん中)。弓なりの軒: 真ん中が持ち上がり、両端は反り下がって少し跳ねる
function karahafu2(B,hw,io,o){const yR=ringY(o),zAt=z=>(o.ov-z)/(o.ov+io),zf=o.ov-.15,ye=yR(zAt(zf))+.15,h=1.25,zb=-io,th=.22,nx=12;
 const yc=x=>{const s=Math.abs(x)/hw;return s<=1?ye+h*(1+Math.cos(Math.PI*s))/2:ye+.14*(s-1)/.16};
 const xs=[...Array(nx+1).keys()].map(i=>-hw*1.16+2*hw*1.16*i/nx);
 for(let i=0;i<nx;i++){const x0=xs[i],x1=xs[i+1],a=[x0,yc(x0),zf+.35],b=[x1,yc(x1),zf+.35],c=[x1,yc(x1),zb],d=[x0,yc(x0),zb],dn=p=>[p[0],p[1]-th,p[2]];
  quad(B,'kawara',a,b,c,d,[0,-60,0]);quad(B,'plaster|0.93',dn(a),dn(b),dn(c),dn(d),[0,60,0])}
 hafuEdge(B,xs.map(x=>[x,yc(x)-.12,zf+.4]),.46,.2);
 const arch=xs.filter(x=>Math.abs(x)<hw-.2).map(x=>[x,yc(x)-.42]);
 plate(B,'plaster',[[-(hw-.25),ye-.1],[hw-.25,ye-.1],...arch.reverse()],[0,0,zf+.05],X,Y);// 弓の下の白い壁
 plate(B,'gold_leaf',[[-.5,0],[.5,0],[.32,-.3],[0,-.42],[-.32,-.3]],[0,ye+h-.05,zf+.62],X,Y)}// 兎毛通(金の飾り)
for(const [sz,hw] of[['m',2.2],['s',1.8]])part('ck_jp2_chidori_'+sz,`千鳥破風(${sz==='m'?'中':'小'})`,
 `輪の反り屋根の上に立つ三角の妻(幅${(2*hw).toFixed(1)}m)。屋根は反り、白い破風板と金の懸魚、妻に格子の小窓。棟は上の重の壁(1m 内)へ向かい、輪の屋根に谷で沈む`,MQ,B=>chidori2(B,hw,1,ringOpt(10,8,9,7)));
part('ck_jp2_karahafu','唐破風','輪の反り屋根の辺の真ん中の、弓なりの軒(幅5.1m)。真ん中が1.25m持ち上がり、両端は反り下がって跳ねる。白い破風板と金の兎毛通',MQ,B=>karahafu2(B,2.2,1,ringOpt(10,8,9,7)));
// 壁の一間(洗練): 窓の枠(深い見込み)・敷居と鴨居・細い格子7本。下見板は軒の下まで(2.9m)。長押の帯
const WIN2={u0:-.6,u1:.6,v0:1.55,v1:2.55};
function jbay2(B,black,kind){const f=FZ(0),H=kind==='win'?[WIN2]:kind==='door'?[{u0:-.6,u1:.6,v0:0,v1:2.1}]:kind==='sama'?[{u0:-.55,u1:-.27,v0:.75,v1:1.03},{u0:.27,u1:.55,v0:.75,v1:1.03}]:[];
 if(black){wallFace(B,'plaster',f,-1,1,2.9,JH,H);wallFace(B,'plank_siding|0.3',f,-1,1,0,2.9,H)}else wallFace(B,'plaster',f,-1,1,0,JH,H);
 if(kind==='win'){hole(B,'plaster|0.85',f,WIN2,.28);for(let i=0;i<7;i++)box(B,'kawara|0.35',.05,1,.05,-.48+.16*i,1.55,-.12,0,'b');
  for(const v of[1.47,2.55])box(B,black?'plank_siding|0.22':'plaster|0.9',1.5,.08,.1,0,v,.05,0,'')}// 敷居と鴨居
 if(kind==='sama')for(const h of H)hole(B,'plaster|0.85',f,h,.3);
 if(kind==='door'){reveal(B,'plaster|0.85',f,H[0],.3,0,false);fill(B,'gate_plank|0.55',f,H[0],-.3);for(const u of[-.62,.62])box(B,'plank_siding|0.3',.08,2.15,.08,u,0,.04,0,'b')}
 if(kind==='kato'){plate(B,'plank_siding|0.25',katoPts(1.22,1.28),[0,1.35,.02],X,Y);plate(B,'dark',katoPts(.96,1.08),[0,1.42,.04],X,Y);for(let i=0;i<5;i++)box(B,'plaster|0.85',.04,.8,.04,-.32+.16*i,1.42,.06,0,'b')}
 box(B,black?'plank_siding|0.22':'plaster|0.88',2,.15,.09,0,JH-.55,.045,0,'')}// 長押
// 華頭窓の形: 下は四角、上は火灯(真ん中が尖る鐘の形)
function katoPts(w,h){const P=[[-w/2,0],[w/2,0],[w/2,h*.55]];for(let i=1;i<10;i++){const s=i/10,x=w/2*(1-2*s);P.push([x,h*.55+h*.45*Math.pow(1-Math.pow(Math.abs(2*s-1),1.3),.75)])}P.push([-w/2,h*.55]);return P}
for(const [id,nm,b,k] of[['w','白壁(一間・窓・洗練)',0,'win'],['wp','白壁(一間・洗練)',0,'plain'],['ws','白壁(一間・狭間)',0,'sama'],['wd','白壁(一間・戸口・洗練)',0,'door'],['wk','白壁(一間・華頭窓)',0,'kato'],
 ['k','下見板の壁(一間・窓・洗練)',1,'win'],['kp','下見板の壁(一間・洗練)',1,'plain'],['ks','下見板の壁(一間・狭間)',1,'sama'],['kk','下見板の壁(一間・華頭窓)',1,'kato']])
 part('ck_jp2_bay_'+id,nm,`天守の壁の一間(幅2m・高さ3.6m)。${b?'黒い下見板が軒の下(2.9m)まで、上は白壁。':'白い漆喰。'}${k==='win'?'深い枠の窓(幅1.2m)に細い格子7本、敷居と鴨居':k==='sama'?'鉄砲の狭間2つ':k==='door'?'板戸の戸口':k==='kato'?'最上重の華頭窓(火灯の形の窓、黒い枠と格子)':'窓なし'}・長押の帯`,MQ,B=>jbay2(B,!!b,k));
// 石落とし: 1重目の壁の外に張り出す箱(幅1.8m・出0.6m)。底は開いて暗く、上に小さな瓦の屋根
for(const [id,k,nm] of[['ck_jp2_ishiotoshi','plaster','石落とし'],['ck_jp2_ishiotoshi_k','plank_siding|0.3','石落とし(下見板)']])part(id,nm,`1重目の壁の一間の外に張り出す石落とし(幅1.8m・出0.6m・高さ1.5m)。${k==='plaster'?'白い漆喰':'黒い下見板'}、底は暗い口、上に瓦の小屋根。原点は壁の面の下の端`,MQ,B=>{
 box(B,k,1.8,1.5,.6,0,.55,.3,0,'bk');quad(B,'dark',[-.85,.56,.05],[.85,.56,.05],[.85,.56,.58],[-.85,.56,.58],[0,5,.3]);
 slab(B,'kawara',[-1.05,2.1,.85],[1.05,2.1,.85],[1.05,2.55,-.02],[-1.05,2.55,-.02],[0,-6,.3],.12,'plaster|0.93')});
// 輪の屋根(5重と3重の天守の重の間)と最上の入母屋
const TEN5={W:[20,18,16,14,12],D:[16,14,12,10,8]},TEN3={W:[16,14,12],D:[12,10,8]};// すぼまりはどの重も片側1m(軒の高さがそろう)
// 小天守(12-28 第9便・連結式の天守の脇): 3重 12×10・10×8・8×6m
const TENS={W:[12,10,8],D:[10,8,6]};
const nokiSet=new Set();for(const T of[TEN5,TEN3,TENS])for(let i=0;i+1<T.W.length;i++)nokiSet.add([T.W[i],T.D[i],T.W[i+1],T.D[i+1]].join(','));
for(const k of nokiSet){const [W,D,Wu,Du]=k.split(',').map(Number);part(`ck_jp2_noki_${W}x${D}_${Wu}x${Du}`,`反りの腰屋根(${W}×${D}m→${Wu}×${Du}m)`,
 `${W}×${D}m の重の上の輪の屋根。軒は${OV2}m 出て壁の上の端より下がり、上の重(${Wu}×${Du}m)の壁へ、はじめゆるく上ほど立つ反りで上がる。四隅の軒は0.45m 持ち上がり、隅棟と小さな鬼瓦。軒裏は白い漆喰、軒先に白い帯`,MQ,B=>noki(B,W/2,D/2,Wu/2,Du/2))}
part('ck_jp2_irimoya_12x8','入母屋の反り屋根(12×8m・天守の最上重)','12×8m の最上重の入母屋の屋根。前から見た線は軒から棟まで一続きの反り、四隅の軒が持ち上がる。妻は白壁・白い破風板・金の懸魚、大棟の両端に金の鯱',MQ,B=>irimoya2(B,6,4));
part('ck_jp2_irimoya_8x6','入母屋の反り屋根(8×6m・小天守の最上重)','8×6m の小天守の最上重の入母屋の屋根。反り・四隅の持ち上がり・白い妻と破風板・金の懸魚・小さな金の鯱',MQ,B=>irimoya2(B,4,3,{shachiSc:.8}));
// 廻縁と高欄(12-28 第9便・望楼型の天守の最上重): 最上重の壁のまわりに出る縁(幅1m)と黒い高欄。原点は最上重の床の真ん中から 1.15m 上(下の腰屋根が壁に当たる高さより上)
function mawari(B,hx,hz){const w=1.0,ox=hx+w,oz=hz+w,t=.14,K='plank_siding|0.32',R='plank_siding|0.22';
 const top=[[[-hx,0,hz],[hx,0,hz],[ox,0,oz],[-ox,0,oz]],[[hx,0,hz],[hx,0,-hz],[ox,0,-oz],[ox,0,oz]],[[hx,0,-hz],[-hx,0,-hz],[-ox,0,-oz],[ox,0,-oz]],[[-hx,0,-hz],[-hx,0,hz],[-ox,0,oz],[-ox,0,-oz]]];
 for(const q of top){quad(B,K,...q,[0,-5,0]);quad(B,K,...q.map(p=>[p[0],-t,p[2]]),[0,5,0])}
 for(const [a,b] of[[[-ox,0,oz],[ox,0,oz]],[[ox,0,oz],[ox,0,-oz]],[[ox,0,-oz],[-ox,0,-oz]],[[-ox,0,-oz],[-ox,0,oz]]]){quad(B,K,a,b,[b[0],-t,b[2]],[a[0],-t,a[2]],[0,-t/2,0]);
  const L=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(2,Math.round(L/1.5)),hh=.85,ux=(b[0]-a[0])/L,uz=(b[2]-a[2])/L,ix=-Math.sign(a[0]+b[0])*.12*(Math.abs(ux)<.5?1:0),iz=-Math.sign(a[2]+b[2])*.12*(Math.abs(uz)<.5?1:0);
  for(let j=0;j<=n;j++){const x=a[0]+(b[0]-a[0])*j/n+ix,z=a[2]+(b[2]-a[2])*j/n+iz;box(B,R,.1,hh,.1,x,0,z,0,'b');
   if(j<n){const x2=a[0]+(b[0]-a[0])*(j+.5)/n+ix,z2=a[2]+(b[2]-a[2])*(j+.5)/n+iz,ry=Math.atan2(ux,uz)+PI/2;box(B,R,L/n+.04,.08,.1,x2,hh-.08,z2,ry,'');box(B,R,L/n+.04,.05,.06,x2,hh*.45,z2,ry,'')}}}
 for(const [x,z] of[[ox-.3,oz-.3],[-ox+.3,oz-.3],[ox-.3,-oz+.3],[-ox+.3,-oz+.3]])box(B,K,.25,.55,.25,x,-t-.55,z,0,'')}// 縁を支える腕木(角)
for(const [W,D] of[[12,8],[8,6]])part(`ck_jp2_mawari_${W}x${D}`,`廻縁と高欄(${W}×${D}m の最上重)`,`望楼型の天守の最上重(${W}×${D}m)のまわりに出る縁(幅1m)と黒い高欄(高さ0.85m)。下の腰屋根より上の高さに付く`,MQ,B=>mawari(B,W/2,D/2));

// ==================== 組む建物 ====================
// 石垣の四角い台(幅 W・奥行き D は4の倍数)。gap=[u0,u1] は表(+Z)の辺の切れ目(門の通り道)
function ishiBox(L,{x=0,z=0,y=0,W,D,gap=null}){const sides=[[0,0,D/2,W],[PI,0,-D/2,W],[PI/2,W/2,0,D],[-PI/2,-W/2,0,D]];
 sides.forEach(([a,cx,cz,len],si)=>{const T=[];for(let u=-len/2+4;u<=len/2-4+1e-6;u+=4)if(!(si===0&&gap&&u>gap[0]-1e-6&&u<gap[1]+1e-6))T.push({key:'ck_jp_ishi',x:u,y:0,z:0});
  T.push({key:'ck_jp_ishi_corner',x:len/2,y:0,z:0});put(L,T,x+cx,z+cz,a,y)});
 if(gap)for(const u of[gap[0]-2,gap[1]+2])L.push({key:'ck_jp_ishi_end',x:x+u,y,z:z+D/2,ry:0})}
// 重(壁の輪): 幅 2n・奥行き 2m の壁の一間を並べる。kind(辺, 番号, 数)→ 部品
function story(L,{x=0,z=0,y=0,n,m,kind}){const S=[[0,n,m],[PI,n,m],[PI/2,m,n],[-PI/2,m,n]];
 S.forEach(([a,len,half],si)=>{const T=[];for(let i=0;i<len;i++)T.push({key:kind(si,i,len),x:-len+1+2*i,y:0,z:half});put(L,T,x,z,a,y)})}
const winKind=(black,doorSide=-1)=>(si,i,len)=>si===doorSide&&i===Math.floor(len/2)?'ck_jp_bay_door':(i%2===len%2?(black?'ck_jp_bay_k':'ck_jp_bay_w'):(black?'ck_jp_bay_kp':'ck_jp_bay_wp'));
// 二重櫓: 下の重 10m 角・上の重 6m 角・腰屋根・入母屋。原点は下の重の床の真ん中
function yagura(L,r,{x=0,z=0,y=0,black=false,chidori=true,a=0}){const T=[];story(T,{n:5,m:5,kind:winKind(black,1)});T.push({key:'ck_jp_skirt10',x:0,y:JH,z:0});
 if(chidori)T.push({key:'ck_jp_chidori',x:0,y:JH,z:5});story(T,{y:JH,n:3,m:3,kind:winKind(black)});T.push({key:'ck_jp_irimoya6',x:0,y:2*JH,z:0});put(L,T,x,z,a,y)}
// 天守(洗練・12-19): 重の数 n(5か3)。横長で、重ごとに片側1mすぼまる(5重: 20×16 … 12×8m、3重: 16×12 … 12×8m)。
// 壁の窓は真ん中から左右対称に並べ(真ん中の2つと、そこから1つおき)、窓の無い一間の一番角に近い所に石落とし(1重目)。
// 重の間は反りの腰屋根。破風の組み合わせは2つの型からサイコロで選ぶ(唐破風は表に1つだけ)。最上は入母屋の反り屋根と鯱
const TEN_DECO={5:[[['cx'],['kf','cb'],['csf','csb'],[]],[['cf','cb'],['cx'],['kf'],['csx']]],3:[[['kf','cb'],['csx']],[['cf','cb'],[]]]};
function tenshu2(L,r,{x=0,z=0,y=0,n=5,black=false,small=false,boro=false}){const T=[],TN=small?TENS:n===5?TEN5:TEN3,pre=black?'ck_jp2_bay_k':'ck_jp2_bay_w',pat=small?(r()<.5?[['csf','csb'],[]]:[['csx'],[]]):TEN_DECO[n][r()<.5?0:1],stone=!small&&(n===5||r()<.5);if(small)n=3;
 for(let t=0;t<n;t++){const W=TN.W[t],D=TN.D[t],top=t===n-1;
  const kind=(si,i,len)=>{const c=(len-1)/2,win=Math.floor(Math.abs(i-c))%2===0;
   if(t===0&&si===0&&i===Math.floor(len/2))return'ck_jp2_bay_wd';
   if(top&&si<2&&Math.abs(i-c)<1)return pre+'k';
   if(win)return pre;return pre+(t===0&&i%3===1?'s':'p')};
  story(T,{y:t*JH,n:W/2,m:D/2,kind});
  if(t===0&&stone){const S=[[0,W/2,D/2],[PI,W/2,D/2],[PI/2,D/2,W/2],[-PI/2,D/2,W/2]];
   S.forEach(([a,len,half])=>{const c=(len-1)/2;let i0=-1;for(let i=0;i<len;i++)if(Math.floor(Math.abs(i-c))%2===1){i0=i;break}
    if(i0<0)return;const Q=[i0,len-1-i0].map(i=>({key:black?'ck_jp2_ishiotoshi_k':'ck_jp2_ishiotoshi',x:-len+1+2*i,y:0,z:half}));put(T,Q,0,0,a,0)})}
  if(!top){const Wu=TN.W[t+1],Du=TN.D[t+1],yy=(t+1)*JH;T.push({key:`ck_jp2_noki_${W}x${D}_${Wu}x${Du}`,x:0,y:yy,z:0});
   const at={f:[0,D/2,0],b:[0,-D/2,PI],r:[W/2,0,PI/2],l:[-W/2,0,-PI/2]};
   for(const d of pat[t]){const key=d[0]==='k'?'ck_jp2_karahafu':d[1]==='s'?'ck_jp2_chidori_s':'ck_jp2_chidori_m',side=d.slice(-1);
    for(const sd of side==='x'?['r','l']:[side]){const [px,pz,a]=at[sd];T.push({key,x:px,y:yy,z:pz,ry:a})}}}}
 const Wt=TN.W[n-1],Dt=TN.D[n-1];T.push({key:`ck_jp2_irimoya_${Wt}x${Dt}`,x:0,y:n*JH,z:0});
 if(boro)T.push({key:`ck_jp2_mawari_${Wt}x${Dt}`,x:0,y:(n-1)*JH+1.15,z:0});// 望楼型: 最上重に廻縁と高欄
 put(L,T,x,z,0,y)}
// 多聞櫓(12×6m・1重): 櫓門の上と、本丸の中の御殿の代わり
function tamon(L,{x=0,z=0,y=0,black=false,a=0}){const T=[];story(T,{n:6,m:3,kind:winKind(black)});T.push({key:'ck_jp_irimoya12',x:0,y:JH,z:0});put(L,T,x,z,a,y)}
// 土塀を辺に沿って並べる(占める四角 occ に入る一間は置かない)
function dobeiRun(L,r,{x0,z0,x1,z1,y,occ}){// 辺を建物(occ の四角)で切り、空いた区間ごとに一間をぴったり4m間隔で並べる。端は建物の壁に0.15m差し込み、余りは短い継ぎ足しを最後の一間に重ねて埋める
 const len=Math.hypot(x1-x0,z1-z0),a=Math.atan2(x1-x0,z1-z0)-PI/2,ux=(x1-x0)/len,uz=(z1-z0)/len;
 const cut=[];for(const o of occ){let lo=-1e9,hi=1e9,ok=true;
  for(const [p0,u,m0,m1] of [[x0,ux,o[0],o[1]],[z0,uz,o[2],o[3]]]){if(Math.abs(u)<1e-9){if(p0<=m0||p0>=m1)ok=false;continue}
   let t0=(m0-p0)/u,t1=(m1-p0)/u;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1)}
  if(ok&&hi>lo&&hi>0&&lo<len)cut.push([Math.max(0,lo),Math.min(len,hi)])}
 cut.sort((p,q)=>p[0]-q[0]);const free=[];let c=0;for(const [lo,hi] of cut){if(lo>c)free.push([c,lo]);c=Math.max(c,hi)}if(c<len)free.push([c,len]);
 const EAVE='軒の下(建物に差し込む土塀の屋根と、その上の櫓の腰屋根の間は空くのが本当の形)';
 const put1=(key,d,eave)=>L.push(Object.assign({key,x:x0+ux*d,y,z:z0+uz*d,ry:a},eave?{gap:EAVE}:{}));
 for(let [s0,s1] of free){if(s0>0)s0-=.15;if(s1<len)s1+=.15;const l=s1-s0;if(l<.5)continue;
  const n=Math.floor(l/4+.01),rem=l-4*n,e0=s0>0,e1=s1<len;for(let i=0;i<n;i++)put1(r()<.4?'ck_jp_dobei_sama':'ck_jp_dobei',s0+2+4*i,(i===0&&e0)||(i===n-1&&e1&&rem<1.6));
  if(rem>.02){const w=Math.min(3,Math.ceil(rem-.001));put1('ck_jp_dobei_f'+w,s1-w/2,e1)}}}

addHouse('cb_jp_yagura','隅櫓(日本の城・部品で組む)','16m角の石垣(高さ6m・扇の勾配・算木積みの角)の角に二重櫓(下10m角・上6m角・腰屋根・入母屋・千鳥破風)。白壁か下見板、残りの2辺の縁に土塀',r=>{
 const L=[],black=r()<.5;ishiBox(L,{W:16,D:16});yagura(L,r,{x:2.2,z:2.2,y:IH,black,chidori:r()<.7});
 const occ=[[-2.8,7.2,-2.8,7.2]];dobeiRun(L,r,{x0:7,z0:-7,x1:-7,z1:-7,y:IH,occ});dobeiRun(L,r,{x0:-7,z0:-7,x1:-7,z1:7,y:IH,occ});
 return{L,size:{w:24,d:24,h:IH+2*JH+5}}});
// 天守(12-28 第9便で形を増やした): 天守の建ち方を3つからサイコロで選ぶ。独立式=天守だけ/複合式=天守の脇に付櫓(二重櫓)が付く/連結式=渡櫓(多聞櫓)で小天守(3重)とつなぐ。
// 4割は望楼型(最上重に廻縁と高欄)。理由: 前は種1〜9で形が5つしか無かった(仕様 0-16-7)。本物の天守も、この建ち方と最上重の作りで見分けがつく。
addHouse('cb_jp_tenshu','天守(日本の城・部品で組む)','天守台の石垣(高さ6m)の上に5重か3重の天守。建ち方は独立式・複合式(付櫓)・連結式(渡櫓で小天守とつなぐ)、4割は望楼型(最上重に廻縁と高欄)。重の間は反りの腰屋根、千鳥破風と唐破風、最上は入母屋の反り屋根と金の鯱。白壁か下見板、1重目に石落とし',r=>{
 const L=[],n=r()<.6?5:3,black=r()<.35,TN=n===5?TEN5:TEN3,W0=TN.W[0],D0=TN.D[0],k=r(),how=k<.4?'solo':k<.7?'tsuke':'renketsu',boro=r()<.4;
 if(how==='solo'){const W=W0+4,D=D0+4;ishiBox(L,{W,D});tenshu2(L,r,{y:IH,n,black,boro});return{L,size:{w:W+6,d:D+6,h:IH+n*JH+8}}}
 if(how==='tsuke'){const W=W0+4+12,D=D0+4,tx=6;ishiBox(L,{W,D});tenshu2(L,r,{x:tx,y:IH,n,black,boro});
  yagura(L,r,{x:tx-W0/2-4.2,z:D0/2-5,y:IH,black,chidori:false,a:0});/* 付櫓は天守の1重目に0.8m 食い込ませる(屋根どうしが離れて見えない。本物も付櫓の屋根は天守の屋根に取り付く) */return{L,size:{w:W+6,d:D+6,h:IH+n*JH+8}}}
 // 連結式: 天守台・渡櫓の台(8×8m)・小天守台(16×16m)を横に並べ、渡櫓(12×6m)が両方の1重目の壁に届く。全体の真ん中が原点
 const X0=-12,wallM=W0/2,sC=wallM+18;ishiBox(L,{x:X0,W:W0+4,D:D0+4});ishiBox(L,{x:X0+W0/2+6,W:8,D:8});ishiBox(L,{x:X0+sC,W:16,D:16});
 tenshu2(L,r,{x:X0,y:IH,n,black,boro});tamon(L,{x:X0+wallM+6,z:0,y:IH,black});tenshu2(L,r,{x:X0+sC,y:IH,black,small:true,boro:boro&&r()<.5});
 return{L,size:{w:W0+36,d:Math.max(D0+4,16)+6,h:IH+n*JH+8}}});
// 日本の城: 本丸(44×36m・石垣6m)。表の真ん中に石垣の切れ目(幅8m)と石段、上に櫓門(多聞櫓)、石段の下に高麗門。
// 奥の左に天守台(石垣6m)と天守(5重か3重)、3つの角に二重櫓、縁に土塀、中に御殿(多聞櫓)
addHouse('cb_jp_castle','日本の城(本丸・部品で組む)','本丸の石垣(44×36m・高さ6m)に、表の石段と櫓門・高麗門、奥の天守台の天守(5重か3重)、角の二重櫓、縁の土塀(狭間つき)、中の御殿。白壁か下見板',r=>{
 const L=[],W=44,D=36,n=r()<.5?3:5,black=r()<.4,TN=n===5?TEN5:TEN3,DW=TN.W[0]+4,DD=TN.D[0]+4;
 ishiBox(L,{W,D,gap:[-2,2]});
 // 本丸の上の地面(砂利)。切れ目の所は空ける
 L.push({key:'ck_jp_gravel_a',x:0,y:IH,z:0,ry:0});
 // 天守台と天守(奥の左)
 const tx=-W/2+2+DW/2,tz=-D/2+2+DD/2;ishiBox(L,{x:tx,z:tz,y:IH,W:DW,D:DD});tenshu2(L,r,{x:tx,z:tz,y:2*IH,n,black});
 // 櫓門と石段と高麗門
 L.push({key:'ck_jp_ishidan',x:0,y:0,z:D/2-8,ry:0},{key:'ck_jp_ymon_frame',x:0,y:0,z:D/2-4,ry:0},{key:'ck_jp_koraimon',x:0,y:0,z:D/2+5.5,ry:0});
 tamon(L,{x:0,z:D/2-4,y:IH,black});
 // 角の二重櫓
 const yc=[[1,1],[1,-1],[-1,1]];
 const occ=[[-6,6,D/2-8,D/2+1],[tx-DW/2,tx+DW/2,tz-DD/2,tz+DD/2]];
 for(const [sx,sz,sk] of yc){if(sk)continue;const x=sx*(W/2-5.8),z=sz*(D/2-5.8);yagura(L,r,{x,z,y:IH,black,chidori:r()<.6,a:sz>0?0:PI});occ.push([x-5,x+5,z-5,z+5])}
 // 縁の土塀(石垣の上の縁から1m内)
 const e=1.0;dobeiRun(L,r,{x0:-W/2+e,z0:D/2-e,x1:W/2-e,z1:D/2-e,y:IH,occ});dobeiRun(L,r,{x0:W/2-e,z0:-D/2+e,x1:-W/2+e,z1:-D/2+e,y:IH,occ});
 dobeiRun(L,r,{x0:W/2-e,z0:D/2-e,x1:W/2-e,z1:-D/2+e,y:IH,occ});dobeiRun(L,r,{x0:-W/2+e,z0:-D/2+e,x1:-W/2+e,z1:D/2-e,y:IH,occ});
 // 御殿(多聞櫓の形で代わりに)
 if(r()<.8)tamon(L,{x:n===5?12.5:9,z:0,y:IH,black:false});
 return{L,size:{w:W+12,d:D+20,h:2*IH+n*JH+7}}});
// 本丸の上の砂利(44×36m の石垣の天端の内、表の切れ目の通り道を空ける)
part('ck_jp_gravel_a','本丸の砂利の地面','本丸(44×36m)の石垣の上の砂利の地面。表の真ん中の通り道(幅8m・奥行き8m)を空ける',MP,B=>{const W=22-2,D=18-2,zg=18-8;
 quad(B,'gravel',[-W,0,-D],[W,0,-D],[W,0,zg],[-W,0,zg],[0,-3,0]);quad(B,'gravel',[-W,0,zg],[-4,0,zg],[-4,0,D],[-W,0,D],[0,-3,zg]);quad(B,'gravel',[4,0,zg],[W,0,zg],[W,0,D],[4,0,D],[0,-3,zg])});

// 中国の城門: 城台(幅24m)と二重の城楼、両脇に城壁4間ずつと端
addHouse('cb_cn_gate','城門(中国・部品で組む)','煉瓦の城台(幅24m・高さ12m・アーチのトンネル)の上に二重の城楼(赤い柱・彩色の梁・腰の屋根・歇山の屋根)。両脇に城壁(高さ12m・上の幅12m・垛口)4間ずつ',r=>{
 const L=[],k=4+Math.floor(r()*3);L.push({key:'ck_cn_gate_base',x:0,y:0,z:0,ry:0});
 const py=CH,pz=-5.5;L.push({key:'ck_cn_pav_lower',x:0,y:py,z:pz,ry:0},{key:'ck_cn_pav_skirt',x:0,y:py+5.6,z:pz,ry:0},{key:'ck_cn_pav_upper',x:0,y:py+5.6,z:pz,ry:0},{key:'ck_cn_pav_roof',x:0,y:py+5.6+4.8,z:pz,ry:0});
 for(const s of[1,-1]){for(let i=0;i<k;i++)L.push({key:'ck_cn_wall',x:s*(14+4*i),y:0,z:0,ry:0});L.push({key:'ck_cn_wall_end',x:s*(12+4*k),y:0,z:0,ry:0})}
 return{L,size:{w:2*(12+4*k)+4,d:CW+CB*2+6,h:CH+16}}});
// 中国の城壁の区切り: 城壁の一間を並べ、真ん中に馬面(その所の3間は胸壁なし)
addHouse('cb_cn_wall','城壁と馬面(中国・部品で組む)','煉瓦の城壁(高さ12m・上の幅12m・垛口と女墙)を一間4mで並べ、真ん中に外へ8m出る馬面。両端に城壁の端',r=>{
 const L=[],h=5+Math.floor(r()*3);for(let i=-h;i<=h;i++){const x=4*i,np=Math.abs(x)<=4;L.push({key:np?'ck_cn_wall_np':'ck_cn_wall',x,y:0,z:0,ry:0})}
 L.push({key:'ck_cn_mamian',x:0,y:0,z:0,ry:0});for(const s of[1,-1])L.push({key:'ck_cn_wall_end',x:s*(4*h+2),y:0,z:0,ry:0});
 return{L,size:{w:8*h+8,d:CW+CB+8+CB+4,h:CH+3}}});
// 朝鮮の城門: 虹霓門の台と一重の門楼、両脇に城壁
addHouse('cb_kr_gate','城門(朝鮮・部品で組む)','花崗岩の虹霓門の台(幅16m・高さ6m・半円のアーチ)の上に一重の門楼(赤い柱・丹青の梁・八作の屋根)。両脇に花崗岩の城壁(女墻つき)と内の土の坂',r=>{
 const L=[],k=3+Math.floor(r()*3);L.push({key:'ck_kr_gate_base',x:0,y:0,z:0,ry:0});
 L.push({key:'ck_kr_pav',x:0,y:KH2,z:-2.5,ry:0},{key:'ck_kr_pav_roof',x:0,y:KH2+4.65,z:-2.5,ry:0});
 for(const s of[1,-1]){for(let i=0;i<k;i++)L.push({key:'ck_kr_wall',x:s*(10+4*i),y:0,z:0,ry:0});L.push({key:'ck_kr_wall_end',x:s*(8+4*k),y:0,z:0,ry:0},{key:'ck_kr_wall_end',x:s*8,y:0,z:0,ry:0})}
 return{L,size:{w:2*(8+4*k)+4,d:KW+9+4,h:KH2+11}}});

export const CASTLE4_BUILDINGS=['cb_jp_castle','cb_jp_tenshu','cb_jp_yagura','cb_cn_gate','cb_cn_wall','cb_kr_gate'];
for(const id of CASTLE4_BUILDINGS)CASTLE_BUILDINGS.push(id);
