# pop_gov_show.py — 人口動態 第2版(善政・出生と死亡・治癒魔法)の前と後の見せ方 shows/popgov-1224 を作る。2026-12-24。
# 使い方: python3 -I pop_gov_show.py <世界> <第1版の出力> <第2版の出力> <絵の出力フォルダ> <見せ方の json>
import sys, os, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pop_dyn import CAUSES, B
import nation as NA

def base(d):
    kind = np.load(os.path.join(d, 'climate', 'map.npz'))['kind']; land = (kind == 0) | (kind == 4)
    img = np.zeros(land.shape + (3,)); img[land] = 225; img[~land] = [70, 110, 165]; return img, land

def change(d, z, out):
    img, land = base(d); ys = sorted(int(k[4:]) for k in z.files if k.startswith('snap'))
    a, b = z['snap0'].astype(np.float64), z[f'snap{ys[-1]}'].astype(np.float64); r = np.where(a > 1, b / np.maximum(a, 1e-9), 1); m = land & (a > 1)
    dn = np.clip((1 - r) / 0.3, 0, 1); up = np.clip((r - 1) / 0.3, 0, 1)
    img[m & (r < 1)] = img[m & (r < 1)] * (1 - dn[m & (r < 1)][:, None]) + np.array([190, 20, 20]) * dn[m & (r < 1)][:, None]
    img[m & (r > 1)] = img[m & (r > 1)] * (1 - up[m & (r > 1)][:, None]) + np.array([30, 140, 60]) * up[m & (r > 1)][:, None]
    Image.fromarray(img.astype(np.uint8)).save(out)

def main(d, d1, d2, od, show):
    z1, z2 = np.load(os.path.join(d1, 'pop_dyn.npz')), np.load(os.path.join(d2, 'pop_dyn.npz'))
    j1, j2 = json.load(open(os.path.join(d1, 'pop_dyn.json'))), json.load(open(os.path.join(d2, 'pop_dyn.json')))
    change(d, z1, os.path.join(od, 'popgov_change_v1.png')); change(d, z2, os.path.join(od, 'popgov_change_v2.png'))
    # 善政の地図: 国ごとの300年の平均の賢さ(赤=悪政・緑=善政)
    w = z2['wis']; mw = w.mean(0); own = NA.load(d).owner_px(); img, land = base(d)
    lo, hi = np.percentile(mw, [10, 90]); t = np.clip((mw - lo) / max(hi - lo, 1e-6), 0, 1); col = np.stack([200 - 160 * t, 60 + 110 * t, 50 + 20 * t], -1)
    m = land & (own >= 0); img[m] = col[own[m]]
    Image.fromarray(img.astype(np.uint8)).save(os.path.join(od, 'popgov_rule.png'))
    # 善政の国と悪政の国: 最初に100万人より多い国のうち、平均の賢さが一番高い国と一番低い国
    n = z2['natpop']; ok = np.nonzero(n[0] > 1e6)[0]; kb, kw = ok[np.argmax(mw[ok])], ok[np.argmin(mw[ok])]
    names = [x.get('name', str(x['番号'])) for x in NA.load(d).list]
    idx = lambda k: [[y, round(100 * n[y, k] / n[0, k], 1)] for y in range(0, n.shape[0], 3)]
    r = []
    for k in np.nonzero(n[0] > 1e5)[0]:
        for t0 in range(0, n.shape[0] - 21, 20): r.append((w[t0:t0 + 20, k].mean(), n[t0 + 20, k] / max(n[t0, k], 1)))
    # その年に賢い君主(0.7より上)だった国々と、暗君(0.3より下)だった国々の、1年の増え方の平均をつないだ指数
    gi, bi, G_, Bd = [], [], 100.0, 100.0
    for y in range(w.shape[0]):
        k = n[y] > 1e5; gr = n[y + 1] / np.maximum(n[y], 1)
        mg, mb = k & (w[y] > 0.7), k & (w[y] < 0.3)
        G_ *= gr[mg].mean() if mg.any() else 1; Bd *= gr[mb].mean() if mb.any() else 1
        if y % 3 == 0: gi.append([y, round(G_, 1)]); bi.append([y, round(Bd, 1)])
    r = np.array(r); good, bad = r[r[:, 0] > 0.8, 1].mean(), r[r[:, 0] < 0.2, 1].mean()
    d1_, d2_ = j1['死んだ_万人'], j2['死んだ_万人']; f = lambda v: f'{v/1e4:.2f}億' if v >= 1e4 else f'{int(round(v, -1))}万'
    rel = lambda p: 'shows/data/' + p
    S = {'id': 'popgov-1224', 'title': '人口動態 第2版: 国の善政で人口が増えやすく・減りやすくした(種36の世界・300年)', 'date': '12-24', 'node': 'n-popdyn', 'items': [
      {'name': '善政の国ほど人が増える', 'look': '左の善政の地図(緑=賢い君主が多かった国・赤=暗君が多かった国)と、右の300年の増減(緑=増えた・赤=減った)の色が重なっているか', 'panels': [
        {'kind': 'image', 'label': '善政の度合い', 'sub': '国ごとの300年の君主の賢さの平均', 'src': rel('popgov_rule.png'), 'alt': '善政の地図'},
        {'kind': 'image', 'label': '後: 300年の増減', 'sub': '緑=増えた 赤=減った(3割で真っ赤・真緑)', 'src': rel('popgov_change_v2.png'), 'alt': '第2版の増減'}]},
      {'name': '前と後の増減', 'look': '前は国に関係なく減っていた。後は国の境で増える国と減る国に分かれているか', 'panels': [
        {'kind': 'image', 'label': '前(第1版)', 'sub': '緑=増えた 赤=減った', 'src': rel('popgov_change_v1.png'), 'alt': '第1版の増減'},
        {'kind': 'image', 'label': '後(第2版)', 'src': rel('popgov_change_v2.png'), 'alt': '第2版の増減'}]},
      {'name': '善政の国と悪政の国の人口の動き', 'look': '0年を100として、賢い君主の国はずっと増え、暗君の国はずっと減るか(その年の君主で分けて、1年の増え方の平均をつないだ)', 'panels': [
        {'kind': 'line', 'label': '賢い君主の国々(賢さ0.7より上)', 'name': '人口(0年=100)', 'unit': '', 'x': '年', 'pts': gi},
        {'kind': 'line', 'label': '暗君の国々(賢さ0.3より下)', 'name': '人口(0年=100)', 'unit': '', 'x': '年', 'pts': bi}]},
      {'name': '数字の結果', 'look': '善政と悪政で増え方の差が出たか・飢饉が弱くなったか・軽い計算か', 'panels': [{'kind': 'facts', 'rows': [
        {'k': '20年で人口が何倍になったか(善政/悪政)', 'before': '差なし', 'after': f'{good:.2f}倍/{bad:.2f}倍', 'unit': '', 'ok': 'ok' if good - bad > 0.05 else 'ng', 'note': '君主の賢さ0.8より上の20年と、0.2より下の20年'},
        {'k': '世界の人口(300年後)', 'before': f"{j1['人口_最初_最後_億'][1]}億", 'after': f"{j2['人口_最初_最後_億'][1]}億", 'unit': '', 'ok': 'info', 'note': '最初は4.4億'},
        {'k': '飢饉で死んだ人(300年)', 'before': f(d1_['飢饉']), 'after': f(d2_['飢饉']), 'unit': '', 'ok': 'info', 'note': '凶作の年に養える数を超えた人の5割→15%'},
        {'k': '戦争で死んだ人(300年)', 'before': f(d1_['戦争']), 'after': f(d2_['戦争']), 'unit': '', 'ok': 'info', 'note': f"国が14→233(国の窓口)。戦{j1['戦の回数']}→{j2['戦の回数']}回"},
        {'k': '1年を回す時間', 'before': j1['一年_秒'], 'after': j2['一年_秒'], 'unit': '秒', 'ok': 'ok', 'note': '世界全体'}]}]}]}
    json.dump(S, open(show, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(json.dumps(dict(G=round(G_,1),Bd=round(Bd,1),good=round(good, 3), bad=round(bad, 3), best=[names[kb], round(float(mw[kb]), 2)], worst=[names[kw], round(float(mw[kw]), 2)]), ensure_ascii=False))

if __name__ == '__main__': main(*sys.argv[1:6])
