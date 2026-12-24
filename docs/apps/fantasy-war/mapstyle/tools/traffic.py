# 通りにくさの窓口(項目 n-cost・詳細設計 cost_design.html 2〜4章・12-21)
# 決まり: 移動のしにくさを使う部品は、traffic/cost.npz を直接読まず、必ずここを通す(経済の採れる量の窓口 food_table.py と同じ形)。
#  中身(表の数字・乗り換えの決まり・道)を直す時は、このファイルの中だけを直す。使う側の呼び方は変えない。
# 移動手段=表の1行(b-run の決定)。最初は4行(詳細設計 2章)。数字はすべて仮。
#  徒歩: 平地=1。軸ごとの重みを足す。大河は渡り場以外で重い。海と湖は通れない。
#  舟: 川・湖=段階0(12-06 02:49)・近海(12-20 09:53)。陸は通れない。
#  徒歩と舟: マスごとに安い方(乗り換えは岸のマスならどこでも・港の決まりは後)。国・街・経済の既定。
#  飛空兵: 地形を無視(12-20 22:40)。1日30km・高さ50m(12-06)。空の回廊は航宙図を載せる時に作る(12-20 22:40)。
# 呼び方:
#  T = traffic.load(世界フォルダ)
#  T.cost(手段, 月=None)            → 地図と同じ大きさの通りにくさ(0=通れない)。月=None は年の平均(雪は年平均・川は半年以上船が通れる所)
#  T.spread(手段, 行, 列, 上限=None, 月=None) → (一番近い出発点の番号, そこまでの近さ km相当)
#  T.block_cost(手段, B, 月=None)   → B×B マスの区画ごとの通りにくさ(通れるマスの平均・通れなければ0)
#  T.block_graph(手段, B, 月=None) → 世界の全部の区画(海・湖も通り道)の近さのグラフ。手段と月ごとに1度作って使い回す
#  T.block_dist(手段, B, 出発, 月=None) → そのグラフで測った近さ
#  T.region_graph(手段, 区画の行, 列, 隣の一覧, B, 月=None) → 区画どうしの近さのグラフ(ふつうの土地で直線の区画の数と同じ物差し)
#  T.region_dist(手段, 区画の行, 列, 隣の一覧, 出発, B, 月=None) → そのグラフで測った近さ
import os, heapq, numpy as np
from numba import njit

MODES = {
    '徒歩': dict(land=True, base=1.0, w=dict(坂=3.0, 茂み=2.0, ぬかるみ=2.0, 雪=3.0, 高さの苦しさ=3.0), big_river=3.0),
    '舟': dict(water=True, river=0.5, lake=0.5, near_sea=0.7),
    '徒歩と舟': dict(of=('徒歩', '舟')),
    '飛空兵': dict(air=True, base=1.0, day_km=30, height_m=50),
}
DEFAULT = '徒歩と舟'


@njit(cache=True)
def _spread(cost, seeds_r, seeds_c, seeds_id, limit_km, dx, dy):
    """出発点から通りにくさを足しながら広げる(8方向・東西はつながる)。返す: 一番近い出発点の番号・そこまでの近さ(km相当)"""
    H, W = cost.shape; D = np.full((H, W), 1e18); O = np.full((H, W), -1, np.int32)
    hp = [(0.0, np.int64(0), np.int64(0))]; hp.pop()
    for k in range(len(seeds_r)):
        r = seeds_r[k]; c = seeds_c[k]; D[r, c] = 0.0; O[r, c] = seeds_id[k]; heapq.heappush(hp, (0.0, np.int64(r), np.int64(c)))
    while len(hp) > 0:
        d, r, c = heapq.heappop(hp)
        if d > D[r, c]: continue
        lim = limit_km[O[r, c]]
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if di == 0 and dj == 0: continue
                rr = r + di
                if rr < 0 or rr >= H: continue
                cc = (c + dj) % W
                if cost[rr, cc] <= 0: continue
                step = np.sqrt((di * dy) ** 2 + (dj * 0.5 * (dx[r] + dx[rr])) ** 2) * 0.5 * (cost[r, c] + cost[rr, cc])
                nd = d + step
                if nd < D[rr, cc] and nd <= lim:
                    D[rr, cc] = nd; O[rr, cc] = O[r, c]; heapq.heappush(hp, (nd, np.int64(rr), np.int64(cc)))
    return O, D


class Traffic:
    def __init__(self, world_dir):
        self.dir = world_dir
        z = np.load(os.path.join(world_dir, 'traffic', 'cost.npz'))
        self.ax = {str(n): z['axes'][i].astype(np.float32) for i, n in enumerate(z['axis_names'])}
        self.snow = z['snow'].astype(np.float32); self.boat = z['boat']; self.big = z['big_river']
        self.land = z['land']; self.sea = z['sea']; self.lake = z['lake']; self.kmpx = float(z['km_per_px'])
        self.H, self.W = self.land.shape
        la = np.deg2rad(90 - (np.arange(self.H) + .5) * 180 / self.H)
        self.dx = np.maximum(self.kmpx * np.cos(la), self.kmpx * 0.05)
        self._c = {}

    def _snow(self, month): return self.snow.mean(0) if month is None else self.snow[month % 12]

    def _boat(self, month): return (self.boat.sum(0) >= 6) if month is None else self.boat[month % 12]

    def cost(self, mode=DEFAULT, month=None):
        key = (mode, month)
        if key in self._c: return self._c[key]
        m = MODES[mode]
        if 'of' in m:
            cs = [self.cost(x, month) for x in m['of']]
            big = np.where(cs[0] > 0, cs[0], 1e9)
            for c in cs[1:]: big = np.minimum(big, np.where(c > 0, c, 1e9))
            out = np.where(big < 1e9, big, 0)
        elif m.get('land'):
            w = m['w']; out = m['base'] + w['坂'] * self.ax['坂'] + w['茂み'] * self.ax['茂み'] + w['ぬかるみ'] * self.ax['ぬかるみ'] \
                + w['雪'] * self._snow(month) + w['高さの苦しさ'] * self.ax['高さの苦しさ'] + m['big_river'] * self.big
            out = np.where(self.land, out, 0)
        elif m.get('water'):
            b = self._boat(month); out = np.zeros((self.H, self.W), np.float32)
            out[b & self.land] = m['river']; out[b & self.lake] = m['lake']; out[b & self.sea] = m['near_sea']
        else:                                                   # 空: 地形を無視
            out = np.full((self.H, self.W), m['base'], np.float32)
        out = out.astype(np.float64); self._c[key] = out
        return out

    def spread(self, mode, rows, cols, limit_km=None, month=None):
        rows = np.asarray(rows, np.int64); cols = np.asarray(cols, np.int64); n = len(rows)
        lim = np.full(n, 1e18) if limit_km is None else np.broadcast_to(np.asarray(limit_km, np.float64), (n,)).copy()
        return _spread(self.cost(mode, month), rows, cols, np.arange(n, dtype=np.int32), lim, self.dx, self.kmpx)

    def block_cost(self, mode, B, month=None):
        c = self.cost(mode, month); h, w = self.H // B, self.W // B
        c4 = c[:h * B, :w * B].reshape(h, B, w, B); ok = c4 > 0
        return np.where(ok.any((1, 3)), c4.sum((1, 3)) / np.maximum(ok.sum((1, 3)), 1), 0)

    def block_graph(self, mode, B, month=None):
        """世界の全部の区画(B×Bマス・行×列=h×w。番号=行×w+列)どうしの近さのグラフ。人のいない海・湖・川の区画も、通れれば通り道になる(12-21 経済の側の依頼・食い違い2)。
        1歩の重み=隣までの道のり(区画の数)×2つの区画の通りにくさの平均÷陸のふつうの区画の通りにくさ。東西はつながる。手段と月ごとに1度だけ作って使い回す(月は0〜11か None=年)。"""
        key = ('g', mode, B, month)
        if key in self._c: return self._c[key]
        from scipy.sparse import csr_matrix
        bc = self.block_cost(mode, B, month); h, w = bc.shape
        lb = self.land[:h * B, :w * B].reshape(h, B, w, B).any((1, 3))
        ok_land = (bc > 0) & lb; med = float(np.median(bc[ok_land])) if ok_land.any() else 1.0
        rr, cc_ = np.nonzero(bc > 0)
        ex = self.dx[np.minimum(np.arange(h) * B + B // 2, self.H - 1)] / self.kmpx        # 東西の1区画の長さ(区画の数・緯度で縮む)
        rows, cols, ws = [], [], []
        for di, dj in ((0, 1), (1, -1), (1, 0), (1, 1)):                                       # 片側だけ足して、向きなしで使う
            r2 = rr + di; c2 = (cc_ + dj) % w; m = r2 < h
            a_r, a_c, b_r, b_c = rr[m], cc_[m], r2[m], c2[m]; ok = bc[b_r, b_c] > 0
            a_r, a_c, b_r, b_c = a_r[ok], a_c[ok], b_r[ok], b_c[ok]
            step = np.hypot(di, dj * 0.5 * (ex[a_r] + ex[b_r]))
            rows.append(a_r * w + a_c); cols.append(b_r * w + b_c); ws.append(step * 0.5 * (bc[a_r, a_c] + bc[b_r, b_c]) / med)
        n = h * w; g = csr_matrix((np.concatenate(ws), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
        self._c[key] = g
        return g

    def block_dist(self, mode, B, src, month=None):
        """全部の区画のグラフで、出発の区画(番号=行×w+列・1つか複数)から一番近い所までの近さ(区画の数の物差し・届かなければ inf)。"""
        from scipy.sparse.csgraph import dijkstra
        return dijkstra(self.block_graph(mode, B, month), directed=False, indices=np.atleast_1d(src), min_only=True)

    def region_graph(self, mode, r, c, nb, B, month=None):
        """区画(B×Bマス)どうしの近さのグラフ(scipy の疎行列)。1歩の重み=隣までの道のり(区画の数)×2つの区画の通りにくさの平均÷ふつうの区画の通りにくさ。
        ふつうの土地で直線の区画の数とほぼ同じ物差しになり、山越えは遠く、川・湖・近海でつながると近くなる。r,c=区画の行と列・nb=隣の一覧。"""
        from scipy.sparse import csr_matrix
        bc = self.block_cost(mode, B, month); cc = bc[r, c].astype(np.float64); med = float(np.median(cc[cc > 0])) if (cc > 0).any() else 1.0
        rows, cols, ws = [], [], []
        for u in range(len(r)):
            if cc[u] <= 0: continue
            for v in nb[u]:
                if cc[v] <= 0: continue
                dr = abs(int(r[u]) - int(r[v])); dc = 0 if c[u] == c[v] else 1
                step = np.hypot(dr, dc * self.dx[min(int((r[u] + r[v]) * B // 2), self.H - 1)] / self.kmpx)
                rows.append(u); cols.append(v); ws.append(step * 0.5 * (cc[u] + cc[v]) / med)
        return csr_matrix((ws, (rows, cols)), shape=(len(r), len(r)))

    def region_dist(self, mode, r, c, nb, src, B, month=None):
        """区画の間を、通りにくさを足しながら測った近さ(区画の数の物差し・届かなければ inf)。src=出発の区画の番号(1つか複数=一番近い所から)"""
        from scipy.sparse.csgraph import dijkstra
        return dijkstra(self.region_graph(mode, r, c, nb, B, month), directed=False, indices=np.atleast_1d(src), min_only=True)


def load(world_dir):
    return Traffic(world_dir)
