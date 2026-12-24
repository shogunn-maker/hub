// 城の部品キット 第7便(12-22・項目 c-castle。ハブの記録では第8便)。仕様 parts_spec.html 0-16-8。
// 城の囲い(0-16-6)で、中東・土の砦・インド・ヒマラヤ・中国・朝鮮の郭には、天守と郭の中の建物の候補が無かった(族の外からは持ってこないため)。
// その6つの文化に、天守1つずつと郭の中の建物を足す。今ある部品(城楼・門楼・塔・クッバ・回廊・池・宮殿の胴・チャトリ・ジャロカ・ウツェ・棟)を組み、
// 足りない物だけ部品を足す: 台基(中国・朝鮮)・主塔(中東)・土の倉(土の砦)・基壇(インド)。
// 本物の手本の考え: 中国=城の中の主殿は台基の上の重檐の殿/朝鮮=山城の将台(指揮の楼閣)/中東=アルカサバの主塔(トレ・デル・オメナヘ)と中庭/
// 土の砦=カスバの主殿(ティグレムト)と穀物の倉/インド=城の宮殿(マハル)と庭の小亭(バラダリ)/ヒマラヤ=ゾンの中央の塔(ウツェ)と僧房。
// 約束は第1便と同じ: 単位m・+Y が上・表は +Z・外から見える面だけ。材料キーはじかに書く(文化の切り替えは掛からない)。
import {CK,CASTLE_BUILDINGS} from './castle_parts1.js';
import {box,rod,plate,X,Y,part,addHouse} from './fantasy_kit1.js';
import {H5} from './castle_parts5.js';
const {PI,F,P,FZ,quad,fill,side,PH}=CK;
const {pointPts,sqBody,sqFloor,sqCrown}=H5;
const MY='城の部品: 郭の中の建物(東アジア・中東・南アジア)';
// 石の台(幅 w・奥行き d・高さ h)。表(+Z)の真ん中に石段(幅 sw)、上の縁に低い手すり(rail)
function tai(B,{w,d,h,k,top,sw=4,rail=null,trim=null}){box(B,k,w,h,d,0,0,0,0,'b');quad(B,top,[-w/2,h+.01,-d/2],[w/2,h+.01,-d/2],[w/2,h+.01,d/2],[-w/2,h+.01,d/2],[0,h-1,0]);
 if(trim)box(B,trim,w+.08,.22,d+.08,0,h-.22,0,0,'b');
 const n=Math.max(2,Math.round(h/.25)),st=h/n,run=.32;for(let i=0;i<n;i++)box(B,k+'|0.9',sw,st*(i+1),run,0,0,d/2+run*(n-i-.5),0,'b');// 石段(下ほど前)
 for(const s of[1,-1])box(B,k+'|0.85',.5,h+.05,run*n,s*(sw/2+.25),0,d/2+run*n/2,0,'b');// 石段の脇の袖
 if(rail){const y=h,hh=.75,t=.18;const seg=[[-w/2,-d/2,w/2,-d/2],[w/2,-d/2,w/2,d/2],[-w/2,-d/2,-w/2,d/2],[-w/2,d/2,-sw/2-.5,d/2],[sw/2+.5,d/2,w/2,d/2]];
  for(const [x0,z0,x1,z1] of seg){const L=Math.hypot(x1-x0,z1-z0),a=Math.atan2(x1-x0,z1-z0)-PI/2,cx=(x0+x1)/2,cz=(z0+z1)/2,ix=-Math.sign(cx)*(Math.abs(x1-x0)<.01?t/2:0),iz=-Math.sign(cz)*(Math.abs(z1-z0)<.01?t/2:0);
   const n2=Math.max(1,Math.round(L/1.6));for(let j=0;j<=n2;j++){const q=j/n2;box(B,rail,t,hh,t,x0+(x1-x0)*q+ix,y,z0+(z1-z0)*q+iz,0,'b');// 柱と、柱の間ごとの笠木(石の欄干は柱の間ごとの板石)
    if(j<n2){const q2=(j+.5)/n2;box(B,rail,L/n2+.02,.12,t+.06,x0+(x1-x0)*q2+ix,y+hh-.12,z0+(z1-z0)*q2+iz,a,'')}}}}}
part('ck_cn_tai','台基(中国・主殿)','主殿の石の台基(24×14m・高さ2.2m)。表の真ん中に石段(幅4m)と袖、上は灰色の石畳、縁に白い石の欄干(高さ0.75m)',MY,B=>tai(B,{w:24,d:14,h:2.2,k:'granite',top:'flag_grey',sw:4,rail:'marble',trim:'granite|0.8'}));
part('ck_cn_jie','台基(中国・廂房)','廂房の低い台基(18×9m・高さ0.9m)。表の真ん中に石段(幅3m)、上は灰色の石畳',MY,B=>tai(B,{w:18,d:9,h:.9,k:'granite',top:'flag_grey',sw:3}));
part('ck_kr_tai','月台(朝鮮・将台)','将台の花崗岩の月台(16×10m・高さ1.6m)。表の真ん中に石段(幅3.4m)と袖、上は平石、縁に低い石の欄干',MY,B=>tai(B,{w:16,d:10,h:1.6,k:'granite',top:'flag_rough',sw:3.4,rail:'granite|0.85'}));
part('ck_kr_jie','基壇(朝鮮・殿閣)','殿閣の低い花崗岩の基壇(15×9m・高さ0.7m)。表の真ん中に石段(幅3m)、上は平石',MY,B=>tai(B,{w:15,d:9,h:.7,k:'granite',top:'flag_rough',sw:3}));
part('ck_in_plinth','基壇(インド・宮殿)','宮殿の砂岩の基壇(24×14m・高さ1.2m)。表の真ん中に石段(幅5m)、上は大理石の床、上の縁に砂岩の帯',MY,B=>tai(B,{w:24,d:14,h:1.2,k:'sandstone',top:'marble',sw:5,trim:'sandstone|0.8'}));
part('ck_in_plinth_s','基壇(インド・小亭)','小亭の砂岩の基壇(13×13m・高さ1m)。表の真ん中に石段(幅3m)、上は大理石の床',MY,B=>tai(B,{w:13,d:13,h:1,k:'sandstone',top:'marble',sw:3}));
// 主塔(トレ・デル・オメナヘ): 12m角・高さ21m の版築の塔。型枠の筋、下は細い狭間、上の2段に馬蹄形の窓の対、上に煉瓦の飾り帯と尖った胸壁(1辺5つ)。表に地面から2段目の高さの戸口
part('ck_me_homenaje','主塔(イスラームの城)','版築の主塔(12m角・高さ21m)。型枠の筋、下に細い狭間、上の2段に馬蹄形の窓の対、表の高い戸口、上に煉瓦の飾り帯と尖った胸壁',MY,B=>{const hs=6,H=21;
 const hw=(u,v)=>({u0:u-.55,u1:u+.55,v0:v,vs:v+1.5,a:'r'});
 sqBody(B,'tapial_layers',hs,0,H,i=>{const L=[{u0:-.15,u1:.15,v0:4,v1:5.4},hw(-1.4,12),hw(1.4,12),hw(-1.4,16.5),hw(1.4,16.5)];if(i===0)L[0]={u0:-.9,u1:.9,v0:6,vs:8.4,a:'r',door:true};return L},.6);
 fill(B,'door_wood',side(hs,0),{u0:-.9,u1:.9,v0:6,vs:8.4,a:'r'},-.55);
 for(let i=0;i<4;i++){const c=P(side(hs,i),0,0,.06);box(B,'brick_small',2*hs+.12,.55,.12,c[0],H-.85,c[2],i%2?PI/2:0,'');box(B,'brick_small',2*hs+.12,.3,.12,c[0],11.2,c[2],i%2?PI/2:0,'')}
 sqFloor(B,'tapial_layers|0.72',hs,H);sqCrown(B,'tapial_layers',hs,H,1,.6,5,pointPts(1.2,1.5))});
// 土の倉(穀物の倉・アガディール): 12×8m の日干し煉瓦の箱(高さ6m・上0.4m すぼまる)。小さな四角い口と木の梁の頭の列、上に丸い胸壁の帯
function taperBox(B,k,hx0,hz0,hx1,hz1,y0,y1){const NS=[[0,0,1],[1,0,0],[0,0,-1],[-1,0,0]],US=[[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]];
 for(let i=0;i<4;i++){const n=NS[i],u=US[i],d0=i%2?hx0:hz0,d1=i%2?hx1:hz1,l0=i%2?hz0:hx0,l1=i%2?hz1:hx1,p=(d,l,y)=>[n[0]*d+u[0]*l,y,n[2]*d+u[2]*l];
  quad(B,k,p(d0,-l0,y0),p(d0,l0,y0),p(d1,l1,y1),p(d1,-l1,y1),[0,(y0+y1)/2,0])}
 quad(B,k+'|0.72',[-hx1,y1,-hz1],[hx1,y1,-hz1],[hx1,y1,hz1],[-hx1,y1,hz1],[0,y1-1,0])}
part('ck_mea_house','土の倉(土の砦)','日干し煉瓦の穀物の倉(下12×8m・高さ6m・上は0.4mすぼまる)。小さな四角い口が2段、木の梁の頭の列、上に丸い胸壁の帯と表の戸口',MY,B=>{const hx0=6,hz0=4,hx1=5.6,hz1=3.6,H=6,s=(hx0-hx1)/H;
 taperBox(B,'mud',hx0,hz0,hx1,hz1,0,H);
 const zAt=y=>hz0-(hz0-hz1)*y/H,xAt=y=>hx0-(hx0-hx1)*y/H;
 for(const y of[2.2,4.2])for(const u of[-4,-2,0,2,4]){if(y<3&&u===0)continue;const z=zAt(y+.25)+.02;quad(B,'dark',[u-.22,y,z],[u+.22,y,z],[u+.22,y+.5,z],[u-.22,y+.5,z],[u,y,z-1])}
 const z0=zAt(1)+.03;quad(B,'door_wood',[-.7,0,hz0+.02],[.7,0,hz0+.02],[.7,2,zAt(2)+.02],[-.7,2,zAt(2)+.02],[0,1,0]);
 for(let u=-5;u<=5.01;u+=1.25)rod(B,'timber',[u,H-1,zAt(H-1)-.2],[u,H-1,zAt(H-1)+.45],.16,.16);// 梁の頭(表)
 for(const sx of[1,-1])for(let w=-3;w<=3.01;w+=1.5)rod(B,'timber',[sx*(xAt(H-1)-.2),H-1,w],[sx*(xAt(H-1)+.45),H-1,w],.16,.16);
 for(let i=0;i<4;i++){const hl=i%2?hz1:hx1,d=i%2?hx1:hz1,a=[0,PI/2,PI,-PI/2][i],c=[Math.sin(a)*(d-.25),Math.cos(a)*(d-.25)];
  box(B,'mud|0.95',2*hl,.7,.5,c[0],H,c[1],a,'b');const n=Math.round(2*hl/1.5);for(let j=0;j<n;j++){const t=-hl+(2*hl/n)*(j+.5),x=c[0]+Math.cos(a)*t,z=c[1]-Math.sin(a)*t;box(B,'mud|0.95',.6,.45,.5,x,H+.7,z,a,'b')}}});

// ==================== 組む建物 ====================
const kk=(key,x,y,z,ry=0)=>({key,x,y,z,ry});
// 天守(郭の主の建物)
addHouse('cb_cn_keep','中国の城の主殿(部品で組む)','台基(24×14m・高さ2.2m・欄干)の上に、城楼の下の重(19.6×10.6m)・腰の屋根・上の重・歇山の屋根',r=>{
 const L=[kk('ck_cn_tai',0,0,0),kk('ck_cn_pav_lower',0,2.2,0),kk('ck_cn_pav_skirt',0,7.8,0),kk('ck_cn_pav_upper',0,7.8,0),kk('ck_cn_pav_roof',0,12.6,0)];
 return{L,size:{w:26,d:18,h:18}}});
addHouse('cb_kr_keep','朝鮮の城の将台(部品で組む)','花崗岩の月台(16×10m・高さ1.6m・欄干)の上に、門楼(13×7m)と八作の屋根。山城の指揮の楼閣',r=>{
 const L=[kk('ck_kr_tai',0,0,0),kk('ck_kr_pav',0,1.6,0),kk('ck_kr_pav_roof',0,6.25,0)];
 return{L,size:{w:18,d:14,h:12}}});
addHouse('cb_me_keep','イスラームの城の主塔(部品で組む)','版築の主塔(12m角・高さ21m・尖った胸壁)の脇に、白いクッバ(丸屋根の部屋)。アルカサバの主塔(トレ・デル・オメナヘ)の考え',r=>{
 const s=r()<.5?1:-1,L=[kk('ck_me_homenaje',0,0,0),kk('ck_me_qubba',s*9.6,0,2.2),kk('ck_me_dome',s*9.6,7.4,2.2)];
 return{L,size:{w:26,d:14,h:24}}});
addHouse('cb_mea_keep','カスバの主殿(部品で組む)','日干し煉瓦の主殿(下16×12m)の奥の2つの角に四角い塔、半分はもう1つ表の角にも塔。土の砦の主殿(ティグレムト)の考え',r=>{
 const L=[kk('ck_mea_keep',0,0,0)];for(const sx of[1,-1])L.push(kk('ck_mea_tower_sq',sx*8,0,-6));if(r()<.5)L.push(kk('ck_mea_tower_sq',(r()<.5?1:-1)*8,0,6));
 return{L,size:{w:26,d:22,h:17}}});
addHouse('cb_in_keep','インドの城の宮殿(部品で組む)','砂岩の基壇(24×14m・高さ1.2m)の上に宮殿の胴(20×10m)、表にジャロカ(張り出し窓)、屋上の角にチャトリ(2つか4つ)',r=>{
 const L=[kk('ck_in_plinth',0,0,0),kk('ck_in_palace',0,1.2,0)];for(const x of[-6,0,6])L.push(kk('ck_in_jharokha',x,7.2,5));
 const four=r()<.5;for(const [x,z] of four?[[-8,-3],[8,-3],[-8,3],[8,3]]:[[-8,-3],[8,-3]])L.push(kk('ck_in_chhatri',x,11.2,z));
 return{L,size:{w:26,d:18,h:18}}});
addHouse('cb_hm_keep','ヒマラヤの城の中央の塔(部品で組む)','白い漆喰の中央の塔(ウツェ・下10m角・高さ16m)の上に浮いた屋根と金の頂の飾り。ゾンの中庭の真ん中に立つ塔の考え',r=>{
 const L=[kk('ck_hm_utse',0,0,0),kk('ck_hm_roof',0,16,0)];return{L,size:{w:12,d:12,h:23}}});
// 郭の中の建物
addHouse('cb_cn_side','中国の城の廂房(部品で組む)','低い台基(18×9m)の上に、城楼の上の重(16.2×7.2m)と歇山の屋根の一重の殿',r=>({L:[kk('ck_cn_jie',0,0,0),kk('ck_cn_pav_upper',0,.9,0),kk('ck_cn_pav_roof',0,5.7,0)],size:{w:20,d:12,h:11}}));
addHouse('cb_kr_side','朝鮮の城の殿閣(部品で組む)','低い花崗岩の基壇(15×9m)の上に、門楼(13×7m)と八作の屋根の殿閣',r=>({L:[kk('ck_kr_jie',0,0,0),kk('ck_kr_pav',0,.7,0),kk('ck_kr_pav_roof',0,5.35,0)],size:{w:17,d:12,h:11}}));
addHouse('cb_me_court','イスラームの城の中庭(部品で組む)','長い池(16×4m)の両脇に向かい合う回廊2つ。アルカサバの宮殿の中庭の考え',r=>({L:[kk('ck_me_pool',0,0,0),kk('ck_me_portico',0,0,-5),kk('ck_me_portico',0,0,5,PI)],size:{w:18,d:14,h:7}}));
addHouse('cb_me_qubba','イスラームの城のクッバ(部品で組む)','白い漆喰の丸屋根の部屋(7m角)と白い丸屋根',r=>({L:[kk('ck_me_qubba',0,0,0),kk('ck_me_dome',0,7.4,0)],size:{w:8,d:8,h:11}}));
addHouse('cb_mea_store','土の砦の倉(部品で組む)','日干し煉瓦の穀物の倉(12×8m・高さ6m)。小さな口の列と木の梁の頭、丸い胸壁',r=>({L:[kk('ck_mea_house',0,0,0)],size:{w:13,d:10,h:8}}));
addHouse('cb_in_baradari','インドの城の小亭(部品で組む)','砂岩の基壇(13×13m)の四隅にチャトリ(柱と丸屋根の小亭)4つ。庭の小亭(バラダリ)の考え',r=>{
 const L=[kk('ck_in_plinth_s',0,0,0)];for(const [x,z] of[[-3.6,-3.6],[3.6,-3.6],[-3.6,3.6],[3.6,3.6]])L.push(kk('ck_in_chhatri',x,1,z));return{L,size:{w:14,d:16,h:8}}});
addHouse('cb_hm_lhakhang','ヒマラヤの城の僧房(部品で組む)','白い棟(16×12m・高さ12m)の屋上の表の角に金の頂の飾り2つ。ゾンの僧房の考え',r=>({L:[kk('ck_hm_block',0,0,0),kk('ck_hm_gyaltsen',-6.5,12.6,4.5),kk('ck_hm_gyaltsen',6.5,12.6,4.5)],size:{w:18,d:14,h:15}}));
export const CASTLE7_BUILDINGS=['cb_cn_keep','cb_kr_keep','cb_me_keep','cb_mea_keep','cb_in_keep','cb_hm_keep','cb_cn_side','cb_kr_side','cb_me_court','cb_me_qubba','cb_mea_store','cb_in_baradari','cb_hm_lhakhang'];
for(const id of CASTLE7_BUILDINGS)CASTLE_BUILDINGS.push(id);
