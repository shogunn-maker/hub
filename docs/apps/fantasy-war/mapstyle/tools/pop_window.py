# 人の数の窓口(経済の層の詳細設計 第2版 4章・作る順の2段目)
# 人の数を読む部品(経済の帳簿・街の形成・魔物の狩りなど)は、ここだけを通して読む。人口動態ができたら、このファイルの中身だけを差し替える。
# いまの中身は「人口動態ができるまでの仮」: 経済の素(econ.npz)の『養える人の数』で、時間が進んでも動かない。
#  そのため時間ゼロの食糧の足り具合はほぼ1のままになる(仮のため。人口動態ができたら動く)。
# 中身は townsim.py の pop_now() と同じ(街の側には、都合の良い時にこちらを読んでもらうよう連絡の場で頼んでいる。townsim.py は書き換えない)。
import os, json, numpy as np


# 人口の分布(試作 12-23・人口動態の役)。ユーザー 12-23「経済、気候、地形、それでほぼ決まるんだよ」「人口の分布のガウス揺らぎがあれば
#  28.6キロ平米の入口であるメンバの変数が決まる 街シュミレーターの街の規模も決まる」。
#  分布=経済の素の『養える人の数』(気候・地形・土から出た値)×なめらかなガウスの揺らぎ。世界の段階で1回だけ作る(種で同じ物になるので保存しない)。
#  陸の総人口は変えない。揺らぎの強さと広がりは仮の値(現実の人口密度が同じ条件の土地でも数割ばらつく目安)。
#  既定(12-23 21:57 ユーザー「ひとまずこれで進めて」)。前の版(揺らぎなし)は POP_DIST=econ で戻せる。
POP_SIGMA = 0.35          # 揺らぎの強さ(対数の標準偏差・仮)
POP_SPREAD_PX = 1.5       # 揺らぎの広がり(マス。約43km・仮)

def pop_dist(ec, seed=36):
    from scipy import ndimage as ndi
    p = ec['people'].astype(np.float64); H, W = p.shape
    g = ndi.gaussian_filter(np.random.default_rng(seed * 104729 + 7).standard_normal((H, W)), POP_SPREAD_PX, mode=['nearest', 'wrap'])
    g /= g.std() or 1
    q = p * np.exp(POP_SIGMA * g)
    return q * (p.sum() / (q.sum() or 1))

def pop_now(ec, seed=36):
    """人の数(マスごと・700×1400)。ec は econ.npz を開いたもの。townsim.pop_now と同じ呼び方"""
    if os.environ.get('POP_DIST') == 'econ': return ec['people'].astype(np.float64)   # 前の版
    return pop_dist(ec, seed)


class PopWindow:
    def __init__(self, world_dir):
        self.dir = world_dir
        wj = os.path.join(world_dir, 'world.json'); seed = json.load(open(wj)).get('seed', 36) if os.path.exists(wj) else 36   # 揺らぎは世界の種で決まる
        self._people = pop_now(np.load(os.path.join(world_dir, 'econ.npz')), seed)   # 仮の中身は時間で動かないので、1回だけ読んで持つ(毎月ファイルを開き直すと遅い・12-21 検証)
        self._blocks = {}

    def now(self):                             # いまの人の数(マスごと)。人口動態に差し替える時は、ここでその月の値を返す
        return self._people

    def blocks(self, B=4):                     # 区画(B×Bマス)ごとの人の数(区画の行×列。人口の試験台と同じ持ち方)。仮の中身は動かないので1回だけ足して持つ
        if B not in self._blocks:
            p = self.now(); H, W = p.shape
            self._blocks[B] = p.reshape(H // B, B, W // B, B).sum((1, 3))
        return self._blocks[B]


def load(world_dir):
    return PopWindow(world_dir)
