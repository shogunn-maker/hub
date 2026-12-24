# 経済の層の診断(12-21 本物の世界 sp36 で段5〜8が不合格になった原因を探すため・作る側が読む)
# 試験(test_econ.py)と同じ帳簿を作り、試験が見ている数の「一番悪い区画」を、区画の中身(人・職人・兵・在庫・産出・使う量)と月ごとの動きつきで書き出す。
# 帳簿は書き換えない。使い方: python3 -I econ_diag.py <世界フォルダ> [--no-trade]   (交易の分は本物の交通網 traffic.py を読む)
import sys, os, json, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import econ_sim as ES, econ_stone as ST


def f(x): return float('%.4g' % float(x))


def block(e, r, c, extra=None):
    o = dict(区画=[int(r), int(c)], 人=f(e.P[r, c]), 職人=f(e.smiths[r, c]), 兵=f(e.soldiers[r, c]), 武器=f(e.weapons[r, c]), 蓄え=f(e.lord[r, c]),
             払う=f(getattr(e, '_spend', np.zeros(e.shape))[r, c]), 魔導砲=f(e.stone.cannons[r, c]), 魔導船=f(e.stone.ships[r, c]))
    for k in ('iron', 'wood', 'salt'):
        o[ES.RES_JP[k]] = dict(在庫=f(e.res[k][r, c]), 産出の上限=f(e.prod_m[k][r, c]), 使う量=f(e.need_m[k][r, c]), 物差し=f(e.need_eff(k)[r, c]))
    o['魔導石'] = dict(在庫の魔力=f(e.stone.M[r, c]), 使う量=f(e.stone.need_m[r, c]))
    if extra: o.update(extra)
    return o


def series(e, cells, months=24):
    out = {tuple(x): dict(鉄=[], 木材=[], 武器=[], 兵=[], 武器の望み=[], 武器を作った=[], 魔導石=[], 魔導砲=[], 払う=[]) for x in cells}
    for _ in range(months):
        e.step()
        for (r, c), s in out.items():
            s['鉄'].append(f(e.res['iron'][r, c])); s['木材'].append(f(e.res['wood'][r, c])); s['武器'].append(f(e.weapons[r, c])); s['兵'].append(f(e.soldiers[r, c]))
            s['武器の望み'].append(f(e.rec['武器の望み'][r, c])); s['武器を作った'].append(f(e.rec['武器を作った'][r, c])); s['魔導石'].append(f(e.stone.M[r, c]))
            s['魔導砲'].append(f(e.stone.cannons[r, c])); s['払う'].append(f(e._spend[r, c]))
    return {'%d,%d' % k: v for k, v in out.items()}


def top(a, mask, k=5):
    v = np.where(mask, a, -np.inf).ravel(); i = np.argsort(v)[::-1][:k]
    return [divmod(int(j), a.shape[1]) for j in i if np.isfinite(v[j])]


def no_trade(d):
    t0 = time.time(); e = ES.Econ(d, trade=False); out = {'釣り合わせの秒': round(time.time() - t0, 1)}
    P = e.P; live = e.live
    q = np.quantile(P[live], [0, 0.01, 0.1, 0.5, 0.9, 0.99, 1.0]); out['人のいる区画の人(分位)'] = [f(x) for x in q]
    out['人が10人未満の区画'] = int((live & (P < 10)).sum()); out['職人が人より多い区画'] = int((e.smiths > P).sum())
    out['職人(世界の人に対して)'] = f(e.smiths.sum() / max(P.sum(), 1))
    yrs = []
    for y in range(3):
        acc = {r: np.zeros(e.shape) for r in ES.RES}; wp = np.zeros(e.shape); sm = np.zeros(e.shape); cn = np.zeros(e.shape)
        for m in range(12):
            e.step()
            for r in ES.RES: acc[r] += e.res[r] / 12
            wp += e.weapons / 12; sm += e.stone.M / 12; cn += e.stone.cannons / 12
        yrs.append((acc, wp, sm, cn))
    (a0, w0, s0, c0), (a1, w1, s1, c1) = yrs[1], yrs[2]
    hh = {'iron': ES.USE['iron'] * P / 12, 'wood': (ES.USE['wood'] + ES.UPKEEP_WOOD) * P / 12, 'salt': ES.USE['salt'] * P / 12,
          'horse': np.maximum(e.prod_m['horse'], ES.HORSE_PER_PEOPLE * P / ES.HORSE_LIFE_M)}
    worst = {}
    for r in ES.RES:                                                                    # 段5の試験と同じ物差し(暮らしの使う量)と、帳簿の物差し(武器の材料も入れた使う量)の両方で
        m = live & (hh[r] > 0)
        x = np.where(m, np.abs(a1[r] - a0[r]) / np.maximum(hh[r], 1e-300), 0)
        cells = top(x, m, 3); worst[r] = [block(e, rr, cc, {'動き(暮らしの物差し)': f(x[rr, cc]), '動き(帳簿の物差し)': f(abs(a1[r] - a0[r])[rr, cc] / max(float(e.need_eff(r)[rr, cc]) if r != 'horse' else float(hh[r][rr, cc]), 1e-300)),
                                                 '在庫 年の平均 前/後': [f(a0[r][rr, cc]), f(a1[r][rr, cc])]}) for rr, cc in cells]
    ms = e.soldiers > 1; x = np.where(ms, np.abs(w1 - w0) / np.maximum(e.soldiers, 1e-12), 0)
    worst['武器'] = [block(e, rr, cc, {'動き(兵の物差し)': f(x[rr, cc]), '武器 年の平均 前/後': [f(w0[rr, cc]), f(w1[rr, cc])]}) for rr, cc in top(x, ms, 3)]
    m6 = live & (e.stone.need_m > 0); x6 = np.where(m6, np.abs(s1 - s0) / np.maximum(e.stone.need_m, 1e-9), 0)
    worst['魔導石'] = [block(e, rr, cc, {'動き': f(x6[rr, cc]), '魔力 年の平均 前/後': [f(s0[rr, cc]), f(s1[rr, cc])]}) for rr, cc in top(x6, m6, 3)]
    mc = c0 > 0.01; xc = np.where(mc, np.abs(c1 - c0) / np.maximum(c0, 1e-12), 0)
    worst['魔導砲'] = [block(e, rr, cc, {'動き': f(xc[rr, cc]), '魔導砲 年の平均 前/後': [f(c0[rr, cc]), f(c1[rr, cc])]}) for rr, cc in top(xc, mc, 3)]
    out['一番動く区画(段5・6の止まっている試験)'] = worst
    sol = e.soldiers; eq = e.equip_ratio()                                              # 段5の「材料と職人がそろっても武器が行き渡らない」
    ok_b = (e.smiths > 0) & (e.prod_m['iron'] >= sol / ES.WEAPON_LIFE_M * ES.WEAPON_IRON) & (e.prod_m['wood'] - ES.UPKEEP_WOOD * e.P / 12 >= sol / ES.WEAPON_LIFE_M * ES.WEAPON_WOOD) & (sol > 1) \
        & (e.smiths * ES.SMITH_PER_MONTH >= sol / ES.WEAPON_LIFE_M * 2)
    out['材料と職人のそろった区画'] = int(ok_b.sum()); out['その中で装備が0.95未満の区画'] = int((ok_b & (eq < 0.95)).sum())
    low = top(-eq, ok_b, 3); out['装備の一番低い区画'] = [block(e, rr, cc, {'装備': f(eq[rr, cc])}) for rr, cc in low]
    cells = [list(x) for x in low[:2]] + [list(worst['iron'][0]['区画'])] + [list(worst['魔導石'][0]['区画'])]
    out['月ごとの動き(2年)'] = series(e, cells)
    return out


def trade(d):
    t0 = time.time(); e = ES.Econ(d, trade=True); out = {'釣り合わせの秒(交易あり)': round(time.time() - t0, 1)}
    yp = []
    for y in range(2):
        a = {'food': np.zeros(e.shape), 'iron': np.zeros(e.shape)}
        for m in range(12):
            e.step(); pr = e.flow.prices(); a['food'] += pr['food'] / 12; a['iron'] += pr['iron'] / 12
        yp.append(a)
    for k in ('food', 'iron'):
        x = np.where(e.live, np.abs(yp[1][k] - yp[0][k]) / np.maximum(yp[0][k], 1e-12), 0)
        out['物価の動き/' + k] = dict(分位_99_999_最大=[f(np.quantile(x[e.live], 0.99)), f(np.quantile(x[e.live], 0.999)), f(x.max())],
                                  一番動く区画=[block(e, rr, cc, {'動き': f(x[rr, cc]), '物価 前/後': [f(yp[0][k][rr, cc]), f(yp[1][k][rr, cc])], 'つながる区画': bool(e.flow.on_graph[rr, cc])}) for rr, cc in top(x, e.live, 4)])
    return out


def main(a):
    d = a[0]; out = {'世界': os.path.abspath(d), '交易の無い時': no_trade(d)}
    if '--no-trade' not in a: out['交易のある時'] = trade(d)
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main(sys.argv[1:])
