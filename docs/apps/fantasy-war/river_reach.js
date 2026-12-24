// river_reach.js — 川の区間・岸・岸の部品をクラスとして置く(2026-12-23)。
// 部品は上位クラスから見ればメンバー(席に入る子)であり、部品自身もクラスである。
// 段: 川の区間(RiverReach) → 岸(RiverBank) → 葦・砂・岩・根(BankPart) / 木(Tree)。
// ガウス揺らぎは全体の軽いアンジュレーション(土台)。ここでは ground.js sample の代役として
// 世界座標で決まる軽い揺らぎを読み、その上に部品を接地して置く。地面そのものは作り直さない。
// 川の線・流量は気候の物、水面高さも気候の物(ここでは代役値を受けるだけ)。持ち主ファイルは触らない。
import {riverSectionDelta, riverZone, riverScale} from './face28_river.js';
import {Tree} from './tree_class.js';
export const RIVER_REACH_VERSION = 1;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function rng(seed){let t=(seed>>>0)||1;return()=>{t=Math.imul(t^t>>>15,2246822519);t^=t>>>13;return((t>>>0)/4294967296)}}
const hash2=(x,z,s)=>{let h=Math.imul(x^Math.imul(s,2654435761),374761393)^Math.imul(z,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
// 軽いガウス揺らぎ: 格子点の正規っぽい値(中心極限定理で3つ平均)を滑らかに補間する多重の段。
// 世界座標だけで決まるので、面や器の境で切れない。平均0、標準偏差はおよそ sd。
export function gaussianUndulation(x,z,{seed=1,sd=0.35}={}){
  let v=0,amp=1,tot=0;
  for(const cell of [96,48,24,12]){
    const gx=Math.floor(x/cell),gz=Math.floor(z/cell),fx=x/cell-gx,fz=z/cell-gz;
    const sm=t=>t*t*(3-2*t),u=sm(fx),w=sm(fz);
    const val=(i,j)=> (hash2(gx+i,gz+j,seed+cell)+hash2(gx+i,gz+j,seed+cell+7)+hash2(gx+i,gz+j,seed+cell+13))/3*2-1;
    v+=amp*((val(0,0)*(1-u)+val(1,0)*u)*(1-w)+(val(0,1)*(1-u)+val(1,1)*u)*w);
    tot+=amp;amp*=0.55;
  }
  return v/tot*sd*4.5; // 段の重み込みで標準偏差が sd 程度になる係数
}

// ---- 岸の部品: メンバーでもありクラスでもある ----
// 固定メンバー: kind・seed・scale・version。動的メンバー: 開いた時に作る子(葉・石・根の節)。
const BANK_KINDS={
  reed:{name:'葦の株',mat:'leaf',tris:36,bytes:120,embed:0.15},
  sand:{name:'寄洲の砂と小石',mat:'sand',tris:28,bytes:96,embed:0.10},
  rock:{name:'攻撃斜面の岩',mat:'stone',tris:44,bytes:128,embed:0.25},
  root:{name:'岸の根',mat:'bark',tris:32,bytes:112,embed:0.12},
  bush:{name:'岸の低木',mat:'leaf',tris:60,bytes:160,embed:0.15},
};
export class BankPart{
  constructor({kind,seed=1,scale=1,version=RIVER_REACH_VERSION}={}){
    if(version!==RIVER_REACH_VERSION)throw new Error('bank part version '+version+' は無い(版は要求の一部)');
    if(!BANK_KINDS[kind])throw new Error('岸の部品の種類が表に無い: '+kind);
    Object.assign(this,{kind,seed,scale,version,_children:null,_need:0});
  }
  get spec(){return BANK_KINDS[this.kind]}
  need(){this._need++;return this}
  release(){if(--this._need<=0)this._children=null;return this}
  // 子は必要になった時にだけ作る(詳細は見える時に作る)。閉じれば捨ててよく、同じ種で同じ子になる。
  children(){
    if(this._children)return this._children;
    const r=rng(this.seed*31+this.kind.length),s=this.scale,out=[];
    const n=this.kind==='reed'?7:this.kind==='sand'?6:this.kind==='rock'?3:this.kind==='root'?5:5;
    for(let i=0;i<n;i++){
      const a=r()*Math.PI*2,d=(0.2+r()*0.8)*s;
      out.push({kind:this.kind+'_piece',at:[Math.cos(a)*d,0,Math.sin(a)*d],ry:a,
        size:[s*(0.25+r()*0.5),s*(this.kind==='reed'?1.1+r()*0.7:this.kind==='bush'?0.7+r()*0.5:0.25+r()*0.4),s*(0.25+r()*0.5)],
        mat:this.spec.mat});
    }
    return this._children=out;
  }
  placements(){return this.children()}
  triangles(){return this.spec.tris}
  bytes(){return this.spec.bytes}
  recipe(){return {kind:'bank_'+this.kind,version:this.version,seed:this.seed,scale:this.scale}}
  describe(){return `${this.spec.name}・種${this.seed}`}
}

// ---- 席: 上位クラスが子を選ぶ場所。役・候補・制約・重み・密度を持つ ----
export const BANK_SEATS=[
  {role:'寄洲',zone:'寄洲',candidates:['sand','reed'],density:0.0022,scale:[0.8,1.8],constraint:'水ぎわより上、川の中心には置かない'},
  {role:'攻撃斜面',zone:'河床',candidates:['rock','root'],density:0.0014,scale:[0.7,1.6],constraint:'外側の岸だけ'},
  {role:'自然堤防',zone:'自然堤防',candidates:['bush','bush','tree'],density:0.0008,scale:[0.8,1.2],constraint:'天端付近、斜面35度超には置かない'},
  {role:'後背の低地',zone:'後背の低地',candidates:['reed','reed','bush','tree'],density:0.0012,scale:[0.8,1.4],constraint:'低い所は葦、木は柳だけ'},
  {role:'段丘',zone:'段丘',candidates:['bush','tree','tree'],density:0.0009,scale:[0.8,1.2],constraint:'段丘面、斜面35度超には置かない'},
];

// ---- 岸: 区間のメンバーであり、岸の部品と木の親クラス ----
export class RiverBank{
  constructor({reach,side,seed,version=RIVER_REACH_VERSION}){
    Object.assign(this,{reach,side,seed,version,_children:null,_need:0});
  }
  need(){this._need++;return this}
  release(){if(--this._need<=0){this._children?.forEach(c=>c.part.release());this._children=null}return this}
  // 席ごとに候補を種で選び、地面の高さに接地して置く。開くまで子は作らない。
  children(){
    if(this._children)return this._children;
    const R=this.reach,out=[];
    for(const seat of BANK_SEATS){
      const r=rng(this.seed*101+seat.role.length*17+(this.side>0?3:5));
      const count=Math.round(seat.density*R.length*R.width*2.2);
      for(let i=0;i<count;i++){
        const z=(r()-0.5)*R.length;
        // 席の区分に入る横位置を、中心線からの距離で探す(区分は断面の関数が決める)
        let placed=null;
        for(let tries=0;tries<24&&!placed;tries++){
          const d=R.width*0.35+Math.pow(r(),1.4)*R.width*6.5;
          const x=R.centerX(z)+this.side*d;
          if(Math.abs(x)>R.length*0.46)continue;
          if(R.zoneAt(x,z)!==seat.zone)continue;
          const slope=R.slopeAt(x,z);
          if(slope>0.7)continue; // 35度超には置かない
          placed={x,z,d};
        }
        if(!placed)continue;
        const kind=seat.candidates[Math.floor(r()*seat.candidates.length)];
        const seed=Math.floor(r()*1e9),scale=seat.scale[0]+r()*(seat.scale[1]-seat.scale[0]);
        let part;
        if(kind==='tree'){
          const species=seat.zone==='後背の低地'?'willow':['broadleaf','pine','conifer'][Math.floor(r()*3)];
          part=new Tree({seed,species,age:r()<0.7?'mature':'young',season:'summer',lod:'near'});
          part.bytes=()=>220;part.spec={embed:0.35,mat:'leaf'};part.need=()=>part;part.release=()=>part;
        }else part=new BankPart({kind,seed,scale});
        part.need();
        const groundY=R.heightAt(placed.x,placed.z);
        out.push({role:seat.role,zone:seat.zone,part,at:[placed.x,groundY-part.spec.embed,placed.z],
          groundY,embed:part.spec.embed,ry:r()*Math.PI*2});
      }
    }
    return this._children=out;
  }
  placements(){
    return this.children().flatMap(c=>c.part.placements().map(p=>({
      ...p,role:c.role,zone:c.zone,
      at:[c.at[0]+(p.at?p.at[0]:0),c.at[1]+(p.at?p.at[1]:0),c.at[2]+(p.at?p.at[2]:0)]})));
  }
  triangles(){return this.children().reduce((s,c)=>s+c.part.triangles(),0)}
  bytes(){return this.children().reduce((s,c)=>s+c.part.bytes(),0)}
}

// ---- 川の区間: 面のメンバーであり、岸の親クラス ----
// 固定メンバー: 中心線の形(蛇行の振幅・波長)・流量・川幅・種・版・水面(代役値)。
// 動的メンバー: 両岸(RiverBank)。開いた時に作り、閉じれば捨てる。
export class RiverReach{
  constructor({seed=7,q=100,length=256,amplitude=26,wavelength=190,waterLevel=-1.2,
               undulationSd=0.35,version=RIVER_REACH_VERSION}={}){
    if(version!==RIVER_REACH_VERSION)throw new Error('river reach version '+version+' は無い(版は要求の一部)');
    Object.assign(this,{seed,q,length,amplitude,wavelength,waterLevel,undulationSd,version,_banks:null,_need:0});
    this.scale=riverScale(q);this.width=this.scale.w;
  }
  centerX(z){return this.amplitude*Math.sin(z/this.wavelength*Math.PI*2+this.seed)}
  curvature(z){const e=4;const d2=(this.centerX(z+e)-2*this.centerX(z)+this.centerX(z-e))/(e*e);
    return d2/Math.pow(1+Math.pow((this.centerX(z+e)-this.centerX(z-e))/(2*e),2),1.5)}
  // 土台の軽いアンジュレーション(代役 sample)+ 断面の寄せ。川の近くでは揺らぎを弱める。
  heightAt(x,z){
    const cx=this.centerX(z),dx=x-cx,d=Math.abs(dx),side=dx>=0?1:-1;
    const curv=this.curvature(z),bendSide=curv>0?1:-1;
    const section=riverSectionDelta({d,side:side===bendSide?1:-1,q:this.q,curvature:curv});
    const fade=clamp((d-this.width*0.5)/(this.width*1.5),0.15,1);
    return gaussianUndulation(x,z,{seed:this.seed,sd:this.undulationSd})*fade+section;
  }
  zoneAt(x,z){
    const cx=this.centerX(z),dx=x-cx,d=Math.abs(dx),side=dx>=0?1:-1;
    const bendSide=this.curvature(z)>0?1:-1;
    return riverZone({d,side:side===bendSide?1:-1,q:this.q});
  }
  slopeAt(x,z){const e=2;return Math.max(Math.abs(this.heightAt(x+e,z)-this.heightAt(x-e,z)),
    Math.abs(this.heightAt(x,z+e)-this.heightAt(x,z-e)))/(2*e)}
  need(){this._need++;return this}
  release(){if(--this._need<=0){this._banks?.forEach(b=>b.release());this._banks=null}return this}
  banks(){
    if(!this._banks)this._banks=[-1,1].map(side=>new RiverBank({reach:this,side,seed:this.seed*10+side}).need());
    return this._banks;
  }
  children(){return this.banks().flatMap(b=>b.children())}
  placements(){return this.banks().flatMap(b=>b.placements())}
  triangles(){return this.banks().reduce((s,b)=>s+b.triangles(),0)}
  bytes(){return 256+this.banks().reduce((s,b)=>s+b.bytes(),0)}
  recipe(){return {kind:'river_reach',version:this.version,seed:this.seed,q:this.q,length:this.length,
    amplitude:this.amplitude,wavelength:this.wavelength}}
  describe(){return `川の区間・幅${this.width.toFixed(0)}m・長さ${this.length}m・種${this.seed}`}
  validate(){
    const errs=[],kids=this.children();
    let maxFloat=-Infinity;
    for(const c of kids)maxFloat=Math.max(maxFloat,c.at[1]+c.embed-c.groundY);
    if(maxFloat>1e-9)errs.push('浮いている部品がある '+maxFloat);
    if(!kids.some(c=>c.role==='寄洲'))errs.push('寄洲の部品が無い');
    if(!kids.some(c=>c.part instanceof Tree))errs.push('木が無い');
    return {ok:!errs.length,errs,children:kids.length,triangles:this.triangles(),bytes:this.bytes(),maxFloat};
  }
}
export {BANK_KINDS};
