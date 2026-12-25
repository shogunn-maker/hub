// 川の区間が世界の川を読んでいるかの検査(river_reach.js 第2版・face28_river.js 版2)。2026-12-25。
// 相手=種36の切り出し4か所(平野・丘・山地・乾いた土地)。使い方: node verify_river_reach.mjs [--out 結果のjson]
import {readFileSync,writeFileSync} from 'node:fs';
import {MapData} from './face_class.js';
import {FaceGround} from './face_ground.js';
import {WorldRiver,RiverReach,BankPart,REACH_M} from './river_reach.js';
import {riverScale,riverSectionDelta} from './face28_river.js';
let ng=0;const say=(ok,m)=>{console.log((ok?'合格 ':'不合格 ')+m);if(!ok)ng++},pct=(a,b)=>(100*a/b).toFixed(1)+'%',OUT={};
const load=f=>{const s=JSON.parse(readFileSync(new URL('shows/data/'+f+'.json',import.meta.url))),w=s['世界'];return new FaceGround(new MapData(s['地面'],{seed:w['種'],W:w.W,H:w.H}))};
const inner=(g,l,k=3)=>{const M=g.map;return l.r>=M.r0+k&&l.r<M.r0+M.n-k&&l.c>=M.c0+k&&l.c<M.c0+M.n-k};
// 1 断面: 土手の高さは川幅とともに必ず増える・途切れない・平らな所の順(土手>氾濫原>後背)
{let bad=0,p=-1;for(let w=1;w<=320;w+=.5){const h=riverScale(w*w/9,w).leveeH;if(h<p-1e-12)bad++;p=h}say(!bad,'土手の高さは、幅1〜320mで一度も下がらない');
 let mx=0;for(const w of [5,19,60,195])for(const side of [-1,0,1])for(const cu of [0,.1/w,.4/w])for(const open of [0,.5,1]){const f=d=>riverSectionDelta({d,side,w,q:w*w/9,curvature:cu,open}),st=w/2000;for(let d=0;d<w*9;d+=st)mx=Math.max(mx,Math.abs(f(d+st)-f(d))/riverScale(w*w/9,w).depth)}
 say(mx<.02,'断面に段差が無い(幅の2000分の1ごとの高さの差は、深さの'+(mx*100).toFixed(2)+'%まで)');
 say(Math.abs(riverSectionDelta({d:4,side:1,w:19})-riverSectionDelta({d:4,side:-1,w:19}))<1e-12,'まっすぐな所は左右が同じ形')}
let lines=0,devW=0,pts=0,inCh=0,tight=0,corners=0,rise=[],kids=0,flo=-1e9,wrong=0,mean=0,seam=0,zoneNG=0,vals=0;
for(const f of ['far_heiya','far_oka','far_yama','far_kawaki']){const g=load(f),R=new WorldRiver(g);
 for(let i=0;i<R.lines.length;i++){const l=R.lines[i];if(!inner(g,l))continue;lines++;const F=R.fine(i);
  for(let j=0;j<F.n;j+=4){const[X,Y]=R.toWorld(F,F.x[j],F.z[j]),d=g.riverAt(X,Y)[0];pts++;devW=Math.max(devW,d/F.w);if(d<=F.w/2)inCh++;corners++;if(Math.abs(F.k[j])*F.w*2.5>1)tight++}
  let lo=1e9,up=0;for(const h of F.floor){up=Math.max(up,h-lo);lo=Math.min(lo,h)}rise.push(up);
  // 線のつなぎ目: 下流の線の始まりと同じ場所・同じ幅
  const d=R.down[i];if(d>=0&&R.up[d]===i){const G=R.fine(d),a=R.toWorld(F,F.x[F.n-1],F.z[F.n-1]),b=R.toWorld(G,G.x[0],G.z[0]);seam=Math.max(seam,g.distM(...a,...b)/F.w)}
 }
 // 置いた物: 幅の違う6本を選び、2区間ずつ開く
 const pick=R.lines.map((l,i)=>[l.w,i]).filter(a=>inner(g,R.lines[a[1]])).sort((a,b)=>a[0]-b[0]),six=[0,1,2,3,4,5].map(k=>pick[Math.floor(k*(pick.length-1)/5)][1]);
 for(const i of new Set(six))for(const no of [9,30]){const l=R.lines[i],Q=R.reach(l.r,l.c,no);for(const c of Q.children()){kids++;const foot=c.part.scale||.5;
   for(const[p,q]of[[0,0],[1,0],[-1,0],[0,1],[0,-1]])flo=Math.max(flo,c.at[1]-R.heightAt(c.X+p*foot/Q.F.kx,c.Y+q*foot/Q.F.kz));
   if(R.zone(c.X,c.Y)!==c.role)zoneNG++;const n=R.near(c.X,c.Y)[0];if(R.heightAt(c.X,c.Y)<R.waterLevel(n.F,n.u).level&&n.x<2)wrong++}
  // 川から遠い所は FaceGround の地面そのまま
  }
 // 面の平均の高さ: 断面を足した分の、面の中の平均(面3枚・128×128点)
 for(const i of six.slice(3)){const l=R.lines[i];let s=0;const n=128;for(let a=0;a<n;a++)for(let b=0;b<n;b++)s+=R.delta(R.near(l.c+(b+.5)/n,l.r+(a+.5)/n));mean=Math.max(mean,Math.abs(s/n/n))}
}
rise.sort((a,b)=>a-b);const up=rise.filter(v=>v>.5).length;
say(devW<=.5,`川の中心は、世界の川の中にある(${lines}本・${pts}点。ずれは最大で川幅の${(devW*100).toFixed(0)}%)`);
say(seam<.02,`線と線のつなぎ目が切れない(ずれは最大で川幅の${(seam*100).toFixed(2)}%)`);
say(kids>300&&flo<=1e-9,`置いた物 ${kids}個が浮いていない(足もと5点との差の最大 ${flo.toFixed(2)}m。負=埋まっている)`);
say(!zoneNG&&!wrong,`置いた物は全部、役の合う場所にあり、水の中に無い(外れ${zoneNG}・水${wrong})`);
say(mean<.2,`面の平均の高さの変わりは最大${mean.toFixed(3)}m(線は0.2m=案)`);
// 番号と窓: 違う切り出し・違う開き方でも同じ物
{const g=load('far_heiya'),A=new WorldRiver(g),B=new WorldRiver(load('far_heiya')),l=A.lines.find(l=>l.r===411&&l.c===602),sig=R=>JSON.stringify(R.children().map(c=>[c.role,c.X,c.Y,c.at]));
 const a=A.reach(l.r,l.c,20);say(a._banks===null,'開く前は子が無い');const s=sig(a);a.need();a.release();say(a._banks===null&&sig(a)===s,'閉じて開き直しても同じ');
 const p=B.fine(B.index.get('411,602')),at=B.at(p,20.5*REACH_M),[X,Y]=B.toWorld(p,at.x,at.z),near=B.reachesNear(X,Y,600).find(q=>q.key===a.key);say(near&&sig(near)===s,'別に作った世界で、見る場所から探しても、同じ番号・同じ配置');
 // 地図データの流量を変えると、川の部品も変わる(世界を読んでいる証拠)
 const s2=load('far_heiya'),M=s2.map;M.set?.('流量',411,602,M.get('流量',411,602)*4);if(M.a['流量'][M.idx(411,602)]===g.map.get('流量',411,602))M.a['流量'][M.idx(411,602)]*=4;const w2=new WorldRiver(s2).reach(411,602,20).F.w;say(Math.abs(w2/a.F.w-2)<1e-9,`世界の流量を4倍にすると川幅が2倍になる(${a.F.w.toFixed(1)}m→${w2.toFixed(1)}m)`);
 const far=[l.pts[32][0]+.2,l.pts[32][1]+.2];say(Math.abs(A.heightAt(...far)-g.sample(...far).h)<1e-9,'川から離れた所は、世界の地面とぴったり同じ高さ')}
// 案(蛇行): 谷底から出ない
{const g=load('far_heiya'),R=new WorldRiver(g,{meander:1});let mx=0;R.lines.forEach((l,i)=>{if(!inner(g,l))return;const F=R.fine(i);for(let j=0;j<F.n;j+=4)mx=Math.max(mx,g.riverAt(...R.toWorld(F,F.x[j],F.z[j]))[0]/Math.max(2*F.w,30))});say(mx<=1,`案の蛇行は谷底の中(谷底の片側の幅の${(mx*100).toFixed(0)}%まで)`);OUT.meander=mx}
{let t=false;try{new BankPart({kind:'reed',version:99})}catch{t=true}say(t,'版違いの要求を弾く')}
console.log(`\n参考(この仕事では直していない): 谷底が下流へ向かって0.5mより上る川の線 ${up}/${lines}本。上りの真ん中の値 ${rise[lines>>1].toFixed(1)}m・最大 ${rise.at(-1).toFixed(0)}m`);
console.log(`参考: 曲がりが急すぎる(半径が川幅の2.5倍より小さい)点 ${pct(tight,corners)}(世界の線の角をそのまま使うため)`);
Object.assign(OUT,{lines,pts,inCh,devW,seam,kids,flo,mean,up,riseMid:rise[lines>>1],riseMax:rise.at(-1),tight:tight/corners,ng});
const o=process.argv.indexOf('--out');if(o>0)writeFileSync(process.argv[o+1],JSON.stringify(OUT));
console.log(ng?'不合格 '+ng+'件':'全て合格');process.exit(ng?1:0);
