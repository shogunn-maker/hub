#!/usr/bin/env python3
"""公開ハブの番地を、Git の接続先(origin)から求めて出す。所有者名を公開ファイルに書かないため。
使い方: python3 tools/hub_url.py"""
import pathlib
import subprocess


def hub_url():
    root = pathlib.Path(__file__).resolve().parents[1]
    remote = subprocess.run(['git', '-C', str(root), 'remote', 'get-url', 'origin'],
                            capture_output=True, text=True, check=True).stdout.strip()
    owner, repo = remote.removesuffix('/').removesuffix('.git').replace(':', '/').split('/')[-2:]
    return f'https://{owner.lower()}.github.io/{repo}/'


if __name__ == '__main__':
    print(hub_url())
