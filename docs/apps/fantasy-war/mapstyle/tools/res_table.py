# 資源の窓口(経済の層の詳細設計 第2版 1章・4章・作る順の2段目。採れる量の窓口 food_table.py と同じ形=12-10 案A)
# 形(数式なし):
#  1 基本の値 = 世界フォルダの res_base.npz(段6b 産地の素・マスごとの0〜1「向き」)。ゲームの中では書き換えない。
#  2 倍率の表 = 世界フォルダの res_factors.npz(地図と共に持つ)。資源ごと・名前つきの欄ごとに倍率。無い欄・ファイルが無い時は1倍。
#     欄の値は「1つの数(世界全体)」でも「地図と同じ細かさの面(700×1400)」でもよい(採れる量の窓口と同じ)。
#  3 窓口 = このファイル。産地の素を使う部品(経済の帳簿・街の地図など)は res_base.npz を直接読まず、必ずここを通す。
#  ・いまの向き = 基本の値 × その資源の欄の倍率の掛け合わせ。量(トン)にするのは経済の帳簿(働く人の数 × 1人あたりの量。1人あたりの量は時間ゼロの釣り合わせ calib.json で決める)。
#  ・魔導石(土地の分)の「巣」: 魔物の巣(経済の素の魔力の帯3)は魔物がいるので掘れない。欄「巣の征服」が巣のマスで0・ほかで1から始まり、
#    巣を征服したら conquer() でそのマスを1にする(仕様の例外「征服した巣は魔物の産地でなくなり、掘る産地になる」)。
#  後でクラス化・表の作り直しをするときは、このファイルの中だけを直す(使う側の呼び方は変えない)。
# 欄の名前は仮(Claude の判断・覆せる): 鉄=採掘/木材=植林/塩=製塩/馬=放牧/魔導石=採掘・巣の征服。名前の例は仕様の論点5「採掘・植林など。最初は全部1倍」。
import os, numpy as np

NAMES = ('iron', 'wood', 'salt', 'horse', 'stone')
JP = {'iron': '鉄', 'wood': '木材', 'salt': '塩', 'horse': '馬', 'stone': '魔導石'}
FACTORS = {'iron': ('採掘',), 'wood': ('植林',), 'salt': ('製塩',), 'horse': ('放牧',), 'stone': ('採掘', '巣の征服')}   # 欄を足すときはここに足す
FACTOR_FILE = 'res_factors.npz'
NEST = '巣の征服'


def _key(res, name): return '%s/%s' % (res, name)


class ResTable:
    def __init__(self, world_dir):
        self.dir = world_dir
        z = np.load(os.path.join(world_dir, 'res_base.npz'))
        self._base = {k: z[k].astype(np.float64) for k in NAMES}
        self._lv = z['stone_lv'].astype(np.float64)
        self.factors = {r: {f: 1.0 for f in FACTORS[r]} for r in NAMES}
        band = np.load(os.path.join(world_dir, 'econ.npz'))['band']
        self.factors['stone'][NEST] = (band != 3).astype(np.float64)                     # 時間ゼロ: 巣のマスは掘れない
        p = os.path.join(world_dir, FACTOR_FILE)
        if os.path.exists(p):
            f = np.load(p)
            for k in f.files:
                r, n = k.split('/', 1)
                self.factors.setdefault(r, {})[n] = f[k].astype(np.float64) if f[k].ndim else float(f[k])

    # ---- 読む窓口 ----
    def base(self, res):                       # 基本の向き(0〜1・時間ゼロ・書き換えない)
        return self._base[res]

    def factor(self, res):                     # その資源の倍率の掛け合わせ(全部1倍なら 1.0。巣のある魔導石は面)
        m = 1.0
        for v in self.factors[res].values(): m = m * v
        return m

    def contrib(self, res):                    # 欄ごとの効き(「なぜ採れる量が変わったか」の説明用)
        return dict(self.factors[res])

    def now(self, res):                        # いまの向き(マスごと)=基本×倍率
        return self._base[res] * self.factor(res)

    def stone_grade(self):                     # 魔導石: 掘る石の純度とレベルの段の真ん中(1〜10・産地でない所は0)。倍率では変わらない
        return self._lv

    def conquered(self):                       # 巣を征服したマス(巣でなかったマスは False)
        return np.asarray(self.factors['stone'][NEST]) > 0

    # ---- 書く窓口 ----
    def set_factor(self, res, name, value):    # 欄に倍率を入れる(1つの数か 700×1400 の面)
        self.factors[res][name] = value

    def conquer(self, mask):                   # 巣を征服した(mask=True のマスで魔導石を掘れるようにする)
        f = np.array(np.broadcast_to(self.factors['stone'][NEST], self._base['stone'].shape), np.float64)
        f[np.asarray(mask, bool)] = 1.0; self.factors['stone'][NEST] = f

    def save(self):                            # 倍率の表を世界フォルダに書く(地図と共に持つ)
        np.savez_compressed(os.path.join(self.dir, FACTOR_FILE),
                            **{_key(r, n): np.asarray(v, np.float32) for r in self.factors for n, v in self.factors[r].items()})


def load(world_dir):
    return ResTable(world_dir)
