#!/usr/bin/env python3
# globe_map.py — 世界地図の絵(1マス1画素)を、丸い星に貼る絵(2800×1400)にする。face_zoom.js が遠い距離で使う。2026-12-29。
# 使い方: python3 -I globe_map.py <世界フォルダ> <出力.webp>
# 土地の色の境は地図のマスの形(階段)のままなので、絵を読む場所を揺らぎでずらして崩す(ゲームの地図で使われる「境を揺らがせる」やり方)。
# 海岸と川の線は、ずらすと形が変わるので、近くではずらさない。色は変えない。
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def noise(h, w, cell, rng):
    a = rng.random((int(h / cell) + 3, int(w / cell) + 3)).astype(np.float32) * 2 - 1
    y, x = np.mgrid[0:h, 0:w].astype(np.float32) / cell
    t = 0.6   # 升目が縦横にそろって見えないように傾ける
    u, v = np.cos(t) * x - np.sin(t) * y, np.sin(t) * x + np.cos(t) * y
    return ndi.map_coordinates(a, [v, u], order=3, mode='grid-wrap')


def main(d, out):
    im = np.asarray(Image.open(os.path.join(d, 'draw', 'world-picture.png')).convert('RGB')).astype(np.float32)
    water = np.asarray(Image.open(os.path.join(d, 'draw', 'water-only.png')).convert('RGBA'))[..., 3] > 20
    sea = np.load(os.path.join(d, 'terrain.npz'))['elev_m'] <= 0
    H, W = sea.shape; h, w = H * 2, W * 2; rng = np.random.default_rng(36)
    far = ndi.distance_transform_edt(~(sea | water)); y, x = (np.mgrid[0:h, 0:w].astype(np.float32) + .5) / 2 - .5
    k = np.clip((ndi.map_coordinates(far, [y, x], order=1, mode='nearest') - 2) / 3, 0, 1)
    dx, dy = [k * (1.5 * noise(h, w, 11, rng) + 1.1 * noise(h, w, 5, rng) + .7 * noise(h, w, 2.6, rng)) for _ in range(2)]
    o = np.stack([ndi.map_coordinates(im[..., c], [np.clip(y + dy, 0, H - 1), x + dx], order=1, mode='grid-wrap') for c in range(3)], -1)
    Image.fromarray(np.clip(o + .5, 0, 255).astype(np.uint8)).save(out, quality=86); print(out, o.shape, os.path.getsize(out), 'ずらした画素', round(float((k > 0).mean()), 3))


if __name__ == '__main__': main(*sys.argv[1:3])
