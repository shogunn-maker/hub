# 経済の層: 区画の帳簿と毎月の手順(経済の層の詳細設計 第2版 3章・5章・6章。仕様書 第1版 0章)
# 了承: 仕様書 第1版(12-21 06:28 ユーザー「承認する」)・詳細設計 第2版(12-21 06:56 ユーザー「それで進めて」)。ハブの項目 e-econdesign。
# 作る順(詳細設計 9章)の7段目まで: 食糧の帳簿(採る・食べる・傷む・記録)・税・払う・兵・資源と武器・魔導石(econ_stone.py)・流れると物価(econ_flow.py)。
#  ・資源(5段目・仕様の論点4・5・7): 鉄・木材・塩(トン)と馬(頭)を区画ごとに1つの数で持つ。毎月の産出=資源の窓口のいまの向き×そのマスの人の数×1人あたりの量を区画に足したもの。
#    1人あたりの量は、時間ゼロで世界の産出が世界の使う量と同じになる値(判断・8段目で見直す)。使う量: 暮らし(鉄=道具・木材=家と燃料・塩=食べる)・武器の材料・道と城の手入れ(木材)。
#    産地は、在庫をその区画の使う量の6か月分まで満たす分だけ掘る(売れ残りを積まない。掘れる量が上限)。
#    理由: 使われない産出が積み上がり続けると「何もしなければ動かない」(定常の決定)にならないため。流れる(7段目)で売れれば在庫が減り、また掘る。
#    塩は倉の傷みを減らす(塩が足りているほど、傷む割合が最大3割減る)。馬は作らずそのまま使い、年を取って減る(1頭およそ12年)。騎兵と荷運びの数の元。
#  ・武器(5段目・論点7): 職人(街の人の一部。工芸・鉱山の街ほど多い。街の形成の towns.json の人口と産業の札から)が、鉄と木材を決まった量ずつ使って作る。
#    領主が兵の数に足りない分と傷んで減る分を、使う分の1割までで買う(払った穀物は職人の稼ぎとして区画の倉へ戻るので、穀物の帳簿は変わらない)。
#    武器は毎月少しずつ傷む(1組およそ8年)。材料・職人・領主の払いのどれかが足りなければ作れない。装備の行き渡り equip_ratio()=武器÷兵(1まで)を国と戦へ渡す。
#  ・税(4段目): その月の収穫の約4割(決定 11-02)を倉から領主の蓄えへ移す(食べた後に残っている分まで)。経済は国を読まない(世界経済 12-21)ので、領主の蓄えは区画ごとに持ち、国の数字は国の側が区画を足して出す。
#  ・払う(4段目): 領主は毎月、蓄えの6分の1を使う(蓄えが減れば使う量も減り、増えれば増える=放っておくと収入と釣り合う所に落ち着く)。使った穀物は兵・家臣・職人の
#    食べ物と稼ぎになって、その区画の倉へ戻る(お金を持たない穀物換算の物差しなので、払った分は人の手に渡る)。蓄えも穀物なので倉と同じく月2%傷む(塩で減らすのは5段目)。
#  ・兵: 使う分(約1年でならした値=領主の1年の見込み。月ごとの収穫の波で兵を雇ったり辞めさせたりしない)のうち、兵に回す割合で雇える数(兵1人の1年の給料=1人1年の穀物の3倍=本人と家族と装備の手入れ)。時間ゼロで兵が世界の人の0.75%
#    (12-06 兵の数の設計値「大国 約1000万人で野戦軍5万〜10万」の真ん中)になる割合を釣り合わせで決める。兵は冒険者(人の2%・12-06)から金で雇うので、区画の人の2%を超えない。
#    道と城の手入れに使う分(使う分の1割)は、いまは穀物のまま。5段目で木材を使う形にする。
# 考え方(数式なし):
#  ・世界の全部の区画(地図の4×4マス=約115km四方・175×350)を配列で持つ(人口の試験台と同じ持ち方)。人のいない区画は採らず食べない。
#  ・物差しは穀物換算のトン1本(お金は持たない・土台の決定)。
#  ・毎月この順: ①採る ②食べる・傷む ③税 ④払う ⑤作る ⑥使う・減る ⑦流れる ⑧物価(仕様書 0章)。
#  ・食糧: 育った月に畑の収穫が倉に入り、牧畜と漁は毎月同じだけ入る(採れる量の窓口 food_table.py を通す)。人は毎月1人1年0.25トンの12分の1を食べ、
#    倉は月2%傷む(人口の試験台 pop_test.py と同じ目安)。倉の食糧の持ち主は経済(人口動態は food_sufficiency() を読む・第2版 ④)。
#  ・耕す割合: 時間ゼロの基本の値(倍率を掛ける前)で合わせる世界で1つの係数。まず経済の素と同じ「1年の食べ物=1年の食べる量」の値を出し、
#    それに「倉が傷む分」を足す倍率を掛ける(12-21 検証「倉がほぼ空のまま釣り合う・平時でも約1%足りない」への直し。8段目の釣り合わせの1番目を前倒し)。
#    倍率は、何も起きない時に倉が世界の平均で半年分(時間ゼロの倉と同じ・詳細設計 7章)に落ち着く値を探して決める(calibrate_food)。
#    こうすると時間ゼロの倉がそのまま釣り合いの状態になり、平時に飢えず、凶作には半年分の備えで耐える。
#  ・人の数は帳簿に持たず、毎月 人の数の窓口(pop_window.py)から読む。
#  ・毎月の記録(採れた・食べた・傷んだ・流れた・足りなさ)を持ち、採れた=食べた+傷んだ+倉の増減+流れた先 が合うかを試験で確かめる。
# 使い方(試しに回す): python3 -I econ_sim.py <世界フォルダ> [年数=10]
import sys, os, json, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import food_table as FT                       # 採れる量の窓口(12-10 案A)
import pop_window as PW                       # 人の数の窓口(12-21・人口動態までの仮)

B = 4                                         # 区画=4×4マス
PER_HEAD = 0.25                               # 1人1年の穀物(トン・経済の素と同じ)
SPOIL = 0.02                                  # 倉の食糧が月に傷む割合(人口の試験台と同じ)
START_MONTHS = 6                              # 時間ゼロの倉=半年分(第2版 7章・人口の試験台と同じ)。何も起きない時の倉の釣り合いもこの月数に合わせる
TAX = 0.4                                     # 税の割合(決定 11-02「ちょうど良い税率は4割」)
SPEND_MONTHS = 6                              # 領主は毎月、蓄えのこの分の1を使う(判断: 蓄えが収入の約半年分に落ち着く)
WAGE = 3 * PER_HEAD                           # 兵1人の1年の給料(穀物トン・判断: 本人と家族の食べ物と装備の手入れ)
SOLDIER_RATE0 = 0.0075                        # 時間ゼロの兵=世界の人の0.75%(12-06 設計値の真ん中)
ADV_SHARE = 0.02                              # 兵を雇える元=冒険者=人の2%(12-06)
UPKEEP_SHARE = 0.1                            # 使う分のうち道と城の手入れ(判断)。手入れの働き手に払う穀物。手入れに使う木材は下の UPKEEP_WOOD
# 資源と武器(5段目・すべて判断の仮の値。8段目の釣り合わせと戦の層で見直す)
RES = ('iron', 'wood', 'salt', 'horse')       # 鉄・木材・塩(トン)・馬(頭)
RES_JP = {'iron': '鉄', 'wood': '木材', 'salt': '塩', 'horse': '馬'}
USE = {'iron': 0.001, 'wood': 1.0, 'salt': 0.008}   # 暮らしで1人1年に使う量(トン): 鉄=道具と釘(中世の欧州でおよそ1kg)・木材=家と燃料・塩=食べる分と漬ける分(約8kg)
UPKEEP_WOOD = 0.05                            # 道と城の手入れで1人あたり1年に使う木材(トン)
HORSE_PER_PEOPLE = 1 / 12                     # 時間ゼロの馬=人12人に1頭(中世の欧州の目安)
HORSE_LIFE_M = 144                            # 馬は約12年で減る
SALT_CUT = 0.3                                # 塩が足りていると倉の傷みが3割減る(塩漬け)
WEAPON_IRON, WEAPON_WOOD = 0.01, 0.02         # 武器1組の材料(トン): 鉄10kg(剣・兜・鎖の一部)・木材20kg(柄・盾・弓)
WEAPON_LIFE_M = 96                            # 武器は約8年で傷んで減る
WEAPON_PRICE = 0.5                            # 武器1組の値(穀物トン・1人1年の食べ物の2年分)
WEAPON_SHARE = 0.1                            # 領主が武器に回せる上限(使う分の1割)
SMITH_PER_MONTH = 0.5                         # 職人1人が1か月に作れる武器の組
CRAFT_SHARE = {'craft': 0.08, 'mining': 0.06, 'trade': 0.04, 'magic': 0.04, 'farming': 0.02}   # 街の人のうち職人の割合(産業の札ごと)
STOCK_CAP = 6                                 # 資源の産地は、在庫を使う量のこの月数分まで満たす分だけ掘る
CRAFT_FALLBACK = 0.01                         # 街の形成の結果(towns.json)が無い世界では、区画の人の1%を職人とみなす(仮)
SPIN_YEARS = 25                               # 釣り合いに落ち着くまで空回しする年数(倉は月2%傷むので、ずれは1年に約2割ずつ縮む。25年で約0.3%)
SETTLE_YEARS = 60                             # 兵を決めた後の空回し(武器は約8年・馬は約12年で入れ替わるので長めに)
RES_MARGIN = {'iron': 1.3, 'wood': 1.3, 'salt': 1.3}   # 世界で掘れる量÷世界で使う量(時間ゼロ・8段目の判断): 運ぶ目減りの分と、遠い区画へ回す分のゆとり。\n                                              # 1.0 だと掘れる量の約3割が使われず遠い区画が足りない。1.3 で鉄の足り具合0.70→0.77、1.6 にしても0.81 で伸びが小さい(運ぶ距離が限り)
MEASURE_FLOOR = 0.2                           # 交易のある時の物差しの下限(世界の区画の使う量の中くらいに掛ける割合)。下限が大きいほど人の少ない区画も多く通して運べるが、
                                              # 使う量より大きな在庫を持つので、在庫の変わり方が遅くなる(1にすると、落ち着くまで100年以上かかった)
SETTLE_YEARS_TRADE = 60                       # 交易のある時の空回し(12-22: 30年では本物の世界の人の少ない区画の在庫と物価が落ち着ききらなかったので60年に)


def coarse(a, how='sum'):                     # マス(700×1400)→ 区画(175×350)
    h, w = a.shape[-2] // B, a.shape[-1] // B
    a = a[..., :h * B, :w * B].reshape(a.shape[:-2] + (h, B, w, B))
    return a.sum((-3, -1)) if how == 'sum' else a.mean((-3, -1))


class Econ:
    def __init__(self, d, calibrate=True, magic=None, traffic=None, trade=True):
        self.dir = d
        ec = np.load(os.path.join(d, 'econ.npz')); self.ft = FT.load(d); self.pw = PW.load(d)
        H, W = ec['usable'].shape; kmpx = 40075 / W
        la = np.deg2rad(90 - (np.arange(H) + .5) * 180 / H); area = (kmpx ** 2 * np.cos(la))[:, None] * np.ones((1, W))
        us = ec['usable'].astype(np.float64)
        people0 = self.pw.now()
        ep = ec['people'].astype(np.float64)                                                             # 耕す手の多さ(12-23 直した): 人の数の窓口が人口の分布(養える人数×ゆらぎ)を返すので、
        labor = np.where(ep > 0, people0 / np.maximum(ep, 1e-12), 1.0)                                   # 人の多いマスほど使える土地を多く耕す(耕す割合はマスの人÷養える人数に比例)。
        us = us * labor                                                                                  # これが無いと、人の多いマスで平時に食べ物が足りず、少ないマスで余る(交易の無い時で足り具合0.90)
        feed0 = (self.ft.base_crop_year() + self.ft.base_pasture() + self.ft.base_fish()) * us * area      # 倍率を掛ける前の、使える割合を掛けた年の食べ物
        self.cult = people0.sum() * PER_HEAD / max(feed0.sum(), 1e-9)                                   # 耕す割合(世界で1つ・時間ゼロの基本の値で合わせる)
        self._us_area = us * area
        self.read_food()
        self.P = self.pw.blocks(B)                                                                       # 人の数(窓口から読む・帳簿には持たない)
        self.shape = self.P.shape
        self.live = self.P > 0                                                                           # 人のいる区画(帳簿を持つ区画)
        self.stock = self.P * PER_HEAD * START_MONTHS / 12                                               # 倉の食糧(穀物換算トン)
        self.farm = np.ones(self.shape)                                                                  # 畑の残り(戦・災害・スタンピードで減る。いまは1)
        self.weather = np.ones(self.shape)                                                               # 凶作の揺らぎ(試験では1に止める)
        self.lord = TAX * coarse(self.ft.crop_year() * self._us_area * self.cult) * self.live / 2         # 領主の蓄え(穀物換算トン)。時間ゼロの前の仮=税の約半年分
        self.soldier_share = 0.0; self.soldiers = np.zeros(self.shape); self.spend_avg = self.lord / SPEND_MONTHS   # 使う分を約1年でならした値
        self.month = 0
        self.rec = {}
        self.cult0 = self.cult; self.calib = {}
        self.light = False                                                                               # 釣り合わせの探しの間だけ True(食糧と塩に効く所だけ回して速くする)
        self.init_resources()
        import econ_stone as ST
        self.magic = magic                                                                               # magic_dyn.MagicDyn を渡すと毎月の魔力の揺らぎで狩りの量が動く。None は時間ゼロの量のまま
        self.stone = ST.Stone(self, magic)                                                               # 魔導石(6段目)
        self.flow = None
        if trade:                                                                                        # 流れる(7段目): 交通網の窓口の全部の区画のグラフで、隣とやり取りする
            import econ_flow as FL
            self.flow = FL.Flow(self, traffic)
        if calibrate: self.calibrate_food()

    def read_food(self):                      # 採れる量の窓口から、区画ごとの月の食べ物を読み直す(倍率が変わった時に呼ぶ)
        share = self.ft.harvest_share()
        self.crop_m = coarse(self.ft.crop_year()[None] * share * self._us_area * self.cult)             # 畑: 育った月に入る(12枚)
        self.other_m = coarse(self.ft.pasture_fish() * self._us_area * self.cult) / 12                   # 牧畜と漁: 毎月同じ

    def clone(self):                          # 帳簿の写し(試験で「もし凶作があったら」を並べて回すため)。窓口は共有し、帳簿の数だけ写す
        import copy
        c = copy.copy(self)
        for k in ('stock', 'farm', 'weather', 'P', 'lord', 'soldiers', 'spend_avg', 'weapons', 'salt_ok'): setattr(c, k, getattr(self, k).copy())
        c.res = {k: v.copy() for k, v in self.res.items()}
        c.stone = self.stone.clone(c)
        if self.flow is not None: c.flow = self.flow.clone(c)
        c.rec = {k: (v.copy() if hasattr(v, 'copy') else v) for k, v in self.rec.items()}
        return c

    def init_resources(self):                 # 資源と武器の帳簿を作り、時間ゼロの1人あたりの量を決める(5段目)
        import res_table as RT
        self.rt = RT.load(self.dir); ppl = self.pw.now()
        self.pot = {r: coarse(self.rt.now(r) * ppl) for r in RES}                                         # 区画ごとの「向き×人の数」(産出の元)
        P = self.P; sol0 = SOLDIER_RATE0 * P
        demand = {'iron': USE['iron'] * P + sol0 * WEAPON_IRON / WEAPON_LIFE_M * 12,
                  'wood': (USE['wood'] + UPKEEP_WOOD) * P + sol0 * WEAPON_WOOD / WEAPON_LIFE_M * 12,
                  'salt': USE['salt'] * P}                                                                 # 時間ゼロの世界の1年の使う量
        horse0 = HORSE_PER_PEOPLE * float(P.sum())
        self.rate = {r: RES_MARGIN[r] * float(demand[r].sum()) / max(float(self.pot[r].sum()), 1e-12) for r in ('iron', 'wood', 'salt')}
        self.rate['horse'] = horse0 / HORSE_LIFE_M * 12 / max(float(self.pot['horse'].sum()), 1e-12)     # 1年に生まれる馬=年を取って減る分
        self.prod_m = {r: self.pot[r] * self.rate[r] / 12 * self.live for r in RES}                       # 区画ごとの1か月の産出(掘れる上限)
        self.need_m = {r: demand[r] / 12 for r in ('iron', 'wood', 'salt')}                              # 区画ごとの1か月の使う量(売れ残りの物差し)
        # 時間ゼロの在庫は釣り合いの値から始める: 掘れる量が使う量に足りる区画は6か月分、足りない区画は0(交易の前は採れた分をすぐ使い切る)。馬は釣り合いの頭数
        self.res = {r: (np.where(self.prod_m[r] >= demand[r] / 12, demand[r] / 12 * STOCK_CAP, 0.0) if r != 'horse' else self.prod_m['horse'] * HORSE_LIFE_M) for r in RES}
        self.weapons = sol0.copy(); self.salt_ok = np.ones(self.shape)
        self.smiths, self.smith_src = self.read_smiths()
        self.calib['1人あたりの量(1年・向き1の土地)'] = {RES_JP[r]: float('%.4g' % self.rate[r]) for r in RES}
        self.calib['職人の数の元'] = self.smith_src

    def read_smiths(self):                    # 区画ごとの職人の数(街の形成の towns.json の人口と産業の札から。無ければ区画の人の1%)
        p = os.path.join(self.dir, 'town', 'towns.json')
        if not os.path.exists(p): return self.P * CRAFT_FALLBACK, '仮(towns.json が無いので区画の人の1%)'
        s = np.zeros(self.shape)
        for tw in json.load(open(p, encoding='utf-8'))['街']:
            r, c = int(tw['row']) // B, int(tw['col']) // B
            if 0 <= r < self.shape[0] and 0 <= c < self.shape[1]: s[r, c] += tw['人口'] * CRAFT_SHARE.get(tw.get('産業'), 0.03)
        return s, 'towns.json(街の人口×産業の札ごとの職人の割合)'

    def snap_resources(self):                 # 資源と魔導石の在庫を釣り合いの値にそろえる: 1年回して「使いたい量」(暮らし・手入れ・材料さえあれば作る武器と魔導砲・魔導船の材料・
        import econ_stone as ST               # 燃料)を測り、それを売れ残りの物差しにして、掘れる量が足りる区画は6か月分・足りない区画は0にする(釣り合いに近い区画がゆっくり満ちたり減ったりしないように)
        if self.flow is None: self.snap_gear('武器')   # 交易のある時は武器が区画の間を動くので、交易の空回しに任せる。先に武器を釣り合いの数にする(武器が材料を先に取るので、これが決まらないと残りの材料が決まらない)
        wish = np.zeros(self.shape); wc = np.zeros(self.shape); ws = np.zeros(self.shape); sm = np.zeros(self.shape)   # sm=暮らしの魔道具と機械の燃料に要る魔力(1か月)
        for _ in range(12):
            self.step(); sm += self.rec['石/要る魔力'] / 12; wish += self.rec['武器の望み'] / 12; wc += self.rec['望み/魔導砲'] / 12; ws += self.rec['望み/魔導船'] / 12
        st = self.stone
        if self.flow is None: wish, wc, ws = self.feasible_wish(wish, wc, ws)                                   # 交易の無い時は、自分の区画の材料で作れる分だけを使う量に入れる
        self.need_m['iron'] = USE['iron'] * self.P / 12 + wish * WEAPON_IRON + wc * ST.CANNON['iron'] + ws * ST.SHIP['iron']
        self.need_m['wood'] = (USE['wood'] + UPKEEP_WOOD) * self.P / 12 + wish * WEAPON_WOOD + wc * ST.CANNON['wood'] + ws * ST.SHIP['wood']
        self.need_m['salt'] = USE['salt'] * self.P / 12
        for r in ('iron', 'wood', 'salt'):
            if self.flow is None: self.res[r] = np.where(self.prod_m[r] >= self.need_m[r] * (1 - 1e-9), self.need_m[r] * STOCK_CAP, 0.0)
            else: self.res[r] = self.flow.start_stock(self.need_m[r], self.need_eff(r), STOCK_CAP, self.prod_m[r])   # 交易のある時(econ_flow.start_stock の説明)
        st.snap(sm + wc * ST.CANNON['mana'] + ws * ST.SHIP['mana'])
        self.spin(2)
        self.snap_gear('魔導砲'); self.snap_gear('魔導船')                                                # 魔導砲と魔導船も釣り合いの数にする(材料を取る順に1つずつ)
        wc = np.zeros(self.shape); ws = np.zeros(self.shape); sm = np.zeros(self.shape)                 # 機械の数が決まったので、魔導石の使いたい量を測り直して在庫をそろえ直す
        for _ in range(12): self.step(); sm += self.rec['石/要る魔力'] / 12; wc += self.rec['望み/魔導砲'] / 12; ws += self.rec['望み/魔導船'] / 12
        if self.flow is None: _, wc, ws = self.feasible_wish(np.zeros(self.shape), wc, ws)
        st.snap(sm + wc * ST.CANNON['mana'] + ws * ST.SHIP['mana'])
        self.spin(2); self.month = 0; self.rec = {}

    def snap_gear(self, name):
        """長持ちする物(武器 約8年・魔導砲と魔導船 約20年)を、釣り合いの数にそろえる(12-29 本物の世界で段6が不合格になった直し)。
        釣り合いの数=その数から始めると、1年作って傷んだ後に同じ数へ戻る数。1年回して月ごとの「兵の数に見合う数」と「材料・職人・払いで作れる上限」を測り、
        その数を半分ずつ狭めて探す(多く持つほど1年後に減り、少ないほど増える。1つの向きにしか動かない)。
        前は、1年に作った数×寿命を「そろえた月の兵に見合う数」で頭切りしていた。領主は兵が一番多い月に合わせて買い、兵が減っても捨てないので、
        頭切りした数は釣り合いより少なく、材料の余りがわずかな区画では、足りない分を何十年もかけて作り足し続けた"""
        import econ_stone as ST
        st = self.stone; life = WEAPON_LIFE_M if name == '武器' else ST.MACHINE_LIFE_M
        per = {'武器': 1.0, '魔導砲': ST.CANNON_PER_SOLDIER, '魔導船': ST.SHIP_PER_SOLDIER}[name]
        fit, cap = [], []
        for _ in range(12): self.step(); fit.append(self.soldiers * per); cap.append(self.rec['作れる上限/' + name])
        lo, hi = np.zeros(self.shape), np.maximum.reduce(fit)
        for _ in range(40):
            mid = (lo + hi) / 2; x = mid
            for f, c in zip(fit, cap): x = (x + np.minimum(np.maximum(f - x, 0) + x / life, c)) * (1 - 1 / life)   # make と use の1か月と同じ決まり
            up = x >= mid; lo = np.where(up, mid, lo); hi = np.where(up, hi, mid)
        if name == '武器': self.weapons = lo
        elif name == '魔導砲': st.cannons = lo
        else: st.ships = lo

    def feasible_wish(self, wish, wc, ws):
        """交易の無い時の「作れる分」: 武器と魔導砲・魔導船の望みを、その区画で掘れる鉄・木材で作れる数までに抑える(12-22 本物の世界の診断)。
        木材は手入れ(④払う)が先に使い、武器(⑤作る)が次、魔導砲・魔導船が最後に残りを使う(毎月の手順の順)。鉄は武器が先。
        望みのままだと、木材の無い区画で武器の分の鉄や、魔導砲の分の魔導石まで「使う量」に入り、作られないまま在庫に積もり続けた"""
        import econ_stone as ST
        iron = self.prod_m['iron'].copy(); wood = np.maximum(self.prod_m['wood'] - UPKEEP_WOOD * self.P / 12, 0)
        n = np.minimum.reduce([wish, iron / WEAPON_IRON, wood / WEAPON_WOOD]); iron = iron - n * WEAPON_IRON; wood = wood - n * WEAPON_WOOD
        c = np.minimum.reduce([wc, iron / ST.CANNON['iron'], wood / ST.CANNON['wood']]); iron = iron - c * ST.CANNON['iron']; wood = wood - c * ST.CANNON['wood']
        s = np.minimum.reduce([ws, iron / ST.SHIP['iron'], wood / ST.SHIP['wood']])
        return np.maximum(n, 0), np.maximum(c, 0), np.maximum(s, 0)

    def need_eff(self, r):                    # 掘る・集める量と流れの物差し(段7の決定・12-21)
        base = self.need_m[r] if r != 'stone' else self.stone.need_m
        if self.flow is None: return base     # 交易の無い時: その区画の使う量
        c = self.__dict__.setdefault('_ref_cache', {}).get(r)
        if c is None or c[0] is not base:     # 中くらいの値は、使う量の配列が入れ替わった時だけ数え直す(毎月数えると遅い)
            pos = base[self.live & (base > 0)]
            c = (base, MEASURE_FLOOR * (float(np.median(pos)) if pos.size else 1.0)); self._ref_cache[r] = c
        return np.maximum(base, c[1])          # 交易のある時: その区画の使う量と、世界の区画の使う量の中くらいの大きい方。流れも掘る量もこの1つの物差しで測る。
                                              # 人の少ない産地もふつうの区画と同じだけの在庫を持ち、隣へ流れて減った分だけ掘って満たす。
                                              # (初めは「売れた量のならし」を物差しに足していたが、売れる→物差しが上がる→掘る→もっと売れる、の後で掘る量が0まで落ちる
                                              #  数年周期の揺れが起きた。売れた量は、流れが在庫を減らすことで掘る量に効くので、物差しに足さなくてよい)

    def spin(self, years):                    # 出来事も天気の揺らぎも無いまま空回しする(時間ゼロを作る・試験で落ち着かせる)
        for _ in range(years * 12): self.step()

    def stock_months(self):                   # 倉が人の食べる量の何か月分か(世界・人の重み)
        return float(self.stock.sum() / max(float((self.P * PER_HEAD / 12).sum()), 1e-12))

    def calibrate_food(self, target=START_MONTHS, years=SPIN_YEARS):
        """耕す割合に掛ける倍率を、何も起きない時に倉が世界の平均で target か月分に落ち着く値に合わせ、その釣り合いの状態を時間ゼロにする。
        倍率が大きいほど落ち着く倉が大きくなる(1つの向きにしか動かない)ので、半分ずつ狭めて探す。決めた値は self.calib に元の値と並べて持つ"""
        s0, w0, l0 = self.stock.copy(), self.weather.copy(), self.lord.copy()
        r0, wp0 = {k: v.copy() for k, v in self.res.items()}, self.weapons.copy(); st0 = self.stone.clone(self)
        self.soldier_share = min(1.0, SOLDIER_RATE0 * float(self.P.sum()) * WAGE / max(float(self.spend_avg.sum()) * 12, 1e-12))   # 空回しの間の兵(見込み)
        def settle(k):
            self.cult = self.cult0 * k; self.read_food(); self.stock = s0.copy(); self.lord = l0 * k; self.spend_avg = self.lord / SPEND_MONTHS; self.month = 0
            self.res = {kk: v.copy() for kk, v in r0.items()}; self.weapons = wp0.copy(); self.salt_ok = np.ones(self.shape); self.stone = st0.clone(self)
            self.spin(years); return self.stock_months()
        self.light = True                                                                                # 倉の釣り合いに効くのは食糧・税・塩だけなので、探しの間は武器と魔導石を回さない
        lo, hi = 1.0, 1.6
        if settle(hi) < target: lo = hi
        else:
            for _ in range(14):
                mid = (lo + hi) / 2
                if settle(mid) < target: lo = mid
                else: hi = mid
        k = hi; m = settle(k); self.month = 0; self.rec = {}; self.weather = w0; self.light = False
        spend_y = float(self.spend_avg.sum()) * 12                                                       # 釣り合った時の、世界の1年の使う分(ならした値)
        self.soldier_share = min(1.0, SOLDIER_RATE0 * float(self.P.sum()) * WAGE / max(spend_y, 1e-12))   # 時間ゼロで兵が人の0.75%になる割合
        self.hire()
        if self.flow is None:
            self.spin(SETTLE_YEARS); self.month = 0; self.rec = {}                                       # 武器と馬はゆっくり動くので、兵を決めた後にもう少し空回しして落ち着かせる
            self.snap_resources()
        else:                                                                                            # 交易のある時は、先に在庫をそろえてから交易を回して落ち着かせる
            self.snap_resources()                                                                        # (そろえるのは交易の無い時の釣り合いの値なので、後に回すと交易で満ちた買い手の在庫を0に戻してしまう)
            self.spin(SETTLE_YEARS_TRADE); self.month = 0; self.rec = {}
        self.calib.update({'耕す割合の倍率(倉の傷む分)': round(k, 4), '元の耕す割合(1年の食べ物=1年の食べる量)': round(self.cult0, 5), '耕す割合': round(self.cult, 5),
                      '倉の目標(か月分)': target, '落ち着いた倉(か月分)': round(m, 3), '時間ゼロの倉(か月分)': round(self.stock_months(), 3), '空回しの年数': years,
                      '兵に回す割合(使う分のうち)': round(self.soldier_share, 4), '兵(人の割合)': round(float(self.soldiers.sum() / max(self.P.sum(), 1)), 5)})
        return self.calib

    # ---- 毎月の手順(仕様書 0章の①〜⑧) ----
    def take(self):                           # ① 採る
        got = (self.crop_m[self.month] * self.farm * self.weather + self.other_m) * self.live
        self.stock = self.stock + got; self.rec['採れた'] = got
        for r in RES:
            pr = self.prod_m[r]
            if r != 'horse':                                                                              # 在庫を使う量の6か月分まで満たす分だけ掘る(売れ残りを積まない)
                pr = np.clip(self.need_eff(r) * (STOCK_CAP + 1) - self.res[r], 0, pr)
            self.res[r] = self.res[r] + pr; self.rec['産出/' + r] = pr
        if not self.light: self.stone.take(self.rec)

    def eat_spoil(self):                      # ② 食べる・傷む
        self.P = self.pw.blocks(B)
        need = self.P * PER_HEAD / 12
        eat = np.minimum(self.stock, need); self.stock = self.stock - eat
        sp = SPOIL * (1 - SALT_CUT * self.salt_ok)                                                    # 塩が足りているほど傷みが減る(前の月の塩の足り具合)
        spoil = self.stock * sp; self.stock = self.stock - spoil
        self.rec['食べた'] = eat; self.rec['傷んだ'] = spoil; self.rec['要る量'] = need
        self.rec['足りなさ'] = np.where(need > 0, 1 - eat / np.maximum(need, 1e-12), 0.0)

    def tax(self):                            # ③ 税: その月の収穫の4割を倉から領主の蓄えへ(倉に残っている分まで)
        tx = np.minimum(TAX * self.rec['採れた'], self.stock)
        self.stock = self.stock - tx; self.lord = self.lord + tx; self.rec['税'] = tx

    def pay(self):                            # ④ 払う: 蓄えの6分の1を使い、兵・家臣・職人の稼ぎとして区画の倉へ戻す。蓄えも傷む
        spend = self.lord / SPEND_MONTHS
        self.lord = self.lord - spend; self.stock = self.stock + spend
        ls = self.lord * SPOIL * (1 - SALT_CUT * self.salt_ok); self.lord = self.lord - ls
        self.rec['払った'] = spend; self.rec['手入れ'] = spend * UPKEEP_SHARE; self.rec['蓄えが傷んだ'] = ls
        uw = np.minimum(self.res['wood'], UPKEEP_WOOD * self.P / 12); self.res['wood'] = self.res['wood'] - uw   # 道と城の手入れに木材を使う
        self.rec['手入れの木材'] = uw; self.rec['手入れの足り具合'] = np.where(self.P > 0, uw / np.maximum(UPKEEP_WOOD * self.P / 12, 1e-12), 1.0)
        self._spend = spend
        self.rec['傷んだ'] = self.rec['傷んだ'] + ls
        self.spend_avg = self.spend_avg + (spend - self.spend_avg) / 12                                  # 約1年でならす
        self.hire()

    def hire(self):                           # 兵の数: ならした使う分のうち兵に回す割合で雇える数(冒険者=人の2%まで)
        self.soldiers = np.minimum(self.spend_avg * self.soldier_share / (WAGE / 12), self.P * ADV_SHARE)
    def make(self):                           # ⑤ 作る: 職人が鉄と木材で武器を作り、領主が兵に足りない分と傷む分を買う
        if self.light: return
        want = np.maximum(self.soldiers - self.weapons, 0) + self.weapons / WEAPON_LIFE_M                  # 足りない分+この月に傷む分
        hand = np.minimum(self.smiths * SMITH_PER_MONTH, self._spend * WEAPON_SHARE / WEAPON_PRICE)       # 職人の手と領主の払いで作れる数
        cap = np.maximum(np.minimum(np.minimum(hand, self.res['iron'] / WEAPON_IRON), self.res['wood'] / WEAPON_WOOD), 0)   # 材料も入れた、この月に作れる上限
        wish = np.maximum(np.minimum(want, hand), 0)                                                    # 材料さえあれば作る数
        n = np.minimum(wish, cap); self.rec['作れる上限/武器'] = cap
        self.rec['武器の望み'] = wish
        self.res['iron'] = self.res['iron'] - n * WEAPON_IRON; self.res['wood'] = self.res['wood'] - n * WEAPON_WOOD
        self.weapons = self.weapons + n
        self.rec['武器を作った'] = n; self.rec['武器の鉄'] = n * WEAPON_IRON; self.rec['武器の木材'] = n * WEAPON_WOOD; self.rec['武器の代金'] = n * WEAPON_PRICE
        self.stone.make(self.rec, self._spend, self.smiths * SMITH_PER_MONTH - n)                       # 職人の残りの手で魔導砲と魔導船(6段目)

    def use(self):                            # ⑥ 使う・減る: 暮らしで鉄・木材・塩を使い、武器は傷み、馬は年を取って減る
        for r in ('iron', 'wood', 'salt'):
            need = USE[r] * self.P / 12; u = np.minimum(self.res[r], need); self.res[r] = self.res[r] - u
            self.rec['暮らし/' + r] = u; self.rec['足り具合/' + r] = np.where(need > 0, u / np.maximum(need, 1e-12), 1.0)
        self.salt_ok = self.rec['足り具合/salt']
        wl = self.weapons / WEAPON_LIFE_M; self.weapons = self.weapons - wl; self.rec['武器が傷んだ'] = wl
        hl = self.res['horse'] / HORSE_LIFE_M; self.res['horse'] = self.res['horse'] - hl; self.rec['馬が減った'] = hl
        if not self.light: self.stone.use(self.rec)

    def flow_step(self):                      # ⑦ 流れる: 隣の区画と、足り具合の差で物が動く(目減りは運賃として両端の倉へ)
        z = np.zeros(self.shape)
        self.rec['流れた'] = z
        for r in RES: self.rec['流れた/' + r] = z
        self.rec['流れた/武器'] = z
        for k in ('魔力', '重さ', '値'): self.rec['流れた/石/' + k] = z
        if self.flow is not None and not self.light: self.flow.step(self.rec)

    def price(self):                          # ⑧ 物価(足り具合が半年分の時を1・少ないほど高い)
        if self.flow is not None and not self.light: self.rec['物価/食糧'] = self.flow.price_food()   # 毎月は食糧だけ記録する(人口動態が読む)。ほかの物は prices() で読む時に数える

    def price_food(self):                     # 人口動態へ: 食糧の物価(区画ごと)
        return self.flow.price_food() if self.flow is not None else np.ones(self.shape)

    def trade_volume(self):                   # 街へ: 区画を通った交易の量(その月・足り具合の物差しで数えた量)
        return self.flow.volume if self.flow is not None else np.zeros(self.shape)

    def step(self):
        before, lbefore = self.stock.copy(), self.lord.copy(); rbefore = {r: self.res[r].copy() for r in RES}; wbefore = self.weapons.copy()
        sb = (self.stone.M.copy(), self.stone.W.copy(), self.stone.V.copy(), self.stone.cannons.copy(), self.stone.ships.copy())
        if self.magic is not None: self.magic.step(self.month)                                        # 魔物の月の計算(狩りで減った数を口から読む)
        self.take(); self.eat_spoil(); self.tax(); self.pay(); self.make(); self.use(); self.flow_step(); self.price()
        self.rec['倉の増減'] = self.stock - before; self.rec['蓄えの増減'] = self.lord - lbefore; self.rec['月'] = self.month
        for r in RES: self.rec['在庫の増減/' + r] = self.res[r] - rbefore[r]
        self.rec['武器の増減'] = self.weapons - wbefore
        for k, a, b in zip(('石/増減/魔力', '石/増減/重さ', '石/増減/値', '増減/魔導砲', '増減/魔導船'), sb,
                           (self.stone.M, self.stone.W, self.stone.V, self.stone.cannons, self.stone.ships)): self.rec[k] = b - a
        self.month = (self.month + 1) % 12
        return self.rec

    # ---- 他へ渡す口(第2版 6章。いまあるのは食糧の分だけ) ----
    def food_sufficiency(self):               # 人口動態へ: その月の食糧の足り具合(0〜1・区画ごと)
        return 1 - self.rec.get('足りなさ', np.zeros(self.shape))

    def lord_store(self):                     # 国と戦へ: 領主の蓄え(区画ごと・穀物換算トン)。国の数字は国の側が区画を足す
        return self.lord

    def soldier_count(self):                  # 国と戦へ: 蓄えで雇っている兵の数(区画ごと)
        return self.soldiers

    def tax_burden(self):                     # 世界の筋へ: 税の重さ(その月の税÷その月の収穫・区画ごと。収穫の無い月は0)
        g = self.rec.get('採れた', np.zeros(self.shape)); return np.where(g > 0, self.rec.get('税', 0) / np.maximum(g, 1e-12), 0.0)

    def equip_ratio(self):                    # 国と戦へ: 装備の行き渡り(武器÷兵・1まで。兵のいない区画は1)
        return np.where(self.soldiers > 0, np.minimum(self.weapons / np.maximum(self.soldiers, 1e-12), 1.0), 1.0)

    def horses(self):                         # 国と戦へ: 馬の頭数(騎兵と荷運びの元)
        return self.res['horse']

    def res_balance_error(self):              # 試験用: 資源と武器ごとに、産出 −(使った+増減+流れた)の一番大きな食い違い
        r = self.rec; e = {}
        mi = r['材料の鉄/魔導砲'] + r['材料の鉄/魔導船']; mw = r['材料の木材/魔導砲'] + r['材料の木材/魔導船']
        e['鉄'] = r['産出/iron'] - r['暮らし/iron'] - r['武器の鉄'] - mi - r['在庫の増減/iron'] - r['流れた/iron']
        e['木材'] = r['産出/wood'] - r['暮らし/wood'] - r['武器の木材'] - mw - r['手入れの木材'] - r['在庫の増減/wood'] - r['流れた/wood']
        for k, kin in (('魔力', '魔力'), ('重さ', '重さ'), ('値', '値')):
            used = sum(v for kk, v in r.items() if kk.startswith('石/使った' + kin + '/'))
            e['魔導石の' + k] = r['石/入った' + kin] - used - r['石/増減/' + k] - r['流れた/石/' + k]
        for nm in ('魔導砲', '魔導船'): e[nm] = r['作った/' + nm] - r['傷んだ/' + nm] - r['増減/' + nm]
        e['塩'] = r['産出/salt'] - r['暮らし/salt'] - r['在庫の増減/salt'] - r['流れた/salt']
        e['馬'] = r['産出/horse'] - r['馬が減った'] - r['在庫の増減/horse'] - r['流れた/horse']
        e['武器'] = r['武器を作った'] - r['武器が傷んだ'] - r['武器の増減'] - r['流れた/武器']
        return {k: float(np.abs(v).max()) for k, v in e.items()}

    def balance_error(self):                  # 試験用: 採れた −(食べた+傷んだ+倉の増減+蓄えの増減+流れた)の一番大きな食い違い(トン)。税と払うは倉と蓄えの間を移すだけ
        r = self.rec
        return float(np.abs(r['採れた'] - r['食べた'] - r['傷んだ'] - r['倉の増減'] - r.get('蓄えの増減', 0) - r['流れた']).max())

    # ---- 時間ゼロの帳簿を書く・読む(8段目・詳細設計 7章) ----
    E_ARR = ('stock', 'farm', 'weather', 'lord', 'soldiers', 'spend_avg', 'weapons', 'salt_ok')
    E_DICT = ('res', 'need_m', 'prod_m')
    S_ARR = ('M', 'W', 'V', 'cannons', 'ships', 'need_m', '_named_acc')
    S_NUM = ('dens_k', 't_per_monster', 't_per_land', 'p_energy', 'home_per_person_m', 'cannon_fuel_m', 'ship_fuel_m')

    def save_t0(self, out=None):
        """時間ゼロの帳簿を世界フォルダの econ/ledger_t0.npz に、決めた数値を econ/calib.json に書く(世界を作った後に1回だけ。ゲームの始まりはこれを読む)"""
        out = out or os.path.join(self.dir, 'econ'); os.makedirs(out, exist_ok=True)
        z = {'E.' + k: getattr(self, k) for k in self.E_ARR}
        for k in self.E_DICT:
            for r, v in getattr(self, k).items(): z['E.%s.%s' % (k, r)] = v
        st = self.stone
        for k in self.S_ARR: z['S.' + k] = getattr(st, k)
        if self.flow is not None:
            for r, v in self.flow.export.items(): z['F.export.' + r] = v
            z['F.volume'] = self.flow.volume
        np.savez_compressed(os.path.join(out, 'ledger_t0.npz'), **z)
        meta = {'month': self.month, 'cult': float(self.cult), 'soldier_share': float(self.soldier_share), 'trade': self.flow is not None,
                'stone': {k: float(getattr(st, k)) for k in self.S_NUM}, 'named': st.named}
        json.dump({'時間ゼロの帳簿の数': meta, '釣り合わせ': self.calib}, open(os.path.join(out, 'calib.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=float)
        return out

    @classmethod
    def load_t0(cls, d, magic=None, traffic=None, src=None):
        """econ/ledger_t0.npz と calib.json から時間ゼロの帳簿を読む(釣り合わせを回さないので速い)"""
        src = src or os.path.join(d, 'econ')
        j = json.load(open(os.path.join(src, 'calib.json'), encoding='utf-8')); meta = j['時間ゼロの帳簿の数']
        e = cls(d, calibrate=False, magic=magic, traffic=traffic, trade=meta['trade'])
        z = np.load(os.path.join(src, 'ledger_t0.npz'))
        e.cult = meta['cult']; e.read_food(); e.soldier_share = meta['soldier_share']; e.month = meta['month']; e.calib = j['釣り合わせ']
        for k in cls.E_ARR: setattr(e, k, z['E.' + k].copy())
        for k in cls.E_DICT: setattr(e, k, {r: z['E.%s.%s' % (k, r)].copy() for r in RES if 'E.%s.%s' % (k, r) in z.files})
        st = e.stone
        for k in cls.S_ARR: setattr(st, k, z['S.' + k].copy())
        for k, v in meta['stone'].items(): setattr(st, k, v)
        st.named = meta['named']
        if e.flow is not None:
            e.flow.export = {r: z['F.export.' + r].copy() for r in e.flow.export}; e.flow.volume = z['F.volume'].copy()
        e.__dict__.pop('_ref_cache', None); e.rec = {}
        return e


def t0_summary(e):
    """時間ゼロの数の確かめ(8段目): 1年回して、世界の養える人数・魔導石の産出・足り具合を数える(帳簿は写しで回し、元は変えない)"""
    import econ_stone as ST
    c = e.clone(); got = rot = 0.0; P = c.P; suff = {}
    for _ in range(12):
        c.step(); got += float(c.rec['採れた'].sum()); rot += float(c.rec['傷んだ'].sum())
        for k in ('iron', 'wood', 'salt'): suff[k] = suff.get(k, 0) + float((c.rec['足り具合/' + k] * P).sum() / max(float(P.sum()), 1)) / 12
        suff['stone'] = suff.get('stone', 0) + float((c.rec['石/暮らしの足り具合'] * P).sum() / max(float(P.sum()), 1)) / 12
        suff['food'] = suff.get('food', 0) + float((c.food_sufficiency() * P).sum() / max(float(P.sum()), 1)) / 12
    feed = (got - rot) / PER_HEAD
    can, rw, rv = e.stone.inflow_ratio(); pm = float(can.sum()) * 12; pt = float((can * rw).sum()) * 12
    return {'世界の養える人数(億人)': round(feed / 1e8, 4), '世界の人(億人)': round(float(P.sum()) / 1e8, 4),
            '魔導石の1年の産出(集める上限の前)': {'トン(万)': round(pt / 1e4, 2), '魔力(億)': round(pm / 1e8, 1)},
            '足り具合(人の重み・1年の平均)': {RES_JP.get(k, {'stone': '暮らしの魔導石', 'food': '食糧'}.get(k, k)): round(v, 3) for k, v in suff.items()},
            '兵の装備': round(float((c.equip_ratio() * c.soldiers).sum() / max(float(c.soldiers.sum()), 1e-9)), 3)}


def main(d):
    """世界を作った後に1回だけ回す: 時間ゼロの釣り合わせをして、econ/ledger_t0.npz と econ/calib.json を書く"""
    t0 = time.time(); e = Econ(d); sec = round(time.time() - t0, 1); out = e.save_t0()
    s = t0_summary(e); e.calib['時間ゼロの確かめ'] = s; e.save_t0()
    print(json.dumps({'書いた': [os.path.relpath(os.path.join(out, f), d) for f in ('ledger_t0.npz', 'calib.json')], '釣り合わせの秒': sec, **s}, ensure_ascii=False, default=float))


if __name__ == '__main__':
    main(sys.argv[1])
