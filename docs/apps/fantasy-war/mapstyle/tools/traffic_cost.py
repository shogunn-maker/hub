# 段8 交通網の最初の部品: 通りにくさの1枚(項目 n-cost・仕様書 cost_spec.html・詳細設計 cost_design.html)
# 決定: 交通網の「通りにくさの1枚」だけを経済・人口動態より先に作る(12-20 08:39 ユーザー)。仕様書承認(12-21 06:20)・詳細設計「進めて」(12-21 06:26)。
#  足元は種類でなく軸(12-06 02:50)。段階0=道・水路・大きく緩い川・湖(12-06 02:49)。海は近海だけ舟で通れる(12-20 09:53)。
# 考え方(数式なし・数字はすべて仮):
#  足元の軸5本(0=楽〜1=とても大変): 坂・茂み・ぬかるみ・雪と氷(月ごと)・高さの苦しさ。
#  舟の水(月ごと): 船の通れる川(深さ1.5m以上の月)・湖と池・近海(海岸から1マス約30kmまで)。
#  大河: 年のうち半分以上 船が通れる川。徒歩では越えにくい(渡り場は除く)。
#  どの手段がどれだけ通りにくいかは、窓口 traffic.py の表で決める。ここは世界の状態だけを書く。
# 使い方: python3 -I traffic_cost.py <世界フォルダ>  → <世界>/traffic/cost.npz
import sys, os, json, time, numpy as np
from scipy import ndimage as ndi
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'climate_gauss'))
from world_water import river_state

# 茂み: 群系(Azgaar番号) 0海 1暑い砂漠 2寒い砂漠 3サバンナ 4草原 5熱帯季節林 6温帯落葉樹林 7熱帯雨林 8温帯雨林 9タイガ 10ツンドラ 11氷河 12湿地
BUSH = np.array([0, 0, 0, 0.2, 0.05, 0.7, 0.5, 1.0, 0.8, 0.6, 0.1, 0, 0.4], np.float32)
MUD = np.array([0, 0.5, 0.2, 0, 0, 0, 0, 0, 0, 0, 0.5, 0, 1.0], np.float32)
SLOPE_FULL = 60.0          # 坂の軸が1になる傾き(m/km)。旧の国の計算の「傾き/15を6で頭打ち」(=90m/kmで最大)に近い
SNOW_FULL = 0.3            # 雪と氷の軸が1になる積雪(雪を水にした深さ m)
HIGH_FROM, HIGH_FULL = 2500.0, 5000.0
NAV_DEPTH = 1.5            # 船の通れる川の深さ(m・経済の素と同じ)


def main(d):
    t0 = time.time()
    tz = np.load(os.path.join(d, 'terrain.npz')); el = tz['elev_m'].astype(np.float32); kmpx = float(tz['km_per_px'])
    cd = os.path.join(d, 'climate'); kind = np.load(os.path.join(cd, 'map.npz'))['kind']; H, W = kind.shape
    wz = np.load(os.path.join(cd, 'water.npz')); cb = np.load(os.path.join(cd, 'climate_base.npz'))
    bio = np.clip(np.array(Image.open(os.path.join(cd, 'world-data.png')))[..., 1].astype(int), 0, 12)
    sea = kind == 1; lake = (kind == 2) | (kind == 3); ice = kind == 5; land = ~sea & ~lake
    la = np.deg2rad(90 - (np.arange(H) + .5) * 180 / H)[:, None]
    # 坂(旧の国の計算と同じ測り方: 上下・左右の隣との差の大きい方 ÷ 距離)
    slope = np.maximum(np.abs(np.roll(el, 1, 0) - el), np.abs(np.roll(el, 1, 1) - el) / np.maximum(np.cos(la), 0.05)) / kmpx
    a_slope = np.clip(slope / SLOPE_FULL, 0, 1)
    a_bush = BUSH[bio]
    # ぬかるみ: 群系+年の雨の多さ(雨の多い所ほど少し上げる。年2000mmで+0.2)
    rain = cb['P_sum'].astype(np.float32).sum(0); rain = np.repeat(np.repeat(rain, H // rain.shape[0], 0), W // rain.shape[1], 1)
    a_mud = np.clip(MUD[bio] + 0.2 * np.clip(rain / 2000.0, 0, 1), 0, 1)
    # 雪と氷(12か月)
    swe = wz['snow_swe_month_m'].astype(np.float32)
    a_snow = np.clip(swe / SNOW_FULL, 0, 1); a_snow[:, ice] = 1.0
    a_high = np.clip((el - HIGH_FROM) / (HIGH_FULL - HIGH_FROM), 0, 1)
    axes = np.stack([a_slope, a_bush, a_mud, a_high]).astype(np.float16)
    for a in (axes, a_snow): a[..., ~land] = 0
    # 舟の水(12か月)
    ri = wz['river_idx']; depth = np.stack([river_state(wz, m)[1] for m in range(12)], 0)      # (12, 川のマス)
    nav = np.zeros((12, H * W), bool); nav[:, ri] = depth >= NAV_DEPTH; nav = nav.reshape(12, H, W) & land
    near_sea = sea & ndi.binary_dilation(land, structure=np.ones((3, 3), bool))                # 近海=海岸から1マス
    boat = nav | lake[None] | near_sea[None]
    big = (nav.sum(0) >= 6)                                                                     # 大河(徒歩で越えにくい)
    nodes = json.load(open(os.path.join(d, 'nodes.json')))['nodes']
    ford = np.zeros((H, W), bool)
    for n in nodes:
        if n['kind'] == '渡り場': ford[n['row'], n['col']] = True
    od = os.path.join(d, 'traffic'); os.makedirs(od, exist_ok=True)
    np.savez_compressed(os.path.join(od, 'cost.npz'), axes=axes, axis_names=np.array(['坂', '茂み', 'ぬかるみ', '高さの苦しさ']),
                        snow=a_snow.astype(np.float16), boat=boat, big_river=big & ~ford, ford=ford, land=land, sea=sea, lake=lake,
                        km_per_px=np.float32(kmpx),
                        note='通りにくさの1枚(段8・12-21)。axes=足元の軸(0〜1)・snow=雪と氷(12か月・0〜1)・boat=舟の通れる水(12か月)・big_river=徒歩で越えにくい大河(渡り場を除く)')
    s = {'陸のマス': int(land.sum()), '坂の軸 陸の平均': round(float(a_slope[land].mean()), 3), '茂みの軸 陸の平均': round(float(a_bush[land].mean()), 3),
         '舟の通れる水のマス(年に1か月以上)': int(boat.any(0).sum()), '近海のマス': int(near_sea.sum()), '大河のマス': int((big & ~ford).sum()), '渡り場': int(ford.sum()),
         '秒': round(time.time() - t0, 1)}
    print(json.dumps(s, ensure_ascii=False))
    return s


if __name__ == '__main__':
    main(sys.argv[1])
