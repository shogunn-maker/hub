// 絵で増やす装飾部品・第17弾(12-20 ユーザー指示「中東と南アジアの格子を作って」・絵の担当)。
// 監査(12-19 実測): 中東・南アジアの大きな建物は開口部の暗がりが2割前後で黒い穴が並ぶ。
// ジャリ格子6・マシュラビーヤ6・幾何学の壁帯/フリーズ6・釉薬タイル3・アーチ格子窓3の24種。
// 大きな絵1枚(6x4区画)に描いて切り分けた。壁帯とタイルは横の周期に合わせて切り直し、
// 3枚並べて継ぎ目を確認した。装飾322→346種。絵だけ・文字なし・人と動物なし。
// 材料キーは共通の表 parts_common.js の MATERIALS に直接書く。板は正方形でタイル寸法=辺。
// 本体の大きな部品への組み込みは大きな建物の持ち分への依頼(ここでは dc_ 部品として作る)。
import {box} from './fantasy_kit1.js';
import {part} from './decor_archive.js';
const DECO17=[
 ['jali_star','八芒星のジャリ格子(南アジア)'],
 ['jali_hex','六角のジャリ格子(南アジア)'],
 ['jali_lotus','蓮のジャリ格子(南アジア)'],
 ['jali_diamond','菱格子のジャリ(南アジア)'],
 ['jali_octagon','八角十字のジャリ格子(中東)'],
 ['jali_circles','円環のジャリ格子(中東)'],
 ['mashrabiya_turned','轆轤細工のマシュラビーヤ(中東)'],
 ['mashrabiya_balcony','張り出し窓のマシュラビーヤ(中東)'],
 ['mashrabiya_star','星文の木格子マシュラビーヤ(中東)'],
 ['mashrabiya_arch','アーチ窓のマシュラビーヤ(中東)'],
 ['mashrabiya_teak','鋲打ちチークの格子(中東)'],
 ['mashrabiya_palmette','棕櫚文の彫刻木格子(中東)'],
 ['band_star_turq','青緑星文の壁帯(中東)'],
 ['band_arabesque','唐草の壁帯(中東)'],
 ['band_sandstone','砂岩幾何学のフリーズ(中東)'],
 ['band_terracotta','赤土菱文の壁帯(南アジア)'],
 ['band_muqarnas','ムカルナスのフリーズ(中東)'],
 ['band_lotus','蓮弁のフリーズ(南アジア)'],
 ['tile_iznik','青白花文の釉薬タイル(中東)'],
 ['tile_green','緑釉幾何学タイル(中東)'],
 ['tile_star_multi','多彩星文の釉薬タイル(中東)'],
 ['win_arch_horseshoe','馬蹄アーチの格子窓(中東)'],
 ['win_arch_pointed','尖頭アーチの格子窓(中東)'],
 ['win_arch_cusped','多弁アーチの蓮格子窓(南アジア)']];
export const DECO17_KEYS=DECO17.map(d=>d[0]);
const byKey=k=>DECO17.find(d=>d[0]===k);
const panel=(B,k,w)=>{box(B,k,w,w,.05,w/2,0,-.05,0,'')};
const frame=(B,m,w)=>{box(B,m,.12,w,.14,-.06,0,-.04,0,'');box(B,m,.12,w,.14,w+.06,0,-.04,0,'');
 box(B,m,w+.24,.14,.14,w/2,w,-.04,0,'');box(B,m,w+.24,.12,.14,w/2,-.12,-.04,0,'')};
for(const k of DECO17_KEYS.slice(0,6))
 part('dc_'+k,byKey(k)[1],'大きな開口部にはめる透かし彫りの石格子','ジャリ格子',B=>{panel(B,k,1.6);frame(B,'stone_cut',1.6)});
for(const k of DECO17_KEYS.slice(6,12))
 part('dc_'+k,byKey(k)[1],'張り出し窓や大きな開口部にはめる木格子','マシュラビーヤ',B=>{panel(B,k,1.6);frame(B,'timber',1.6)});
for(const k of DECO17_KEYS.slice(12,21))
 part('dc_'+k,byKey(k)[1],'壁の上部や開口部の周りに並べる幾何学の壁帯・釉薬タイル','壁帯・タイル',B=>{
  panel(B,k,2);box(B,'stone_cut',2.12,.1,.1,1,2,-.03,0,'');box(B,'stone_cut',2.12,.1,.1,1,-.1,-.03,0,'')});
for(const k of DECO17_KEYS.slice(21))
 part('dc_'+k,byKey(k)[1],'アーチ窓にはめる格子窓','格子窓',B=>{panel(B,k,1.6);frame(B,'stone_cut',1.6)});
