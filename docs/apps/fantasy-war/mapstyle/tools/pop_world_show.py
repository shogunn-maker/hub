# pop_world_show.py — 世界地図の上に、人口の分布と街の規模を見せる絵(見せ方 shows/face-dwell-1223 の1番目)。2026-12-23。
# 前=経済の素の『養える人の数』(揺らぎなし)と、それから出した街。後=人口の分布(経済・気候・地形+ガウスの揺らぎ・pop_window.py POP_DIST=gauss)と、それから出した街。
# 使い方: python3 -I pop_world_show.py <前の世界> <後の世界> <出力フォルダ>
import sys, os, json, time, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pop_window as PW

def draw(d, ppl, out):
    kind = np.load(os.path.join(d, 'climate', 'map.npz'))['kind']; H, W = ppl.shape
    la = np.deg2rad(90 - (np.arange(H) + .5) * 180 / H); area = (28.625 ** 2) * np.cos(la)[:, None]
    dens = ppl / np.maximum(area, 1)                                   # 人/km²
    t = np.clip(np.log10(np.maximum(dens, 0.1)) / 3, 0, 1)             # 1〜1000人/km² を 0〜1
    stops = np.array([[236, 230, 205], [220, 190, 120], [200, 120, 60], [150, 40, 40], [70, 10, 30]], float)
    x = t * (len(stops) - 1); i = np.minimum(x.astype(int), len(stops) - 2); f = (x - i)[..., None]
    img = stops[i] * (1 - f) + stops[i + 1] * f
    land = (kind == 0) | (kind == 4); img[~land] = [70, 110, 165]; img[(kind == 2) | (kind == 3)] = [110, 160, 215]
    img[land & (ppl <= 1)] = [215, 215, 210]
    img = img.astype(np.uint8)
    towns = json.load(open(os.path.join(d, 'town', 'towns.json')))['街']
    for tw in towns:
        s = tw['段階']
        if s < 3: continue
        r, c, rad, col = int(tw['y']), int(tw['x']), {3: 1, 4: 2, 5: 4}[s], {3: (20, 20, 20), 4: (0, 0, 0), 5: (255, 255, 255)}[s]
        for a in range(-rad, rad + 1):
            for b in range(-rad, rad + 1):
                if a * a + b * b <= rad * rad + 1: img[np.clip(r + a, 0, H - 1), (c + b) % W] = col
    Image.fromarray(img).save(out)
    cnt = {}
    for tw in towns: cnt[tw['段階']] = cnt.get(tw['段階'], 0) + 1
    return cnt

def main(dA, dB, od):
    ec = np.load(os.path.join(dA, 'econ.npz'))
    a = ec['people'].astype(np.float64)
    t = time.time(); b = PW.pop_dist(ec); sec = time.time() - t
    ca = draw(dA, a, os.path.join(od, 'pop_world_before.png')); cb = draw(dB, b, os.path.join(od, 'pop_world_after.png'))
    lab = lambda c: '・'.join(f'{n}{c.get(i, 0)}' for i, n in ((5, '首都'), (4, '大都市'), (3, '都市'), (2, '市場町')))
    land = a > 1; r = b[land] / a[land]
    print(json.dumps(dict(sec=round(sec, 2), before=lab(ca), after=lab(cb), ratio_p10_50_90=[round(float(np.percentile(r, q)), 2) for q in (10, 50, 90)], total=[round(a.sum() / 1e8, 3), round(b.sum() / 1e8, 3)]), ensure_ascii=False))

if __name__ == '__main__': main(*sys.argv[1:4])
