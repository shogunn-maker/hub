// tree_class.js — 木クラス第1段(2026-12-21 設計書了承後。12-23 仕上げ: 材料キーを共通表にある leaf/bark に寄せた。樹種ごとの葉色キーは liaison で依頼)。川とは完全に別のクラス。
// 樹種の文法×樹齢×季節×種で個体を組む。台座の四角は作らない。原点=幹の根元、底 y=0。
// 保存は要求だけ(recipe)。確認は parts_bench.html のタブで行う(新しい確認ページは作らない)。
export const TREE_VERSION=1;
const SPECIES={
 pine:{name:'松',h:[3,7,11,14],trunkR:.16,lean:.12,layers:5,canopy:'layer',leaf:'leaf',bark:'bark',autumn:'leaf'},
 conifer:{name:'杉・針葉樹',h:[2.5,8,16,22],trunkR:.13,lean:.02,layers:7,canopy:'cone',leaf:'leaf',bark:'bark',autumn:'leaf'},
 broadleaf:{name:'広葉樹',h:[2,5,9,12],trunkR:.22,lean:.06,layers:0,canopy:'round',leaf:'leaf',bark:'bark',autumn:'leaf'},
 willow:{name:'柳',h:[2,4.5,7,9],trunkR:.18,lean:.18,layers:0,canopy:'fountain',leaf:'leaf',bark:'bark',autumn:'leaf'},
};
const AGES=['sapling','young','mature','old'];
const rng=s=>{let t=(s>>>0)||1;return()=>{t=Math.imul(t^t>>>15,2246822519);t^=t>>>13;return((t>>>0)/4294967296)}};
export class Tree{
 constructor({seed=1,species='broadleaf',age='mature',season='summer',lod='near',form='natural',health='healthy',version=TREE_VERSION}={}){
  if(version!==TREE_VERSION)throw new Error('tree version '+version+' は無い(版は要求の一部)');
  if(!SPECIES[species])throw new Error('樹種が表に無い: '+species);
  if(!AGES.includes(age))throw new Error('樹齢が表に無い: '+age);
  Object.assign(this,{seed,species,age,season,lod,form,health,version});
  const sp=SPECIES[species],r=rng(seed*7919+species.length*131+AGES.indexOf(age)*17);
  this.height=sp.h[AGES.indexOf(age)]*(0.85+r()*0.3);
  this.lean=(r()-0.5)*2*sp.lean; this._r=r;
 }
 placements(){
  const sp=SPECIES[this.species],r=rng(this.seed*104729+7),H=this.height,out=[];
  const ageF=this.age==='sapling'?0.45:this.age==='young'?0.75:1;
  const segN=Math.max(2,Math.round((this.lod==='far'?2:this.lod==='mid'?3:5)*ageF));
  let x=0; const leanX=this.lean*H;
  for(let i=0;i<segN;i++){const t0=i/segN,t1=(i+1)/segN;
    out.push({kind:'trunk_seg',at:[leanX*t0*t0,H*t0,0],to:[leanX*t1*t1,H*t1,0],
      r:sp.trunkR*Math.sqrt(H/6)*(1-t0*0.65),mat:sp.bark});}
  const roots=this.lod==='far'||this.age==='sapling'?0:5;
  for(let i=0;i<roots;i++){const a=i/roots*Math.PI*2+r();
    out.push({kind:'root_wedge',at:[Math.cos(a)*sp.trunkR*2.2,0,Math.sin(a)*sp.trunkR*2.2],ry:a,
      size:[sp.trunkR*3.2,0.22+0.1*r(),sp.trunkR*1.4],mat:sp.bark});}
  if(this.health==='dead'||(this.season==='winter'&&(this.species==='broadleaf'||this.species==='willow'))){
    const nb=this.lod==='far'?3:7;
    for(let i=0;i<nb;i++){const a=r()*Math.PI*2,y=H*(0.55+0.4*r());
      out.push({kind:'branch',at:[leanX*(y/H)**2,y,0],ry:a,tilt:0.6+r()*0.5,len:H*0.22*(0.7+r()*0.6),mat:sp.bark});}
    return out;
  }
  const leafMat=this.season==='autumn'?sp.autumn:this.season==='spring'&&this.species==='broadleaf'?'leaf':sp.leaf;
  if(sp.canopy==='layer'){ // 松: 段の平たい葉の層
    const n=Math.max(2,Math.round((this.lod==='far'?3:this.lod==='mid'?4:sp.layers)*ageF));
    for(let i=0;i<n;i++){const t=i/(n-1||1),y=H*(0.45+0.5*t),rad=H*0.30*(1-t*0.55)*(0.85+r()*0.3);
      out.push({kind:'canopy_layer',at:[leanX*(y/H)**2+(r()-0.5)*rad*0.5,y,(r()-0.5)*rad*0.5],
        size:[rad,rad*0.16,rad*0.85],ry:r()*3,mat:leafMat});}
  }else if(sp.canopy==='cone'){ // 杉: 円錐の段
    const n=Math.max(2,Math.round((this.lod==='far'?3:this.lod==='mid'?5:sp.layers)*ageF));
    for(let i=0;i<n;i++){const t=i/(n-1||1),y=H*(0.25+0.7*t),rad=H*0.20*(1-t*0.8)*(0.9+r()*0.2);
      out.push({kind:'canopy_cone',at:[leanX*(y/H)**2,y,0],size:[rad,H*0.22,rad],ry:r()*3,mat:leafMat});}
  }else if(sp.canopy==='fountain'){ // 柳: 垂れる枝の束
    const n=Math.max(3,Math.round((this.lod==='far'?5:this.lod==='mid'?9:14)*ageF));
    for(let i=0;i<n;i++){const a=i/n*Math.PI*2+r()*0.4,rad=H*0.30*(0.8+r()*0.4);
      out.push({kind:'droop',at:[leanX+Math.cos(a)*rad*0.55,H*0.92,Math.sin(a)*rad*0.55],ry:a,
        size:[rad*0.42,H*0.55*(0.8+r()*0.35),rad*0.42],mat:leafMat});}
    out.push({kind:'canopy_blob',at:[leanX,H*0.95,0],size:[H*0.24,H*0.16,H*0.24],ry:0,mat:leafMat});
  }else{ // 広葉樹: 不揃いな丸い塊の集まり
    const n=Math.max(2,Math.round((this.lod==='far'?3:this.lod==='mid'?6:10)*ageF));
    for(let i=0;i<n;i++){const a=r()*Math.PI*2,d=H*0.20*r(),y=H*(0.68+0.3*r()),rad=H*(0.16+0.1*r());
      out.push({kind:'canopy_blob',at:[leanX+Math.cos(a)*d,y,Math.sin(a)*d],
        size:[rad,rad*0.8,rad*0.9],ry:r()*3,mat:leafMat});}
  }
  return out;
 }
 triangles(){ const per={trunk_seg:24,root_wedge:8,branch:12,canopy_layer:48,canopy_cone:40,canopy_blob:40,droop:20};
   const f=(this.lod==='far'?0.45:this.lod==='mid'?0.7:1)*(this.age==='sapling'?0.4:1);
   return Math.round(this.placements().reduce((s,p)=>s+(per[p.kind]||20),0)*f); }
 describe(){return `${SPECIES[this.species].name}・${this.age}・高さ${this.height.toFixed(1)}m・${this.season}・${this.lod}`;}
 signature(){return [this.species,this.age,this.season,this.lod,this.seed,this.height.toFixed(2)].join('|');}
 recipe(){return {kind:'tree',version:this.version,seed:this.seed,species:this.species,age:this.age,season:this.season,lod:this.lod,form:this.form,health:this.health};}
 validate(){ const ps=this.placements(),errs=[];
   if(ps.some(p=>p.kind==='base'||p.kind==='plate'))errs.push('台座がある');
   if(!ps.some(p=>p.kind==='trunk_seg'))errs.push('幹が無い');
   const cap=this.age==='sapling'?120:this.age==='old'?900:650;
   if(this.triangles()>cap)errs.push('三角形上限超過 '+this.triangles()+'>'+cap);
   return {ok:!errs.length,errs,triangles:this.triangles(),height:this.height}; }
}
export const TREE_SPECIES=Object.keys(SPECIES);
export function registerTreeKind(registerPartKind){
  registerPartKind('tree',{version:TREE_VERSION,name:'木',
    conditions:{seed:{type:'int',required:true},species:{type:'enum',values:TREE_SPECIES},
      age:{type:'enum',values:AGES},season:{type:'enum',values:['spring','summer','autumn','winter']},
      lod:{type:'enum',values:['near','mid','far']}},
    make:req=>new Tree(req)});
}
