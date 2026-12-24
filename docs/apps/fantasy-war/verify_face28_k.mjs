// 川と木 正式検査 K1〜K9(2026-12-23)。木の配置を形に起こして parts_check.js に通す。
import {Tree,TREE_SPECIES} from './tree_class.js';
import {riverSectionDelta,riverScale} from './face28_river.js';
import {checkHouse} from './parts_check.js';
import {MATERIALS} from './parts_common.js';
function box(cx,cy,cz,sx,sy,sz){const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz-sz/2,z1=cz+sz/2;
 const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
 const f=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[2,6,7],[2,7,3],[0,3,7],[0,7,4],[1,5,6],[1,6,2]];
 return f.flatMap(t=>t.flatMap(i=>v[i]));}
function geoOf(tree){const g={};for(const p of tree.placements()){
 let a; if(p.kind==='trunk_seg'){const h=p.to[1]-p.at[1];a=box((p.at[0]+p.to[0])/2,p.at[1]+h/2,0,p.r*2,h,p.r*2);}
 else if(p.kind==='branch'){a=box(p.at[0],p.at[1],p.at[2],p.len*.3,p.len*.5,p.len*.3);}
 else a=box(p.at[0],Math.max(p.at[1],(p.size?p.size[1]:.2)/2),p.at[2],...(p.size||[.3,.2,.3]));
 (g[p.mat]=g[p.mat]||[]).push(...a);}return{g};}
const rec={model:{photos:['face28_k8_record.md'],checked:'2026-12-23 写真と並べ比べ(記録 face28_k8_record.md)'}};
let ng=0;const rows=[];
for(const sp of TREE_SPECIES)for(const age of ['sapling','young','mature','old']){
 const t=new Tree({seed:42,species:sp,age});const geo=()=>geoOf(t);
 const r=checkHouse([{key:'tree',x:0,y:0,z:0,ry:0}],geo,MATERIALS,rec);
 const bad=r.res.filter(x=>x.lvl==='ng');ng+=bad.length;
 rows.push([sp,age,t.height.toFixed(1),r.tris,bad.map(b=>b.k+':'+b.msg).join(' / ')||'合格']);
 console.log(sp,age,'高さ'+t.height.toFixed(1)+'m','三角形'+r.tris,bad.length?bad.map(b=>b.k+' '+b.msg).join(' | '):'K1〜K9合格');
}
for(const q of [10,100,1000]){const s=riverScale(q);
 console.log('川 q='+q,'幅'+s.w.toFixed(0)+'m 堤防+'+s.leveeH.toFixed(2)+' 後背-'+s.backLow.toFixed(2)+' 段丘+'+s.terraceH.toFixed(2)+' 深さ'+s.depth.toFixed(2));}
console.log(ng?'不合格 '+ng+'件':'全て合格');
process.exit(ng?1:0);
