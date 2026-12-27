// 城の部品キット 第8便(12-28・項目 c-castle。ハブの記録では第9便)。仕様 parts_spec.html 0-16-9。
// 12-28 ユーザー「城の部品を大幅に増やすを今のハブで行なって」。インドネシア(文化 id)の城は、族(東)に似合う建物も城壁も無く、
// 城の囲いでは西の石の城壁を塗った物しか立たなかった。ジャワの王宮(クラトン)とマジャパヒトの赤煉瓦の造りから、城壁・門・塔・広間を足す。
//   ・赤煉瓦の城壁(一間)と端 … 腰の帯・笠石・小さな飾りの列。高さ3.6m・厚さ0.9m(王宮の囲いの塀の高さ)
//   ・割れ門(チャンディ・ブンタル) … 段々にすぼまる煉瓦の塔を真ん中で割った形の2つが、通り道をはさんで向き合う(高さ9m)
//   ・屋根門(パドゥラクサ) … 戸口を持つ1つの煉瓦の塔の門で、上が段々にすぼまる(高さ10.5m)
//   ・段屋根の塔(メル) … 煉瓦の台の上の木の胴に、黒いシュロ葺きの四角い屋根を3重か5重に重ねる
//   ・大広間(プンドポ) … 壁の無い柱の広間。屋根はジョグロ(下はゆるい寄棟、真ん中だけ高く立ち上がる)。素焼きの瓦
// 寸法は私の見立て(本物の手本の数字は、この環境から写真のサイトが開けないので確かめていない)。約束は第1便と同じ: 単位m・+Y が上・表は +Z。
import {CK,CASTLE_BUILDINGS} from './castle_parts1.js';
import {box,rod,plate,X,Y,part,addHouse} from './fantasy_kit1.js';
const {PI,quad}=CK;
const MZ='城の部品: インドネシアの城(クラトンと赤煉瓦)',BR='brick_red',BR2='brick_red|0.82',TH='thatch|0.32';
// すぼまる四角(下の半分の幅 a0・b0 → 上 a1・b1、高さ y0→y1、中心 cx,cz)の4面と、上と下の面
function frustum(B,k,cx,cz,a0,b0,a1,b1,y0,y1,{top=true,bot=false,kt=null}={}){const P=(a,b,y)=>[[cx-a,y,cz+b],[cx+a,y,cz+b],[cx+a,y,cz-b],[cx-a,y,cz-b]],L=P(a0,b0,y0),U=P(a1,b1,y1),ref=[cx,(y0+y1)/2,cz];
 for(let i=0;i<4;i++)quad(B,k,L[i],L[(i+1)%4],U[(i+1)%4],U[i],ref);if(top)quad(B,kt||k,...U,[cx,y1-1,cz]);if(bot)quad(B,kt||k,...L,[cx,y0+1,cz])}
// ---- 城壁 ----
const WH=3.6,WT=.9;
function idWall(B,len){const h=len/2;box(B,BR,len,WH,WT,0,0,-WT/2,0,'b');box(B,BR2,len+.02,.45,WT+.2,0,0,-WT/2,0,'b');// 本体と腰の帯
 box(B,BR2,len+.02,.22,WT+.3,0,WH,-WT/2,0,'b');box(B,BR,len+.02,.18,WT+.05,0,WH+.22,-WT/2,0,'b');// 笠石2段
 const n=Math.max(1,Math.round(len/1.0));for(let i=0;i<n;i++){const x=-h+len*(i+.5)/n;box(B,BR2,.34,.42,.34,x,WH+.4,-WT/2,0,'b');box(B,BR,.18,.2,.18,x,WH+.82,-WT/2,0,'b')}}// 小さな飾りの列
part('ck_id_wall','赤煉瓦の城壁(一間・インドネシア)','王宮の囲いの赤煉瓦の塀(長さ4m・高さ3.6m・厚さ0.9m)。外の面が線の上。腰の帯、2段の笠石、上に小さな飾りの列(1mおき)',MZ,B=>idWall(B,4));
part('ck_id_wall_end','赤煉瓦の城壁の端','赤煉瓦の塀の端の柱(1.2m角・高さ4.6m)と上の飾り',MZ,B=>{box(B,BR2,1.2,4.6,1.3,0,0,-WT/2,0,'b');frustum(B,BR,0,-WT/2,.5,.55,.2,.2,4.6,5.4)});
// ---- 段々にすぼまる煉瓦の塔の重ね(割れ門と屋根門の上の部分) ----
const STEPS=[[1,2.4],[.86,1.5],[.72,1.3],[.58,1.1],[.44,.9],[.3,.7],[.18,.55]];
function stepTower(B,cx,cz,hw,hd,y0,{inner=null}={}){let y=y0;for(let i=0;i<STEPS.length;i++){const [f,h]=STEPS[i],a=hw*f,b=hd*f;
  // inner: 割れた面の x(この面だけ縦にそろえる)
  let L,R;if(inner==null){L=cx-a;R=cx+a}else if(inner<cx){L=inner;R=inner+2*a}else{R=inner;L=inner-2*a}
  box(B,i%2?BR2:BR,R-L,h,2*b,(L+R)/2,y,cz,0,'b');box(B,BR2,R-L+.16,.14,2*b+.16,(L+R)/2,y+h-.14,cz,0,'b');y+=h}
 return y}
// 割れ門: 2つの半分(幅3.4m・奥行き3m)が、幅3.2m の通り道をはさむ。割れた面(通り道に向く面)は縦にそろう。前後に3段の石段
part('ck_id_bentar','割れ門(チャンディ・ブンタル)','段々にすぼまる赤煉瓦の塔を真ん中で割った形の2つが、幅3.2m の通り道をはさむ門(全体の幅10m・奥行き3m・高さ約9m)。前と後に低い石段',MZ,B=>{
 for(const s of[1,-1]){const inner=s*1.6,cx=s*(1.6+1.7);stepTower(B,cx,0,1.7,1.5,0,{inner})}
 for(const sd of[1,-1])for(let i=0;i<3;i++)box(B,BR2,3.2,.16*(3-i),.35,0,0,sd*(1.5+.175+.35*i),0,'b')});
// 屋根門: 5×4m の煉瓦の塔に戸口(幅1.6m・高さ3m)、上は段々にすぼまり、頂に飾り
part('ck_id_paduraksa','屋根門(パドゥラクサ)','戸口(幅1.6m・高さ3m)を持つ赤煉瓦の門の塔(5×4m)。戸口の上から段々にすぼまり、頂に飾り(高さ約10.5m)。両脇は塀がつく',MZ,B=>{
 for(const s of[1,-1])box(B,BR,1.7,3.4,4,s*1.65,0,0,0,'b');box(B,BR2,5.2,.5,4.2,0,3.0,0,0,'b');box(B,BR,5,.4,4,0,3.0,0,0,'b');// 柱2つと戸口の上
 quad(B,'dark',[-.8,0,-1.99],[.8,0,-1.99],[.8,3,-1.99],[-.8,3,-1.99],[0,1.5,0]);box(B,'door_wood',1.6,3,.12,0,0,0,0,'b');// 戸
 const y=stepTower(B,0,0,2.5,2,3.5);frustum(B,BR2,0,0,.25,.25,.05,.05,y,y+1)});
// ---- 段屋根の塔(メル) ----
function meru(B,n){box(B,BR,5,2,5,0,0,0,0,'b');box(B,BR2,5.3,.3,5.3,0,1.7,0,0,'b');// 煉瓦の台
 box(B,'plank_siding|0.4',3.4,2.2,3.4,0,2,0,0,'b');quad(B,'dark',[-.6,2,1.71],[.6,2,1.71],[.6,3.8,1.71],[-.6,3.8,1.71],[0,3,0]);// 木の胴と戸口
 let y=4.2,a=3.4;const da=(a-1.1)/Math.max(1,n-1);
 for(let i=0;i<n;i++){const t=.55;frustum(B,TH,0,0,a,a,a*.55,a*.55,y,y+t,{top:true,bot:true,kt:TH+'|0.8'});// 屋根の1重(上の面も閉じる)
  if(i<n-1){box(B,'plank_siding|0.35',a*.9,.45,a*.9,0,y+t,0,0,'b')}y+=t+.45;a-=da}
 rod(B,'plank_siding|0.3',[0,y-.45,0],[0,y+.9,0],.18,.18);frustum(B,'brass',0,0,.18,.18,.02,.02,y+.9,y+1.3)}
part('ck_id_meru3','段屋根の塔(メル・3重)','煉瓦の台(5m角・高さ2m)の上の木の胴に、黒いシュロ葺きの四角い屋根を3重に重ねた塔(高さ約8.5m)。頂に木の柱と真鍮の飾り',MZ,B=>meru(B,3));
part('ck_id_meru5','段屋根の塔(メル・5重)','煉瓦の台の上の木の胴に、黒いシュロ葺きの四角い屋根を5重に重ねた塔(高さ約10.5m)。屋根は上ほど小さい',MZ,B=>meru(B,5));
// ---- 大広間(プンドポ) ----
// 低い煉瓦の基壇の上に柱の列。屋根はジョグロ: 軒(半分の幅 e)からゆるい寄棟で内の四角(半分の幅 c)まで、そこから急に立ち上がって短い棟へ
function pendopo(B,W){const hw=W/2,pl=.6,H=3.2,e=hw+1.4,c=hw*.32,yE=pl+H,yC=pl+H+1.5,yR=pl+H+1.5+W*.45,rl=c*.4;
 box(B,BR,W+1,pl,W+1,0,0,0,0,'b');quad(B,'flag_rough',[-hw-.5,pl+.01,-hw-.5],[hw+.5,pl+.01,-hw-.5],[hw+.5,pl+.01,hw+.5],[-hw-.5,pl+.01,hw+.5],[0,0,0]);
 for(let i=0;i<3;i++)box(B,BR2,3,pl*(3-i)/3,.35,0,0,hw+.5+.175+.35*i,0,'b');// 前の石段
 const g=W>10?[-hw+.4,-hw/2,hw/2,hw-.4]:[-hw+.4,0,hw-.4];// 外の柱の列
 for(const x of g)for(const z of g){if(Math.abs(x)<hw-1&&Math.abs(z)<hw-1)continue;box(B,'plank_siding|0.45',.3,H,.3,x,pl,z,0,'b')}
 for(const x of[-c,c])for(const z of[-c,c])box(B,'plank_siding|0.4',.42,yC-pl,.42,x,pl,z,0,'b');// 真ん中の4本の高い柱(ソコ・グル)
 for(const s of[1,-1]){box(B,'plank_siding|0.4',W,.3,.3,0,yE-.3,s*(hw-.4),0,'');box(B,'plank_siding|0.4',.3,.3,W,s*(hw-.4),yE-.3,0,0,'')}// 外の梁
 // 下の寄棟の輪(4面): 軒 e → 内 c
 const ring=[[[-e,yE,e],[e,yE,e],[c,yC,c],[-c,yC,c]],[[e,yE,e],[e,yE,-e],[c,yC,-c],[c,yC,c]],[[e,yE,-e],[-e,yE,-e],[-c,yC,-c],[c,yC,-c]],[[-e,yE,-e],[-e,yE,e],[-c,yC,c],[-c,yC,-c]]];
 for(const q of ring){quad(B,'tile_red',...q,[0,-50,0]);quad(B,'plank|0.7',...q.map(p=>[p[0],p[1]-.12,p[2]]),[0,50,0])}
 // 上の立ち上がり(寄棟): 内の四角 c から、短い棟(x の向き ±rl)へ
 const top=[[[-c,yC,c],[c,yC,c],[rl,yR,0],[-rl,yR,0]],[[c,yC,-c],[-c,yC,-c],[-rl,yR,0],[rl,yR,0]]];for(const q of top){quad(B,'tile_red',...q,[0,yC-5,0]);quad(B,'plank|0.7',...q,[0,yC+50,0])}
 for(const s of[1,-1]){quad(B,'tile_red',[s*c,yC,c],[s*c,yC,-c],[s*rl,yR,0],[s*rl,yR,0],[0,yC-5,0])}
 rod(B,'tile_red|0.6',[-rl-.3,yR+.1,0],[rl+.3,yR+.1,0],.35,.3);for(const s of[1,-1])frustum(B,'tile_red|0.6',s*(rl+.3),0,.22,.22,.05,.05,yR+.1,yR+.7);// 棟と両端の飾り
 for(const [sx,sz] of[[1,1],[1,-1],[-1,1],[-1,-1]])rod(B,'tile_red|0.55',[sx*e,yE+.08,sz*e],[sx*c,yC+.08,sz*c],.22,.18)}// 隅棟
part('ck_id_pendopo16','大広間(プンドポ・16m角)','壁の無い柱の大広間(16m角)。低い煉瓦の基壇、外の柱の列と真ん中の高い柱4本、ジョグロの屋根(下はゆるい寄棟・真ん中が高く立ち上がる)、素焼きの瓦と棟の飾り',MZ,B=>pendopo(B,16));
part('ck_id_pendopo8','小さな広間(バレ・8m角)','壁の無い柱の小さな広間(8m角)。低い煉瓦の基壇、柱の列、ジョグロの屋根',MZ,B=>pendopo(B,8));

// ==================== 組む建物 ====================
const kk=(key,x,y,z,ry=0)=>({key,x,y,z,ry});
addHouse('cb_id_keep','インドネシアの王宮の大広間(部品で組む)','大広間(プンドポ・16m角・ジョグロの屋根)の奥に段屋根の塔(メル・5重か3重)。王宮(クラトン)の真ん中の広間の考え',r=>{
 const L=[kk('ck_id_pendopo16',0,0,3)],m=r()<.6?'ck_id_meru5':'ck_id_meru3';L.push(kk(m,0,0,-11.5));if(r()<.5)for(const s of[1,-1])L.push(kk('ck_id_meru3',s*7.5,0,-11.5));
 return{L,size:{w:24,d:32,h:14}}});
addHouse('cb_id_meru','インドネシアの城の段屋根の塔(部品で組む)','煉瓦の台の上の段屋根の塔(メル・5重か3重)',r=>({L:[kk(r()<.5?'ck_id_meru5':'ck_id_meru3',0,0,0)],size:{w:7,d:7,h:12}}));
addHouse('cb_id_bale','インドネシアの城の小さな広間(部品で組む)','壁の無い柱の小さな広間(バレ・8m角・ジョグロの屋根)',r=>({L:[kk('ck_id_pendopo8',0,0,0)],size:{w:12,d:12,h:9}}));
addHouse('cb_id_gate','インドネシアの城の門(部品で組む)','割れ門(チャンディ・ブンタル)か屋根門(パドゥラクサ)の両脇に、赤煉瓦の塀を3〜4間ずつと端の柱',r=>{
 const L=[],bentar=r()<.6,g=bentar?5:2.5,k=3+Math.floor(r()*2);L.push(kk(bentar?'ck_id_bentar':'ck_id_paduraksa',0,0,bentar?-WT/2:-2));
 for(const s of[1,-1]){for(let i=0;i<k;i++)L.push(kk('ck_id_wall',s*(g+2+4*i),0,0));L.push(kk('ck_id_wall_end',s*(g+4*k),0,0))}
 return{L,size:{w:2*(g+4*k)+4,d:8,h:12}}});
addHouse('cb_id_wall','インドネシアの城の塀(部品で組む)','赤煉瓦の塀の一間を6〜9つと、両端の柱',r=>{const L=[],k=6+Math.floor(r()*4);for(let i=0;i<k;i++)L.push(kk('ck_id_wall',-2*k+2+4*i,0,0));for(const s of[1,-1])L.push(kk('ck_id_wall_end',s*2*k,0,0));return{L,size:{w:4*k+4,d:4,h:6}}});
export const CASTLE8_BUILDINGS=['cb_id_keep','cb_id_meru','cb_id_bale','cb_id_gate','cb_id_wall'];
for(const id of CASTLE8_BUILDINGS)CASTLE_BUILDINGS.push(id);
