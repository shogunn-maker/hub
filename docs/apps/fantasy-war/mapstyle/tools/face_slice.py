# face_slice.py — 世界フォルダから、28.6km面の試験と見せ方に使う「地図データの切り出し」を書き出す(項目 m-face28cls・本線③)。2026-12-23。
# 形は townsim.py の「地面」(ground_of)と同じ欄で、大きさ n×n を選べる。地図データの中身は読むだけで、何も作り直さない。
# 使い方: python3 -I face_slice.py <世界フォルダ> <出力.json> [--town <街のid>] [--n 15] [--at 行,列]
#   --at を付けると、その行と列を左上にする(世界全体の絵を分けて焼く時。zoom_globe.mjs)
#   --town を省くと、near_towns.json の街のうち段階が一番大きい街(同じなら人口の多い街)のマスを真ん中にする。
# 出力: {世界:{種,W,H,辺km}, 地面:{行,列,n,辺km,欄…}, 街:[切り出しの中の市場町より上の街], 範囲:{街のid: near_towns.json の範囲}, 真ん中:{id,x,y}}
import json, os, sys
import numpy as np

def main(d, out, town=None, n=15, at=None):
    tz = np.load(os.path.join(d, 'terrain.npz')); el = tz['elev_m'].astype(np.float32); kmpx = float(tz['km_per_px']); H, W = el.shape
    kind = np.load(os.path.join(d, 'climate', 'map.npz'))['kind']
    kop = np.load(os.path.join(d, 'climate', 'koppen.npz'))['code']; kop = np.repeat(np.repeat(kop, 2, 0), 2, 1)
    wt = np.load(os.path.join(d, 'climate', 'water.npz')); ft = wt['flow_to']; qy = np.zeros(H * W, np.float32); qy[wt['river_idx']] = wt['river_q_year']
    lu = np.load(os.path.join(d, 'town', 'landuse.npz')); st = np.load(os.path.join(d, 'town', 'settle.npz')); O = np.load(os.path.join(d, 'town', 'cultures.npz'))['owner']
    ec = np.load(os.path.join(d, 'econ.npz'))
    near = json.load(open(os.path.join(d, 'town', 'near_towns.json')))['街']; towns = json.load(open(os.path.join(d, 'town', 'towns.json')))['街']
    seed = json.load(open(os.path.join(d, 'world.json'))).get('seed', 36)
    c0t = next(t for t in near + towns if t['id'] == town) if town is not None else max(near, key=lambda t: (t['段階'], t['人口']))
    r0, c0 = at or (int(c0t['y']) - n // 2, int(c0t['x']) - n // 2)
    rr = np.clip(np.arange(r0, r0 + n), 0, H - 1)[:, None]; cc = (np.arange(c0, c0 + n) % W)[None, :]
    R, C = np.broadcast_to(rr, (n, n)).ravel(), np.broadcast_to(cc, (n, n)).ravel()
    down = []
    for r, c in zip(R, C):
        f = int(ft[r, c])
        if f < 0: down.append(-1); continue
        dr, dc = f // W - r, (f % W - c + W // 2) % W - W // 2
        down.append(int((dr + 1) * 3 + (dc + 1)) if abs(dr) <= 1 and abs(dc) <= 1 else -1)
    g = lambda a: [round(float(v), 3) for v in a[rr, cc].ravel()]
    ground = dict(行=int(r0), 列=int(c0), n=n, 辺km=round(kmpx, 3), 高さ=[int(v) for v in el[rr, cc].ravel()], 種類=[int(v) for v in kind[rr, cc].ravel()], 下流=down,
                  流量=[round(float(qy[r * W + c]), 2) for r, c in zip(R, C)], 気候=[int(v) for v in kop[rr, cc].ravel()], 畑=g(lu['farm'].astype(np.float32)), 街=g(lu['town'].astype(np.float32)),
                  文化圏=[int(v) for v in O[rr, cc].ravel()], 村=[int(v) for v in st['villages'][rr, cc].ravel()], 集落=[int(v) for v in st['hamlets'][rr, cc].ravel()],
                  農村人口=g(st['rural']), 柵=[int(v) for v in st['fence'][rr, cc].ravel()], 危険=g(st['danger'].astype(np.float32)), 魔力=g(ec['mana'].astype(np.float32)))
    inside = lambda t: r0 <= t['y'] < r0 + n and ((t['x'] - c0) % W) < n
    keep = ['id', '段階', '人口', 'x', 'y', '城', '城壁', '筋書き', '種', '富', '産業', '守備兵', '守りの段', '危険', '創建の年']
    ts = [{k: t[k] for k in keep if k in t} for t in towns if inside(t)]
    ranges = {str(t['id']): t['範囲'] for t in near if inside(t) and '範囲' in t}
    o = dict(世界=dict(種=int(seed), W=int(W), H=int(H), 辺km=round(kmpx, 3)), 地面=ground, 街=ts, 範囲=ranges, 真ん中=dict(id=c0t['id'], x=c0t['x'], y=c0t['y'], 段階=c0t['段階'], 人口=c0t['人口']))
    json.dump(o, open(out, 'w'), ensure_ascii=False)
    print(json.dumps(dict(真ん中=o['真ん中'], 行=int(r0), 列=int(c0), n=n, 街=len(ts), 範囲=len(ranges)), ensure_ascii=False))

if __name__ == '__main__':
    a = sys.argv[1:]; town = int(a[a.index('--town') + 1]) if '--town' in a else None; n = int(a[a.index('--n') + 1]) if '--n' in a else 15
    at = tuple(int(v) for v in a[a.index('--at') + 1].split(',')) if '--at' in a else None
    main(a[0], a[1], town, n, at)
