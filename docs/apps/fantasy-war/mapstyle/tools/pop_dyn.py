# pop_dyn.py — 人口動態: 人口を年ごとに変動させる(項目 n-popdyn)。第1版 2026-12-23。
# ユーザー 12-23 21:40「後は人口動態シュミレーターが変化を変数に入れて人口が変動する」「これらは決して重い計算でなければならないわけではない」、
#  22:08 案(1年ごとに増える割合=ふだんの増減+出来事の分を塊ごとに掛ける)へ「作って」。
# 考え方(数式なし・数字はすべて仮):
#  ・地図を4×4マスの塊(175×350)で数える。最初の人数=人口の分布(pop_window.py・経済・気候・地形+ガウスの揺らぎ)。
#  ・塊の中の濃淡は最初の分布の形のまま。now() は塊の人数を、最初の分布の形でマスへ戻して返す(pop_window の now() と同じ読み口)。
#  ・ふだん: 養える人数(最初の分布÷0.9)に近づくほど増えにくい。空いていれば年に最大0.4%増える。
#  ・飢饉: 凶作の揺らぎ(広い地域ごと・年ごと・幅約15%・pop_test と同じ)で凶作の年(平年の85%より下)に、今年養える数を超えた人の半分が飢えて死ぬ。
#  ・魔物のスタンピード: magic_dyn(魔力の揺らぎ)で起きた所を、中心ほど強く減らす(最大35%・pop_test と同じ)。
#  ・戦争: 国(nations.npz の持ち主)の隣どうしが年3%の見込みで戦になり、毎年3割の見込みで講和。戦の間、国境の塊は人が年5%減り、
#    負けた側(人数の比でくじ)の国境はさらに3%減る。国境は動かさない(国の興亡の仕事)。
#  ・災害(気候シミュレーターが出来事を持つまでの代役): 洪水=大きな川の塊で年0.5%の見込み・人の4%減。地震=起伏の大きい塊で年0.2%の見込み・人の6%減。
#  ・人の移動・疫病・国の人気は入れない(12-09・12-10 で先送り)。
# 第2版(12-24 03:11 ユーザー「人口の増減が国の善政で変わりやすくなるよう作り直して」)。POPDYN_V=1 で第1版に戻る。
#  ・出生と死亡を分ける: 出生=ふだん年3.6%を、養える人数に余裕があるほど増やし(最大2倍)、超えるほど減らす。戦は国が増えたので1組あたり年0.6%の見込み。死亡=病気と怪我の年3.6%+出来事。
#  ・善政(国ごとに1つの値)=君主の賢さ(国の窓口 nation.py の wis)−0.5。君主は年4%の見込みで代わり、新しい君主の賢さはくじ(realm_proto.ruler と同じ)。
#    善政は、養える数(開墾・治水)を最大±50%、出生(税が軽い)を最大±15%、飢饉の死(備蓄)を最大∓40%、スタンピードの死(治安)を最大∓30% 動かす。
#  ・飢饉を弱める: 凶作の年に養える数を超えた人の15%(第1版は5割)。
#  ・治癒魔法: 病気と怪我の死を、土地の魔力に応じて5〜15%減らす(飢饉の死には効かせない)。HEAL=0 で外す。GOV=0 で善政を外す。
#  ・国と国境は国の窓口(nation.py)から読む(第1版は nations.npz)。
# 使い方: python3 -I pop_dyn.py <世界フォルダ> [年数=300] [出力フォルダ]
import sys, os, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import magic_dyn as MD
import pop_window as PW
import nation as NA
from pop_test import coarse, B, H, W, WEATHER_SD, WEATHER_RHO

GROW, FULL, FAMINE_W = 0.004, 0.9, 0.85
WAR_P, PEACE_P, WAR_LOSS, LOSE_LOSS = 0.03, 0.3, 0.05, 0.03
FLOOD_P, FLOOD_LOSS, QUAKE_P, QUAKE_LOSS = 0.005, 0.04, 0.002, 0.06
CAUSES = ['飢饉', 'スタンピード', '戦争', '洪水', '地震']
V1 = os.environ.get('POPDYN_V') == '1'
BIRTH0, DEATH0, FAM_SHARE = 0.036, 0.036, 0.15
GOV_ON, HEAL_ON = os.environ.get('GOV', '1') == '1', os.environ.get('HEAL', '1') == '1'
G_BIRTH, G_FAMINE, G_SAFE, RULER_P = 0.15, 0.4, 0.3, 0.04
WAR_P2, ROOM_K, G_K = 0.006, 2.0, 0.5                     # 第2版: 国が233に増えて隣どうしが323組になるので、1組の戦の見込みを下げる・余裕の効き

class PopDyn:
    def __init__(self, d, seed=7):
        self.rng = np.random.default_rng(seed); self.year = 0
        self.fine0 = PW.load(d).now()                                  # 最初の人口の分布(マスごと)
        self.P0 = coarse(self.fine0); self.P = self.P0.copy(); self.K = self.P0 / FULL
        self.md = MD.MagicDyn(d, seed)
        self.blob = coarse(self.md.blob.transpose(2, 0, 1), 'mean'); self.wx = np.zeros(self.blob.shape[0])
        if V1:   # 第1版: 国の原型 nations.npz(塊ごとに一番多い持ち主)
            own = np.load(os.path.join(d, 'nations.npz'))['owner'].astype(int)
            o = own[:H * B, :W * B].reshape(H, B, W, B).transpose(0, 2, 1, 3).reshape(H, W, B * B)
            self.own = np.array([np.bincount(v[v >= 0]).argmax() if (v >= 0).any() else -1 for v in o.reshape(-1, B * B)]).reshape(H, W); self.nat = []
        else:    # 国の窓口(12-21 決まり: 国が要る部品は nation.py だけを通して読む)
            N = NA.load(d); self.own = N.owner_block(); self.nat = [dict(x) for x in N.list]
        self.gov_hist = []
        mana = np.load(os.path.join(d, 'econ.npz'))['mana'].astype(np.float32)
        self.heal = (0.05 + 0.1 * np.clip(coarse(mana[None], 'mean')[0] / 2 + 0.5, 0, 1)) if (HEAL_ON and not V1) else np.zeros((H, W))
        pairs = set()
        for a, b in ((self.own[:, :-1], self.own[:, 1:]), (self.own[:-1], self.own[1:])):
            m = (a >= 0) & (b >= 0) & (a != b); pairs |= {tuple(sorted(x)) for x in zip(a[m].tolist(), b[m].tolist())}
        self.pairs = sorted(pairs); self.war = set()
        # 災害の起きやすい塊: 大きな川と、起伏の大きい所
        wt = np.load(os.path.join(d, 'climate', 'water.npz')); q = np.zeros(700 * 1400); q[wt['river_idx']] = wt['river_q_year']
        self.flood_ok = coarse((q.reshape(700, 1400) > np.percentile(wt['river_q_year'], 90))[None].astype(float), 'mean')[0] > 0
        el = np.load(os.path.join(d, 'terrain.npz'))['elev_m'].astype(np.float32)
        rel = el[:H * B, :W * B].reshape(H, B, W, B).std((1, 3)); self.quake_ok = (rel > np.percentile(rel[self.P0 > 0], 85)) & (self.P0 > 0)
        self.loss = {c: np.zeros((H, W)) for c in CAUSES}; self.events = []
    def border(self, a, b):
        m = np.zeros((H, W), bool)
        for s, t in ((np.s_[:, :-1], np.s_[:, 1:]), (np.s_[:-1], np.s_[1:])):
            x, y = self.own[s], self.own[t]; e = ((x == a) & (y == b)) | ((x == b) & (y == a)); m[s] |= e; m[t] |= e
        return m
    def gov(self):                                                     # 善政の地図(塊ごと・−1〜1)。無主は0
        if V1 or not GOV_ON or not self.nat: return np.zeros((H, W))
        g = np.array([float(np.clip(x['wis'] - 0.5, -1, 1)) for x in self.nat] + [0.0]); return g[self.own]
    def step_year(self):
        P, rng, L = self.P, self.rng, {c: np.zeros((H, W)) for c in CAUSES}
        if not V1:   # 君主の代替わり(年4%)
            import realm_proto as RP
            for x in self.nat:
                if rng.random() < RULER_P: RP.ruler(x, rng, self.year, 0.0); self.events.append([self.year, '代替わり', x.get('name', ''), round(x['wis'], 2)])
            self.gov_hist.append([round(x['wis'], 3) for x in self.nat])
        G = self.gov()
        # ふだん
        if V1: P += P * GROW * np.clip(1 - P / np.maximum(self.K, 1e-9), -1, 1); births = None
        else:
            Kg = self.K * (1 + G_K * G)                                  # 善政は養える数も動かす(開墾・治水・道。12-08「国の人気=経済力+住みやすさ」の経済力の側)
            room = np.clip(FULL - P / np.maximum(Kg, 1e-9), -0.5, 0.5)   # 釣り合いは養える数の約9割(最初の分布と同じ)
            births = P * BIRTH0 * (1 + ROOM_K * room) * (1 + G_BIRTH * G); sick = P * DEATH0 * (1 - self.heal)
            P += births - sick
        # 飢饉
        self.wx = WEATHER_RHO * self.wx + np.sqrt(1 - WEATHER_RHO ** 2) * rng.standard_normal(len(self.wx)) * WEATHER_SD
        weather = np.clip(1 + (self.blob * self.wx[:, None, None]).sum(0) / np.maximum(self.blob.sum(0), 1e-6), 0.4, 1.6)
        share = 0.5 if V1 else FAM_SHARE * np.clip(1 - G_FAMINE * G, 0.2, 2)
        L['飢饉'] = np.where(weather < FAMINE_W, np.maximum(P - self.K * weather, 0) * share, 0)   # 凶作の年(収穫が平年の85%より下)だけを飢饉とする
        # スタンピード(月ごとの魔力の揺らぎを1年分)
        safe = 1 if V1 else np.clip(1 - G_SAFE * G, 0.2, 2)
        for m in range(12):
            _, hit, press = self.md.step(m)
            for i in hit:
                ev = self.md.event(i, press[i]); dm = coarse(self.md.damage(ev)[None], 'mean')[0]; L['スタンピード'] += P * MD.LOSS_MAX * dm * safe
                self.events.append([self.year, 'スタンピード', ev['row'], ev['col']])
        # 戦争
        for pr in self.pairs:
            if pr in self.war:
                if rng.random() < PEACE_P: self.war.discard(pr); continue
            elif rng.random() < (WAR_P if V1 else WAR_P2): self.war.add(pr); self.events.append([self.year, '戦争の始まり', pr[0], pr[1]])
            else: continue
            bd = self.border(*pr); pa, pb = P[self.own == pr[0]].sum(), P[self.own == pr[1]].sum()
            loser = pr[1] if rng.random() < pa / max(pa + pb, 1) else pr[0]
            L['戦争'] += P * bd * (WAR_LOSS + LOSE_LOSS * (self.own == loser))
        # 災害(代役)
        f = self.flood_ok & (rng.random((H, W)) < FLOOD_P); qk = self.quake_ok & (rng.random((H, W)) < QUAKE_P)
        L['洪水'] = P * FLOOD_LOSS * f; L['地震'] = P * QUAKE_LOSS * qk
        tot = sum(L.values()); P -= np.minimum(tot, P * 0.9); np.maximum(P, 0, out=P)
        for c in CAUSES: self.loss[c] += L[c]
        self.year += 1; return L
    def now(self):                                                     # マスごとの今の人数(pop_window の now() と同じ読み口)
        r = np.where(self.P0 > 0, self.P / np.maximum(self.P0, 1e-9), 0)
        f = np.repeat(np.repeat(r, B, 0), B, 1); out = self.fine0.copy(); out[:H * B, :W * B] *= f; return out

def main(d, yrs=300, od=None):
    t0 = time.time(); D = PopDyn(d); t_init = time.time() - t0
    hist, snaps, t1 = [float(D.P.sum())], {0: D.now()}, time.time()
    cause_year = {c: [] for c in CAUSES}; K = int(D.own.max()) + 1; natpop = [np.bincount(D.own[D.own >= 0], D.P[D.own >= 0], K).tolist()]
    for y in range(1, yrs + 1):
        L = D.step_year(); hist.append(float(D.P.sum()))
        for c in CAUSES: cause_year[c].append(float(L[c].sum()))
        natpop.append(np.bincount(D.own[D.own >= 0], D.P[D.own >= 0], K).tolist())
        if y in (yrs // 2, yrs): snaps[y] = D.now()
    t_run = time.time() - t1
    res = dict(年数=yrs, 人口_最初_最後_億=[round(hist[0] / 1e8, 3), round(hist[-1] / 1e8, 3)], 最小_最大_億=[round(min(hist) / 1e8, 3), round(max(hist) / 1e8, 3)],
               死んだ_万人={c: round(D.loss[c].sum() / 1e4, 1) for c in CAUSES}, 戦の回数=sum(1 for e in D.events if e[1] == '戦争の始まり'),
               スタンピード=sum(1 for e in D.events if e[1] == 'スタンピード'), 準備_秒=round(t_init, 1), 一年_秒=round(t_run / yrs, 3))
    if od:
        os.makedirs(od, exist_ok=True)
        np.savez_compressed(os.path.join(od, 'pop_dyn.npz'), hist=np.array(hist), **{f'snap{y}': v.astype(np.float32) for y, v in snaps.items()},
                            **{f'loss_{i}': D.loss[c].astype(np.float32) for i, c in enumerate(CAUSES)}, own=D.own, P0=D.P0, natpop=np.array(natpop, np.float64), wis=np.array(D.gov_hist if D.gov_hist else [[0]]))
        json.dump(dict(res, 年ごと=[round(h / 1e8, 4) for h in hist], 出来事ごと_年=cause_year, 出来事=D.events[:5000]), open(os.path.join(od, 'pop_dyn.json'), 'w'), ensure_ascii=False)
    print(json.dumps(res, ensure_ascii=False)); return D

if __name__ == '__main__':
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 300, sys.argv[3] if len(sys.argv) > 3 else None)
