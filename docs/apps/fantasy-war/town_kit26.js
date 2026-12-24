// 絵で増やす装飾部品・第16弾(12-19 ユーザー指示「大聖堂と城の装飾を作って」・絵の担当)。
// 監査(12-19 実測): 大きな部品969種に色だけの部品は0だが、大聖堂・城に装飾の絵が
// ほとんど付いていない(装飾297キーのうち大きな建物で使用20)。薔薇窓・尖頭窓の色ガラス、
// 扉口の浮き彫り板(草花・幾何学、人と動物なし)、身廊の旗、盾の壁掛け、祭壇布、
// 床の模様タイル、城門の鉄金具の戸、塔の明かり窓、風見の板、城の旗、大広間の壁掛け24種。
// 大きな絵1枚(6x4区画)に描いて切り分けた。装飾298→322種。絵だけ・文字なし。
// 材料キーは共通の表 parts_common.js の MATERIALS に直接書く。板は正方形でタイル寸法=辺。
// 本体の大きな部品への組み込みは大きな建物・城の持ち分への依頼(ここでは dc_ 部品として作る)。
import {box,rod} from './fantasy_kit1.js';
import {part} from './decor_archive.js';
const DECO16=[
 ['glass_rose_blue','青い薔薇窓の色ガラス(大聖堂)'],['glass_rose_red','赤い薔薇窓の色ガラス(大聖堂)'],
 ['glass_lancet_flame','炎の尖頭窓の色ガラス(大聖堂)'],['glass_lancet_star','星の尖頭窓の色ガラス(大聖堂)'],
 ['relief_portal_vine','蔦の浮き彫り板(扉口)'],['relief_portal_knot','結び目の浮き彫り板(扉口)'],
 ['relief_portal_sun','太陽の浮き彫り板(扉口)'],['relief_portal_wave','波の浮き彫り板(扉口)'],
 ['banner_nave_crimson','緋の身廊の旗(大聖堂)'],['banner_nave_blue','青の身廊の旗(大聖堂)'],
 ['banner_nave_gold','金の身廊の旗(大聖堂)'],['shield_hall_tower','塔の盾の壁掛け(大広間)'],
 ['shield_hall_key','鍵の盾の壁掛け(大広間)'],['altar_cloth_white','白い祭壇布(大聖堂)'],
 ['altar_cloth_purple','紫の祭壇布(大聖堂)'],['floor_tile_checker','市松の床タイル(大聖堂)'],
 ['floor_tile_star','星文の床タイル(大聖堂)'],['door_castle_iron','鉄金具の城門の戸(城)'],
 ['door_castle_grille','格子門の城門の戸(城)'],['win_tower_lit','明かりの塔の窓(城)'],
 ['win_tower_arch','明かりのアーチ窓(城)'],['vane_arrow','風見の板(城)'],
 ['banner_castle_crimson','緋の城の旗(城)'],['tapestry_hall_castle','城の壁掛け(大広間)']];
export const DECO16_KEYS=DECO16.map(d=>d[0]);
const byKey=k=>DECO16.find(d=>d[0]===k);
const panel=(B,k,w,h,z=0)=>{box(B,k,w,h,.05,w/2,0,z-.05,0,'')};
for(const k of ['glass_rose_blue','glass_rose_red','glass_lancet_flame','glass_lancet_star','win_tower_lit','win_tower_arch'])
 part('dc_'+k,byKey(k)[1],'大聖堂や塔の窓にはめる色ガラス・明かり窓','色ガラスの窓',B=>{
  panel(B,k,1.6,1.6,0);box(B,'stone_cut',.12,1.6,.14,-.06,0,-.04,0,'');
  box(B,'stone_cut',.12,1.6,.14,1.66,0,-.04,0,'');box(B,'stone_cut',1.84,.14,.14,.8,1.6,-.04,0,'')});
for(const k of ['relief_portal_vine','relief_portal_knot','relief_portal_sun','relief_portal_wave'])
 part('dc_'+k,byKey(k)[1],'扉口の上や壁にはめる浮き彫りの石板','浮き彫りの壁板',B=>{
  panel(B,k,1.6,1.6,0);box(B,'stone_cut',1.72,.1,.1,.8,1.6,-.03,0,'');box(B,'stone_cut',1.72,.1,.1,.8,-.1,-.03,0,'')});
for(const k of ['banner_nave_crimson','banner_nave_blue','banner_nave_gold','banner_castle_crimson','tapestry_hall_castle','altar_cloth_white','altar_cloth_purple'])
 part('dc_'+k,byKey(k)[1],'身廊や大広間の壁に掛ける旗・織物・祭壇布','壁掛けの織物',B=>{
  rod(B,'timber',[-.15,1.62,0],[1.75,1.62,0],.06,.06);panel(B,k,1.6,1.6,0)});
for(const k of ['shield_hall_tower','shield_hall_key'])
 part('dc_'+k,byKey(k)[1],'大広間の壁や門に掛ける紋章の盾','紋章の盾',B=>{
  panel(B,k,.9,.9,0);box(B,'timber',.98,.07,.07,.45,.9,-.02,0,'')});
for(const k of ['floor_tile_checker','floor_tile_star'])
 part('dc_'+k,byKey(k)[1],'大聖堂や大広間の床に敷く模様タイル','床タイル',B=>{
  const q=(p1,p2,p3,p4)=>{B.two(k,p1,p2,p3);B.two(k,p1,p3,p4)};
  q([0,.02,0],[2,.02,0],[2,.02,2],[0,.02,2])});
for(const k of ['door_castle_iron','door_castle_grille'])
 part('dc_'+k,byKey(k)[1],'城門にはめる鉄金具・格子の戸','城門の戸',B=>{
  panel(B,k,2,2,0);box(B,'stone_cut',.14,2,.16,-.07,0,-.04,0,'');
  box(B,'stone_cut',.14,2,.16,2.07,0,-.04,0,'');box(B,'stone_cut',2.28,.16,.16,1,2,-.04,0,'')});
part('dc_vane_arrow',byKey('vane_arrow')[1],'塔や屋根の頂に立てる風見の板','風見',B=>{
  rod(B,'iron',[.45,0,0],[.45,1.1,0],.05,.05);panel(B,'vane_arrow',.9,.9,.02)});
