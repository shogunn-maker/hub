// 絵で増やす装飾部品・第18弾(12-20 ユーザー指示「次の足りない部品を作って」・絵の担当)。
// 監査(12-19/20 実測): 西の政・学び・兵舎の窓は汎用ガラス絵の繰り返し、時計の文字盤が無く、
// 劇場の幕・観客席の段が薄い。薄い種(風見1・祭壇布2・床2・浮き彫り4)も合わせて24種。
// 鉛格子の窓6・時計4(数字なし刻みだけ)・舞台の幕3・観客席の段3・風見2・祭壇布2・床2・浮き彫り2。
// 大きな絵1枚(6x4区画)に描いて切り分けた。床タイルは3x3で模様の続きを確認した。装飾346→370種。
// 絵だけ・文字なし・人と動物なし。材料キーは parts_common.js の MATERIALS に直接書く。板は正方形でタイル=辺。
// 本体の大きな部品への組み込みは大きな建物の持ち分への依頼(ここでは dc_ 部品として作る)。
import {box,rod} from './fantasy_kit1.js';
import {part} from './decor_archive.js';
const DECO18=[
 ['win_lead_diamond_green','緑の菱格子の鉛窓(西の公共建築)'],['win_lead_rect_warm','矩形格子の鉛窓(西の公共建築)'],
 ['win_lead_arch_blue','青いアーチの鉛窓(西の公共建築)'],['win_lead_bullseye','丸窓の鉛ガラス(西の公共建築)'],
 ['win_lead_quarry_amber','琥珀の菱形鉛窓(西の公共建築)'],['win_lead_iron_teal','青緑の鉄格子窓(西の公共建築)'],
 ['clock_gold','金の時計の文字盤(市庁舎・鐘楼)'],['clock_blue','青い時計の文字盤(市庁舎・鐘楼)'],
 ['clock_stone','石の時計の文字盤(鐘楼)'],['clock_sun','太陽の時計の文字盤(市庁舎)'],
 ['curtain_stage_red','緋の舞台の幕(劇場)'],['curtain_stage_blue','青の舞台の幕(劇場)'],
 ['curtain_stage_gold','金の舞台の幕(劇場)'],['seat_tier_stone','石の観客席の段(劇場・闘技場)'],
 ['seat_tier_wood','木の観客席の段(劇場)'],['seat_tier_marble','大理石の観客席の段(劇場)'],
 ['vane_ship','船の風見の板'],['vane_sunmoon','太陽と月の風見の板'],
 ['altar_cloth_red','緋の祭壇布(大聖堂)'],['altar_cloth_blue','青い祭壇布(大聖堂)'],
 ['floor_tile_diamond','菱文の床タイル'],['floor_tile_wave','波文の床タイル'],
 ['relief_portal_star','星の浮き彫り板(扉口)'],['relief_portal_shield','盾と月桂の浮き彫り板(扉口)']];
export const DECO18_KEYS=DECO18.map(d=>d[0]);
const byKey=k=>DECO18.find(d=>d[0]===k);
const panel=(B,k,w,h,z=0)=>{box(B,k,w,h,.05,w/2,0,z-.05,0,'')};
const frame=(B,m,w)=>{box(B,m,.12,w,.14,-.06,0,-.04,0,'');box(B,m,.12,w,.14,w+.06,0,-.04,0,'');
 box(B,m,w+.24,.14,.14,w/2,w,-.04,0,'');box(B,m,w+.24,.12,.14,w/2,-.12,-.04,0,'')};
for(const k of DECO18_KEYS.slice(0,6))
 part('dc_'+k,byKey(k)[1],'市庁舎・学び舎・兵舎の窓にはめる鉛格子の窓','鉛格子の窓',B=>{panel(B,k,1.6,1.6);frame(B,'stone_cut',1.6)});
for(const k of DECO18_KEYS.slice(6,10))
 part('dc_'+k,byKey(k)[1],'市庁舎や鐘楼の壁にはめる時計の文字盤(数字なし)','時計の文字盤',B=>{panel(B,k,1.6,1.6);frame(B,'stone_cut',1.6)});
for(const k of DECO18_KEYS.slice(10,13))
 part('dc_'+k,byKey(k)[1],'劇場の舞台に掛ける幕','舞台の幕',B=>{
  rod(B,'timber',[-.15,2.02,0],[2.15,2.02,0],.06,.06);panel(B,k,2,2)});
for(const k of DECO18_KEYS.slice(13,16))
 part('dc_'+k,byKey(k)[1],'劇場や闘技場の観客席の段の面','観客席の段',B=>{panel(B,k,2,2);
  box(B,'stone_cut',2.12,.1,.1,1,2,-.03,0,'');box(B,'stone_cut',2.12,.1,.1,1,-.1,-.03,0,'')});
for(const k of DECO18_KEYS.slice(16,18))
 part('dc_'+k,byKey(k)[1],'塔や屋根の頂に立てる風見の板','風見',B=>{
  rod(B,'iron',[.45,0,0],[.45,1.1,0],.05,.05);panel(B,k,.9,.9,.02)});
for(const k of DECO18_KEYS.slice(18,20))
 part('dc_'+k,byKey(k)[1],'祭壇や壁に掛ける刺繍の布','祭壇布',B=>{
  rod(B,'timber',[-.15,1.62,0],[1.75,1.62,0],.06,.06);panel(B,k,1.6,1.6)});
for(const k of DECO18_KEYS.slice(20,22))
 part('dc_'+k,byKey(k)[1],'大広間や劇場の床に敷く模様タイル','床タイル',B=>{
  const q=(p1,p2,p3,p4)=>{B.two(k,p1,p2,p3);B.two(k,p1,p3,p4)};
  q([0,.02,0],[2,.02,0],[2,.02,2],[0,.02,2])});
for(const k of DECO18_KEYS.slice(22))
 part('dc_'+k,byKey(k)[1],'扉口の上や壁にはめる浮き彫りの石板','浮き彫りの壁板',B=>{
  panel(B,k,1.6,1.6);box(B,'stone_cut',1.72,.1,.1,.8,1.6,-.03,0,'');box(B,'stone_cut',1.72,.1,.1,.8,-.1,-.03,0,'')});
