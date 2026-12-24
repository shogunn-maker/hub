# 国の窓口(項目 n-simcheck・12-21)
# ユーザー(12-21 08:30「それでいいよ 全体のシュミレーターの問題じゃ無い 後で変更されるってことでいいんでしょ？」):
#  国を作るやり方を1つにまとめ、どのシミュレーターも同じ国を見る。国の中身(作り方)は後で変わる。
# 決まり: 国が要る部品は、ここだけを通して国を読む。作り方を変える時は、このファイルの make の中だけを直す(読む側の呼び方は変えない)。
# 今の中身: 国の興亡(realm_proto.py)の始まりの姿=領邦(地図から約400)を束ねた国。realm_proto.py の1回目(種900)の始まりと同じになる。
#  国の原型 nations_proto.py は、人の人口と亜人の割合を作る部品としてだけ使う(その16国はどこからも読まない)。
#  war_test.py・rise_fall_test.py の自前の国は、古い試験台の中だけの物(辞書)。
# 使い方:
#  python3 -I nation.py <世界フォルダ>   → <世界>/nation/nation0.npz・nation0.json(時間ゼロの国)・nation0.png
#  N = nation.load(世界フォルダ); N.owner_block() → 区画(4×4マス)ごとの国の番号(-1=無主)・N.owner_px() → 地図の画素ごと・N.list → 国の一覧
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SEED = 900                              # realm_proto.py の1回目と同じ種
B = 4


def make(world, seed=SEED):
    import realm_proto as P
    D, R = P.prep(world)
    own, nat = P.init(R, np.random.default_rng(seed))
    h, w = D['h'], D['w']
    duchy = -np.ones((h, w), np.int32); duchy[D['r'], D['c']] = R['lab']
    ob = -np.ones((h, w), np.int32); ob[D['r'], D['c']] = own[R['lab']]
    od = os.path.join(world, 'nation'); os.makedirs(od, exist_ok=True)
    np.savez_compressed(os.path.join(od, 'nation0.npz'), duchy=duchy, duchy_owner=own.astype(np.int32), owner_block=ob, B=np.int32(B), seed=np.int32(seed))
    keep = ('name', 'kind', 'reason', 'cap', 'dyn', 'ch', 'wis')
    lst = []
    for k, x in enumerate(nat):
        e = {'番号': k}
        for kk in keep:
            if kk in x: v = x[kk]; e[kk] = v.item() if hasattr(v, 'item') else v
        e['領邦の数'] = int((own == k).sum()); e['人口'] = int(R['pop'][own == k].sum())
        lst.append(e)
    json.dump(dict(注='時間ゼロの国(国の窓口 nation.py・中身は realm_proto.py の始まり)。cap=都の領邦・dyn=王朝の古さ・ch=君主のカリスマ・wis=賢さ', 種=seed, 領邦=int(R['m']), 国=lst),
              open(os.path.join(od, 'nation0.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    # 3D表示に重ねる絵(国の原型 nations_proto.py の nations_overlay.png と同じ形): 国ごとの薄い色・国境の線・都の印。帝国と大国は濃く、小国は薄く
    from PIL import Image, ImageDraw
    H, W = h * B, w * B; O = np.repeat(np.repeat(ob, B, 0), B, 1)
    land = ~np.load(os.path.join(world, 'terrain.npz'))['sea'][:H, :W]
    pal = np.random.default_rng(7).uniform(80, 230, (len(nat), 3)); big = np.array([x['kind'] != '小国' for x in nat])
    ov = np.zeros((H, W, 4), np.uint8); m_ = (O >= 0) & land
    ov[m_, :3] = pal[O[m_]].astype(np.uint8); ov[m_, 3] = np.where(big[O[m_]], 70, 35)
    edge = np.zeros((H, W), bool)
    for sh in ((1, 0), (0, 1)):
        o2 = np.roll(O, sh, (0, 1)); e_ = (O != o2) & ((O >= 0) | (o2 >= 0)) & (land | np.roll(land, sh, (0, 1)))
        if sh[0] == 1: e_[0] = False
        edge |= e_
    ov[edge] = (110, 30, 20, 230)
    big_ov = Image.fromarray(ov).resize((2800, 1400), Image.NEAREST); dr = ImageDraw.Draw(big_ov)
    for x in nat:
        if x['kind'] == '小国': continue
        k = int(x['cap']); y_, x_ = int(D['r'][R['seed'][k]] * B + B // 2) * 2, int(D['c'][R['seed'][k]] * B + B // 2) * 2
        dr.ellipse((x_ - 7, y_ - 7, x_ + 7, y_ + 7), fill=(255, 255, 255, 255), outline=(20, 20, 20, 255), width=2)
    big_ov.save(os.path.join(od, 'nation0_overlay.png'))
    pic = os.path.join(world, 'draw', 'world-picture.png')
    if os.path.exists(pic):
        Image.alpha_composite(Image.open(pic).convert('RGBA').resize((2800, 1400)), big_ov).convert('RGB').save(os.path.join(od, 'nation0.png'))
    s = {'領邦': int(R['m']), '国': len(nat), '帝国': sum(1 for x in nat if x['kind'] == '帝国'), '大国': sum(1 for x in nat if x['kind'] == '大国'),
         '小国': sum(1 for x in nat if x['kind'] == '小国')}
    print(json.dumps(s, ensure_ascii=False))
    return s


class Nations:
    def __init__(self, world):
        od = os.path.join(world, 'nation')
        if not os.path.exists(os.path.join(od, 'nation0.npz')): make(world)
        z = np.load(os.path.join(od, 'nation0.npz')); self.B = int(z['B'])
        self._ob = z['owner_block']; self.duchy = z['duchy']; self.duchy_owner = z['duchy_owner']
        self.list = json.load(open(os.path.join(od, 'nation0.json'), encoding='utf-8'))['国']

    def owner_block(self): return self._ob.copy()

    def owner_px(self, H=700, W=1400):
        o = np.repeat(np.repeat(self._ob, self.B, 0), self.B, 1)
        out = -np.ones((H, W), np.int32); out[:o.shape[0], :o.shape[1]] = o; return out

    def names(self): return [x.get('name', str(x['番号'])) for x in self.list]


def load(world): return Nations(world)


if __name__ == '__main__':
    make(sys.argv[1])
