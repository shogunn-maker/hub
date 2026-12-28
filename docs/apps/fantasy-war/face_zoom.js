// face_zoom.js — 世界地図から戦場まで、1つのカメラで切れ目なく近づく見せ方(項目 m-facezoom、親 m-facefar)。第1版 2026-12-27。
// 作り方は face_far.js のまま(地図データの値から「上から見た絵」を焼いて、でこぼこの網に貼る)。足した物は4つ:
//  ① 球の上に置く: 面の網を星の丸みに沿って置く。遠くからは丸い星、近くでは地面になる。真ん中(見ている点)を原点にするので、近くでも数が粗くならない
//  ② 絵を割る: 近い所ほど面を4つ、16、…と細かく割り、同じ決まりで絵を焼き直す(8×8面〜約224m四方)。細かい絵がそろうまでは親の絵を出したままにする
//     切れ目を見せない: ⓐ段ごとに絵の細かさを1つに決める ⓑ割る境に近い所と、となりがまだ粗い角では、親の絵と形へなめらかに溶かす(GPU Gems 2 の geometry clipmap が段の縁でやる混ぜ方) ⓒとなりどうしの段の差は1つまで
//  ③ 遠い側のつなぎ: 切り出しの外は、世界全体を先に焼いた絵(zoom_globe.mjs)。いちばん遠くは世界地図の絵(make_world の平らな絵)を球に貼り、近づくと本物らしい地表へ混ぜて変わる
//  ④ 近い側のつなぎ: 絵の中で森に塗った所に、立体の木が育つように現れる。木の色は絵から取る(Flight Simulator と同じ考え)
// 借りた物: 四分木で割る・親を出したまま待つ=Frostbite の地形、Flight Simulator / 見ている点を原点にする=大きい世界を扱うゲームで広く使う方法。
// 決めない物: 人口・街の場所や規模・川の筋(渡された値を読むだけ)。家はまだ立てない(街は絵のまま)。木の形は仮(背の高さだけ tree_class.js の表から)。
import {FaceFar, AIR} from './face_far.js';
import {MapData, FIELDS} from './face_class.js';
import {FaceGround, OFF_ITER} from './face_ground.js';
import {FLAT_STAGE} from './face_settle.js';
import {edgeR, FaceLand} from './face_land.js';

const RE = 40075e3 / 2 / Math.PI, ROOT = 8, LMAX = 7;   // 根の絵=8×8面。1面を2の7乗に割った約224m四方まで(1画素0.44m。これより細かいと32ビット小数の丸めが模様になる)
const resOf = k => k >= 8 ? 128 : k >= 4 ? 256 : 512, splitAt = k => resOf(k) * 1.25, GRID = 64;   // 段ごとの絵の細かさと、割る目安(画面での大きさ)
const DET = [[2300, .3], [610, 1.1], [170, 1.9], [23, .7], [4.6, 2.4]];   // 近くでかけ足す細かい模様の [大きさ m, 向き]
const TREE_L = 7, TREE_G = 26, TREE_FAR = 2600;         // 木の束=1面の128分の1(約224m四方)に26×26本まで(間隔約8.6m)。カメラから2.6kmまで

// 詰めた切り出し(zoom_data.mjs)を開いて、地面と街を作る
export function openSlice(o) {
  const un = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
  const n = o['地面'].n, Z = o['詰'], T = {高さ: Int16Array, 種類: Int8Array, 下流: Int8Array, 気候: Int8Array, 流量: Float32Array, 畑: Uint8Array, 村: Uint8Array, 集落: Uint8Array, 農村人口: Uint16Array}, a = {...o['地面']}, w = o['世界'];
  for (const f of FIELDS) a[f] = T[f] ? un(Z[f], T[f]) : new Uint8Array(n * n); a['畑'] = Array.from(a['畑'], v => v / 255);
  const map = new MapData(a, {seed: w['種'], W: w.W, H: w.H}), g = new FaceGround(map), off = un(Z['補正'], Int16Array);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g._node.set(OFF_ITER + ':' + (map.r0 + i) + ',' + (map.c0 + j), off[i * n + j] / 8000);
  // 街の場所は、詰める時に場所の決まり(face_land.js)で先に選んである。村と集落は、見えた面だけその場で選ぶ
  const land = new FaceLand(g, o['街'].map(t => ({X: t[0], Y: t[1], 人口: t[2], 段階: t[3], id: t[4], 置いた: true})));
  return {ground: g, land, towns: o['街'].map(t => ({X: t[0], Y: t[1], edge: edgeR(t[2]), domain: Math.sqrt(edgeR(t[2]) ** 2 + t[2] * land.farmPer(Math.floor(t[1]), Math.floor(t[0])) / Math.PI), stage: t[3], id: t[4]}))};
}

// 距離(km)ごとの見おろす角度。14〜310km は far-1223 で決まりになった式のまま。外側と内側はなだらかに続ける
const EL = [[.127, 30], [.4, 27], [1.4, 23], [5, 18], [14, 15.5]], EF = [[310, 34], [700, 40], [2500, 58], [6000, 74], [12000, 80]];
const lerpL = (T, km) => { let i = 1; while (i < T.length - 1 && km > T[i][0]) i++; const [a, x] = T[i - 1], [b, y] = T[i], t = Math.min(1, Math.max(0, Math.log(km / a) / Math.log(b / a))); return x + (y - x) * t; };
export const elOf = km => km < 14 ? lerpL(EL, km) : km > 310 ? lerpL(EF, km) : 15.5 + 18.5 * (Math.log(km / 14) / Math.log(310 / 14)) ** 1.35;

// 球の上の場所 → 見ている点を原点にした場所(東, 上, 南)。小さい差のまま計算するので、近くでも崩れない
const PLACE = `
uniform vec4 uT; uniform vec3 uFo;   // uT=絵の左上の経度と緯度(見ている点からの差)・幅と高さ  uFo=見ている点の緯度と、その sin・cos
float sn(float x){ return abs(x)<.3?x*(1.-x*x/6.+x*x*x*x/120.):sin(x); }
vec3 place(vec2 u,float h){ float dl=uT.x+u.x*uT.z,df=uT.y-u.y*uT.w,a=sn(dl*.5),f=sn(df*.5),cp=cos(uFo.x+df); a=2.*a*a; f=2.*f*f; const float R=${RE.toFixed(1)}; float b=cp*uFo.z*a,k=1.-f-b; return vec3((R+h)*cp*sn(dl),-R*(f+b)+h*k,-(R*(sn(df)+cp*uFo.y*a)+h*(sn(df)+cp*uFo.y*a))); }
float up(vec4 c){ vec3 e=floor(c.xyz*255.+.5); return (e.x+e.y/255.+e.z/65025.)/255.*16000.-4000.; }`;
const VS_Z = `precision highp float; precision highp sampler2D; in vec3 position; uniform mat4 viewMatrix,projectionMatrix; uniform sampler2D tH,tP; uniform vec3 uCam; uniform float uMo,uPp; uniform vec4 uR,uQ,uCo; uniform vec2 uW0; uniform float uN,uGlobe; out vec2 vU,vR,vW; out vec3 vP;` + PLACE + `
// 1段粗い網の高さ(親の絵と同じ点・同じ値)
float par(vec2 u){ float m=float(textureSize(tP,0).x-1); vec2 p=u*m,i=min(floor(p),m-1.),f=p-i; ivec2 q=ivec2(i); float a=up(texelFetch(tP,q,0)),b=up(texelFetch(tP,q+ivec2(1,0),0)),c=up(texelFetch(tP,q+ivec2(0,1),0)),d=up(texelFetch(tP,q+ivec2(1,1),0)); return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y); }
void main(){ vec2 u=position.xy; float h=-1500.; if(uGlobe<.5){ h=max(0.,up(texelFetch(tH,ivec2(u*(uN-1.)+.5),0)));
  // 割る境に近づくほど、親の網の形へ寄せる。隣が粗い絵でも段差ができず、絵が入れ替わる時も形が跳ねない
  if(uMo>0.){ float m=max(smoothstep(.62,.95,length(place(u,h)-uCam)*uPp/uMo),mix(mix(uCo.x,uCo.y,u.x),mix(uCo.z,uCo.w,u.x),u.y)); if(m>0.) h=mix(h,max(0.,par(u)),m); } h-=position.z*uQ.z; } vP=place(u,h); vU=u; vR=uR.xy+u*uR.zw; vW=uW0+vec2(u.x*uT.z,u.y*uT.w)*vec2(.159154943,.318309886); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
// 遠くから見た空気: 平らな式は高い所で合わないので、球の面を斜めに抜ける長さへ、高さで切りかえる
const AIRZ = AIR + `
uniform vec3 uCam; uniform float uSpace;
vec3 airz(vec3 c,vec3 pos){ vec3 a=air(c,uCam,pos); if(uSpace<=0.) return a; vec3 n=normalize(pos+vec3(0.,${RE.toFixed(1)},0.)),v=normalize(pos-uCam); float mu=max(0.,dot(n,-v)); vec3 T=exp(-uHaze*(vec3(5.8,13.5,33.1)*1e-6*.40*7500.+7e-6*1500.)/(mu+.10)); vec3 b=c*T+vec3(.36,.58,.98)*(1.-T); return mix(a,b,uSpace); }`;
const det = i => { const [L, a] = DET[i], c = Math.cos(a).toFixed(7), s = Math.sin(a).toFixed(7); return `det(${i},mat2(${c},${s},-${s},${c}),${L.toFixed(1)})`; };
const FS_Z = `precision highp float; precision highp sampler2D; in vec2 vU,vR,vW; in vec3 vP; uniform sampler2D tC,tPC,tN,tMap,tLand; uniform float uGlobe,uMap,uMo,uPp; uniform vec4 uO,uPC,uCo; uniform vec2 uDe[5]; ` + AIRZ + ` out vec4 o;
vec2 det(int i,mat2 m,float L){ return uDe[i]+m*(vU*uO.zw)/L; }
void main(){ vec4 g=texture(tLand,vW); g.a=g.a*2.-1.; vec4 t; float e=1.;
  // 切り出しの端は、揺らぎで崩した境で世界全体の絵へ混ぜる
  if(uGlobe<.5){ vec2 r=abs(vR*2.-1.); e=smoothstep(.72,.985,max(r.x,r.y)+.22*(texture(tN,vR*3.).r-.5)); t=texture(tC,vU);
    // 割る境に近い所・となりが粗い角では、親の絵へ溶かす(形と同じ割合)
    if(uMo>0.){ float m=max(smoothstep(.62,.95,length(vP-uCam)*uPp/uMo),mix(mix(uCo.x,uCo.y,vU.x),mix(uCo.z,uCo.w,vU.x),vU.y)); if(m>0.) t=mix(t,texture(tPC,uPC.xy+vU*uPC.z),m); } else e=max(e,mix(mix(uCo.x,uCo.y,vU.x),mix(uCo.z,uCo.w,vU.x),vU.y)); t=mix(t,g,e); } else t=g;
  vec3 c=t.rgb*t.rgb/.62; vec3 v=normalize(vP-uCam); float L=length(vP-uCam);
  float dt=texture(tN,${det(0)}).r*.6+texture(tN,${det(1)}).r*.4; c*=mix(1.,.62+.76*dt,t.a*exp(-L/60000.)*(1.-e)); c*=mix(1.,.70+.60*texture(tN,${det(2)}).r,t.a*exp(-L/7000.));
  // さらに近く: 草むらや土の粒(23mと4.6mの模様)
  if(L<16000.){ c*=mix(1.,.66+.68*texture(tN,${det(3)}).r,t.a*exp(-L/4500.)); c*=mix(1.,.72+.56*texture(tN,${det(4)}).r,t.a*exp(-L/500.)); c*=mix(1.,.50,(1.-smoothstep(.035,.11,dot(c,vec3(.33))))*step(c.r,c.g)*t.a*(1.-smoothstep(900.,2300.,L))); }
  float wt=1.-t.a; if(wt>.02){ vec3 up=normalize(vP+vec3(0.,${RE.toFixed(1)},0.)),n=normalize(up+vec3((dt-.5)*.05,0.,(texture(tN,${det(1)}).r-.5)*.05)*(1.-uSpace)),r=reflect(v,n); float f=.05+.95*pow(1.-max(0.,dot(up,-v)),4.5); c=mix(c,mix(c,sky(vec3(r.x,abs(r.y)*.6,r.z)),min(.8,f)*(1.-.75*uSpace)),wt); c+=wt*vec3(1.,.92,.75)*pow(max(0.,dot(r,uSunW)),mix(160.,30.,uSpace))*mix(.9,.10,uSpace); }
  vec3 s=tone(airz(c,vP)); if(uMap>0.){ vec3 m=texture(tMap,vW).rgb; vec3 n=normalize(vP+vec3(0.,${RE.toFixed(1)},0.)); m*=.55+.5*pow(max(0.,dot(n,-v)),.6); s=mix(s,m,uMap); } o=vec4(s,1.); }`;
const VS_S = `precision highp float; in vec3 position; uniform mat4 viewMatrix,projectionMatrix; out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`;
const FS_S = `precision highp float; in vec3 vD; ` + AIRZ + ` out vec4 o; void main(){ vec3 v=normalize(vD); vec3 a=tone(sky(v)*vec3(.97,.99,1.)); if(uSpace>0.){ vec3 q=uCam+vec3(0.,${RE.toFixed(1)},0.); float b=length(cross(q,v)),h=(b-${RE.toFixed(1)}); vec3 s=vec3(.012,.018,.045)+vec3(.30,.52,.95)*exp(-max(h,0.)/90000.)*step(0.,-dot(q,v)); a=mix(a,pow(s,vec3(.4545)),uSpace); } o=vec4(a,1.); }`;
// 木: 束の中の場所(東西・南北0〜1)と高さ・背・色を1本ずつ持つ
const VS_T = `precision highp float; precision highp sampler2D; in vec3 position,normal; in vec4 aP; in vec4 aC; uniform mat4 viewMatrix,projectionMatrix; out vec3 vN,vP,vC,vL;` + PLACE + ` uniform vec3 uCam;
void main(){ vec3 b=place(aP.xy,aP.z); float d=length(b-uCam),k=smoothstep(${TREE_FAR}.,${TREE_FAR * .55},d+aC.w*500.),H=aP.w*k; float s=sin(aC.w*40.),c=cos(aC.w*40.); vec3 p=position,n=normal; p.xz=mat2(c,s,-s,c)*p.xz; n.xz=mat2(c,s,-s,c)*n.xz; vP=b+p*H*vec3(.85+.3*aC.w,1.,.85+.3*aC.w); vN=n; vL=(position+aC.w*7.)*vec3(1.,1.3,1.); vC=aC.rgb*(.62+.55*position.y); gl_Position=k<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FS_T = `precision highp float; in vec3 vN,vP,vC,vL; uniform highp sampler2D tN; ` + AIRZ + ` out vec4 o; void main(){ float k=texture(tN,vL.xy*.42).r*.5+texture(tN,vL.zy*.42+.3).r*.5; vec3 n=normalize(vN+vec3(texture(tN,vL.xy*.8).r-.5,k-.5,texture(tN,vL.zy*.8).r-.5)*1.5); float l=max(0.,dot(n,uSunW)); vec3 c=vC*(.35+1.3*k)*(l*vec3(1.75,1.60,1.35)+(.55+.45*n.y)*vec3(.42,.50,.62)); o=vec4(tone(airz(c,vP)),1.); }`;

export class FaceZoom extends FaceFar {
  // globe: {map: 世界地図の絵, land: 世界全体の地表の絵}(どちらも経度×緯度の1枚)、rule=場所の決まり(FaceLand)、fade=細かい絵へ溶けて変わる時間(ミリ秒。0=すぐ)
  constructor(THREE, R, ground, towns, {map, land, rule = null, fade = 0, budgetMB = 130} = {}) {
    super(THREE, R, ground, towns, {land: rule}); const T = THREE; this.budget = budgetMB; this.fade = fade; this.cor = new Map(); this.tick = 0; this.tw = towns; this.trees = new Map(); this.rng = new Map();   // rng=焼いたことのある絵の高さの幅(捨てた後も覚えておく。画面の外と分かった絵を何度も焼かないため)
    this.scene.clear();
    // 街の札(face_far が大きい順に並べた物)に、整地する町の高さを足す口を付ける。高さは最初に見えた時に1回だけ読む
    const byE = [...towns].sort((a, b) => b.edge - a.edge); this.towns.forEach((t, i) => { t.src = byE[i]; });
    Object.assign(this.um, {tMap: {value: map}, tLand: {value: land}, uMap: {value: 0}, uSpace: {value: 0}, uCam: {value: new T.Vector3()}, uPp: {value: .001}, uFo: {value: new T.Vector3()}});
    const gm = this.material({uGlobe: {value: 1}}), n = [160, 96], P = [], ix = []; for (let i = 0; i <= n[1]; i++) for (let j = 0; j <= n[0]; j++) P.push(j / n[0], i / n[1], 0); for (let i = 0; i < n[1]; i++) for (let j = 0; j < n[0]; j++) { const k = i * (n[0] + 1) + j; ix.push(k, k + n[0] + 1, k + 1, k + 1, k + n[0] + 1, k + n[0] + 2); }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); gg.setIndex(ix); this.globe = new T.Mesh(gg, gm); this.globe.frustumCulled = false; gm.side = T.FrontSide; gm.depthWrite = false; this.globe.renderOrder = -1;   // 星は必ずいちばん奥。大きな三角は近くで奥行きの計算が粗くなるので、奥行きを書かずに先に描く
    this.scene.add(this.globe);
    const sk = new T.Mesh(new T.BoxGeometry(2, 2, 2), new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: VS_S, fragmentShader: FS_S, uniforms: this.um, side: T.BackSide, depthWrite: false, depthFunc: T.LessEqualDepth})); sk.frustumCulled = false; sk.renderOrder = -2; this.scene.add(sk);
    this.mT = new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: VS_T, fragmentShader: FS_T, uniforms: this.um}); this.shapes = [this.treeGeo(0, 1), this.treeGeo(1, 1), this.treeGeo(0, 0), this.treeGeo(1, 0)]; this.focus(ground.map.c0 + ground.map.n / 2, ground.map.r0 + ground.map.n / 2);
  }
  material(u) { const T = this.THREE, e = {uT: {value: new T.Vector4()}, uR: {value: new T.Vector4()}, uQ: {value: new T.Vector4()}, uW0: {value: new T.Vector2()}, uCo: {value: new T.Vector4()}, uPC: {value: new T.Vector4()}, tPC: {value: null}, uDe: {value: DET.map(() => new T.Vector2())}, uGlobe: {value: 0}, uMo: {value: 0}, tP: {value: null}, uO: {value: new T.Vector4()}, uN: {value: 2}, tH: {value: null}, tC: {value: null}}; return new T.RawShaderMaterial({glslVersion: T.GLSL3, vertexShader: VS_Z, fragmentShader: FS_Z, side: T.DoubleSide, uniforms: {...this.um, ...e, ...u}}); }
  // 見ている点(世界の画素)を原点にする
  focus(X, Y) { const M = this.map; this.X = X; this.Y = Y; this.lat = Math.PI / 2 - Y / M.H * Math.PI; this.um.uFo.value.set(this.lat, Math.sin(this.lat), Math.cos(this.lat)); }
  // 世界の画素と高さ → 原点からの場所(GLSL の place と同じ)
  at(X, Y, h) { const M = this.map, dl = (X - this.X) / M.W * 2 * Math.PI, df = -(Y - this.Y) / M.H * Math.PI, a = 2 * Math.sin(dl / 2) ** 2, f = 2 * Math.sin(df / 2) ** 2, cp = Math.cos(this.lat + df), s = Math.sin(this.lat), c = Math.cos(this.lat), b = cp * c * a, N = Math.sin(df) + cp * s * a; return [(RE + h) * cp * Math.sin(dl), -RE * (f + b) + h * (1 - f - b), -(RE + h) * N]; }
  // 原点からの場所 → 世界の画素と高さ
  back(x, y, z) { const M = this.map, s = Math.sin(this.lat), c = Math.cos(this.lat), U = y + RE, N = -z, r = Math.hypot(x, U, N), la = Math.asin((N * c + U * s) / r), lo = Math.atan2(x, U * c - N * s); return [this.X + lo / 2 / Math.PI * M.W, (Math.PI / 2 - la) / Math.PI * M.H, r - RE]; }
  uT(m, c, r, k) { const M = this.map, x = (c - this.X) / M.W * 2 * Math.PI, y = -(r - this.Y) / M.H * Math.PI, w = k / M.W * 2 * Math.PI, h = k / M.H * Math.PI, u = m.uniforms || m; u.uT.value.set(x, y, w, h); return u; }
  read(rt, s) { const a = new Uint8Array(s * s * 4); this.R.readRenderTargetPixels(rt, 0, 0, s, s, a); return a; }
  static un(a, i) { return (a[i] + a[i + 1] / 255 + a[i + 2] / 65025) / 255 * 16000 - 4000; }
  // その場所の高さを、焼いた網から読む(いちばん細かい物)。無ければ地面の式で代わりをする
  ground(X, Y) { const M = this.map; for (let L = LMAX; L >= 0; L--) { const k = 2 ** L, c = Math.floor(X * k), r = Math.floor(Y * k), f = this.faces.get(this.key(r / k, c / k, 1 / k)); if (!f || !f.hs) continue; const N = f.n + 1, u = (X * k - c) * f.n, v = (Y * k - r) * f.n, i = Math.min(f.n - 1, v | 0), j = Math.min(f.n - 1, u | 0), a = u - j, b = v - i, H = f.hs; return (H[i * N + j] * (1 - a) + H[i * N + j + 1] * a) * (1 - b) + (H[(i + 1) * N + j] * (1 - a) + H[(i + 1) * N + j + 1] * a) * b; }
    return M.has(Math.floor(Y), Math.floor(X)) ? this.g._h(Math.floor(Y), Math.floor(X)) : 0; }
  key(r, c, k) { return r + ',' + c + ',' + k; }
  // 整地する町の高さ: 整地する前の地面の、町の真ん中の高さ
  flats(r, c, k) { if (k > 1) return; const M = this.map, x0 = (c - M.c0) * this.mx, z0 = (r - M.r0) * this.mz; for (const t of this.towns) { if (t[4] !== undefined || t.src.stage < FLAT_STAGE) continue; if (t[0] + t[2] * 1.7 < x0 || t[0] - t[2] * 1.7 > x0 + this.mx * k || t[1] + t[2] * 1.7 < z0 || t[1] - t[2] * 1.7 > z0 + this.mz * k) continue;
      const q = 1 / 1024, sv = this.towns; this.towns = []; this.seat(t.src.Y, t.src.X, q); this.towns = sv; const p = this.R.getRenderTarget(), h = this.high(t.src.Y, t.src.X, q, 1, 3.5, 'P'), a = this.read(h, 8); this.R.setRenderTarget(p); t[4] = Math.max(1, FaceZoom.un(a, (3 * 8 + 3) * 4)); } }
  bake(r, c, res, n, k) { this.flats(r, c, k); const f = super.bake(r, c, res, n, k, this.key(r, c, k)), M = this.map, u = f.mat.uniforms, N = n + 1; f.used = this.tick; f.m.visible = false;   // 焼いた絵は、次のコマで場所を決めてから見せる
   
    u.uR.value.set((c - M.c0) / M.n, (r - M.r0) / M.n, k / M.n, k / M.n); u.uQ.value.z = 40 + this.mz * k * .06; DET.forEach(([L, a], i) => { const x = (c - M.c0) * this.mx, z = (r - M.r0) * this.mz, p = (Math.cos(a) * x - Math.sin(a) * z) / L, q = (Math.sin(a) * x + Math.cos(a) * z) / L; u.uDe.value[i].set(p - Math.floor(p), q - Math.floor(q)); }); u.uW0.value.set(c / M.W, r / M.H);
    // 網の高さを読み戻す(カメラが地面にもぐらないため・木の足もと・絵を割る判断)
    { const a = this.read(f.hrt, N); f.hs = new Float32Array(N * N); f.lo = 1e9; f.hi = -1e9; for (let i = 0; i < N * N; i++) { const h = Math.max(0, FaceZoom.un(a, i * 4)); f.hs[i] = h; if (h < f.lo) f.lo = h; if (h > f.hi) f.hi = h; } this.rng.set(this.key(r, c, k), [f.lo, f.hi]); }
    if (k < ROOT) { const T = this.THREE, p = this.R.getRenderTarget(), b = this.high(r, c, k, n / 2, 3.5, 'G'); f.prt = new T.WebGLRenderTarget(n / 2 + 1, n / 2 + 1, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false, depthBuffer: false}); this.mCopy.uniforms.t.value = b.texture; this.pass(this.mCopy, f.prt); this.R.setRenderTarget(p); u.tP.value = f.prt.texture; } return f; }
  drop(key) { this.faces.get(key)?.prt?.dispose(); super.drop(key); }

  // 木の形(仮): 背1の広葉樹(丸い固まり3つ)と針葉樹(円すいの重ね)。細かい物と粗い物
  treeGeo(con, fine) { const T = this.THREE, P = [], N = [], add = (g, o, s) => { const h = g.toNonIndexed(), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const v = [p.getX(i) * s[0], p.getY(i) * s[1], p.getZ(i) * s[2]], l = Math.hypot(v[0] / s[0], v[1] / s[1], v[2] / s[2]) || 1; P.push(v[0] + o[0], v[1] + o[1], v[2] + o[2]); if (con) { const w = Math.hypot(v[0], v[2]) || 1; N.push(v[0] / w * .85, .5, v[2] / w * .85); } else N.push(v[0] / s[0] / l, v[1] / s[1] / l * .9 + .25, v[2] / s[2] / l); } };
    if (con) { if (fine) for (const [y, h, w] of [[.30, .46, .21], [.52, .40, .165], [.78, .40, .11]]) add(new T.ConeGeometry(1, 1, 7, 1, true), [0, y, 0], [w, h, w]); else add(new T.ConeGeometry(1, 1, 5, 1, true), [0, .53, 0], [.18, .9, .18]); }
    else if (fine) for (const [x, y, z, s] of [[0, .66, 0, .34], [.17, .50, .10, .26], [-.15, .48, -.13, .27]]) add(new T.IcosahedronGeometry(1, 1), [x, y, z], [s, s * .92, s]); else add(new T.OctahedronGeometry(1, 0), [0, .56, 0], [.38, .42, .38]);
    if (fine) add(new T.CylinderGeometry(1, 1, 1, 4, 1, true), [0, .14, 0], [.028, .34, .028]);
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; }
  // 木の束を1つ作る: しるしの絵(森・街・畑・水)と色と高さを小さく焼いて読み、決まった場所のくじで1本ずつ置く(いつ見ても同じ場所)
  plant(r, c) { const T = this.THREE, k = 2 ** -TREE_L, G = TREE_G, key = r + ',' + c, u = this.u, S = 64, p0 = this.R.getRenderTarget(); this.flats(r, c, k); this.seat(r, c, k);
    const H = this.read(this.high(r, c, k, 32, 3.5, 'G'), 39); u.tH.value = this.high(r, c, k, S, 4, 'H').texture; this.ready(r, c, k, S, 4); const m = this.scratch('M', S); u.uMask.value = 1; this.pass(this.mC, m); const K = this.read(m, S); u.uMask.value = 0; this.pass(this.mC, m); const C = this.read(m, S); this.R.setRenderTarget(p0);
    const f = this.map, cl = this.land && this.land.climAt(c + k / 2, r + k / 2), dry = cl ? {tree: cl[0], dry: cl[1], warm: cl[2]} : this.feat[Math.max(0, f.idx(Math.floor(r), Math.floor(c)))], aP = [[], []], aC = [[], []], R0 = Math.round(r / k), C0 = Math.round(c / k), sd = this.g.seed;
    const rnd = (a, b, q) => { let t = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(q, 1274126177) + Math.imul(sd, 69069)) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); t = Math.imul(t ^ (t >>> 15), 2246822519); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
    for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const a = R0 * G + i, b = C0 * G + j, x = (j + .1 + .8 * rnd(a, b, 1)) / G, y = (i + .1 + .8 * rnd(a, b, 2)) / G, q = ((y * S | 0) * S + (x * S | 0)) * 4; const fo = K[q] / 255, town = K[q + 1] / 255, farm = K[q + 2] / 255, wt = K[q + 3] / 255; if (wt > .15 || rnd(a, b, 3) > fo * 1.15 + (1 - dry.dry) * .012 * (1 - farm) || rnd(a, b, 4) < town * 1.5) continue;
      const px = x * 32, py = y * 32, I = Math.min(31, py | 0), J = Math.min(31, px | 0), fx = px - J, fy = py - I, z = (e, g) => FaceZoom.un(H, ((I + e + 3) * 39 + J + g + 3) * 4), h = (z(0, 0) * (1 - fx) + z(0, 1) * fx) * (1 - fy) + (z(1, 0) * (1 - fx) + z(1, 1) * fx) * fy;
      // 針葉樹の割合は暖かさと高さから。背は tree_class.js の表(広葉樹9m前後・針葉樹16m前後)。乾いた所は低い
      const con = rnd(a, b, 5) < Math.min(1, Math.max(0, (.62 - dry.warm) * 2.2 + (h - 900 - dry.warm * 1400) / 900)) ? 1 : 0, ht = (con ? 14 : 11) * (.7 + .6 * rnd(a, b, 6)) * (1 - .45 * dry.dry), l = v => (v / 255) ** 2 / .62, w = .8 + .4 * rnd(a, b, 7); aP[con].push(x, y, h - .4, ht); const cc = [l(C[q]), l(C[q + 1]), l(C[q + 2])], lum = (cc[0] + cc[1] + cc[2]) / 3; aC[con].push(...(fo > .3 && cc[1] > cc[0] * 1.1 ? cc : [lum * .5, lum * .8, lum * .3]).map(v => Math.min(.30, v) * w * 1.15), rnd(a, b, 8)); }
    const o = {r, c, k, ms: [], used: this.tick, n: [aP[0].length / 4, aP[1].length / 4]}; for (const con of [0, 1]) for (const fine of [1, 0]) { if (!aP[con].length) continue; const s = this.shapes[(fine ? 0 : 2) + con], g = new T.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal); g.setAttribute('aP', new T.InstancedBufferAttribute(new Float32Array(aP[con]), 4)); g.setAttribute('aC', new T.InstancedBufferAttribute(new Float32Array(aC[con]), 4)); g.instanceCount = aP[con].length / 4;
      const mt = this.mT.clone(); mt.uniforms = {...this.um, uT: {value: new T.Vector4()}}; const me = new T.Mesh(g, mt); me.frustumCulled = false; me.fine = fine; me.tri = s.attributes.position.count / 3 * g.instanceCount; this.scene.add(me); o.ms.push(me); }
    this.trees.set(key, o); }
  unplant(key) { const o = this.trees.get(key); if (!o) return; for (const m of o.ms) { this.scene.remove(m); m.geometry.deleteAttribute('position'); m.geometry.deleteAttribute('normal'); m.geometry.dispose(); m.material.dispose(); } this.trees.delete(key); }

  // 見える所だけ、画面の画素に合う細かさで焼く。一度に焼くのは per 枚まで。残りの枚数を返す
  update(cam, hpx, per = 1e9) {
    const T = this.THREE, M = this.map; this.tick++; cam.updateMatrixWorld(); cam.updateProjectionMatrix(); const pp = 2 * Math.tan(cam.fov * Math.PI / 360) / hpx, fr = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), cp = cam.position, sp = new T.Sphere(), want = [];
    const alt = Math.hypot(cp.x, cp.y + RE, cp.z) - RE, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; this.um.uCam.value.copy(cp); this.um.uPp.value = pp; this.um.uSpace.value = ss(Math.log(4.5e5), Math.log(2.2e6), Math.log(Math.max(1, alt))); this.um.uMap.value = ss(Math.log(3.0e6), Math.log(7.5e6), Math.log(Math.max(1, cp.length())));
    { const u = this.uT(this.globe.material, this.X - M.W / 2, 0, 1); u.uT.value.z = 2 * Math.PI; u.uT.value.w = Math.PI; u.uW0.value.set(this.X / M.W - .5, 0); }
    // 球の向こう側と画面の外は飛ばす
    const node = (r, c, k, pa) => { const key = this.key(r, c, k), f = this.faces.get(key); let lo = 0, hi = 0; const g = this.rng.get(key); if (g) [lo, hi] = g; else if (pa && pa.f && pa.f.hs) { const s = pa.k * this.mz * .04 + 60; lo = Math.max(0, pa.f.lo - s); hi = pa.f.hi + s; } else hi = 7000;
      const p = this.at(c + k / 2, r + k / 2, (lo + hi) / 2), half = k * this.mz * .72, rad = Math.hypot(half, (hi - lo) / 2) + 20; sp.center.set(...p); sp.radius = rad; if (!fr.intersectsSphere(sp)) return null;
      const dx = p[0] - cp.x, dy = p[1] - cp.y, dz = p[2] - cp.z, hor = Math.sqrt(2 * RE * Math.max(alt, 10)) + Math.sqrt(2 * RE * Math.max(hi, 10)); const D = Math.hypot(dx, dy, dz); if (D - rad > hor + Math.max(0, alt)) return null;
      const d = Math.max(D - rad, 25, Math.min(D, Math.max(0, alt - hi)) * .9); return {r, c, k, key, f, d, pa, need: k * this.mz / (d * pp) * .8}; };
    // 大きい絵から順に頼む(大→小。同じ大きさなら近い順)。親の絵は、溶かす相手なので捨てない
    const ask = q => want.push([q.d - q.k * 1e8, q.r, q.c, resOf(q.k), q.k >= 4 ? GRID / 2 : GRID, q.k]), at = new Map(), none = new Set(), put = q => at.set(q.key, q);
    const walk = q => { if (!q.f) return ask(q); q.f.used = this.tick; if (q.k > 2 ** -LMAX && q.need > splitAt(q.k)) { const h = q.k / 2, ch = []; for (const [a, b] of [[0, 0], [0, h], [h, 0], [h, h]]) { const n = node(q.r + a, q.c + b, h, q); if (n) ch.push(n); }
        const miss = ch.filter(n => !n.f); miss.forEach(ask); if (!miss.length) { ch.forEach(walk); return; } for (const n of ch) if (n.f) n.f.used = this.tick; } put(q); };
    if (this.um.uMap.value < 1) for (let i = 0; i < M.n; i += ROOT) for (let j = 0; j < M.n; j += ROOT) { const q = node(M.r0 + i, M.c0 + j, ROOT); if (q) { if (!q.f) none.add(q.key); walk(q); } }
    // その場所を受け持つ、k より粗い絵(無ければ null)
    const over = (r, c, k) => { for (let h = k * 2; h <= ROOT; h *= 2) { const q = at.get(this.key(M.r0 + Math.floor((r - M.r0) / h) * h, M.c0 + Math.floor((c - M.c0) / h) * h, h)); if (q) return q; } return null; };
    const root = (r, c) => this.key(M.r0 + Math.floor((r - M.r0) / ROOT) * ROOT, M.c0 + Math.floor((c - M.c0) / ROOT) * ROOT, ROOT);
    // となりとの段の差は1つまで: 2つ以上粗いとなりがあれば、親にもどす
    for (let go = true; go;) { go = false; for (const q of [...at.values()]) { if (at.get(q.key) !== q || q.k >= ROOT / 2) continue; let bad = false; for (let a = -1; a <= 1 && !bad; a++) for (let b = -1; b <= 1; b++) { const o = over(q.r + a * q.k, q.c + b * q.k, q.k); if (o && o.k > q.k * 2) { bad = true; break; } } if (!bad) continue;
        const p = q.pa; for (const [key, o] of at) if (o.k < p.k && o.r >= p.r && o.r < p.r + p.k && o.c >= p.c && o.c < p.c + p.k) at.delete(key); put(p); go = true; } }
    // 角ごとの溶かし具合(1=親の絵、0=自分の絵)。まわりの4枚のどれかが粗ければ1。そろったら、fade ミリ秒かけて0にする。角は同じ段の絵どうしで共有するので、縁の値は必ず合う
    const now = performance.now(), dt = this.fade ? Math.min(.25, (now - (this.tm || now)) / this.fade) : 1, cor = new Map(); this.tm = now; let soft = 0;
    const corner = (r, c, k) => { const key = this.key(r, c, k); let v = cor.get(key); if (v !== undefined) return v; let low = false; for (const a of [-k / 2, k / 2]) for (const b of [-k / 2, k / 2]) if (over(r + a, c + b, k) || none.size && none.has(root(r + a, c + b))) low = true; v = low ? 1 : Math.max(0, (this.cor.get(key) ?? 1) - dt); if (!low && v > 0) soft = 1; cor.set(key, v); return v; };
    for (const f of this.faces.values()) f.m.visible = false; const ease = v => v * v * (3 - 2 * v);
    for (const q of at.values()) { const u = this.uT(q.f.mat, q.c, q.r, q.k); q.f.m.visible = true; const k = q.k; u.uCo.value.set(ease(corner(q.r, q.c, k)), ease(corner(q.r, q.c + k, k)), ease(corner(q.r + k, q.c, k)), ease(corner(q.r + k, q.c + k, k))); if (q.pa) { const p = q.pa; u.uMo.value = p.k * this.mz * .8 / splitAt(p.k); u.tPC.value = p.f.crt.texture; u.uPC.value.set((q.c - p.c) / p.k, (q.r - p.r) / p.k, .5, 0); } }
    this.cor = cor;
    want.sort((a, b) => a[0] - b[0]); const all = want.length; let left = all, b0 = per; for (const w of want) { if (b0-- <= 0) break; this.bake(...w.slice(1)); left--; }
    // 木
    let tw = 0; const kT = 2 ** -TREE_L, near = alt - this.ground(...this.back(cp.x, cp.y, cp.z)) < TREE_FAR; for (const o of this.trees.values()) for (const m of o.ms) m.visible = false;
    if (near) { const [cx, cy] = this.back(cp.x, cp.y, cp.z), n = Math.ceil(TREE_FAR / (this.mz * kT)), R0 = Math.floor(cy / kT), C0 = Math.floor(cx / kT), L = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const r = (R0 + i) * kT, c = (C0 + j) * kT; if (!M.has(Math.floor(r), Math.floor(c))) continue; const gh = this.ground(c + kT / 2, r + kT / 2), p = this.at(c + kT / 2, r + kT / 2, gh), d = Math.hypot(p[0] - cp.x, p[1] - cp.y, p[2] - cp.z) - 160; if (d > TREE_FAR) continue; sp.center.set(...p); sp.radius = 185; if (fr.intersectsSphere(sp)) L.push([d, r, c]); }
      L.sort((a, b) => a[0] - b[0]); let bt = per === 1e9 ? 1e9 : left ? 1 : per * 2; for (const [d, r, c] of L) { const key = r + ',' + c; if (!this.trees.has(key)) { if (left > 0 && per === 1e9 || bt-- <= 0) { tw++; continue; } this.plant(r, c); } const o = this.trees.get(key); o.used = this.tick; for (const m of o.ms) { m.visible = m.fine ? d < 300 : d >= 300; if (m.visible) this.uT(m.material, c, r, kT); } } }
    // 使っていない絵と木は、合計が大きくなったら古い順に捨てる(また見えたら同じ物を作り直す)
    let mb = this.info().mb; if (mb > this.budget) for (const [k, f] of [...this.faces].filter(e => (e[1].used || 0) < this.tick - 1 && !e[1].m.visible).sort((a, b) => (a[1].used || 0) - (b[1].used || 0))) { if (mb < this.budget * .8) break; mb -= f.res * f.res * 16 / 3 / 1048576; this.drop(k); }
    if (this.trees.size > 260) for (const [k, o] of [...this.trees].sort((a, b) => a[1].used - b[1].used).slice(0, 80)) if (o.used < this.tick) this.unplant(k);
    return left + tw + (all > left ? 1 : 0) + soft; }
  // カメラを置く。見ている点(X,Y)から km の距離、az=向き(度)、de=見おろす角度の足し引き(度)。地面より下へは行かせない
  aim(cam, X, Y, km, az = 0, de = 0) { this.focus(X, Y); const D = km * 1000, e = Math.max(6, Math.min(88, elOf(km) + de)) * Math.PI / 180, a = az * Math.PI / 180, y = Math.max(0, this.ground(X, Y)) + Math.min(6, D * .02); const p = [D * Math.cos(e) * Math.sin(a), y + D * Math.sin(e), D * Math.cos(e) * Math.cos(a)], q = this.back(...p), lo = Math.max(0, this.ground(q[0], q[1])) + Math.min(D * .12, 400); if (q[2] < lo) p[1] += lo - q[2];
    cam.position.set(...p); cam.up.set(0, 1, 0); cam.lookAt(0, y, 0); const alt = Math.max(2, this.back(...p)[2]); cam.near = alt > 6e5 ? alt * .3 : Math.max(1, Math.min(D * .05, alt * .4)); cam.far = Math.sqrt((RE + alt) ** 2 - RE ** 2) + 4e5; cam.updateProjectionMatrix(); }
  info() { const i = super.info(); let t = 0, n = 0; for (const o of this.trees.values()) for (const m of o.ms) if (m.visible) { t += m.tri; n += m.geometry.instanceCount; } return {...i, tri: i.tri + t, trees: n}; }
}
