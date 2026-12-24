# pop_dyn_show.py — 人口動態(pop_dyn.py)の結果を、世界地図の絵と数字にする(見せ方 shows/popdyn-1223)。2026-12-23。
# 使い方: python3 -I pop_dyn_show.py <世界フォルダ(街を重ねる)> <pop_dyn の出力フォルダ> <絵の出力フォルダ> <見せ方の json>
import sys, os, json, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pop_world_show import draw
from pop_dyn import CAUSES, B, H, W
COL = {'飢饉': (214, 160, 20), 'スタンピード': (150, 40, 200), '戦争': (210, 30, 30), '洪水': (30, 110, 230), '地震': (90, 70, 50)}

def main(dw, dd, od, show):
    z = np.load(os.path.join(dd, 'pop_dyn.npz')); js = json.load(open(os.path.join(dd, 'pop_dyn.json')))
    ys = sorted(int(k[4:]) for k in z.files if k.startswith('snap')); last = ys[-1]
    for y in ys: draw(dw, z[f'snap{y}'].astype(np.float64), os.path.join(od, f'popdyn_y{y}.png'))
    kind = np.load(os.path.join(dw, 'climate', 'map.npz'))['kind']; land = (kind == 0) | (kind == 4)
    base = np.where(land, 225, 0)[..., None] * np.ones(3); base[~land] = [70, 110, 165]
    # 増減(最初→最後): 減った所は赤、増えた所は緑
    a, b = z['snap0'].astype(np.float64), z[f'snap{last}'].astype(np.float64); r = np.where(a > 1, b / np.maximum(a, 1e-9), 1)
    img = base.copy(); dn = np.clip((1 - r) / 0.3, 0, 1)[..., None]; up = np.clip((r - 1) / 0.05, 0, 1)[..., None]
    m = (land & (a > 1))[..., None]
    img = np.where(m, img * (1 - dn) + np.array([190, 20, 20]) * dn, img); img = np.where(m & (r[..., None] > 1), img * (1 - up) + np.array([40, 150, 60]) * up, img)
    Image.fromarray(img.astype(np.uint8)).save(os.path.join(od, 'popdyn_change.png'))
    # どの出来事で減ったか: 飢饉はどこでも起きるので1枚に分け、ほかの出来事は別の1枚に色で重ねる。濃さ=減った人数÷最初の人数
    Ls = np.stack([z[f'loss_{i}'] for i in range(len(CAUSES))]); P0 = z['P0']; top = Ls.argmax(0)
    up = lambda a: np.repeat(np.repeat(a, B, 0), B, 1); P0f = up(P0)
    fam = up(np.clip(Ls[0] / np.maximum(P0, 1) / 0.4, 0, 1)); img = base.copy(); mm = land & (P0f > 1); k = fam[mm][:, None]
    img[mm] = img[mm] * (1 - k) + np.array(COL['飢饉']) * k; Image.fromarray(img.astype(np.uint8)).save(os.path.join(od, 'popdyn_famine.png'))
    img = base.copy(); oth = Ls[1:]; ot = oth.argmax(0) + 1; of = np.clip(oth.max(0) / np.maximum(P0, 1) / 0.15, 0, 1); tp = up(ot); fr = up(of)
    for i, c in enumerate(CAUSES):
        if i == 0: continue
        mm = land & (tp == i) & (P0f > 1) & (fr > 0.05); k = (0.35 + 0.65 * fr[mm])[:, None]; img[mm] = img[mm] * (1 - k) + np.array(COL[c]) * k
    Image.fromarray(img.astype(np.uint8)).save(os.path.join(od, 'popdyn_cause.png'))
    # 出来事ごとの、どれだけの塊で一番の原因になったか
    share = {c: int(((Ls[i] / np.maximum(P0, 1)) > 0.02).sum()) for i, c in enumerate(CAUSES)}
    hist = js['年ごと']; dead = js['死んだ_万人']
    rel = lambda p: 'shows/data/' + os.path.basename(p)
    S = {'id': 'popdyn-1223', 'title': '人口動態: 人口を年ごとに変動させた(第1版・種36の世界・300年)', 'date': '12-23', 'node': 'n-popdyn', 'items': [
      {'name': '世界地図の人口が年ごとに変わる', 'look': '0年と300年で人の濃い所がどう変わったか。右の増減の地図で、赤=減った所・緑=増えた所', 'panels': [
        {'kind': 'image', 'label': '0年', 'src': rel(f'{od}/popdyn_y0.png'), 'alt': '0年の人口'},
        {'kind': 'image', 'label': f'{last}年', 'src': rel(f'{od}/popdyn_y{last}.png'), 'alt': f'{last}年の人口'},
        {'kind': 'image', 'label': '増減', 'sub': '赤=減った(3割で真っ赤)・緑=増えた', 'src': rel(f'{od}/popdyn_change.png'), 'alt': '増減'}]},
      {'name': 'どの出来事でどこが減ったか', 'look': '左=飢饉で減った所(黄色が濃いほど多い)。右=ほかの出来事の跡(紫=スタンピード・赤=戦争の国境・青=洪水・茶=地震)', 'panels': [
        {'kind': 'image', 'label': '飢饉', 'sub': '300年の合計(最初の人の4割で真っ黄)', 'src': rel(f'{od}/popdyn_famine.png'), 'alt': '飢饉の地図'},
        {'kind': 'image', 'label': 'ほかの出来事', 'sub': '紫=スタンピード 赤=戦争 青=洪水 茶=地震', 'src': rel(f'{od}/popdyn_cause.png'), 'alt': 'ほかの出来事の地図'}]},
      {'name': '数字の結果', 'look': '出来事ごとに何人減ったか・計算が軽いか', 'panels': [{'kind': 'facts', 'rows': [
        {'k': '世界の人口(0年→300年)', 'before': f"{js['人口_最初_最後_億'][0]}億", 'after': f"{js['人口_最初_最後_億'][1]}億", 'unit': '', 'ok': 'info', 'note': f"いちばん少ない年 {js['最小_最大_億'][0]}億"},
        {'k': '300年で出来事に減らされた人', 'after': '・'.join(f'{c}{round(dead[c]/1e4,2)}億' if dead[c] >= 1e4 else f'{c}{int(round(dead[c],-1))}万' for c in CAUSES), 'unit': '', 'ok': 'info', 'note': f"戦{js['戦の回数']}回・スタンピード{js['スタンピード']}回・数字は仮"},
        {'k': '1年を回す時間(世界全体)', 'after': js['一年_秒'], 'unit': '秒', 'ok': 'ok', 'note': f"準備{js['準備_秒']}秒。300年で約{round(js['一年_秒']*300)}秒"}]}]}]}
    S['items'].insert(2, {'name': '世界の人口の動き', 'look': '300年のあいだ、出来事で減っては戻る動きになっているか(滅びていないか)', 'panels': [{'kind': 'line', 'label': '世界の人口', 'name': '人口', 'unit': '億人', 'x': '年', 'pts': [[i, round(h, 3)] for i, h in enumerate(hist)][::3]}]})
    json.dump(S, open(show, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); print(json.dumps(share, ensure_ascii=False))

if __name__ == '__main__': main(*sys.argv[1:5])
