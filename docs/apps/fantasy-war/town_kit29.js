// 絵で増やす装飾部品・第19弾(12-21・絵の担当)。
// 監査(12-21 実測): 装飾370種・MATERIALS 502・CULTURES 22。絵の無いキーは water/dark/flag 28種のみで、
// 薄い種は風見・観客席・タイル・時計・床・祭壇布で、西の物に偏っていた。文化違いで24種を足す。
// 時計4(中・中東・南アジア・異世界)・風見4(朝鮮・中東・オセアニア・チベット)・床タイル4(中・日・中東・南アジア)・
// 観客席の段3(欧州の煉瓦・中東・異世界)・祭壇布3(中・南アジア・チベット)・浮き彫り3(日・朝鮮・オセアニア)・
// 釉薬タイル3(日・朝鮮・オセアニア)。装飾370→394種。
// 大きな絵1枚(6x4区画)に描いて切り分けた。人と動物と文字は入れない: チベットの風見は馬を避けて
// 下の矢印と祈りの旗を、中国の祭壇布は鳳凰を避けて下の雲文と裾を、タパのタイルは下の疑似文字を
// 避けて上の区画を切った。床タイルは継ぎ目を混ぜて3x3で確認した(市松は周期6x6マスで切って継ぎ目なし)。
// 材料キーは parts_common.js の MATERIALS に直接書く。板は正方形でタイル=辺。
// 本体の大きな部品への組み込みは大きな建物の持ち分への依頼(ここでは dc_ 部品として作る)。
import {box,rod} from './fantasy_kit1.js';
import {part} from './decor_archive.js';
const DECO19=[
 ['clock_cn_bronze','青銅の時計の文字盤(中国)'],
 ['clock_me_astrolabe','アストロラーベの時計の文字盤(中東)'],
 ['clock_in_lotus','蓮の時計の文字盤(南アジア)'],
 ['clock_fant_crystal','水晶の時計の文字盤(異世界)'],
 ['vane_kr_taegeuk','太極の風見の板(朝鮮)'],
 ['vane_me_crescent','三日月の風見の板(中東)'],
 ['vane_oc_wave','波の風見の板(オセアニア)'],
 ['vane_tb_prayer','祈りの旗の風見の板(チベット)'],
 ['floor_tile_cn_cloud','雲文の床タイル(中国)'],
 ['floor_tile_jp_ichimatsu','市松の床タイル(日本)'],
 ['floor_tile_me_girih','ギリフ文の床タイル(中東)'],
 ['floor_tile_in_lotus','蓮文の床タイル(南アジア)'],
 ['seat_tier_eub_brick','煉瓦の観客席の段(欧州の煉瓦)'],
 ['seat_tier_me_tile','タイルの観客席の段(中東)'],
 ['seat_tier_fant_crystal','水晶の観客席の段(異世界)'],
 ['altar_cloth_cn_redgold','赤地金雲文の祭壇布(中国)'],
 ['altar_cloth_in_marigold','マリーゴールドの祭壇布(南アジア)'],
 ['altar_cloth_tb_brocade','錦の祭壇布(チベット)'],
 ['relief_portal_jp_wave','波の浮き彫り板(日本・扉口)'],
 ['relief_portal_kr_cloud','雲の浮き彫り板(朝鮮・扉口)'],
 ['relief_portal_oc_koru','コルの浮き彫り板(オセアニア・扉口)'],
 ['tile_jp_seigaiha','青海波の釉薬タイル(日本)'],
 ['tile_kr_celadon','青磁のタイル(朝鮮)'],
 ['tile_oc_tapa','タパ文のタイル(オセアニア)']];
export const DECO19_KEYS=DECO19.map(d=>d[0]);
const byKey=k=>DECO19.find(d=>d[0]===k);
const panel=(B,k,w,h,z=0)=>{box(B,k,w,h,.05,w/2,0,z-.05,0,'')};
const frame=(B,m,w)=>{box(B,m,.12,w,.14,-.06,0,-.04,0,'');box(B,m,.12,w,.14,w+.06,0,-.04,0,'');
 box(B,m,w+.24,.14,.14,w/2,w,-.04,0,'');box(B,m,w+.24,.12,.14,w/2,-.12,-.04,0,'')};
const strips=(B,w)=>{box(B,'stone_cut',w+.12,.1,.1,w/2,w,-.03,0,'');box(B,'stone_cut',w+.12,.1,.1,w/2,-.1,-.03,0,'')};
for(const k of DECO19_KEYS.slice(0,4))
 part('dc_'+k,byKey(k)[1],'塔や公共建築の壁にはめる時計の文字盤(数字なし)','時計の文字盤',B=>{panel(B,k,1.6,1.6);frame(B,'stone_cut',1.6)});
for(const k of DECO19_KEYS.slice(4,8))
 part('dc_'+k,byKey(k)[1],'塔や屋根の頂に立てる風見の板','風見',B=>{
  rod(B,'iron',[.45,0,0],[.45,1.1,0],.05,.05);panel(B,k,.9,.9,.02)});
for(const k of DECO19_KEYS.slice(8,12))
 part('dc_'+k,byKey(k)[1],'大広間や劇場の床に敷く模様タイル','床タイル',B=>{
  const q=(p1,p2,p3,p4)=>{B.two(k,p1,p2,p3);B.two(k,p1,p3,p4)};
  q([0,.02,0],[2,.02,0],[2,.02,2],[0,.02,2])});
for(const k of DECO19_KEYS.slice(12,15))
 part('dc_'+k,byKey(k)[1],'劇場や闘技場の観客席の段の面','観客席の段',B=>{panel(B,k,2,2);strips(B,2)});
for(const k of DECO19_KEYS.slice(15,18))
 part('dc_'+k,byKey(k)[1],'祭壇や壁に掛ける刺繍の布','祭壇布',B=>{
  rod(B,'timber',[-.15,1.62,0],[1.75,1.62,0],.06,.06);panel(B,k,1.6,1.6)});
for(const k of DECO19_KEYS.slice(18,21))
 part('dc_'+k,byKey(k)[1],'扉口の上や壁にはめる浮き彫りの石板','浮き彫りの壁板',B=>{panel(B,k,1.6,1.6);strips(B,1.6)});
for(const k of DECO19_KEYS.slice(21))
 part('dc_'+k,byKey(k)[1],'壁に並べる釉薬タイル','壁帯・タイル',B=>{panel(B,k,2,2);strips(B,2)});
