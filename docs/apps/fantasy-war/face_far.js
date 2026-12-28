// face_far.js — 28.6km面を何枚か斜めから見た時の見せ方(中間の距離)。項目 m-facefar。第1版(試し) 2026-12-23。
// ユーザー 12-23 21:52「世界地図のデータそのものが最初に持っているデータからその地形の特徴を引き出せるはず それを元にどんな地形でもこれらしく見せる仕組み…風景クリエーターソフトを真似れば良い」
// 仕組み: ①面の値(高さ・まわりとの高さの差・気候・川・畑)から特徴を数字で引き出す(faceFeature)
//         ②その特徴だけで「上から見た絵」を1枚、見えた時に描画の板(GPU)で焼く(FarFace.bake)。隣とは世界座標で作るので継ぎ目が無い
//         ③全部の面が同じ1枚の粗い網を使い回し、絵を貼って、遠くを空気の色でかすませる。1面=描く命令1回。部品は置かない
// 借りた物: 絵を焼いて貼る=Unity Terrain の Base Map・Frostbite の合成タイル / 森は遠くでは地面の絵に溶かす=Serious Sam 4・Microsoft Flight Simulator
//           高さ・傾き・水の集まりで塗り分け、境をぼかす=Terragen・World Machine・Gaea / 谷すじを計算なしで付ける考え=R. S. Johansen の erosion filter(考えだけ。コードは自作)
// 決めない物: 人口・街や畑の場所や規模・川の筋(渡された値を読むだけ)。地面の高さは face_ground.js と同じ決まり(ここで足す谷すじは見た目だけで、データに書かない)。
import {TOP_L} from './face_ground.js';
import {climOf, climSmooth, CLIM_WARP, LAKE_WARP, FB, AT, LATS, CROP, WORLD_M, lattice, glsl, exprOf} from './face_land.js';

// ---- ① 特徴を引き出す ----
export const SHAPES = ['海', '海辺', '平野', '丘', '台地', '山地'], COVERS = ['雪と氷', '乾いた土地', '草原', '森', '熱帯の森'];
export function faceFeature(map, g, r, c) {
  const h = map.get('高さ', r, c) ?? g._h(r, c), sd = g.reliefOf(r, c), [tree, dry, warm] = climOf(map, r, c), q = map.get('流量', r, c) || 0;
  let coast = false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (g._h(r + a, c + b) < 0) coast = true;
  const shape = h < 0 ? 0 : sd > 260 ? 5 : coast ? 1 : sd > 90 ? (h > 1500 && sd < 140 ? 4 : 3) : h > 1500 ? 4 : 2;
  const cover = warm < .08 ? 0 : dry > .6 ? 1 : tree > .85 ? 4 : tree > .5 ? 3 : 2;
  return {h, sd, tree, dry, warm, q, farm: map.get('畑', r, c) || 0, shape: SHAPES[shape], cover: COVERS[cover]};
}

// ---- 焼く時の計算(描画の板) ----
const fz = k => { const [L, no, n, , ro = 0] = FB[k], c = Math.cos(ro).toFixed(7), s = Math.sin(ro).toFixed(7), q = ro ? `mat2(${c},${s},-${s},${c})*q` : 'q'; return `fz(${q}/${L.toFixed(1)},${AT[k]},${no},${n})`; };   // 揺らぎの名前 → 板の式(q=絵の左上からの m)
const COMMON = `
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D tA, tB; uniform vec4 uFace; uniform vec4 uGrid; uniform vec4 uM; uniform int uSeed; uniform float uSd0; uniform vec4 uWorld; uniform ivec2 uOrg; uniform ivec2 uBI[${LATS}]; uniform vec2 uBF[${LATS}]; uniform vec2 uWM; uniform float uK, uMask, uLand; uniform vec4 uTown[24]; uniform int uTowns; uniform float uTownH[24];
// uFace=面の左上(切り出しの中の列,行)・絵の1辺の画素・余白  uGrid.z=特徴の表の一辺  uM=1面のm(東西,南北)。位置 P は、基準の面 uOrg(整数)からの差で持つ(32ビット小数の丸めで模様が出ないため)。uK=絵1枚が面の何倍の広さか(1=面1つ、1/2=面の4分の1)
float h3(ivec3 v,int k){ int t=v.x*374761393+v.y*668265263+v.z*1274126177+k*2147483647; t=(t^int(uint(t)>>13u))*1274126177; return float(uint(t^int(uint(t)>>16u)))/4294967296.*2.-1.; }
float h2(ivec2 v,int k){ return h3(ivec3(v,k),uSeed+77); }
float n2(vec2 p,int k){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); ivec2 q=ivec2(i); return mix(mix(h2(q,k),h2(q+ivec2(1,0),k),f.x),mix(h2(q+ivec2(0,1),k),h2(q+ivec2(1,1),k),f.x),f.y); }
float fb(vec2 p,int k,int n){ float a=1.,s=0.,w=0.; for(int i=0;i<n;i++){ s+=a*n2(p,k+i); w+=a*a; a*=.55; p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; } return s/sqrt(w)*1.9; }
// 場所の決まりの揺らぎ(face_land.js の表 FB)。q=絵の左上からの差(波の大きさ単位)、at=表の番号。左上の番号と端数は倍精度で先に求めてある
float fz(vec2 q,int at,int k,int n){ float a=1.,s=0.,w=0.; for(int i=0;i<n;i++){ vec2 t=uBF[at+i]+q,c=floor(t),f=t-c; f=f*f*f*(f*(f*6.-15.)+10.); ivec2 g=ivec2(c)+uBI[at+i]; s+=a*mix(mix(h2(g,k+i),h2(g+ivec2(1,0),k+i),f.x),mix(h2(g+ivec2(0,1),k+i),h2(g+ivec2(1,1),k+i),f.x),f.y); w+=a*a; a*=.55; q=mat2(1.6,1.2,-1.2,1.6)*q; } return s/sqrt(w)*1.9; }
vec4 fa(ivec2 i){ return texelFetch(tA,clamp(i,ivec2(0),ivec2(int(uGrid.z)-1)),0); } vec4 fbx(ivec2 i){ return texelFetch(tB,clamp(i,ivec2(0),ivec2(int(uGrid.z)-1)),0); }
vec4 bil(vec2 P,bool b){ vec2 f=P-.5,i=floor(f); f-=i; ivec2 q=ivec2(i)+uOrg; vec4 A=b?fbx(q):fa(q),B=b?fbx(q+ivec2(1,0)):fa(q+ivec2(1,0)),C=b?fbx(q+ivec2(0,1)):fa(q+ivec2(0,1)),D=b?fbx(q+ivec2(1,1)):fa(q+ivec2(1,1)); return mix(mix(A,B,f.x),mix(C,D,f.x),f.y); }
float cr(float a,float b,float c,float d,float t){ return b+.5*t*(c-a+t*(2.*a-5.*b+4.*c-d+t*(3.*(b-c)+d-a))); }
float base(vec2 P){ vec2 f=P-.5,i=floor(f); f-=i; ivec2 q=ivec2(i)+uOrg; float r[4]; for(int a=0;a<4;a++){ ivec2 w=q+ivec2(-1,a-1); r[a]=cr(fa(w).x,fa(w+ivec2(1,0)).x,fa(w+ivec2(2,0)).x,fa(w+ivec2(3,0)).x,f.x); } return cr(r[0],r[1],r[2],r[3],f.y); }
vec2 PL(vec2 P){ return (P-uFace.xy)*uWM; }
float lakeAt(vec2 P){ vec2 q=PL(P); if(uLand>.5) return smoothstep(.44,.56,bil(P+vec2(${fz('k1')},${fz('k2')})*${LAKE_WARP.toFixed(3)},false).w); return smoothstep(.44,.56,bil(P+vec2(${fz('l1')},${fz('l2')})*.16,false).w); }
vec2 PX(vec2 frag){ return uFace.xy+(frag-uFace.w)/uFace.z; }      // 画素 → 世界の画素(列,行)
vec2 PM(vec2 P){ return (P+vec2(uOrg))*uM.xy; }                          // → 平らなm(原点=切り出しの左上)
vec4 pack(float h,float f){ float v=clamp((h+4000.)/16000.,0.,.999999)*255.; vec3 e=vec3(floor(v),0.,0.); v=fract(v)*255.; e.y=floor(v); e.z=floor(fract(v)*255.); return vec4(e/255.,f); }
// 川までの距離(m)。24ビットに詰めてある
float dec(vec4 D){ return D.z>0.?(floor(D.x*255.+.5)+(floor(D.y*255.+.5)+floor(D.w*255.+.5)/255.)/255.)/255.*8000.:8000.; }
float sn(float x){ return abs(x)<.3?x*(1.-x*x/6.+x*x*x*x/120.):sin(x); }   // 小さい角の sin(端末の sin は小さい値で粗い)
float unpackH(vec4 c){ vec3 e=floor(c.xyz*255.+.5); return (e.x+e.y/255.+e.z/65025.)/255.*16000.-4000.; }
`;
const FS_H = COMMON + `
uniform sampler2D tD; uniform float uGully; out vec4 o;
float dAt(ivec2 i){ return dec(texelFetch(tD,clamp(i,ivec2(0),textureSize(tD,0)-1),0)); }
// 揺らぎ(face_ground.js の gauss と同じ値)。xyz の傾きも返す。1画素より細かい揺らぎは、網目模様になるので足さない
uniform ivec3 uI[NOCT]; uniform vec3 uF[NOCT]; uniform vec2 uL0; uniform ivec2 uGI[6]; uniform vec2 uGF[6];
vec4 gs(vec3 p){ float v=0.; vec3 d=vec3(0.); float L=${TOP_L.toFixed(1)}; for(int k=0;k<NOCT;k++){ float fk=float(k); vec3 u=p/L+uF[k],i=floor(u),f=u-i,s=f*f*(3.-2.*f),ds=6.*f*(1.-f); ivec3 q=ivec3(i)+uI[k]; int kk=k+uSeed;
  float a=h3(q,kk),b=h3(q+ivec3(1,0,0),kk),c=h3(q+ivec3(0,1,0),kk),e=h3(q+ivec3(1,1,0),kk),a1=h3(q+ivec3(0,0,1),kk),b1=h3(q+ivec3(1,0,1),kk),c1=h3(q+ivec3(0,1,1),kk),e1=h3(q+ivec3(1,1,1),kk);
  float x0=mix(mix(a,b,s.x),mix(c,e,s.x),s.y),x1=mix(mix(a1,b1,s.x),mix(c1,e1,s.x),s.y),w=pow(.5,.8*fk)*smoothstep(1.6,3.6,L/(uM.x/uFace.z)); if(w<=0.) break; v+=w*mix(x0,x1,s.z);
  if(k<4) d+=w/L*ds*vec3(mix(mix(b-a,e-c,s.y),mix(b1-a1,e1-c1,s.y),s.z),mix(mix(c,e,s.x)-mix(a,b,s.x),mix(c1,e1,s.x)-mix(a1,b1,s.x),s.z),x1-x0); L*=.5; } return vec4(v,d)/uSd0; }
// 谷すじ: 斜面の下る向きに沿った縞を、大きい物から小さい物へ、できた斜面に沿って重ねる
vec2 gully(vec2 p,vec2 sl,float dry){ float H=0.,F=0.,L=3400.,am=.125,m0=smoothstep(.0,.16,length(sl)); for(int k=0;k<6;k++){ float m=length(sl); if(m<1e-4) break; vec2 dir=vec2(-sl.y,sl.x)/m, c=p/L+uGF[k], i=floor(c), f=c-i; float s=0.,w=0.; vec2 dv=vec2(0.);
  for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ ivec2 q=ivec2(i)+uGI[k]+ivec2(a,b); vec2 r=vec2(a,b)+.5+.45*vec2(h2(q,40+k),h2(q,50+k))-f; float g=exp(-2.4*dot(r,r)), ph=dot(r,dir)*6.2831+3.14*h2(q,60+k); s+=g*cos(ph); dv-=g*sin(ph)*dir*-1.; w+=g; }
  s/=w; dv/=w; float A=am*L*min(m,.55)*(1.-.5*exp(-m*14.)); float sh=1.-abs(s)*1.25; s=mix(s,sh,.35+.3*dry); H+=A*s; F+=(-s)*exp2(-float(k)*.45); sl+=dv*A*6.2831/L*.8; L*=.52; am*=.80; if(L<uM.x/uFace.z*2.2) break; } return vec2(H,F*m0); }
void main(){ vec2 P=PX(gl_FragCoord.xy); vec4 A=bil(P,false),B=bil(P,true); float sd=A.y,off=A.z;
  vec2 loc=(gl_FragCoord.xy-uFace.w)/uFace.z-.5*uK; float dlo=loc.x/uWorld.x*6.283185307,dla=-loc.y/uWorld.y*3.141592654,lo=uL0.x+dlo,la=uL0.y+dla,R=uWorld.z;
  float cA=cos(la),cB=cos(lo),sB=sin(lo),dA=-2.*sin(uL0.y+dla*.5)*sn(dla*.5),dB=-2.*sin(uL0.x+dlo*.5)*sn(dlo*.5),dS=2.*cos(uL0.x+dlo*.5)*sn(dlo*.5); vec3 S=R*vec3(dA*cB+cos(uL0.y)*dB,dA*sB+cos(uL0.y)*dS,2.*cos(uL0.y+dla*.5)*sn(dla*.5)),E=vec3(-sB,cB,0.),So=vec3(sin(la)*cB,sin(la)*sB,-cA);
  vec4 G=gs(S); float g=G.x; vec2 dg=vec2(dot(G.yzw,E),dot(G.yzw,So));
  vec4 D=texelFetch(tD,ivec2(gl_FragCoord.xy),0); float d=dec(D),w=D.z*200.; float near=0.;
  if(w>0.){ float fl=max(w*2.,30.),V=min(7900.,fl+600.+VW*sd),t=clamp((d-fl)/(V-fl),0.,1.),k=-2.+4.*t*t*(3.-2.*t),hh=clamp(.5+.5*(g-k)/.9,0.,1.); near=1.-t; k=mix(g,k,hh)-.9*hh*(1.-hh); if(hh>.02){ g=k; ivec2 I=ivec2(gl_FragCoord.xy); vec2 n=vec2(dAt(I+ivec2(2,0))-dAt(I-ivec2(2,0)),dAt(I+ivec2(0,2))-dAt(I-ivec2(0,2))); dg=mix(dg,length(n)>1e-3?normalize(n)*24.*t*(1.-t)/(V-fl):vec2(0.),hh); } }
  float e=.02; vec2 db=vec2(base(P+vec2(e,0.))-base(P-vec2(e,0.)),base(P+vec2(0.,e))-base(P-vec2(0.,e)))/(2.*e)/uM.xy; float lk=lakeAt(P); float h=base(P)+sd*(g-off)*(1.-lk); vec2 sl=db+sd*dg; float F=0.;
  if(uGully>0.){ float fade=(1.-lk)*smoothstep(0.,140.,h)*smoothstep(0.,.35,1.-near*.9); vec2 q=gully(P*uWM,sl,B.y); h+=q.x*uGully*fade; F=q.y*fade; }
  // 整地: 市場町より上の町の中を平らにする(face_ground.js の flats と同じ輪)。高さを渡された町だけ。川の上は除く
  vec2 pf=PM(P); for(int i=0;i<uTowns;i++) if(uTownH[i]>-1e4){ float r=length(pf-uTown[i].xy),e=uTown[i].z; if(r<e*1.6){ float k=smoothstep(e,e*1.6,r); if(w>0.) k=max(k,smoothstep(w*2.5+40.,w*.6+8.,d)); h=mix(uTownH[i],h,k); } }
  o=pack(h,clamp(.5+.22*F,0.,1.)); }`;
const FS_C = COMMON + `
uniform sampler2D tH,tD,tS; uniform vec3 uSun; uniform float uNow,uSet; out vec4 o;
float H(ivec2 i){ return unpackH(texelFetch(tH,i,0)); }
float st(float a,float b,float x){ return smoothstep(a,b,x); }
void main(){ ivec2 I=ivec2(gl_FragCoord.xy)+ivec2(int(uFace.w)); vec2 P=uFace.xy+gl_FragCoord.xy/uFace.z,p=PM(P); vec2 px=uM.xy/uFace.z; float h=H(I); vec2 s=vec2(H(I+ivec2(1,0))-H(I-ivec2(1,0)),H(I+ivec2(0,1))-H(I-ivec2(0,1)))/(2.*px); float sl=length(s);
  vec4 D=texelFetch(tD,I,0); float d=dec(D),w=D.z*200.;
  float lk=lakeAt(P),sea=max(st(.6,-.6,h/max(1.,sl*px.x)),st(.35,.65,lk));
  if(uNow>.5){ float n=sin(p.x*.013)*cos(p.y*.011); vec3 c=sl<.08&&n>.2?vec3(.72,.65,.36):vec3(.52,.62,.36); if(sl>.35)c=vec3(.5,.48,.44); else if(sl>.2)c=c*.6+vec3(.5,.48,.44)*.4; if(h<0.||d<w*.5)c=vec3(.37,.56,.71); vec3 N=normalize(vec3(-s.x,1.,-s.y)); o=vec4(sqrt(c*(.62+.6*max(0.,dot(N,normalize(vec3(-.6,1.,.5)))))*.8),1.); return; }
  vec2 q=PL(P); vec2 W=vec2(${fz('wx')},${fz('wz')})*.22; vec4 B=bil(P+W,true); if(uLand>.5) B.xyz=bil(P+vec2(${fz('cx')},${fz('cz')})*${CLIM_WARP.toFixed(3)},true).xyz; float tree=B.x,dry=B.y,warm=B.z,fq=B.w; float fl=texelFetch(tH,I,0).w*2.-1.;
  float big=${fz('big')},mid=${fz('mid')},fine=${fz('fine')},pat=${fz('pat')};
  float river=uLand>.5?(${exprOf('river')}):(w>0.?st(1500.+w*8.,w,d):0.); ${glsl(['flat_', 'tl', 'rk', 'shore'])}
  // 草と土(乾きで緑→わら色→赤茶の土)
  vec3 grass=mix(vec3(.150,.185,.062),vec3(.300,.245,.120),st(.1,.6,dry+.10*big+.10*pat)); vec3 soil=mix(vec3(.375,.275,.175),vec3(.33,.215,.135),st(-.6,.8,pat)); soil=mix(soil,vec3(.50,.42,.31),st(.15,.8,fl+.35*pat)*.55); soil*=1.-.22*st(.1,.9,big-.4*fl); grass=mix(grass,soil,st(.45,.9,dry+.08*mid)); grass*=1.+.16*big+.12*pat+.10*mid+.07*fine; grass=mix(grass,grass*vec3(.72,.95,.6),max(0.,fl)*st(.9,.2,dry)*.6);
  // 岩: 急な所と、木の限界より上。境は揺らぎでぼかす
  float str=st(.4,.9,dry)*st(.12,.4,sl)*sin(h/23.+2.*mid+big)*.13; vec3 rock=mix(vec3(.205,.190,.170),vec3(.34,.24,.165),st(.4,.9,dry))*(1.+.18*mid+.16*fine-.22*max(0.,fl));
  vec3 c=mix(grass,rock,rk)*(1.+str);
  // 森: 気候の木の多さを、揺らぎ・水の集まる谷すじ・傾きで割りふる。乾いた土地では谷すじと川ぞいだけに残る
  ${glsl(['fs', 'wood'])} float fo=wood*(uLand>.5?shore:1.);
  // 街・村・畑: 近い絵(面1つより小さい絵)は、住む所の1つずつから決まりどおりに。遠い絵は、渡された割合を目安に、平らで川に近い所から
  float dom=0.,town=0.,farm=0.; if(uSet>.5){ vec4 S=texelFetch(tS,I,0); float dr=2.-2.*S.x,de=2.-2.*S.y,kd=S.z; town=${exprOf('town')}; farm=${exprOf('farm')}; } else { for(int i=0;i<uTowns;i++){ vec4 t=uTown[i]; float r=length(p-t.xy),e=t.z*(1.+.22*fb(p/(t.z*.9+80.),31,2)); dom=max(dom,st(t.w*1.25,t.w*.25,r)); town=max(town,st(e*1.12,e*.8,r)); }
  float fm=.75*big+.35*mid+1.1*river+1.5*dom-3.*(1.-flat_)-1.5*st(.65,.95,dry)*(1.-river); farm=st(-.12,.12,fm-fq)*flat_*(uLand>.5?shore:1.); }
  vec2 cp=uBF[${CROP}]+mat2(.94,.34,-.34,.94)*q/vec2(330.,210.)+.35*vec2(mid,fine); ivec2 ci=ivec2(floor(cp))+uBI[${CROP}]; float cr1=h2(ci,71),cr2=h2(ci,72); vec2 cf=abs(fract(cp)-.5); vec3 fc=mix(vec3(.155,.200,.060),vec3(.330,.270,.125),st(-.5,.6,cr1)); fc=mix(fc,vec3(.215,.150,.095),st(.35,.6,cr2)); fc*=1.+.12*cr1; fc=mix(fc,vec3(.09,.12,.05),st(.42,.5,max(cf.x,cf.y))*.55);
  vec3 fcol=mix(mix(vec3(.040,.066,.040),vec3(.050,.082,.030),st(.3,.6,warm)),vec3(.036,.084,.026),st(.8,1.,warm)*st(.5,.1,dry)); fcol*=1.+.18*mid+.20*fine+.12*big;
  fo*=(1.-farm*.92)*(1.-town*uSet); c=mix(c,fc,farm); c=mix(c,fcol,fo);
  // しるしの絵(近くで木を立てる所を読むため): 森・街・畑・水
  if(uMask>.5){ o=vec4(fo,town,farm,max(sea,w>0.?st(w*.5+6.,w*.5,d):0.)); return; }
  // 雪
  float snl=mix(1500.,5200.,warm)+300.*big-250.*fl; float sn=st(-200.,300.,h-snl)*st(1.1,.6,sl); c=mix(c,vec3(.78,.81,.86),sn);
  // 川ぞいの緑・川・海辺・街
  c=mix(c,mix(vec3(.10,.15,.05),c,.35),st(420.+w*3.,w*.5,d)*step(1.,w)*(1.-town)*.8);
  c=mix(c,vec3(.44,.38,.27),st(9.,1.,h)*st(-2.,.5,h)*st(.05,.0,sl)*.8*(1.-uLand*max(fo,farm)));
  float cell=h2(ivec2(floor(p/max(px.x*1.3,34.))),81); vec3 tc=mix(vec3(.31,.255,.205),vec3(.43,.36,.29),st(-.6,.7,cell)); tc=mix(tc,vec3(.21,.12,.085),st(.1,.6,h2(ivec2(floor(p/max(px.x*1.3,34.))),82))*.7); c=mix(c,tc,town*(.80+.20*cell)*step(0.,h));
  // 光: 高さの傾きだけから。森は木の高さぶん、こぶを足す(1画素が3mより細かい絵では、立体の木に任せて消す)
  vec2 bp=fo*vec2(${fz('b1')},${fz('b2')})*.16; float ht=18.*fo*(1.-sn)+town*(5.+6.*cell); vec2 hs=clamp(vec2(dFdx(ht),dFdy(ht))/px.x,-.6,.6)*(1.-sea)*st(.6,3.,px.x); bp+=hs; vec3 N=normalize(vec3(-s.x-bp.x,1.,-s.y-bp.y)); float li=max(0.,dot(N,uSun)); vec3 col=c*(li*vec3(2.45,2.22,1.86)+(.55+.45*N.y)*(1.-.28*max(0.,fl))*vec3(.33,.40,.52));
  // 水: 深いほど濃い。水のしるしは a=0(実時間の側で空の映りを足す)
  float cov=w>0.?clamp((max(w,px.x*.8)*.5-d)/px.x+.5,0.,1.)*min(1.,.5+w/px.x):0.; float wt=max(sea,cov*step(0.,h)); vec3 wc=mix(vec3(.032,.082,.100),vec3(.014,.045,.085),st(0.,-60.,h+6.*big)); if(sea<.5||lk>.3) wc=vec3(.026,.050,.060); col=mix(col,wc*1.6,wt);
  o=vec4(sqrt(clamp(col*.62,0.,1.)),1.-wt); }`;
const VS_Q = `precision highp float; in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }`;
const VS_D = `precision highp float; in vec3 position; in vec4 aSeg; in vec2 aW; uniform vec4 uD; flat out vec4 vS; flat out float vW;
void main(){ vec2 a=aSeg.xy,b=aSeg.zw,t=b-a; float l=max(length(t),1.); t/=l; vec2 n=vec2(-t.y,t.x); vec2 p=mix(a-t*aW.y,b+t*aW.y,position.x)+n*position.y*aW.y; vS=aSeg; vW=aW.x; vec2 q=(p-uD.xy)/uD.zw*2.-1.; gl_Position=vec4(q,0.,1.); }`;
const FS_D = `precision highp float; uniform vec4 uD; uniform float uS; flat in vec4 vS; flat in float vW; out vec4 o; void main(){ vec2 vP=uD.xy+gl_FragCoord.xy/uS*uD.zw,a=vS.xy,t=vS.zw-a; float k=clamp(dot(vP-a,t)/max(dot(t,t),1.),0.,1.),d=length(vP-a-t*k); if(d>7990.) discard; vec3 e; float v=d/8000.*255.; e.x=floor(v); v=fract(v)*255.; e.y=floor(v); e.z=floor(fract(v)*255.); o=vec4(e.xy/255.,min(1.,vW/200.),e.z/255.); gl_FragDepth=d/8000.; }`;

const VS_P = `precision highp float; in vec3 position; in vec4 aS; in float aK; uniform vec4 uD; flat out vec4 vS; flat out float vK; void main(){ float R=max(aS.z*2.,aS.z+(aS.w-aS.z)*2.); vS=aS; vK=aK; gl_Position=vec4((aS.xy+position.xy*R-uD.xy)/uD.zw*2.-1.,0.,1.); }`;
const FS_P = `precision highp float; uniform vec4 uD; uniform float uS; flat in vec4 vS; flat in float vK; out vec4 o; void main(){ float d=length(uD.xy+gl_FragCoord.xy/uS*uD.zw-vS.xy),dr=max(0.,d-vS.z)/max(1.,vS.w-vS.z),de=d/vS.z; o=vec4(max(0.,1.-dr*.5),max(0.,1.-de*.5),de<2.?vK:0.,1.); }`;

// ---- 実時間の側: 網に絵を貼り、空気でかすませる ----
export const AIR = `uniform float uHaze; uniform vec3 uSunW;
vec3 sky(vec3 v){ float u=max(v.y,0.); vec3 c=mix(vec3(.66,.79,.93),vec3(.10,.27,.62),1.-exp(-u*5.)); float m=max(0.,dot(v,uSunW)); return c+vec3(.35,.28,.18)*pow(m,24.)*.5+vec3(.10,.08,.05)*pow(m,4.); }
// 空気: 青い光ほど散る(レイリー散乱の比 5.8:13.5:33.1)+もや。高い所ほど薄い
float den(float y0,float y1,float H){ float d=(y0-y1)/H; return abs(d)>1e-3?(exp(-max(y1,-300.)/H)-exp(-max(y0,-300.)/H))/d:exp(-max(y0,0.)/H); }
vec3 air(vec3 c,vec3 cam,vec3 pos){ vec3 v=pos-cam; float L=length(v); v/=L; float a=den(cam.y,pos.y,7500.),b=den(cam.y,pos.y,1500.); vec3 T=exp(-L*uHaze*(vec3(5.8,13.5,33.1)*1e-6*.40*a+vec3(7e-6)*b)); vec3 h=normalize(vec3(v.x,max(v.y,.0)+.02,v.z)); return c*T+sky(h)*mix(vec3(1.),vec3(.66,.84,1.06),T.g)*(1.-T); }
vec3 tone(vec3 c){ c=c*1.18; c=c*(1.+c*.12)/(1.+.62*c*c*.5+.30*c); return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
const VS_M = `precision highp float; precision highp sampler2D; in vec3 position; uniform mat4 viewMatrix,projectionMatrix; uniform sampler2D tH; uniform vec4 uO; uniform float uN,uEx; uniform vec3 cameraPosition; out vec2 vU; out vec3 vP;
float up(vec4 c){ vec3 e=floor(c.xyz*255.+.5); return (e.x+e.y/255.+e.z/65025.)/255.*16000.-4000.; }
void main(){ vec2 u=position.xy; float h=max(0.,up(texelFetch(tH,ivec2(u*(uN-1.)+.5),0))); vec3 p=vec3(uO.x+u.x*uO.z,h*uEx-position.z*900.,uO.y+u.y*uO.w); vec2 d=p.xz-cameraPosition.xz; p.y-=dot(d,d)/(2.*6371000.); vP=p; vU=vec2(u.x,u.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FS_M = `precision highp float; precision highp sampler2D; in vec2 vU; in vec3 vP; uniform sampler2D tC,tN; uniform vec3 cameraPosition; uniform float uNow; uniform vec3 uEdge; ` + AIR + ` out vec4 o;
void main(){ vec4 t=texture(tC,vU); vec3 c=t.rgb*t.rgb/.62; if(uNow>.5){ o=vec4(t.rgb*t.rgb,1.); return; } vec3 v=normalize(vP-cameraPosition); float L=length(vP-cameraPosition);
  // 近くで絵がぼけないよう、細かい模様をかけ足す(Unity・Frostbite の近くの細かい絵と同じ役)
  float dt=texture(tN,vP.xz/2300.).r*.6+texture(tN,vP.zx/610.).r*.4; c*=mix(1.,.62+.76*dt,t.a*exp(-L/60000.)); c*=mix(1.,.70+.60*texture(tN,vP.xz/170.).r,t.a*exp(-L/7000.));
  float wt=1.-t.a; if(wt>.02){ vec3 n=normalize(vec3((dt-.5)*.05,1.,(texture(tN,vP.zx/1700.).r-.5)*.05)),r=reflect(v,n); float f=.05+.95*pow(1.-max(0.,-v.y),4.5); c=mix(c,mix(c,sky(vec3(r.x,abs(r.y)*.6,r.z)),min(.8,f)),wt); c+=wt*vec3(1.,.92,.75)*pow(max(0.,dot(r,uSunW)),160.)*.9; }
  c=air(c,cameraPosition,vP); c=mix(c,sky(vec3(v.x,.02,v.z)),smoothstep(uEdge.z*.62,uEdge.z*.98,length(vP.xz-uEdge.xy))); o=vec4(tone(c),1.); }`;
const FS_S = `precision highp float; in vec3 vD; ` + AIR + ` out vec4 o; void main(){ vec3 v=normalize(vD); o=vec4(tone(sky(v)*vec3(.97,.99,1.)),1.); }`;
const VS_S = `precision highp float; in vec3 position; uniform mat4 viewMatrix,projectionMatrix; out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;

export class FaceFar {
  // THREE, 描く板, 地面(FaceGround), 街の一覧[{X,Y,edge,domain}], now=今の色の決まりで描く(比べる時だけ)
  constructor(THREE, R, ground, towns = [], {now = false, land = null, noct = 11, maxRes = 2048, haze = 1, ex = 1, sun = [-.70, .40, .32]} = {}) {
    Object.assign(this, {THREE, R, land, noct, g: ground, map: ground.map, now, maxRes, ex}); const M = this.map, n = M.n; this.faces = new Map(); this.stat = {bakes: 0, bakeMs: 0};
    const s = new THREE.Vector3(...sun).normalize(); ground.gauss(1, 60); const midY = M.r0 + n / 2, [mx, mz] = ground.mPerPx(midY); this.mx = mx; this.mz = mz;
    // 特徴の表(面1つ=数字8つ)。境目は焼く時に混ぜる
    const A = new Float32Array(n * n * 4), B = new Float32Array(n * n * 4); this.feat = [];
    const qn = p => { p = Math.min(.98, Math.max(.0005, p)); const t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p))), z = t - (2.30753 + .27061 * t) / (1 + .99229 * t + .04481 * t * t); return p < .5 ? z : -z; };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const f = faceFeature(M, ground, M.r0 + i, M.c0 + j), k = (i * n + j) * 4; this.feat.push(f); A.set([f.h, f.sd, ground.nodeOff(M.r0 + i, M.c0 + j), [2, 3].includes(M.get('種類', M.r0 + i, M.c0 + j)) ? 1 : 0], k); B.set([...(land ? climSmooth(M)[i * n + j] : [f.tree, f.dry, f.warm]), qn(f.farm)], k); }
    const tex = a => { const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.u = {tA: {value: tex(A)}, tB: {value: tex(B)}, uFace: {value: new THREE.Vector4()}, uOrg: {value: new THREE.Vector2()}, uK: {value: 1}, uMask: {value: 0}, uGI: {value: new Int32Array(12)}, uGF: {value: Array.from({length: 6}, () => new THREE.Vector2())}, uGrid: {value: new THREE.Vector4(M.c0, M.r0, n, 0)}, uM: {value: new THREE.Vector4(mx, mz, 0, 0)}, uI: {value: new Int32Array(noct * 3)}, uF: {value: Array.from({length: noct}, () => new THREE.Vector3())}, uL0: {value: new THREE.Vector2()}, uSeed: {value: ground.seed}, uSd0: {value: ground._sd}, uWorld: {value: new THREE.Vector4(M.W, M.H, 40075e3 / 2 / Math.PI, 0)},
      tD: {value: null}, tH: {value: null}, tS: {value: null}, uLand: {value: land ? 1 : 0}, uSet: {value: 0}, uBI: {value: new Int32Array(LATS * 2)}, uBF: {value: Array.from({length: LATS}, () => new THREE.Vector2())}, uWM: {value: land ? new THREE.Vector2(WORLD_M, WORLD_M) : new THREE.Vector2(mx, mz)}, uGully: {value: now ? 0 : 1}, uTown: {value: Array.from({length: 24}, () => new THREE.Vector4())}, uTowns: {value: 0}, uTownH: {value: new Float32Array(24).fill(-1e5)}, uSun: {value: s}, uNow: {value: now ? 1 : 0}};
    const raw = (v, f, o = {}) => new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: this.u, depthTest: false, depthWrite: false, ...o});
    this.mH = raw(VS_Q, FS_H.replaceAll('NOCT', String(noct)).replaceAll('VW', now ? '4.' : '9.')); this.mC = raw(VS_Q, FS_C); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mH); this.q.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.q); this.cam0 = new THREE.Camera();
    // 川: 線1本ごとに、谷の幅の帯を描いて近い方の距離を残す
    const seg = [], sw = [], box = []; for (const ln of ground.rivers().lines) { const i0 = sw.length / 2, xs = ln.pts.map(p => (p[0] - M.c0) * mx), zs = ln.pts.map(p => (p[1] - M.r0) * mz); const V = Math.min(7900, Math.max(ln.w * 2, 30) + 650 + (now ? 4.6 : 9.5) * Math.max(ground.reliefOf(ln.r, ln.c), 8)); for (let m = 1; m < ln.pts.length; m++) { const a = ln.pts[m - 1], b = ln.pts[m]; seg.push((a[0] - M.c0) * mx, (a[1] - M.r0) * mz, (b[0] - M.c0) * mx, (b[1] - M.r0) * mz); sw.push(ln.w, V); } box.push([Math.min(...xs) - V, Math.min(...zs) - V, Math.max(...xs) + V, Math.max(...zs) + V, i0, sw.length / 2]); }
    this.seg = seg; this.sw = sw; this.box = box;   // box=川1本の外箱(谷の幅まで)と、線の番号の始まりと終わり
    this.uDv = {uD: {value: new THREE.Vector4()}, uS: {value: 1}}; this.mD = new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: VS_D, fragmentShader: FS_D, uniforms: this.uDv, side: THREE.DoubleSide});
    // 住む所1つ=四角1枚。重なった所は近い方を残す(赤=畑の輪の近さ、緑=縁の近さ、青=種類の濃さ)
    this.mS = new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: VS_P, fragmentShader: FS_P, uniforms: this.uDv, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor});
    this.towns = towns.map(t => [(t.X - M.c0) * mx, (t.Y - M.r0) * mz, t.edge, Math.max(t.domain * .8, t.edge * 1.6)]).sort((a, b) => b[2] - a[2]);
    this.scr = new Map(); this.grids = new Map(); this.scene = new THREE.Scene();
    this.um = {tN: {value: this.noise()}, uHaze: {value: haze}, uSunW: {value: s}, uNow: {value: now ? 1 : 0}, uEx: {value: ex}, uEdge: {value: new THREE.Vector3(n * mx / 2, n * mz / 2, n / 2 * Math.min(mx, mz))}};
    if (!now) { const sm = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: VS_S, fragmentShader: FS_S, uniforms: this.um, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth})); sm.frustumCulled = false; sm.renderOrder = 9; this.scene.add(sm); } else this.scene.background = new THREE.Color(0xcfd8e3);
  }
  noise() { const N = 256, a = new Uint8Array(N * N), T = this.THREE; let q = 7; const f = new Float32Array(N * N); for (let o = 0; o < 5; o++) { const c = 8 << o, L = Float32Array.from({length: c * c}, () => (q = (q * 16807) % 2147483647) / 2147483647 - .5); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * c, v = y / N * c, i = u | 0, j = v | 0, s = u - i, t = v - j, w = (p, r) => L[(r % c) * c + p % c]; f[y * N + x] += (w(i, j) * (1 - s) * (1 - t) + w(i + 1, j) * s * (1 - t) + w(i, j + 1) * (1 - s) * t + w(i + 1, j + 1) * s * t) * Math.pow(.72, o); } } for (let i = 0; i < N * N; i++) a[i] = Math.max(0, Math.min(255, 128 + 200 * f[i]));
    const t = new T.DataTexture(a, N, N, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
  scratch(k, s, depth) { const T = this.THREE, id = k + s; let r = this.scr.get(id); if (!r) { r = new T.WebGLRenderTarget(s, s, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: !!depth, generateMipmaps: false}); this.scr.set(id, r); } return r; }
  grid(n) { let g = this.grids.get(n); if (g) return g; const T = this.THREE, N = n + 1, P = [], ix = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) P.push(j / n, i / n, 0); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = i * N + j; ix.push(k, k + N, k + 1, k + 1, k + N, k + N + 1); }
    // すそ: 隣と網の細かさが違う所のすき間をふさぐ
    const side = f => { const b = P.length / 3; for (let i = 0; i < N; i++) { const k = f(i); P.push(P[k * 3], P[k * 3 + 1], 0, P[k * 3], P[k * 3 + 1], 1); } for (let i = 0; i < n; i++) { const k = b + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }; side(i => i); side(i => n * N + i); side(i => i * N); side(i => i * N + n);
    g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); this.grids.set(n, g); return g; }
  pass(mat, rt) { this.q.material = mat; this.R.setRenderTarget(rt); this.R.render(this.qs, this.cam0); }
  // (r,c は絵の左上の位置。面の途中でもよい。k=絵1枚が面の何倍の広さか)
  dist(r, c, res, mg, k = 1) { const T = this.THREE, M = this.map, s = res + mg * 2, rt = this.scratch('D', s, true), fx = (c - M.c0) * this.mx, fz = (r - M.r0) * this.mz, wx = s / res * k * this.mx, wz = s / res * k * this.mz, x0 = fx - mg / res * k * this.mx, z0 = fz - mg / res * k * this.mz; this.uDv.uD.value.set(x0 - fx, z0 - fz, wx, wz); this.uDv.uS.value = s;
    const S = [], W = [], G = this.seg; for (const B of this.box) if (B[2] > x0 && B[0] < x0 + wx && B[3] > z0 && B[1] < z0 + wz) for (let i = B[4]; i < B[5]; i++) { const a = G[i * 4], b = G[i * 4 + 1], e = G[i * 4 + 2], f = G[i * 4 + 3], V = this.sw[i * 2 + 1]; if (Math.max(a, e) + V < x0 || Math.min(a, e) - V > x0 + wx || Math.max(b, f) + V < z0 || Math.min(b, f) - V > z0 + wz) continue; S.push(a - fx, b - fz, e - fx, f - fz); W.push(this.sw[i * 2], V); }
    const R = this.R, old = R.autoClear; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(true, true, false); if (S.length) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aSeg', new T.InstancedBufferAttribute(new Float32Array(S), 4)); g.setAttribute('aW', new T.InstancedBufferAttribute(new Float32Array(W), 2)); g.instanceCount = W.length / 2; const m = new T.Mesh(g, this.mD), sc = new T.Scene(); m.frustumCulled = false; sc.add(m); R.autoClear = false; R.render(sc, this.cam0); R.autoClear = old; g.dispose(); } return rt; }
  // 住む所の絵(近い絵だけ)。場所と輪は face_land.js から読む
  settle(r, c, res, mg, k) { const T = this.THREE, M = this.map, s = res + mg * 2, rt = this.scratch('S', s), e = mg / res * k, W = s / res * k, L = this.land.within(c - e, r - e, c - e + W, r - e + W), A = [], B = []; this.uDv.uD.value.set(-e * this.mx, -e * this.mz, W * this.mx, W * this.mz); this.uDv.uS.value = s;
    for (const t of L) { A.push((t.X - c) * this.mx, (t.Y - r) * this.mz, t.edge, t.domain); B.push(t.kd); } const R = this.R, old = R.autoClear; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(true, false, false);
    if (B.length) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aS', new T.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aK', new T.InstancedBufferAttribute(new Float32Array(B), 1)); g.instanceCount = B.length; const m = new T.Mesh(g, this.mS), sc = new T.Scene(); m.frustumCulled = false; sc.add(m); R.autoClear = false; R.render(sc, this.cam0); R.autoClear = old; g.dispose(); } return rt; }
  // 色の絵を焼く前の用意(高さの絵の後)。住む所の絵は、面1つより小さい絵だけ
  ready(r, c, k, res, mg) { const u = this.u; u.uSet.value = this.land && k <= 1 ? 1 : 0; if (u.uSet.value) u.tS.value = this.settle(r, c, res, mg, k).texture; }
  // 焼く場所を決める。r,c=絵の左上(面の途中でもよい)、k=絵1枚が面の何倍の広さか。大きい数は倍精度で整数と端数に分けて渡す
  seat(r, c, k) { const u = this.u, M = this.map, x0 = (c - M.c0) * this.mx, z0 = (r - M.r0) * this.mz, W = this.mx * k, D = this.mz * k, fl = Math.floor, cj = fl(c - M.c0 + 1e-9), ci = fl(r - M.r0 + 1e-9);
    const near = this.towns.filter(t => t[0] + t[3] * 1.3 > x0 && t[0] - t[3] * 1.3 < x0 + W && t[1] + t[3] * 1.3 > z0 && t[1] - t[3] * 1.3 < z0 + D).slice(0, 24); near.forEach((t, i) => { u.uTown.value[i].set(t[0], t[1], t[2], t[3]); u.uTownH.value[i] = t[4] ?? -1e5; }); u.uTowns.value = near.length;
    u.uK.value = k; u.uOrg.value.set(cj, ci); this.o0 = [c - M.c0 - cj, r - M.r0 - ci];
    // 模様の基準: 決まりの版は世界の場所、前の見え方の版は切り出しの左上から
    const wx = this.land ? WORLD_M : this.mx, wz = this.land ? WORLD_M : this.mz, ox = this.land ? M.c0 : 0, oz = this.land ? M.r0 : 0; lattice((c - M.c0 + ox) * wx, (r - M.r0 + oz) * wz, u.uBI.value, u.uBF.value);
    for (let q = 0, L = 3400; q < 6; q++, L *= .52) { const a = (ox + cj) * wx / L, b = (oz + ci) * wz / L; u.uGI.value.set([fl(a), fl(b)], q * 2); u.uGF.value[q].set(a - fl(a), b - fl(b)); }
    u.uL0.value.set((c + .5 * k) / M.W * 2 * Math.PI, Math.PI / 2 - (r + .5 * k) / M.H * Math.PI); const S = this.g.sphere(c + .5 * k, r + .5 * k), o = [.37, .71, .13]; for (let q = 0, L = TOP_L; q < this.noct; q++, L /= 2) { const v = S.map((x, a) => x / L + q * o[a]), i = v.map(fl); u.uI.value.set(i, q * 3); u.uF.value[q].set(...v.map((x, a) => x - i[a])); } }
  // 高さの絵を焼く(seat の後)。mg=まわりの余白(画素)。川までの距離の傾きを2つ隣まで見るので、余白は3画素より広くとる(足りないと絵の端の1列だけ高さがずれて、細い段になる)
  high(r, c, k, res, mg, name) { const u = this.u; u.tD.value = this.dist(r, c, res, mg, k).texture; u.uFace.value.set(this.o0[0], this.o0[1], res / k, mg); const h = this.scratch(name, res + mg * 2); this.pass(this.mH, h); return h; }
  // 面の絵を1枚焼く(res=絵の一辺の画素、n=網の細かさ)
  bake(r, c, res, n, k = 1, key = r + ',' + c) { const T = this.THREE, t0 = performance.now(), u = this.u, R = this.R, prt = R.getRenderTarget(); this.seat(r, c, k);
    // 高さ(絵の細かさ)→ 色
    u.tH.value = this.high(r, c, k, res, 4, 'H').texture; this.ready(r, c, k, res, 4);
    const crt = new T.WebGLRenderTarget(res, res, {minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false}); crt.texture.anisotropy = 8; this.pass(this.mC, crt);
    // 高さ(網の点)。点 k は面の k/n の所。画素の真ん中が点に来るように半画素ずらす
    const N = n + 1, big = this.high(r, c, k, n, 3.5, 'G'), hrt = new T.WebGLRenderTarget(N, N, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthBuffer: false});
    if (!this.mCopy) this.mCopy = new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: VS_Q, fragmentShader: 'precision highp float; uniform sampler2D t; out vec4 o; void main(){ o=texelFetch(t,ivec2(gl_FragCoord.xy)+3,0); }', uniforms: {t: {value: null}}, depthTest: false, depthWrite: false}); this.mCopy.uniforms.t.value = big.texture; this.pass(this.mCopy, hrt); R.setRenderTarget(prt);
    const old = this.faces.get(key); if (old) this.drop(key);
    const mat = this.material({tH: {value: hrt.texture}, tC: {value: crt.texture}, uO: {value: new T.Vector4((c - this.map.c0) * this.mx, (r - this.map.r0) * this.mz, this.mx * k, this.mz * k)}, uN: {value: N}}), m = new T.Mesh(this.grid(n), mat); m.frustumCulled = false; this.scene.add(m);
    const f = {r, c, k, res, n, m, crt, hrt, mat}; this.faces.set(key, f); this.stat.bakes++; this.stat.bakeMs += performance.now() - t0; return f; }
  material(u) { const T = this.THREE; return new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: VS_M, fragmentShader: FS_M, side: T.DoubleSide, uniforms: {...this.um, ...u}}); }
  drop(key) { const f = this.faces.get(key); if (!f) return; this.scene.remove(f.m); f.crt.dispose(); f.hrt.dispose(); f.mat.dispose(); this.faces.delete(key); }
  // 見える面だけ、画面の画素に合う細かさで焼く。一度に焼くのは per 枚まで。残りの枚数を返す
  update(cam, hpx, per = 1e9) { const T = this.THREE, M = this.map; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), pp = 2 * Math.tan(cam.fov * Math.PI / 360) / hpx, want = [];
    for (let i = 0; i < M.n; i++) for (let j = 0; j < M.n; j++) { const x = j * this.mx, z = i * this.mz, b = new T.Box3(new T.Vector3(x, -9000, z), new T.Vector3(x + this.mx, 5000, z + this.mz)), key = (M.r0 + i) + ',' + (M.c0 + j), f = this.faces.get(key); if (!fr.intersectsBox(b)) { if (f) f.m.visible = false; continue; } if (f) f.m.visible = true;
      const d = Math.max(3000, b.distanceToPoint(cam.position)), need = this.mz / (d * pp) * .8; const res = Math.min(this.maxRes, Math.max(64, 2 ** Math.ceil(Math.log2(need) - .35))), n = Math.min(128, Math.max(16, res / 4)); if (!f || f.res < res) want.push([d, M.r0 + i, M.c0 + j, res, n]); }
    want.sort((a, b) => a[0] - b[0]); for (const w of want.slice(0, per)) this.bake(...w.slice(1)); 
    // 見えない面の絵は、合計が大きくなったら捨てる(また見えたら同じ絵を焼き直す)
    if (this.info().mb > 110) for (const [k, f] of [...this.faces]) if (!f.m.visible) this.drop(k); return Math.max(0, want.length - per); }
  info() { let tri = 0, mem = 0, n = 0; for (const f of this.faces.values()) { mem += f.res * f.res * 4 * 4 / 3 + (f.n + 1) ** 2 * 4; if (f.m.visible) { n++; tri += this.grid(f.n).index.count / 3; } } return {faces: n, tri, mb: mem / 1048576, bakes: this.stat.bakes, bakeMs: this.stat.bakeMs}; }
  heightAt(x, z) { return this.g.sample(this.map.c0 + x / this.mx, this.map.r0 + z / this.mz).h; }
}
