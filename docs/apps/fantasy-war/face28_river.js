// face28_river.js — 既存の川(River / riverLines)の見え方・第1便(2026-12-21 設計書了承後)
// 新しい川クラスは作らない。断面(自然堤防・後背の低地・段丘・寄洲/攻撃斜面)の
// 高さの足し算だけを、変わらない川の値(長期の流量・川幅・曲がり)から出す。
// 気候の水面高さは形に使わない。水の帯を置くことだけに使う(形と水位の分離)。
// ground.js / town_view.js は書き換えない。組み込みは face28_integration.md の提案による。
export const RIVER_APPEARANCE_VERSION = 2;   // 保存済み区画の版。形を変えたら上げる(2=12-25 土手の高さの段差・岸の食い違いを直した)

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;

// 規模: 幅は既存 riverLines と同じ 3√流量。堤防高・深さ・氾濫原幅は冪の関係で導く。
export function riverScale(q, w){
  q=Math.max(0,q||0); w=(w&&w>0)?w:3*Math.sqrt(q);
  // 土手の高さは、川幅が増えれば必ず高くなる(設計書2章の表の範囲を1本の折れ線でつなぐ。第1版は幅30mと120mで下がっていた)
  const T=[[3,0],[8,0.4],[30,1.5],[120,3],[300,4]];let leveeH=w<=3?0:4;
  for(let i=1;i<T.length;i++)if(w>T[i-1][0]&&w<=T[i][0]){leveeH=lerp(T[i-1][1],T[i][1],(w-T[i-1][0])/(T[i][0]-T[i-1][0]));break}
  return {q, w, depth:clamp(0.18*Math.pow(Math.max(w,0.1),0.7),0.2,5),
          leveeH, backLow:clamp(0.35*leveeH+0.15,0.15,1.5),
          floodHalf:Math.max(6,w*6), terraceH:clamp(0.8*leveeH+0.4,0.4,3)};
}

// 断面の足し算(氾濫原の基準面=0 に対する高さ m)。
// d: 中心線までの距離(m)。side: +1=曲がりの外側(攻撃斜面), -1=内側(寄洲), 0=直線。
// curvature: 曲率(1/m。|曲率|が大きいほど非対称が強い)。水面高さは引数に無い。
// open: 谷の開き(1=平野、0=狭い急な谷。0なら土手・後背の低地・段丘は無い。設計書1.4)。
// 曲がりの強さ0で内側と外側が同じ形になり、河床から岸・土手まで途切れない(第1版は岸に段差があった)。
export const LEVEE_K=0.35;
export function riverBend(side,curvature,w){return Math.sign(side||0)*clamp(Math.abs(curvature)*w*2.5,0,1)}   // 半径=幅×2.5 で最大
export function riverSectionDelta({d, side=0, q=0, w=0, curvature=0, open=1}){
  const s=riverScale(q,w), half=s.w/2, b=riverBend(side,curvature,s.w), D=s.depth;
  const edge=b<0?lerp(-D*0.4,-Math.min(0.15,D*0.4),-b):lerp(-D*0.4,-D*0.75,b);   // 岸の高さ。内側=寄洲で高い、外側=削られて低い
  if(d<half){                                                // 河床: 内側は早くから緩く上がり、外側は岸の近くまで深い
    const t0=b<0?0.45*(1+b):lerp(0.45,0.8,b);
    return lerp(-D,edge,smooth((d/half-t0)/(1-t0)));
  }
  const x=d-half, leveeW=Math.max(2,s.w*LEVEE_K);
  const levee=s.leveeH*open*(b<0?1+0.45*b:1+0.25*b);         // 内側の土手は低く、外側は高い
  if(x<leveeW) return lerp(edge,levee,smooth(x/(leveeW*(b>0?1-0.55*b:1))));      // 岸→天端(外側は急)
  const backW=Math.max(10,s.floodHalf*0.5), back=s.backLow*open, ter=s.terraceH*open;
  if(x<leveeW+backW){ const t=(x-leveeW)/backW;              // 天端→後背の低地→氾濫原
    return t<0.45 ? lerp(levee,-back,smooth(t/0.45)) : lerp(-back,0,smooth((t-0.45)/0.55)); }
  const terW=Math.max(8,s.floodHalf*0.25), tx=x-leveeW-backW;
  if(tx<terW) return ter*smooth(tx/terW);                    // 段丘崖→段丘面
  return ter*Math.exp(-(tx-terW)/Math.max(20,terW));        // 段丘の外で元の地面へ戻る(長く引くと面の平均の高さが上がる)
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
