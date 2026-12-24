# 経済の層の試験(詳細設計 第2版 8章)。作る順の段ごとに試験を足していく。
# いまあるのは 段1=産地の素(res_base.py・make_world の段6b)と、段2=窓口(res_table.py・pop_window.py・magic_dyn.py の口)と、段3=食糧だけの帳簿と、段4=税と支出と兵と、段5=資源と武器と、段6=魔導石と、段7=流れる・物価(econ_sim.py・econ_stone.py・econ_flow.py)の試験。
# 使い方:
#   python3 -I test_econ.py <世界フォルダ>   … 本物の世界(make_world.py が作った sp<seed>/)で試験する。res_base.npz が無ければ作る。
#   python3 -I test_econ.py --fake           … 形だけ本物と同じ「作り物の世界」を作って試験する(プログラムの動きの確かめ。数の確かめは本物の世界で行う)
# 結果は数で出す(目で見る確かめではなく実測)。不合格があれば終わりの行に「不合格」と出し、終了コード1を返す。
import sys, os, json, time, shutil, tempfile
import numpy as np
T = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, T)
import res_base as RB

H, W = RB.H, RB.W
LIMITS = {                                   # 段1の合格の線(Claude の判断の仮の値。本物の世界の実測で見直す)
    '産地の陸の割合の下限': 0.003,           # どの資源も、陸の0.3%以上で採れる(どこにも無い資源を作らない)
    '産地の陸の割合の上限': 0.8,             # どの資源も、陸の8割を超えて広がらない(どこでも採れる資源にしない=交易が起きる)
    '狙った所に集まった割合の下限': 0.6,     # 仕様の「産地の決め方」の場所に、量の6割以上が集まる
    '秒の上限': 60.0}                        # 世界を作る時の1回で、1分以内


def fake_world(d, seed=1):
    """本物と同じファイル・同じ形・同じ値の範囲を持つ作り物の世界(試験の道具。本物の世界の代わりにはしない)"""
    rng = np.random.default_rng(seed)
    def smooth(r, n=3):
        a = rng.standard_normal((H, W)).astype(np.float32)
        for _ in range(n): a = RB.box_mean(a, r)
        return a / max(a.std(), 1e-6)
    la = 90 - (np.arange(H) + .5) * 180 / H; LAT = la[:, None] * np.ones((1, W), np.float32)
    el = smooth(20) * 1500 - 600 + smooth(3) * 300                                           # 陸が3割前後になる高さ
    kind = np.where(el > 0, 0, 1).astype(np.uint8)
    lake = (el > 0) & (smooth(6) > 2.6); kind[lake] = 2
    river = (kind == 0) & (np.abs(smooth(8)) < 0.04); kind[river] = 4
    kind[(np.abs(LAT) > 72) & (kind == 0)] = 5
    os.makedirs(os.path.join(d, 'climate'), exist_ok=True)
    np.savez_compressed(os.path.join(d, 'terrain.npz'), elev_m=el.astype(np.float32), sea=kind == 1, km_per_px=np.float32(40075 / W), cut_col=np.int32(0))
    np.savez_compressed(os.path.join(d, 'climate', 'map.npz'), kind=kind)
    h2 = lambda a: a[::2, ::2]
    mon = np.arange(12)[:, None, None]
    Tm = 28 - 0.55 * np.abs(LAT)[None] + 12 * np.cos((mon - 6) / 12 * 2 * np.pi) * np.sign(LAT)[None] * np.clip(np.abs(LAT)[None] / 60, 0, 1) - np.clip(el, 0, None)[None] / 160
    wet = np.clip(1.2 * np.cos(np.deg2rad(LAT) * 3) ** 2 + 0.4 * smooth(10), 0.02, 3)       # 赤道と中緯度が湿り、亜熱帯が乾く
    PET = np.clip(Tm, 0, None) * 6 + 5; liq = PET * wet[None] * (0.7 + 0.3 * rng.random((12, 1, 1)))
    f16 = lambda x: np.asarray(x, np.float16)
    np.savez_compressed(os.path.join(d, 'climate', 'climate_base.npz'), T_mean=f16(h2(Tm.transpose(1, 2, 0)).transpose(2, 0, 1)),
                        liquid=f16(h2(liq.transpose(1, 2, 0)).transpose(2, 0, 1)), PET=f16(h2(PET.transpose(1, 2, 0)).transpose(2, 0, 1)))
    ty = Tm.mean(0); ar = liq.sum(0) / PET.sum(0)
    bio = np.full((H, W), 4, np.uint8)
    bio[(ar < 0.15) & (ty >= 15)] = 1; bio[(ar < 0.15) & (ty < 15)] = 2
    bio[(ar >= 0.15) & (ar < 0.45) & (ty >= 20)] = 3; bio[(ar >= 0.15) & (ar < 0.45) & (ty < 20)] = 4
    bio[(ar >= 0.45) & (ty >= 22)] = 7; bio[(ar >= 0.45) & (ty >= 15) & (ty < 22)] = 5; bio[(ar >= 0.45) & (ty >= 5) & (ty < 15)] = 6
    bio[(ar >= 0.45) & (ty >= -3) & (ty < 5)] = 9; bio[ty < -3] = 10; bio[kind == 1] = 0; bio[kind == 5] = 11
    from PIL import Image
    img = np.zeros((H, W, 3), np.uint8); img[..., 1] = bio; Image.fromarray(img).save(os.path.join(d, 'climate', 'world-data.png'))
    land = (kind == 0) | (kind == 4)
    veins = np.zeros((4, H, W), bool); veins[0] = (np.abs(smooth(12)) < 0.05) & land          # 地脈(地の元素の1枚だけに置く。試験は「どれかの地脈」で読む)
    pools = np.zeros((H, W), np.uint8); pv = smooth(4)
    pools[(pv > 2.9) & land] = 1; pools[(pv > 3.2) & land] = 2; pools[(pv > 3.5) & land] = 3
    mana = smooth(15); band = np.full((H, W), 1, np.int8); band[mana < -1.5] = 0; band[(mana >= 1) | veins.any(0)] = 2; band[pools > 0] = 3
    np.savez_compressed(os.path.join(d, 'magic.npz'), pools=pools, veins=veins, mana=mana.astype(np.float16), elem=np.stack([smooth(15)] * 4).astype(np.float16), thin=mana < -1.5)
    ys, xs = np.nonzero(pools); pick = rng.choice(len(ys), size=min(40, len(ys)), replace=False) if len(ys) else []
    tiers = {1: '弱', 2: '中', 3: '強'}
    json.dump(dict(pools=[dict(tier=tiers[int(pools[ys[i], xs[i]])], x=int(xs[i]), y=int(ys[i]), peak=[int(xs[i]), int(ys[i])], area=1, water_side=False) for i in pick]),
              open(os.path.join(d, 'pools.json'), 'w'), ensure_ascii=False)
    grow = np.clip((Tm - 5) / 15, 0, 1) * np.clip(liq / np.maximum(PET, 1), 0, 1) * land[None]
    pas = 60 * np.isin(bio, [3, 4]) * np.clip(grow.sum(0) / 6, 0, 1) * land
    kmpx = 40075 / W; area = kmpx * kmpx * np.cos(np.deg2rad(LAT))
    fy = 60 * np.clip(grow.sum(0) / 6, 0, 1.4) * land                                        # 畑の年の上限の目安(トン/km2)
    fm = fy[None] * grow / np.maximum(grow.sum(0), 1e-6)
    fish = 6.0 * land * dilate8(kind == 1)
    feed = (fy + pas + fish) * land * area                                                   # 経済の素と同じ: 養える人数=食べ物×耕す割合÷1人0.25トン(世界で約4.4億に合わせる)
    people = feed / 0.25 * (4.4e8 / max(feed.sum() / 0.25, 1))
    np.savez_compressed(os.path.join(d, 'econ.npz'), grow=grow.astype(np.float16), pasture=pas.astype(np.float16), people=people.astype(np.float32), band=band,
                        food_year=fy.astype(np.float16), food_month=fm.astype(np.float16), fish=fish.astype(np.float16), usable=land.astype(np.float16),
                        note='作り物の世界(test_econ.py の試験の道具)')


    os.makedirs(os.path.join(d, 'town'), exist_ok=True)                                     # 街の形成の結果の代わり(職人の数を出すため)
    order = np.argsort(-people.ravel())[:400]; tags = ['craft', 'mining', 'trade', 'magic', 'farming']
    towns = [dict(id=i, row=int(f // W), col=int(f % W), 人口=int(people.ravel()[f] * 0.12), 産業=tags[i % 5]) for i, f in enumerate(order)]
    json.dump(dict(街=towns), open(os.path.join(d, 'town', 'towns.json'), 'w'), ensure_ascii=False)


def dilate8(m): return RB.dilate(m, 1)


def test_res_base(d):
    """段1 産地の素の試験。戻り: (合格か, 結果の辞書)"""
    fails = []; t0 = time.time()
    out, lv, ctx = RB.build(d); sec = time.time() - t0
    RB.main(d)                                                                              # ファイルにも書く(段6b と同じ呼び方)
    z = np.load(os.path.join(d, 'res_base.npz'))
    kind = ctx['kind']; ok = ctx['ok']
    for k in RB.NAMES:
        a = z[k].astype(np.float32)
        if a.shape != (H, W): fails.append('%s の形 %s' % (k, a.shape))
        if not np.isfinite(a).all(): fails.append('%s に数でない値' % k)
        if a.min() < 0 or a.max() > 1: fails.append('%s が0〜1の外 %.3f〜%.3f' % (k, a.min(), a.max()))
        if (a[(kind == 1) | (kind == 5)] > 0).any(): fails.append('%s が海か氷河に出た' % k)
    if 'stone_lv' not in z.files: fails.append('stone_lv が無い')
    else:
        l_ = z['stone_lv'].astype(np.float32); s_ = z['stone'].astype(np.float32) > 0
        if s_.any() and (l_[s_].min() < 1 or l_[s_].max() > 10): fails.append('段の真ん中が1〜10の外')
        if (l_[~s_] != 0).any(): fails.append('産地でない所に段がある')
    sm = RB.summary(out, lv, ctx, sec)
    for k in RB.NAMES:
        r = sm[RB.JP[k]]
        if r['産地の陸の割合(0.1以上)'] < LIMITS['産地の陸の割合の下限']: fails.append('%s の産地が少なすぎる %.4f' % (RB.JP[k], r['産地の陸の割合(0.1以上)']))
        if r['産地の陸の割合(0.1以上)'] > LIMITS['産地の陸の割合の上限']: fails.append('%s の産地が広すぎる %.3f' % (RB.JP[k], r['産地の陸の割合(0.1以上)']))
        if r['狙った所に集まった割合'] < LIMITS['狙った所に集まった割合の下限']: fails.append('%s が狙った所に集まらない %.3f' % (RB.JP[k], r['狙った所に集まった割合']))
    out2, lv2, _ = RB.build(d)                                                              # 同じ世界からは、いつも同じ産地の素
    if any(not np.array_equal(out[k], out2[k]) for k in RB.NAMES) or not np.array_equal(lv, lv2): fails.append('同じ世界から違う結果')
    if sec > LIMITS['秒の上限']: fails.append('遅い %.1f秒' % sec)
    return not fails, dict(段='1 産地の素', 合格=not fails, 不合格の理由=fails, 実測=sm, 合格の線=LIMITS)


class FakeTraffic:
    """作り物の世界の試験だけで使う交通網の代役(本物の traffic.py は numba と scipy が要り、この作業場所では動かないため)。
    本物の block_graph と同じ形(全部の区画・番号=行×350+列・つながりと近さ)を返す: 陸の区画と、陸のそばの海(近海)の区画を通り道にし、
    近さ=隣までの道のり(斜めは1.41)×通りにくさ(陸1・近海0.5)。東西はつながる。月で変わらない。本物の世界の試験では本物を使う"""
    class _G:
        def __init__(s, r, c, w): s.row, s.col, s.data = r, c, w
        def tocoo(s): return s
    def __init__(self, d, B=4):
        kind = np.load(os.path.join(d, 'climate', 'map.npz'))['kind']; H_, W_ = kind.shape; h, w = H_ // B, W_ // B
        k4 = kind[:h * B, :w * B].reshape(h, B, w, B)
        land = ((k4 == 0) | (k4 == 4)).any((1, 3)); sea = (k4 == 1).all((1, 3))
        near = RB.dilate(land, 1) & sea
        cost = np.where(land, 1.0, np.where(near, 0.5, 0.0))
        rr, cc = np.nonzero(cost > 0); R, C, Wt = [], [], []
        for di, dj in ((0, 1), (1, -1), (1, 0), (1, 1)):
            r2 = rr + di; c2 = (cc + dj) % w; m = r2 < h
            a, b, a2, b2 = rr[m], cc[m], r2[m], c2[m]; ok = cost[a2, b2] > 0
            R.append(a[ok] * w + b[ok]); C.append(a2[ok] * w + b2[ok]); Wt.append(np.hypot(di, dj) * 0.5 * (cost[a[ok], b[ok]] + cost[a2[ok], b2[ok]]))
        self.g = self._G(np.concatenate(R), np.concatenate(C), np.concatenate(Wt))
    def block_graph(self, mode, B, month=None): return self.g


def _fake_scipy():
    """作り物の世界の試験だけで使う代役: scipy が無い作業場所で magic_dyn.py を動かすため、最近いマスを数える部分(cKDTree)を numpy で置き換える。
    本物の世界の試験では使わない(scipy があれば本物を使う)"""
    try:
        import scipy.spatial  # noqa: F401
        return
    except ImportError:
        pass
    import types
    class cKDTree:
        def __init__(self, pts): self.p = np.asarray(pts, np.float64).reshape(-1, 3)
        def query_ball_point(self, q, r):
            q = np.asarray(q, np.float64); one = q.ndim == 1; q = q.reshape(-1, 3)
            out = [np.nonzero(((self.p - x) ** 2).sum(1) <= r * r)[0].tolist() for x in q]
            return out[0] if one else out
    def gaussian_filter(a, sigma, mode=('nearest', 'wrap')):                                   # 人の数の窓口の揺らぎ(pop_window.pop_dist)を作り物の世界で回すための代役
        r = int(4 * sigma + 0.5); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum(); a = np.asarray(a, np.float64)
        ap = np.pad(a, ((r, r), (0, 0)), mode='edge'); a = sum(k[i] * ap[i:i + a.shape[0]] for i in range(2 * r + 1))
        ap = np.pad(a, ((0, 0), (r, r)), mode='wrap'); return sum(k[i] * ap[:, i:i + a.shape[1]] for i in range(2 * r + 1))
    sp = types.ModuleType('scipy'); ss = types.ModuleType('scipy.spatial'); ss.cKDTree = cKDTree; sp.spatial = ss
    nd = types.ModuleType('scipy.ndimage'); nd.gaussian_filter = gaussian_filter; sp.ndimage = nd
    sys.modules['scipy'] = sp; sys.modules['scipy.spatial'] = ss; sys.modules['scipy.ndimage'] = nd


def test_windows(d, fake=False):
    """段2 窓口の試験(資源の窓口・人の数の窓口・魔物の口)。戻り: (合格か, 結果の辞書)"""
    import res_table as RT, pop_window as PW
    fails = []; meas = {}
    if not os.path.exists(os.path.join(d, 'res_base.npz')): RB.main(d)
    tmp = tempfile.mkdtemp(prefix='econ_win_')                                              # 倍率の表を書く試験は写しの世界で(本物の世界フォルダに res_factors.npz を残さない)
    try:
        for f in ('res_base.npz', 'econ.npz'): shutil.copy(os.path.join(d, f), tmp)
        band = np.load(os.path.join(tmp, 'econ.npz'))['band']; nest = band == 3
        rt = RT.load(tmp)
        for r in RT.NAMES:
            b = rt.base(r); n = rt.now(r)
            want = np.where(nest, 0, b) if r == 'stone' else b
            if not np.allclose(n, want): fails.append('時間ゼロの %s が基本の値と違う' % RT.JP[r])
        meas['巣のマス'] = int(nest.sum()); meas['巣で掘れない魔導石の素の割合'] = round(float(rt.base('stone')[nest].sum() / max(rt.base('stone').sum(), 1e-9)), 3)
        rt.set_factor('iron', '採掘', 2.0); rt.conquer(nest); rt.save()
        rt2 = RT.load(tmp)
        if not np.allclose(rt2.now('iron'), 2 * rt2.base('iron')): fails.append('倍率が書いて読み直した後に効かない')
        if not np.allclose(rt2.now('stone'), rt2.base('stone')): fails.append('巣を征服した後も魔導石が掘れない')
        if not rt2.conquered()[nest].all() if nest.any() else False: fails.append('征服の記録が残らない')
        if not np.array_equal(rt2.stone_grade(), rt.stone_grade()): fails.append('段の真ん中が倍率で変わった')
        pw = PW.load(tmp); ec = np.load(os.path.join(tmp, 'econ.npz')); ppl = ec['people'].astype(np.float64)
        if not np.allclose(pw.now(), PW.pop_now(ec, pw._seed if hasattr(pw, '_seed') else 36)): fails.append('人の数の窓口が人口の分布(pop_now)と違う')   # 12-23 人口の分布=養える人数×ガウスの揺らぎ(ユーザー既定)
        if (pw.now()[ppl <= 0] > 0).any(): fails.append('養える人数が0のマスに人がいる')
        bl = pw.blocks(4)
        if bl.shape != (175, 350): fails.append('区画の形 %s' % (bl.shape,))
        if not np.isclose(bl.sum(), ppl.sum()): fails.append('区画に足すと人の合計が変わる')
        meas['人の合計(億)'] = round(float(ppl.sum()) / 1e8, 3); meas['人のいる区画'] = int((bl > 0).sum())
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if fake: _fake_scipy()
    import magic_dyn as MD
    a, b = MD.MagicDyn(d, 1), MD.MagicDyn(d, 1)
    try:
        a.monsters_month(); fails.append('step の前に読めてしまう')
    except RuntimeError:
        pass
    same = True; resid = 0.0; ratio_err = 0.0; hunted_tot = 0.0
    for t_ in range(24):
        ra = a.step(t_ % 12); o = a.monsters_month(); rb = b.step(t_ % 12)                   # a は口を読み、b は読まない
        same &= all(np.array_equal(x, y) for x, y in zip(ra, rb))
        wild = a.K0 * np.maximum(ra[0], 0)
        resid = max(resid, float(np.abs(o['monsters'] + o['hunted'] - wild).max()) if len(wild) else 0.0)
        m = wild > 0
        if m.any(): ratio_err = max(ratio_err, float(np.abs(o['hunted'][m] / wild[m] - MD.HUNT_CUT_M * a.hunt()[m]).max()))
        if (o['hunted'] < -1e-9).any(): fails.append('狩りで減った数が負')
        hunted_tot += float(o['hunted'].sum())
        if o['month'] != t_ % 12: fails.append('月の取り違え')
    if not same: fails.append('口を足したら魔物の計算が変わった')
    if resid > 1e-6: fails.append('残った数+狩った数が狩りの前の数と合わない %.3g' % resid)
    if ratio_err > 1e-9: fails.append('狩った割合が狩りの強さと合わない %.3g' % ratio_err)
    meas.update({'だまりの数': len(a.pools), '2年で狩った魔物の数(延べ・万)': round(hunted_tot / 1e4, 1), '狩りの強さの平均': round(float(a.hunt().mean()), 3) if len(a.pools) else None})
    return not fails, dict(段='2 窓口', 合格=not fails, 不合格の理由=fails, 実測=meas)


_BASE = {}


def wquantile(v, w, q):
    """人の重みつきの分位(人の q の割合が、この値より小さい区画に住む)"""
    o = np.argsort(v); v, w = v[o], w[o]; c = np.cumsum(w); c = c / max(float(c[-1]), 1e-300)
    return float(v[min(int(np.searchsorted(c, q)), len(v) - 1)])


def base_econ(d, trade=True):
    """釣り合わせた時間ゼロの帳簿を世界ごとに1回だけ作り、試験ごとに写しを渡す(釣り合わせは重いので)"""
    import econ_sim as ES
    key = (os.path.abspath(d), trade)
    if key not in _BASE:
        t0 = time.time(); tr = FakeTraffic(d) if _FAKE.get('on') else None
        e = ES.Econ(d, traffic=tr, trade=trade); _BASE[key] = (e, time.time() - t0)
    e, sec = _BASE[key]; return e.clone(), sec


_FAKE = {}

LIMITS3 = {'止まっている試験 年ごとの変わり方の上限': 0.005,   # 10年の間、区画の年の倉の平均と食べた量が、前の年からその区画の1か月の要る量の0.5%より動かない
           '勝手に増えない試験 食い違いの上限(トン)': 1e-6,      # 毎月、採れた=食べた+傷んだ+倉の増減+流れた が合う
           '戻る試験 15年後に残る差の上限': 0.05,              # 凶作の1年のあと、凶作の無い時との差が毎年縮み、15年後には凶作の次の年の差の5%以下(倉は月2%傷むので、差は1年に約2割ずつ縮む)
           '慣らしの年数': 5,                                  # 釣り合わせた時間ゼロから、さらに空回しする年数(時間ゼロが本当に釣り合っているかも見る)
           '平時の足り具合の下限': 0.999,                       # 何も起きない時、世界の人が食べる量の99.9%以上を食べられる(12-21 検証で足した)
           '平時に少し足りない人の割合の上限': 0.01,           # 足り具合0.98未満の区画に住む人が1%以下(流れる=交易の前でも)
           '倉の月数の範囲': [5.0, 7.0],                        # 何も起きない時の倉が世界の平均で半年分(5〜7か月分)
           '100年の秒の上限': 60.0,                             # 釣り合わせた後、100年を回す時間(交易なし)
           '釣り合わせの秒の上限': 120.0}


def test_food_ledger(d):
    """段3 食糧だけの帳簿の試験(止まっている・勝手に増えない・戻る・速さ)。出来事・天気の揺らぎ・人口は止める"""
    import econ_sim as ES
    fails = []; meas = {}
    e, csec = base_econ(d, trade=False); live = e.live                                     # 3〜6段目は交易なしの帳簿で、その段の仕組みだけを試す(交易は7段目)
    meas['釣り合わせ'] = e.calib; meas['釣り合わせの秒'] = round(csec, 1)
    if csec > LIMITS3['釣り合わせの秒の上限']: fails.append('釣り合わせが遅い %.1f秒' % csec)
    if not live.any(): return False, dict(段='3 食糧だけの帳簿', 合格=False, 不合格の理由=['人のいる区画が無い'])
    worst = 0.0
    for t_ in range(LIMITS3['慣らしの年数'] * 12):
        e.step(); worst = max(worst, e.balance_error())
    years = []
    for y in range(10):
        st = np.zeros(e.shape); eat = np.zeros(e.shape)
        for m in range(12): e.step(); worst = max(worst, e.balance_error()); st += e.stock / 12; eat += e.rec['食べた']
        years.append((st, eat))
    need_m = e.P * ES.PER_HEAD / 12                                                         # 区画の1か月の要る量(区画の食糧の大きさの物差し)
    ch = 0.0
    for (s0, e0), (s1, e1) in zip(years, years[1:]):
        m = live & (need_m > 0)
        if m.any():
            ch = max(ch, float((np.abs(s1 - s0)[m] / need_m[m]).max()), float((np.abs(e1 - e0)[m] / (12 * need_m[m])).max()))
    if ch > LIMITS3['止まっている試験 年ごとの変わり方の上限']: fails.append('止まらない: 年ごとの変わり方が最大 %.4f' % ch)
    if worst > LIMITS3['勝手に増えない試験 食い違いの上限(トン)'] * max(1.0, float(e.P.max()) * 1e-6): fails.append('勝手に増えるか減る: 食い違い %.3g トン' % worst)
    meas['止まっている試験 年ごとの変わり方の最大'] = round(ch, 6); meas['勝手に増えない試験 食い違いの最大(トン)'] = float('%.3g' % worst)
    need_y = e.P * ES.PER_HEAD; suff_b = np.where(need_y > 0, years[-1][1] / np.maximum(need_y, 1e-12), 1.0)
    suff = float(years[-1][1].sum() / max(float(need_y.sum()), 1e-9)); short = float(e.P[suff_b < 0.98].sum() / max(float(e.P.sum()), 1e-9))
    months = float(years[-1][0].sum() / max(float((need_y / 12).sum()), 1e-9))
    meas['平時の足り具合(世界・人の重み)'] = round(suff, 5); meas['平時に少し足りない人の割合(0.98未満)'] = round(short, 4); meas['倉の平均(か月分・人の重み)'] = round(months, 2)
    if suff < LIMITS3['平時の足り具合の下限']: fails.append('平時に食べ物が足りない: 足り具合 %.4f' % suff)
    if short > LIMITS3['平時に少し足りない人の割合の上限']: fails.append('平時に少し足りない人が多い: %.3f' % short)
    lo_, hi_ = LIMITS3['倉の月数の範囲']
    if not (lo_ <= months <= hi_): fails.append('倉の月数が半年分から外れる: %.2f か月分' % months)
    # 戻る試験: 同じ所から2つに分け、片方だけ1つの区画に1年の凶作(収穫3割)を起こす
    rich = live & (years[-1][0] >= need_m)                                                  # 倉に1か月分以上を持つ区画(凶作が倉に効く所)
    k = np.unravel_index(np.argmax(np.where(rich if rich.any() else live, e.crop_m.sum(0), -1)), e.shape)
    a, b = e, e.clone()
    drop = 0.0
    for t_ in range(12):
        b.weather[k] = 0.3; a.step(); b.step(); drop = max(drop, float(b.rec['足りなさ'][k]))
    b.weather[k] = 1.0
    gaps = []
    for y in range(15):
        sa = sb = 0.0
        for t_ in range(12): a.step(); b.step(); sa += a.stock[k] / 12; sb += b.stock[k] / 12
        gaps.append(float(abs(sb - sa) / max(need_m[k], 1e-9)))
    shrink = all(g1 <= g0 + 1e-12 for g0, g1 in zip(gaps, gaps[1:]))
    rel = gaps[-1] / gaps[0] if gaps[0] > 1e-9 else 0.0
    if not shrink: fails.append('凶作の差が毎年縮まない')
    if rel > LIMITS3['戻る試験 15年後に残る差の上限']: fails.append('凶作から戻らない: 15年後に残る差 %.3f' % rel)
    meas['戻る試験 凶作の次の年の差(1か月の要る量に対して)'] = round(gaps[0], 4); meas['戻る試験 15年後に残る差(次の年の差に対して)'] = round(rel, 4)
    meas['戻る試験 凶作の年の一番の足りなさ'] = round(drop, 3)
    # 速さ
    f, _ = base_econ(d, trade=False); t0 = time.time()                                   # 食糧の帳簿の速さは交易なしで測る(交易を入れた速さは7段目で測る・合格は8段目の速さの試験)
    for t_ in range(100 * 12): f.step()
    sec = time.time() - t0; meas['100年の秒'] = round(sec, 1)
    if sec > LIMITS3['100年の秒の上限']: fails.append('遅い: 100年 %.1f秒' % sec)
    meas['人のいる区画'] = int(live.sum())
    return not fails, dict(段='3 食糧だけの帳簿', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS3)


LIMITS4 = {'税の割合の範囲': [0.39, 0.41],                  # 平時、1年の税は1年の収穫の約4割(決定 11-02)
           '時間ゼロの兵の割合の範囲': [0.005, 0.01],         # 世界の人の0.5〜1%(12-06「大国 約1000万人で野戦軍5万〜10万」)
           '区画の兵の割合の上限': 0.02,                      # どの区画も冒険者=人の2%を超えて雇わない
           '止まっている試験 年ごとの変わり方の上限': 0.005,   # 蓄え(その区画の1か月の要る量に対して)と兵の数(兵の数に対して)が前の年から0.5%より動かない
           '戻る試験 15年後に残る差の上限': 0.05}             # 凶作の1年のあと、蓄えの差が毎年縮み、15年後に凶作の次の年の差の5%以下


def test_tax_soldiers(d):
    """段4 税と支出と兵の試験(出来事・天気の揺らぎ・人口は止める)"""
    import econ_sim as ES
    fails = []; meas = {}
    e, _ = base_econ(d, trade=False); live = e.live; need_m = e.P * ES.PER_HEAD / 12
    s0 = float(e.soldiers.sum() / max(float(e.P.sum()), 1)); meas['時間ゼロの兵(人の割合)'] = round(s0, 5)
    lo_, hi_ = LIMITS4['時間ゼロの兵の割合の範囲']
    if not (lo_ <= s0 <= hi_): fails.append('時間ゼロの兵が人の0.5〜1%から外れる: %.4f' % s0)
    rb = np.where(e.P > 0, e.soldiers / np.maximum(e.P, 1e-12), 0); meas['区画の兵の割合の最大'] = round(float(rb.max()), 4)
    if rb.max() > LIMITS4['区画の兵の割合の上限'] + 1e-12: fails.append('冒険者の2%を超えて雇う区画がある')
    yrs = []
    for y in range(10):
        tx = np.zeros(e.shape); got = np.zeros(e.shape); lord = np.zeros(e.shape); sol = np.zeros(e.shape)
        for m in range(12):
            e.step(); tx += e.rec['税']; got += e.rec['採れた']; lord += e.lord / 12; sol += e.soldiers / 12
        yrs.append((tx, got, lord, sol))
    tx, got, lord, sol = yrs[-1]
    rate = float(tx.sum() / max(float(got.sum()), 1e-9)); meas['1年の税÷1年の収穫(世界)'] = round(rate, 4)
    lo_, hi_ = LIMITS4['税の割合の範囲']
    if not (lo_ <= rate <= hi_): fails.append('税の割合が約4割から外れる: %.4f' % rate)
    meas['蓄え(税の何か月分・世界)'] = round(float(lord.sum() / max(float(tx.sum()) / 12, 1e-9)), 2)
    meas['兵(人の割合・10年目)'] = round(float(sol.sum() / max(float(e.P.sum()), 1)), 5)
    ch = 0.0
    for a, b in zip(yrs, yrs[1:]):
        m = live & (need_m > 0)
        ch = max(ch, float((np.abs(b[2] - a[2])[m] / need_m[m]).max()))
        ms = a[3] > 1
        if ms.any(): ch = max(ch, float((np.abs(b[3] - a[3])[ms] / a[3][ms]).max()))
    meas['止まっている試験 年ごとの変わり方の最大'] = round(ch, 6)
    if ch > LIMITS4['止まっている試験 年ごとの変わり方の上限']: fails.append('蓄えか兵が止まらない: %.4f' % ch)
    rich = live & (lord >= need_m)
    k = np.unravel_index(np.argmax(np.where(rich if rich.any() else live, e.crop_m.sum(0), -1)), e.shape)
    a, b = e, e.clone(); low = 1.0; s_before = float(a.soldiers[k])
    for t_ in range(12):
        b.weather[k] = 0.3; a.step(); b.step(); low = min(low, float(b.soldiers[k] / max(a.soldiers[k], 1e-12)))
    b.weather[k] = 1.0; gaps = []
    for y in range(15):
        la = lb = 0.0
        for t_ in range(12): a.step(); b.step(); la += a.lord[k] / 12; lb += b.lord[k] / 12
        gaps.append(float(abs(lb - la) / max(need_m[k], 1e-9)))
    shrink = all(g1 <= g0 + 1e-12 for g0, g1 in zip(gaps, gaps[1:])); rel = gaps[-1] / gaps[0] if gaps[0] > 1e-9 else 0.0
    if not shrink: fails.append('凶作の後、蓄えの差が毎年縮まない')
    if rel > LIMITS4['戻る試験 15年後に残る差の上限']: fails.append('凶作から蓄えが戻らない: %.3f' % rel)
    meas['戻る試験 凶作の年の兵(凶作の無い時に対して・一番少ない月)'] = round(low, 3); meas['戻る試験 15年後に残る蓄えの差'] = round(rel, 4)
    return not fails, dict(段='4 税と支出と兵', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS4)


LIMITS5 = {'食い違いの上限': 1e-6,                         # 毎月、資源と武器ごとに 産出=使った+在庫の増減+流れた が合う(トン・頭・組)
           '止まっている試験 年ごとの変わり方の上限': 0.005,   # 在庫(区画の1か月の使う量に対して)と武器(兵の数に対して)が前の年から0.5%より動かない
           '世界の産出と使う量の差の上限': 0.01,              # 時間ゼロの1人あたりの量の決め方の確かめ(世界の1年の産出=1年の使う量)
           '時間ゼロの馬の範囲(人に対して)': [0.079, 0.088],  # 人12人に1頭(0.083)の前後
           '材料と職人のそろった区画の装備の下限': 0.95,       # 鉄・木材・職人がそろった区画では、兵に武器が行き渡る
           '塩の傷みの減り': 0.3}                              # 塩が足りている区画の倉の傷みは3割減る


def test_resources_weapons(d):
    """段5 資源と武器の試験(交易=流れるの前なので、産地の無い区画の不足は測るだけで不合格にしない)"""
    import econ_sim as ES
    fails = []; meas = {}
    if not os.path.exists(os.path.join(d, 'res_base.npz')): RB.main(d)
    e, _ = base_econ(d, trade=False); P = e.P; live = e.live
    meas['1人あたりの量'] = e.calib.get('1人あたりの量(1年・向き1の土地)'); meas['職人の数の元'] = e.calib.get('職人の数の元')
    hp = float(e.res['horse'].sum() / max(float(P.sum()), 1)); meas['時間ゼロの馬(人に対して)'] = round(hp, 4)
    lo_, hi_ = LIMITS5['時間ゼロの馬の範囲(人に対して)']
    if not (lo_ <= hp <= hi_): fails.append('時間ゼロの馬が人12人に1頭から外れる: %.4f' % hp)
    worst = {}; yrs = []
    for y in range(10):
        acc = {r: np.zeros(e.shape) for r in ES.RES}; wp = np.zeros(e.shape); prod = {r: 0.0 for r in ES.RES}; used = {r: 0.0 for r in ES.RES}
        for m in range(12):
            e.step()
            for k, v in e.res_balance_error().items(): worst[k] = max(worst.get(k, 0.0), v)
            for r in ES.RES: acc[r] += e.res[r] / 12; prod[r] += float(e.rec['産出/' + r].sum())
            used['iron'] += float((e.rec['暮らし/iron'] + e.rec['武器の鉄']).sum()); used['wood'] += float((e.rec['暮らし/wood'] + e.rec['武器の木材'] + e.rec['手入れの木材']).sum())
            used['salt'] += float(e.rec['暮らし/salt'].sum()); used['horse'] += float(e.rec['馬が減った'].sum())
            wp += e.weapons / 12
        yrs.append((acc, wp))
    bad = {k: v for k, v in worst.items() if v > LIMITS5['食い違いの上限'] * max(1.0, float(P.max()) * 1e-6)}
    if bad: fails.append('資源か武器が勝手に増えるか減る: %s' % bad)
    meas['食い違いの最大'] = {k: float('%.3g' % v) for k, v in worst.items()}
    need_m = {'iron': ES.USE['iron'] * P / 12, 'wood': (ES.USE['wood'] + ES.UPKEEP_WOOD) * P / 12, 'salt': ES.USE['salt'] * P / 12, 'horse': np.maximum(e.prod_m['horse'], ES.HORSE_PER_PEOPLE * P / ES.HORSE_LIFE_M)}
    ch = 0.0
    for (a0, w0), (a1, w1) in zip(yrs, yrs[1:]):
        for r in ES.RES:
            m = live & (need_m[r] > 0)
            if m.any(): ch = max(ch, float((np.abs(a1[r] - a0[r])[m] / need_m[r][m]).max()))
        ms = e.soldiers > 1
        if ms.any(): ch = max(ch, float((np.abs(w1 - w0)[ms] / e.soldiers[ms]).max()))
    meas['止まっている試験 年ごとの変わり方の最大'] = round(ch, 6)
    if ch > LIMITS5['止まっている試験 年ごとの変わり方の上限']: fails.append('資源か武器が止まらない: %.4f' % ch)
    # 世界の産出=使う量(時間ゼロの決め方): 釣り合いの後は、産出のうち使われずに在庫になる分も無い(在庫が止まっている)ので、産出≒使った量+産地に残る在庫の増減
    gap = {RES_: abs(prod[RES_] - used[RES_]) / max(prod[RES_], 1e-9) for RES_ in ES.RES}
    meas['世界の1年の産出と使った量の差(割合)'] = {ES.RES_JP[k]: round(v, 4) for k, v in gap.items()}
    meas['足り具合(世界・人の重み・交易の前)'] = {ES.RES_JP[r]: round(float((e.rec['足り具合/' + r] * P).sum() / max(float(P.sum()), 1)), 3) for r in ('iron', 'wood', 'salt')}
    eq = e.equip_ratio(); sol = e.soldiers
    meas['装備の行き渡り(世界・兵の重み・交易の前)'] = round(float((eq * sol).sum() / max(float(sol.sum()), 1e-9)), 3)
    # 材料がそろう=武器に回る鉄と木材がある(木材は手入れが先に使うので、手入れの分を引いて数える・12-22 本物の世界の診断で直した)
    ok_b = (e.smiths > 0) & (e.prod_m['iron'] >= sol / ES.WEAPON_LIFE_M * ES.WEAPON_IRON) & (e.prod_m['wood'] - ES.UPKEEP_WOOD * e.P / 12 >= sol / ES.WEAPON_LIFE_M * ES.WEAPON_WOOD) & (sol > 1) \
        & (e.smiths * ES.SMITH_PER_MONTH >= sol / ES.WEAPON_LIFE_M * 2)
    if ok_b.any():
        v = float(eq[ok_b].min()); meas['材料と職人のそろった区画の装備(一番低い)'] = round(v, 3); meas['材料と職人のそろった区画の数'] = int(ok_b.sum())
        if v < LIMITS5['材料と職人のそろった区画の装備の下限']: fails.append('材料と職人がそろっても武器が行き渡らない: %.3f' % v)
    else:
        meas['材料と職人のそろった区画の数'] = 0
    # 塩の効き: 塩が足りている区画と足りない区画で、倉の傷む割合を比べる
    so = e.salt_ok; st_before = e.stock.copy(); e.step(); sp = e.rec['傷んだ'] - e.rec['蓄えが傷んだ']
    m1 = (so >= 0.999) & (e.stock > 1); m0 = (so <= 0.001) & (e.stock > 1)
    if m1.any() and m0.any():
        r1 = float(np.median(sp[m1] / (e.stock[m1] + sp[m1]))); r0 = float(np.median(sp[m0] / (e.stock[m0] + sp[m0])))
        meas['倉の傷む割合 塩あり/塩なし'] = [round(r1, 4), round(r0, 4)]
        if abs((1 - r1 / max(r0, 1e-12)) - LIMITS5['塩の傷みの減り']) > 0.02: fails.append('塩で傷みが3割減らない: %.3f' % (1 - r1 / max(r0, 1e-12)))
    return not fails, dict(段='5 資源と武器', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS5)


LIMITS6 = {'食い違いの割合の上限': 1e-9,                    # 毎月、魔力・重さ・値ごとに 入った=使った+増減+流れた が合う(その月の入った量の世界の合計に対して)
           '止まっている試験 年ごとの変わり方の上限': 0.005,   # 在庫の魔力(区画の1か月の使う量に対して)と魔導砲・魔導船の数が前の年から0.5%より動かない
           '世界の産出の差の上限': 0.01,                      # 集める上限を掛ける前の世界の1年の産出が 30万トン・3600億魔力(12-21 ユーザー)
           '最高の石の値の倍率の下限': 2.0,                    # 10・10・10 は魔力の値の2倍より高い(エネルギー価値より希少価値・定義 5章)
           'クズ石の値の倍率の上限': 1.05,                     # 1・1・1 はほぼ魔力どおりの値
           '富として残る倍率の下限': 1.5}                      # 在庫の魔力1あたりの値が、入ってくる石の平均の1.5倍以上(安い石から燃やす・定義 6章)


def test_stone(d):
    """段6 魔導石の試験(揺らぎを止め、狩りの量は時間ゼロのまま)"""
    import econ_sim as ES, econ_stone as ST
    fails = []; meas = {}
    if not os.path.exists(os.path.join(d, 'res_base.npz')): RB.main(d)
    m111 = ST.TOP_MANA * ST.LV_STEP ** -27; meas['1・1・1の石の魔力(万)'] = round(m111 / 1e4, 1)
    if abs(m111 - 2.29e5) > 0.02e5: fails.append('1・1・1の石の魔力が定義の約23万と違う')
    top = ST.mix(10, 10, 10)[1]; low = ST.mix(1, 1, 1)[1]; meas['魔力1あたりの値の倍率 最高/クズ'] = [round(top, 2), round(low, 3)]
    if top < LIMITS6['最高の石の値の倍率の下限']: fails.append('最高の石が希少価値で高くならない')
    if low > LIMITS6['クズ石の値の倍率の上限']: fails.append('クズ石が魔力どおりの値にならない')
    e, _ = base_econ(d, trade=False); st = e.stone; meas['釣り合わせ'] = e.calib.get('魔導石')
    can, rw, rv = st.inflow_ratio()
    pot_m = float(can.sum()) * 12; pot_t = float((can * rw).sum()) * 12
    meas['集める上限の前の世界の1年の産出'] = {'トン(万)': round(pot_t / 1e4, 2), '魔力(億)': round(pot_m / 1e8, 1)}
    if abs(pot_t / ST.WORLD_TONS - 1) > LIMITS6['世界の産出の差の上限'] or abs(pot_m / ST.WORLD_MANA - 1) > LIMITS6['世界の産出の差の上限']:
        fails.append('世界の1年の産出が30万トン・3600億魔力に合わない')
    worst = {}; yrs = []; got = 0.0
    for y in range(10):
        Mv = np.zeros(e.shape); cn = np.zeros(e.shape); sh = np.zeros(e.shape)
        for m in range(12):
            e.step(); scale = max(float(e.rec['石/入った魔力'].sum()), 1.0); got += float(e.rec['石/入った魔力'].sum())
            be = e.res_balance_error()
            for k in ('魔導石の魔力', '魔導石の重さ', '魔導石の値'):
                sc = {'魔導石の魔力': scale, '魔導石の重さ': max(float(e.rec['石/入った重さ'].sum()), 1e-3), '魔導石の値': max(float(e.rec['石/入った値'].sum()), 1e-6)}[k]
                worst[k] = max(worst.get(k, 0.0), be[k] / sc)
            for k in ('魔導砲', '魔導船'): worst[k] = max(worst.get(k, 0.0), be[k])
            Mv += st.M / 12 if st is e.stone else e.stone.M / 12; cn += e.stone.cannons / 12; sh += e.stone.ships / 12
        yrs.append((Mv, cn, sh))
    bad = {k: v for k, v in worst.items() if v > LIMITS6['食い違いの割合の上限'] * (1 if k.startswith('魔導石') else 1e3)}
    if bad: fails.append('魔導石か魔導砲・魔導船が勝手に増えるか減る: %s' % bad)
    meas['食い違いの最大(割合・数)'] = {k: float('%.3g' % v) for k, v in worst.items()}
    need = np.maximum(e.stone.need_m, 1e-9); ch = 0.0
    for a, b in zip(yrs, yrs[1:]):
        m = e.live & (e.stone.need_m > 0)
        if m.any(): ch = max(ch, float((np.abs(b[0] - a[0])[m] / need[m]).max()))
        for i in (1, 2):
            mm = a[i] > 0.01
            if mm.any(): ch = max(ch, float((np.abs(b[i] - a[i])[mm] / a[i][mm]).max()))
    meas['止まっている試験 年ごとの変わり方の最大'] = round(ch, 6)
    if ch > LIMITS6['止まっている試験 年ごとの変わり方の上限']: fails.append('魔導石か魔導砲・魔導船が止まらない: %.4f' % ch)
    s = e.stone; inV = float(np.where(can > 0, can * rv, 0).sum() / max(float(can.sum()), 1e-12))
    rich = float(s.V.sum() / max(float(s.M.sum()), 1e-12)) / max(inV, 1e-30)
    meas['在庫の魔力1あたりの値(入ってくる石の平均に対して)'] = round(rich, 3)
    if rich < LIMITS6['富として残る倍率の下限']: fails.append('価値の高い石が富として残らない: %.3f' % rich)
    P = e.P
    meas['交易の前の足り具合'] = {'暮らしの魔道具(人の重み)': round(float((e.rec['石/暮らしの足り具合'] * P).sum() / max(float(P.sum()), 1)), 3),
                          '魔導砲・魔導船の燃料(区画の平均)': round(float(e.rec['石/燃料の足り具合'][(s.cannons + s.ships) > 0].mean()) if ((s.cannons + s.ships) > 0).any() else 1.0, 3)}
    meas['交易の前の魔導砲・魔導船(時間ゼロの見込みに対して)'] = [round(float(s.cannons.sum() / max(float((e.soldiers * ST.CANNON_PER_SOLDIER).sum()), 1e-9)), 3),
                                                round(float(s.ships.sum() / max(float((e.soldiers * ST.SHIP_PER_SOLDIER).sum()), 1e-9)), 3)]
    meas['交易の前の1年に集めた魔力(億)'] = round(got / 10 / 1e8, 1); meas['名のある石(10年)'] = len(s.named)
    return not fails, dict(段='6 魔導石', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS6)


LIMITS7 = {'流れの合計の上限(割合)': 1e-9,                 # 毎月、物ごとに世界の流れの合計が0(目減りは運賃として両端の倉へ・世界の合計は変わらない)
           '勘定の食い違いの上限': 1e-6,                    # 交易のある時も、毎月・区画ごとに 採れた・産出=使った+増減+流れた が合う(食糧は区画の1か月の要る量、ほかは世界のその月の産出に対する割合)
           '止まっている試験 年ごとの変わり方の上限(99.9%)': 0.005,   # 交易のある時も、人のいる区画の99.9%で、倉・在庫が前の年から区画の1か月の使う量の0.5%より動かない
                                                                  # (12-22 に人の重みに変えたが、本物の世界で北の果ての140区画の在庫が減り続けるのを見逃すので、12-23 区画の数に戻した)
           '止まっている試験 年ごとの変わり方の上限(最大)': 0.05,     # 交易の届く端の数区画は十年単位でゆっくり落ち着くので、最大は5%まで(大きな揺れが無いことを見る)
           '止まっている試験 世界の在庫の動いた割合の上限': 0.001,   # 世界の在庫の合計のうち、1年に動く割合が0.1%まで
           '交易で足り具合が上がる下限': 0.2}                  # 鉄・塩・暮らしの魔導石の足り具合(人の重み)が、交易なしより0.2以上上がる


def test_flow(d):
    """段7 流れる・物価の試験(交易のある帳簿と無い帳簿を並べて比べる)"""
    import econ_sim as ES
    fails = []; meas = {}
    e, csec = base_econ(d, trade=True); n, _ = base_econ(d, trade=False); P = e.P
    meas['釣り合わせの秒(交易あり)'] = round(csec, 1)
    worst = 0.0; bal = 0.0; rbal = 0.0
    for y in range(2):
        for m in range(12):
            e.step(); n.step()
            for k in ('流れた', '流れた/iron', '流れた/wood', '流れた/salt', '流れた/武器', '流れた/石/魔力', '流れた/石/重さ', '流れた/石/値'):
                v = e.rec[k]; scale = max(float(np.abs(v).sum()), 1e-9); worst = max(worst, abs(float(v.sum())) / scale)
            fb = e.balance_error() / max(float((P * ES.PER_HEAD / 12).max()), 1e-12); bal = max(bal, fb)       # 交易のある時も、区画ごとの勘定が合う(区画の1か月の要る量の割合)
            r_ = e.rec; scl = {'鉄': r_['産出/iron'], '木材': r_['産出/wood'], '塩': r_['産出/salt'], '馬': r_['産出/horse'], '武器': r_['武器を作った'],
                               '魔導石の魔力': r_['石/入った魔力'], '魔導石の重さ': r_['石/入った重さ'], '魔導石の値': r_['石/入った値'],
                               '魔導砲': r_['作った/魔導砲'], '魔導船': r_['作った/魔導船']}
            for k, v in e.res_balance_error().items(): rbal = max(rbal, v / max(float(np.sum(scl[k])), 1.0))   # その月の世界の産出(入った量)に対する食い違い
    meas['流れの合計(割合)の最大'] = float('%.3g' % worst); meas['食糧の勘定の食い違い(交易あり)'] = float('%.3g' % bal); meas['資源・武器・魔導石の勘定の食い違い(交易あり)'] = float('%.3g' % rbal)
    if worst > LIMITS7['流れの合計の上限(割合)']: fails.append('流れで物が増えるか減る: %.3g' % worst)
    if bal > LIMITS7['勘定の食い違いの上限']: fails.append('交易のある時に食糧の勘定が合わない: %.3g' % bal)
    if rbal > LIMITS7['勘定の食い違いの上限']: fails.append('交易のある時に資源・武器・魔導石の勘定が合わない: %.3g' % rbal)
    def suff(x):
        r = {k: round(float((x.rec['足り具合/' + k] * P).sum() / max(float(P.sum()), 1)), 3) for k in ('iron', 'wood', 'salt')}
        r['stone'] = round(float((x.rec['石/暮らしの足り具合'] * P).sum() / max(float(P.sum()), 1)), 3)
        r['equip'] = round(float((x.equip_ratio() * x.soldiers).sum() / max(float(x.soldiers.sum()), 1e-9)), 3)
        r['food'] = round(float((x.food_sufficiency() * P).sum() / max(float(P.sum()), 1)), 4); return r
    sa, sn = suff(e), suff(n); meas['足り具合 交易あり'] = sa; meas['足り具合 交易なし'] = sn
    for k in ('iron', 'salt', 'stone'):
        if sa[k] - sn[k] < LIMITS7['交易で足り具合が上がる下限']: fails.append('交易で%sの足り具合が上がらない: %.3f→%.3f' % (k, sn[k], sa[k]))
    pf = e.price_food()[e.live]; meas['食糧の物価のばらつき(標準偏差÷平均)'] = round(float(pf.std() / max(pf.mean(), 1e-12)), 3)
    need = {'food': P * ES.PER_HEAD / 12, 'iron': e.need_m['iron'], 'wood': e.need_m['wood'], 'salt': e.need_m['salt']}
    yrs = []
    for y in range(6):
        acc = {k: np.zeros(e.shape) for k in need}
        for m in range(12):
            e.step(); acc['food'] += e.stock / 12
            for k in ('iron', 'wood', 'salt'): acc[k] += e.res[k] / 12
        yrs.append(acc)
    ch = 0.0; q9 = 0.0; q9w = 0.0; wd = 0.0                                                                   # 物差しは「区画の使う量と世界の中くらいの大きい方」(数人の区画は通過中の荷を持つので、その人の使う量で割ると意味が無い)
    for a, b in zip(yrs[1:], yrs[2:]):
        for k in need:
            m = e.live & (need[k] > 0)
            if m.any():
                r = (np.abs(b[k] - a[k]) / np.maximum(need[k], np.median(need[k][m])))[m]
                ch = max(ch, float(r.max())); q9 = max(q9, float(np.quantile(r, 0.999))); q9w = max(q9w, wquantile(r, P[m], 0.999))
                wd = max(wd, float(np.abs(b[k] - a[k]).sum() / max(float(b[k].sum()), 1e-12)))
    meas['止まっている試験 年ごとの変わり方(人のいる区画の99.9%)'] = round(q9, 6); meas['止まっている試験 年ごとの変わり方(人の99.9%・目安)'] = round(q9w, 6); meas['止まっている試験 年ごとの変わり方の最大'] = round(ch, 6)
    meas['止まっている試験 世界の在庫の動いた割合(1年)'] = float('%.3g' % wd)
    if q9 > LIMITS7['止まっている試験 年ごとの変わり方の上限(99.9%)']: fails.append('交易のある時に止まらない: %.4f' % q9)
    if ch > LIMITS7['止まっている試験 年ごとの変わり方の上限(最大)']: fails.append('交易のある時に大きく動く区画がある: %.4f' % ch)
    if wd > LIMITS7['止まっている試験 世界の在庫の動いた割合の上限']: fails.append('交易のある時に世界の在庫が動く: %.3g' % wd)
    vol = e.trade_volume(); meas['交易のある区画の割合(人のいる区画)'] = round(float(((vol > 0) & e.live).sum() / max(int(e.live.sum()), 1)), 3)
    t0 = time.time(); f = e.clone()
    for t_ in range(10 * 12): f.step()
    meas['100年の秒(交易あり・10年から見積り)'] = round((time.time() - t0) * 10, 1); meas['速さの合格'] = '8段目の速さの試験で見る(100年60秒以内)'
    return not fails, dict(段='7 流れる・物価', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS7)


LIMITS8 = {'養える人数と人の差の上限': 0.02,                 # 時間ゼロで、世界の1年の(採れた−傷んだ)÷1人の量 が世界の人とそろう(倉の釣り合い)
           '人と4.4億の差の上限': 0.05,                       # 世界の人が約4.4億(12-09 決定。経済の素の人の数を読むので、その確かめ)
           '魔導石の産出の差の上限': 0.01,                    # 集める上限の前の世界の1年の産出が30万トン・3600億魔力
           '食糧の足り具合の下限': 0.999,                     # 平時に飢えない
           '物価の変わり方の上限(99.9%)': 0.005,              # 時間ゼロの後、区画の年の平均の物価(食糧・鉄)が前の年から0.5%より動かない(人のいる区画の99.9%。12-23 区画の数に戻した)
           '物価の変わり方の上限(最大)': 0.05,                # どの区画も1年に5%より動かない(大きな揺れが無いこと)
           '書いて読んだ帳簿の差の上限': 1e-9,                # econ/ledger_t0.npz に書いて読み直した帳簿が、元の帳簿と1年回して同じ
           '100年の秒の上限': 60.0,                           # 交易込みで100年を60秒以内(第3版で直した線。詳細設計 8章)
           '釣り合わせの秒の上限': 180.0}                     # 世界を作った後に1回だけ回すので3分まで


def test_t0(d):
    """段8 時間ゼロの釣り合わせと、数の試験・速さの試験"""
    import econ_sim as ES, econ_stone as ST
    fails = []; meas = {}
    e, csec = base_econ(d, trade=True); P = e.P
    meas['釣り合わせの秒'] = round(csec, 1)
    if csec > LIMITS8['釣り合わせの秒の上限']: fails.append('釣り合わせが遅い: %.0f秒' % csec)
    s = ES.t0_summary(e); meas['時間ゼロの確かめ'] = s
    feed, ppl = s['世界の養える人数(億人)'], s['世界の人(億人)']
    if abs(feed / ppl - 1) > LIMITS8['養える人数と人の差の上限']: fails.append('養える人数が人とそろわない: %.3f億 / %.3f億' % (feed, ppl))
    if abs(ppl / 4.4 - 1) > LIMITS8['人と4.4億の差の上限']: fails.append('世界の人が約4.4億でない: %.3f億' % ppl)
    pt = s['魔導石の1年の産出(集める上限の前)']
    if abs(pt['トン(万)'] / (ST.WORLD_TONS / 1e4) - 1) > LIMITS8['魔導石の産出の差の上限'] or abs(pt['魔力(億)'] / (ST.WORLD_MANA / 1e8) - 1) > LIMITS8['魔導石の産出の差の上限']:
        fails.append('魔導石の1年の産出が30万トン・3600億魔力に合わない')
    if s['足り具合(人の重み・1年の平均)']['食糧'] < LIMITS8['食糧の足り具合の下限']: fails.append('平時に食糧が足りない')
    yp = []                                                                                        # 物価が落ち着いているか(年の平均を2年分比べる)
    for y in range(2):
        a = {'food': np.zeros(e.shape), 'iron': np.zeros(e.shape)}
        for m in range(12):
            e.step(); pr = e.flow.prices(); a['food'] += pr['food'] / 12; a['iron'] += pr['iron'] / 12
        yp.append(a)
    ch = 0.0; cm = 0.0; cw = 0.0
    for k in ('food', 'iron'):
        r = (np.abs(yp[1][k] - yp[0][k]) / np.maximum(yp[0][k], 1e-12))[e.live]; ch = max(ch, float(np.quantile(r, 0.999))); cm = max(cm, float(r.max())); cw = max(cw, wquantile(r, P[e.live], 0.999))
    meas['物価の年ごとの変わり方(人のいる区画の99.9%)'] = round(ch, 6); meas['物価の年ごとの変わり方(人の99.9%・目安)'] = round(cw, 6); meas['物価の年ごとの変わり方(一番動く区画)'] = round(cm, 6)
    if ch > LIMITS8['物価の変わり方の上限(99.9%)']: fails.append('物価が落ち着いていない: %.4f' % ch)
    if cm > LIMITS8['物価の変わり方の上限(最大)']: fails.append('物価が大きく動く区画がある: %.4f' % cm)
    out = tempfile.mkdtemp(prefix='econ_t0_')                                                     # 書いて読み直す
    try:
        e.save_t0(out); tr = FakeTraffic(d) if _FAKE.get('on') else None
        f = ES.Econ.load_t0(d, traffic=tr, src=out)
        g = e.clone(); diff = 0.0
        for m in range(12):
            g.step(); f.step()
            for x, y in ((g.stock, f.stock), (g.res['iron'], f.res['iron']), (g.res['salt'], f.res['salt']), (g.weapons, f.weapons), (g.stone.M, f.stone.M), (g.stone.V, f.stone.V)):
                diff = max(diff, float(np.abs(x - y).max() / max(float(np.abs(x).max()), 1e-12)))
        meas['書いて読んだ帳簿の差(1年回して)'] = float('%.3g' % diff); meas['帳簿の大きさ(MB)'] = round(os.path.getsize(os.path.join(out, 'ledger_t0.npz')) / 1e6, 2)
        if diff > LIMITS8['書いて読んだ帳簿の差の上限']: fails.append('書いて読み直した帳簿が元と違う: %.3g' % diff)
        t0 = time.time(); f2 = ES.Econ.load_t0(d, traffic=tr, src=out); meas['帳簿を読む秒'] = round(time.time() - t0, 1)
    finally:
        shutil.rmtree(out, ignore_errors=True)
    t0 = time.time(); h = e.clone()
    for t_ in range(10 * 12): h.step()
    sec = (time.time() - t0) * 10; meas['100年の秒(交易込み・10年から見積り)'] = round(sec, 1)
    if sec > LIMITS8['100年の秒の上限']: fails.append('100年が遅い: %.0f秒' % sec)
    return not fails, dict(段='8 時間ゼロの釣り合わせ', 合格=not fails, 不合格の理由=fails, 実測=meas, 合格の線=LIMITS8)


def main(a):
    if '--fake' in a:
        _fake_scipy(); _FAKE['on'] = True; d = tempfile.mkdtemp(prefix='econ_fake_')
        try:
            fake_world(d); o1, r1 = test_res_base(d); o2, r2 = test_windows(d, fake=True); o3, r3 = test_food_ledger(d); o4, r4 = test_tax_soldiers(d); o5, r5 = test_resources_weapons(d); o6, r6 = test_stone(d); o7, r7 = test_flow(d); o8, r8 = test_t0(d)
            world = '作り物の世界(プログラムの動きの確かめ。数の確かめは本物の世界で)'
        finally:
            shutil.rmtree(d, ignore_errors=True)
    else:
        o1, r1 = test_res_base(a[0]); o2, r2 = test_windows(a[0]); o3, r3 = test_food_ledger(a[0]); o4, r4 = test_tax_soldiers(a[0]); o5, r5 = test_resources_weapons(a[0]); o6, r6 = test_stone(a[0]); o7, r7 = test_flow(a[0]); o8, r8 = test_t0(a[0]); world = os.path.abspath(a[0])
    ok = o1 and o2 and o3 and o4 and o5 and o6 and o7 and o8; res = dict(世界=world, 段ごと=[r1, r2, r3, r4, r5, r6, r7, r8])
    print(json.dumps(res, ensure_ascii=False, indent=1))
    print('合格' if ok else '不合格')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main(sys.argv[1:])
