// river_reach.js — 世界の川の線の上に、断面と岸の部品を置く(項目 m-face28)。第2版 2026-12-25。
// 第1版(12-23)は、川の線も地面の揺らぎも自前で作り、世界の川とつながっていなかった。第2版は両方を捨て、
//   川の線・流量・幅=face_ground.js の rivers()(地図データの「下流」「流量」から)、地面=face_ground.js の高さ、だけを読む。
// 引き継いだ物: 段(区間 RiverReach → 岸 RiverBank → 岸の部品 BankPart・木 Tree)、席の表、部品の種類、開いた時に子を作る形。
// 中心線は世界の線のまま(face28_class_design.md 7章の4「中心線は動かさない」)。角だけを丸める(半径は川幅の5倍。世界の線からのずれは川幅の45%までなので、中心は必ず世界の川の中)。
//   meander:1 は案(未決)。谷底の中だけで細かい蛇行を足す。既定は 0。
// 水面の高さは気候の持ち物。値が来るまでは、谷底から深さの3割だけ下げた代役(waterLevel)。季節で変わっても形は変えない。
// 川の区間の番号は「世界のマス(行・列)+上流の端から256mごとの番号」。見る窓に依らない。
import {riverSectionDelta, riverScale, riverBend, waterBandLevel, LEVEE_K} from './face28_river.js';
import {Tree} from './tree_class.js';
export const RIVER_REACH_VERSION = 2;
export const REACH_M = 256, SLOT_M = 16;   // 区間の長さ・席を数える刻み(m)

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}, lerp=(a,b,t)=>a+(b-a)*t;
export function rng(seed){let t=(seed>>>0)||1;return()=>{t=(t+0x6D2B79F5)|0;let x=Math.imul(t^t>>>15,1|t);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}}
const mix=(...a)=>{let h=2166136261;for(const v of a){h=Math.imul(h^(v|0),16777619);h^=h>>>13}return h>>>0};
const noise1=(x,s)=>{const i=Math.floor(x),v=k=>rng(mix(s,k))();return lerp(v(i),v(i+1),smooth(x-i))};

// ---- 世界の川: 面(28.6km)より上の実体。線は FaceGround が持ち、ここは「近くで見る時の細かい読み」だけを持つ ----
export class WorldRiver{
  constructor(ground,{meander=0,levels=null,land=null}={}){   // land=場所の決まり(face_land.js の FaceLand)。渡すと、岸の草木の多さと木の種類が、遠い絵の森・畑・街と同じ決まりになる
    Object.assign(this,{g:ground,meander,levels,land,_fine:new Map()});
    const M=ground.map,L=ground.rivers().lines;this.lines=L;this.index=new Map(L.map((l,i)=>[l.r+','+l.c,i]));
    this.down=L.map(l=>{const d=M.get('下流',l.r,l.c);return this.index.get((l.r+Math.floor(d/3)-1)+','+(l.c+d%3-1))??-1});
    // 本流のつながり: 合流では、流量が一番多い線だけを「上流」とする(残りは支流として流れ込む)
    this.up=L.map(()=>-1);this.down.forEach((d,i)=>{if(d>=0&&(this.up[d]<0||L[i].q>L[this.up[d]].q))this.up[d]=i});
  }
  // 線1本を、角を丸めて細かい点にする。平らな m(原点=線の上流の端。東=x、南=z)
  fine(i){
    let F=this._fine.get(i);if(F)return F;
    const g=this.g,ln=this.lines[i],up=this.up[i],dn=this.down[i],main=dn>=0&&this.up[dn]===i;
    const O=ln.pts[0],[kx,kz]=g.mPerPx((ln.pts[0][1]+ln.pts.at(-1)[1])/2),loc=p=>[(p[0]-O[0])*kx,(p[1]-O[1])*kz];
    const P=ln.pts.map(loc),pre=up>=0?loc(this.lines[up].pts.at(-2)):null,post=main?loc(this.lines[dn].pts[1]):null,w=ln.w,step=clamp(w/5,1,8);
    const A=[],add=(x,z,m)=>{const n=A.length;if(n&&Math.hypot(A[n-1][0]-x,A[n-1][1]-z)<1e-6)return;A.push([x,z,m])};
    const seg=(a,b,m)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.ceil(l/step));for(let k=0;k<=n;k++)add(lerp(a[0],b[0],k/n),lerp(a[1],b[1],k/n),m)};
    // 角: 前後の辺の途中から途中へ、2次の曲線で渡す(半径=川幅の5倍。ただし世界の線からのずれは川幅の45%まで、辺の45%まで)
    const corner=(a,c,b,ww)=>{const ua=[c[0]-a[0],c[1]-a[1]],ub=[b[0]-c[0],b[1]-c[1]],la=Math.hypot(...ua),lb=Math.hypot(...ub);ua[0]/=la;ua[1]/=la;ub[0]/=lb;ub[1]/=lb;
      const th=Math.acos(clamp(ua[0]*ub[0]+ua[1]*ub[1],-1,1)),L=Math.min(.45*la,.45*lb,5*ww*Math.tan(Math.min(th,2.8)/2),.9*ww/Math.max(1e-6,Math.sin(th/2)));return{s:[c[0]-ua[0]*L,c[1]-ua[1]*L],c,e:[c[0]+ub[0]*L,c[1]+ub[1]*L],L}};
    const bez=(q,t0,t1,m)=>{const n=Math.max(2,Math.ceil(2*q.L*(t1-t0)/step));for(let k=0;k<=n;k++){const t=lerp(t0,t1,k/n),u=1-t;add(u*u*q.s[0]+2*u*t*q.c[0]+t*t*q.e[0],u*u*q.s[1]+2*u*t*q.c[1]+t*t*q.e[1],m)}};
    let at=P[0];if(pre){const q=corner(pre,P[0],P[1],Math.min(w,this.lines[up].w));bez(q,.5,1,1);at=q.e}
    for(let m=1;m<P.length;m++){const nx=m<P.length-1?P[m+1]:post;if(!nx){seg(at,P[m],m);break}
      const q=corner(P[m-1],P[m],nx,m<P.length-1?w:Math.min(w,this.lines[dn].w));seg(at,q.s,m);if(m<P.length-1){bez(q,0,1,m);at=q.e}else bez(q,0,.5,m)}
    const n=A.length,x=new Float64Array(n),z=new Float64Array(n),s=new Float64Array(n),k=new Float32Array(n),of=new Int32Array(P.length+1).fill(-1);
    const len=()=>{for(let j=1;j<n;j++)s[j]=s[j-1]+Math.hypot(x[j]-x[j-1],z[j]-z[j-1])};
    A.forEach((a,j)=>{x[j]=a[0];z[j]=a[1];if(of[a[2]]<0)of[a[2]]=j});of[P.length]=n;len();
    F={i,ln,O,kx,kz,x,z,s,k,of,step,n,w,q:ln.q,length:s[n-1],P};
    // 谷底の高さと谷の開き(100mおき)。上流から下流へ
    const N=Math.max(2,Math.ceil(F.length/100)),fl=new Float64Array(N+1);for(let j=0;j<=N;j++){const p=this.at(F,F.length*j/N);fl[j]=this.floorAt(O[0]+p.x/kx,O[1]+p.z/kz)}
    F.floor=fl;F.N=N;F.grade=u=>{const j=clamp(Math.round(u/F.length*N),2,N-2);return (fl[j-2]-fl[j+2])/(4*F.length/N)};
    if(this.meander){                                       // 案(未決): 波長=幅の12倍・振れ=幅の1.2倍まで。谷底(片側=幅の2倍か30m)から出ない
      const X=x.slice(),Z=z.slice(),sd=mix(g.seed,ln.r,ln.c,77);let ph=rng(sd)()*6.283;
      for(let j=0;j<n;j++){const lam=12*w*(.8+.5*noise1(s[j]/(30*w),sd+1));ph+=j?(s[j]-s[j-1])*6.283/lam:0;
        const env=smooth(s[j]/(12*w))*smooth((F.length-s[j])/(12*w)),am=1.2*w*(.35+.65*noise1(s[j]/(24*w),sd+2))*env*this.open(F,s[j])*this.meander;
        const a=Math.max(0,j-1),b=Math.min(n-1,j+1),tx=X[b]-X[a],tz=Z[b]-Z[a],l=Math.hypot(tx,tz)||1;x[j]=X[j]-tz/l*am*Math.sin(ph);z[j]=Z[j]+tx/l*am*Math.sin(ph)}
      len();F.length=s[n-1];
    }
    // 曲率(前後が川幅の半分ずつ離れた3点から。符号つき)
    const h=Math.max(2*step,w*.5);let a=0,b=0;for(let j=0;j<n;j++){while(a<j&&s[j]-s[a+1]>=h)a++;while(b<n-1&&s[b]-s[j]<h)b++;if(j===a||j===b)continue;
      const ux=x[j]-x[a],uz=z[j]-z[a],vx=x[b]-x[j],vz=z[b]-z[j],wx=x[b]-x[a],wz=z[b]-z[a];k[j]=2*(ux*vz-uz*vx)/((Math.hypot(ux,uz)*Math.hypot(vx,vz)*Math.hypot(wx,wz))||1)}
    this._fine.set(i,F);return F;
  }
  at(F,u){u=clamp(u,0,F.length);let a=0,b=F.n-1;while(b-a>1){const m=(a+b)>>1;if(F.s[m]<=u)a=m;else b=m}const t=(u-F.s[a])/((F.s[b]-F.s[a])||1),dx=F.x[b]-F.x[a],dz=F.z[b]-F.z[a],l=Math.hypot(dx,dz)||1;
    return{x:F.x[a]+dx*t,z:F.z[a]+dz*t,tx:dx/l,tz:dz/l,curv:lerp(F.k[a],F.k[b],t)}}
  toWorld(F,x,z){return[F.O[0]+x/F.kx,F.O[1]+z/F.kz]}
  // 川幅: 合流のすぐ下で急に太らないよう、幅の8倍の長さで上流の幅からつなぐ。始まりは細い
  widthAt(F,u){const up=this.up[F.i],w0=up>=0?Math.min(F.w,this.lines[up].w):F.w*.35;return lerp(w0,F.w,smooth(u/(8*F.w)))}
  // 谷の開き: 川に沿った傾きが0.2%までは平野の川、1%より急なら土手の無い谷川
  open(F,u){return 1-smooth((Math.abs(F.grade(u))-.002)/.008)}
  // ---- 地面(FaceGround と同じ値。川底を垂直に下げる仮の段だけを除く) ----
  floorAt(X,Y){const g=this.g;return g.base(X,Y)+g.sd(X,Y)*(-2-g.off(X,Y))}
  groundAt(X,Y){const g=this.g,[v,,,sd]=g.rawG(X,Y);return g.base(X,Y)+sd*(v-g.off(X,Y))}
  // その場所に近い川(線ごとに一番近い1点)。近い順
  near(X,Y){
    const R=this.g.rivers(),W=this.g.map.W;const set=R.grid.get(R.key(X,Y));if(!set)return[];const by=new Map(),out=[];
    for(const id of set){const i=Math.floor(id/1000);if(!by.has(i))by.set(i,[]);by.get(i).push(id%1000)}
    for(const [i,ms] of by){const F=this.fine(i);let dX=X-F.O[0];if(dX>W/2)dX-=W;else if(dX<-W/2)dX+=W;const px=dX*F.kx,pz=(Y-F.O[1])*F.kz,slack=this.meander?2*F.w+30:F.w+2;let best=1e18,bj=-1;
      const c=ms.map(m=>{const a=F.P[m-1],b=F.P[m],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return[Math.hypot(a[0]+dx*t-px,a[1]+dz*t-pz),m]}).sort((a,b)=>a[0]-b[0]);
      for(const [dd,m] of c){if(dd-slack>Math.sqrt(best))break;const e=Math.min(F.n-1,F.of[m+1]);for(let j=F.of[m];j<=e;j++){const q=(F.x[j]-px)**2+(F.z[j]-pz)**2;if(q<best){best=q;bj=j}}}
      let d=1e18,u=0,sg=0;for(const j of [bj-1,bj]){if(j<0||j>=F.n-1)continue;const dx=F.x[j+1]-F.x[j],dz=F.z[j+1]-F.z[j],t=clamp(((px-F.x[j])*dx+(pz-F.z[j])*dz)/(dx*dx+dz*dz||1),0,1),ex=px-F.x[j]-dx*t,ez=pz-F.z[j]-dz*t,q=Math.hypot(ex,ez);if(q<d){d=q;u=lerp(F.s[j],F.s[j+1],t);sg=Math.sign(dx*ez-dz*ex)||1}}
      // 端より先の場所は、続きの線が受け持つ
      if((u<=0&&this.up[i]>=0)||(u>=F.length&&this.down[i]>=0))continue;
      const curv=lerp(F.k[bj],F.k[Math.min(F.n-1,bj+1)],.5),w=this.widthAt(F,u);
      out.push({F,i,u,d,w,x:d-w/2,hand:sg,side:curv===0?0:(Math.sign(curv)===sg?-1:1),curv,open:this.open(F,u)})}
    return out.sort((a,b)=>a.x-b.x);
  }
  // 断面の足し算。川どうしが寄る所は、川底は深い方、岸から外は近い川ほど強く混ぜる(支流の土手が本流をふさがない)
  delta(N){if(!N.length)return 0;let bed=1e9,s=0,t=0;for(const n of N){const v=riverSectionDelta({d:n.d,side:n.side,w:n.w,q:n.w*n.w/9,curvature:n.curv,open:n.open});if(n.x<0)bed=Math.min(bed,v);else{const k=1/(n.x+.05)**3;s+=v*k;t+=k}}return bed<1e9?bed:s/t}
  heightAt(X,Y,N=this.near(X,Y)){return this.groundAt(X,Y)+this.delta(N)}
  // 水面: 気候の値(世界のマスごと)があればそれ。無ければ代役=川の真ん中の谷底から、深さの3割だけ下
  waterLevel(F,u){const w=this.widthAt(F,u),t=clamp(u/F.length*F.N,0,F.N-1e-9),j=Math.floor(t),fl=lerp(F.floor[j],F.floor[j+1],t-j);
    return waterBandLevel({row:F.ln.r,col:F.ln.c,levels:this.levels,fallback:fl-.3*riverScale(w*w/9,w).depth})}
  // 区分の名前。水面より下は「水」
  zone(X,Y,N=this.near(X,Y)){const n=N[0];if(!n)return'ほかの地面';const s=riverScale(n.w*n.w/9,n.w),lw=Math.max(2,s.w*LEVEE_K),bw=Math.max(10,s.floodHalf*.5),tw=Math.max(8,s.floodHalf*.25),b=riverBend(n.side,n.curv,n.w);
    if(n.x<lw&&this.heightAt(X,Y,N)<this.waterLevel(n.F,n.u).level)return'水';
    if(n.x<0)return b<-.2?'寄洲':b>.2?'攻撃斜面':'岸';if(n.x<lw*.4&&b>.2)return'攻撃斜面';if(n.x<lw*.4&&b<-.2)return'寄洲';
    if(n.open<.15)return n.x<lw?'岸':'ほかの地面';if(n.x<lw)return'自然堤防';if(n.x<lw+bw)return'後背の低地';if(n.x<lw+bw+2*tw)return'段丘';return'ほかの地面'}
  slopeAt(X,Y,e=1){const[mx,mz]=this.g.mPerPx(Y);return Math.max(Math.abs(this.heightAt(X+e/mx,Y)-this.heightAt(X-e/mx,Y)),Math.abs(this.heightAt(X,Y+e/mz)-this.heightAt(X,Y-e/mz)))/(2*e)}
  // 区間: 番号で1つに決まる。見る場所のまわりの区間だけを返す(面を跨いでも同じ番号)
  reach(r,c,no){const i=this.index.get(r+','+c);if(i==null)throw new Error('世界の川が無いマス: '+r+','+c);return new RiverReach({world:this,i,no})}
  reachesNear(X,Y,rM){const out=[],[mx,mz]=this.g.mPerPx(Y);this.lines.forEach((l,i)=>{
      if(!l.pts.some((p,m)=>m&&Math.hypot((p[0]-X)*mx,(p[1]-Y)*mz)<rM+Math.hypot((p[0]-l.pts[m-1][0])*mx,(p[1]-l.pts[m-1][1])*mz)))return;
      const F=this.fine(i),seen=new Set();for(let j=0;j<F.n;j++){const[a,b]=this.toWorld(F,F.x[j],F.z[j]);if(Math.hypot((a-X)*mx,(b-Y)*mz)<rM)seen.add(Math.floor(F.s[j]/REACH_M))}
      for(const no of seen)out.push(new RiverReach({world:this,i,no}))});return out}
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
    const n=this.kind==='reed'?7:this.kind==='sand'?6:this.kind==='rock'?3:5;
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

// ---- 席: 上位クラスが子を選ぶ場所。役・候補・制約・密度(1㎡あたりの数。案)を持つ ----
// 候補と制約は第1版の表のまま。植物の多さは、12-28 から場所の決まり(face_land.js)で間引く: 気候の木の多さ・乾き・木の限界の高さ、畑と街の中には置かない
export const BANK_SEATS=[
  {role:'寄洲',candidates:['sand','reed'],density:0.012,scale:[0.8,1.8],constraint:'曲がりの内側。水ぎわより上'},
  {role:'攻撃斜面',candidates:['rock','root'],density:0.02,scale:[0.7,1.6],constraint:'曲がりの外側の岸だけ'},
  {role:'自然堤防',candidates:['bush','bush','tree'],density:0.005,scale:[0.8,1.2],constraint:'斜面35度超には置かない'},
  {role:'後背の低地',candidates:['reed','reed','bush','tree'],density:0.0045,scale:[0.8,1.4],constraint:'低い所は葦、木は柳だけ'},
  {role:'段丘',candidates:['bush','tree','tree'],density:0.0025,scale:[0.8,1.2],constraint:'段丘面、斜面35度超には置かない'},
];
const seatBand=(role,w)=>{const s=riverScale(w*w/9,w),lw=Math.max(2,w*LEVEE_K),bw=Math.max(10,s.floodHalf*.5),tw=Math.max(8,s.floodHalf*.25);
  return{寄洲:[-.25*w,lw*.4],攻撃斜面:[-.06*w,lw*.4],自然堤防:[lw*.4,lw],後背の低地:[lw,lw+bw],段丘:[lw+bw+tw*.7,lw+bw+2*tw]}[role]};

// ---- 岸: 区間のメンバーであり、岸の部品と木の親クラス ----
export class RiverBank{
  constructor({reach,side,version=RIVER_REACH_VERSION}){Object.assign(this,{reach,side,version,_children:null,_need:0})}
  need(){this._need++;return this}
  release(){if(--this._need<=0){this._children?.forEach(c=>c.part.release());this._children=null}return this}
  // 席ごと・16mごとに候補を種で選び、世界の地面に接地して置く。開くまで子は作らない。
  children(){
    if(this._children)return this._children;
    const R=this.reach,W=R.world,F=R.F,out=[];
    for(let k=Math.round(R.s0/SLOT_M);k*SLOT_M<R.s1;k++)BANK_SEATS.forEach((seat,si)=>{
      const r=rng(mix(W.g.seed,F.ln.r,F.ln.c,k,this.side,si+1)),w=W.widthAt(F,k*SLOT_M),[a,b]=seatBand(seat.role,w),want=seat.density*SLOT_M*(b-a),count=Math.floor(want+r());
      for(let n=0;n<count;n++){
        const u=(k+r())*SLOT_M,x=lerp(a,b,r()),pick=seat.candidates[Math.floor(r()*seat.candidates.length)],seed=Math.floor(r()*1e9),scale=lerp(...seat.scale,r()),ry=r()*6.283,sp=Math.floor(r()*3),young=r()>=.7;
        if(u>=R.s1)continue;const c=W.at(F,u),d=w/2+x,px=c.x-c.tz*this.side*d,pz=c.z+c.tx*this.side*d,[X,Y]=W.toWorld(F,px,pz),N=W.near(X,Y);
        // その場所の一番近い川がこの川で、区分が席と合い、水の外で、急でない所だけ
        if(!N.length||N[0].i!==F.i||Math.abs(N[0].d-d)>1.5+.1*d||W.zone(X,Y,N)!==seat.role||W.slopeAt(X,Y)>.7)continue;
        let con=-1;
        if(W.land&&(pick==='tree'||pick==='bush'||pick==='reed')){const o=W.land.at(X,Y),q=rng(mix(seed,91));   // 席のくじ(r)の順番は変えない
          if(o.town>.5||(o.farm>.5&&pick!=='reed')||q()>(pick==='reed'?o.reed:o.bank))continue;con=q()<o.con?1:0}
        let part;
        if(pick==='tree'){part=new Tree({seed,species:seat.role==='後背の低地'?'willow':con>=0?(con?['conifer','pine'][sp%2]:'broadleaf'):['broadleaf','pine','conifer'][sp],age:young?'young':'mature',season:'summer',lod:'near'});
          part.bytes=()=>220;part.spec={embed:.35,mat:'leaf'};part.need=()=>part;part.release=()=>part}
        else part=new BankPart({kind:pick,seed,scale});
        part.need();
        // 足もと(中心と前後左右)で一番低い地面に合わせて埋める=斜面でも浮かない
        const foot=pick==='tree'?.5:scale,[lx,lz]=R.local(px,pz),gy=W.heightAt(X,Y,N),ys=[[1,0],[-1,0],[0,1],[0,-1]].map(([p,q])=>W.heightAt(X+p*foot/F.kx,Y+q*foot/F.kz)),low=Math.min(gy,...ys);
        out.push({role:seat.role,part,at:[lx,low-part.spec.embed,lz],groundY:gy,lowY:low,embed:part.spec.embed,ry,X,Y});
      }});
    return this._children=out;
  }
  placements(){return this.children().flatMap(c=>c.part.placements().map(p=>({...p,role:c.role,at:[c.at[0]+(p.at?p.at[0]:0),c.at[1]+(p.at?p.at[1]:0),c.at[2]+(p.at?p.at[2]:0)]})))}
  triangles(){return this.children().reduce((s,c)=>s+c.part.triangles(),0)}
  bytes(){return this.children().reduce((s,c)=>s+c.part.bytes(),0)}
}

// ---- 川の区間: 世界の川の線の256mぶん。岸の親クラス ----
// 固定メンバー: 世界の川(行・列)・区間の番号・版。流量・幅・曲がり・高さは世界から読むので持たない。
// 動的メンバー: 両岸(RiverBank)。開いた時に作り、閉じれば捨てる。
export class RiverReach{
  constructor({world,i,no,version=RIVER_REACH_VERSION}={}){
    if(version!==RIVER_REACH_VERSION)throw new Error('river reach version '+version+' は無い(版は要求の一部)');
    const F=world.fine(i);if(!(no>=0&&no*REACH_M<F.length))throw new Error('区間の番号が線の外: '+no);
    Object.assign(this,{world,i,no,version,F,s0:no*REACH_M,s1:Math.min(F.length,(no+1)*REACH_M),_banks:null,_need:0});
    this.width=world.widthAt(F,(this.s0+this.s1)/2);this.origin=world.at(F,(this.s0+this.s1)/2);
  }
  get key(){return 'river:'+this.F.ln.r+','+this.F.ln.c+':'+this.no}
  get q(){return this.F.q}
  get length(){return this.s1-this.s0}
  local(x,z){return[x-this.origin.x,z-this.origin.z]}                       // 線の座標 → 区間の真ん中が原点のm
  toWorld(lx,lz){return this.world.toWorld(this.F,lx+this.origin.x,lz+this.origin.z)}
  heightAt(lx,lz){return this.world.heightAt(...this.toWorld(lx,lz))}
  zoneAt(lx,lz){return this.world.zone(...this.toWorld(lx,lz))}
  need(){this._need++;return this}
  release(){if(--this._need<=0){this._banks?.forEach(b=>b.release());this._banks=null}return this}
  banks(){return this._banks||(this._banks=[-1,1].map(side=>new RiverBank({reach:this,side}).need()))}
  children(){return this.banks().flatMap(b=>b.children())}
  placements(){return this.banks().flatMap(b=>b.placements())}
  triangles(){return this.banks().reduce((s,b)=>s+b.triangles(),0)}
  bytes(){return 256+this.banks().reduce((s,b)=>s+b.bytes(),0)}
  recipe(){return {kind:'river_reach',version:this.version,r:this.F.ln.r,c:this.F.ln.c,no:this.no}}
  describe(){return `世界の川(行${this.F.ln.r}・列${this.F.ln.c})の区間${this.no}・幅${this.width.toFixed(0)}m`}
}
export {BANK_KINDS};
