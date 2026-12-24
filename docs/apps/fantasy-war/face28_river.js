// face28_river.js — 既存の川(River / riverLines)の見え方・第1便(2026-12-21 設計書了承後)
// 新しい川クラスは作らない。断面(自然堤防・後背の低地・段丘・寄洲/攻撃斜面)の
// 高さの足し算だけを、変わらない川の値(長期の流量・川幅・曲がり)から出す。
// 気候の水面高さは形に使わない。水の帯を置くことだけに使う(形と水位の分離)。
// ground.js / town_view.js は書き換えない。組み込みは face28_integration.md の提案による。
export const RIVER_APPEARANCE_VERSION = 1;   // 保存済み区画の版。形を変えたら上げる

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;

// 規模: 幅は既存 riverLines と同じ 3√流量。堤防高・深さ・氾濫原幅は冪の関係で導く。
export function riverScale(q, w){
  q=Math.max(0,q||0); w=(w&&w>0)?w:3*Math.sqrt(q);
  const leveeH = w<3?0.2 : w<8?lerp(0,0.4,(w-3)/5) : w<30?lerp(0.5,1.5,(w-8)/22)
               : w<120?lerp(1,3,(w-30)/90) : lerp(2,4,clamp((w-120)/180,0,1));
  return {q, w, depth:clamp(0.18*Math.pow(Math.max(w,0.1),0.7),0.2,5),
          leveeH, backLow:clamp(0.35*leveeH+0.15,0.15,1.5),
          floodHalf:Math.max(6,w*6), terraceH:clamp(0.8*leveeH+0.4,0.4,3)};
}

// 断面の足し算(氾濫原の基準面=0 に対する高さ m)。
// d: 中心線までの距離(m)。side: +1=曲がりの外側(攻撃斜面), -1=内側(寄洲), 0=直線。
// curvature: 曲率(1/m、符号つき。|曲率|が大きいほど非対称が強い)。水面高さは引数に無い。
export function riverSectionDelta({d, side=0, q=0, w=0, curvature=0}){
  const s=riverScale(q,w), half=s.w/2;
  const bend=clamp(Math.abs(curvature)*s.w*2.5,0,1);       // 半径=幅×2.5 で最大
  const outer=side>0?bend:0, inner=side<0?bend:0;
  if(d<half){ // 河床: 外側ほど深く、内側は寄洲へ緩く上がる
    const t=d/half; // 0中心→1岸
    const bed=-s.depth*(1-0.35*t*t);
    return side<0 ? lerp(bed,-0.15,smooth(t)* (0.4+0.6*inner))   // 寄洲
         : side>0 ? lerp(bed,-s.depth*0.95,smooth(t)*outer)     // 攻撃斜面の深み
         : bed;
  }
  const x=d-half;                                            // 岸からの距離
  const leveeW=Math.max(2,s.w*0.35);
  const levee=s.leveeH*(side<0?1-0.45*inner:1+0.25*outer);   // 内側の堤防は低く、外側は高く
  if(x<leveeW) return lerp(side<0?-0.15:-s.depth*0.4, levee, smooth(x/leveeW)); // 岸→天端
  const backW=Math.max(10,s.floodHalf*0.5);
  if(x<leveeW+backW){ const t=(x-leveeW)/backW;              // 天端→後背の低地→氾濫原
    return t<0.45 ? lerp(levee,-s.backLow,smooth(t/0.45)) : lerp(-s.backLow,0,smooth((t-0.45)/0.55)); }
  const terW=Math.max(8,s.floodHalf*0.25), tx=x-leveeW-backW;
  if(tx<terW) return s.terraceH*smooth(tx/terW);             // 段丘崖→段丘面
  return s.terraceH*Math.exp(-(tx-terW)/Math.max(20,s.floodHalf)); // 遠くで基準へ戻る
}
export function riverZone({d,side=0,q=0,w=0}){
  const s=riverScale(q,w),half=s.w/2,leveeW=Math.max(2,s.w*0.35);
  if(d<half)return side<0?'寄洲':'河床';
  const x=d-half;
  if(x<leveeW)return '自然堤防';
  if(x<leveeW+Math.max(10,s.floodHalf*0.5))return '後背の低地';
  if(x<leveeW+Math.max(10,s.floodHalf*0.5)+Math.max(8,s.floodHalf*0.25))return '段丘崖';
  return '段丘';
}
// 中心線の点列から曲率と側を出す(見え方の側で計算できる。新しいデータは要らない)
export function curvatureAt(pts,i){
  const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[Math.min(pts.length-1,i+1)];
  const v1=[b[0]-a[0],b[1]-a[1]],v2=[c[0]-b[0],c[1]-b[1]];
  const cross=v1[0]*v2[1]-v1[1]*v2[0], l1=Math.hypot(...v1)||1,l2=Math.hypot(...v2)||1;
  return cross/(l1*l2*Math.max(l1,l2)); // 符号つき曲率の近似(1/m)
}
// マスの平均の高さを崩さない: 足し算の平均を引く(既存 gOff と同じ考え方)
export function meanCorrection(deltas){ return deltas.length?deltas.reduce((a,b)=>a+b,0)/deltas.length:0; }
export function correctedDelta(delta,mean){ return delta-mean; }

// 水の帯: 気候の水面高さはここだけに使う。鍵は世界のマス(行・列)。
export const waterKey=(row,col)=>row+','+col;
export function waterBandLevel({row,col,levels,fallback=null}){
  const v=levels?levels[waterKey(row,col)]:undefined;
  return (v&&typeof v.level==='number')?{level:v.level,version:v.version??null,substitute:false}
                                        :{level:fallback,version:null,substitute:true}; // ground.js の水面が代役
}
// 保存済み区画: 版が違っても勝手に作り直さない。作り直しは明示+版上げ+log。
export function sectorStamp(sector){ return {...sector,riverAppearanceVersion:RIVER_APPEARANCE_VERSION}; }
export function shouldRebuildSector(saved,{explicit=false}={}){
  if(!saved)return true;
  return explicit && saved.riverAppearanceVersion!==RIVER_APPEARANCE_VERSION;
}
