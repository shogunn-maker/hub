# 段6b 産地の素(経済の層の詳細設計 第2版 2章・作る順の1段目。仕様書 0章・論点5・魔導石の定義 3章)
# 了承: 仕様書 第1版(12-21 06:28 ユーザー「承認する」)・詳細設計 第2版(12-21 06:56 ユーザー「それで進めて」)。ハブの項目 e-econdesign。
# 何をするか(数式なし):
#  世界を作る時に1回だけ、いまある地形・気候・魔力・経済の素から、鉄・木材・塩・馬・魔導石(土地の分)の「産地の素」を、
#  地図のマス(1マス=約28.6km四方)ごとに1枚ずつ作る。ゲーム中は書き換えない。経済の素(econ.npz)も書き換えない。
#  値は「そのマスがその資源にどれだけ向いているか」の0〜1(1=いちばん向いている)。量(トン)にするのは、資源の窓口(res_table.py)が
#  働く人の数と名前つきの倍率と、時間ゼロの釣り合わせ(calib.json)の「1人あたりの量」を掛けてから(詳細設計 4章・7章)。
#  ・鉄  : 地脈の近くの丘と山(街の形成が鉱山の街を地脈の上に置くのとそろえる)。地脈から離れるほど弱まる(約40kmで3分の1)。
#  ・木材: 月の育ちが良く、畑になっていない土地(森)。寒い所は育つ月が少ない分だけ少ない。人が多い所は畑に開かれて少ない。
#  ・塩  : 暑くて乾いた海岸(塩田)と、乾いた内陸の盆地・湖のほとり(塩湖)。湿った海岸も海水を煮て少しは採れる(下の SEA_SALT_MIN)。
#  ・馬  : 平らな草原(牧畜の素が多く、乾き気味の草原・サバンナの気候)。
#  ・魔導石(土地の分): 魔力だまりと地脈のまわり。だまりの強さ(強・中・弱)と魔力の濃さで決め、中心ほど濃い。
#    あわせて、その場所で掘れる石の「純度とレベルの段の真ん中」(1〜10)を持つ(魔導石の定義 3章「だまりの中心と地脈の上ほど、レベルと純度が高い」)。
#    魔物の巣(魔力の帯3)も土地としては産地に数える。巣は魔物がいるので掘れず、征服すると掘る産地になる(仕様の例外)。巣で掘れるかは窓口が決める。
#    魔物から取る分は、ここでは作らない(毎月、魔物の計算 magic_dyn.py の口から読む)。
#  使う物: terrain.npz(高さ・切れ目)・climate/map.npz(その場が何か 0陸 1海 2湖 3池 4川 5氷河)・climate/climate_base.npz(月の気温・地面に届く水・潜在蒸発)・
#          climate/world-data.png(群系)・magic.npz と pools.json(だまり・地脈・魔力量)・econ.npz(月の育ち・牧畜・養える人の数・魔力の帯)
#  ここでの数値(しきい値・重み)はすべて Claude の判断の仮の値(理由は各行)。ユーザーはいつでも覆せる。
#  numpy だけで動く(scipy を使わない)。世界の東西はつながっている(左右の端を折り返して数える)。
# 使い方: python3 -I res_base.py <世界フォルダ>   → res_base.npz・res_base.png。最後の行に要約(JSON)。
import sys, os, json, time
import numpy as np

H, W = 700, 1400
NAMES = ('iron', 'wood', 'salt', 'horse', 'stone')                       # 鉄・木材・塩・馬・魔導石(土地の分)
JP = {'iron': '鉄', 'wood': '木材', 'salt': '塩', 'horse': '馬', 'stone': '魔導石(土地)'}
# 群系(Azgaar番号・econ_base.py と同じ) 0海 1暑い砂漠 2寒い砂漠 3サバンナ 4草原 5熱帯季節林 6温帯落葉樹林 7熱帯雨林 8温帯雨林 9タイガ 10ツンドラ 11氷河 12湿地
FOREST = np.array([0, 0, 0, .3, .15, 1, 1, 1, 1, .9, .05, 0, .4], np.float32)      # 森の割合の目安(森の群系=1・サバンナは疎林・湿地は半分ほど)
STEPPE = np.array([0, .1, .2, .6, 1, 0, .2, 0, 0, 0, .1, 0, .05], np.float32)      # 馬に向く草地の目安(草原=1・サバンナ=0.6・砂漠と寒い荒れ地は少し)
VEIN_DECAY = np.exp(-1 / 1.4)    # 鉄: 地脈から1マス離れるごとに残る割合(約40kmで3分の1)。街の形成の「鉱山の街=地脈の上」より少し広く、地脈の脇の山も鉱山にする
VEIN_REACH = 6                    # 鉄・魔導石: 地脈・だまりから数えるのは6マス(約170km)まで
POOL_DECAY = np.exp(-1 / 1.5)    # 魔導石: だまりの縁から1マス離れるごとに残る割合
TIER_W = {1: .35, 2: .6, 3: 1.0}  # 魔導石: だまりの強さ(magic.npz の pools の値 1弱 2中 3強)ごとの重み
VEIN_STONE = .3                   # 魔導石: 地脈の上の重み(だまりより薄い。魔力の濃い地脈ほど上がり最大で倍)
FIELD_DENSITY = 80.0              # 木材: 1km2あたりこの人数で、土地の9割が畑と村に開かれたとみなす(中世の人の多い地方の目安)
SEA_SALT_MIN = .1                 # 塩: 湿った・涼しい海岸でも海水を煮て採れる分(暑く乾いた塩田の1割)。塩は暮らしに欠かせず、海辺で全く採れないのは不自然なため
LV_MIN, LV_MAX = 2.0, 8.0         # 魔導石: 掘る石の純度とレベルの段の真ん中(地脈の端=2・強いだまりの中心=8。9以上は「名のある石」で帳簿の外)


def up2(a):                       # 気候(半分の細かさ)→ 地図の細かさ
    return np.repeat(np.repeat(a, 2, -2), 2, -1)


def shift(a, dy, dx, fill=0):      # ずらす(東西は折り返し・南北の端は fill)
    o = np.roll(a, dx, -1)
    if dy == 0: return o
    o = np.roll(o, dy, -2)
    if dy > 0: o[..., :dy, :] = fill
    else: o[..., dy:, :] = fill
    return o


def grow_max(a, steps, decay):    # 値を周りへ広げる(1マス進むごとに decay を掛け、近い方の大きい値を残す)
    cur = a.astype(np.float32)
    for _ in range(steps):
        nb = cur.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx: nb = np.maximum(nb, shift(cur, dy, dx))
        cur = np.maximum(cur, nb * decay)
    return cur


def dilate(m, steps=1):           # 周り8マスへ広げる
    cur = m.copy()
    for _ in range(steps):
        nb = cur.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx: nb |= shift(cur, dy, dx, False)
        cur = nb
    return cur


def box_mean(a, r):               # (2r+1)四方の平均(東西は折り返し・南北の端は端の行を伸ばす)
    p = np.concatenate([a[:, -r:], a, a[:, :r]], 1)
    p = np.concatenate([np.repeat(p[:1], r, 0), p, np.repeat(p[-1:], r, 0)], 0).astype(np.float64)
    c = np.cumsum(np.cumsum(p, 0), 1); c = np.pad(c, ((1, 0), (1, 0)))
    k = 2 * r + 1
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return (s / (k * k)).astype(np.float32)


def load_biome(path):
    from PIL import Image
    return np.clip(np.array(Image.open(path))[..., 1].astype(int), 0, 12)


def build(d):
    cd = os.path.join(d, 'climate')
    tz = np.load(os.path.join(d, 'terrain.npz')); el = tz['elev_m'].astype(np.float32); kmpx = float(tz['km_per_px'])
    kind = np.load(os.path.join(cd, 'map.npz'))['kind']
    cb = np.load(os.path.join(cd, 'climate_base.npz'))
    bio = load_biome(os.path.join(cd, 'world-data.png'))
    mg = np.load(os.path.join(d, 'magic.npz')); ec = np.load(os.path.join(d, 'econ.npz'))
    la = np.deg2rad(90 - (np.arange(H) + .5) * 180 / H)[:, None] * np.ones((1, W), np.float32)
    area = (kmpx * kmpx) * np.cos(la)                                                     # マスの面積 km2
    sea = kind == 1; lakes = (kind == 2) | (kind == 3)
    ok = (kind == 0) | (kind == 4)                                                         # 産地になれる所=陸と川のマス(海・湖・池・氷河は外す)
    # 地形: 坂(m/km)と、まわり(約140km四方)より高い分
    dy_ = np.abs(shift(el, 1, 0) - el); dx_ = np.abs(shift(el, 0, 1) - el) / np.maximum(np.cos(la), 0.05)
    slope = np.maximum(dy_, dx_) / kmpx; slope[0] = slope[1]
    above = el - box_mean(el, 2)
    # 気候: 年平均の気温・乾き(地面に届く水÷潜在蒸発の年の合計)
    T = up2(cb['T_mean'].astype(np.float32)); t_year = T.mean(0)
    arid = up2(cb['liquid'].astype(np.float32)).sum(0) / np.maximum(up2(cb['PET'].astype(np.float32)).sum(0), 1)
    dry = np.clip((0.5 - arid) / 0.4, 0, 1)                                                # 乾き: 水が蒸発の1割以下で1・半分以上で0
    hot = np.clip((t_year - 12) / 12, 0, 1)                                                # 暑さ: 年平均12℃で0・24℃以上で1
    grow = ec['grow'].astype(np.float32)                                                    # 月の育ち(12枚・0〜1・畑と野と魔物の餌が共有)
    grow_months = np.clip(grow.sum(0) / 8, 0, 1)                                            # 育つ月の多さ(よく育つ月8つ分で満)
    veins = mg['veins'].any(0); pools = mg['pools'].astype(int); mana = mg['mana'].astype(np.float32)
    people = ec['people'].astype(np.float32); band = ec['band']

    out = {}
    # 鉄: 地脈の近さ × 丘と山(坂が急か、まわりより高い)
    near_vein = grow_max(veins.astype(np.float32), VEIN_REACH, VEIN_DECAY)
    relief = np.clip(np.maximum(slope / 40, above / 150), 0, 1)                            # 坂40m/km以上か、まわりより150m以上高いと満
    out['iron'] = near_vein * relief * ok
    # 木材: 森の割合 × 育つ月の多さ × 畑になっていない割合
    field = np.clip(people / np.maximum(area, 1) / FIELD_DENSITY, 0, 0.9)
    out['wood'] = FOREST[bio] * grow_months * (1 - field) * ok
    # 塩: 海岸(塩田は暑く乾いた所ほど)と、乾いた内陸の盆地・湖のほとり
    coast = ok & dilate(sea, 1)
    sea_salt = coast * (SEA_SALT_MIN + (1 - SEA_SALT_MIN) * hot * dry)
    basin = np.clip((box_mean(el, 4) - el - 50) / 200, 0, 1)                               # まわり(約260km四方)より50m以上低い窪地・250mで満
    lake_shore = dilate(lakes, 1)
    inland_salt = dry * dry * np.maximum(basin, lake_shore.astype(np.float32)) * ok       # 乾きは2乗(本当に乾いた所だけ塩湖になる)
    out['salt'] = np.maximum(sea_salt, inland_salt)
    # 馬: 牧畜の素(上位1%で満) × 草地 × 乾き気味(水が蒸発の約3分の1の所が一番)
    pas = ec['pasture'].astype(np.float32); ref = np.percentile(pas[ok & (pas > 0)], 99) if (ok & (pas > 0)).any() else 1.0
    semi = np.clip(1 - np.abs(arid - 0.35) / 0.35, 0.3, 1)
    out['horse'] = np.clip(pas / max(ref, 1e-6), 0, 1) * STEPPE[bio] * semi * ok
    # 魔導石(土地の分): だまり(強さの重み)と地脈(魔力の濃さで重み)を周りへ広げる
    pw = np.zeros((H, W), np.float32)
    for t_, w_ in TIER_W.items(): pw[pools == t_] = w_
    vw = veins * VEIN_STONE * (1 + np.clip(mana, 0, 2) / 2)
    src = np.maximum(pw, vw)
    stone = grow_max(src, VEIN_REACH, POOL_DECAY) * (ok | (pools > 0)) * (kind != 1) * (kind != 5)
    out['stone'] = stone
    lv = np.where(stone > 0, LV_MIN + (LV_MAX - LV_MIN) * np.clip(stone, 0, 1), 0).astype(np.float32)
    for k in NAMES: out[k] = np.clip(np.nan_to_num(out[k]), 0, 1).astype(np.float32)
    ctx = dict(ok=ok, veins=veins, pools=pools, bio=bio, dry=dry, coast=coast, area=area, band=band, kind=kind)
    return out, lv, ctx


def summary(out, lv, ctx, sec):
    ok, area = ctx['ok'], ctx['area']; wa = area * ok; land_area = wa.sum()
    near = lambda m, n: dilate(m, n)
    place = {                                                                              # 「狙った所」に何割が集まったか(面積×値の重みで)
        'iron': near(ctx['veins'], 3),                                                     # 地脈から3マス(約90km)以内
        'wood': np.isin(ctx['bio'], [5, 6, 7, 8, 9]),                                      # 森の群系
        'salt': ctx['coast'] | (ctx['dry'] > 0.5),                                         # 海岸か乾いた土地
        'horse': np.isin(ctx['bio'], [3, 4]),                                              # 草原・サバンナ
        'stone': near(ctx['pools'] > 0, 3) | near(ctx['veins'], 1)}                        # だまりから3マス・地脈から1マス以内
    res = {}
    for k in NAMES:
        v = out[k]; tot = float((v * area).sum())
        res[JP[k]] = {'産地の陸の割合(0.1以上)': round(float(((v >= 0.1) * wa).sum() / land_area), 3),
                      '陸の平均': round(float((v * wa).sum() / land_area), 4),
                      '狙った所に集まった割合': round(float((v * area * place[k]).sum() / max(tot, 1e-9)), 3),
                      '上位1割の土地が持つ割合': round(top_share(v[ok], area[ok], 0.1), 3)}
    s = out['stone'] > 0
    res['魔導石(土地)']['段の真ん中 平均/最大'] = [round(float(lv[s].mean()), 2) if s.any() else 0, round(float(lv.max()), 2)]
    res['魔導石(土地)']['巣の中の割合'] = round(float((out['stone'] * area * (ctx['band'] == 3)).sum() / max(float((out['stone'] * area).sum()), 1e-9)), 3)
    res['秒'] = round(sec, 1)
    return res


def top_share(v, a, q):
    if v.size == 0 or v.sum() == 0: return 0.0
    o = np.argsort(-v); wa = a[o]; cum = np.cumsum(wa) / wa.sum()
    n = int(np.searchsorted(cum, q)) + 1
    return float((v[o][:n] * wa[:n]).sum() / (v * a).sum())


def picture(out, kind, path):      # 確認の絵: 5つの資源を色で重ねる(濃いほど多い)
    try:
        from PIL import Image
    except ImportError:
        return
    img = np.zeros((H, W, 3), np.float32)
    img[:] = (225, 218, 200); img[kind == 1] = (190, 208, 228); img[(kind == 2) | (kind == 3)] = (150, 185, 225); img[kind == 5] = (245, 248, 252)
    col = {'wood': (40, 120, 50), 'horse': (200, 170, 60), 'salt': (240, 240, 240), 'iron': (90, 60, 50), 'stone': (130, 50, 180)}
    for k in ('wood', 'horse', 'salt', 'iron', 'stone'):
        a = np.clip(out[k], 0, 1)[..., None] * (0.85 if k != 'salt' else 0.9)
        img = img * (1 - a) + np.array(col[k], np.float32) * a
    Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(path)


def main(d):
    t0 = time.time()
    out, lv, ctx = build(d)
    np.savez_compressed(os.path.join(d, 'res_base.npz'), **{k: out[k].astype(np.float16) for k in NAMES}, stone_lv=lv.astype(np.float16), names=np.array(NAMES),
                        note='産地の素(段6b・12-21 経済の詳細設計 第2版)。マスごとに0〜1(1=いちばん向いている)。iron=鉄(地脈の近くの丘と山)・wood=木材(育ちの良い森・畑でない所)・'
                             'salt=塩(暑く乾いた海岸と乾いた内陸の盆地・湖のほとり)・horse=馬(平らで乾き気味の草原)・stone=魔導石の土地の分(だまりと地脈のまわり・巣を含む)・'
                             'stone_lv=掘る石の純度とレベルの段の真ん中(1〜10)。量にするのは資源の窓口 res_table.py(働く人×倍率×1人あたりの量)。ゲーム中は書き換えない')
    picture(out, ctx['kind'], os.path.join(d, 'res_base.png'))
    print(json.dumps(summary(out, lv, ctx, time.time() - t0), ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1])
