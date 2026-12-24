// 川の区間・岸・木をクラスとして置く検査(2026-12-23)。接地・決定的・遅延・K1〜K9(木)。
import {RiverReach,BankPart,gaussianUndulation} from './river_reach.js';
import {Tree,TREE_SPECIES} from './tree_class.js';
import {checkHouse} from './parts_check.js';
import {MATERIALS} from './parts_common.js';
let ng=0;const say=(ok,m)=>{console.log((ok?'合格 ':'不合格 ')+m);if(!ok)ng++};
// 遅延: 開く前は子が無い
const R=new RiverReach({seed:7,q:100});
say(R._banks===null,'開く前は岸の子が無い(詳細は見える時に作る)');
const v=R.validate();
say(v.ok,'区間の検証 '+JSON.stringify(v));
const byRole={};for(const c of R.children())byRole[c.role]=(byRole[c.role]||0)+1;
console.log('席ごとの子',byRole,'三角形',v.triangles,'bytes',v.bytes,'最大の浮き',v.maxFloat);
// 決定的: 同じ要求は同じ配置
const R2=new RiverReach({seed:7,q:100});
say(JSON.stringify(R.children().map(c=>[c.role,c.at]))===JSON.stringify(R2.children().map(c=>[c.role,c.at])),'同じ種で同じ配置');
// 閉じて開き直しても同じ
R.release();say(R._banks===null,'閉じると子を捨てる');
say(R.children().length===v.children,'開き直すと同じ数の子');
// ガウス揺らぎ: 平均と標準偏差、滑らか過ぎないこと(隣との差)
let s=0,s2=0,n=0,diff=0,dn=0;
for(let x=-120;x<=120;x+=4)for(let z=-120;z<=120;z+=4){const y=gaussianUndulation(x,z,{seed:7,sd:0.35});s+=y;s2+=y*y;n++;
  diff+=Math.abs(gaussianUndulation(x+4,z,{seed:7,sd:0.35})-y);dn++;}
const mean=s/n,sd=Math.sqrt(s2/n-mean*mean);
console.log('揺らぎ 平均'+mean.toFixed(3)+' 標準偏差'+sd.toFixed(3)+' 隣4mとの差の平均'+(diff/dn).toFixed(3));
say(Math.abs(mean)<0.15&&sd>0.15&&sd<0.7,'揺らぎが軽いアンジュレーションの範囲');
// 岸の部品: 版違いは弾く、子は遅延
let threw=false;try{new BankPart({kind:'reed',version:99})}catch{threw=true}
say(threw,'版違いの要求を弾く');
const bp=new BankPart({kind:'reed',seed:3});
say(bp._children===null&&bp.children().length>0,'岸の部品の子は開いた時に作る');
// 木 K1〜K9(既存の仕上げと同じ形)
function box(cx,cy,cz,sx,sy,sz){const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
 const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
 const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[2,6,7],[2,7,3],[0,3,7],[0,7,4],[1,5,6],[1,6,2]];
 return f.flatMap(t=>t.flatMap(i=>v[i]));}
const rec={model:{photos:['face28_k8_record.md'],checked:'2026-12-23 写真と並べ比べ'}};
for(const sp of TREE_SPECIES)for(const age of ['sapling','young','mature','old']){
 const t=new Tree({seed:42,species:sp,age});
 const geo=()=>{const g={};for(const p of t.placements()){let a;
   if(p.kind==='trunk_seg'){const h=p.to[1]-p.at[1];a=box((p.at[0]+p.to[0])/2,p.at[1]+h/2,0,p.r*2,h,p.r*2)}
   else if(p.kind==='branch')a=box(p.at[0],p.at[1],p.at[2],p.len*.3,p.len*.5,p.len*.3);
   else a=box(p.at[0],Math.max(p.at[1],(p.size?p.size[1]:.2)/2),p.at[2],...(p.size||[.3,.2,.3]));
   (g[p.mat]=g[p.mat]||[]).push(...a)}return{g}};
 const r=checkHouse([{key:'tree',x:0,y:0,z:0,ry:0}],geo,MATERIALS,rec);
 const bad=r.res.filter(x=>x.lvl==='ng');
 say(!bad.length,`木 ${sp} ${age} K1〜K9`+(bad.length?' '+bad.map(b=>b.k).join(','):''));
}
console.log(ng?'不合格 '+ng+'件':'全て合格');
process.exit(ng?1:0);
