// decor_archive.js — 外した装飾部品の保管(12-22 ユーザー指示・項目 m-decoremove)。
// 装飾の部品ファイル(town_kit3・4・11・14〜29)は、部品の登録をここの part で行う。
// ARCHIVED にある id は登録せず(街・家・作業台には出ない)、形の作り方を ARCHIVED_PARTS に取っておく。
// 家の「内部」クラスなどで使う時は ARCHIVED_PARTS[id].fn で形を組める。部品に戻す時は、直してから ARCHIVED の行を消す。
// 材料キー(parts_common.js)と絵(assets/castle/tex)は消していない。抜いた配置と削除した組み合わせ表は decor_archive.json。
// 分類は MUSE の再検証による(目で見たのは代表24種だけ。文化違いの絵柄ごとの判定は未了)。
import {part as register} from './fantasy_kit1.js';
export const WHY={plate:'絵の板で部品の形になっていない(背景ごとの正方形)',shape:'形が用途と合わない',indoor:'内部・特殊用途(外装でない)'};
const LIST={
 plate:`dc_glass_diamond dc_glass_rose dc_shield_eagle dc_shield_lion dc_shield_star dc_shield_wave
  dc_glass_cross dc_glass_lily dc_shield_bear dc_shield_ship dc_glass_geo dc_glass_lotus
  dc_shield_turtle dc_glass_mosaic dc_shield_sunstone dc_wallpanel_serpentine dc_wallpanel_slate dc_win_bars
  dc_win_flower dc_win_hanji dc_win_lattice dc_win_lit dc_win_mashrabiya dc_win_round
  dc_win_shutter_blue dc_win_tibet dc_win_trulli dc_glass_sunrise dc_glass_vine dc_shield_oak
  dc_wallpanel_azulejo dc_wallpanel_carved dc_wallpanel_mudcloth dc_win_af_carved dc_win_an_stone dc_win_bt_rabsel
  dc_win_eub_brick dc_win_id_bamboo dc_win_in_jharokha dc_win_jp_kumiko dc_win_ne_diamond dc_win_oc_tapa
  dc_win_ru_carved dc_glass_fant_crystal dc_shield_jp_tomoe dc_wallpanel_bt_painted dc_wallpanel_cn_lacquer dc_wallpanel_kr_bojagi
  dc_win_alp_carved dc_win_dark_thorn dc_win_eu_timber dc_win_fant_crystal dc_win_gr_arch dc_win_mea_mud
  dc_win_rm_lattice dc_win_wood_mushroom dc_glass_me_girih dc_glass_ru_arch dc_shield_me_crescent dc_shield_oc_koru
  dc_wallpanel_eu_knot dc_wallpanel_gr_mosaic dc_wallpanel_rm_fresco dc_wallpanel_tb_thangka dc_glass_an_sun dc_glass_oc_shell
  dc_shield_eub_tower dc_shield_kr_taegeuk dc_wallpanel_id_carved dc_glass_eu_rose dc_shield_wood_acorn dc_wallpanel_fant_crystal
  dc_wallpanel_rm_mosaic dc_wallpanel_wood_carved dc_glass_alp_edelweiss dc_glass_dark_thorn dc_glass_jp_sakura dc_shield_alp_edelweiss
  dc_shield_gr_olive dc_wallpanel_ne_knot dc_glass_lancet_flame dc_glass_lancet_star dc_glass_rose_blue dc_glass_rose_red
  dc_relief_portal_knot dc_relief_portal_sun dc_relief_portal_vine dc_relief_portal_wave dc_shield_hall_key dc_shield_hall_tower
  dc_vane_arrow dc_win_tower_arch dc_win_tower_lit dc_tile_green dc_tile_iznik dc_tile_star_multi
  dc_win_arch_cusped dc_win_arch_horseshoe dc_win_arch_pointed dc_clock_blue dc_clock_gold dc_clock_stone
  dc_clock_sun dc_relief_portal_shield dc_relief_portal_star dc_vane_ship dc_vane_sunmoon dc_win_lead_arch_blue
  dc_win_lead_bullseye dc_win_lead_diamond_green dc_win_lead_iron_teal dc_win_lead_quarry_amber dc_win_lead_rect_warm dc_clock_cn_bronze
  dc_clock_fant_crystal dc_clock_in_lotus dc_clock_me_astrolabe dc_relief_portal_jp_wave dc_relief_portal_kr_cloud dc_relief_portal_oc_koru
  dc_tile_jp_seigaiha dc_tile_kr_celadon dc_tile_oc_tapa dc_vane_kr_taegeuk dc_vane_me_crescent dc_vane_oc_wave
  dc_vane_tb_prayer`,
 shape:`dc_banner_dragon dc_banner_moon dc_banner_sun dc_banner_tree dc_banner_crown dc_curtain_blue
  dc_curtain_lace dc_curtain_red dc_shutter_blue dc_shutter_green dc_shutter_red dc_shutter_white
  dc_banner_flame dc_banner_mountain dc_banner_star dc_banner_knot dc_banner_wave dc_curtain_geo
  dc_curtain_noren dc_shutter_bamboo dc_shutter_lattice dc_banner_mandala dc_curtain_batik dc_curtain_ger
  dc_shutter_hanji dc_shutter_plain dc_curtain_beads dc_banner_an_chakana dc_banner_bt_lotus dc_banner_ru_sun
  dc_curtain_in_sari dc_curtain_ne_wool dc_shutter_alp_flower dc_shutter_me_geo dc_banner_dark_thorn dc_banner_eu_fleur
  dc_banner_wood_acorn dc_curtain_dark_velvet dc_curtain_tb_wool dc_shutter_cn_lattice dc_shutter_oc_tapa dc_curtain_af_kente
  dc_curtain_an_wool dc_shutter_mea_palm dc_shutter_ru_painted dc_banner_rm_laurel dc_banner_tb_prayer dc_curtain_eu_lace
  dc_shutter_wood_bark dc_banner_af_sun dc_curtain_kr_bojagi dc_curtain_mea_stripe dc_shutter_eub_flower dc_shutter_jp_lattice
  dc_banner_castle_crimson dc_banner_nave_blue dc_banner_nave_crimson dc_banner_nave_gold dc_band_arabesque dc_band_lotus
  dc_band_muqarnas dc_band_sandstone dc_band_star_turq dc_band_terracotta dc_mashrabiya_arch dc_mashrabiya_balcony
  dc_mashrabiya_palmette dc_mashrabiya_star dc_mashrabiya_teak dc_mashrabiya_turned dc_curtain_stage_blue dc_curtain_stage_gold
  dc_curtain_stage_red`,
 indoor:`dc_altar_cloth_purple dc_altar_cloth_white dc_altar_cloth_blue dc_altar_cloth_red dc_seat_tier_marble dc_seat_tier_stone
  dc_seat_tier_wood dc_altar_cloth_cn_redgold dc_altar_cloth_in_marigold dc_altar_cloth_tb_brocade dc_seat_tier_eub_brick dc_seat_tier_fant_crystal
  dc_seat_tier_me_tile`,
};
export const ARCHIVED=Object.fromEntries(Object.entries(LIST).flatMap(([why,s])=>s.trim().split(/\s+/).map(id=>[id,why])));// id → 外した訳(WHY)
export const ARCHIVED_PARTS={};
export const part=(id,name,role,model,fn)=>{if(ARCHIVED[id])ARCHIVED_PARTS[id]={id,name,role,model,fn,why:ARCHIVED[id]};else register(id,name,role,model,fn)};
