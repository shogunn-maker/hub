# 経済の層 7段目: 流れる(交易と目減り)と物価(経済の層の詳細設計 第3版 5章・作る順の7段目。仕様書 論点9)
# econ_sim.py の ⑦流れる・⑧物価 の中身。
# 考え方(数式なし。数値はすべて Claude の判断の仮の値で、8段目の釣り合わせで見直す):
#  ・区画どうしの経路と近さは、交通網の窓口 traffic.py の block_graph('徒歩と舟', 4, 月) をそのまま使う(12-21 ユーザー「交通網シュミレーターは簡易な道や航路シュミレーターだよ」)。
#    人のいない海(近海)・湖・川の区画も通り道になる。舟の通れる月が変わるので、12か月分のグラフを始めに読んで使い回す(第2版 ⑧)。
#    つながりの無い区画(深い海など)は計算から外し、つながる区画だけの配列で回す(速さのため)。
#  ・商人を一人ずつは動かさない。物の足り具合(在庫が使う量の何か月分か)の差が、運ぶ目減りを越えて大きい時だけ、多い方から少ない方へ、
#    差を詰める量の一部が動く。差が小さくなったら止まる。運び方は3つの層(第3版で足した。理由は詳細設計 13章 段7):
#     1. 遠くを運ぶ層: 4×4区画(約460km四方)の「まとまり」どうしが、1か月に数回、隣のまとまりとやり取りする(隊商・船の遠い交易)。
#        まとまりは「つながりのかたまり」でも分ける(海を越えて荷が飛ばないように)。まとまりの数は区画の約10分の1なので軽い。
#     2. まとまりの中の市場: 足り具合がまとまりの平均より高い区画が売り、低い区画が買う(まとまりの中の道のりの目減りつき)。
#     3. 隣の区画どうし: まとまりの境をまたぐ隣どうしが、1か月に1回やり取りして境をならす。
#    (初めは3だけで作ったが、大きな産地の荷が人の少ない区画を1つずつ渡る間に詰まり、産地の力の半分が使われず、交易が産地の1〜2区画先までしか届かなかった)
#  ・目減り: 隣へ1区画進むごとに「残る割合」(運ぶ物ごとの表)を、交通網の近さ(ふつうの陸の1区画=1)で重ねる。まとまりどうしは真ん中どうしの道のりの目安で重ねる。
#    目減りした分は消えず、運んだ商人と護衛の冒険者の取り分として、両端(市場では、まとまりの区画)の倉に入る(運賃)。だから世界の合計は増えも減りもしない。
#  ・流れの物差し: 資源と魔導石は掘る量と同じ econ_sim.need_eff(区画の使う量と、世界の中くらいの0.2倍の大きい方)。食糧と武器は区画の量と世界の中くらいの大きい方。
#    人のいない通り道や人の少ない区画も「通過中の荷」を持って通す。
#  ・物価(論点9・12-08 決定「物価=人口あたりの食べ物と運ぶ費用」): 物ごとに、足り具合が半年分の時を1として、少ないほど高く多いほど安い。
#    運ぶ費用は、流れで差が目減り分までしか縮まないことで物価の差に残る。
#  ・掘る量への効き: 流れで在庫が減った分を、5段目の決まり(在庫を物差しの6か月分まで満たす)が掘って満たす。物差しは流れと掘る量で同じ1つ
#    (econ_sim.need_eff)。外へ出た量のならしは記録(交易の量)にだけ使う。
import numpy as np

KEEP = {'food': 0.97, 'iron': 0.98, 'wood': 0.96, 'salt': 0.98, 'weapons': 0.99, 'stone': 0.995}   # 1区画(約115km)で残る割合: 木材は重くかさばる・魔導石は軽く値が高い
SUBSTEPS = 1                                  # 1か月に、まとまりの境をまたぐ隣どうしがやり取りする回数
SHARE = 0.8                                   # 1回に、差を詰める量のうち動く割合の元。つながりの数(隣の数の多い方)で割る:
                                              # 隣がみな一度に同じ区画へ送っても、受け手が送り手より多くなって送り返す「行き過ぎ」が起きないように(行き過ぎると在庫がいつまでも揺れる)
MIN_GAP = 0.05                                # 足り具合の差がこれ(月)より小さい時は動かない(わずかな差で行き来しないため)
SEND_MAX = 0.5                                # 1回に、在庫のうち外へ出せる上限
EMA = 1 / 12                                  # 外へ出た量をならす速さ(約1年)
REGION = 4                                    # 遠くを運ぶ層: 4×4区画(約460km四方)のまとまり
MARKET = 0.5                                  # まとまりの中の市場: 1か月に、平均との差のうち動く割合
REG_SUBSTEPS = 6                              # 1か月に、まとまりどうしでやり取りする回数
REG_SHARE = 1.0                               # まとまりどうしの1回に動く割合の元(つながりの数で割る)。1までなら、隣がみな一度に送っても受け手が送り手を越えない
                                              # (12-22 速さのため: 8回×0.8 を 6回×1.0 にして、運べる量をほぼ保ったまま回数を減らした)
GOODS = ('food', 'iron', 'wood', 'salt', 'weapons', 'stone')


class Flow:
    def __init__(self, econ, traffic=None, mode='徒歩と舟'):
        e = self.e = econ; self.shape = e.shape; h, w = self.shape; self.n = n = h * w
        if traffic is None:
            import traffic as TR
            traffic = TR.load(e.dir)
        raw = []
        for m in range(12):                                                                   # 月ごとのグラフ(つながりと近さ)を1度だけ読む
            g = traffic.block_graph(mode, 4, m).tocoo()
            raw.append((g.row.astype(np.int64), g.col.astype(np.int64), np.asarray(g.data, dtype=np.float64)))
        R = np.concatenate([x[0] for x in raw]); C = np.concatenate([x[1] for x in raw])
        on = (np.bincount(R, minlength=n) + np.bincount(C, minlength=n)) > 0
        self.on_graph = on.reshape(self.shape)
        self.idx = np.flatnonzero(on); self.m = m_ = len(self.idx)                            # つながる区画だけの番号(0〜m-1)
        pos = np.full(n, -1, np.int64); pos[self.idx] = np.arange(m_)
        lab = np.arange(m_); Rc, Cc = pos[R], pos[C]                                          # つながりのかたまり(どこかの月に舟か徒歩で行き来できる区画の集まり)に番号を付ける
        while True:                                                                           # (隣どうしで小さい方の番号を写すのを、変わらなくなるまで繰り返す)
            mm = np.minimum(lab[Rc], lab[Cc]); new = lab.copy(); np.minimum.at(new, Rc, mm); np.minimum.at(new, Cc, mm); new = new[new]
            if (new == lab).all(): break
            lab = new
        self.comp_c = lab; comp = np.full(n, -1, np.int64); comp[self.idx] = self.idx[lab]; self.comp = comp.reshape(self.shape)
        rr, cc = np.divmod(self.idx, w); wc = -(-w // REGION)                                 # まとまり: 4×4のます目 × つながりのかたまり
        key = ((rr // REGION) * wc + (cc // REGION)).astype(np.int64) * n + lab
        u, self.reg = np.unique(key, return_inverse=True); self.nreg = nr = len(u)
        self.edges = []; self.redges = []; self.rin = []
        for r_, c_, wt in raw:
            a, b = pos[r_], pos[c_]; ra_, rb_ = self.reg[a], self.reg[b]
            x = ra_ != rb_                                                                    # 3. 隣どうしの層: まとまりの境をまたぐつながりだけ(まとまりの中は市場がならす)
            ea, eb, ew = a[x], b[x], wt[x]
            deg = np.bincount(ea, minlength=m_) + np.bincount(eb, minlength=m_)
            self.edges.append((ea, eb, {k: np.power(v, ew) for k, v in KEEP.items()}, SHARE / np.maximum(np.maximum(deg[ea], deg[eb]), 1)))
            lo, hi = np.minimum(ra_[x], rb_[x]), np.maximum(ra_[x], rb_[x]); k = lo * nr + hi   # 1. まとまりどうしのつながり: 近さ = 4 × 境をまたぐつながりの近さの平均
            uk, iv = np.unique(k, return_inverse=True)
            dist = REGION * np.bincount(iv, ew) / np.maximum(np.bincount(iv), 1)
            ra, rb = uk // nr, uk % nr
            rdeg = np.bincount(ra, minlength=nr) + np.bincount(rb, minlength=nr)
            self.redges.append((ra, rb, {g: np.power(v, dist) for g, v in KEEP.items()}, REG_SHARE / np.maximum(np.maximum(rdeg[ra], rdeg[rb]), 1)))
            i_ = ~x                                                                           # 2. 市場の目減り: 中の道のりの目安 = まとまりの幅の半分 × 中のつながりの近さの平均
            wi = np.bincount(ra_[i_], wt[i_], nr) / np.maximum(np.bincount(ra_[i_], minlength=nr), 1)
            wi = np.where(wi > 0, wi, 1.0) * REGION / 2
            self.rin.append({g: np.power(v, wi) for g, v in KEEP.items()})
        self.export = {k: np.zeros(self.shape) for k in GOODS}
        self.volume = np.zeros(self.shape)

    def start_stock(self, own, measure, cap, can):
        """時間ゼロの在庫(資源と魔導石): 人のいる区画は自分の使う量の cap か月分、通り道は0から始め、交易の空回しで満たす(12-23 直した)。
        前は産地とつながる区画を物差し(下限つき)の cap か月分から始めていたが、使う量の小さな区画が使う量の何十か月分も持って始まり、
        産地から遠く交易で少し足りない区画(本物の世界の北の果ての140区画)では、その在庫を何十年もかけて取り崩し続けた(統合の側の40年の確かめ)。
        自分の使う量から始めると、足りない区画はすぐ釣り合いの在庫に着き、満ちる区画は遠くを運ぶ層が数年で満たす"""
        return own * cap * self.e.live

    def clone(self, e2):
        import copy
        c = copy.copy(self); c.e = e2; c.export = {k: v.copy() for k, v in self.export.items()}; c.volume = self.volume.copy(); return c

    def _goods(self):                          # 流す物: (名前, 在庫, 在庫を入れる, 使う量の物差し)
        e = self.e; st = e.stone
        def setter(name):
            def f(v):
                if name == 'food': e.stock = v
                elif name == 'weapons': e.weapons = v
                elif name != 'stone': e.res[name] = v                                          # 魔導石は step の中で魔力・重さ・値を一緒に入れる
            return f
        need_food = e.P * 0.25 / 12
        return [('food', e.stock, setter('food'), need_food),
                ('iron', e.res['iron'], setter('iron'), e.need_eff('iron')),                    # 資源と魔導石の物差しは、掘る量と同じ econ_sim.need_eff
                ('wood', e.res['wood'], setter('wood'), e.need_eff('wood')),
                ('salt', e.res['salt'], setter('salt'), e.need_eff('salt')),
                ('weapons', e.weapons, setter('weapons'), np.maximum(e.soldiers, 0) / 6),        # 武器は「兵の数」を半年分とみなす物差し(足り具合=武器÷兵×6)
                ('stone', st.M, setter('stone'), e.need_eff('stone'))]

    # ---- 1. 遠くを運ぶ層 ----
    def _region(self, name, s, nd, W_, V_, rvol):
        """まとまりごとに在庫と物差しを足し、隣のまとまりと REG_SUBSTEPS 回やり取りする。まとまりの出入りの差だけを区画へ割り振る
        (出す分は区画の在庫に同じ割合、入る分は物差しに比例。足り具合の差は次の市場がならす)。目減りは運賃として両端のまとまりへ半分ずつ"""
        R = self.reg; nr = self.nreg; mo = self.e.month % 12
        S0 = np.bincount(R, s, nr); N = np.maximum(np.bincount(R, nd, nr), 1e-12)
        ra, rb, keep, share = self.redges[mo]; kp = keep[name]; st_ = name == 'stone'
        if st_: Wg = np.bincount(R, W_, nr); Vg = np.bincount(R, V_, nr)
        S = S0.copy(); qa = np.zeros(len(ra))
        Na, Nb = N[ra], N[rb]; coef = share / (kp * (1 / Na + 1 / Nb))                       # 差を詰める量の係数(向きに依らないので先に数える)
        for _ in range(REG_SUBSTEPS):
            X = S / N; Xa, Xb = X[ra], X[rb]; up = Xa >= Xb; hi = np.where(up, ra, rb); lo = np.where(up, rb, ra)
            q = coef * np.maximum(kp * np.where(up, Xa, Xb) - np.where(up, Xb, Xa) - MIN_GAP, 0.0)
            out = np.bincount(hi, q, nr); sc = np.where(out > SEND_MAX * S, SEND_MAX * S / np.maximum(out, 1e-12), 1.0); q = q * sc[hi]; out = out * sc
            fee = q * (1 - kp); got = q * kp + fee / 2
            inn = np.bincount(lo, got, nr) + np.bincount(hi, fee / 2, nr)
            if st_:                                                                           # 魔導石の重さと値は、送り手のまとまりの割合で一緒に動く
                rw = np.where(S > 0, Wg / np.maximum(S, 1e-300), 0); rv = np.where(S > 0, Vg / np.maximum(S, 1e-300), 0)
                Wg = Wg - np.bincount(hi, q * rw[hi], nr) + np.bincount(lo, got * rw[hi], nr) + np.bincount(hi, fee / 2 * rw[hi], nr)
                Vg = Vg - np.bincount(hi, q * rv[hi], nr) + np.bincount(lo, got * rv[hi], nr) + np.bincount(hi, fee / 2 * rv[hi], nr)
            S = S - out + inn
            qa += q / np.where(up, Na, Nb)
        rvol += np.bincount(ra, qa, nr) + np.bincount(rb, qa, nr)                             # 交易の量(まとまりの両端に・月に1度だけ数える)
        net_in = S - S0                                                                       # 通り過ぎた荷は区画に触れない
        fo = np.where(S0 > 0, np.maximum(-net_in, 0) / np.maximum(S0, 1e-300), 0.0)[R]
        wn = nd / N[R]; d = np.maximum(net_in, 0)[R] * wn - s * fo
        if st_:
            W_, V_ = self._match(W_ * (1 - fo), Wg, wn), self._match(V_ * (1 - fo), Vg, wn)
        return s + d, W_, V_

    def _match(self, A, G, wn):
        """区画の重さ(値)をまとまりの合計 G にそろえる: 足りない分は区画の今の値に比例して足す(どの区画も0なら物差しに比例)。
        まとまりで魔力と重さの出入りの向きが食い違う時(魔力は出たが重さは入った等)も合計が保たれる"""
        R = self.reg; nr = self.nreg
        cur = np.bincount(R, A, nr); diff = G - cur
        wt = np.where(cur[R] > 0, A / np.maximum(cur[R], 1e-300), wn)
        return A + diff[R] * wt

    # ---- 2. まとまりの中の市場 ----
    def _market(self, name, s, nd, W_, V_):
        """足り具合がまとまりの平均より高い区画が差の MARKET の割合を売り、低い区画が差に比例して買う。
        売った荷は道のりの目減りの分だけ減って届き、目減りの分は運賃としてまとまりの区画へ物差しに比例して入る(合計は変わらない)"""
        R = self.reg; nr = self.nreg; kin = self.rin[self.e.month % 12][name]
        N = np.maximum(np.bincount(R, nd, nr), 1e-12); X = np.bincount(R, s, nr) / N
        dev = s / nd - X[R]
        sell = MARKET * np.maximum(dev - MIN_GAP, 0) * nd; want = MARKET * np.maximum(-dev - MIN_GAP, 0) * nd
        Q0 = np.bincount(R, sell, nr); Wt = np.bincount(R, want, nr)
        Q = np.minimum(Q0, Wt / np.maximum(kin, 1e-12))                                       # 買い手の欲しい分より多くは売らない
        sell = sell * np.where(Q0 > 0, Q / np.maximum(Q0, 1e-300), 0)[R]
        recv = np.where(Wt[R] > 0, (Q * kin)[R] * want / np.maximum(Wt[R], 1e-300), 0)
        feeb = (Q * (1 - kin))[R] * nd / N[R]
        if name == 'stone':                                                                   # 売った石の重さと値は、まとまりで混ざって買い手と運賃へ
            fr = np.where(s > 0, sell / np.maximum(s, 1e-300), 0)
            share_in = np.where(Q[R] > 0, (recv + feeb) / np.maximum(Q[R], 1e-300), 0)
            W_ = W_ * (1 - fr) + np.bincount(R, W_ * fr, nr)[R] * share_in; V_ = V_ * (1 - fr) + np.bincount(R, V_ * fr, nr)[R] * share_in
        return s + recv + feeb - sell, W_, V_

    # ---- 3. 隣どうし(まとまりの境) ----
    def _neighbors(self, name, s, nd, W_, V_, qsum):
        row, col, keep, share = self.edges[self.e.month % 12]; kp = keep[name]; m = self.m
        nda, ndb = nd[row], nd[col]; coef = share / (kp * (1 / nda + 1 / ndb))                # 差を詰める量の係数(向きに依らない)
        for _ in range(SUBSTEPS):
            x = s / nd; xa, xb = x[row], x[col]; up = xa >= xb; hi = np.where(up, row, col); lo = np.where(up, col, row)
            q = coef * np.maximum(kp * np.where(up, xa, xb) - np.where(up, xb, xa) - MIN_GAP, 0.0)   # 詰めるのは「目減りと動かない幅を越えた分」だけ
                                                                                              # (越えた途端に差の全部を詰めにいくと、動く・止まるが交互に起きて在庫が揺れ続ける)
            out = np.bincount(hi, q, m)
            scale = np.where(out > SEND_MAX * s, SEND_MAX * s / np.maximum(out, 1e-12), 1.0); q = q * scale[hi]
            fee = q * (1 - kp); got = q * kp + fee / 2
            d_in = np.bincount(lo, got, m) + np.bincount(hi, fee / 2, m)
            if W_ is not None:                                                                # 重さと値は送り手の割合で一緒に動く
                rw = np.where(s > 0, W_ / np.maximum(s, 1e-300), 0); rv = np.where(s > 0, V_ / np.maximum(s, 1e-300), 0)
                W_ = W_ - np.bincount(hi, q * rw[hi], m) + np.bincount(lo, got * rw[hi], m) + np.bincount(hi, fee / 2 * rw[hi], m)
                V_ = V_ - np.bincount(hi, q * rv[hi], m) + np.bincount(lo, got * rv[hi], m) + np.bincount(hi, fee / 2 * rv[hi], m)
            s = s - out * scale + d_in
            qsum += q / np.where(up, nda, ndb)                                                # 交易の量(足り具合の物差しで、どの物も同じ重みに)
        return s, W_, V_

    def step(self, rec):
        e = self.e; st = e.stone; idx = self.idx
        row, col = self.edges[e.month % 12][:2]
        qsum = np.zeros(len(row)); rvol = np.zeros(self.nreg); need_src = {'food': e.P, 'weapons': e.soldiers}
        for name, stock0, put, need in self._goods():
            full = stock0.ravel().astype(np.float64).copy(); ndf = need.ravel().astype(np.float64)
            if name in ('food', 'weapons'):                                                   # 資源と魔導石は need_eff が下限を持つ。食糧と武器はここで中くらいを下限にする
                c = self.__dict__.setdefault('_ref', {}).get(name)                            # (人と兵の配列が入れ替わった時だけ数え直す)
                if c is None or c[0] is not need_src[name]:
                    c = (need_src[name], float(np.median(ndf[ndf > 0])) if (ndf > 0).any() else 1.0); self._ref[name] = c
                ndf = np.maximum(ndf, c[1])
            nd = np.maximum(ndf[idx], 1e-12); s0 = full[idx]; s = s0.copy()                    # 物差しに下限があるので、人のいない通り道も数人しかいない区画も荷を通す
            if name == 'stone': Wf = st.W.ravel().copy(); Vf = st.V.ravel().copy(); W_, V_ = Wf[idx], Vf[idx]
            else: W_ = V_ = None
            s, W_, V_ = self._region(name, s, nd, W_, V_, rvol)                               # 1. 遠くを運ぶ層
            s, W_, V_ = self._market(name, s, nd, W_, V_)                                     # 2. まとまりの中の市場
            s, W_, V_ = self._neighbors(name, s, nd, W_, V_, qsum)                            # 3. まとまりの境の隣どうし
            full[idx] = s; net = np.zeros(self.n); net[idx] = s0 - s; net2 = net.reshape(self.shape)   # 流れた = 出た − 入った(区画ごと)
            if name == 'stone':
                Wf[idx] = W_; Vf[idx] = V_
                dW = st.W - Wf.reshape(self.shape); dV = st.V - Vf.reshape(self.shape)
                st.M = full.reshape(self.shape); st.W = Wf.reshape(self.shape); st.V = Vf.reshape(self.shape)
                rec['流れた/石/魔力'] = net2; rec['流れた/石/重さ'] = dW; rec['流れた/石/値'] = dV
            else:
                put(full.reshape(self.shape))
                rec['流れた' if name == 'food' else ('流れた/武器' if name == 'weapons' else '流れた/' + name)] = net2
            self.export[name] = self.export[name] + (np.maximum(net2, 0) - self.export[name]) * EMA
        vol = np.zeros(self.n); m = self.m
        vol[idx] = np.bincount(row, qsum, m) + np.bincount(col, qsum, m) + rvol[self.reg]
        self.volume = vol.reshape(self.shape); rec['交易の量'] = self.volume

    # ---- 物価(⑧) ----
    def price_food(self):                      # 食糧の物価(人口動態へ・毎月)
        e = self.e; need = e.P * 0.25 / 12
        return 7.0 / (1.0 + np.where(need > 0, e.stock / np.maximum(need, 1e-12), 6.0))

    def prices(self):                          # 物ごとの物価(足り具合が半年分の時を1。少ないほど高い)
        out = {}
        for name, stock, _, need in self._goods():
            x = np.where(need > 0, stock / np.maximum(need, 1e-12), 6.0)
            out[name] = 7.0 / (1.0 + x)
        return out
