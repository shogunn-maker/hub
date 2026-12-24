import sys, os, json, time, numpy as np
sys.path.insert(0, sys.argv[2]); import econ_sim as ES
d = sys.argv[1]; Y = int(sys.argv[3])
t0 = time.time(); e = ES.Econ(d, trade=True); print('calib', round(time.time()-t0,1), flush=True)
cells = [(10,294),(10,301),(9,298),(9,297)]
prev = None; first_bad = None; rows = []
for y in range(Y):
    a = np.zeros(e.shape); st = np.zeros(e.shape)
    for m in range(12):
        e.step(); a += e.flow.prices()['iron'] / 12; st += e.res['iron'] / 12
    if prev is not None:
        x = np.where(e.live, np.abs(a - prev) / np.maximum(prev, 1e-12), 0)
        bad = e.live & (x > 0.005)
        if first_bad is None:
            first_bad = bad.copy(); rr, cc = np.nonzero(bad)
            print('bad blocks', int(bad.sum()), 'rows', rr.min(), rr.max(), 'cols', cc.min(), cc.max(), 'pop', round(float(e.P[bad].sum())), 'pop max', round(float(e.P[bad].max())), flush=True)
        rows.append(dict(年=y, 区画999=float(np.quantile(x[e.live], 0.999)), 最大=float(x.max()), 線超え=int(bad.sum()),
                         最初の線超えの区画の最大=float(x[first_bad].max()), 物価=[round(float(a[c]),3) for c in cells], 鉄の在庫=[round(float(st[c]),3) for c in cells]))
        print(json.dumps(rows[-1], ensure_ascii=False), flush=True)
    prev = a
