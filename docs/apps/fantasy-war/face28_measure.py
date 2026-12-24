# face28_measure.py — 段分けの三角形と生成量の数え直し（試作区画の外挿ではない）
# 2026-12-21 統合の側の指摘で段を直した: 網の1辺が約8画素になる距離=網×80。
# 段の比を2倍までに抑え、4m・8m・32m・64mの間の段を足した。
import math, json
FACE=28600.0
def grid_tri(step, side=FACE):
    n=int(side/step); return 2*n*n
def ring_tri(step, r_in, r_out):
    return round(math.pi*(r_out**2-r_in**2)/step**2*2)
TIERS=[(2,0,160),(4,160,320),(8,320,640),(16,640,1280),(32,1280,2560),(64,2560,5120),(110,5120,8000)]
out={
 "face_side_m": FACE,
 "far_110m_whole_face_tri": grid_tri(110),
 "tiers": [{"mesh_m":m,"r_in":a,"r_out":b,"tri":ring_tri(m,a,b),
            "edge_px_inner": round(640*m/a,1) if a else None,
            "edge_px_outer": round(640*m/b,1)} for m,a,b in TIERS],
 "one_screen_ground_tri_upper_8km": sum(ring_tri(m,a,b) for m,a,b in TIERS),
 "existing_town_view_near_6x6_tiles_tri": 36*64*64*2,
 "sector_proto_measured_tri": {"far":3290,"mid":19390,"near_overview":42978,"levee":21260,"town":15822},
 "sector_area_km2": 2.4*1.8, "face_area_km2": 28.6**2,
 "lod_switch_m": {"2m_until":160,"4m_until":320,"8m_until":640,"16m_until":1280,
                  "32m_until":2560,"64m_until":5120,"110m_beyond":5120,"110m_8px_at":8800},
 "iphone_measured": False,
}
print(json.dumps(out,ensure_ascii=False,indent=1))
