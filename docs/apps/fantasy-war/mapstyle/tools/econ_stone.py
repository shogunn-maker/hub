# 経済の層 6段目: 魔導石(経済の層の詳細設計 第2版 3章・作る順の6段目。魔導石の定義 madoseki_spec.html 2〜6章)
# econ_sim.py の帳簿に、区画ごとの魔導石の3つの数(魔力・重さ・価値)と、魔導兵器・魔導船(決め打ちの表の仮の2行)を足す。
# 考え方(数式なし。数値はすべて Claude の判断の仮の値で、8段目の釣り合わせと国と戦の層で見直す):
#  ・段: 1つの石は大きさ・純度・レベルの3つの段(1〜10)を持つ。どれか1段下がるごとに魔力と値打ちが1.15分の1(定義)。
#    1トンあたりの魔力は純度とレベルで決まり、大きさは石1個の重さ(=数)と珍しさにだけ効く(判断: 定義の「1トンあたり120万魔力」を、大きさに依らない濃さとして読む)。
#  ・出どころは2つ(定義 3章):
#    魔物から=毎月、魔物の計算(magic_dyn.py)の口 monsters_month() の「狩りで減った数」に、1体あたりの石の重さを掛ける。だまりのある区画に入る。
#      段の真ん中: 大きさとレベルは魔物の強さで決まる(弱3・中5・強7)・純度は4。
#    土地から=資源の窓口の魔導石の向き(巣は征服するまで0)×そのマスの人の数×1人あたりの量。段の真ん中: 純度とレベル=産地の素の段の真ん中(2〜8)・大きさは世界で1つ(4)。
#    段は真ん中のまわりにガウスの広がり(どの軸も幅1.5)で散らす(ふつうの物はガウス 12-17)。
#  ・世界の1年の産出が重さ30万トン・魔力3600億(1トンあたり120万・12-21 ユーザー)になるように、時間ゼロで1人あたりの量・1体あたりの重さ・濃さの係数を合わせる。
#    魔物と土地の割合は半分ずつ(判断)。
#  ・値段: 段の低い石は魔力どおりの値(エネルギー価値)、段が高いほど珍しさが上乗せされ、10・10・10は魔力の値の8倍を超える(定義 5章「エネルギー価値よりも希少価値」)。
#    魔力1あたりのエネルギーの値は、世界の1年の産出の値が世界の1年の食べ物の2%になる穀物の量(判断)。
#  ・名のある石: 3つの段がすべて9以上の石は帳簿に入れず、1つずつ一覧に持つ(名前・3つの段・ある区画)。
#  ・使う: 暮らしの魔道具(灯り・火・水)が人の数に比例して使い(世界の産出の6割)、魔導砲と魔導船が動かすたびに使う(4割)。使い切った石は消える(定義)。
#    燃料には安い石から使う(定義 6章): 安い石は濃さが薄い(魔力のわりに重い)ので、使った魔力1あたりの重さは帳簿の平均の2倍、値は帳簿の平均の半分として減らす。
#    だから値の高い石ほど残り、帳簿の魔力1あたりの値は、入ってくる石の平均より高くなる(石が富として残る)。
#  ・魔導砲・魔導船(決め打ちの表の仮の2行・国と戦の側の表ができたら置き換える): 時間ゼロで兵2000人に魔導砲1門・兵5000人に魔導船1隻を区画ごとに持つ。
#    約20年で傷み、領主が兵の数に見合う数を、職人と鉄・木材と魔導石(心臓の石)があれば作って買い直す。石が無ければ動かない(magic_fuel の足り具合)。
#  ・交易の前は、使い道の無い区画で石が積み上がらないよう、集める量を在庫=使う量の6か月分まで満たす分にとどめる(資源と同じ・定常のため)。
import numpy as np

LV_STEP = 1.15                                # 1段ごとの倍率(定義)
TOP_MANA = 1.0e7                              # 10・10・10 の石1個の魔力(定義)
SPREAD = 1.5                                  # 段の散らばり(ガウスの幅)
MON_CENTER = {'弱': 3.0, '中': 5.0, '強': 7.0}  # 魔物の石の大きさとレベルの段の真ん中
MON_PURITY = 4.0                              # 魔物の石の純度の真ん中
LAND_SIZE = 4.0                               # 土地の石の大きさの段の真ん中(世界で1つ)
WORLD_TONS, WORLD_MANA = 3.0e5, 3.6e11        # 世界の1年の産出(12-21 ユーザー: 30万トン・3600億魔力)
MON_SHARE = 0.5                               # 時間ゼロの産出のうち魔物からの割合
VALUE_SHARE = 0.02                            # 世界の1年の産出の値=世界の1年の食べ物の2%
RARE = 0.05                                   # 珍しさの上乗せの強さ(段の合計30で魔力の値の約8.4倍)
HOME_SHARE = 0.6                              # 時間ゼロの使う量のうち暮らしの魔道具の割合(残りは魔導砲と魔導船が半分ずつ)
BURN_W, BURN_V = 2.0, 0.5                     # 燃やす石の魔力1あたりの重さと値(帳簿の平均に対して)
CANNON_PER_SOLDIER, SHIP_PER_SOLDIER = 1 / 2000, 1 / 5000
MACHINE_LIFE_M = 240                          # 魔導砲と魔導船は約20年で傷む
CANNON = dict(iron=2.0, wood=1.0, mana=5.0e5, price=50.0, labor=20.0)        # 1門の材料(トン・魔力)・値(穀物トン)・職人の手間(武器1組を1とした数)
SHIP = dict(iron=20.0, wood=300.0, mana=5.0e6, price=1000.0, labor=200.0)    # 1隻
MACHINE_SHARE = 0.1                           # 領主が魔導砲と魔導船に回せる上限(使う分の1割)
STONE_CAP = 6                                 # 在庫を使う量のこの月数分まで満たす分だけ集める


def _axis_weights(center):                    # 段1〜10の重み(真ん中のまわりのガウス)
    k = np.arange(1, 11, dtype=np.float64); w = np.exp(-0.5 * ((k - center) / SPREAD) ** 2); return w / w.sum()


def mix(size_c, pur_c, lv_c):
    """段の真ん中から、その出どころの石の混ざり方の平均を出す。戻り: (魔力の濃さの係数, 魔力1あたりの値の倍率, 名のある石の割合(石の数で))
    濃さの係数=純度とレベルで決まる 1.15^-(20-純度-レベル) の平均(1トンあたりの魔力に比例)"""
    ws, wp, wl = _axis_weights(size_c), _axis_weights(pur_c), _axis_weights(lv_c)
    k = np.arange(1, 11, dtype=np.float64)
    dens = np.outer(wp, wl) * LV_STEP ** -(20 - k[:, None] - k[None, :])                 # 純度×レベルごとの濃さ
    d_mean = dens.sum()
    G = k[:, None, None] + k[None, :, None] + k[None, None, :]
    prem = 1 + RARE * np.exp((G - 15) / 3.0)                                            # 段の合計ごとの値の倍率(魔力1あたり)
    mana_w = ws[:, None, None] * np.outer(wp, wl)[None] * (LV_STEP ** -(30 - G))         # 石の数の重み×石1個の魔力
    v_mult = float((mana_w * prem).sum() / mana_w.sum())
    named = float((ws[8:].sum()) * (wp[8:].sum()) * (wl[8:].sum()))
    return float(d_mean), v_mult, named


class Stone:
    """区画の帳簿の魔導石の部分。econ_sim.Econ が持ち、毎月 take/make/use から呼ぶ"""
    def __init__(self, econ, magic=None):
        e = self.e = econ; self.shape = e.shape
        self.magic = magic                                                                  # magic_dyn.MagicDyn(毎月動かす時)。None なら時間ゼロの狩りの量のまま(試験で揺らぎを止める時)
        self._md = magic if magic is not None else self._calm_magic()
        md = self._md
        B = 4
        self.pool_block = (np.clip(md.pool_rc[0] // B, 0, self.shape[0] - 1), np.clip(md.pool_rc[1] // B, 0, self.shape[1] - 1))
        tiers = [p['tier'] for p in md.pools]
        self.mon_mix = [mix(MON_CENTER[t], MON_PURITY, MON_CENTER[t]) for t in tiers]       # だまりごと
        # 土地: 区画ごとの段の真ん中(向き×人の重みでならす)
        from econ_sim import coarse
        ppl = e.pw.now(); pot_cell = e.rt.now('stone') * ppl
        lv = e.rt.stone_grade()
        self.land_pot = coarse(pot_cell)
        lv_b = np.where(self.land_pot > 0, coarse(pot_cell * lv) / np.maximum(self.land_pot, 1e-12), 0)
        table = {round(c, 1): mix(LAND_SIZE, c, c) for c in np.round(np.arange(1.0, 10.01, 0.1), 1)}
        key = np.round(np.clip(lv_b, 1, 10), 1)
        self.land_dens = np.vectorize(lambda c: table[round(float(c), 1)][0])(key)
        self.land_vm = np.vectorize(lambda c: table[round(float(c), 1)][1])(key)
        self.land_named = np.vectorize(lambda c: table[round(float(c), 1)][2])(key)
        self.calibrate()

    def _calm_magic(self):
        import magic_dyn as MD
        return MD.MagicDyn(self.e.dir, 1)

    def hunted_now(self):                     # その月の、だまりごとの狩りで減った数(揺らぎを止める時は、魔力の倍率1の時の数)
        if self.magic is not None: return self.magic.monsters_month()['hunted']
        import magic_dyn as MD
        md = self._md; return md.K0 * MD.HUNT_CUT_M * md.hunt()

    def calibrate(self):
        e = self.e; P = e.P
        hunted = self.hunted_now()
        d_mon = np.array([m[0] for m in self.mon_mix]) if len(self.mon_mix) else np.zeros(0)
        # 重さ: 魔物=狩った数×1体あたりの重さ・土地=向き×人×1人あたり。どちらも世界で半分ずつ
        self.t_per_monster = WORLD_TONS * MON_SHARE / 12 / max(float(hunted.sum()), 1e-12)
        self.t_per_land = WORLD_TONS * (1 - MON_SHARE) / 12 / max(float(self.land_pot.sum()), 1e-12)
        mon_t = hunted * self.t_per_monster; land_t = self.land_pot * self.t_per_land
        # 濃さの係数: 世界の1年の魔力が3600億になるように
        raw = float((mon_t * d_mon).sum() + (land_t * self.land_dens).sum())
        self.dens_k = WORLD_MANA / 12 / max(raw, 1e-12)
        food_y = float((P * 0.25).sum()); self.p_energy = VALUE_SHARE * food_y / WORLD_MANA   # 魔力1あたりのエネルギーの値(穀物トン)
        # 時間ゼロの使う量(世界の産出と同じ): 暮らし6割・魔導砲と魔導船2割ずつ
        sol = e.soldiers if e.soldiers.sum() > 0 else 0.0075 * P
        self.cannons = sol * CANNON_PER_SOLDIER; self.ships = sol * SHIP_PER_SOLDIER
        self.home_per_person_m = WORLD_MANA * HOME_SHARE / 12 / max(float(P.sum()), 1e-12)
        self.cannon_fuel_m = WORLD_MANA * (1 - HOME_SHARE) / 2 / 12 / max(float(self.cannons.sum()), 1e-12)
        self.ship_fuel_m = WORLD_MANA * (1 - HOME_SHARE) / 2 / 12 / max(float(self.ships.sum()), 1e-12)
        self.need_m = self.home_per_person_m * P + self.cannons * self.cannon_fuel_m + self.ships * self.ship_fuel_m
        self.named = []; self._named_acc = np.zeros(self.shape)
        self.snap(self.need_m)
        e.calib['魔導石'] = {'魔物1体あたりの石(トン)': float('%.3g' % self.t_per_monster), '土地の1人あたり(トン/月・向き1)': float('%.3g' % self.t_per_land),
                           '濃さの係数': float('%.4g' % self.dens_k), '魔力1あたりのエネルギーの値(穀物トン)': float('%.3g' % self.p_energy),
                           '暮らしの魔道具(1人1か月の魔力)': round(self.home_per_person_m, 1), '魔導砲1門の燃料(1か月の魔力)': float('%.3g' % self.cannon_fuel_m),
                           '魔導船1隻の燃料(1か月の魔力)': float('%.3g' % self.ship_fuel_m), '時間ゼロの魔導砲・魔導船': [round(float(self.cannons.sum()), 1), round(float(self.ships.sum()), 1)]}

    def clone(self, e2):
        import copy
        c = copy.copy(self); c.e = e2
        for k in ('M', 'W', 'V', 'cannons', 'ships', 'need_m', '_named_acc'): setattr(c, k, getattr(self, k).copy())
        c.named = list(self.named); return c

    # ---- 毎月 ----
    def take(self, rec):                      # 魔物から・土地から入る(在庫を使う量の6か月分まで満たす分だけ集める)
        if self.magic is not None and len(self.magic.pools): pass                         # magic.step(month) は econ_sim.step が先に呼ぶ
        T, Mn, Vn, Nm = self._inflow()
        room = np.clip(self.e.need_eff('stone') * (STONE_CAP + 1) - self.M, 0, None)        # 集める上限(在庫を、使う量+売れた量の6か月分まで)
        f = np.where(Mn > 0, np.minimum(1.0, room / np.maximum(Mn, 1e-12)), 0.0)
        T, Mn, Vn, Nm = T * f, Mn * f, Vn * f, Nm * f
        self.M = self.M + Mn; self.W = self.W + T; self.V = self.V + Vn
        rec['石/入った魔力'] = Mn; rec['石/入った重さ'] = T; rec['石/入った値'] = Vn
        self._named_acc += Nm
        for r, c in zip(*np.nonzero(self._named_acc >= 1)):                                 # 名のある石: 見込みが1個分たまるごとに一覧へ
            n = int(self._named_acc[r, c]); self._named_acc[r, c] -= n
            for _ in range(n): self.named.append(dict(番号=len(self.named), 区画=[int(r), int(c)], 段=[9, 9, 9]))

    def _inflow(self):                        # その月に入ってくる石(集める上限の前): 重さ・魔力・値・名のある石の見込み
        key = (self.t_per_monster, self.t_per_land, self.dens_k, self.p_energy)
        hunted = self.hunted_now()
        c = self.__dict__.get('_inflow_c')
        if self.magic is None and c is not None and c[0] == key: return c[1]                  # 魔物の揺らぎが無い時は毎月同じなので、1度だけ数えて使い回す(速さ・12-22)
        T = np.zeros(self.shape); Mn = np.zeros(self.shape); Vn = np.zeros(self.shape); Nm = np.zeros(self.shape)
        if len(hunted):
            t = hunted * self.t_per_monster; d = np.array([m[0] for m in self.mon_mix]); vm = np.array([m[1] for m in self.mon_mix]); nm = np.array([m[2] for m in self.mon_mix])
            mana = t * d * self.dens_k
            np.add.at(T, self.pool_block, t); np.add.at(Mn, self.pool_block, mana); np.add.at(Vn, self.pool_block, mana * vm * self.p_energy)
            np.add.at(Nm, self.pool_block, mana / TOP_MANA * nm * 3)                         # 名のある石の見込みの数(大まかに: 魔力を最高の石の数に換えて割合を掛ける)
        tl = self.land_pot * self.t_per_land * self.e.live; ml = tl * self.land_dens * self.dens_k
        r = (T + tl, Mn + ml, Vn + ml * self.land_vm * self.p_energy, Nm + ml / TOP_MANA * self.land_named * 3)
        if self.magic is None: self._inflow_c = (key, r)
        return r

    def burn(self, need, rec, tag):           # 燃料として使う(安い石から): 使えた魔力を返す
        u = np.minimum(self.M, need)
        frac = np.where(self.M > 0, u / np.maximum(self.M, 1e-12), 0.0)
        dw = np.minimum(self.W, self.W * frac * BURN_W); dv = np.minimum(self.V, self.V * frac * BURN_V)
        self.M = self.M - u; self.W = self.W - dw; self.V = self.V - dv
        rec['石/使った魔力/' + tag] = u; rec['石/使った重さ/' + tag] = dw; rec['石/使った値/' + tag] = dv
        return u

    def make(self, rec, spend, smiths_left):  # 魔導砲・魔導船を傷んだ分と足りない分だけ作る(職人・鉄・木材・心臓の石・領主の払い)
        e = self.e; out = {}
        for name, spec, cur, per in (('魔導砲', CANNON, self.cannons, CANNON_PER_SOLDIER), ('魔導船', SHIP, self.ships, SHIP_PER_SOLDIER)):
            want = np.maximum(e.soldiers * per - cur, 0) + cur / MACHINE_LIFE_M
            hand = np.minimum(np.maximum(smiths_left, 0) / spec['labor'], spend * MACHINE_SHARE / 2 / spec['price'])   # 職人の手と領主の払いで作れる数
            wish = np.maximum(np.minimum(want, hand), 0)                                                 # 材料さえあれば作る数
            rec['望み/' + name] = wish
            cap = np.maximum(np.minimum(np.minimum(np.minimum(hand, e.res['iron'] / spec['iron']), e.res['wood'] / spec['wood']), self.M / spec['mana']), 0)   # 材料も入れた、この月に作れる上限
            n = np.minimum(wish, cap); rec['作れる上限/' + name] = cap
            e.res['iron'] = e.res['iron'] - n * spec['iron']; e.res['wood'] = e.res['wood'] - n * spec['wood']
            self.burn(n * spec['mana'], rec, '心臓/' + name)
            smiths_left = smiths_left - n * spec['labor']
            rec['作った/' + name] = n; rec['材料の鉄/' + name] = n * spec['iron']; rec['材料の木材/' + name] = n * spec['wood']
            out[name] = n
        self.cannons = self.cannons + out['魔導砲']; self.ships = self.ships + out['魔導船']

    def use(self, rec):                       # 暮らしの魔道具と、魔導砲・魔導船の燃料。機械は傷む
        P = self.e.P
        h = self.home_per_person_m * P; uh = self.burn(h, rec, '暮らし')
        f = self.cannons * self.cannon_fuel_m + self.ships * self.ship_fuel_m; uf = self.burn(f, rec, '燃料')
        rec['石/要る魔力'] = h + f         # 時間ゼロのそろえが読む。機械は作った後・傷む前の数で動くので、月の終わりの数から出すと約0.4%少なく見積もり、入る量が使う量にぎりぎりの区画の在庫が減り続けた(12-29)
        rec['石/暮らしの足り具合'] = np.where(h > 0, uh / np.maximum(h, 1e-12), 1.0)
        rec['石/燃料の足り具合'] = np.where(f > 0, uf / np.maximum(f, 1e-12), 1.0)
        cl, sl = self.cannons / MACHINE_LIFE_M, self.ships / MACHINE_LIFE_M
        self.cannons = self.cannons - cl; self.ships = self.ships - sl; rec['傷んだ/魔導砲'] = cl; rec['傷んだ/魔導船'] = sl

    # ---- 口 ----
    def magic_fuel(self):                     # 国と戦へ: 魔導砲と魔導船に使える魔力(区画の在庫)と、その月の燃料の足り具合
        return self.M

    def inflow_ratio(self):                   # 区画ごとに、入ってくる石の魔力1あたりの重さと値(集める上限を掛ける前)
        e = self.e; hunted = self.hunted_now(); Mn = np.zeros(self.shape); T = np.zeros(self.shape); Vn = np.zeros(self.shape)
        if len(hunted):
            t = hunted * self.t_per_monster; d = np.array([m[0] for m in self.mon_mix]); vm = np.array([m[1] for m in self.mon_mix])
            np.add.at(T, self.pool_block, t); np.add.at(Mn, self.pool_block, t * d * self.dens_k); np.add.at(Vn, self.pool_block, t * d * self.dens_k * vm * self.p_energy)
        tl = self.land_pot * self.t_per_land * e.live; ml = tl * self.land_dens * self.dens_k
        T = T + tl; Mn = Mn + ml; Vn = Vn + ml * self.land_vm * self.p_energy
        return Mn, np.where(Mn > 0, T / np.maximum(Mn, 1e-12), 1 / (WORLD_MANA / WORLD_TONS)), np.where(Mn > 0, Vn / np.maximum(Mn, 1e-12), self.p_energy)

    def snap(self, need):                     # 時間ゼロの在庫をそろえる(資源と同じ考え): 集められる量が使う量に足りる区画は6か月分・足りない区画は0
        self.need_m = need                    # 在庫の重さと値は、入ってくる石の割合に「安い石から使う」分を掛けた釣り合いの割合にする
        can, rw, rv = self.inflow_ratio()
        if getattr(self.e, 'flow', None) is None: M = np.where(can >= need * (1 - 1e-9), need * STONE_CAP, 0.0)
        else: M = self.e.flow.start_stock(need, self.e.need_eff('stone'), STONE_CAP, can)   # 交易のある時(econ_flow.start_stock の説明)
        self.M = M; self.W = M * rw / BURN_W; self.V = M * rv / BURN_V
