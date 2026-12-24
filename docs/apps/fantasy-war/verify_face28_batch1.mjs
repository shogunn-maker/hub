// 第1便の検査。K1〜K9の考え方を川断面・木に当てた自己検査+K8実物照合の記録。
// 公開前の正式な parts_check は作業台(parts_bench.html)のタブで部品として登録後に行う。
import {riverScale,riverSectionDelta,riverZone,meanCorrection,correctedDelta,waterBandLevel,waterKey,shouldRebuildSector,sectorStamp} from './face28_river.js';
import {Tree,TREE_SPECIES} from './tree_class.js';
let fail=0; const ok=(c,m)=>{console.log((c?'OK  ':'FAIL')+' '+m); if(!c)fail++};
// 川: 堤防天端>氾濫原(0)>後背の低地、規模ごと
for(const q of [10,100,1000]){const s=riverScale(q),half=s.w/2,leveeW=Math.max(2,s.w*0.35);
  const crest=riverSectionDelta({d:half+leveeW,q}),back=riverSectionDelta({d:half+leveeW+Math.max(10,s.floodHalf*0.5)*0.45,q});
  ok(crest>0&&back<0,`q=${q} 幅${s.w.toFixed(1)}m 天端${crest.toFixed(2)}m 後背${back.toFixed(2)}m`);}
// 寄洲(内側)は緩く、攻撃斜面(外側)は深い
{const q=100,s=riverScale(q),d=s.w*0.45;
 const inn=riverSectionDelta({d,side:-1,q,curvature:0.02}),out=riverSectionDelta({d,side:1,q,curvature:0.02});
 ok(inn>out,`寄洲${inn.toFixed(2)} > 攻撃斜面${out.toFixed(2)}`);}
// 水位を変えても形が変わらない: 断面関数は水位を引数に取らない+帯だけ変わる
{const shape=()=>riverSectionDelta({d:20,side:1,q:100,curvature:0.01});
 const a=waterBandLevel({row:10,col:20,levels:{[waterKey(10,20)]:{level:5,version:1}}}),
       b=waterBandLevel({row:10,col:20,levels:{[waterKey(10,20)]:{level:8,version:2}}});
 ok(shape()===shape()&&a.level!==b.level,'水位変更で帯だけ変わり断面不変(鍵=世界のマス行・列)');
 const sub=waterBandLevel({row:1,col:2,levels:{},fallback:3});
 ok(sub.substitute&&sub.level===3,'値が無い所はground.js代役に落とす');}
// 平均補正でマス平均0
{const ds=[];for(let d=0;d<400;d+=4)ds.push(riverSectionDelta({d,q:100}));
 const m=meanCorrection(ds),avg=ds.map(x=>correctedDelta(x,m)).reduce((a,b)=>a+b,0)/ds.length;
 ok(Math.abs(avg)<1e-9,'平均補正後の平均='+avg.toExponential(1));}
// 保存済み区画は勝手に作り直さない
ok(!shouldRebuildSector(sectorStamp({}),{})&&!shouldRebuildSector({riverAppearanceVersion:0},{}),'保存済み区画は自動で作り直さない');
// 木: 4樹種×樹齢×LOD、台座なし、決定的、個体差
for(const sp of TREE_SPECIES){const t=new Tree({seed:7,species:sp});
  ok(t.validate().ok,`${t.describe()} 三角形${t.triangles()}`);
  ok(new Tree({seed:7,species:sp}).signature()===t.signature(),sp+' 同じ要求は同じ木');
  ok(new Tree({seed:8,species:sp}).signature()!==t.signature(),sp+' 種で個体差');}
for(const age of ['sapling','young','old'])for(const sp of TREE_SPECIES){
  const t=new Tree({seed:3,species:sp,age}); ok(t.validate().ok,`${sp}/${age} h=${t.height.toFixed(1)} tri=${t.triangles()}`);}
{const w=new Tree({seed:5,species:'broadleaf',season:'winter'});
 ok(!w.placements().some(p=>p.kind.startsWith('canopy')),'落葉樹は冬に葉なし');}
console.log(fail?`\n${fail}件不合格`:'\n全部合格'); process.exit(fail?1:0);
